<?php
/* ⚠ Outages: the internet's outages over the last day, from IODA (Internet Outage Detection and Analysis, Georgia Tech; free, no key):
   by country, by region (US states too) and for the carriers our routes use. Every 10 minutes into data/outages.json,
   served to anyone by server/outages.php (it is public data). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

const OUTAGES_CARRIERS = [7922 => 'Comcast', 3356 => 'Lumen', 1299 => 'Arelion', 174 => 'Cogent', 6939 => 'Hurricane Electric', 6461 => 'Zayo', 2914 => 'NTT', 3257 => 'GTT', 7018 => 'AT&T', 701 => 'Verizon'];

function outages_get(string $q): ?array {
  [$c, $b] = http('https://api.ioda.inetintel.cc.gatech.edu/v2/' . $q, false, 40); $j = json_decode($b, true);
  return $c === 200 && is_array($j) && empty($j['error']) ? ($j['data'] ?? []) : null;
}

function outages_task(): string {
  $until = time(); $from = $until - 86400; $w = "from=$from&until=$until";
  $out = ['at' => $until, 'from' => $from, 'countries' => [], 'regions' => [], 'carriers' => []];
  foreach (['country' => 'countries', 'region' => 'regions'] as $type => $key) {
    $d = outages_get("outages/summary?$w&entityType=$type&limit=200");
    if ($d === null) return "IODA did not answer ($type): the last list is kept";
    foreach ($d as $r) { $e = $r['entity'] ?? []; $a = $e['attrs'] ?? [];
      $out[$key][] = ['name' => $e['name'] ?? '', 'code' => $e['code'] ?? '', 'cc' => $a['country_code'] ?? ($type === 'country' ? ($e['code'] ?? '') : ''), 'country' => $a['country_name'] ?? '',
        'score' => round((float) ($r['scores']['overall'] ?? 0)), 'events' => (int) ($r['event_cnt'] ?? 0), 'sources' => array_values(array_filter(array_keys($r['scores'] ?? []), fn ($k) => $k !== 'overall'))]; }
  }
  foreach (OUTAGES_CARRIERS as $asn => $name) {
    $d = outages_get("outages/events?$w&entityType=asn&entityCode=$asn&format=codf&limit=20");
    $ev = array_map(fn ($e) => ['start' => (int) $e['start'], 'end' => (int) $e['start'] + (int) $e['duration'], 'source' => $e['datasource'] ?? '', 'score' => round((float) ($e['score'] ?? 0))], $d ?? []);
    $out['carriers'][] = ['asn' => $asn, 'name' => $name, 'events' => $ev, 'ok' => $d !== null];
  }
  jwrite('outages', $out);
  $hit = array_values(array_map(fn ($c) => $c['name'], array_filter($out['carriers'], fn ($c) => $c['events'])));
  return count($out['countries']) . ' countries, ' . count($out['regions']) . ' regions with outages in the last day' . ($hit ? '; carriers: ' . implode(', ', $hit) : '; none on our carriers');
}

return ['name' => 'Outages', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 600; }, 'run' => function (): string { return outages_task(); }];
