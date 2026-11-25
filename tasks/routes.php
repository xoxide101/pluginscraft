<?php
/* 🔀 Routes: the paths from home to the places we watch, hop by hop, as one map of shared links.
   Every 5 minutes it writes the list to trace (data/trace-targets.txt); craft-trace (its own small container, root: tracing needs raw sockets)
   traces them into data/trace/<address>.txt; this reads those, names the hops (reverse DNS, cached) and keeps data/routes.json (private):
   nodes (one per hop address: how far out, which routes pass, the time to it) and links, each route's last trace, and what they share. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

// what we trace (groups: the map's layers later: DNS, provider, Dynu, Surfshark, world)
function routes_targets(): array {
  // [address, name, group, main?]: DNS services (main and second address), Xfinity, Dynu
  $dns = ['Quad9' => ['9.9.9.9', '149.112.112.112'], 'OpenDNS' => ['208.67.222.222', '208.67.220.220'], 'Google DNS' => ['8.8.8.8', '8.8.4.4'], 'Cloudflare DNS' => ['1.1.1.1', '1.0.0.1'],
    'CleanBrowsing' => ['185.228.168.9', '185.228.169.9'], 'Verisign' => ['64.6.64.6', '64.6.65.6'], 'Freenom World' => ['80.80.80.80', '80.80.80.81'], 'Alternate DNS' => ['198.101.242.72', '23.253.163.53'],
    'AdGuard DNS' => ['94.140.14.14', '94.140.15.15'], 'AdGuard (old)' => ['176.103.130.130', '176.103.130.131'], 'Level3 / Lumen' => ['209.244.0.3', '209.244.0.4'], 'DNS.WATCH' => ['84.200.69.80', '84.200.70.40'],
    'Comodo Secure' => ['8.26.56.26', '8.20.247.20'], 'GreenTeamDNS' => ['81.218.119.11', '209.88.198.133'], 'SafeDNS' => ['195.46.39.39', '195.46.39.40'], 'OpenNIC' => ['198.206.14.241', '172.98.193.42'],
    'SmartViper' => ['208.76.50.50', '208.76.51.51'], 'Dyn' => ['216.146.35.35', '216.146.36.36'], 'FreeDNS' => ['45.33.97.5', '37.235.1.177'], 'Yandex DNS' => ['77.88.8.8', '77.88.8.1'],
    'UncensoredDNS' => ['91.239.100.100', '89.233.43.71'], 'Hurricane Electric' => ['74.82.42.42'], 'puntCAT' => ['109.69.8.51'], 'Neustar / UltraDNS' => ['156.154.70.1', '156.154.71.1'],
    'Fourth Estate' => ['45.77.165.194'], 'Tenta' => ['99.192.182.100', '99.192.182.101'], 'Control D' => ['76.76.2.0', '76.76.10.0']];
  $t = [];
  foreach ($dns as $name => $ips) foreach ($ips as $i => $ip) $t[] = [$ip, $name . ($i ? ' (2nd)' : ''), 'dns', $i === 0];
  $t[] = ['75.75.75.75', 'Xfinity DNS', 'provider', true]; $t[] = ['75.75.76.76', 'Xfinity DNS (2nd)', 'provider', false];
  $ns = @gethostbyname('ns1.dynu.com'); if ($ns && $ns !== 'ns1.dynu.com') $t[] = [$ns, 'Dynu (ns1)', 'dynu', true];
  return $t;
}

// does a DNS server answer? one real question (example.com), its time
function routes_dns_ok(string $ip): array {   // a resolver question (recursion wanted): any good answer = it works
  $id = random_int(0, 65535); $q = pack('nnnnnn', $id, 0x0100, 1, 0, 0, 0) . chr(7) . 'example' . chr(3) . 'com' . chr(0) . pack('nn', 1, 1);
  $t0 = microtime(true); $s = @stream_socket_client("udp://$ip:53", $en, $es, 2); if (!$s) return ['ok' => false, 'ms' => 0, 'why' => 'no socket'];
  stream_set_timeout($s, 2); fwrite($s, $q); $r = fread($s, 1500); $ms = (int) round((microtime(true) - $t0) * 1000); fclose($s);
  if (!$r || strlen($r) < 12) return ['ok' => false, 'ms' => $ms, 'why' => 'no answer'];
  $h = unpack('nid/nflags/nqd/nan', substr($r, 0, 8));
  if ($h['id'] !== $id) return ['ok' => false, 'ms' => $ms, 'why' => 'wrong answer'];
  $rc = $h['flags'] & 0x000F; return ['ok' => $rc === 0 && $h['an'] > 0, 'ms' => $ms, 'why' => $rc ? "refused (code $rc)" : ($h['an'] ? '' : 'empty answer')];
}

// who owns a hop: its network (ASN) by Team Cymru's DNS service, asked through secure DNS; Comcast's upstreams (from ipinfo.io/AS7922) marked
const ROUTES_UPSTREAMS = [3356 => 1, 1299 => 4, 3257 => 12, 3320 => 17, 174 => 2, 7018 => 6, 6453 => 13, 6762 => 18, 2914 => 22, 12956 => 27, 6461 => 34, 5511 => 70, 701 => 24, 6939 => 29, 3491 => 35, 6830 => 189];   // ASN => world rank
function routes_asn(string $ip, array &$cache, int &$budget): ?array {
  if (!preg_match('/^\d+\.\d+\.\d+\.\d+$/', $ip) || preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/', $ip)) return null;
  if (array_key_exists($ip, $cache['ip'])) { $a = $cache['ip'][$ip]; return $a === null ? null : ['as' => $cache['as'][$a]['as'] ?? "AS$a", 'asn' => $a]; }
  if ($budget-- <= 0) return null;
  $row = doh(implode('.', array_reverse(explode('.', $ip))) . '.origin.asn.cymru.com', 'TXT')[0] ?? '';
  $asn = (int) trim(explode('|', $row)[0] ?? ''); $cache['ip'][$ip] = $asn ?: null; if (!$asn) return null;
  if (!isset($cache['as'][$asn])) { $r = doh("AS$asn.asn.cymru.com", 'TXT')[0] ?? ''; $nm = trim(explode('|', $r)[4] ?? '');
    $cache['as'][$asn] = ['as' => preg_replace('/,\s*[A-Z]{2}$/', '', $nm) ?: "AS$asn"]; }
  return $cache['as'][$asn] + ['asn' => $asn];
}

function routes_parse(string $txt): array {   // busybox / Linux traceroute -n → [[hop, ip|null, ms|null], …]
  $hops = [];
  foreach (preg_split('/\r?\n/', $txt) as $l) {
    if (!preg_match('/^\s*(\d+)\s+(.*)$/', $l, $m)) continue;
    $ip = preg_match('/\b(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:]+)\b/i', $m[2], $a) ? $a[1] : null;
    preg_match_all('/([\d.]+)\s*ms/', $m[2], $ms);
    $hops[] = [(int) $m[1], $ip, $ms[1] ? round(min(array_map('floatval', $ms[1])), 1) : null];
  }
  return $hops;
}

function routes_kind(string $ip, int $hop, bool $last): string {
  if ($last) return 'destination';
  if ($hop === 1 || preg_match('/^192\.168\./', $ip)) return 'home';
  if (preg_match('/^(10\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/', $ip)) return 'provider-local';
  if (preg_match('/^(68\.8[5-7]\.|69\.139\.|69\.241\.|73\.|75\.7[45]\.|96\.(1\d\d|2[0-1]\d)\.|162\.151\.|24\.)/', $ip)) return 'provider';   // Comcast / Xfinity
  return 'carrier';
}

function routes_task(): string {
  $targets = routes_targets(); $d = pc_data();
  file_put_contents("$d/trace-targets.txt", implode("\n", array_map(fn ($t) => "{$t[0]}  # {$t[1]}", $targets)) . "\n");
  $names = jread('route-names', []); $newNames = 0;
  $name = function (string $ip) use (&$names, &$newNames): string {
    if (isset($names[$ip])) return $names[$ip];
    if ($newNames >= 15 || preg_match('/^(10\.|192\.168\.)/', $ip)) return '';
    $newNames++; $h = @gethostbyaddr($ip); return $names[$ip] = ($h && $h !== $ip) ? $h : '';
  };
  $nodes = []; $links = []; $routes = []; $source = 'craft-trace'; $asc = jread('route-asn', ['ip' => [], 'as' => []]); $asBudget = 40;
  foreach ($targets as [$ip, $label, $group, $main]) {
    $ans = in_array($group, ['dns', 'provider'], true) ? routes_dns_ok($ip) : null;
    $f = "$d/trace/$ip.txt";
    if (is_file($f)) {   // a trace that answers with another target's address got mixed up (traces run together): not used
      $txt = preg_replace('/^traceroute to[^\n]*\n/', '', (string) file_get_contents($f)) . ' ';   // the hops only (the title names the target)
      $mixed =strpos($txt, " $ip ") === false && (bool) array_filter($targets, fn ($o) => $o[0] !== $ip && strpos($txt, " {$o[0]} ") !== false);
      if ($mixed) $f = '';
    }
    if (!is_file($f)) { $f = "$d/trace-seed/$ip.txt"; $source = 'this PC (until craft-trace runs)'; }
    if (!is_file($f)) { $routes[$ip] = ['label' => $label, 'group' => $group, 'main' => $main, 'answers' => $ans, 'at' => 0, 'hops' => [], 'reached' => false]; continue; }
    $hops = routes_parse((string) file_get_contents($f)); $at = filemtime($f);
    $reached = false; foreach ($hops as $h) if ($h[1] === $ip) $reached = true;
    $prev = 'home'; $gap = false; $n = count($hops); $path = [];
    foreach ($hops as $i => [$hop, $hip, $ms]) {
      if ($hip === null) { $gap = true; continue; }
      $last = $hip === $ip; $k = $hip;
      if (!isset($nodes[$k])) { $nodes[$k] = ['ip' => $hip, 'name' => $name($hip), 'kind' => routes_kind($hip, $hop, $last), 'hop' => $hop, 'ms' => $ms, 'routes' => []];
        $as = routes_asn($hip, $asc, $asBudget);
        if ($as) { $nodes[$k]['asn'] = $as['asn']; $nodes[$k]['as'] = $as['as']; if (isset(ROUTES_UPSTREAMS[$as['asn']])) $nodes[$k]['upstream'] = ROUTES_UPSTREAMS[$as['asn']];
          if (!$last && $nodes[$k]['kind'] === 'carrier' && stripos($as['as'], 'comcast') !== false) $nodes[$k]['kind'] = 'provider'; } }
      $nodes[$k]['hop'] = min($nodes[$k]['hop'], $hop); if ($ms !== null) $nodes[$k]['ms'] = $nodes[$k]['ms'] === null ? $ms : min($nodes[$k]['ms'], $ms);
      if ($last) { $nodes[$k]['kind'] = 'destination'; $nodes[$k]['label'] = $label; $nodes[$k]['group'] = $group; $nodes[$k]['main'] = $main; $nodes[$k]['answers'] = $ans; }
      $nodes[$k]['routes'][$label] = true;
      $lk = "$prev>$k"; if (!isset($links[$lk])) $links[$lk] = ['from' => $prev, 'to' => $k, 'routes' => [], 'gap' => $gap, 'ms' => $ms]; $links[$lk]['routes'][$label] = true;
      $path[] = $k; $prev = $k; $gap = false;
    }
    $routes[$ip] = ['label' => $label, 'group' => $group, 'main' => $main, 'answers' => $ans, 'at' => $at, 'path' => $path, 'reached' => $reached, 'ms' => $reached ? end($hops)[2] : null, 'lastHop' => $prev];
  }
  foreach ($nodes as &$x) { $x['routes'] = array_keys($x['routes']); } unset($x);
  foreach ($links as &$x) { $x['routes'] = array_keys($x['routes']); } unset($x);
  // the shared links: the ones most routes pass through (the choke points)
  $all = count(array_filter($routes, fn ($r) => !empty($r['path'])));
  $choke = array_values(array_map(fn ($x) => $x['ip'], array_filter($nodes, fn ($x) => $all > 1 && count($x['routes']) === $all && $x['kind'] !== 'home')));
  jwrite('route-names', $names); jwrite('route-asn', $asc);
  // the networks the routes go through (beyond Comcast), how many routes each carries
  $carriers = []; foreach ($nodes as $x) if (!empty($x['asn']) && $x['kind'] === 'carrier') { $c = &$carriers[$x['asn']]; $c = $c ?? ['asn' => $x['asn'], 'as' => $x['as'], 'upstream' => $x['upstream'] ?? null, 'routes' => []]; foreach ($x['routes'] as $r) $c['routes'][$r] = true; unset($c); }
  foreach ($carriers as &$c) $c['routes'] = count($c['routes']); unset($c); usort($carriers, fn ($a, $b) => $b['routes'] <=> $a['routes']);
  jwrite('routes', ['at' => time(), 'source' => $source, 'beat' => (int) @file_get_contents("$d/trace/.beat"), 'nodes' => array_values($nodes), 'links' => array_values($links), 'routes' => $routes, 'choke' => $choke, 'carriers' => $carriers]);
  $ok = count(array_filter($routes, fn ($r) => $r['reached'])); $dn = array_filter($routes, fn ($r) => $r['answers'] !== null); $dok = count(array_filter($dn, fn ($r) => $r['answers']['ok']));
  return "$ok of " . count($routes) . " routes reach the end, $dok of " . count($dn) . ' DNS servers answer (' . $source . ')' . ($choke ? '; shared by all: ' . implode(', ', $choke) : '');
}

return ['name' => 'Routes', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 290 || (int) @filemtime(pc_data() . '/trace/.beat') > (int) ($last['at'] ?? 0); }, 'run' => function (): string { return routes_task(); }];
