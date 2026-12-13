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
//   port:  a TCP port answers (“443”, or “name:port”) · every minute
//   value: a measured number crosses a line (“volfree < 10”: failing while a volume has under 10 % free) · every minute
const STATUS_MON_EVERY = ['http' => 50, 'cert' => 3600, 'dns' => 290, 'port' => 50, 'value' => 0, 'process' => 0, 'json' => 50, 'snmp' => 110];

// 📏 a device's numbers now, for value monitors, the history and agents. Only what it has:
//   ping ms (last 5 passes) · loss % (last 30 minutes) · cputemp systemp disktemp °C · cpu % · memfree % · volfree % (the fullest volume)
//   portin portout Mbps (its busiest port, SNMP) · netin netout Mbps (the router’s internet, UPnP)
const STATUS_METRICS = ['ping' => ['Ping', 'ms'], 'loss' => ['Packet loss', '%'], 'cputemp' => ['CPU temperature', '°C'], 'systemp' => ['System temperature', '°C'],
  'disktemp' => ['Hottest disk', '°C'], 'cpu' => ['CPU use', '%'], 'memfree' => ['Memory free', '%'], 'volfree' => ['Volume free (the fullest)', '%'],
  'portin' => ['Busiest port, in', 'Mbps'], 'portout' => ['Busiest port, out', 'Mbps'], 'portutil' => ['Busiest port, use', '%'], 'netin' => ['Internet, down', 'Mbps'], 'netout' => ['Internet, up', 'Mbps']];
