<?php
/* 📡 Network scan: what is on the home network. Angry-IP-style finding, kept as devices for watching (WhatsUp-style).
   Settings: data/scan.json (ranges, ports, how often, on). One job at a time in data/scan-state.json, with a cursor:
   SCAN_SLICE addresses a pass, so the worker stays quick (status, weather and the rest never wait long).
   Per address: TCP connects to the ports (all at once), ICMP ping (craft-trace pings data/scan-targets.txt into data/scan-ping/),
   the MAC from the ARP table (/proc/net/arp: only this server's own network segment), IPv6 neighbours (ip -6 neigh, same segment),
   the reverse name (PTR, a few new ones a pass, kept in data/device-names.json) and the maker (data/oui.json, built once from IEEE's list).
   Result: data/devices.json (private: served only to the owner and admins through server/api.php). Only private ranges are scanned. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

const SCAN_SLICE = 32;          // addresses a pass
const SCAN_MAX = 1024;          // addresses a job (a /22)
const SCAN_FORGET = 30 * 86400; // a device not kept and not seen for this long is dropped

// no range saved: the networks this server itself is on (found each time, so a new router or address range is followed);
// container bridges (docker, lxc, veth, virbr, br-…) left out
function scan_own_ranges(): array {
  $out = []; if (!function_exists('shell_exec')) return $out;
  foreach (explode("\n", (string) @shell_exec('ip -4 -o addr show 2>/dev/null')) as $l) {
    if (!preg_match('~^\d+:\s+(\S+)\s+inet\s+(\d+\.\d+\.\d+\.\d+)/(\d+)~', trim($l), $m) || preg_match('/^(lo|docker|lxc|veth|virbr|br-[0-9a-f]|tun|tap|wg)/', $m[1])) continue;
    if (!scan_private($m[2])) continue; $bits = max(22, (int) $m[3]);
    $out[] = long2ip(ip2long($m[2]) & (-1 << (32 - $bits))) . "/$bits";
  }
  return array_values(array_unique($out));
}
function scan_settings(): array { $s = jread('scan', []) + ['ranges' => [], 'ports' => [22, 80, 443, 445, 3389, 8080], 'every' => 21600, 'on' => false];
  $s['auto'] = !$s['ranges']; if ($s['auto']) $s['ranges'] = scan_own_ranges(); return $s; }

// only home-network addresses: 10/8, 172.16/12, 192.168/16, 100.64/10 (the provider's shared space is left out on purpose: not yours)
function scan_private(string $ip): bool { return (bool) preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $ip) && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false; }

// "192.168.43.0/24", "192.168.43.10-60", "192.168.43.10-192.168.43.60" or one address → the addresses (null: not allowed / too many).
// A line may name its own ports after the range ("192.168.43.50 8006 9443"): those go in $lp (address → ports) for that line's addresses.
function scan_line_ports(string $line, ?string &$range = null): array {
  $t = preg_split('/[\s,;:]+/', trim($line)); $range = (string) array_shift($t);
  return array_values(array_unique(array_filter(array_map('intval', $t), fn ($p) => $p > 0 && $p < 65536)));
}
function scan_expand(array $ranges, ?string &$why = null, ?array &$lp = null): ?array {
  $out = []; $lp = [];
  foreach ($ranges as $line) {
    $own = scan_line_ports((string) $line, $r); if ($r === '') continue;
    if (count($own) > 32) { $why = "$r: 32 ports a line at most"; return null; }
    if (preg_match('~^(\d+\.\d+\.\d+\.\d+)/(\d+)$~', $r, $m)) { $bits = (int) $m[2]; if ($bits < 22 || $bits > 32) { $why = "$r: from /22 to /32 only"; return null; }
      $base = ip2long($m[1]) & (-1 << (32 - $bits)); $n = 1 << (32 - $bits); $a = $bits >= 31 ? $base : $base + 1; $b = $bits >= 31 ? $base + $n - 1 : $base + $n - 2; }
    elseif (preg_match('~^(\d+\.\d+\.\d+\.)(\d+)-(\d+)$~', $r, $m)) { $a = ip2long($m[1] . $m[2]); $b = ip2long($m[1] . $m[3]); }
    elseif (preg_match('~^(\d+\.\d+\.\d+\.\d+)-(\d+\.\d+\.\d+\.\d+)$~', $r, $m)) { $a = ip2long($m[1]); $b = ip2long($m[2]); }
    elseif (filter_var($r, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { $a = $b = ip2long($r); }
    else { $why = "$r: not a range (192.168.43.0/24, 192.168.43.10-60 or one address)"; return null; }
    if ($a === false || $b === false || $b < $a) { $why = "$r: not a range"; return null; }
    if (!scan_private(long2ip($a)) || !scan_private(long2ip($b))) { $why = "$r: home-network addresses only (10.x, 172.16–31.x, 192.168.x)"; return null; }
    for ($i = $a; $i <= $b; $i++) { $out[long2ip($i)] = true; if ($own) $lp[long2ip($i)] = array_values(array_unique(array_merge($lp[long2ip($i)] ?? [], $own))); if (count($out) > SCAN_MAX) { $why = 'more than ' . SCAN_MAX . ' addresses: scan a smaller range'; return null; } }
  }
  return array_keys($out);
}

// which ports answer, for many addresses at once (one select loop, like home_check)
// (stream_select watches 1,024 sockets at most (FD_SETSIZE): many addresses × many ports go in batches under that)
const SCAN_SOCKETS = 480;
function scan_ports(array $ips, array $ports, float $wait = 1.5, ?array &$rtt = null): array {
  // $rtt: each address's first answer in ms, open OR refused: a closed port answers at once (a TCP reset), so it proves the device is there
  // (the TCP ping: the worker is not root, so no ICMP of its own; Angry IP's "TCP port probe" works the same way)
  $rtt = $rtt ?? [];
  if (!$ports) return array_fill_keys($ips, []);
  $per = max(1, intdiv(SCAN_SOCKETS, count($ports))); if (count($ips) > $per) { $open = []; foreach (array_chunk($ips, $per) as $c) { $r = []; $open += scan_ports($c, $ports, $wait, $r); $rtt += $r; } return $open; }
  if (count($ports) > SCAN_SOCKETS) { $open = array_fill_keys($ips, []); foreach (array_chunk($ports, SCAN_SOCKETS) as $pc) { $r = []; foreach (scan_ports($ips, $pc, $wait, $r) as $ip => $l) $open[$ip] = array_merge($open[$ip], $l);
      foreach ($r as $ip => $ms) $rtt[$ip] = min($rtt[$ip] ?? $ms, $ms); }
    foreach ($open as &$l) sort($l); unset($l); return $open; }
  $socks = []; $open = array_fill_keys($ips, []); $t0 = microtime(true);
  foreach ($ips as $ip) foreach ($ports as $p) { $s = @stream_socket_client("tcp://$ip:$p", $en, $es, $wait, STREAM_CLIENT_CONNECT | STREAM_CLIENT_ASYNC_CONNECT); if ($s) { stream_set_blocking($s, false); $socks["$ip|$p"] = $s; } }
  while ($socks && microtime(true) - $t0 < $wait) { $w = $socks; $r = $e = null; if (@stream_select($r, $w, $e, 0, 50000) === false) break;
    $ms = (int) round((microtime(true) - $t0) * 1000);
    foreach ($w as $s) { $k = array_search($s, $socks, true); [$ip, $p] = explode('|', $k);
      $ok = @stream_socket_get_name($s, true) !== false; if ($ok) $open[$ip][] = (int) $p;
      // refused within the wait = a reset came back = there; (no route / unreachable answers too, but only after seconds: past the wait)
      $rtt[$ip] = min($rtt[$ip] ?? $ms, $ms); fclose($s); unset($socks[$k]); } }
  foreach ($socks as $s) fclose($s);
  foreach ($open as &$l) sort($l); unset($l);
  return $open;
}

// 🏓 the quick ping: one knock on a few common ports, half a second, all addresses at once → address => ms (only those that answered)
const SCAN_PING_PORTS = [80, 443, 22, 445, 3389, 7, 139, 8080];
function scan_tcpping(array $ips, float $wait = 0.5, array $ports = SCAN_PING_PORTS): array { $rtt = []; if ($ips) scan_ports($ips, $ports, $wait, $rtt); return $rtt; }

// 🌐 web detect: on each web port, the Server header, the page title and the answer code (what a QNAP, Proxmox, printer or camera calls itself)
const SCAN_WEB_PORTS = [80, 443, 8080, 8443, 8000, 8006, 8888, 5000, 5001, 81, 9443, 7443];
const SCAN_WEB_TLS = [443, 8443, 8006, 5001, 9443, 7443];
function scan_web(array $targets): array {   // [ip => [ports]] → [ip => [ {port, code, server, title, where}… ]]
  $out = []; if (!$targets || !function_exists('curl_multi_init')) return $out;
  $mh = curl_multi_init(); $hs = []; $hdr = [];
  foreach ($targets as $ip => $ports) foreach ($ports as $p) {
    $url = (in_array($p, SCAN_WEB_TLS, true) ? 'https' : 'http') . "://$ip:$p/"; $h = curl_init($url); $k = "$ip|$p"; $hdr[$k] = ['server' => '', 'where' => ''];
    curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 2, CURLOPT_TIMEOUT => 2, CURLOPT_CERTINFO => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0,
      CURLOPT_RANGE => '0-8191', CURLOPT_USERAGENT => 'PluginsCraft-NetScan/1.0', CURLOPT_ENCODING => '',
      CURLOPT_HEADERFUNCTION => function ($c, $line) use (&$hdr, $k) { if (preg_match('/^Server:\s*(.+)$/i', trim($line), $m)) $hdr[$k]['server'] = mb_substr(trim($m[1]), 0, 80);
        if (preg_match('/^Location:\s*(.+)$/i', trim($line), $m)) $hdr[$k]['where'] = mb_substr(trim($m[1]), 0, 120); return strlen($line); }]);
    curl_multi_add_handle($mh, $h); $hs[$k] = $h; }
  do { curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 0.3); } while ($run);
  foreach ($hs as $k => $h) { [$ip, $p] = explode('|', $k); $code = (int) curl_getinfo($h, CURLINFO_HTTP_CODE); $body = (string) curl_multi_getcontent($h);
    $title = preg_match('~<title[^>]*>(.*?)</title>~is', $body, $m) ? mb_substr(trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8'))), 0, 100) : '';
    if (!mb_check_encoding($title, 'UTF-8')) $title = mb_convert_encoding($title, 'UTF-8', 'ISO-8859-1');
    $exp = null; foreach ((array) curl_getinfo($h, CURLINFO_CERTINFO) as $c) { if (!empty($c['Expire date']) && ($t = strtotime($c['Expire date']))) { $exp = $t; break; } }   // (the site's own certificate comes first)
    if ($code > 0) $out[$ip][] = ['port' => (int) $p, 'code' => $code, 'server' => $hdr[$k]['server'], 'title' => $title, 'where' => $hdr[$k]['where'], 'tls' => in_array((int) $p, SCAN_WEB_TLS, true), 'certEnds' => $exp];
    curl_multi_remove_handle($mh, $h); curl_close($h); }
  curl_multi_close($mh); return $out;
}

// the ARP table: IPv4 → MAC (complete entries only: flag 0x2)
function scan_arp(): array {
  $out = [];
  foreach (array_slice(@file('/proc/net/arp', FILE_IGNORE_NEW_LINES) ?: [], 1) as $l) { $p = preg_split('/\s+/', trim($l));
    if (count($p) >= 4 && (hexdec($p[2]) & 0x2) && $p[3] !== '00:00:00:00:00:00') $out[$p[0]] = strtolower($p[3]); }
  return $out;
}

// IPv6 neighbours: MAC → their global addresses (link-local fe80:: left out: it never leaves the segment)
function scan_neigh6(): array {
  $out = []; if (!function_exists('shell_exec')) return $out;
  foreach (explode("\n", (string) @shell_exec('ip -6 neigh show 2>/dev/null')) as $l) {
    if (!preg_match('~^([0-9a-f:]+)\s.*lladdr\s+([0-9a-f:]{17})\s+(\S+)~i', trim($l), $m) || in_array(strtoupper($m[3]), ['FAILED', 'INCOMPLETE'], true)) continue;
    if (preg_match('/^fe80:/i', $m[1])) continue; $out[strtolower($m[2])][] = strtolower($m[1]);
  }
  return $out;
}

// an IPv6 address made from this MAC (EUI-64: the stable kind, it keeps its ending)
function scan_eui64(string $v6, string $mac): bool {
  $b = array_map('hexdec', explode(':', $mac)); if (count($b) !== 6) return false; $b[0] ^= 0x02;
  $tail = sprintf('%02x%02x:%02xff:fe%02x:%02x%02x', $b[0], $b[1], $b[2], $b[3], $b[4], $b[5]);
  $full = inet_pton($v6); if ($full === false) return false; $h = bin2hex(substr($full, 8));
  return $h === str_replace(':', '', $tail);
}

// the maker from the MAC's first half (IEEE's list, built once into data/oui.json; a phone's private random MAC says so)
function scan_vendor(string $mac, ?array &$oui): string {
  if ($mac === '') return '';
  if (hexdec(substr($mac, 0, 2)) & 0x02) return 'private (random) MAC';
  if ($oui === null) $oui = jread('oui', []);
  $h = strtoupper(str_replace(':', '', $mac));   // (the smallest block first: MA-S 36 bits, MA-M 28, then the usual 24)
  return (string) ($oui['36:' . substr($h, 0, 9)] ?? $oui['28:' . substr($h, 0, 7)] ?? $oui[substr($h, 0, 6)] ?? '');
}
function scan_build_oui(): string {
  // Wireshark's "manuf" (IEEE's list, kept for tools to fetch: IEEE's own site turns scripts away); IEEE's CSV as the fallback
  $src = ['https://www.wireshark.org/download/automated/data/manuf', 'https://standards-oui.ieee.org/oui/oui.csv'];
  // built again when the format is new (v3: the small MA-M / MA-S blocks too), monthly, or a day after a failed try
  $st = jread('oui-state', ['at' => 0]); $age = time() - (int) $st['at']; $good = ($st['n'] ?? 0) >= 1000;
  if (($st['v'] ?? 0) === 3 && is_file(pc_data() . '/oui.json') && ($good ? $age < 30 * 86400 : $age < 86400)) return '';
  $map = []; $code = 0;
  foreach ($src as $u) { [$code, $b] = http($u, false, 60); if ($code !== 200) continue;
    foreach (explode("\n", $b) as $l) {
      if (str_ends_with($u, 'manuf')) { $r = explode("\t", rtrim($l)); if (count($r) < 2) continue; $nm = trim($r[2] ?? $r[1]);
        if (preg_match('/^([0-9A-F]{2}):([0-9A-F]{2}):([0-9A-F]{2})$/i', $r[0], $m)) $map[strtoupper($m[1] . $m[2] . $m[3])] = $nm;
        elseif (preg_match('~^((?:[0-9A-F]{2}:){5}[0-9A-F]{2})/(28|36)$~i', $r[0], $m)) $map[$m[2] . ':' . substr(strtoupper(str_replace(':', '', $m[1])), 0, intdiv((int) $m[2], 4))] = $nm; }
      else { $r = str_getcsv($l); if (count($r) >= 3 && preg_match('/^[0-9A-F]{6}$/', $r[1])) $map[$r[1]] = trim($r[2]); } }
    if (count($map) >= 1000) break; }
  jwrite('oui-state', ['at' => time(), 'v' => 3, 'code' => $code, 'n' => count($map)]);   // (a failed try leaves the old list in use)
  if (count($map) < 1000) return "maker list not built (answered $code)";
  jwrite('oui', $map); return 'maker list built (' . count($map) . ')';
}

// a ping result for this address, if craft-trace made one since $since
function scan_ping(string $ip, int $since): ?array {
  $f = pc_data() . "/scan-ping/$ip.txt"; if (!is_file($f) || filemtime($f) < $since) return null;
  $t = (string) file_get_contents($f); $loss = preg_match('/(\d+)% packet loss/', $t, $m) ? (int) $m[1] : 100;
  // ttl= of the first reply: a hint at the system (64 Linux / macOS / Android, 128 Windows, 255 network gear; a host can change its own)
  $ttl = preg_match('/ttl=(\d+)/', $t, $m) ? (int) $m[1] : null;
  return ['up' => $loss < 100, 'ms' => preg_match('~= [\d.]+/([\d.]+)/~', $t, $m) ? round((float) $m[1], 1) : null, 'at' => filemtime($f), 'ttl' => $ttl];
}

// the addresses craft-trace pings: the running job's, else the kept and watched devices
// what craft-trace pings: the running scan's next addresses AND every kept or watched device (a device ticked mid-scan is pinged at once)
function scan_targets(array $ips = []): void {
  $kept = array_keys(array_filter(jread('devices', ['devices' => []])['devices'], fn ($d) => !empty($d['keep']) || !empty($d['watch'])));
  if (!$ips) { $st = jread('scan-state', []); if (($st['job']['state'] ?? '') === 'run') $ips = array_slice(scan_expand($st['job']['ranges']) ?: [], (int) $st['job']['i'], 2 * SCAN_SLICE); }
  $all = array_values(array_unique(array_merge($ips, $kept))); file_put_contents(pc_data() . '/scan-targets.txt', $all ? implode("\n", $all) . "\n" : '');
}

function scan_start(array $ranges, string $by = 'schedule', ?string &$why = null, array $ports = []): bool {
  $ips = scan_expand($ranges, $why); if (!$ips) { $why = $why ?: 'nothing to scan'; return false; }
  $st = jread('scan-state', []); $st['job'] = ['ranges' => array_values($ranges), 'ports' => array_slice($ports, 0, 32), 'i' => 0, 'total' => count($ips), 'state' => 'run', 'started' => time(), 'by' => $by, 'found' => 0];
  jwrite('scan-state', $st); scan_targets(array_slice($ips, 0, 2 * SCAN_SLICE)); return true;
}

function scan_task(): string {
  $s = scan_settings(); $st = jread('scan-state', ['job' => null, 'at' => 0, 'said' => '', 'done' => 0]); $job = $st['job'] ?? null; $now = time();
  $said = scan_build_oui();
  if ((!$job || $job['state'] !== 'run') && $s['on'] && $now - (int) ($st['done'] ?? 0) >= $s['every'] && scan_start($s['ranges'])) { $st = jread('scan-state', []); $job = $st['job']; }
  $dev = jread('devices', ['at' => 0, 'devices' => []]); $D = &$dev['devices']; $oui = null; $names = jread('device-names', []); $newNames = 0;
  $arp = scan_arp(); $n6 = scan_neigh6();
  $since = ($job['state'] ?? '') === 'run' ? (int) $job['started'] : $now - 600;   // (seen since then at its old address = one device with two addresses, not a move)
  $touch = function (string $ip, bool $up, array $ports = [], ?array $ping = null) use (&$D, $now, &$arp, $n6, &$oui, $since) {
    $d = $D[$ip] ?? ['ip' => $ip, 'v6' => [], 'mac' => '', 'vendor' => '', 'ptr' => '', 'name' => '', 'ports' => [], 'alive' => false, 'first' => $now, 'last' => 0, 'seen' => 0, 'keep' => false, 'publish' => false, 'watch' => false, 'ms' => null, 'was' => [], 'myports' => []];
    // the same device on a new address (DHCP gave it another one): known by its MAC, so its card moves here with its name and ticks
    // (a private random MAC is not followed: a phone makes a new one per network, and it can change)
    $mac = $arp[$ip] ?? ''; if ($mac !== '' && !(hexdec(substr($mac, 0, 2)) & 0x02) && ($d['mac'] ?? '') !== $mac)
      foreach ($D as $j => $o) if ($j !== $ip && ($o['mac'] ?? '') === $mac && (int) ($o['last'] ?? 0) < $since && ($arp[$j] ?? '') !== $mac) { $d = ['ip' => $ip, 'ptr' => '', 'ports' => [], 'was' => array_slice(array_merge([$j], (array) ($o['was'] ?? [])), 0, 8)] + $o; unset($D[$j]); break; }
    if (isset($arp[$ip])) { $up = true; if ($d['mac'] !== $arp[$ip]) { $d['mac'] = $arp[$ip]; $d['vendor'] = scan_vendor($d['mac'], $oui); } }
    elseif ($d['mac'] !== '' && $d['vendor'] === '') $d['vendor'] = scan_vendor($d['mac'], $oui);
    if ($up) { $d['ports'] = $ports ?: $d['ports']; $d['last'] = $now; $d['seen']++; }
    if ($ping) { $d['ms'] = $ping['ms']; if ($ping['ttl']) { $d['ttl'] = $ping['ttl']; $d['os'] = $ping['ttl'] <= 64 ? 'Linux, macOS or Android' : ($ping['ttl'] <= 128 ? 'Windows' : 'network gear'); } }
    // IPv6: every address seen for this MAC, with when it was first and last seen (the oldest one, or the EUI-64 one, is the stable one)
    if ($d['mac'] !== '' && isset($n6[$d['mac']])) { $v6 = []; foreach ((array) $d['v6'] as $x) if (is_array($x)) $v6[$x['a']] = $x;
      foreach ($n6[$d['mac']] as $a) $v6[$a] = ['a' => $a, 'first' => $v6[$a]['first'] ?? $now, 'last' => $now, 'eui' => scan_eui64($a, $d['mac'])];
      $v6 = array_filter($v6, fn ($x) => $now - $x['last'] < 7 * 86400);
      uasort($v6, fn ($x, $y) => [$y['eui'], $x['first']] <=> [$x['eui'], $y['first']]); $d['v6'] = array_values($v6); }
    $d['stable6'] = $d['v6'][0]['a'] ?? '';
    $d['alive'] = $up; return $D[$ip] = $d;
  };
  if ($job && $job['state'] === 'run') {
    $lp = []; $ips = scan_expand($job['ranges'], $why, $lp) ?: []; $slice = array_slice($ips, (int) $job['i'], SCAN_SLICE);
    // each address its own ports: the line's own (or this scan's, or the settings'), plus the ones its device card asks for
    $base = array_map('intval', ($job['ports'] ?? []) ?: $s['ports']); $open = [];
    $byPorts = []; foreach ($slice as $ip) { $pp = array_values(array_unique(array_merge($lp[$ip] ?? $base, array_map('intval', (array) ($D[$ip]['myports'] ?? []))))); sort($pp); $byPorts[implode(',', $pp)][] = $ip; }
    $rtt = []; foreach ($byPorts as $pp => $ips2) { $r = []; $open += scan_ports($ips2, $pp === '' ? [] : array_map('intval', explode(',', $pp)), 1.5, $r); $rtt += $r; }
    // the quick ping for the ones the port list did not reach (half a second, a few common ports)
    $rtt += scan_tcpping(array_values(array_filter($slice, fn ($ip) => !isset($rtt[$ip]))));
    $arp = scan_arp();   // (the connects just made fill the ARP table for every address that is there, even with no port open)
    foreach ($slice as $ip) { $p = scan_ping($ip, (int) $job['started']); $up = (bool) $open[$ip] || isset($rtt[$ip]) || ($p['up'] ?? false) || isset($arp[$ip]);
      if ($up || isset($D[$ip])) { $touch($ip, $up, $open[$ip], $p); $D[$ip]['tcpms'] = $rtt[$ip] ?? null; } if ($up) $job['found']++; }
    // web detect: what each web port says it is (a new device, its web ports changed, or hourly for a kept one: not every pass)
    $wt = []; foreach ($slice as $ip) { if (empty($D[$ip]['alive'])) continue; $wp = array_values(array_intersect($D[$ip]['ports'], SCAN_WEB_PORTS));
      $seen = array_column((array) ($D[$ip]['web'] ?? []), 'port'); sort($seen);
      if ($wp && (!isset($D[$ip]['webAt']) || $seen !== $wp || ((!empty($D[$ip]['keep']) || !empty($D[$ip]['watch'])) && $now - (int) $D[$ip]['webAt'] >= 3600))) $wt[$ip] = $wp; }
    foreach (scan_web($wt) as $ip => $w) { $D[$ip]['web'] = $w; $D[$ip]['webAt'] = $now; }
    foreach (array_keys($wt) as $ip) if (!isset($D[$ip]['webAt']) || $D[$ip]['webAt'] !== $now) { $D[$ip]['web'] = []; $D[$ip]['webAt'] = $now; }
    $job['i'] += count($slice);
    // craft-trace pings ahead: the next two slices (not the whole job at once: a burst of hundreds of pings is noise on the network)
    if ($job['i'] < $job['total']) scan_targets(array_slice($ips, (int) $job['i'], 2 * SCAN_SLICE));
    if ($job['i'] >= $job['total']) { $job['state'] = 'done'; $job['ended'] = $now; $st['done'] = $now;
      $doneJob = true; }
    $said = ($said ? "$said; " : '') . ($job['state'] === 'done' ? "scan done: {$job['found']} of {$job['total']} answered" : "scanning {$job['i']} of {$job['total']} ({$job['found']} so far)");
  } else {
    // between scans: late pings and the ARP table still freshen what is known
    $since = (int) ($st['at'] ?? 0); foreach (array_keys($D) as $ip) { $p = scan_ping($ip, $since); if ($p || isset($arp[$ip])) $touch($ip, ($p['up'] ?? false) || isset($arp[$ip]), [], $p); }
    $said = $said ?: count(array_filter($D, fn ($d) => $d['alive'])) . ' of ' . count($D) . ' devices seen';
  }
  // names: a few new reverse names a pass (a missing one is asked again after a day)
  foreach ($D as $ip => &$d) {
    $c = $names[$ip] ?? null; if ($c && ($c['n'] !== '' || $now - $c['at'] < 86400)) { $d['ptr'] = $c['n']; continue; }
    if ($newNames >= 6 || !$d['alive']) continue; $newNames++; $h = @gethostbyaddr($ip); $names[$ip] = ['n' => $h && $h !== $ip ? $h : '', 'at' => $now]; $d['ptr'] = $names[$ip]['n'];
  } unset($d);
  foreach ($D as $ip => $d) if (!$d['keep'] && !$d['watch'] && $now - max($d['last'], $d['first']) > SCAN_FORGET) unset($D[$ip]);
  uksort($D, fn ($a, $b) => ip2long($a) <=> ip2long($b));
  // ticks and names set in the card while this pass ran win (read again just before writing)
  foreach (jread('devices', ['devices' => []])['devices'] as $ip => $o) if (isset($D[$ip])) foreach (['keep', 'publish', 'watch', 'name', 'myports'] as $k) if (array_key_exists($k, $o)) $D[$ip][$k] = $o[$k];
  unset($D); $dev['at'] = $now; $dev['range'] = implode(', ', $job['ranges'] ?? $s['ranges']);
  jwrite('devices', $dev); jwrite('device-names', $names);
  $st['job'] = $job; $st['at'] = $now; $st['said'] = $said; jwrite('scan-state', $st);
  return $said;
}

return ['name' => 'Network scan', 'due' => function (array $last): bool {
  $st = jread('scan-state', []); if (($st['job']['state'] ?? '') === 'run') return true;   // a job: every pass
  $s = scan_settings(); if ($s['on'] && time() - (int) ($st['done'] ?? 0) >= $s['every']) return true;
  return time() - (int) ($last['at'] ?? 0) >= 290;   // else every 5 minutes (late pings, ARP, IPv6 neighbours)
}, 'run' => function (): string { return scan_task(); }];
