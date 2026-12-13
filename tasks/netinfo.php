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
  return ['communities' => $c ?: ['public'], 'snmp' => ($s['snmp'] ?? true) !== false, 'ssdp' => ($s['ssdp'] ?? true) !== false,
    'own' => array_filter((array) ($s['own'] ?? []), 'is_array')]; }   // (own: [ip => {c, v}] a community a device's own test found)

// ---- BER, the little SNMP needs
function ni_len(int $n): string { if ($n < 128) return chr($n); $b = ''; while ($n > 0) { $b = chr($n & 255) . $b; $n >>= 8; } return chr(0x80 | strlen($b)) . $b; }
function ni_tlv(int $t, string $v): string { return chr($t) . ni_len(strlen($v)) . $v; }
function ni_int(int $n): string { $b = ''; do { $b = chr($n & 255) . $b; $n >>= 8; } while ($n > 0 && $n !== -1); if (ord($b[0]) & 0x80) $b = "\0" . $b; return ni_tlv(0x02, $b); }
function ni_oid(string $oid): string { $p = array_map('intval', explode('.', $oid)); $b = chr(40 * $p[0] + $p[1]);
  foreach (array_slice($p, 2) as $n) { $s = chr($n & 127); $n >>= 7; while ($n > 0) { $s = chr(0x80 | ($n & 127)) . $s; $n >>= 7; } $b .= $s; } return ni_tlv(0x06, $b); }
