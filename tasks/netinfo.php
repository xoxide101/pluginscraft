<?php
/* 🛰 Network info: what devices say about themselves, beside what the scan sees.
   - UPnP / SSDP: one M-SEARCH on the LAN; each answer's description file gives the friendly name, maker, model and admin page (every 30 minutes)
   - SNMP v2c (read only, its own small client over UDP: no extension needed): system name, description, uptime, location,
     and every interface: name, state, speed, and the traffic in and out (bits a second, from the counters' change since last time)
     · a sweep of every device seen asks the system group once every 6 hours; the ones that answer are read every 5 minutes
   Kept: data/netinfo.json (private), data/netinfo-counters.json (the last counters, for the rates). Settings: data/netinfo-settings.json
   (communities to try, 'public' when none; ssdp / snmp on or off). The scan's devices.json is never written here. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

const NI_SYS = ['descr' => '1.3.6.1.2.1.1.1.0', 'oid' => '1.3.6.1.2.1.1.2.0', 'uptime' => '1.3.6.1.2.1.1.3.0', 'contact' => '1.3.6.1.2.1.1.4.0', 'name' => '1.3.6.1.2.1.1.5.0', 'location' => '1.3.6.1.2.1.1.6.0'];
const NI_IF = ['descr' => '1.3.6.1.2.1.2.2.1.2', 'oper' => '1.3.6.1.2.1.2.2.1.8', 'name' => '1.3.6.1.2.1.31.1.1.1.1', 'alias' => '1.3.6.1.2.1.31.1.1.1.18',
  'speed' => '1.3.6.1.2.1.31.1.1.1.15', 'in' => '1.3.6.1.2.1.31.1.1.1.6', 'out' => '1.3.6.1.2.1.31.1.1.1.10', 'in32' => '1.3.6.1.2.1.2.2.1.10', 'out32' => '1.3.6.1.2.1.2.2.1.16'];

function ni_settings(): array { $s = jread('netinfo-settings', []); $c = array_values(array_filter(array_map('strval', (array) ($s['communities'] ?? [])), fn ($x) => $x !== ''));
  return ['communities' => $c ?: ['public'], 'snmp' => ($s['snmp'] ?? true) !== false, 'ssdp' => ($s['ssdp'] ?? true) !== false]; }

// ---- BER, the little SNMP needs
function ni_len(int $n): string { if ($n < 128) return chr($n); $b = ''; while ($n > 0) { $b = chr($n & 255) . $b; $n >>= 8; } return chr(0x80 | strlen($b)) . $b; }
function ni_tlv(int $t, string $v): string { return chr($t) . ni_len(strlen($v)) . $v; }
function ni_int(int $n): string { $b = ''; do { $b = chr($n & 255) . $b; $n >>= 8; } while ($n > 0 && $n !== -1); if (ord($b[0]) & 0x80) $b = "\0" . $b; return ni_tlv(0x02, $b); }
function ni_oid(string $oid): string { $p = array_map('intval', explode('.', $oid)); $b = chr(40 * $p[0] + $p[1]);
  foreach (array_slice($p, 2) as $n) { $s = chr($n & 127); $n >>= 7; while ($n > 0) { $s = chr(0x80 | ($n & 127)) . $s; $n >>= 7; } $b .= $s; } return ni_tlv(0x06, $b); }
// a v2c request: GET (0xA0), GETNEXT (0xA1) or GETBULK (0xA5, with $a = non-repeaters, $b = max-repetitions)
function ni_msg(string $community, int $pdu, int $id, array $oids, int $a = 0, int $b = 0): string {
  $vb = ''; foreach ($oids as $o) $vb .= ni_tlv(0x30, ni_oid($o) . "\x05\x00");
  return ni_tlv(0x30, ni_int(1) . ni_tlv(0x04, $community) . ni_tlv($pdu, ni_int($id) . ni_int($a) . ni_int($b) . ni_tlv(0x30, $vb)));
}
// one TLV at $i → [type, value bytes, next offset]
function ni_read(string $s, int $i): ?array { if ($i + 2 > strlen($s)) return null; $t = ord($s[$i]); $l = ord($s[$i + 1]); $i += 2;
  if ($l & 0x80) { $n = $l & 0x7f; if ($n > 4) return null; $l = 0; for ($k = 0; $k < $n; $k++) $l = ($l << 8) | ord($s[$i + $k]); $i += $n; }
  return $i + $l > strlen($s) ? null : [$t, substr($s, $i, $l), $i + $l]; }
function ni_seq(string $s): array { $out = []; $i = 0; while ($i < strlen($s) && ($r = ni_read($s, $i))) { $out[] = $r; $i = $r[2]; } return $out; }
function ni_oidstr(string $b): string { if ($b === '') return ''; $p = [intdiv(ord($b[0]), 40), ord($b[0]) % 40]; $n = 0;
  for ($i = 1; $i < strlen($b); $i++) { $c = ord($b[$i]); $n = ($n << 7) | ($c & 127); if (!($c & 0x80)) { $p[] = $n; $n = 0; } } return implode('.', $p); }
function ni_value(int $t, string $v) {
  switch ($t) {
    case 0x02: $n = 0; foreach (str_split($v) as $k => $c) $n = $k === 0 && (ord($c) & 0x80) ? ord($c) - 256 : ($n << 8) | ord($c); return $n;
    case 0x41: case 0x42: case 0x43: case 0x46: $n = 0.0; foreach (str_split($v) as $c) $n = $n * 256 + ord($c); return $n;   // counters, gauges, ticks: unsigned (a float holds 64 bits well enough for a rate)
    case 0x40: return strlen($v) === 4 ? implode('.', array_map('ord', str_split($v))) : '';
    case 0x06: return ni_oidstr($v);
    case 0x04: return preg_match('//u', $v) ? $v : bin2hex($v);
    default: return null;   // null, noSuchObject, noSuchInstance, endOfMibView
  }
}
// a response → ['id' => request id, 'err' => error status, 'vars' => [[oid, value], …]]
function ni_parse(string $pkt): ?array {
  $top = ni_read($pkt, 0); if (!$top || $top[0] !== 0x30) return null; $m = ni_seq($top[1]); if (count($m) < 3 || $m[2][0] !== 0xA2) return null;
  $p = ni_seq($m[2][1]); if (count($p) < 4) return null; $vars = [];
  foreach (ni_seq($p[3][1]) as $vb) { $x = ni_seq($vb[1]); if (count($x) === 2) $vars[] = [ni_oidstr($x[0][1]), ni_value($x[1][0], $x[1][1])]; }
  return ['id' => (int) ni_value(0x02, $p[0][1]), 'err' => (int) ni_value(0x02, $p[1][1]), 'vars' => $vars];
}
// many requests at once over one socket: [key => [ip, packet, id]] → [key => parsed answer]; waits $wait seconds at most
// (PHP's own UDP streams: no sockets extension needed, so it runs in the plain php:cli container too)
function ni_udp() { $s = @stream_socket_server('udp://0.0.0.0:0', $en, $es, STREAM_SERVER_BIND); if ($s) stream_set_blocking($s, false); return $s ?: null; }
function ni_recv($s, float $end, callable $each, callable $done): void {
  while (!$done() && ($left = $end - microtime(true)) > 0) { $r = [$s]; $w = $e = null;
    if (!@stream_select($r, $w, $e, 0, (int) min(500000, $left * 1e6))) continue;
    while (($buf = @stream_socket_recvfrom($s, 65535, 0, $from)) !== false && $buf !== '') $each($buf, (string) preg_replace('/:\d+$/', '', (string) $from)); }
}
function ni_ask(array $reqs, float $wait = 2.0): array {
  if (!$reqs || !($sock = ni_udp())) return [];
  $byId = []; foreach ($reqs as $k => [$ip, $pkt, $id]) { @stream_socket_sendto($sock, $pkt, 0, "$ip:161"); $byId[$id] = $k; }
  $out = []; ni_recv($sock, microtime(true) + $wait, function ($buf) use (&$out, $byId) { $a = ni_parse($buf); if ($a && isset($byId[$a['id']])) $out[$byId[$a['id']]] = $a; }, fn () => count($out) >= count($reqs));
  fclose($sock); return $out;
}
function ni_id(): int { static $n = 0; $n = ($n + 1) % 0x3fffffff; return (random_int(1, 0x3fff) << 16) ^ $n ^ (int) (microtime(true) * 1000) & 0x3fffffff; }

// the system group of many devices at once, each community in turn for the ones that did not answer → [ip => [sys…, 'community' => n]]
function ni_sys(array $ips, array $communities): array {
  $got = [];
  foreach ($communities as $ci => $c) { $left = array_values(array_diff($ips, array_keys($got))); if (!$left) break;
    $reqs = []; foreach ($left as $ip) $reqs[$ip] = [$ip, ni_msg($c, 0xA0, $id = ni_id(), array_values(NI_SYS)), $id];
    foreach (ni_ask($reqs, 2.0) as $ip => $a) { if ($a['err']) continue; $v = array_column($a['vars'], 1, 0); $sys = [];
      foreach (NI_SYS as $k => $o) if (isset($v[$o]) && $v[$o] !== null && $v[$o] !== '') $sys[$k] = is_string($v[$o]) ? mb_substr(trim($v[$o]), 0, 200) : $v[$o];
      if ($sys) $got[$ip] = $sys + ['community' => $ci]; } }
  return $got;
}
// one column of a table (GETBULK until the answers leave the column) → [index => value]
function ni_column(string $ip, string $c, string $col, int $max = 128): array {
  $out = []; $at = $col;
  for ($round = 0; $round < 8 && count($out) < $max; $round++) {
    $a = ni_ask(['x' => [$ip, ni_msg($c, 0xA5, $id = ni_id(), [$at], 0, 24), $id]], 1.5)['x'] ?? null; if (!$a || $a['err'] || !$a['vars']) break;
    foreach ($a['vars'] as [$o, $v]) { if (strpos($o, "$col.") !== 0 || $v === null) break 2; $out[substr($o, strlen($col) + 1)] = $v; $at = $o; }
  }
  return $out;
}
// every interface of one device, with the rates from the counters kept last time
function ni_ifs(string $ip, string $c, array &$cnt, int $now): array {
  $col = []; foreach (['descr', 'oper', 'name', 'alias', 'speed', 'in', 'out'] as $k) $col[$k] = ni_column($ip, $c, NI_IF[$k]);
  if (!$col['in'] && !$col['descr']) return [];
  $hc = (bool) $col['in']; if (!$hc) { $col['in'] = ni_column($ip, $c, NI_IF['in32']); $col['out'] = ni_column($ip, $c, NI_IF['out32']); }
  $ifs = []; $old = $cnt[$ip] ?? []; $new = ['at' => $now];
  foreach (array_unique(array_merge(array_keys($col['descr']), array_keys($col['name']))) as $i) {
    $in = $col['in'][$i] ?? null; $outB = $col['out'][$i] ?? null; $f = ['i' => (int) $i, 'name' => (string) (($col['name'][$i] ?? '') ?: ($col['descr'][$i] ?? "if$i")),
      'descr' => (string) ($col['descr'][$i] ?? ''), 'alias' => (string) ($col['alias'][$i] ?? ''), 'up' => ($col['oper'][$i] ?? 0) == 1, 'mbps' => (int) ($col['speed'][$i] ?? 0)];
    if ($in !== null && $outB !== null) { $new[$i] = [$in, $outB]; $dt = $now - (int) ($old['at'] ?? 0); $p = $old[$i] ?? null;
      if ($p && $dt > 0 && $dt < 3600 && $in >= $p[0] && $outB >= $p[1]) { $f['inBps'] = (int) round(($in - $p[0]) * 8 / $dt); $f['outBps'] = (int) round(($outB - $p[1]) * 8 / $dt); }
      $f['inTotal'] = $in; $f['outTotal'] = $outB; }
    $ifs[] = $f; if (count($ifs) >= 96) break;
  }
  $cnt[$ip] = $new; return $ifs;
}

// ---- UPnP / SSDP
function ni_ssdp(float $wait = 3.0): array {   // → [ip => [location…]]
  if (!($s = ni_udp())) return [];
  $msg = "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ssdp:all\r\nUSER-AGENT: PluginsCraft/1.0 UPnP/1.1 NetCraft\r\n\r\n";
  for ($k = 0; $k < 2; $k++) @stream_socket_sendto($s, $msg, 0, '239.255.255.250:1900');
  $out = [];
  ni_recv($s, microtime(true) + $wait, function ($buf, $from) use (&$out) {
    if (preg_match('/^LOCATION:\s*(\S+)/mi', $buf, $m) && preg_match('~^https?://~i', $m[1])) $out[$from][$m[1]] = preg_match('/^SERVER:\s*(.+)$/mi', $buf, $sv) ? trim($sv[1]) : ''; }, fn () => false);
  fclose($s); return $out;
}
function ni_upnp_fetch(array $found): array {   // [ip => [location => server]] → [ip => {name, maker, model, number, type, page, server}]
  $jobs = []; foreach ($found as $ip => $locs) { $n = 0; foreach ($locs as $u => $srv) { $h = parse_url($u, PHP_URL_HOST); if ($h !== $ip) continue; $jobs[] = [$ip, $u, $srv]; if (++$n >= 3) break; } }
  if (!$jobs || !function_exists('curl_multi_init')) return [];
  $mh = curl_multi_init(); $hs = [];
  foreach ($jobs as $k => [, $u]) { $h = curl_init($u); curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_CONNECTTIMEOUT => 2, CURLOPT_RANGE => '0-131071', CURLOPT_USERAGENT => 'PluginsCraft/1.0 UPnP/1.1']); curl_multi_add_handle($mh, $h); $hs[$k] = $h; }
  do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 1.0); } while ($run && $st === CURLM_OK);
  $out = [];
  foreach ($jobs as $k => [$ip, $u, $srv]) { $x = (string) curl_multi_getcontent($hs[$k]); curl_multi_remove_handle($mh, $hs[$k]); curl_close($hs[$k]);
    $tag = fn ($t) => preg_match("~<$t>\\s*([^<]{1,200})\\s*</$t>~i", $x, $m) ? html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
    $d = ['name' => $tag('friendlyName'), 'maker' => $tag('manufacturer'), 'model' => trim($tag('modelName') . ' ' . $tag('modelNumber')), 'about' => $tag('modelDescription'),
      'type' => preg_replace('~^urn:[^:]+:device:([^:]+).*$~', '$1', $tag('deviceType')), 'page' => $tag('presentationURL'), 'server' => mb_substr($srv, 0, 120)];
    if ($d['page'] !== '' && !preg_match('~^https?://~i', $d['page'])) { $b = parse_url($u); $d['page'] = $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : '') . '/' . ltrim($d['page'], '/'); }
    if ($d['name'] === '' && $d['model'] === '') continue; $d = array_filter($d, fn ($v) => $v !== '');
    // the root device's answer is the fullest: keep the one with the most said
    if (!isset($out[$ip]) || count($d) > count($out[$ip])) $out[$ip] = $d; }
  curl_multi_close($mh); return $out;
}

function netinfo_task(): string {
  $s = ni_settings(); $now = time(); $ni = jread('netinfo', ['devices' => []]); $D = &$ni['devices']; $said = [];
  $dev = jread('devices', ['devices' => []])['devices'];
  // every known IPv4 device, not only the ones answering pings now: a sleeping printer can miss a ping round and still answer SNMP (one UDP packet each)
  $alive = []; foreach ($dev as $k => $d) if (filter_var((string) ($d['ip'] ?? $k), FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) $alive[] = (string) ($d['ip'] ?? $k); $alive = array_values(array_unique($alive));
  if ($s['ssdp'] && $now - (int) ($ni['ssdpAt'] ?? 0) >= 1800) {
    $up = ni_upnp_fetch(ni_ssdp()); foreach ($up as $ip => $u) $D[$ip]['upnp'] = $u + ['at' => $now]; $ni['ssdpAt'] = $now; $said[] = count($up) . ' UPnP devices';
  }
  if ($s['snmp']) {
    if ($now - (int) ($ni['sweepAt'] ?? 0) >= 6 * 3600) {   // the sweep: who answers SNMP at all
      $sys = ni_sys($alive, $s['communities']); foreach ($sys as $ip => $x) { $D[$ip]['snmp'] = ['sys' => array_diff_key($x, ['community' => 1]), 'c' => $x['community'], 'at' => $now] + ($D[$ip]['snmp'] ?? []); }
      foreach ($D as $ip => &$x) if (isset($x['snmp']) && !isset($sys[$ip])) $x['snmp']['miss'] = ($x['snmp']['miss'] ?? 0) + 1; unset($x);
      $ni['sweepAt'] = $now; $said[] = count($sys) . ' answer SNMP';
    }
    if ($now - (int) ($ni['snmpAt'] ?? 0) >= 290) {   // the ones that answer: system and interfaces every 5 minutes (24 a pass at most)
      $cnt = jread('netinfo-counters', []); $n = 0;
      foreach ($D as $ip => &$x) { if (empty($x['snmp']) || ($x['snmp']['miss'] ?? 0) >= 3 || $n >= 24) continue; $n++;
        $c = $s['communities'][(int) ($x['snmp']['c'] ?? 0)] ?? $s['communities'][0];
        $sys = ni_sys([$ip], [$c]); if (!$sys) { $x['snmp']['quiet'] = ($x['snmp']['quiet'] ?? 0) + 1; continue; }
        $x['snmp']['sys'] = array_diff_key($sys[$ip], ['community' => 1]); $x['snmp']['quiet'] = 0; $x['snmp']['at'] = $now; $x['snmp']['ifs'] = ni_ifs($ip, $c, $cnt, $now); }
      unset($x); jwrite('netinfo-counters', $cnt); $ni['snmpAt'] = $now; if ($n) $said[] = "$n read by SNMP";
    }
  }
  foreach ($D as $ip => $x) if (max((int) ($x['upnp']['at'] ?? 0), (int) ($x['snmp']['at'] ?? 0)) < $now - 7 * 86400) unset($D[$ip]);   // a week silent: gone
  unset($D); $ni['at'] = $now; jwrite('netinfo', $ni);
  return $said ? implode(', ', $said) : 'nothing due';
}

return ['name' => 'Network info', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 280; }, 'run' => function (): string { return netinfo_task(); }];
