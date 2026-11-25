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
function dynu_task(bool $force = false): array {
  $s = dynu_settings(); $now = time();
  if (!$s['hostnames']) return ['ok' => false, 'said' => 'no hostnames set'];
  [$c, $b] = http('https://api.ipify.org', true); $v4 = $c === 200 && filter_var(trim($b), FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? trim($b) : '';
  $v6 = $s['ipv6'] ? own_ipv6() : '';
  $rows = []; $todo = [];
  foreach ($s['hostnames'] as $h) {
    $a = doh($h, 'A'); $aaaa = doh($h, 'AAAA');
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