// a v2c request: GET (0xA0), GETNEXT (0xA1) or GETBULK (0xA5, with $a = non-repeaters, $b = max-repetitions)
function ni_msg(string $community, int $pdu, int $id, array $oids, int $a = 0, int $b = 0, int $ver = 1): string {   // ($ver: 1 = v2c, 0 = v1)
  $vb = ''; foreach ($oids as $o) $vb .= ni_tlv(0x30, ni_oid($o) . "\x05\x00");
  if ($ver === 3) {   // v3, no authentication, no privacy (user only): the user and the engine id travel as "user|engine-hex"
    [$user, $eh] = array_pad(explode('|', $community, 2), 2, ''); $eng = (string) @hex2bin($eh);
    $usm = ni_tlv(0x30, ni_tlv(0x04, $eng) . ni_int(0) . ni_int(0) . ni_tlv(0x04, $user) . ni_tlv(0x04, '') . ni_tlv(0x04, ''));
    return ni_tlv(0x30, ni_int(3) . ni_tlv(0x30, ni_int($id) . ni_int(65507) . ni_tlv(0x04, "\x04") . ni_int(3)) . ni_tlv(0x04, $usm)
      . ni_tlv(0x30, ni_tlv(0x04, $eng) . ni_tlv(0x04, '') . ni_tlv($pdu, ni_int($id) . ni_int($a) . ni_int($b) . ni_tlv(0x30, $vb))));
  }
  return ni_tlv(0x30, ni_int($ver) . ni_tlv(0x04, $community) . ni_tlv($pdu, ni_int($id) . ni_int($a) . ni_int($b) . ni_tlv(0x30, $vb)));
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
  $top = ni_read($pkt, 0); if (!$top || $top[0] !== 0x30) return null; $m = ni_seq($top[1]); if (count($m) < 3) return null;
  if ((int) ni_value(0x02, $m[0][1]) === 3) { if (count($m) < 4 || $m[3][0] !== 0x30) return null; $sc = ni_seq($m[3][1]); if (count($sc) < 3) return null;
    $pdu = $sc[2]; if (!in_array($pdu[0], [0xA2, 0xA8], true)) return null; $p = ni_seq($pdu[1]); if (count($p) < 4) return null;
    return ['id' => (int) ni_value(0x02, $p[0][1]), 'err' => $pdu[0] === 0xA8 ? 99 : (int) ni_value(0x02, $p[1][1]),
      'vars' => $pdu[0] === 0xA8 ? [] : array_map(fn ($vb) => (function ($x) { return count($x) === 2 ? [ni_oidstr($x[0][1]), ni_value($x[1][0], $x[1][1])] : ['', null]; })(ni_seq($vb[1])), ni_seq($p[3][1]))]; }
  if ($m[2][0] !== 0xA2) return null;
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
function ni_sys(array $ips, array $communities, int $ver = 1): array {
  $got = [];
  foreach ($communities as $ci => $c) { $left = array_values(array_diff($ips, array_keys($got))); if (!$left) break;
    $reqs = []; foreach ($left as $ip) $reqs[$ip] = [$ip, ni_msg($c, 0xA0, $id = ni_id(), array_values(NI_SYS), 0, 0, $ver), $id];
    foreach (ni_ask($reqs, 2.0) as $ip => $a) { if ($a['err']) continue; $v = array_column($a['vars'], 1, 0); $sys = [];
      foreach (NI_SYS as $k => $o) if (isset($v[$o]) && $v[$o] !== null && $v[$o] !== '') $sys[$k] = is_string($v[$o]) ? mb_substr(trim($v[$o]), 0, 200) : $v[$o];
      if ($sys) $got[$ip] = $sys + ['community' => $ci]; } }
  return $got;
}
// one column of a table (GETBULK until the answers leave the column) → [index => value]
function ni_column(string $ip, string $c, string $col, int $max = 128, int $ver = 1): array {   // (v1 has no GETBULK: one GETNEXT a row)
  $out = []; $at = $col;
  for ($round = 0; $round < ($ver ? max(8, intdiv($max, 20)) : $max) && count($out) < $max; $round++) {
    $a = ni_ask(['x' => [$ip, $ver ? ni_msg($c, 0xA5, $id = ni_id(), [$at], 0, 24, $ver) : ni_msg($c, 0xA1, $id = ni_id(), [$at], 0, 0, 0), $id]], 1.5)['x'] ?? null; if (!$a || $a['err'] || !$a['vars']) break;
    foreach ($a['vars'] as [$o, $v]) { if (strpos($o, "$col.") !== 0 || $v === null) break 2; $out[substr($o, strlen($col) + 1)] = $v; $at = $o; }
  }
  return $out;
}
// every interface of one device, with the rates from the counters kept last time
function ni_ifs(string $ip, string $c, array &$cnt, int $now, int $ver = 1): array {
  $col = []; foreach (['descr', 'oper', 'name', 'alias', 'speed', 'in', 'out'] as $k) $col[$k] = $ver || in_array($k, ['descr', 'oper'], true) ? ni_column($ip, $c, NI_IF[$k], 128, $ver) : [];
  if (!$col['in'] && !$col['descr']) return [];
  $hc = (bool) $col['in']; if (!$hc) { $col['in'] = ni_column($ip, $c, NI_IF['in32'], 128, $ver); $col['out'] = ni_column($ip, $c, NI_IF['out32'], 128, $ver); }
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

// ---- layer 2: who is plugged in where (read every 15 minutes from each SNMP device)
// LLDP (any maker) and CDP (Cisco) name the neighbour on each port; the bridge table (BRIDGE-MIB, Q-BRIDGE-MIB) lists the
// MAC addresses each switch port has seen; the ARP table ties MACs to IPv4 addresses. A host (a NAS, a server) has no
// bridge table, but its ARP table and its LLDP (when lldpd runs) still help.
const NI_L2 = ['lldpName' => '1.0.8802.1.1.2.1.4.1.1.9', 'lldpPort' => '1.0.8802.1.1.2.1.4.1.1.7', 'lldpPortDesc' => '1.0.8802.1.1.2.1.4.1.1.8',
  'lldpChassis' => '1.0.8802.1.1.2.1.4.1.1.5', 'lldpLocPort' => '1.0.8802.1.1.2.1.3.7.1.4', 'cdpId' => '1.3.6.1.4.1.9.9.23.1.2.1.1.6', 'cdpPort' => '1.3.6.1.4.1.9.9.23.1.2.1.1.7',
  'cdpAddr' => '1.3.6.1.4.1.9.9.23.1.2.1.1.4', 'bridgeIf' => '1.3.6.1.2.1.17.1.4.1.2', 'fdb' => '1.3.6.1.2.1.17.4.3.1.2', 'qfdb' => '1.3.6.1.2.1.17.7.1.2.2.1.2',
  'arp' => '1.3.6.1.2.1.4.22.1.2'];
function ni_mac($v): string {   // a MAC in any of the forms an agent gives → "aa:bb:cc:dd:ee:ff", or ''
  $v = (string) $v; if (strlen($v) === 6 && !preg_match('/^[0-9a-f]{6}$/i', $v)) $v = bin2hex($v);
  $h = strtolower(preg_replace('/[^0-9a-f]/i', '', $v)); return strlen($h) === 12 && $h !== '000000000000' ? implode(':', str_split($h, 2)) : '';
}
function ni_idxmac(string $idx): string { $p = explode('.', $idx); if (count($p) < 6) return ''; $p = array_slice($p, -6); return implode(':', array_map(fn ($x) => sprintf('%02x', (int) $x & 255), $p)); }
function ni_l2(string $ip, string $c, int $ver): array {
  $col = fn (string $k, int $max = 128) => ni_column($ip, $c, NI_L2[$k], $max, $ver);
  $out = ['lldp' => [], 'cdp' => [], 'fdb' => [], 'arp' => []];
  $names = $col('lldpName', 64);
  if ($names) { $port = $col('lldpPort', 64); $pdesc = $col('lldpPortDesc', 64); $ch = $col('lldpChassis', 64); $loc = $col('lldpLocPort', 96);
    foreach ($names as $idx => $n) { $p = explode('.', $idx); $lp = $p[1] ?? '';
      $out['lldp'][] = ['local' => (int) $lp, 'localName' => (string) ($loc[$lp] ?? ''), 'name' => mb_substr((string) $n, 0, 120), 'port' => mb_substr((string) ($pdesc[$idx] ?? '') ?: (string) ($port[$idx] ?? ''), 0, 80),
        'mac' => ni_mac($ch[$idx] ?? '') ?: ni_mac($port[$idx] ?? '')]; } }
  $cid = $col('cdpId', 64);
  if ($cid) { $cp = $col('cdpPort', 64); $ca = $col('cdpAddr', 64);
    foreach ($cid as $idx => $n) { $a = (string) ($ca[$idx] ?? ''); if (strlen($a) === 8 && ctype_xdigit($a)) $a = implode('.', array_map('hexdec', str_split($a, 2))); elseif (strlen($a) === 4) $a = implode('.', array_map('ord', str_split($a)));
      $out['cdp'][] = ['local' => (int) explode('.', $idx)[0], 'name' => mb_substr((string) $n, 0, 120), 'port' => mb_substr((string) ($cp[$idx] ?? ''), 0, 80), 'ip' => filter_var($a, FILTER_VALIDATE_IP) ? $a : '']; } }
  $fdb = $col('qfdb', 1024); $q = (bool) $fdb; if (!$fdb) $fdb = $col('fdb', 1024);
  if ($fdb) { $bif = $col('bridgeIf', 256);
    foreach ($fdb as $idx => $bp) { $m = ni_idxmac($idx); if (!$m || !(int) $bp) continue;
      $out['fdb'][] = ['mac' => $m, 'port' => (int) ($bif[(string) (int) $bp] ?? $bp), 'vlan' => $q ? (int) explode('.', $idx)[0] : 0]; } }
  foreach ($col('arp', 512) as $idx => $v) { $p = explode('.', $idx); if (count($p) < 5) continue; $m = ni_mac($v); if (!$m) continue;
    $out['arp'][] = ['ip' => implode('.', array_slice($p, -4)), 'mac' => $m, 'port' => (int) $p[0]]; }
  return $out + ['at' => time()];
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
    // a router (IGD): where its counters are asked (WANCommonInterfaceConfig) and its internet address and time up (WANIPConnection / WANPPPConnection)
    $base = preg_match('~<URLBase>\s*([^<]+)</URLBase>~i', $x, $bm) ? rtrim(trim($bm[1]), '/') : (function () use ($u) { $b = parse_url($u); return $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : ''); })();
    $igd = []; if (preg_match_all('~<service>(.*?)</service>~is', $x, $sv)) foreach ($sv[1] as $blk) { if (!preg_match('~<serviceType>\s*([^<]+)~i', $blk, $t) || !preg_match('~<controlURL>\s*([^<]+)~i', $blk, $c)) continue;
      $cu = preg_match('~^https?://~i', trim($c[1])) ? trim($c[1]) : $base . '/' . ltrim(trim($c[1]), '/');
      if (stripos($t[1], 'WANCommonInterfaceConfig') !== false) $igd['cic'] = [$cu, trim($t[1])];
      if (preg_match('/WAN(IP|PPP)Connection/i', $t[1]) && empty($igd['con'])) $igd['con'] = [$cu, trim($t[1])]; }
    if ($d['name'] === '' && $d['model'] === '' && !$igd) continue; $d = array_filter($d, fn ($v) => $v !== ''); if ($igd) $d['igd'] = $igd;
    // the root device's answer is the fullest: keep the one with the most said
    if (!isset($out[$ip]) || count($d) > count($out[$ip])) $out[$ip] = $d; }
  curl_multi_close($mh); return $out;
}

