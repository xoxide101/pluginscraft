<?php
/* 🔄 Dynu updater (a PluginsCraft task): keeps your domains' addresses right at Dynu.
   - IPv4: what the internet sees of this house (asked over IPv4).
   - IPv6: this server's own fixed address (it serves the websites; IPv6 has no router sharing, so the server that answers
     is the one to publish). Off per setting.
   It compares with live DNS and calls Dynu's IP Update Protocol (api.dynu.com/nic/update) only for names that are wrong,
   with your IP Update Password as its SHA-256 (the only form kept). Settings: data/dynu.json; state: data/dynu-state.json;
   log: data/dynu-log.json. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
function dynu_settings(): array { return jread('dynu', []) + ['hostnames' => [], 'hash' => '', 'every' => 300, 'ipv6' => true, 'on' => false]; }
// what Dynu itself has now: asked of its own name server (ns1.dynu.com, else the next) over plain DNS; public resolvers lag behind
function dynu_ns(string $h): array {
  foreach (['ns1.dynu.com', 'ns2.dynu.com', 'ns3.dynu.com'] as $ns) {
    $ip = gethostbyname($ns); if ($ip === $ns) continue;
    $a = dns_ask($ip, $h, 1); $aaaa = dns_ask($ip, $h, 28); if ($a !== null && $aaaa !== null) return [$a, $aaaa];
  }
  return [doh($h, 'A'), doh($h, 'AAAA')];
}
function dns_ask(string $server, string $name, int $type): ?array {   // one UDP question; → the A / AAAA answers (null: no answer)
  $id = random_int(0, 65535); $q = pack('nnnnnn', $id, 0x0000, 1, 0, 0, 0);
  foreach (explode('.', rtrim($name, '.')) as $l) $q .= chr(strlen($l)) . $l; $q .= "\0" . pack('nn', $type, 1);
  $s = @stream_socket_client("udp://$server:53", $en, $es, 3); if (!$s) return null; stream_set_timeout($s, 3); fwrite($s, $q); $r = fread($s, 2048); fclose($s);
  if (!$r || strlen($r) < 12 || unpack('n', $r)[1] !== $id) return null;
  if (!(unpack('n', substr($r, 2, 2))[1] & 0x0400)) return null;   // (only an authoritative answer: Dynu's own zone)
  $p = 12; while ($p < strlen($r) && ord($r[$p]) !== 0) $p += ord($r[$p]) + 1; $p += 5; $out = [];
  $n = unpack('n', substr($r, 6, 2))[1];
  for ($i = 0; $i < $n && $p < strlen($r); $i++) {
    if ((ord($r[$p]) & 0xC0) === 0xC0) $p += 2; else { while ($p < strlen($r) && ord($r[$p]) !== 0) $p += ord($r[$p]) + 1; $p++; }
    $h = unpack('ntype/nclass/Nttl/nlen', substr($r, $p, 10)); $p += 10; $d = substr($r, $p, $h['len']); $p += $h['len'];
    if ($h['type'] === $type && in_array(strlen($d), [4, 16], true)) $out[] = inet_ntop($d);
  }
  return $out;
}
function dynu_task(bool $force = false): array {
  $s = dynu_settings(); $now = time();
  if (!$s['hostnames']) return ['ok' => false, 'said' => 'no hostnames set'];
  [$c, $b] = http('https://api.ipify.org', true); $v4 = $c === 200 && filter_var(trim($b), FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? trim($b) : '';
  $v6 = $s['ipv6'] ? own_ipv6() : '';
  $rows = []; $todo = [];
  foreach ($s['hostnames'] as $h) {
    [$a, $aaaa] = dynu_ns($h);
    $ok4 = $v4 === '' || in_array($v4, $a, true); $ok6 = !$s['ipv6'] || $v6 === '' || in_array($v6, $aaaa, true);
    $rows[] = ['host' => $h, 'a' => $a, 'aaaa' => $aaaa, 'want4' => $v4, 'want6' => $s['ipv6'] ? $v6 : '', 'ok' => $ok4 && $ok6];
    if (!$ok4 || !$ok6 || $force) $todo[$h] = ['v4' => !$ok4 || $force, 'v6' => $s['ipv6'] && $v6 !== '' && (!$ok6 || $force)];
  }
  $said = ''; $wrong = array_keys($todo);
  if ($todo && $s['hash'] === '') $said = 'wrong at Dynu, but no IP Update Password is set';
  elseif ($todo) {
    // one request per name, only for what is wrong (myip=no / myipv6=no: Dynu leaves that one alone), every answer logged
    $answers = [];
    foreach ($todo as $h => $what) {
      $q = ['hostname' => $h, 'password' => $s['hash'], 'myip' => $what['v4'] && $v4 ? $v4 : 'no', 'myipv6' => $what['v6'] ? $v6 : 'no'];
      if ($q['myip'] === 'no' && $q['myipv6'] === 'no') continue;
      [$c, $b] = http('https://api.dynu.com/nic/update?' . http_build_query($q), true);
      $lines = array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $b))));
      $ans = $lines ? implode(' · ', $lines) : "no answer (HTTP $c)"; $answers[] = "$h: $ans";
      $good = $lines && (bool) preg_match('/^(good|nochg)/i', $lines[0]);
      pc_log('dynu-log', ['hosts' => [$h], 'v4' => $q['myip'], 'v6' => $q['myipv6'], 'answer' => $lines ?: ["HTTP $c"], 'ok' => $good]);
      if (preg_match('/^(911|abuse|badauth)/i', $lines[0] ?? '')) break;   // (stop: maintenance, too often, or the password)
      usleep(400000);
    }
    $said = 'Dynu: ' . implode(' | ', $answers);
  } else $said = 'all right: nothing to change';
  $st = ['at' => $now, 'v4' => $v4, 'v6' => $v6, 'rows' => $rows, 'said' => $said, 'updated' => $wrong];
  jwrite('dynu-state', $st);
  return ['ok' => true] + $st;
}
// the scheduled worker asks this: due when its time has come (and it is switched on)
return ['name' => 'Dynu updater', 'due' => function (array $last): bool { $s = dynu_settings(); return $s['on'] && $s['hostnames'] && time() - (int) ($last['at'] ?? 0) >= max(120, (int) $s['every']); },
  'run' => function (): string { $r = dynu_task(false); return (string) ($r['said'] ?? ''); }];