function status_num($v): ?float { return is_numeric($v) ? (float) $v : (is_string($v) && preg_match('/-?\d+(?:\.\d+)?/', $v, $m) ? (float) $m[0] : null); }
// the real disks of a device from HOST-RESOURCES: fixed and network disks over 1 GB, not memory, CD or read-only system images
function status_disks(array $n): array {
  $out = [];
  foreach ((array) ($n['snmp']['equip']['host']['storage'] ?? []) as $s) {
    if (!in_array($s['kind'] ?? '', ['fixed disk', 'network disk'], true) || ($s['size'] ?? 0) < 1e9) continue;
    $d = (string) ($s['descr'] ?? ''); if (preg_match('~^/(dev|run|sys|proc|snap|boot/efi)\b|^/mnt/(ext|hda_conf|HDA_ROOT|pool)|/(overlay|docker|containers)/|squashfs~i', $d)) continue;
    $out[] = ['descr' => $d, 'size' => (float) $s['size'], 'free' => round(100 * max(0, $s['size'] - ($s['used'] ?? 0)) / $s['size'], 1)]; }
  return $out;
}
function status_metrics(?array $s, array $n): array {
  $m = []; $lat = (array) ($s['lat'] ?? []);
  $ok = array_filter(array_slice($lat, -5), fn ($v) => is_numeric($v) && $v >= 0); if ($ok) $m['ping'] = round(array_sum($ok) / count($ok), 1);
  $l = array_slice($lat, -30); if ($l) $m['loss'] = round(100 * count(array_filter($l, fn ($v) => is_numeric($v) && $v < 0)) / count($l), 1);
  $q = (array) ($n['snmp']['qnap'] ?? []);
  foreach (['cputemp' => 'cpuTemp', 'systemp' => 'sysTemp'] as $k => $f) if (($x = status_num($q[$f] ?? null)) !== null && $x > 0) $m[$k] = $x;
  $dt = array_filter(array_map(fn ($x) => status_num($x['temp'] ?? null) ?? 0, (array) ($q['disks'] ?? [])), fn ($v) => $v > 0); if ($dt) $m['disktemp'] = max($dt);
  if (($x = status_num($q['cpu'] ?? null)) !== null) $m['cpu'] = $x;
  $mt = status_num($q['memTotal'] ?? null); $mf = status_num($q['memAvail'] ?? ($q['memFree'] ?? null)); if ($mt && $mf !== null) $m['memfree'] = round(100 * $mf / $mt, 1);
  $vf = []; foreach ((array) ($q['vols'] ?? []) as $v) if (($v['size'] ?? 0) > 0) $vf[] = round(100 * ($v['free'] ?? 0) / $v['size'], 1);
  if (!$vf) foreach (status_disks($n) as $d) $vf[] = $d['free'];   // any SNMP device: its fixed and network disks (HOST-RESOURCES)
  if ($vf) $m['volfree'] = min($vf);
  $ifs = array_filter((array) ($n['snmp']['ifs'] ?? []), fn ($f) => isset($f['inBps']) && !preg_match('/^(lo|docker|veth|br-|virbr)/', (string) ($f['name'] ?? '')));
  if ($ifs) { $m['portin'] = round(max(array_column($ifs, 'inBps')) / 1e6, 2); $m['portout'] = round(max(array_column($ifs, 'outBps')) / 1e6, 2); }
  $u = array_filter(array_map('status_port_util', $ifs), fn ($v) => $v !== null); if ($u) $m['portutil'] = max($u);
  if (isset($n['igd']['inBps'])) { $m['netin'] = round($n['igd']['inBps'] / 1e6, 2); $m['netout'] = round(($n['igd']['outBps'] ?? 0) / 1e6, 2); }
  return $m;
}
// a JSON monitor: “url path” (path: dots, numbers for list places: data.items.0.temp); the line is “< 10” for a number,
// “= text” or plain text for a word; no line = just show it
function status_json_check($h, string $spec, string $want): array {
  $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $body = (string) curl_multi_getcontent($h);
  if ($code === 0) return ['ok' => false, 'said' => 'no answer']; if ($code >= 400) return ['ok' => false, 'said' => "HTTP $code"];
  $j = json_decode($body, true); if (!is_array($j)) return ['ok' => false, 'said' => "HTTP $code, but the answer is not JSON"];
  $path = trim(preg_split('/\s+/', trim($spec), 2)[1] ?? ''); $v = $j;
  if ($path !== '') foreach (explode('.', $path) as $p) { if (!is_array($v) || !array_key_exists($p, $v)) return ['ok' => false, 'said' => "no “" . mb_substr($path, 0, 60) . "” in the answer"]; $v = $v[$p]; }
  if (is_array($v)) return ['ok' => false, 'said' => "“$path” is a list or group, not one value: add more of the path"];
  $show = is_bool($v) ? ($v ? 'true' : 'false') : (is_null($v) ? 'null' : mb_substr((string) $v, 0, 60));
  if (trim($want) === '') return ['ok' => true, 'said' => "$path = $show"];
  $rule = status_rule($want);
  if ($rule && is_numeric($v)) { [$op, $n] = $rule; $x = (float) $v; $bad = ['<' => $x < $n, '<=' => $x <= $n, '>' => $x > $n, '>=' => $x >= $n, '=' => $x == $n][$op];
    return ['ok' => !$bad, 'said' => "$path = $show" . ($bad ? " — $op $n" : ''), 'v' => $x]; }
  $w = trim(preg_replace('/^=\s*/', '', $want)); $ok = strcasecmp($show, $w) === 0;
  return ['ok' => $ok, 'said' => "$path = $show" . ($ok ? '' : " — wants $w")];
}
// “< 10”, “>= 70” → [op, number] (no op: “above”)
function status_rule(string $w): ?array { return preg_match('/^\s*(<=|>=|<|>|=)?\s*(-?\d+(?:\.\d+)?)\s*$/', $w, $x) ? [$x[1] ?: '>', (float) $x[2]] : null; }
// ---- SNMP table monitor: any value a device gives over SNMP, one value or a whole column
// a device's SNMP key from what Network info found: [community, or "user|engine" for v3, version] (null: it never answered SNMP)
function status_snmp_key(string $ip, array $nd): ?array {
  if (!function_exists('ni_settings')) require_once __DIR__ . '/netinfo.php';
  if (empty($nd['snmp']['sys'])) return null; $s = ni_settings(); $own = $s['own'][$ip] ?? null;
  return $own ? [(string) $own['c'], (int) ($own['v'] ?? 1)] : [$s['communities'][(int) ($nd['snmp']['c'] ?? 0)] ?? $s['communities'][0], 1];
}
// read an OID now: "1.3.6…0" = one value (GET); "1.3.6….*" = every row of that column (64 at most) → [row => value], or a string saying what went wrong
function status_snmp_read(string $ip, array $key, string $oid) {
  [$c, $v] = $key;
  if (substr($oid, -2) === '.*') { $rows = ni_column($ip, $c, substr($oid, 0, -2), 64, $v); return $rows ?: 'no rows under that column (or no SNMP answer)'; }
  $a = ni_ask(['x' => [$ip, ni_msg($c, 0xA0, $id = ni_id(), [$oid], 0, 0, $v), $id]], 2.0)['x'] ?? null;
  if (!$a) return 'no SNMP answer'; if ($a['err']) return 'the device answers with error ' . $a['err'];
  $val = $a['vars'][0][1] ?? null; return $val === null ? 'this device has no such value (check the OID; add .* for a whole column)' : ['' => $val];
}
function status_snmp_fmt($v): string { return is_float($v) && floor($v) == $v ? (string) (int) $v : (is_string($v) ? '“' . mb_substr($v, 0, 40) . '”' : (string) $v); }
// one check: $want = "" (must answer), "> 70" (a line), "+> 10" (grew more than 10 since the last check: counters such as errors), or a word ("= online")
function status_snmp_check(array $got, string $want, array $prevRaw): array {
  $w = trim($want); $grow = $w !== '' && $w[0] === '+'; $rule = status_rule($grow ? substr($w, 1) : $w); $word = !$rule && $w !== '' ? trim(ltrim($w, '=')) : null;
  $bad = []; $raw = []; $seen = []; $first = false;
  foreach ($got as $ix => $val) { $num = is_numeric($val) ? (float) $val : null; $raw[$ix] = $num;
    $x = $grow ? ($num !== null && isset($prevRaw[$ix]) && $num >= $prevRaw[$ix] ? $num - $prevRaw[$ix] : null) : ($num ?? $val);   // (a counter that went down was reset: no growth this time)
    if ($grow && $x === null) { $first = true; continue; } $seen[$ix] = $x;
    if ($rule && is_numeric($x)) { [$op, $n] = $rule; if (['<' => $x < $n, '<=' => $x <= $n, '>' => $x > $n, '>=' => $x >= $n, '=' => $x == $n][$op]) $bad[$ix] = $x; }
    elseif ($word !== null && strcasecmp(trim((string) $val), $word) !== 0) $bad[$ix] = $val; }
  $one = count($got) === 1 && array_key_exists('', $got); $g = $grow ? 'grew ' : '';
  if ($bad) { $list = $one ? $g . status_snmp_fmt(reset($bad)) : count($bad) . ' of ' . count($got) . ' rows: ' . implode(', ', array_map(fn ($k) => "row $k $g" . status_snmp_fmt($bad[$k]), array_slice(array_keys($bad), 0, 3))) . (count($bad) > 3 ? ' …' : '');
    $said = $list . ($rule ? " (failing when " . ($grow ? 'it grows ' : '') . "{$rule[0]} " . status_snmp_fmt($rule[1]) . ')' : ", not “{$word}”"); }
  elseif ($grow && !$seen) $said = 'first reading kept; growth shows from the next check';
  elseif ($one) $said = $g . status_snmp_fmt(reset($seen) ?? reset($got)) . ($w === '' ? '' : ' (fine)');
  else { $nums = array_filter($seen, 'is_numeric'); $said = count($got) . ' rows' . ($nums ? ', ' . $g . status_snmp_fmt((float) min($nums)) . ' … ' . status_snmp_fmt((float) max($nums)) : '') . ($w === '' ? '' : ', all fine'); }
  $r = ['ok' => !$bad, 'said' => $said, 'raw' => array_slice($raw, 0, 64, true)];
  if ($one && is_numeric(reset($seen))) $r['v'] = (float) reset($seen);
  return $r;
}
function status_monitors(array $dev, array $prev, int $now): array {
  $out = []; $web = []; $ni = jread('netinfo', ['devices' => []])['devices'] ?? [];
  foreach ($dev as $ip => $d) { if (empty($d['watch'])) continue;
    foreach (array_slice((array) ($d['monitors'] ?? []), 0, 8) as $m) {
      if (!is_array($m) || !isset(STATUS_MON_EVERY[$m['kind'] ?? ''])) continue; $id = (string) ($m['id'] ?? ''); if ($id === '') continue;
      $last = $prev[$ip]['mon'][$id] ?? null; $t = (string) ($m['target'] ?? ''); $want = (string) ($m['want'] ?? '');
      if ($last && $now - (int) ($last['at'] ?? 0) < STATUS_MON_EVERY[$m['kind']] && ($last['for'] ?? '') === "$t|$want") { $out[$ip][$id] = $last; continue; }
      if ($m['kind'] === 'http') { $web[] = [$ip, $id, $t, $want]; continue; }
      if ($m['kind'] === 'json') { $web[] = [$ip, $id, $t, $want, true]; continue; }   // “url path.to.value”: one value from a JSON answer
      if ($m['kind'] === 'value') {   // failing while the number crosses the line; no number (yet) = fine, said so
        $k = $t; $have = status_metrics($prev[$ip] ?? null, $ni[(string) ($d['ip'] ?? $ip)] ?? []); $rule = status_rule($want); $u = STATUS_METRICS[$k][1] ?? '';
        if (!isset($have[$k])) $r = ['ok' => true, 'said' => 'no value yet (' . (in_array($k, ['ping', 'loss'], true) ? 'watch it a few minutes' : 'needs it read over SNMP or UPnP') . ')'];
        elseif (!$rule) $r = ['ok' => true, 'said' => "{$have[$k]} $u (no line set)"];
        else { [$op, $n] = $rule; $v = $have[$k]; $bad = ['<' => $v < $n, '<=' => $v <= $n, '>' => $v > $n, '>=' => $v >= $n, '=' => $v == $n][$op];
          $r = ['ok' => !$bad, 'said' => "$v $u" . ($bad ? " — $op $n" : ''), 'v' => $v]; }
        $out[$ip][$id] = $r + ['at' => $now, 'for' => "$t|$want"]; continue;
      }
      if ($m['kind'] === 'snmp') {   // an SNMP value (or a whole column, “….*”) read every 2 minutes
        $dip = (string) ($d['ip'] ?? $ip); $oid = preg_split('/\s+/', trim($t))[0]; $key = status_snmp_key($dip, $ni[$dip] ?? []);
        if (!preg_match('/^1(\.\d+){3,}(\.\*)?$/', $oid)) $r = ['ok' => false, 'said' => 'not an OID (numbers with dots, e.g. 1.3.6.1.2.1.33.1.2.4.0, or a column ending in .*)'];
        elseif (!$key) $r = ['ok' => true, 'said' => 'the device does not answer SNMP yet (Network info finds it within 6 hours)'];
        else { $got = status_snmp_read($dip, $key, $oid); $r = is_string($got) ? ['ok' => false, 'said' => $got] : status_snmp_check($got, $want, (array) ($last['raw'] ?? [])); }
        $out[$ip][$id] = $r + ['at' => $now, 'for' => "$t|$want"]; continue;
      }
      if ($m['kind'] === 'process') {   // a program must be running (read over SNMP every 15 minutes); “nginx” or “nginx >= 4” copies
        $procs = (array) (($ni[(string) ($d['ip'] ?? $ip)] ?? [])['snmp']['equip']['host']['procs'] ?? []); $name = strtolower(trim($t)); $rule = status_rule($want) ?? ['>=', 1];
        if ($name === '') $r = ['ok' => false, 'said' => 'no program name given (e.g. nginx)'];
        elseif (!$procs) $r = ['ok' => true, 'said' => 'no program list yet (needs SNMP with HOST-RESOURCES on the device)'];
        else { $hits = 0; foreach ($procs as $pn => $cnt) if ($pn === $name || str_starts_with((string) $pn, $name)) $hits += (int) $cnt;
          [$op, $n] = $rule; $good = ['<' => $hits < $n, '<=' => $hits <= $n, '>' => $hits > $n, '>=' => $hits >= $n, '=' => $hits == $n][$op];
          $r = ['ok' => $good, 'said' => $hits ? "$name: $hits running" . ($good ? '' : " — wants $op $n") : "$name is not running"]; }
        $out[$ip][$id] = $r + ['at' => $now, 'for' => "$t|$want"]; continue;
      }
      if ($m['kind'] === 'port') {   // “443” = this device; “name:443” or “[v6]:443” = there
        [$h, $port] = ctype_digit($t) ? [(string) ($d['ip'] ?? $ip), (int) $t] : (preg_match('/^\[?([^\]]+?)\]?:(\d+)$/', $t, $x) ? [$x[1], (int) $x[2]] : [$t, 0]);
        if ($port < 1 || $port > 65535) $r = ['ok' => false, 'said' => 'no port given (e.g. 22, or name:22)'];
        else { $t0 = microtime(true); $c = @stream_socket_client('tcp://' . (strpos($h, ':') !== false ? "[$h]" : $h) . ":$port", $en, $es, 3);
          $r = $c ? ['ok' => true, 'said' => "port $port answers (" . round(1000 * (microtime(true) - $t0)) . ' ms)'] : ['ok' => false, 'said' => "port $port does not answer" . ($es ? ": $es" : '')]; if ($c) fclose($c); }
        $out[$ip][$id] = $r + ['at' => $now, 'for' => "$t|$want"]; continue;
      }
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
    foreach ($web as $k => $wq) { [$ip, $id, $url] = $wq; if (!empty($wq[4])) $url = preg_split('/\s+/', trim($url))[0]; $h = curl_init($url);
      curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'PluginsCraft/1.0 (monitor)', CURLOPT_RANGE => '0-262143']);
      curl_multi_add_handle($mh, $h); $hs[$k] = $h; }
    do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 1.0); } while ($run && $st === CURLM_OK);
    foreach ($web as $k => $wq) { [$ip, $id, $url, $want] = $wq; $h = $hs[$k];
      if (!empty($wq[4])) { $out[$ip][$id] = status_json_check($h, $url, $want) + ['at' => $now, 'for' => "$url|$want"]; curl_multi_remove_handle($mh, $h); curl_close($h); continue; } $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $body = (string) curl_multi_getcontent($h); $ms = (int) round(1000 * (float) curl_getinfo($h, CURLINFO_TOTAL_TIME));
      $r = $code === 0 ? ['ok' => false, 'said' => 'no answer'] : ($code >= 400 ? ['ok' => false, 'said' => "HTTP $code"]
        : ($want !== '' && stripos($body, $want) === false ? ['ok' => false, 'said' => "HTTP $code, but no “" . mb_substr($want, 0, 40) . '” on the page'] : ['ok' => true, 'said' => "HTTP $code · $ms ms" . ($want !== '' ? ' · text found' : '')]));
      $out[$ip][$id] = $r + ['at' => $now, 'for' => "$url|$want"]; curl_multi_remove_handle($mh, $h); curl_close($h); }
    curl_multi_close($mh);
  } else foreach ($web as [$ip, $id, $url, $want]) $out[$ip][$id] = ['ok' => false, 'said' => 'cannot check: this server’s PHP has no curl', 'at' => $now, 'for' => "$url|$want"];
  return $out;
}