// A QNAP's own values (its MIB: 1.3.6.1.4.1.55062.1 · .10 storage, .12 system). The serial number is left out.
// Equipment (no login beyond the community): ENTITY-MIB's parts (chassis, modules, power, fans, CPUs: model, serial, hardware /
// firmware / software revisions, maker), HOST-RESOURCES (CPUs and their load, memory, disks, devices, installed software),
// the printer's serial (Printer-MIB) and the UPS's identity (UPS-MIB). Read every 6 hours; any table a device lacks is left out.
const NI_ENT = '1.3.6.1.2.1.47.1.1.1.1';
const NI_ENT_COLS = ['descr' => 2, 'class' => 5, 'name' => 7, 'hw' => 8, 'fw' => 9, 'sw' => 10, 'serial' => 11, 'maker' => 12, 'model' => 13];
const NI_ENT_CLASS = [1 => 'other', 2 => 'unknown', 3 => 'chassis', 4 => 'backplane', 5 => 'container', 6 => 'power supply', 7 => 'fan', 8 => 'sensor', 9 => 'module', 10 => 'port', 11 => 'stack', 12 => 'cpu', 13 => 'energy object', 14 => 'battery', 15 => 'storage drive'];
const NI_HR_DEV = [3 => 'processor', 4 => 'network', 5 => 'printer', 6 => 'disk', 10 => 'video', 11 => 'audio', 12 => 'coprocessor', 13 => 'keyboard', 14 => 'modem', 16 => 'pointing', 18 => 'tape', 20 => 'memory', 21 => 'flash memory'];
const NI_HR_STO = [2 => 'RAM', 3 => 'virtual memory', 4 => 'fixed disk', 5 => 'removable disk', 7 => 'CD / DVD', 8 => 'RAM disk', 9 => 'flash', 10 => 'network disk'];
function ni_txt($v): string { $v = is_string($v) ? trim(preg_replace('/[\x00-\x1f]+/', ' ', $v)) : (is_numeric($v) ? (string) $v : ''); return mb_substr($v, 0, 200); }
// HOST-RESOURCES storage (hrStorageTable): every disk, volume and memory area with its size and use, in bytes
function ni_storage(string $ip, string $c, int $ver): array {
  $st = ni_column($ip, $c, '1.3.6.1.2.1.25.2.3.1.2', 200, $ver); if (!$st) return [];
  $sd = ni_column($ip, $c, '1.3.6.1.2.1.25.2.3.1.3', 200, $ver); $su = ni_column($ip, $c, '1.3.6.1.2.1.25.2.3.1.4', 200, $ver); $sz = ni_column($ip, $c, '1.3.6.1.2.1.25.2.3.1.5', 200, $ver); $us = ni_column($ip, $c, '1.3.6.1.2.1.25.2.3.1.6', 200, $ver); $list = [];
  foreach ($st as $i => $t) { $u = (float) ($su[$i] ?? 0); $size = (float) ($sz[$i] ?? 0) * $u; if ($size <= 0) continue;
    $list[] = ['kind' => NI_HR_STO[(int) substr(strrchr((string) $t, '.'), 1)] ?? 'other', 'descr' => ni_txt($sd[$i] ?? ''), 'size' => $size, 'used' => (float) ($us[$i] ?? 0) * $u]; }
  return array_slice($list, 0, 60);
}
// the running programs (HOST-RESOURCES hrSWRunName): name => how many copies run; for Process monitors
function ni_procs(string $ip, string $c, int $ver): array {
  $names = ni_column($ip, $c, '1.3.6.1.2.1.25.4.2.1.2', 800, $ver); if (!$names) return [];
  $n = []; foreach ($names as $v) { $k = strtolower(ni_txt($v)); if ($k !== '' && strlen($k) <= 80) $n[$k] = ($n[$k] ?? 0) + 1; }
  arsort($n); return array_slice($n, 0, 400, true);
}
function ni_equipment(string $ip, string $c, int $ver): array {
  $out = ['at' => time()];
  $cls = ni_column($ip, $c, NI_ENT . '.5', 400, $ver);
  if ($cls) { $cols = []; foreach (NI_ENT_COLS as $k => $n) if ($k !== 'class') $cols[$k] = ni_column($ip, $c, NI_ENT . ".$n", 400, $ver);
    $parts = [];
    foreach ($cls as $i => $cl) { if (in_array((int) $cl, [8, 10], true)) continue;   // sensors and ports: the interfaces and monitors have those
      $p = ['class' => NI_ENT_CLASS[(int) $cl] ?? (string) $cl]; foreach ($cols as $k => $col) { $t = ni_txt($col[$i] ?? ''); if ($t !== '') $p[$k] = $t; }
      if (count($p) > 1 && (isset($p['serial']) || isset($p['model']) || isset($p['fw']) || isset($p['sw']) || isset($p['hw']) || in_array((int) $cl, [3, 6, 7, 9, 12, 14, 15], true))) $parts[] = $p; }
    if ($parts) $out['parts'] = array_slice($parts, 0, 120); }
  $types = ni_column($ip, $c, '1.3.6.1.2.1.25.3.2.1.2', 200, $ver);
  if ($types) { $descr = ni_column($ip, $c, '1.3.6.1.2.1.25.3.2.1.3', 200, $ver); $load = ni_column($ip, $c, '1.3.6.1.2.1.25.3.3.1.2', 200, $ver); $devs = []; $cpus = [];
    foreach ($types as $i => $t) { $kind = NI_HR_DEV[(int) substr(strrchr((string) $t, '.'), 1)] ?? 'other'; $d = ni_txt($descr[$i] ?? ''); if ($kind === 'processor') $cpus[] = ['descr' => $d, 'load' => isset($load[$i]) ? (int) $load[$i] : null]; elseif ($d !== '') $devs[] = ['kind' => $kind, 'descr' => $d]; }
    $out['host'] = ['cpus' => $cpus, 'devices' => array_slice($devs, 0, 80)]; }
  $mem = ni_column($ip, $c, '1.3.6.1.2.1.25.2.2', 2, $ver); if ($mem) $out['host']['memKB'] = (float) reset($mem);
  $sto = ni_storage($ip, $c, $ver); if ($sto) $out['host']['storage'] = $sto;
  $pr = ni_procs($ip, $c, $ver); if ($pr) { $out['host']['procs'] = $pr; $out['host']['procsAt'] = time(); }
  $sw = ni_column($ip, $c, '1.3.6.1.2.1.25.6.3.1.2', 2000, $ver);
  if ($sw) { $names = array_values(array_unique(array_filter(array_map('ni_txt', $sw)))); sort($names, SORT_NATURAL | SORT_FLAG_CASE); $out['host']['software'] = ['count' => count($names), 'names' => array_slice($names, 0, 1500)]; }
  $pr = ni_column($ip, $c, '1.3.6.1.2.1.43.5.1.1.17', 4, $ver); if ($pr && ($t = ni_txt(reset($pr))) !== '') $out['printer'] = ['serial' => $t];
  $ups = ni_column($ip, $c, '1.3.6.1.2.1.33.1.1', 8, $ver);
  if ($ups) { $u = []; foreach (['1.0' => 'maker', '2.0' => 'model', '3.0' => 'fw', '4.0' => 'agent', '5.0' => 'name'] as $i => $k) if (($t = ni_txt($ups[$i] ?? '')) !== '') $u[$k] = $t; if ($u) $out['ups'] = $u; }
  return $out;
}
const NI_QNAP = '1.3.6.1.4.1.55062.1';
function ni_qnap(string $ip, string $c, int $ver): array {
  $q = NI_QNAP; $sc = ['model' => "$q.12.3.0", 'firmware' => "$q.12.6.0", 'update' => "$q.12.7.0", 'cpuTemp' => "$q.12.10.0", 'sysTemp' => "$q.12.11.0",
    'cpu' => "$q.12.12.0", 'memTotal' => "$q.12.13.0", 'memFree' => "$q.12.14.0", 'memAvail' => "$q.12.15.0", 'power' => "$q.12.19.0"];
  // one small request a value, all sent at once: a model without fans or power (a cloud VM) makes the whole of one big request fail
  $reqs = []; foreach ($sc as $k => $o) $reqs[$k] = [$ip, ni_msg($c, 0xA0, $id = ni_id(), [$o], 0, 0, $ver), $id];
  $out = []; foreach (ni_ask($reqs, 2.0) as $k => $a) { if ($a['err'] || !$a['vars']) continue; $v = $a['vars'][0][1] ?? null;
    if ($v !== null && $v !== '') $out[$k] = is_string($v) ? mb_substr(trim($v), 0, 80) : $v; }
  if (!$out) return [];
  $tbl = function (string $base, array $cols) use ($ip, $c, $ver): array { $col = []; foreach ($cols as $k => $n) $col[$k] = ni_column($ip, $c, "$base.$n", 64, $ver);
    $rows = []; foreach (array_keys(reset($col) ?: []) as $i) { $r = []; foreach ($cols as $k => $n) if (isset($col[$k][$i])) $r[$k] = is_string($col[$k][$i]) ? mb_substr(trim($col[$k][$i]), 0, 60) : $col[$k][$i]; $rows[] = $r; } return $rows; };
  $out['fans'] = $tbl("$q.12.9.1", ['name' => 2, 'rpm' => 3]);
  $out['disks'] = $tbl("$q.10.2.1", ['model' => 4, 'status' => 7, 'temp' => 8, 'size' => 9]);
  $out['vols'] = $tbl("$q.10.9.1", ['name' => 8, 'size' => 3, 'free' => 4, 'status' => 5]);
  return $out;
}
function ni_is_qnap(array $sys): bool { return strpos((string) ($sys['oid'] ?? ''), '1.3.6.1.4.1.55062') === 0 || strpos((string) ($sys['oid'] ?? ''), '1.3.6.1.4.1.24681') === 0 || stripos((string) ($sys['descr'] ?? ''), 'qnap') !== false; }

