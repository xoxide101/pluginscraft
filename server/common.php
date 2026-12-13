<?php
/* PluginsCraft server side: what the tasks and the tools' server calls share.
   - data/: settings, state and logs (made here, blocked from the web by its own .htaccess, never copied by the deploy)
   - http(): web requests (IPv4 only when asked: what the internet sees of this house); doh(): DNS over HTTPS
   - own_ipv6(): this server's own fixed IPv6 (global, not temporary; the one made from the card's MAC first)
   - craft_user(): the person behind a Craft login token (asked of AccountCraft beside PluginsCraft) */
declare(strict_types=1);
const PC_DATA = __DIR__ . '/../data';
function pc_data(): string {
  if (!is_dir(PC_DATA)) @mkdir(PC_DATA, 0775, true);
  $h = PC_DATA . '/.htaccess'; if (!is_file($h)) @file_put_contents($h, "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
  return PC_DATA;
}
function jread(string $name, $d = []) { $f = pc_data() . "/$name.json"; $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null; return $j === null ? $d : $j; }
function jwrite(string $name, $v): void { $f = pc_data() . "/$name.json"; file_put_contents("$f.tmp", json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX); rename("$f.tmp", $f); }
function pc_log(string $name, array $entry, int $keep = 300): void { $l = jread($name, []); array_unshift($l, ['at' => time()] + $entry); jwrite($name, array_slice($l, 0, $keep)); }
// curl when there is one: its time limit covers the whole call (connect, TLS, reading). file_get_contents only times
// each read, so a TLS handshake whose packets are never answered (a stalled IPv6 path) could hang the worker for good.
// No answer at all over IPv6: one more go over IPv4.
// The full form: method, headers (a list of "Name: value"), body, timeout (the whole call), insecure (a home device's own
// certificate), follow (redirects), v4. → ['code' => 0 when no answer, 'body' => '', 'headers' => [the answer's header lines]]
function http_req(string $url, array $o = []): array {
  $timeout = max(2, (int) ($o['timeout'] ?? 12)); $method = strtoupper((string) ($o['method'] ?? 'GET'));
  $hdr = [];   // the caller's headers win over the defaults of the same name
  foreach (array_merge(['User-Agent: PluginsCraft/1.0', 'Accept: */*'], $o['headers'] ?? []) as $l) $hdr[strtolower(strtok((string) $l, ':'))] = $l;
  $hdr = array_values($hdr);
  if (function_exists('curl_init')) {
    foreach (!empty($o['v4']) ? [CURL_IPRESOLVE_V4] : [CURL_IPRESOLVE_WHATEVER, CURL_IPRESOLVE_V4] as $ip) {
      $lines = []; $ch = curl_init($url);
      curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => ($o['follow'] ?? true) ? true : false, CURLOPT_MAXREDIRS => 10,
        CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => min(6, $timeout), CURLOPT_IPRESOLVE => $ip, CURLOPT_NOSIGNAL => true,
        CURLOPT_HTTPHEADER => $hdr, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_NOBODY => $method === 'HEAD',
        CURLOPT_HEADERFUNCTION => function ($c, $l) use (&$lines) { $t = trim($l); if ($t !== '') { if (preg_match('~^HTTP/~', $t)) $lines = []; $lines[] = $t; } return strlen($l); }]);
      if (isset($o['body'])) curl_setopt($ch, CURLOPT_POSTFIELDS, (string) $o['body']);
      if (!empty($o['insecure'])) { curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false); curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0); }
      $body = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
      if ($code > 0) return ['code' => $code, 'body' => $body === false ? '' : (string) $body, 'headers' => $lines];
    }
    return ['code' => 0, 'body' => '', 'headers' => []];
  }
  $http = ['method' => $method, 'timeout' => $timeout, 'ignore_errors' => true, 'follow_location' => ($o['follow'] ?? true) ? 1 : 0, 'header' => implode("\r\n", $hdr) . "\r\n"];
  if (isset($o['body'])) $http['content'] = (string) $o['body'];
  $ctx = stream_context_create(['http' => $http, 'ssl' => !empty($o['insecure']) ? ['verify_peer' => false, 'verify_peer_name' => false] : [], 'socket' => !empty($o['v4']) ? ['bindto' => '0.0.0.0:0'] : []]);
  $body = @file_get_contents($url, false, $ctx); $code = 0;
  foreach ($http_response_header ?? [] as $h) if (preg_match('~^HTTP/\S+\s+(\d+)~', $h, $m)) $code = (int) $m[1];
  return ['code' => $code, 'body' => $body === false ? '' : (string) $body, 'headers' => $http_response_header ?? []];
}
function http(string $url, bool $v4 = false, int $timeout = 12): array {
  if (function_exists('curl_init')) {
    foreach ($v4 ? [CURL_IPRESOLVE_V4] : [CURL_IPRESOLVE_WHATEVER, CURL_IPRESOLVE_V4] as $ip) {
      $ch = curl_init($url);
      curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 10,
        CURLOPT_TIMEOUT => max(2, $timeout), CURLOPT_CONNECTTIMEOUT => min(6, max(2, $timeout)), CURLOPT_IPRESOLVE => $ip,
        CURLOPT_USERAGENT => 'PluginsCraft/1.0', CURLOPT_HTTPHEADER => ['Accept: */*'], CURLOPT_NOSIGNAL => true]);
      $body = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
      if ($code > 0) return [$code, $body === false ? '' : (string) $body];
    }
    return [0, ''];
  }
  $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'ignore_errors' => true, 'header' => "User-Agent: PluginsCraft/1.0\r\nAccept: */*\r\n"], 'socket' => $v4 ? ['bindto' => '0.0.0.0:0'] : []]);
  $body = @file_get_contents($url, false, $ctx); $code = 0;
  foreach ($http_response_header ?? [] as $h) if (preg_match('~^HTTP/\S+\s+(\d+)~', $h, $m)) $code = (int) $m[1];
  return [$code, $body === false ? '' : (string) $body];
}
function doh(string $name, string $type): array {   // → the answers' data (Google, else Cloudflare)
  foreach (['https://dns.google/resolve?name=', 'https://cloudflare-dns.com/dns-query?name='] as $u) {
    [$c, $b] = http($u . rawurlencode($name) . '&type=' . $type, false, 8); $j = json_decode($b, true);
    if ($c === 200 && is_array($j)) { $t = ['A' => 1, 'AAAA' => 28, 'TXT' => 16, 'MX' => 15][$type] ?? 0; return array_values(array_map(fn ($a) => trim((string) $a['data'], '"'), array_filter($j['Answer'] ?? [], fn ($a) => (int) $a['type'] === $t))); }
  }
  return [];
}
function own_ipv6(): string {
  $all = [];
  foreach (@file('/proc/net/if_inet6', FILE_IGNORE_NEW_LINES) ?: [] as $l) {
    $p = preg_split('/\s+/', trim($l)); if (count($p) < 6 || $p[3] !== '00') continue;
    $f = hexdec($p[4]); if ($f & 0x01 || $f & 0x20 || $f & 0x40) continue;   // (temporary, deprecated, tentative)
    $a = inet_ntop(hex2bin($p[0])); if ($a && !preg_match('/^(fd|fc)/i', $a)) $all[] = $a;
  }
  usort($all, fn ($x, $y) => (int) str_contains($y, 'ff:fe') <=> (int) str_contains($x, 'ff:fe'));
  return $all[0] ?? '';
}
function craft_user(string $tok): ?array {
  if (!preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
  $f = pc_data() . '/acct-' . hash('sha256', $tok) . '.json';
  if (is_file($f) && filemtime($f) > time() - 60) { $u = json_decode((string) file_get_contents($f), true); return is_array($u) ? $u : null; }
  $u = (string) ($_SERVER['SCRIPT_NAME'] ?? ''); $i = strpos($u, '/pluginscraft/'); $url = ($i !== false ? substr($u, 0, $i) : '') . '/accountcraft/account.php/api/me';
  $ctx = stream_context_create(['http' => ['timeout' => 4, 'ignore_errors' => true, 'header' => "x-craft-token: $tok\r\nHost: " . ($_SERVER['HTTP_HOST'] ?? 'localhost') . "\r\n"]]);
  $j = json_decode((string) @file_get_contents('http://127.0.0.1:' . ($_SERVER['SERVER_PORT'] ?? 80) . $url, false, $ctx), true);
  $usr = is_array($j) && isset($j['user']['id']) && ($j['user']['status'] ?? '') === 'active' ? $j['user'] : null;
  @file_put_contents($f, json_encode($usr ?: false));
  return $usr;
}

/* Hardware change log: what a new read finds different from the last one (BIOS, serial, memory, disks, OS, firmware).
   data/inventory-changes.json {deviceKey: [{at, what, from, to, by}]} (newest first, 60 kept). Shown on the device. */
function inv_sig(array $inv): array {
  $s = (array) (($inv['systems'] ?? [])[0] ?? []); $disks = array_map(fn ($d) => trim(($d['Model'] ?? '') . (($d['SerialNumber'] ?? '') !== '' ? ' #' . $d['SerialNumber'] : '')), (array) ($s['storage'] ?? [])); sort($disks);
  return array_filter(['Maker and model' => trim(($s['Manufacturer'] ?? '') . ' ' . ($s['Model'] ?? '')), 'Serial' => (string) ($s['SerialNumber'] ?? ''), 'BIOS' => trim(($s['BiosVersion'] ?? '') . (($s['BiosDate'] ?? '') !== '' ? " ({$s['BiosDate']})" : '')),
    'CPU' => (string) ($s['cpu']['Model'] ?? ''), 'Memory' => !empty($s['memoryGiB']) ? round((float) $s['memoryGiB']) . ' GB' : '', 'Memory modules' => count((array) ($s['memory'] ?? [])) ? (string) count((array) $s['memory']) : '',
    'Disks' => implode(' · ', array_filter($disks)), 'Operating system' => (string) ($inv['os']['name'] ?? ''), 'Kernel / version' => (string) ($inv['os']['kernel'] ?? ''),
    'Board firmware' => implode(' · ', array_filter(array_map(fn ($m) => (string) ($m['FirmwareVersion'] ?? ''), (array) ($inv['managers'] ?? [])))) ], fn ($v) => $v !== '');
}
function equip_sig(array $eq): array { $o = [];
  foreach ((array) ($eq['parts'] ?? []) as $p) { $n = trim((string) ($p['name'] ?? $p['descr'] ?? '')); if ($n === '') continue;
    if (($p['fw'] ?? '') !== '') $o["Firmware · $n"] = (string) $p['fw']; if (($p['sw'] ?? '') !== '') $o["Software · $n"] = (string) $p['sw']; if (($p['serial'] ?? '') !== '') $o["Serial · $n"] = (string) $p['serial']; }
  if (!empty($eq['host']['memKB'])) $o['Memory'] = round($eq['host']['memKB'] / 1048576) . ' GB';
  if (!empty($eq['host']['cpus'])) $o['CPUs'] = (string) count($eq['host']['cpus']);
  if (!empty($eq['printer']['serial'])) $o['Printer serial'] = (string) $eq['printer']['serial'];
  if (!empty($eq['ups']['fw'])) $o['UPS firmware'] = (string) $eq['ups']['fw'];
  return array_slice($o, 0, 200, true); }
function inv_note_changes(string $key, array $old, array $new, string $by): int {   // (old / new: signatures; a first read notes nothing)
  if (!$old || !$new || $key === '') return 0; $ch = [];
  foreach ($new as $k => $v) if (isset($old[$k]) && $old[$k] !== $v) $ch[] = ['at' => time(), 'what' => (string) $k, 'from' => (string) $old[$k], 'to' => (string) $v, 'by' => $by];
  foreach ($old as $k => $v) if (!isset($new[$k]) && str_starts_with((string) $k, 'Serial · ')) $ch[] = ['at' => time(), 'what' => (string) $k, 'from' => (string) $v, 'to' => '(gone)', 'by' => $by];
  if (!$ch) return 0; $C = jread('inventory-changes', []); $C[$key] = array_slice(array_merge(array_reverse($ch), (array) ($C[$key] ?? [])), 0, 60); jwrite('inventory-changes', $C);
  return count($ch);
}