// 📡 watched devices (ticked in the Network scan): up = a port that answered before answers again, else its ping (craft-net) is fresh and answered
function status_devices(array $st, int $now, array &$said): array {
  $dev = jread('devices', ['devices' => []])['devices']; $out = []; $targets = []; $want = []; $at = [];   // ($at: the address to check: an IPv6-only card's key is v6:<mac>)
  foreach ($dev as $ip => $d) { if (empty($d['watch'])) continue; $port = (int) (($d['myports'] ?? [])[0] ?? $d['ports'][0] ?? 0); /* (its own first port, else the first that answered) */ $want[$ip] = $port; $at[$ip] = (string) ($d['ip'] ?? $ip) ?: $ip; if ($port) $targets[$port][] = $at[$ip]; }
  require_once __DIR__ . '/../server/maint-lib.php'; $mnow = maint_now($now, $dev);
  $tcp = []; $rt = [];   // ($rt: the answer time in ms, for the ping trend)
  // (all at once, the scan's way: one slow device never holds up the minute)
  if ($targets) { require_once __DIR__ . '/scan.php'; foreach ($targets as $port => $ips) { $r = []; foreach (scan_ports($ips, [$port], 2.5, $r) as $a => $open) foreach (array_keys($at, $a, true) as $ip) $tcp[$ip] = (bool) $open; foreach ($r as $a => $ms) foreach (array_keys($at, $a, true) as $ip) $rt[$ip] = $ms; } }
  // the quick ping (half a second, a few common ports) for the ones whose own port did not answer: a closed port answering is enough
  require_once __DIR__ . '/scan.php'; $q = scan_tcpping(array_values(array_unique(array_map(fn ($ip) => $at[$ip], array_keys(array_filter($want, fn ($port, $ip) => !($tcp[$ip] ?? false), ARRAY_FILTER_USE_BOTH))))));
  $quick = []; foreach ($at as $ip => $a) if (isset($q[$a])) $quick[$ip] = $q[$a];
  foreach ($want as $ip => $port) {
    $f = pc_data() . (scan_is6($at[$ip]) ? '/scan-ping6/' . str_replace(':', '_', $at[$ip]) : '/scan-ping/' . $at[$ip]) . '.txt'; $ping = is_file($f) && $now - filemtime($f) < 600 && !preg_match('/100% packet loss/', (string) file_get_contents($f));
    $ok = ($tcp[$ip] ?? false) || isset($quick[$ip]) || $ping; $mt = maint_of((string) $ip, $mnow);
    // (in a maintenance window: its down minutes do not count against uptime; 'ok' stays what it really is)
    $out[$ip] = ['ok' => $ok] + status_track($st['devices'][$ip] ?? null, $ok || $mt, $now) + ['name' => ($dev[$ip]['name'] ?: ($dev[$ip]['ptr'] ?: $ip))];
    $out[$ip]['ok'] = $ok; if ($mt) $out[$ip]['maint'] = $mt; else unset($out[$ip]['maint']);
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
    $o['state'] = !empty($o['maint']) ? 'maintenance' : ($o['ok'] ? ($bad ? 'failing' : 'up') : ($up !== null ? 'unreachable' : 'down')); $o['behind'] = $up;
    if ($o['state'] === 'down') $said[] = $o['name'] . ' DOWN';
    if ($o['state'] === 'failing') $said[] = $o['name'] . ' FAILING (' . implode('; ', array_column($bad, 'said')) . ')';
  } unset($o);
  // the alert log: every change of state (up, down, unreachable), newest last, 500 kept (data/status-events.json, private)
  $ev = []; foreach ($out as $ip => $o) { $was = $st['devices'][$ip]['state'] ?? null; if ($was !== $o['state'] && !($was === null && $o['state'] === 'up'))
    $ev[] = ['at' => $now, 'key' => $ip, 'name' => $o['name'], 'from' => $was, 'to' => $o['state'], 'behind' => $o['behind']]
      + ($o['state'] === 'maintenance' ? ['why' => $o['maint']['name'] . ' (until ' . gmdate('H:i', (int) $o['maint']['until']) . ' UTC)'] : [])
      + ($o['state'] === 'failing' ? ['why' => implode('; ', array_column(array_filter((array) ($o['mon'] ?? []), fn ($r) => empty($r['ok'])), 'said'))] : []); }
  if ($ev) { require_once __DIR__ . '/../server/alerts-lib.php'; alerts_send(array_values(array_filter($ev, fn ($e) => !(($e['from'] ?? '') === 'maintenance' && $e['to'] === 'up')))); }   // (the webhook, when one is set)
  if ($ev) { $log = jread('status-events', []); $log = array_slice(array_merge(is_array($log) ? $log : [], $ev), -500); jwrite('status-events', $log); }
  require_once __DIR__ . '/../server/alerts-lib.php'; foreach (alerts_tick($out, $now) as $x) $said[] = $x;   // 🔔 open problems: reminders, escalations
  return $out;
}