// SNMP v3 is on? An empty discovery request (no user): a v3 agent answers with a report that carries its engine id.
function ni_v3(string $ip): ?string {
  $id = ni_id(); $usm = ni_tlv(0x30, ni_tlv(0x04, '') . ni_int(0) . ni_int(0) . ni_tlv(0x04, '') . ni_tlv(0x04, '') . ni_tlv(0x04, ''));
  $pkt = ni_tlv(0x30, ni_int(3) . ni_tlv(0x30, ni_int($id) . ni_int(65507) . ni_tlv(0x04, "\x04") . ni_int(3)) . ni_tlv(0x04, $usm)
    . ni_tlv(0x30, ni_tlv(0x04, '') . ni_tlv(0x04, '') . ni_tlv(0xA0, ni_int($id) . ni_int(0) . ni_int(0) . ni_tlv(0x30, ''))));
  if (!($s = ni_udp())) return null; @stream_socket_sendto($s, $pkt, 0, "$ip:161"); $got = null;
  ni_recv($s, microtime(true) + 1.5, function ($buf) use (&$got) { $top = ni_read($buf, 0); if (!$top) return; $m = ni_seq($top[1]);
    if (count($m) >= 3 && (int) ni_value(0x02, $m[0][1]) === 3) { $u = ni_seq((ni_read($m[2][1], 0) ?: [0, ''])[1]); $got = isset($u[0]) ? bin2hex($u[0][1]) : ''; } }, function () use (&$got) { return $got !== null; });
  fclose($s); return $got;
}
// UPnP straight from one device: a unicast M-SEARCH to it, then its usual description addresses → [location => server]
function ni_upnp_direct(string $ip): array {
  $out = []; if ($s = ni_udp()) { $msg = "M-SEARCH * HTTP/1.1\r\nHOST: $ip:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: upnp:rootdevice\r\nUSER-AGENT: PluginsCraft/1.0 UPnP/1.1 NetCraft\r\n\r\n";
    @stream_socket_sendto($s, $msg, 0, "$ip:1900"); @stream_socket_sendto($s, str_replace('upnp:rootdevice', 'ssdp:all', $msg), 0, "$ip:1900");
    ni_recv($s, microtime(true) + 2.0, function ($buf) use (&$out) { if (preg_match('/^LOCATION:\s*(\S+)/mi', $buf, $m)) $out[$m[1]] = preg_match('/^SERVER:\s*(.+)$/mi', $buf, $sv) ? trim($sv[1]) : ''; }, fn () => false); fclose($s); }
  if (!$out && function_exists('curl_init')) foreach (['5000/rootDesc.xml', '1900/rootDesc.xml', '1900/igd.xml', '49152/description.xml', '49152/rootDesc.xml', '52869/picsdesc.xml', '2048/root.sxml', '80/rootDesc.xml'] as $p) {
    [$port, $path] = explode('/', $p, 2); $u = "http://$ip:$port/$path"; $h = curl_init($u); curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 2, CURLOPT_CONNECTTIMEOUT => 1, CURLOPT_RANGE => '0-65535']);
    $x = (string) curl_exec($h); if (curl_getinfo($h, CURLINFO_RESPONSE_CODE) === 200 && stripos($x, '<root') !== false) { $out[$u] = ''; curl_close($h); break; } curl_close($h); }
  return $out;
}
// a router's own counters through UPnP IGD (no password): bytes in and out, link speeds, the internet address, time up
function ni_soap(string $url, string $svc, string $act): array {
  $body = '<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:' . $act . ' xmlns:u="' . $svc . '"/></s:Body></s:Envelope>';
  $h = curl_init($url); curl_setopt_array($h, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 3, CURLOPT_CONNECTTIMEOUT => 2,
    CURLOPT_HTTPHEADER => ['Content-Type: text/xml; charset="utf-8"', "SOAPAction: \"$svc#$act\""]]);
  $x = (string) curl_exec($h); curl_close($h); $o = []; if (preg_match_all('~<(New\w+)>([^<]*)</\1>~', $x, $m, PREG_SET_ORDER)) foreach ($m as $g) $o[substr($g[1], 3)] = $g[2]; return $o;
}
function ni_igd(array $igd, string $ip, array &$cnt, int $now): array {
  $r = []; $cic = $igd['cic'] ?? null; $con = $igd['con'] ?? null;
  if ($cic) { $in = ni_soap($cic[0], $cic[1], 'GetTotalBytesReceived')['TotalBytesReceived'] ?? null; $out = ni_soap($cic[0], $cic[1], 'GetTotalBytesSent')['TotalBytesSent'] ?? null;
    $l = ni_soap($cic[0], $cic[1], 'GetCommonLinkProperties');
    if (is_numeric($in) && is_numeric($out)) { $in = (float) $in; $out = (float) $out; $p = $cnt["igd:$ip"] ?? null; $dt = $now - (int) ($p['at'] ?? 0);
      if ($p && $dt > 0 && $dt < 3600 && $in >= $p['in'] && $out >= $p['out']) { $r['inBps'] = (int) round(($in - $p['in']) * 8 / $dt); $r['outBps'] = (int) round(($out - $p['out']) * 8 / $dt); }
      $cnt["igd:$ip"] = ['at' => $now, 'in' => $in, 'out' => $out]; $r['inTotal'] = $in; $r['outTotal'] = $out; }
    if (!empty($l['Layer1DownstreamMaxBitRate'])) $r['down'] = (int) $l['Layer1DownstreamMaxBitRate']; if (!empty($l['Layer1UpstreamMaxBitRate'])) $r['up'] = (int) $l['Layer1UpstreamMaxBitRate'];
    if (!empty($l['PhysicalLinkStatus'])) $r['link'] = $l['PhysicalLinkStatus']; }
  if ($con) { $x = ni_soap($con[0], $con[1], 'GetExternalIPAddress')['ExternalIPAddress'] ?? ''; if ($x !== '') $r['wan'] = $x;
    $st = ni_soap($con[0], $con[1], 'GetStatusInfo'); if (isset($st['Uptime']) && is_numeric($st['Uptime'])) $r['uptime'] = (int) $st['Uptime']; if (!empty($st['ConnectionStatus'])) $r['status'] = $st['ConnectionStatus']; }
  return $r ? $r + ['at' => $now] : [];
}

