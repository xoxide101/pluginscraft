<?php
/* 🟢 Status: every minute, how each watched pin is doing. For now one kind of check: "self", the server this runs on
   (its web server answers, and it reaches the internet). A minute with no check at all (the worker or the server was down) counts as down.
   Kept: data/status.json (private: the details and every minute of the last day, minutes up per day for 31 days)
   and data/status-public.json (only what anyone may see: the public name, the area's middle point, the light, uptime %). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function status_pct(int $ok, int $all): ?float { return $all > 0 ? round(100 * min($ok, $all) / $all, 2) : null; }

// one minute of a watched thing's history (the same bookkeeping as the pins: the day's string, minutes up per day, uptime 24 h / 7 d / 30 d)
function status_track(?array $s, bool $ok, int $now): array {
  $min = intdiv($now, 60); $today = gmdate('Y-m-d', $now); $s = $s ?? ['since' => $now, 'days' => [], 'recent' => '', 'lastMin' => 0];
  if ($s['lastMin'] !== $min) { $gap = $s['lastMin'] ? min(1440, $min - $s['lastMin'] - 1) : 0;
    $s['recent'] = substr($s['recent'] . str_repeat('0', max(0, $gap)) . ($ok ? '1' : '0'), -1440); if ($ok) $s['days'][$today] = ($s['days'][$today] ?? 0) + 1; $s['lastMin'] = $min; }
  $s['days'] = array_slice($s['days'], -31, null, true); ksort($s['days']);
  if (($s['ok'] ?? null) !== $ok) $s['changed'] = $now; $s['ok'] = $ok; $s['at'] = $now;
  $span = function (int $days) use ($s, $now): array { $from = max((int) $s['since'], $now - $days * 86400); $all = intdiv($now - $from, 60) + 1; $ok = 0;
    foreach ($s['days'] as $d => $n) if (strtotime("$d 23:59:59 UTC") >= $from) $ok += $n; return [$ok, $all]; };
  $s['up24'] = status_pct(substr_count($s['recent'], '1'), strlen($s['recent'])); [$a, $b] = $span(7); $s['up7'] = status_pct($a, $b); [$a, $b] = $span(30); $s['up30'] = status_pct($a, $b);
  return $s;
}

// 🔎 monitors beyond "does it answer": what a watched device's card asks for (devices.json → monitors, 8 at most)
//   http: the page answers (code under 400) and, when set, has the text in it · every minute, all at once
//   cert: days left on the HTTPS certificate, a warning under N days (14 when not set) · hourly
//   dns:  the name resolves and, when set, to that address · every 5 minutes
// A monitor not due keeps its last result. → [key => [monitor id => {ok, said, at}]]
const STATUS_MON_EVERY = ['http' => 50, 'cert' => 3600, 'dns' => 290];
function status_monitors(array $dev, array $prev, int $now): array {
  $out = []; $web = [];
  foreach ($dev as $ip => $d) { if (empty($d['watch'])) continue;
    foreach (array_slice((array) ($d['monitors'] ?? []), 0, 8) as $m) {
      if (!is_array($m) || !isset(STATUS_MON_EVERY[$m['kind'] ?? ''])) continue; $id = (string) ($m['id'] ?? ''); if ($id === '') continue;
      $last = $prev[$ip]['mon'][$id] ?? null; $t = (string) ($m['target'] ?? ''); $want = (string) ($m['want'] ?? '');
      if ($last && $now - (int) ($last['at'] ?? 0) < STATUS_MON_EVERY[$m['kind']] && ($last['for'] ?? '') === "$t|$want") { $out[$ip][$id] = $last; continue; }
      if ($m['kind'] === 'http') { $web[] = [$ip, $id, $t, $want]; continue; }
      if ($m['kind'] === 'cert') {
        [$h, $port] = preg_match('/^\[?([^\]]+?)\]?(?::(\d+))?$/', $t, $x) ? [$x[1], (int) ($x[2] ?? 0) ?: 443] : [$t, 443]; $days = max(1, (int) $want ?: 14);
        $ctx = stream_context_create(['ssl' => ['capture_peer_cert' => true, 'verify_peer' => false, 'verify_peer_name' => false, 'SNI_enabled' => true, 'peer_name' => $h]]);
        $c = @stream_socket_client('ssl://' . (strpos($h, ':') !== false ? "[$h]" : $h) . ":$port", $en, $es, 6, STREAM_CLIENT_CONNECT, $ctx);
        $cert = $c ? (stream_context_get_params($c)['options']['ssl']['peer_certificate'] ?? null) : null; if ($c) fclose($c);
        $info = $cert ? openssl_x509_parse($cert) : null; $left = $info ? (int) floor(((int) $info['validTo_time_t'] - $now) / 86400) : null;
        $r = $left === null ? ['ok' => false, 'said' => 'no certificate (no TLS answer)']
          : ['ok' => $left >= $days, 'said' => ($left < 0 ? 'expired ' . (-$left) . ' days ago' : "expires in $left days") . ' (' . gmdate('Y-m-d', (int) $info['validTo_time_t']) . ')'];
      } else {   // dns: the server's own resolver (so names on the home network work too)
        $as = strpos($want, ':') !== false ? array_column(@dns_get_record($t, DNS_AAAA) ?: [], 'ipv6') : (@gethostbynamel($t) ?: []);
        $r = !$as ? ['ok' => false, 'said' => 'does not resolve'] : ($want !== '' && !in_array(strtolower($want), array_map('strtolower', $as), true)
          ? ['ok' => false, 'said' => 'gives ' . implode(' ', array_slice($as, 0, 3)) . ", not $want"] : ['ok' => true, 'said' => implode(' ', array_slice($as, 0, 3))]);
      }
      $out[$ip][$id] = $r + ['at' => $now, 'for' => "$t|$want"];
    } }
  if ($web && function_exists('curl_multi_init')) {   // all the web pages at once, 8 s at most, 256 KB of each read
    $mh = curl_multi_init(); $hs = [];
    foreach ($web as $k => [$ip, $id, $url]) { $h = curl_init($url);
      curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'PluginsCraft/1.0 (monitor)', CURLOPT_RANGE => '0-262143']);
      curl_multi_add_handle($mh, $h); $hs[$k] = $h; }
    do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 1.0); } while ($run && $st === CURLM_OK);
    foreach ($web as $k => [$ip, $id, $url, $want]) { $h = $hs[$k]; $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $body = (string) curl_multi_getcontent($h); $ms = (int) round(1000 * (float) curl_getinfo($h, CURLINFO_TOTAL_TIME));
      $r = $code === 0 ? ['ok' => false, 'said' => 'no answer'] : ($code >= 400 ? ['ok' => false, 'said' => "HTTP $code"]
        : ($want !== '' && stripos($body, $want) === false ? ['ok' => false, 'said' => "HTTP $code, but no “" . mb_substr($want, 0, 40) . '” on the page'] : ['ok' => true, 'said' => "HTTP $code · $ms ms" . ($want !== '' ? ' · text found' : '')]));
      $out[$ip][$id] = $r + ['at' => $now, 'for' => "$url|$want"]; curl_multi_remove_handle($mh, $h); curl_close($h); }
    curl_multi_close($mh);
  } else foreach ($web as [$ip, $id, $url, $want]) $out[$ip][$id] = ['ok' => false, 'said' => 'cannot check: this server’s PHP has no curl', 'at' => $now, 'for' => "$url|$want"];
  return $out;
}

// 📡 watched devices (ticked in the Network scan): up = a port that answered before answers again, else its ping (craft-trace) is fresh and answered
function status_devices(array $st, int $now, array &$said): array {
  $dev = jread('devices', ['devices' => []])['devices']; $out = []; $targets = []; $want = []; $at = [];   // ($at: the address to check: an IPv6-only card's key is v6:<mac>)
  foreach ($dev as $ip => $d) { if (empty($d['watch'])) continue; $port = (int) (($d['myports'] ?? [])[0] ?? $d['ports'][0] ?? 0); /* (its own first port, else the first that answered) */ $want[$ip] = $port; $at[$ip] = (string) ($d['ip'] ?? $ip) ?: $ip; if ($port) $targets[$port][] = $at[$ip]; }
  $tcp = []; $rt = [];   // ($rt: the answer time in ms, for the ping trend)
  // (all at once, the scan's way: one slow device never holds up the minute)
  if ($targets) { require_once __DIR__ . '/scan.php'; foreach ($targets as $port => $ips) { $r = []; foreach (scan_ports($ips, [$port], 2.5, $r) as $a => $open) foreach (array_keys($at, $a, true) as $ip) $tcp[$ip] = (bool) $open; foreach ($r as $a => $ms) foreach (array_keys($at, $a, true) as $ip) $rt[$ip] = $ms; } }
  // the quick ping (half a second, a few common ports) for the ones whose own port did not answer: a closed port answering is enough
  require_once __DIR__ . '/scan.php'; $q = scan_tcpping(array_values(array_unique(array_map(fn ($ip) => $at[$ip], array_keys(array_filter($want, fn ($port, $ip) => !($tcp[$ip] ?? false), ARRAY_FILTER_USE_BOTH))))));
  $quick = []; foreach ($at as $ip => $a) if (isset($q[$a])) $quick[$ip] = $q[$a];
  foreach ($want as $ip => $port) {
    $f = pc_data() . (scan_is6($at[$ip]) ? '/scan-ping6/' . str_replace(':', '_', $at[$ip]) : '/scan-ping/' . $at[$ip]) . '.txt'; $ping = is_file($f) && $now - filemtime($f) < 600 && !preg_match('/100% packet loss/', (string) file_get_contents($f));
    $ok = ($tcp[$ip] ?? false) || isset($quick[$ip]) || $ping;
    $out[$ip] = status_track($st['devices'][$ip] ?? null, $ok, $now) + ['name' => ($dev[$ip]['name'] ?: ($dev[$ip]['ptr'] ?: $ip))];
    // the ping trend: one answer time a pass (ms, or -1 for no answer), the last 2 hours
    $ms = $rt[$ip] ?? ($quick[$ip] ?? null); $lat = (array) ($st['devices'][$ip]['lat'] ?? []); $lat[] = $ok ? (is_numeric($ms) ? round((float) $ms, 1) : null) : -1; $out[$ip]['lat'] = array_slice($lat, -120);
    $out[$ip]['detail'] = ['port' => $port, 'tcp' => $tcp[$ip] ?? null, 'quick' => $quick[$ip] ?? null, 'ping' => $ping];
  }
  foreach (status_monitors($dev, $st['devices'] ?? [], $now) as $ip => $ms) if (isset($out[$ip])) $out[$ip]['mon'] = $ms;
  // dependencies (WhatsUp-style): a device that does not answer while something it depends on (its parent, or the parent's parent…)
  // is down is "unreachable", not down: the fault is upstream, and only the upstream device raises the alarm
  $downUp = function (string $ip) use ($dev, $out): ?string {
    $seen = []; $p = (string) ($dev[$ip]['parent'] ?? '');
    while ($p !== '' && !isset($seen[$p]) && count($seen) < 16) { $seen[$p] = 1; if (isset($out[$p]) && !$out[$p]['ok']) return $p; $p = (string) ($dev[$p]['parent'] ?? ''); }
    return null;
  };
  foreach ($out as $ip => &$o) {
    $up = $o['ok'] ? null : $downUp($ip);
    // answers, but a monitor fails (a page, a certificate, a name): failing, not down
    $bad = array_filter((array) ($o['mon'] ?? []), fn ($r) => empty($r['ok']));
    $o['state'] = $o['ok'] ? ($bad ? 'failing' : 'up') : ($up !== null ? 'unreachable' : 'down'); $o['behind'] = $up;
    if ($o['state'] === 'down') $said[] = $o['name'] . ' DOWN';
    if ($o['state'] === 'failing') $said[] = $o['name'] . ' FAILING (' . implode('; ', array_column($bad, 'said')) . ')';
  } unset($o);
  // the alert log: every change of state (up, down, unreachable), newest last, 500 kept (data/status-events.json, private)
  $ev = []; foreach ($out as $ip => $o) { $was = $st['devices'][$ip]['state'] ?? null; if ($was !== $o['state'] && !($was === null && $o['state'] === 'up'))
    $ev[] = ['at' => $now, 'key' => $ip, 'name' => $o['name'], 'from' => $was, 'to' => $o['state'], 'behind' => $o['behind']]
      + ($o['state'] === 'failing' ? ['why' => implode('; ', array_column(array_filter((array) ($o['mon'] ?? []), fn ($r) => empty($r['ok'])), 'said'))] : []); }
  if ($ev) { require_once __DIR__ . '/../server/alerts-lib.php'; alerts_send($ev); }   // (the webhook, when one is set)
  if ($ev) { $log = jread('status-events', []); $log = array_slice(array_merge(is_array($log) ? $log : [], $ev), -500); jwrite('status-events', $log); }
  return $out;
}

