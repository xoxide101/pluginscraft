<?php
/* 🌦 Weather outlook (a PluginsCraft task): 30 days ahead for your places, for planning (not a weather app).
   Every 3 hours, per place:
   - National Weather Service (api.weather.gov): the official forecast (7 days, day and night) and active alerts
   - Open-Meteo: the models' forecast (16 days) and an ensemble (GEFS, many runs, 35 days: its spread is the uncertainty)
   - climatology: 30 years of what each date was really like there (Open-Meteo's archive; worked out once, kept)
   Blended day by day (the nearer, the more the forecasts count; the further, the more history counts), with a confidence,
   flags for the signals you chose, and the sources it came from. Every pull is kept as a snapshot (for checking later which
   source is right most often at your place). Settings: data/weather.json; outlook: data/weather-state.json. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
function weather_settings(): array {
  return jread('weather', []) + ['places' => [['id' => 'castle-rock-co', 'name' => 'Castle Rock, CO', 'lat' => 39.3722, 'lon' => -104.8561]], 'every' => 10800,
    'flags' => ['rain' => 50, 'snow' => 1.0, 'heat' => 95, 'cold' => 10, 'freeze' => true, 'gust' => 40]];
}
const WX_CODES = [0 => ['☀️', 'clear'], 1 => ['🌤', 'mostly clear'], 2 => ['⛅', 'partly cloudy'], 3 => ['☁️', 'cloudy'], 45 => ['🌫', 'fog'], 48 => ['🌫', 'freezing fog'],
  51 => ['🌦', 'light drizzle'], 53 => ['🌦', 'drizzle'], 55 => ['🌧', 'heavy drizzle'], 56 => ['🌧', 'freezing drizzle'], 57 => ['🌧', 'freezing drizzle'], 61 => ['🌦', 'light rain'], 63 => ['🌧', 'rain'], 65 => ['🌧', 'heavy rain'],
  66 => ['🌧', 'freezing rain'], 67 => ['🌧', 'freezing rain'], 71 => ['🌨', 'light snow'], 73 => ['🌨', 'snow'], 75 => ['❄️', 'heavy snow'], 77 => ['🌨', 'snow grains'], 80 => ['🌦', 'showers'], 81 => ['🌧', 'showers'], 82 => ['⛈', 'heavy showers'],
  85 => ['🌨', 'snow showers'], 86 => ['❄️', 'heavy snow showers'], 95 => ['⛈', 'thunderstorms'], 96 => ['⛈', 'thunderstorms, hail'], 99 => ['⛈', 'severe thunderstorms, hail']];
function wx_get(string $url, int $timeout = 25): ?array {
  $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'ignore_errors' => true, 'header' => "User-Agent: PluginsCraft weather (private planning use)\r\nAccept: application/geo+json, application/json\r\n"]]);
  $b = @file_get_contents($url, false, $ctx); $code = 0; foreach ($http_response_header ?? [] as $h) if (preg_match('~^HTTP/\S+\s+(\d+)~', $h, $m)) $code = (int) $m[1];
  $j = $code === 200 ? json_decode((string) $b, true) : null; return is_array($j) ? $j : null;
}
// ---- the sources
function wx_nws(array $p): array {
  $pt = wx_get(sprintf('https://api.weather.gov/points/%.4f,%.4f', $p['lat'], $p['lon'])); if (!$pt) return ['ok' => false];
  $fc = !empty($pt['properties']['forecast']) ? wx_get($pt['properties']['forecast']) : null; $days = [];
  foreach ($fc['properties']['periods'] ?? [] as $q) {
    $d = substr((string) $q['startTime'], 0, 10); $x = &$days[$d];
    $pop = $q['probabilityOfPrecipitation']['value'] ?? null;
    if ($q['isDaytime']) { $x['hi'] = (float) $q['temperature']; $x['text'] = (string) $q['shortForecast']; $x['detail'] = (string) $q['detailedForecast']; } else { $x['lo'] = (float) $q['temperature']; $x['night'] = (string) $q['shortForecast']; }
    if ($pop !== null) $x['pop'] = max((float) ($x['pop'] ?? 0), (float) $pop);
    if (preg_match_all('/(\d+)\s*mph/', (string) $q['windSpeed'], $m)) $x['wind'] = max((float) ($x['wind'] ?? 0), (float) max($m[1]));
    unset($x);
  }
  $al = wx_get(sprintf('https://api.weather.gov/alerts/active?point=%.4f,%.4f', $p['lat'], $p['lon'])); $alerts = [];
  foreach ($al['features'] ?? [] as $f) { $a = $f['properties']; $alerts[] = ['event' => (string) $a['event'], 'severity' => (string) $a['severity'], 'headline' => (string) ($a['headline'] ?? ''), 'from' => (string) ($a['onset'] ?? $a['effective'] ?? ''), 'until' => (string) ($a['ends'] ?? $a['expires'] ?? '')]; }
  return ['ok' => (bool) $days, 'days' => $days, 'alerts' => $alerts, 'office' => (string) ($pt['properties']['gridId'] ?? '')];
}
function wx_om(array $p): array {
  $u = sprintf('https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max&forecast_days=16&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto', $p['lat'], $p['lon']);
  $j = wx_get($u); if (!$j || empty($j['daily']['time'])) return ['ok' => false];
  $d = $j['daily']; $days = [];
  foreach ($d['time'] as $i => $t) $days[$t] = ['hi' => $d['temperature_2m_max'][$i], 'lo' => $d['temperature_2m_min'][$i], 'precip' => $d['precipitation_sum'][$i], 'pop' => $d['precipitation_probability_max'][$i],
    'snow' => $d['snowfall_sum'][$i] !== null ? round($d['snowfall_sum'][$i] / 2.54, 1) : null, 'wind' => $d['wind_speed_10m_max'][$i], 'gust' => $d['wind_gusts_10m_max'][$i], 'code' => $d['weather_code'][$i]];   // (snowfall comes in cm)
  return ['ok' => true, 'days' => $days, 'tz' => (string) ($j['timezone'] ?? '')];
}
function wx_ens(array $p): array {   // GEFS ensemble, 35 days: per day the members' median and spread
  $u = sprintf('https://ensemble-api.open-meteo.com/v1/ensemble?latitude=%.4f&longitude=%.4f&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&models=gfs05&forecast_days=35&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto', $p['lat'], $p['lon']);
  $j = wx_get($u, 40); if (!$j || empty($j['daily']['time'])) return ['ok' => false];
  $d = $j['daily']; $days = [];
  $pct = function (array $v, float $q) { sort($v); $n = count($v); if (!$n) return null; $i = ($n - 1) * $q; $f = (int) floor($i); return $v[$f] + ($v[min($n - 1, $f + 1)] - $v[$f]) * ($i - $f); };
  foreach ($d['time'] as $i => $t) {
    $col = function (string $var) use ($d, $i) { $v = []; foreach ($d as $k => $arr) if ($k === $var || str_starts_with($k, $var . '_member')) { $x = $arr[$i] ?? null; if ($x !== null) $v[] = (float) $x; } return $v; };
    $hi = $col('temperature_2m_max'); $lo = $col('temperature_2m_min'); $pr = $col('precipitation_sum'); if (!$hi) continue;
    $days[$t] = ['hi' => $pct($hi, .5), 'hi10' => $pct($hi, .1), 'hi90' => $pct($hi, .9), 'lo' => $pct($lo, .5), 'lo10' => $pct($lo, .1), 'lo90' => $pct($lo, .9),
      'precip' => $pct($pr, .5), 'pop' => $pr ? round(100 * count(array_filter($pr, fn ($x) => $x >= 0.01)) / count($pr)) : null, 'members' => count($hi)];
  }
  return ['ok' => (bool) $days, 'days' => $days];
}
function wx_clim(array $p): array {   // 30 years at this place: per day of the year (±3 days), the usual high / low, how often it rains or snows
  $f = 'weather-clim-' . $p['id']; $c = jread($f, null);
  if ($c && ($c['at'] ?? 0) > time() - 180 * 86400) return $c;
  $y = (int) date('Y'); $u = sprintf('https://archive-api.open-meteo.com/v1/archive?latitude=%.4f&longitude=%.4f&start_date=%d-01-01&end_date=%d-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto', $p['lat'], $p['lon'], $y - 30, $y - 1);
  $j = wx_get($u, 90); if (!$j || empty($j['daily']['time'])) return $c ?: ['ok' => false];
  $d = $j['daily']; $by = [];
  foreach ($d['time'] as $i => $t) { $doy = (int) date('z', strtotime($t)); if ($doy === 365) $doy = 364; $by[$doy][] = [$d['temperature_2m_max'][$i], $d['temperature_2m_min'][$i], $d['precipitation_sum'][$i], $d['snowfall_sum'][$i]]; }
  $norm = [];
  for ($k = 0; $k < 365; $k++) {
    $v = []; for ($w = -3; $w <= 3; $w++) foreach ($by[($k + $w + 365) % 365] ?? [] as $r) if ($r[0] !== null) $v[] = $r;
    if (!$v) continue; $n = count($v); $hi = array_column($v, 0); sort($hi); $lo = array_column($v, 1); sort($lo);
    $norm[$k] = ['hi' => round(array_sum($hi) / $n, 1), 'hi10' => $hi[(int) ($n * .1)], 'hi90' => $hi[(int) ($n * .9)], 'lo' => round(array_sum($lo) / $n, 1), 'lo10' => $lo[(int) ($n * .1)], 'lo90' => $lo[(int) ($n * .9)],
      'pop' => round(100 * count(array_filter($v, fn ($r) => ($r[2] ?? 0) >= 0.01)) / $n), 'snowDays' => round(100 * count(array_filter($v, fn ($r) => ($r[3] ?? 0) >= 2.54)) / $n)];   // (snowfall in cm: 2.54 = an inch)
  }
  $c = ['ok' => true, 'at' => time(), 'years' => ($y - 30) . '–' . ($y - 1), 'norm' => $norm]; jwrite($f, $c); return $c;
}
// an icon from the words (the NWS describes it; the models only give a code)
function wx_icon(string $t, string $or): string {
  $t = strtolower($t);
  foreach (['thunder' => '⛈', 'blizzard' => '❄️', 'heavy snow' => '❄️', 'snow' => '🌨', 'sleet' => '🌧', 'freezing' => '🌧', 'rain' => '🌧', 'showers' => '🌦', 'drizzle' => '🌦', 'fog' => '🌫', 'haze' => '🌫', 'smoke' => '🌫', 'windy' => '💨', 'breezy' => '💨',
    'mostly cloudy' => '🌥', 'cloudy' => '☁️', 'overcast' => '☁️', 'partly sunny' => '⛅', 'partly cloudy' => '⛅', 'mostly sunny' => '🌤', 'mostly clear' => '🌤', 'sunny' => '☀️', 'clear' => '☀️'] as $k => $i) if (str_contains($t, $k)) return $i;
  return $or;
}
// ---- the blend
function wx_outlook(array $p, array $flags): array {
  $nws = wx_nws($p); $om = wx_om($p); $ens = wx_ens($p); $clim = wx_clim($p);
  $today = new DateTime('today', new DateTimeZone($om['tz'] ?? 'America/Denver')); $days = [];
  for ($i = 0; $i < 30; $i++) {
    $date = (clone $today)->modify("+$i day")->format('Y-m-d'); $doy = (int) date('z', strtotime($date)); if ($doy === 365) $doy = 364;
    $n = $nws['days'][$date] ?? null; $o = $om['days'][$date] ?? null; $e = $ens['days'][$date] ?? null; $c = $clim['norm'][$doy] ?? null;
    $src = []; $hiV = []; $loV = []; $popV = [];
    // weights: near days lean on the forecasts, far days on the ensemble and history
    $wF = $i < 7 ? 1.0 : ($i < 16 ? max(0.2, 1 - ($i - 6) / 12) : 0); $wE = $i < 7 ? 0.3 : ($i < 16 ? 0.7 : max(0.25, 1 - ($i - 15) / 20)); $wC = $i < 10 ? 0 : min(1, ($i - 9) / 15);
    if ($n && isset($n['hi'])) { $hiV[] = [$n['hi'], $wF * 1.2]; $src[] = 'NWS'; } if ($n && isset($n['lo'])) $loV[] = [$n['lo'], $wF * 1.2]; if ($n && isset($n['pop'])) $popV[] = [$n['pop'], $wF * 1.2];
    if ($o) { $hiV[] = [$o['hi'], $wF]; $loV[] = [$o['lo'], $wF]; if ($o['pop'] !== null) $popV[] = [$o['pop'], $wF]; $src[] = 'models'; }
    if ($e) { $hiV[] = [$e['hi'], $wE]; $loV[] = [$e['lo'], $wE]; if ($e['pop'] !== null) $popV[] = [$e['pop'], $wE]; $src[] = 'ensemble'; }
    if ($c && $wC > 0) { $hiV[] = [$c['hi'], $wC]; $loV[] = [$c['lo'], $wC]; $popV[] = [$c['pop'], $wC]; $src[] = 'history'; }
    $avg = function (array $v) { $s = 0; $w = 0; foreach ($v as [$x, $k]) if ($x !== null && $k > 0) { $s += $x * $k; $w += $k; } return $w ? $s / $w : null; };
    $hi = $avg($hiV); $lo = $avg($loV); $pop = $avg($popV);
    // the range: the ensemble's spread (else history's), never narrower than what the distance allows
    $wide = $i < 3 ? 3 : ($i < 7 ? 5 : ($i < 14 ? 8 : 11));
    $hiR = $e ? [min($e['hi10'], $hi - $wide / 2), max($e['hi90'], $hi + $wide / 2)] : ($c && $i > 13 ? [$c['hi10'], $c['hi90']] : [$hi - $wide / 2, $hi + $wide / 2]);
    $loR = $e ? [min($e['lo10'], $lo - $wide / 2), max($e['lo90'], $lo + $wide / 2)] : ($c && $i > 13 ? [$c['lo10'], $c['lo90']] : [$lo - $wide / 2, $lo + $wide / 2]);
    $spread = $e ? $e['hi90'] - $e['hi10'] : null;
    $conf = $i < 3 ? 'high' : ($i < 7 ? 'good' : ($i < 14 ? ($spread !== null && $spread > 16 ? 'low' : 'fair') : 'outlook'));
    $code = $o['code'] ?? null; [$icon, $text] = WX_CODES[$code] ?? ($pop !== null && $pop >= 50 ? ['🌧', 'wet'] : ['·', '']);
    if ($n && !empty($n['text'])) { $text = $n['text']; $icon = wx_icon($text, $icon); }
    $day = ['date' => $date, 'i' => $i, 'hi' => $hi !== null ? round($hi) : null, 'lo' => $lo !== null ? round($lo) : null, 'hiR' => $hi !== null ? array_map('round', $hiR) : null, 'loR' => $lo !== null ? array_map('round', $loR) : null,
      'pop' => $pop !== null ? (int) round($pop) : null, 'precip' => $o['precip'] ?? ($e['precip'] ?? null), 'snow' => $o['snow'] ?? null, 'wind' => $o['wind'] ?? ($n['wind'] ?? null), 'gust' => $o['gust'] ?? null,
      'icon' => $icon, 'text' => $text, 'detail' => $n['detail'] ?? '', 'conf' => $conf, 'src' => $src, 'normal' => $c ? ['hi' => $c['hi'], 'lo' => $c['lo'], 'pop' => $c['pop']] : null];
    // the flags
    $fl = [];
    if ($day['pop'] !== null && $day['pop'] >= $flags['rain']) $fl[] = ($day['snow'] ?? 0) >= 0.1 || ($day['hi'] !== null && $day['hi'] <= 34) ? "snow or rain likely ({$day['pop']}%)" : "rain likely ({$day['pop']}%)";
    if (($day['snow'] ?? 0) >= $flags['snow']) $fl[] = 'snow ' . $day['snow'] . ' in';
    if ($day['hi'] !== null && $day['hi'] >= $flags['heat']) $fl[] = 'heat ' . $day['hi'] . '°';
    if ($day['lo'] !== null && $day['lo'] <= $flags['cold']) $fl[] = 'cold ' . $day['lo'] . '°'; elseif (!empty($flags['freeze']) && $day['lo'] !== null && $day['lo'] <= 32 && $i < 16) $fl[] = 'freeze';
    if (($day['gust'] ?? 0) >= $flags['gust']) $fl[] = 'gusts ' . round($day['gust']) . ' mph';
    if ($i > 15 && $c && $day['hi'] !== null) { $dev = $day['hi'] - $c['hi']; if (abs($dev) >= 6) $fl[] = ($dev > 0 ? 'warmer' : 'colder') . ' than usual (' . ($dev > 0 ? '+' : '') . round($dev) . '°)'; }
    $day['flags'] = $fl; $days[] = $day;
  }
  return ['place' => $p, 'at' => time(), 'days' => $days, 'alerts' => $nws['alerts'] ?? [], 'office' => $nws['office'] ?? '',
    'sources' => ['nws' => $nws['ok'] ?? false, 'models' => $om['ok'] ?? false, 'ensemble' => ($ens['ok'] ?? false) ? (reset($ens['days'])['members'] ?? 0) . ' runs' : false, 'history' => ($clim['ok'] ?? false) ? $clim['years'] : false],
    'raw' => ['nws' => $nws['days'] ?? [], 'models' => $om['days'] ?? [], 'ensemble' => $ens['days'] ?? []]];
}
function weather_task(?string $only = null): array {
  $s = weather_settings(); $state = jread('weather-state', ['places' => []]); $said = [];
  foreach ($s['places'] as $p) {
    if ($only && $p['id'] !== $only) continue;
    $o = wx_outlook($p, $s['flags']);
    // a snapshot of every pull (for checking later which source is right most often here); 90 days kept
    $dir = pc_data() . '/weather-snap'; if (!is_dir($dir)) @mkdir($dir, 0775, true);
    @file_put_contents("$dir/{$p['id']}-" . date('Ymd-H') . '.json', json_encode(['at' => $o['at'], 'raw' => $o['raw'], 'days' => array_map(fn ($d) => array_intersect_key($d, array_flip(['date', 'hi', 'lo', 'pop', 'precip', 'snow'])), $o['days'])]));
    foreach (glob("$dir/{$p['id']}-*.json") ?: [] as $f) if (filemtime($f) < time() - 90 * 86400) @unlink($f);
    unset($o['raw']); $state['places'][$p['id']] = $o;
    $flagged = count(array_filter($o['days'], fn ($d) => $d['flags'])); $src = implode(', ', array_keys(array_filter($o['sources'])));
    $said[] = "{$p['name']}: 30 days ($src)" . ($o['alerts'] ? ', ' . count($o['alerts']) . ' alert(s)' : '') . ($flagged ? ", $flagged flagged days" : '');
  }
  $ids = array_column($s['places'], 'id'); $state['places'] = array_intersect_key($state['places'], array_flip($ids)); $state['at'] = time();
  jwrite('weather-state', $state);
  return ['ok' => true, 'said' => implode(' · ', $said) ?: 'no places'];
}
return ['name' => 'Weather outlook', 'due' => function (array $last): bool { $s = weather_settings(); return (bool) $s['places'] && time() - (int) ($last['at'] ?? 0) >= max(3600, (int) $s['every']); },
  'run' => function (): string { return (string) (weather_task()['said'] ?? ''); }];
