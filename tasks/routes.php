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

// where a hop is: buildings and cities from the names routers carry (Comcast: littleton.co / 910fifteenth.co, Lumen: Denver1, NTT: dnvrco04…)
const ROUTES_BUILDINGS = [   // name piece => [place, lat, lon]
  '910fifteenth' => ['910 15th St, Denver (CoreSite DE1)', 39.74781, -104.99645], 'core-910' => ['910 15th St, Denver (CoreSite DE1)', 39.74781, -104.99645],
  '1601milehigh' => ['Comcast backbone, Denver', 39.74394, -105.02012], 'core-1850' => ['1850 Pearl St, Denver (FRGP)', 39.74606, -104.98064],
  '350ecermak' => ['350 E Cermak Rd, Chicago', 41.85359, -87.61876], 'littleton.co' => ['Littleton, CO (Xfinity node)', 39.61332, -105.01665],
  'highfield.co' => ['Comcast DNS, Denver area', 39.5887, -104.8314],
];
const ROUTES_CITIES = [   // name piece (lower case) => [city, lat, lon]
  'denver' => ['Denver', 39.7392, -104.9903], 'dnvrco' => ['Denver', 39.7392, -104.9903], 'den1' => ['Denver', 39.7392, -104.9903], '.den.' => ['Denver', 39.7392, -104.9903], 'frgp.net' => ['Denver', 39.7392, -104.9903],
  'phoenix' => ['Phoenix', 33.4484, -112.074], 'phx' => ['Phoenix', 33.4484, -112.074], 'snjsca' => ['San Jose', 37.3382, -121.8863], 'sanjose' => ['San Jose', 37.3382, -121.8863], 'sjc' => ['San Jose', 37.3382, -121.8863],
  'kanc' => ['Kansas City', 39.0997, -94.5786], 'kansascity' => ['Kansas City', 39.0997, -94.5786], 'atl' => ['Atlanta', 33.749, -84.388], 'chicago' => ['Chicago', 41.8781, -87.6298], 'chcgil' => ['Chicago', 41.8781, -87.6298], 'chi' => ['Chicago', 41.8781, -87.6298],
  'dallas' => ['Dallas', 32.7767, -96.797], 'dllstx' => ['Dallas', 32.7767, -96.797], 'dfw' => ['Dallas', 32.7767, -96.797], 'losangeles' => ['Los Angeles', 34.0522, -118.2437], 'lsanca' => ['Los Angeles', 34.0522, -118.2437], 'lax' => ['Los Angeles', 34.0522, -118.2437],
  'seattle' => ['Seattle', 47.6062, -122.3321], 'sttlwa' => ['Seattle', 47.6062, -122.3321], 'sea' => ['Seattle', 47.6062, -122.3321], 'saltlake' => ['Salt Lake City', 40.7608, -111.891], 'slkcut' => ['Salt Lake City', 40.7608, -111.891], 'slc' => ['Salt Lake City', 40.7608, -111.891],
  'albuquerque' => ['Albuquerque', 35.0844, -106.6504], 'abq' => ['Albuquerque', 35.0844, -106.6504], 'newyork' => ['New York', 40.7128, -74.006], 'nycmny' => ['New York', 40.7128, -74.006], 'nyc' => ['New York', 40.7128, -74.006],
  'ashburn' => ['Ashburn', 39.0438, -77.4874], 'asbnva' => ['Ashburn', 39.0438, -77.4874], 'iad' => ['Ashburn', 39.0438, -77.4874], 'miami' => ['Miami', 25.7617, -80.1918], 'mia' => ['Miami', 25.7617, -80.1918],
  'okc' => ['Oklahoma City', 35.4676, -97.5164], 'houston' => ['Houston', 29.7604, -95.3698], 'hstntx' => ['Houston', 29.7604, -95.3698], 'paloalto' => ['Palo Alto', 37.4419, -122.143], 'plalca' => ['Palo Alto', 37.4419, -122.143],
  'sanfrancisco' => ['San Francisco', 37.7749, -122.4194], 'sfo' => ['San Francisco', 37.7749, -122.4194], 'sandiego' => ['San Diego', 32.7157, -117.1611], 'vancouver' => ['Vancouver', 49.2827, -123.1207], 'portland' => ['Portland', 45.5152, -122.6784], 'ptldor' => ['Portland', 45.5152, -122.6784],
  'minneapolis' => ['Minneapolis', 44.9778, -93.265], 'stlouis' => ['St. Louis', 38.627, -90.1994], 'boston' => ['Boston', 42.3601, -71.0589], 'philadelphia' => ['Philadelphia', 39.9526, -75.1652], 'toronto' => ['Toronto', 43.6532, -79.3832],
  // airport codes routers carry (ord1, ewr-bb2, fra…)
  'ord' => ['Chicago', 41.8781, -87.6298], 'ewr' => ['Newark', 40.7357, -74.1724], 'jfk' => ['New York', 40.7128, -74.006], 'lga' => ['New York', 40.7128, -74.006], 'dca' => ['Washington', 38.9072, -77.0369], 'was' => ['Washington', 38.9072, -77.0369],
  'mci' => ['Kansas City', 39.0997, -94.5786], 'kcy' => ['Kansas City', 39.0997, -94.5786], 'msp' => ['Minneapolis', 44.9778, -93.265], 'stl' => ['St. Louis', 38.627, -90.1994], 'bos' => ['Boston', 42.3601, -71.0589], 'phl' => ['Philadelphia', 39.9526, -75.1652],
  'hou' => ['Houston', 29.7604, -95.3698], 'iah' => ['Houston', 29.7604, -95.3698], 'sat' => ['San Antonio', 29.4241, -98.4936], 'aus' => ['Austin', 30.2672, -97.7431], 'las' => ['Las Vegas', 36.1699, -115.1398], 'pdx' => ['Portland', 45.5152, -122.6784],
  'yyz' => ['Toronto', 43.6532, -79.3832], 'yvr' => ['Vancouver', 49.2827, -123.1207], 'ymq' => ['Montreal', 45.5017, -73.5673], 'mex' => ['Mexico City', 19.4326, -99.1332],
  'lhr' => ['London', 51.5074, -0.1278], 'lon' => ['London', 51.5074, -0.1278], 'fra' => ['Frankfurt', 50.1109, 8.6821], 'ams' => ['Amsterdam', 52.3676, 4.9041], 'cdg' => ['Paris', 48.8566, 2.3522], 'par' => ['Paris', 48.8566, 2.3522],
  'arn' => ['Stockholm', 59.3293, 18.0686], 'sto' => ['Stockholm', 59.3293, 18.0686], 'cph' => ['Copenhagen', 55.6761, 12.5683], 'hel' => ['Helsinki', 60.1699, 24.9384], 'osl' => ['Oslo', 59.9139, 10.7522], 'mad' => ['Madrid', 40.4168, -3.7038],
  'mil' => ['Milan', 45.4642, 9.19], 'mxp' => ['Milan', 45.4642, 9.19], 'zrh' => ['Zurich', 47.3769, 8.5417], 'vie' => ['Vienna', 48.2082, 16.3738], 'prg' => ['Prague', 50.0755, 14.4378], 'waw' => ['Warsaw', 52.2297, 21.0122], 'mow' => ['Moscow', 55.7558, 37.6173],
  'tlv' => ['Tel Aviv', 32.0853, 34.7818], 'nrt' => ['Tokyo', 35.6762, 139.6503], 'tyo' => ['Tokyo', 35.6762, 139.6503], 'hkg' => ['Hong Kong', 22.3193, 114.1694], 'sin' => ['Singapore', 1.3521, 103.8198], 'syd' => ['Sydney', -33.8688, 151.2093],
  'london' => ['London', 51.5074, -0.1278], 'frankfurt' => ['Frankfurt', 50.1109, 8.6821], 'amsterdam' => ['Amsterdam', 52.3676, 4.9041], 'paris' => ['Paris', 48.8566, 2.3522], 'stockholm' => ['Stockholm', 59.3293, 18.0686], 'moscow' => ['Moscow', 55.7558, 37.6173],
];
function routes_place(string $name): ?array {
  $n = strtolower($name); if ($n === '') return null;
  foreach (ROUTES_BUILDINGS as $k => $v) if (strpos($n, $k) !== false) return ['place' => $v[0], 'lat' => $v[1], 'lon' => $v[2], 'how' => 'building'];
  foreach (ROUTES_CITIES as $k => $v) if (preg_match('/(^|[^a-z])' . preg_quote(trim($k, '.'), '/') . '([^a-z]|\d|$)/', $n) || ($k[0] !== '.' && strlen($k) > 4 && strpos($n, $k) !== false)) return ['place' => $v[0], 'lat' => $v[1], 'lon' => $v[2], 'how' => 'name'];
  return null;
}

