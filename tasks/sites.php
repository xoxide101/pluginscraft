<?php
/* 🌐 Main sites: the big services everyone uses (tasks/sites-list.json), checked from home every 5 minutes, all at once:
   up (any answer below 500), trouble (5xx), down (no answer), and how long it took; the last day kept for each (uptime, its normal time).
   Once an hour: their servers (DNS addresses, how many) and who hosts them (the network, Team Cymru). Public: data/sites.json via server/sites.php. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function sites_task(): string {
  $L = json_decode((string) file_get_contents(__DIR__ . '/sites-list.json'), true) ?: []; $old = jread('sites', ['sites' => [], 'dnsAt' => 0]); $now = time();
  $all = []; foreach ($L as [$group, $items]) foreach ($items as [$name, $url]) $all[] = ['g' => $group, 'n' => $name, 'u' => $url];
  // all at once (curl), 8 s each at most
  $mh = curl_multi_init(); $hs = [];
  foreach ($all as $i => $s) { $h = curl_init($s['u']);
    curl_setopt_array($h, [CURLOPT_NOBODY => false, CURLOPT_RANGE => '0-1023', CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Accept: text/html,application/xhtml+xml', 'Accept-Language: en-US,en;q=0.9'], CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 8,
      CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 (PluginsCraft site check)', CURLOPT_ENCODING => '']);
    curl_multi_add_handle($mh, $h); $hs[$i] = $h; }
  do { curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 0.5); } while ($run);
  $res = [];
  foreach ($hs as $i => $h) { $res[$i] = ['code' => (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE), 'ms' => (int) round(curl_getinfo($h, CURLINFO_TOTAL_TIME) * 1000), 'ip' => (string) curl_getinfo($h, CURLINFO_PRIMARY_IP)]; curl_multi_remove_handle($mh, $h); curl_close($h); }
  curl_multi_close($mh);
  // each of a site's servers (up to 5 addresses, from the hourly DNS) checked on its own: can it be reached on 443
  $mh = curl_multi_init(); $sh = [];
  foreach ($all as $i => $s) foreach (array_slice(($old['sites'][$s['n']]['servers']['ips'] ?? []), 0, 5) as $k => $ip) { $h = curl_init("http://$ip:443/");
    curl_setopt_array($h, [CURLOPT_CONNECT_ONLY => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 6]); curl_multi_add_handle($mh, $h); $sh["$i|$k"] = $h; }
  do { curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 0.5); } while ($run);
  $srv = []; foreach ($sh as $key => $h) { [$i, $k] = explode('|', $key); $srv[(int) $i][(int) $k] = curl_errno($h) === 0 ? (int) round(curl_getinfo($h, CURLINFO_CONNECT_TIME) * 1000) : -1; curl_multi_remove_handle($mh, $h); curl_close($h); }
  curl_multi_close($mh);
  // once an hour: the servers behind each name and who hosts them
  $dnsDue = $now - (int) $old['dnsAt'] > 3600; $asc = jread('route-asn', ['ip' => [], 'as' => []]); $budget = 60;
  $out = ['at' => $now, 'dnsAt' => $dnsDue ? $now : (int) $old['dnsAt'], 'sites' => []]; $up = 0; $bad = [];
  foreach ($all as $i => $s) { $r = $res[$i]; $o = $old['sites'][$s['n']] ?? ['hist' => '', 'ms' => []];
    $state = $r['code'] === 0 ? 'down' : ($r['code'] >= 500 ? 'trouble' : 'up'); if ($state === 'up') $up++; else $bad[] = $s['n'];
    $hist = substr(($o['hist'] ?? '') . ($state === 'up' ? '1' : '0'), -288); $ms = array_slice(array_merge(is_array($o['ms_hist'] ?? null) ? $o['ms_hist'] : [], $state === 'up' ? [$r['ms']] : []), -48); $srt = $ms; sort($srt);
    $row = ['g' => $s['g'], 'u' => $s['u'], 'state' => $state, 'code' => $r['code'], 'ms' => $r['ms'], 'hist' => $hist, 'up24' => strlen($hist) ? round(100 * substr_count($hist, '1') / strlen($hist), 1) : null,
      'normal' => $srt ? $srt[intdiv(count($srt), 2)] : null, 'ms_hist' => $ms, 'servers' => $o['servers'] ?? null, 'each' => array_values($srv[$i] ?? []), 'host' => $o['host'] ?? null, 'since' => ($o['state'] ?? '') === $state ? ($o['since'] ?? $now) : $now];
    if ($dnsDue) { $host = parse_url($s['u'], PHP_URL_HOST); $a4 = doh($host, 'A'); $a4 = array_values(array_filter($a4, fn ($x) => preg_match('/^\d+\.\d+\.\d+\.\d+$/', $x))); $a6 = array_values(array_filter(doh($host, 'AAAA'), fn ($x) => strpos($x, ':') !== false));
      $row['servers'] = ['v4' => count($a4), 'v6' => count($a6), 'ips' => array_slice($a4, 0, 5)];
      $ip = $a4[0] ?? $r['ip']; if ($ip && $budget-- > 0 && !isset($asc['ip'][$ip])) { $q = doh(implode('.', array_reverse(explode('.', $ip))) . '.origin.asn.cymru.com', 'TXT')[0] ?? ''; $asn = (int) trim(explode('|', $q)[0] ?? ''); $asc['ip'][$ip] = $asn ?: null;
        if ($asn && !isset($asc['as'][$asn])) { $n2 = trim(explode('|', doh("AS$asn.asn.cymru.com", 'TXT')[0] ?? '')[4] ?? ''); $asc['as'][$asn] = ['as' => preg_replace('/,\s*[A-Z]{2}$/', '', $n2) ?: "AS$asn"]; } }
      $asn = $asc['ip'][$ip] ?? null; $row['host'] = $asn ? ['asn' => $asn, 'as' => $asc['as'][$asn]['as'] ?? "AS$asn"] : null; }
    $out['sites'][$s['n']] = $row; }
  if ($dnsDue) jwrite('route-asn', $asc);
  jwrite('sites', $out);
  return "$up of " . count($all) . ' main sites up' . ($bad ? ' (not: ' . implode(', ', array_slice($bad, 0, 8)) . ')' : '');
}

return ['name' => 'Main sites', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 290; }, 'run' => function (): string { return sites_task(); }];
