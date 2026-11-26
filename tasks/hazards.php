<?php
/* 🌪 Hazards: what could hit the internet's places, every 10 minutes into data/hazards.json (public data; served by server/hazards.php):
   GDACS (UN/EU Global Disaster Alert and Coordination System: earthquakes, cyclones, floods, volcanoes, droughts, fires worldwide, with an alert level),
   USGS earthquakes (the last day, M2.5+), National Weather Service severe and extreme alerts (their areas), NIFC wildfires (US, 100+ acres),
   the National Hurricane Center's active storms, and NOAA space weather (the G/R/S scales, Kp, its latest alerts: CMEs, geomagnetic storms). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function hz_json(string $url, int $t = 40): ?array {
  $ctx = stream_context_create(['http' => ['timeout' => $t, 'ignore_errors' => true, 'header' => "User-Agent: PluginsCraft/1.0 (hazards map)\r\nAccept: application/geo+json, application/json\r\n"]]);
  $j = json_decode((string) @file_get_contents($url, false, $ctx), true); return is_array($j) ? $j : null;
}
function hz_round($c) { return is_array($c) ? array_map('hz_round', $c) : round((float) $c, 3); }

function hazards_task(): string {
  $old = jread('hazards', []); $out = ['at' => time(), 'events' => [], 'areas' => [], 'space' => $old['space'] ?? null]; $got = [];
  // GDACS: every current event (green / orange / red)
  if ($g = hz_json('https://www.gdacs.org/gdacsapi/api/Events/geteventlist/EVENTS4APP')) { $got[] = 'GDACS';
    $T = ['EQ' => 'earthquake', 'TC' => 'tropical cyclone', 'FL' => 'flood', 'VO' => 'volcano', 'DR' => 'drought', 'WF' => 'wildfire', 'TS' => 'tsunami'];
    foreach ($g['features'] ?? [] as $f) { $p = $f['properties'] ?? []; $c = $f['geometry']['coordinates'] ?? null; if (!$c) continue;
      $out['events'][] = ['src' => 'GDACS', 'kind' => $T[$p['eventtype'] ?? ''] ?? strtolower((string) ($p['eventtype'] ?? '')), 'level' => strtolower((string) ($p['alertlevel'] ?? '')), 'name' => (string) ($p['name'] ?? ''),
        'lat' => round((float) $c[1], 3), 'lon' => round((float) $c[0], 3), 'when' => (string) ($p['fromdate'] ?? ''), 'size' => (string) (($p['severitydata']['severitytext'] ?? '') ?: ''), 'link' => (string) ($p['url']['report'] ?? '')]; } }
  // USGS: earthquakes of the last day (M2.5+)
  if ($q = hz_json('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson')) { $got[] = 'USGS';
    foreach ($q['features'] ?? [] as $f) { $p = $f['properties']; $c = $f['geometry']['coordinates'];
      $out['events'][] = ['src' => 'USGS', 'kind' => 'earthquake', 'mag' => (float) $p['mag'], 'level' => $p['alert'] ?? '', 'name' => (string) $p['place'], 'lat' => round((float) $c[1], 3), 'lon' => round((float) $c[0], 3),
        'when' => gmdate('c', intdiv((int) $p['time'], 1000)), 'tsunami' => !empty($p['tsunami']), 'link' => (string) $p['url']]; } }
  // swarms: 5 or more M2.5+ quakes within about 30 km of each other over the last 7 days (USGS week feed); each swarm: its middle, how many, the biggest, the last day's count
  if ($wk = hz_json('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson')) { $got[] = 'USGS week';
    $Q = []; foreach ($wk['features'] ?? [] as $f) { $c = $f['geometry']['coordinates']; $Q[] = ['lat' => (float) $c[1], 'lon' => (float) $c[0], 'mag' => (float) $f['properties']['mag'], 't' => intdiv((int) $f['properties']['time'], 1000), 'place' => (string) $f['properties']['place']]; }
    $km = function ($a, $b) { $r = M_PI / 180; return 6371 * acos(min(1, sin($a['lat'] * $r) * sin($b['lat'] * $r) + cos($a['lat'] * $r) * cos($b['lat'] * $r) * cos(($b['lon'] - $a['lon']) * $r))); };
    $n = count($Q); $nb = []; for ($i = 0; $i < $n; $i++) for ($j = $i + 1; $j < $n; $j++) if (abs($Q[$i]['lat'] - $Q[$j]['lat']) < 0.4 && $km($Q[$i], $Q[$j]) <= 30) { $nb[$i][] = $j; $nb[$j][] = $i; }
    $seen = []; $out['swarms'] = [];
    for ($i = 0; $i < $n; $i++) { if (isset($seen[$i]) || count($nb[$i] ?? []) < 4) continue;   // a core quake: 4+ neighbours (5 with itself)
      $grp = []; $stack = [$i]; while ($stack) { $k = array_pop($stack); if (isset($seen[$k])) continue; $seen[$k] = true; $grp[] = $k; if (count($nb[$k] ?? []) >= 4) foreach ($nb[$k] as $m) if (!isset($seen[$m])) $stack[] = $m; }
      if (count($grp) < 5) continue;
      $G = array_map(fn ($k) => $Q[$k], $grp); $lat = array_sum(array_column($G, 'lat')) / count($G); $lon = array_sum(array_column($G, 'lon')) / count($G);
      usort($G, fn ($a, $b) => $b['mag'] <=> $a['mag']); $mid = ['lat' => $lat, 'lon' => $lon]; $far = max(array_map(fn ($q) => $km($mid, $q), $G));
      $out['events'][] = ['src' => 'USGS', 'kind' => 'swarm', 'name' => 'Earthquake swarm: ' . $G[0]['place'], 'lat' => round($lat, 3), 'lon' => round($lon, 3), 'count' => count($G), 'mag' => $G[0]['mag'],
        'day' => count(array_filter($G, fn ($q) => $q['t'] > time() - 86400)), 'first' => gmdate('c', min(array_column($G, 't'))), 'last' => gmdate('c', max(array_column($G, 't'))), 'spread' => round($far), 'link' => 'https://earthquake.usgs.gov/earthquakes/map/'];
      $out['swarms'][] = count($G); }
  }
  // NIFC: US wildfires of 100 acres or more
  if ($w = hz_json('https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=IncidentSize%3E%3D100&outFields=IncidentName,IncidentSize,PercentContained,POOState&f=geojson')) { $got[] = 'NIFC';
    foreach ($w['features'] ?? [] as $f) { $p = $f['properties']; $c = $f['geometry']['coordinates'] ?? null; if (!$c) continue;
      $out['events'][] = ['src' => 'NIFC', 'kind' => 'wildfire', 'name' => trim(($p['IncidentName'] ?? '') . ' fire, ' . str_replace('US-', '', (string) ($p['POOState'] ?? ''))), 'acres' => round((float) ($p['IncidentSize'] ?? 0)), 'contained' => $p['PercentContained'] ?? null,
        'lat' => round((float) $c[1], 3), 'lon' => round((float) $c[0], 3)]; } }
  // National Hurricane Center: active storms
  if ($h = hz_json('https://www.nhc.noaa.gov/CurrentStorms.json')) { $got[] = 'NHC';
    foreach ($h['activeStorms'] ?? [] as $s) $out['events'][] = ['src' => 'NHC', 'kind' => 'tropical cyclone', 'name' => trim(($s['classification'] ?? '') . ' ' . ($s['name'] ?? '')), 'lat' => (float) ($s['latitudeNumeric'] ?? 0), 'lon' => (float) ($s['longitudeNumeric'] ?? 0),
      'size' => ($s['intensity'] ?? '') . ' kt, moving ' . ($s['movementDir'] ?? '') . '° at ' . ($s['movementSpeed'] ?? '') . ' kt', 'link' => (string) ($s['publicAdvisory']['url'] ?? '')]; }
  // National Weather Service: severe and extreme alerts that have an area
  if ($a = hz_json('https://api.weather.gov/alerts/active?status=actual&message_type=alert&severity=Severe,Extreme', 60)) { $got[] = 'NWS';
    foreach ($a['features'] ?? [] as $f) { $g = $f['geometry'] ?? null; $p = $f['properties'] ?? []; if (!$g) continue;
      $out['areas'][] = ['src' => 'NWS', 'kind' => (string) $p['event'], 'level' => strtolower((string) $p['severity']), 'name' => (string) ($p['areaDesc'] ?? ''), 'until' => (string) ($p['expires'] ?? ''), 'headline' => (string) ($p['headline'] ?? ''),
        'geo' => ['type' => $g['type'], 'coordinates' => hz_round($g['coordinates'])]]; } }
  // USGS volcano observatories: each monitored US volcano's alert level and colour code (HANS)
  if ($v = hz_json('https://volcanoes.usgs.gov/hans-public/api/volcano/getMonitoredVolcanoes')) { $got[] = 'USGS volcanoes'; $out['volcanoes'] = [];
    foreach ($v as $x) $out['volcanoes'][(string) $x['vnum']] = ['level' => (string) $x['alert_level'], 'color' => strtolower((string) $x['color_code']), 'since' => (string) $x['sent_utc'], 'notice' => (string) ($x['notice_url'] ?? ''), 'obs' => (string) ($x['obs_abbr'] ?? '')]; }
  // NOAA National Data Buoy Center: every station's latest reading (one file), and the station list (names, kinds; DART tsunami buoys) kept a day
  $st = jread('buoy-stations', ['at' => 0, 's' => []]);
  if (time() - (int) $st['at'] > 86400) { [$c, $x] = http('https://www.ndbc.noaa.gov/activestations.xml', false, 40);
    if ($c === 200 && preg_match_all('/<station ([^>]*)\/>/', $x, $m)) { $S = [];
      foreach ($m[1] as $attrs) { preg_match_all('/(\w+)="([^"]*)"/', $attrs, $kv); $a = array_combine($kv[1], array_map('html_entity_decode', $kv[2]));
        $S[$a['id']] = ['n' => substr($a['name'] ?? '', 0, 60), 't' => $a['type'] ?? '', 'o' => substr($a['owner'] ?? '', 0, 50), 'lat' => (float) ($a['lat'] ?? 0), 'lon' => (float) ($a['lon'] ?? 0)]; }
      $st = ['at' => time(), 's' => $S]; jwrite('buoy-stations', $st); } }
  [$c, $txt] = http('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt', false, 40);
  if ($c === 200) { $got[] = 'NDBC'; $out['buoys'] = []; $seenB = [];
    $num = fn ($v) => ($v === 'MM' || $v === '' ? null : (float) $v);
    foreach (preg_split('/\r?\n/', $txt) as $l) { if ($l === '' || $l[0] === '#') continue; $f = preg_split('/\s+/', trim($l)); if (count($f) < 22) continue;
      $id = $f[0]; $seenB[$id] = true; $s = $st['s'][$id] ?? [];
      $out['buoys'][] = ['id' => $id, 'n' => $s['n'] ?? '', 't' => $s['t'] ?? '', 'lat' => (float) $f[1], 'lon' => (float) $f[2], 'at' => gmmktime((int) $f[6], (int) $f[7], 0, (int) $f[4], (int) $f[5], (int) $f[3]),
        'wdir' => $num($f[8]), 'wspd' => $num($f[9]), 'gst' => $num($f[10]), 'wvht' => $num($f[11]), 'dpd' => $num($f[12]), 'pres' => $num($f[15]), 'ptdy' => $num($f[16]), 'atmp' => $num($f[17]), 'wtmp' => $num($f[18])]; }
    foreach ($st['s'] as $id => $s) if (($s['t'] ?? '') === 'dart' && !isset($seenB[$id])) $out['buoys'][] = ['id' => $id, 'n' => $s['n'], 't' => 'dart', 'lat' => $s['lat'], 'lon' => $s['lon'], 'o' => $s['o']]; }
  // NOAA SWPC: space weather
  $sc = hz_json('https://services.swpc.noaa.gov/products/noaa-scales.json'); $kp = hz_json('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'); $al = hz_json('https://services.swpc.noaa.gov/products/alerts.json');
  if ($sc || $kp || $al) { $got[] = 'SWPC';
    $now = $sc['0'] ?? []; $last = $kp ? end($kp) : null;
    $out['space'] = ['G' => (int) ($now['G']['Scale'] ?? 0), 'R' => (int) ($now['R']['Scale'] ?? 0), 'S' => (int) ($now['S']['Scale'] ?? 0), 'kp' => $last ? (float) ($last[1] ?? $last['Kp'] ?? 0) : null, 'kpAt' => $last ? (string) ($last[0] ?? $last['time_tag'] ?? '') : '',
      'alerts' => array_slice(array_map(fn ($x) => ['at' => (string) ($x['issue_datetime'] ?? ''), 'text' => trim(preg_replace('/\s+/', ' ', substr((string) ($x['message'] ?? ''), 0, 600)))], $al ?? []), 0, 8)]; }
  if (!$got) return 'no hazard source answered: the last list is kept';
  jwrite('hazards', $out);
  $byKind = []; foreach ($out['events'] as $e) $byKind[$e['kind']] = ($byKind[$e['kind']] ?? 0) + 1;
  return implode(', ', array_map(fn ($k, $n) => "$n $k", array_keys($byKind), $byKind)) . ', ' . count($out['areas']) . ' weather alerts; space G' . ($out['space']['G'] ?? '?') . ' Kp ' . ($out['space']['kp'] ?? '?') . ' (' . implode(', ', $got) . ')';
}

return ['name' => 'Hazards', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 600; }, 'run' => function (): string { return hazards_task(); }];
