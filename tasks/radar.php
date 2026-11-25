<?php
/* 📊 Cloudflare Radar (with the owner's free token, data/radar.json): the Internet Quality Index (latency, jitter, bandwidth, DNS) for the US and Comcast,
   traffic for the US and Comcast (the "use"), and Radar's outage reports with their causes. Every 30 minutes into data/radar-data.json. Idle without a token. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function radar_get(string $tok, string $q): ?array {
  $ctx = stream_context_create(['http' => ['timeout' => 25, 'ignore_errors' => true, 'header' => "Authorization: Bearer $tok\r\nUser-Agent: PluginsCraft/1.0\r\n"]]);
  $b = @file_get_contents('https://api.cloudflare.com/client/v4/radar/' . $q, false, $ctx); $j = json_decode((string) $b, true);
  return is_array($j) && !empty($j['success']) ? ($j['result'] ?? []) : null;
}

function radar_task(): string {
  $tok = (string) (jread('radar', [])['token'] ?? ''); if ($tok === '') return 'no token yet (the map’s outage panel, logged in)';
  $out = ['at' => time(), 'iqi' => [], 'traffic' => [], 'outages' => []]; $ok = 0;
  foreach (['US' => 'location=US', 'Comcast' => 'asn=7922'] as $who => $sel) {
    foreach (['latency', 'bandwidth', 'dns'] as $m) { $r = radar_get($tok, "quality/iqi/summary?metric=$m&$sel&dateRange=1d&format=json"); if ($r !== null) { $out['iqi'][$who][$m] = $r['summary_0'] ?? $r; $ok++; } }
    $r = radar_get($tok, "http/timeseries?$sel&dateRange=2d&aggInterval=1h&format=json"); if ($r !== null) { $out['traffic'][$who] = $r['serie_0'] ?? $r; $ok++; }
  }
  $r = radar_get($tok, 'annotations/outages?dateRange=7d&limit=50&format=json');
  if ($r !== null) { $ok++; foreach ($r['annotations'] ?? [] as $a) $out['outages'][] = ['start' => $a['startDate'] ?? '', 'end' => $a['endDate'] ?? null, 'cause' => $a['outage']['outageCause'] ?? '', 'type' => $a['outage']['outageType'] ?? '',
    'where' => array_values(array_map(fn ($l) => $l['name'] ?? $l['code'] ?? '', $a['locationsDetails'] ?? [])), 'asns' => array_values(array_map(fn ($x) => ($x['name'] ?? '') . ' (AS' . ($x['asn'] ?? '') . ')', $a['asnsDetails'] ?? [])), 'about' => $a['description'] ?? '', 'link' => $a['linkedUrl'] ?? '']; }
  if (!$ok) return 'Cloudflare Radar refused the token (check its Radar › Read permission)';
  jwrite('radar-data', $out);
  return "$ok answers from Radar; " . count($out['outages']) . ' outage reports this week';
}

return ['name' => 'Radar', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 1800 || (int) @filemtime(pc_data() . '/radar.json') > (int) ($last['at'] ?? 0); }, 'run' => function (): string { return radar_task(); }];