function routes_geo(array $ips, array &$cache): void {   // ip-api.com batch (100 a request, free): the city of a public address
  $ask = array_values(array_filter(array_unique($ips), fn ($ip) => !isset($cache[$ip]) && preg_match('/^\d+\.\d+\.\d+\.\d+$/', $ip) && !preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/', $ip)));
  foreach (array_chunk(array_slice($ask, 0, 300), 100) as $chunk) {
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'timeout' => 12, 'ignore_errors' => true, 'header' => "Content-Type: application/json\r\nUser-Agent: PluginsCraft/1.0\r\n", 'content' => json_encode($chunk)]]);
    $r = json_decode((string) @file_get_contents('http://ip-api.com/batch?fields=status,city,regionName,countryCode,lat,lon,query', false, $ctx), true);
    if (!is_array($r)) break;
    foreach ($r as $g) if (!empty($g['query'])) $cache[$g['query']] = ($g['status'] ?? '') === 'success' ? ['place' => trim(($g['city'] ?? '') . ', ' . (($g['countryCode'] ?? '') === 'US' ? ($g['regionName'] ?? '') : ($g['countryCode'] ?? '')), ', '), 'lat' => (float) $g['lat'], 'lon' => (float) $g['lon'], 'how' => 'IP lookup (city, a best guess)'] : null;
  }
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
  $nodes = []; $links = []; $routes = []; $source = 'craft-trace'; $asc = jread('route-asn', ['ip' => [], 'as' => []]); $asBudget = 120;
  foreach ($targets as [$ip, $label, $group, $main]) {
    $ans = in_array($group, ['dns', 'provider'], true) ? routes_dns_ok($ip) : null;
    $f = "$d/trace/$ip.txt";
    if (is_file($f)) {   // a trace that answers with another target's address got mixed up (traces run together): not used
      $txt = preg_replace('/^traceroute to[^\n]*\n/', '', (string) file_get_contents($f)) . ' ';   // the hops only (the title names the target)
      $mixed =strpos($txt, " $ip ") === false && (bool) array_filter($targets, fn ($o) => $o[0] !== $ip && strpos($txt, " {$o[0]} ") !== false);
      if ($mixed) $f = '';
    }
    $seed = false; if (!is_file($f)) { $f = "$d/trace-seed/$ip.txt"; $seed = true; }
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
    $routes[$ip] = ['label' => $label, 'group' => $group, 'main' => $main, 'answers' => $ans, 'at' => $at, 'path' => $path, 'seed' => $seed, 'reached' => $reached, 'ms' => $reached ? end($hops)[2] : null, 'lastHop' => $prev];
  }
  foreach ($nodes as &$x) { $x['routes'] = array_keys($x['routes']); $pl = routes_place($x['name'] ?? ''); if ($pl) $x['loc'] = $pl; } unset($x);
  $near = function () use (&$nodes, $routes) { for ($pass = 0; $pass < 3; $pass++) foreach ($routes as $r) { $prev = null;   // unnamed hops: where the hop before is, when only a few ms further
    foreach ($r['path'] ?? [] as $ip) { $x = &$nodes[$ip];
      if (empty($x['loc']) && $prev && !empty($nodes[$prev]['loc']) && ($x['ms'] === null || $nodes[$prev]['ms'] === null || $x['ms'] - $nodes[$prev]['ms'] < 6)) $x['loc'] = ['how' => 'near the hop before'] + $nodes[$prev]['loc'];
      unset($x); $prev = $ip; } } };
  $near();
  $geo = jread('route-geo', []); routes_geo(array_keys(array_filter($nodes, fn ($x) => empty($x['loc']))), $geo); jwrite('route-geo', $geo);
  // a guess farther than the time allows is the company's head office, not the router (light in fiber: about 100 km per ms of round trip)
  $home = null; foreach (jread('map-pins', []) as $pp) if (($pp['check'] ?? '') === 'self') $home = $pp;
  $km = function (float $a1, float $o1, float $a2, float $o2): float { $r = M_PI / 180; return 6371 * acos(min(1, sin($a1 * $r) * sin($a2 * $r) + cos($a1 * $r) * cos($a2 * $r) * cos(($o2 - $o1) * $r))); };
  foreach ($nodes as &$x) { $g = $geo[$x['ip']] ?? null; if (!empty($x['loc']) || !$g) continue;
    if ($home && $x['ms'] !== null && $km($home['lat'], $home['lon'], $g['lat'], $g['lon']) > max(300, $x['ms'] * 100)) { $x['geoRejected'] = $g['place']; continue; }
    $x['loc'] = $g; } unset($x);
  $near();
  $fromTrace = count(array_filter($routes, fn ($r) => !empty($r['at']) && empty($r['seed']))); $fromPc = count(array_filter($routes, fn ($r) => !empty($r['seed'])));
  $source = $fromTrace && $fromPc ? "craft-trace ($fromTrace), this PC ($fromPc)" : ($fromPc ? 'this PC' : 'craft-trace');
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