// 🔎 one device, by hand (right-click › Test what it speaks): every SNMP version and community, UPnP, its web page. What works is kept for it.
function ni_test(string $ip, array $extra = [], array $users = []): array {
  $s = ni_settings(); $rows = []; $now = time(); $comms = array_values(array_unique(array_merge($extra, $s['communities'], ['public', 'private'])));
  $found = null; foreach ([1 => 'v2c', 0 => 'v1'] as $v => $vn) { foreach ($comms as $c) { $x = ni_sys([$ip], [$c], $v); if ($x) { $found = [$c, $v, $x[$ip]]; break 2; } } }
  $e = ni_v3($ip);
  // v3 with a user and no passwords (noAuthNoPriv): each user name given, then the old saved one
  if (!$found && $e !== null) foreach (array_values(array_unique(array_merge($users, isset($s['own'][$ip]['u']) ? [$s['own'][$ip]['u']] : []))) as $u) {
    $x = ni_sys([$ip], ["$u|$e"], 3); if ($x) { $found = ["$u|$e", 3, $x[$ip], $u]; break; } }
  $shown = fn ($c) => in_array($c, ['public', 'private'], true) ? "“$c”" : 'your community';
  $rows[] = $found ? ['what' => 'SNMP ' . [0 => 'v1', 1 => 'v2c', 3 => 'v3'][$found[1]], 'ok' => true, 'said' => 'answers with ' . ($found[1] === 3 ? "user “{$found[3]}” (no passwords)" : $shown($found[0])) . ': ' . mb_substr(($found[2]['name'] ?? '') . ' · ' . ($found[2]['descr'] ?? ''), 0, 120)]
    : ['what' => 'SNMP v1 / v2c', 'ok' => false, 'said' => 'no answer with ' . count($comms) . ' communities (off, or another community)'];
  if (!$found || $found[1] !== 3) $rows[] = $e !== null ? ['what' => 'SNMP v3', 'ok' => true, 'said' => 'on: give its user name to read it' . ($users ? ' (that user did not answer: it may need passwords)' : '')] : ['what' => 'SNMP v3', 'ok' => false, 'said' => 'no answer'];
  $ni = jread('netinfo', ['devices' => []]); $cnt = jread('netinfo-counters', []);
  if ($found) { $all = jread('netinfo-settings', []); $all['own'][$ip] = ['c' => $found[0], 'v' => $found[1]] + ($found[1] === 3 ? ['u' => $found[3]] : []); jwrite('netinfo-settings', $all);
    $ifs = ni_ifs($ip, $found[0], $cnt, $now, $found[1]); $sys = array_diff_key($found[2], ['community' => 1]);
    $ni['devices'][$ip]['snmp'] = ['sys' => $sys, 'c' => 'own', 'v' => $found[1], 'at' => $now, 'ifs' => $ifs];
    $rows[] = ['what' => 'Interfaces', 'ok' => (bool) $ifs, 'said' => $ifs ? count($ifs) . ' ports read (traffic shows from the next read, in 5 minutes)' : 'none given'];
    if (ni_is_qnap($sys)) { $qn = ni_qnap($ip, $found[0], $found[1]); if ($qn) $ni['devices'][$ip]['snmp']['qnap'] = $qn;
      $rows[] = ['what' => 'QNAP', 'ok' => (bool) $qn, 'said' => $qn ? trim(($qn['model'] ?? '') . ' · ' . count($qn['disks'] ?? []) . ' disks, ' . count($qn['vols'] ?? []) . ' volumes, ' . count($qn['fans'] ?? []) . ' fans' . (isset($qn['cpuTemp']) ? " · CPU {$qn['cpuTemp']} °C" : '')) : 'its own values did not answer']; } }
  $up = ni_upnp_fetch([$ip => ni_upnp_direct($ip)]);
  if (isset($up[$ip])) { $u = $up[$ip]; $ni['devices'][$ip]['upnp'] = $u + ['at' => $now];
    $rows[] = ['what' => 'UPnP', 'ok' => true, 'said' => trim(($u['name'] ?? '') . ' · ' . ($u['maker'] ?? '') . ' ' . ($u['model'] ?? ''), ' ·')];
    if (!empty($u['igd'])) { $g = ni_igd($u['igd'], $ip, $cnt, $now); if ($g) $ni['devices'][$ip]['igd'] = $g;
      $rows[] = ['what' => 'Router (IGD)', 'ok' => (bool) $g, 'said' => $g ? 'internet traffic, link speed' . (isset($g['wan']) ? ', internet address' : '') . ' (rates from the next read)' : 'listed, but it did not answer'] ; } }
  else $rows[] = ['what' => 'UPnP', 'ok' => false, 'said' => 'no answer (off on this device: a router’s admin page can turn it on)'];
  if (function_exists('curl_init')) foreach (['https', 'http'] as $sc) { $h = curl_init("$sc://$ip/"); curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 3, CURLOPT_CONNECTTIMEOUT => 2, CURLOPT_HEADER => true, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_RANGE => '0-32767']);
    $x = (string) curl_exec($h); $code = curl_getinfo($h, CURLINFO_RESPONSE_CODE); curl_close($h); if (!$code) continue;
    $rows[] = ['what' => 'Web page', 'ok' => $code < 400, 'said' => "$sc · HTTP $code" . (preg_match('/^Server:[ \t]*(\S.*)$/mi', $x, $m) ? ' · ' . mb_substr(trim($m[1]), 0, 50) : '') . (preg_match('~<title>\s*([^<]{1,60})~i', $x, $m) ? ' · “' . trim($m[1]) . '”' : '')]; break; }
  $ni['devices'][$ip]['tested'] = $now; jwrite('netinfo', $ni); jwrite('netinfo-counters', $cnt);
  return $rows;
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
      $sys = ni_sys(array_values(array_diff($alive, array_keys($s['own']))), $s['communities']); foreach ($s['own'] as $ip => $o) if (isset($D[$ip]['snmp'])) $sys[$ip] = $D[$ip]['snmp']['sys'] + ['community' => 'own'];
      foreach ($sys as $ip => $x) { $D[$ip]['snmp'] = ['sys' => array_diff_key($x, ['community' => 1]), 'c' => $x['community'], 'at' => $now] + ($D[$ip]['snmp'] ?? []); }
      foreach ($D as $ip => &$x) if (isset($x['snmp']) && !isset($sys[$ip])) $x['snmp']['miss'] = ($x['snmp']['miss'] ?? 0) + 1; unset($x);
      $ni['sweepAt'] = $now; $said[] = count($sys) . ' answer SNMP';
    }
    if ($now - (int) ($ni['snmpAt'] ?? 0) >= 290) {   // the ones that answer: system and interfaces every 5 minutes (24 a pass at most)
      $cnt = jread('netinfo-counters', []); $n = 0; $GQ = jread('gather-queue', []); $GD = [];   // (🧲 Gather everything asks for a device's equipment now)
      foreach ($D as $ip => &$x) { if (empty($x['snmp']) || ($x['snmp']['miss'] ?? 0) >= 3 || $n >= 24) continue; $n++;
        $own = $s['own'][$ip] ?? null; $c = $own ? (string) $own['c'] : ($s['communities'][(int) ($x['snmp']['c'] ?? 0)] ?? $s['communities'][0]); $v = $own ? (int) ($own['v'] ?? 1) : 1;
        $sys = ni_sys([$ip], [$c], $v);
        if (!$sys && $v === 3 && !empty($own['u']) && ($e = ni_v3((string) $ip)) !== null) { $c = "{$own['u']}|$e"; $sys = ni_sys([$ip], [$c], 3);   // (a new engine id after a restart)
          if ($sys) { $all = jread('netinfo-settings', []); $all['own'][$ip]['c'] = $c; jwrite('netinfo-settings', $all); } }
        if (!$sys) { $x['snmp']['quiet'] = ($x['snmp']['quiet'] ?? 0) + 1; continue; }
        $x['snmp']['sys'] = array_diff_key($sys[$ip], ['community' => 1]); $x['snmp']['quiet'] = 0; $x['snmp']['at'] = $now; $x['snmp']['ifs'] = ni_ifs($ip, $c, $cnt, $now, $v);
        if (ni_is_qnap($x['snmp']['sys'])) { $qn = ni_qnap((string) $ip, $c, $v); if ($qn) $x['snmp']['qnap'] = $qn; }
        if ($now - (int) ($x['snmp']['l2']['at'] ?? 0) >= 870) $x['snmp']['l2'] = ni_l2((string) $ip, $c, $v);
        if (isset($GQ[$ip]) || $now - (int) ($x['snmp']['equip']['at'] ?? 0) >= 6 * 3600) { $neq = ni_equipment((string) $ip, $c, $v); if (!empty($x['snmp']['equip'])) inv_note_changes((string) $ip, equip_sig((array) $x['snmp']['equip']), equip_sig($neq), 'snmp'); $x['snmp']['equip'] = $neq; if (isset($GQ[$ip])) $GD[$ip] = $GQ[$ip]; }
        // the disks again every 15 minutes (a nearly full disk should not wait six hours): sizes only, cheap
        elseif (!empty($x['snmp']['equip']['host']['storage']) && $now - (int) ($x['snmp']['equip']['host']['storageAt'] ?? $x['snmp']['equip']['at'] ?? 0) >= 870) { $sto = ni_storage((string) $ip, $c, $v); if ($sto) { $x['snmp']['equip']['host']['storage'] = $sto; $x['snmp']['equip']['host']['storageAt'] = $now; }
          $pr = ni_procs((string) $ip, $c, $v); if ($pr) { $x['snmp']['equip']['host']['procs'] = $pr; $x['snmp']['equip']['host']['procsAt'] = $now; } } }
      if ($GD) { $Q2 = jread('gather-queue', []); foreach ($GD as $qi => $qt) if (($Q2[$qi] ?? null) === $qt) unset($Q2[$qi]); jwrite('gather-queue', $Q2); }   // (only the asks it answered)
      // routers that answer UPnP IGD: their internet counters, every 5 minutes too
      foreach ($D as $ip => &$x) if (!empty($x['upnp']['igd'])) { $g = ni_igd($x['upnp']['igd'], (string) $ip, $cnt, $now); if ($g) $x['igd'] = $g; } unset($x);
      unset($x); jwrite('netinfo-counters', $cnt); $ni['snmpAt'] = $now; if ($n) $said[] = "$n read by SNMP";
    }
  }
  foreach ($D as $ip => $x) if (max((int) ($x['upnp']['at'] ?? 0), (int) ($x['snmp']['at'] ?? 0)) < $now - 7 * 86400) unset($D[$ip]);   // a week silent: gone
  unset($D); $ni['at'] = $now; jwrite('netinfo', $ni);
  return $said ? implode(', ', $said) : 'nothing due';
}

return ['name' => 'Network info', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 280; }, 'run' => function (): string { return netinfo_task(); }];