function status_task(): string {
  $pins = jread('map-pins', []); $st = jread('status', ['pins' => []]); $now = time(); $min = intdiv($now, 60); $today = gmdate('Y-m-d', $now);
  $self = null; $pub = []; $said = [];
  foreach ($pins as $p) {
    if (($p['check'] ?? '') !== 'self') continue;
    if ($self === null) { [$web] = http('http://127.0.0.1/', false, 6); [$net] = http('http://1.1.1.1/cdn-cgi/trace', true, 6); $self = ['web' => $web, 'internet' => $net]; }
    $ok = $self['web'] >= 200 && $self['web'] < 500 && $self['internet'] === 200;
    $s = $st['pins'][$p['id']] ?? ['since' => $now, 'days' => [], 'recent' => '', 'lastMin' => 0];
    if ($s['lastMin'] !== $min) {
      $gap = $s['lastMin'] ? min(1440, $min - $s['lastMin'] - 1) : 0;   // minutes nobody checked: down
      $s['recent'] = substr($s['recent'] . str_repeat('0', max(0, $gap)) . ($ok ? '1' : '0'), -1440);
      if ($ok) $s['days'][$today] = ($s['days'][$today] ?? 0) + 1;
      $s['lastMin'] = $min;
    }
    $s['days'] = array_slice($s['days'] + [], -31, null, true); ksort($s['days']);
    if (($s['ok'] ?? null) !== $ok) $s['changed'] = $now;
    $s['ok'] = $ok; $s['at'] = $now; $s['detail'] = $self;
    // uptime: minutes up / minutes since watching started, over 24 h, 7 and 30 days
    $span = function (int $days) use ($s, $now): array { $from = max((int) $s['since'], $now - $days * 86400); $all = intdiv($now - $from, 60) + 1; $ok = 0;
      foreach ($s['days'] as $d => $n) if (strtotime("$d 23:59:59 UTC") >= $from) $ok += $n; return [$ok, $all]; };
    $s['up24'] = status_pct(substr_count($s['recent'], '1'), strlen($s['recent']));
    [$a, $b] = $span(7); $s['up7'] = status_pct($a, $b); [$a, $b] = $span(30); $s['up30'] = status_pct($a, $b);
    $st['pins'][$p['id']] = $s; $said[] = ($p['name'] ?? '?') . ($ok ? ' up' : ' DOWN');
    $pv = $p['pub'] ?? []; if (in_array($pv['level'] ?? 'hidden', ['state', 'county'], true) && isset($pv['lat'], $pv['lon']))
      $pub[] = ['name' => (string) ($pv['name'] ?? 'Server'), 'area' => (string) ($pv['label'] ?? ''), 'lat' => (float) $pv['lat'], 'lon' => (float) $pv['lon'], 'state' => $ok ? 'up' : 'down',
        'changed' => $s['changed'] ?? $now, 'up24' => $s['up24'], 'up7' => $s['up7'], 'up30' => $s['up30'], 'since' => gmdate('Y-m-d', (int) $s['since'])];
  }
  $ids = array_column($pins, 'id'); foreach (array_keys($st['pins']) as $id) if (!in_array($id, $ids, true)) unset($st['pins'][$id]);   // a removed pin's history goes too
  $st['devices'] = status_devices($st, $now, $said); $nw = count($st['devices']); $nd = count(array_filter($st['devices'], fn ($x) => !$x['ok'])); $nu = count(array_filter($st['devices'], fn ($x) => ($x['state'] ?? '') === 'unreachable'));
  if ($nw) $said[] = ($nw - $nd) . " of $nw watched devices up" . ($nu ? " ($nu unreachable behind a down device)" : '');
  jwrite('status', $st); jwrite('status-public', ['at' => $now, 'places' => $pub]);
  return $said ? implode(', ', $said) : 'nothing watched';
}

return ['name' => 'Status', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 55; }, 'run' => function (): string { return status_task(); }];