// a port's use: the busier way (in or out) against its speed, % (null: no speed known)
function status_port_util(array $f): ?float { $sp = (float) ($f['mbps'] ?? 0); if ($sp <= 0 || !isset($f['inBps'])) return null; return round(100 * max((float) $f['inBps'], (float) ($f['outBps'] ?? 0)) / ($sp * 1e6), 1); }
// the ports worth keeping: the ones with counters, not the inside ones (loopback, docker, bridges of containers)
function status_ports(array $n): array { return array_slice(array_values(array_filter((array) ($n['snmp']['ifs'] ?? []), fn ($f) => isset($f['inBps']) && !preg_match('/^(lo|docker|veth|br-|virbr)/', (string) ($f['name'] ?? '')))), 0, 64); }
// 📈 history: every 5 minutes, each watched device's numbers (and every device read over SNMP / UPnP), kept 7 days;
// hourly averages kept 90 days. data/history/<key>.json (private): {t: [...], m: {ping: [...], …}, h: {t, m}} (null = no value then)
function status_hist_file(string $key): string { return pc_data() . '/history/' . preg_replace('/[^a-zA-Z0-9._-]/', '_', $key) . '.json'; }
// one point into a history file (5-minute points 7 days, hourly averages 90 days); false when this point is there already
function status_hist_put(string $f, int $t, array $m, bool $fine = false): bool {
  $h = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : []; $h += ['t' => [], 'm' => [], 'h' => ['t' => [], 'm' => []]];
  if ($h['t'] && end($h['t']) >= $t) return false;
    $len = count($h['t']); foreach (array_keys($m) as $k) if (!isset($h['m'][$k])) $h['m'][$k] = array_fill(0, $len, null);
    $h['t'][] = $t; foreach ($h['m'] as $k => &$col) $col[] = $m[$k] ?? null; unset($col);
    // the hour just ended → its average (up: the share of passes up, as %)
    $hr = intdiv($t, 3600) * 3600 - 3600; if (!$h['h']['t'] || end($h['h']['t']) < $hr) { $idx = array_keys(array_filter($h['t'], fn ($x) => $x >= $hr && $x < $hr + 3600));
      if ($idx) { $hl = count($h['h']['t']); $h['h']['t'][] = $hr;
        foreach ($h['m'] as $k => $col) { $v = array_filter(array_map(fn ($i) => $col[$i] ?? null, $idx), fn ($x) => $x !== null); if (!isset($h['h']['m'][$k])) $h['h']['m'][$k] = array_fill(0, $hl, null);
          $h['h']['m'][$k][] = $v ? round(array_sum($v) / count($v) * ($k === 'up' ? 100 : 1), $fine ? 3 : 2) : null; }
        foreach ($h['h']['m'] as $k => &$col) if (count($col) < $hl + 1) $col[] = null; unset($col); } }
    $cut = fn (array $a, int $n) => ['t' => array_slice($a['t'], -$n), 'm' => array_map(fn ($c) => array_slice($c, -$n), $a['m'])];
    $h = $cut($h, 2016) + ['h' => $cut($h['h'], 2160)];
  file_put_contents("$f.tmp", json_encode($h, JSON_UNESCAPED_SLASHES)); rename("$f.tmp", $f); return true;
}
function status_history(array $st, int $now): int {
  $dev = jread('devices', ['devices' => []])['devices'] ?? []; $ni = jread('netinfo', ['devices' => []])['devices'] ?? []; $n = 0;
  if (!is_dir(pc_data() . '/history')) @mkdir(pc_data() . '/history', 0775, true);
  $t = intdiv($now, 300) * 300;
  foreach ($dev as $key => $d) { $s = $st['devices'][$key] ?? null; $x = $ni[(string) ($d['ip'] ?? $key)] ?? [];
    if (!$s && empty($x['snmp']['sys']) && empty($x['igd'])) continue;
    $m = status_metrics($s, $x); if ($s) $m['up'] = !empty($s['ok']) ? 1 : 0; if (!$m) continue;
    if (status_hist_put(status_hist_file((string) $key), $t, $m)) $n++;
    // 🔌 every port's traffic (Mbps in and out), in a file of its own: <key>~ports
    $pm = []; foreach (status_ports($x) as $f) { $pm[$f['i'] . ':in'] = round($f['inBps'] / 1e6, 3); $pm[$f['i'] . ':out'] = round(($f['outBps'] ?? 0) / 1e6, 3); }
    if ($pm) status_hist_put(status_hist_file($key . '~ports'), $t, $pm, true); }
  return $n;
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
  $st['devices'] = status_devices($st, $now, $said); $nw = count($st['devices']); $nd = count(array_filter($st['devices'], fn ($x) => !$x['ok'] && ($x['state'] ?? '') !== 'maintenance')); $nm = count(array_filter($st['devices'], fn ($x) => ($x['state'] ?? '') === 'maintenance')); $nu = count(array_filter($st['devices'], fn ($x) => ($x['state'] ?? '') === 'unreachable'));
  if ($nw) $said[] = ($nw - $nd) . " of $nw watched devices up" . ($nu ? " ($nu unreachable behind a down device)" : '') . ($nm ? ", $nm in maintenance" : '');
  if ($now - (int) ($st['histAt'] ?? 0) >= 290) { $st['histAt'] = $now; $nh = status_history($st, $now); if ($nh) $said[] = "history of $nh"; }
  jwrite('status', $st); jwrite('status-public', ['at' => $now, 'places' => $pub]);
  return $said ? implode(', ', $said) : 'nothing watched';
}

return ['name' => 'Status', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 55; }, 'run' => function (): string { return status_task(); }];
