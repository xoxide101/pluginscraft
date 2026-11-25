<?php
/* 🔀 Routes: the paths from home to the places we watch, hop by hop, as one map of shared links.
   Every 5 minutes it writes the list to trace (data/trace-targets.txt); craft-trace (its own small container, root: tracing needs raw sockets)
   traces them into data/trace/<address>.txt; this reads those, names the hops (reverse DNS, cached) and keeps data/routes.json (private):
   nodes (one per hop address: how far out, which routes pass, the time to it) and links, each route's last trace, and what they share. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

// what we trace (groups: the map's layers later: DNS, provider, Dynu, Surfshark, world)
function routes_targets(): array {
  $t = [
    ['1.1.1.1', 'Cloudflare DNS', 'dns'], ['8.8.8.8', 'Google DNS', 'dns'], ['9.9.9.9', 'Quad9 DNS', 'dns'], ['208.67.222.222', 'OpenDNS', 'dns'],
    ['94.140.14.14', 'AdGuard DNS', 'dns'], ['76.76.2.0', 'Control D DNS', 'dns'], ['75.75.75.75', 'Xfinity DNS', 'provider'],
  ];
  $ns = @gethostbyname('ns1.dynu.com'); if ($ns && $ns !== 'ns1.dynu.com') $t[] = [$ns, 'Dynu (ns1)', 'dynu'];
  return $t;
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
  $nodes = []; $links = []; $routes = []; $source = 'craft-trace';
  foreach ($targets as [$ip, $label, $group]) {
    $f = "$d/trace/$ip.txt";
    if (is_file($f)) {   // a trace that answers with another target's address got mixed up (traces run together): not used
      $txt = preg_replace('/^traceroute to[^\n]*\n/', '', (string) file_get_contents($f)) . ' ';   // the hops only (the title names the target)
      $mixed =strpos($txt, " $ip ") === false && (bool) array_filter($targets, fn ($o) => $o[0] !== $ip && strpos($txt, " {$o[0]} ") !== false);
      if ($mixed) $f = '';
    }
    if (!is_file($f)) { $f = "$d/trace-seed/$ip.txt"; $source = 'this PC (until craft-trace runs)'; }
    if (!is_file($f)) { $routes[$ip] = ['label' => $label, 'group' => $group, 'at' => 0, 'hops' => [], 'reached' => false]; continue; }
    $hops = routes_parse((string) file_get_contents($f)); $at = filemtime($f);
    $reached = false; foreach ($hops as $h) if ($h[1] === $ip) $reached = true;
    $prev = 'home'; $gap = false; $n = count($hops); $path = [];
    foreach ($hops as $i => [$hop, $hip, $ms]) {
      if ($hip === null) { $gap = true; continue; }
      $last = $hip === $ip; $k = $hip;
      if (!isset($nodes[$k])) $nodes[$k] = ['ip' => $hip, 'name' => $name($hip), 'kind' => routes_kind($hip, $hop, $last), 'hop' => $hop, 'ms' => $ms, 'routes' => []];
      $nodes[$k]['hop'] = min($nodes[$k]['hop'], $hop); if ($ms !== null) $nodes[$k]['ms'] = $nodes[$k]['ms'] === null ? $ms : min($nodes[$k]['ms'], $ms);
      if ($last) { $nodes[$k]['kind'] = 'destination'; $nodes[$k]['label'] = $label; $nodes[$k]['group'] = $group; }
      $nodes[$k]['routes'][$label] = true;
      $lk = "$prev>$k"; if (!isset($links[$lk])) $links[$lk] = ['from' => $prev, 'to' => $k, 'routes' => [], 'gap' => $gap, 'ms' => $ms]; $links[$lk]['routes'][$label] = true;
      $path[] = $k; $prev = $k; $gap = false;
    }
    $routes[$ip] = ['label' => $label, 'group' => $group, 'at' => $at, 'path' => $path, 'reached' => $reached, 'ms' => $reached ? end($hops)[2] : null, 'lastHop' => $prev];
  }
  foreach ($nodes as &$x) { $x['routes'] = array_keys($x['routes']); } unset($x);
  foreach ($links as &$x) { $x['routes'] = array_keys($x['routes']); } unset($x);
  // the shared links: the ones most routes pass through (the choke points)
  $all = count(array_filter($routes, fn ($r) => !empty($r['path'])));
  $choke = array_values(array_map(fn ($x) => $x['ip'], array_filter($nodes, fn ($x) => $all > 1 && count($x['routes']) === $all && $x['kind'] !== 'home')));
  jwrite('route-names', $names);
  jwrite('routes', ['at' => time(), 'source' => $source, 'beat' => (int) @file_get_contents("$d/trace/.beat"), 'nodes' => array_values($nodes), 'links' => array_values($links), 'routes' => $routes, 'choke' => $choke]);
  $ok = count(array_filter($routes, fn ($r) => $r['reached']));
  return "$ok of " . count($routes) . ' routes reach the end (' . $source . ')' . ($choke ? '; shared by all: ' . implode(', ', $choke) : '');
}

return ['name' => 'Routes', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 290 || (int) @filemtime(pc_data() . '/trace/.beat') > (int) ($last['at'] ?? 0); }, 'run' => function (): string { return routes_task(); }];
