<?php
/* PluginsCraft's server calls (POST JSON { do, … } with the x-craft-token of a Craft login on this site).
   The Dynu updater's settings and runs: only the site's owner or an admin. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
header('Content-Type: application/json'); header('Cache-Control: no-store');
function out(int $c, $v): void { http_response_code($c); echo json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); exit; }
$j = json_decode((string) file_get_contents('php://input'), true); if (!is_array($j)) out(400, ['error' => 'A JSON call, please.']);
$do = (string) ($j['do'] ?? '');
// 📄 a report's link: its secret stands in for a login, for reading only (the device list, availability, alerts, history,
// that one report). The owner switches a link off (or makes a new one) in NetCraft › Reports. (Permissions come later.)
$share = null;
if (isset($j['share']) && (string) $j['share'] !== '') {
  $t = (string) $j['share'];
  foreach ((array) jread('reports', []) as $r) if (!empty($r['link']['on']) && is_string($r['link']['t'] ?? null) && hash_equals($r['link']['t'], $t)) { $share = $r; break; }
  if (!$share) out(403, ['error' => 'This report link is switched off, or it was never there.', 'linkOff' => true]);
  if (!in_array($do, ['scan.state', 'report.availability', 'status.events', 'device.history', 'report.get'], true)) out(403, ['error' => 'A report link can only read.']);
  if ($do === 'report.get') out(200, ['report' => report_public($share)]);
  $who = ['name' => 'report link', 'role' => 'link'];
} else {
  $who = craft_user((string) ($_SERVER['HTTP_X_CRAFT_TOKEN'] ?? ''));
  if (!$who) out(401, ['error' => 'Log in with your Craft account on this site first (in any Craft app).', 'login' => true]);
  if (!in_array($who['role'] ?? '', ['owner', 'admin'], true)) out(403, ['error' => 'Only the site’s owner or an admin may see or change this.']);
}
// a report as a link shows it: no owner, no secret
function report_public(array $r): array { unset($r['link'], $r['by']); return $r; }
function report_clean(array $in, ?array $old): array {
  $str = fn ($v, int $n) => mb_substr(trim((string) $v), 0, $n);
  $cols = array_values(array_slice(array_map(fn ($c) => $str($c, 60), (array) ($in['cols'] ?? [])), 0, 80));
  $r = ['id' => $old['id'] ?? bin2hex(random_bytes(6)), 'name' => $str($in['name'] ?? 'Report', 80) ?: 'Report', 'note' => $str($in['note'] ?? '', 2000),
    'source' => in_array($in['source'] ?? '', ['sheet', 'availability', 'alerts'], true) ? $in['source'] : 'sheet',
    'cols' => $cols, 'q' => $str($in['q'] ?? '', 200), 'state' => $str($in['state'] ?? '', 20), 'type' => $str($in['type'] ?? '', 40),
    'sort' => $str($in['sort'] ?? '', 60), 'dir' => ($in['dir'] ?? '') === 'desc' ? 'desc' : 'asc', 'group' => $str($in['group'] ?? '', 60),
    'days' => max(1, min(90, (int) ($in['days'] ?? 7))), 'mode' => ($in['mode'] ?? '') === 'snapshot' ? 'snapshot' : 'live',
    'names' => array_slice(array_map(fn ($v) => $str($v, 80), (array) ($in['names'] ?? [])), 0, 3000, true),
    'at' => time(), 'made' => $old['made'] ?? time(), 'by' => $old['by'] ?? '', 'link' => $old['link'] ?? ['on' => false, 't' => '', 'at' => 0], 'snap' => $old['snap'] ?? null];
  if (isset($in['snap']) && is_array($in['snap'])) {
    $sc = array_values(array_slice(array_map(fn ($c) => $str($c, 60), (array) ($in['snap']['cols'] ?? [])), 0, 80));
    $rows = []; foreach (array_slice((array) ($in['snap']['rows'] ?? []), 0, 5000) as $row) $rows[] = array_map(fn ($v) => $str(is_scalar($v) ? $v : '', 500), array_slice((array) $row, 0, 80));
    $r['snap'] = ['at' => time(), 'cols' => $sc, 'rows' => $rows];
  }
  return $r;
}
switch ($do) {
  // 🔎 Identify: the Proxmox hosts to ask (their token secret is kept here and never sent back), what was found, a run now
  case 'ident.state': { $set = jread('ident-settings', []); $id = jread('ident', []); $dh = jread('ident-dhcp', []);
    out(200, ['proxmox' => array_map(fn ($h) => ['url' => $h['url'] ?? '', 'id' => $h['id'] ?? '', 'hasSecret' => !empty($h['secret'])], (array) ($set['proxmox'] ?? [])),
      'found' => ['at' => $id['at'] ?? 0, 'mdns' => count((array) ($id['mdns'] ?? [])), 'nbns' => count((array) ($id['nbns'] ?? [])), 'web' => count(array_filter((array) ($id['web'] ?? []), fn ($x) => !empty($x['brand']) || !empty($x['pages']))),
        'proxmox' => isset($id['proxmox']) ? ['vms' => count($id['proxmox']['vms']), 'nodes' => count($id['proxmox']['nodes']), 'errors' => $id['proxmox']['errors'], 'at' => $id['proxmox']['at']] : null,
        'dhcp' => is_array($dh) ? count($dh) : 0, 'dhcpListening' => is_array($dh) && $dh ? max(array_map(fn ($x) => (int) ($x['at'] ?? 0), $dh)) : 0],
      'task' => (jread('tasks', [])['ident'] ?? null)]); }
  case 'ident.save': {   // { proxmox: [{ url, id, secret }] }: an empty secret keeps the one kept for that url + id
    $old = []; foreach ((array) (jread('ident-settings', [])['proxmox'] ?? []) as $h) $old[($h['url'] ?? '') . '|' . ($h['id'] ?? '')] = (string) ($h['secret'] ?? '');
    $hosts = [];
    foreach (array_slice((array) ($j['proxmox'] ?? []), 0, 20) as $h) {
      $url = rtrim(trim((string) ($h['url'] ?? '')), '/'); $id = trim((string) ($h['id'] ?? '')); $sec = trim((string) ($h['secret'] ?? ''));
      if ($url === '' && $id === '') continue;
      if (!preg_match('~^https?://[\w.\-\[\]:]+$~', $url)) out(400, ['error' => "“$url” is not a Proxmox address (like https://192.168.1.20:8006)."]);
      if (!preg_match('/^[\w.\-]+@[\w.\-]+![\w.\-]+$/', $id)) out(400, ['error' => "“$id” is not a token ID (like root@pam!netcraft)."]);
      if ($sec === '') $sec = $old["$url|$id"] ?? '';
      if ($sec === '') { $same = array_values(array_filter($old, fn ($v, $k) => str_ends_with($k, "|$id") && $v !== '', ARRAY_FILTER_USE_BOTH)); if (count($same) === 1) $sec = $same[0]; }   // only the address changed: the token's secret stays
      if ($sec !== '' && !preg_match('/^[0-9a-f-]{36}$/i', $sec)) out(400, ['error' => 'A Proxmox token secret looks like 8-4-4-4-12 letters and digits (a UUID).']);
      $hosts[] = ['url' => $url, 'id' => $id, 'secret' => $sec];
    }
    $set = jread('ident-settings', []); $set['proxmox'] = $hosts; jwrite('ident-settings', $set); out(200, ['ok' => true, 'hosts' => count($hosts)]); }
  case 'ident.run': { require_once __DIR__ . '/../tasks/ident.php'; @set_time_limit(120); $said = ident_task(); $t = jread('tasks', []); $t['ident'] = ['at' => time(), 'said' => $said, 'ok' => true]; jwrite('tasks', $t); out(200, ['ok' => true, 'said' => $said]); }
  // 📄 Reports (NetCraft › Reports): saved by name; live (worked out when opened) or a snapshot (rows kept as they were)
  case 'report.list': out(200, ['reports' => array_values(array_map(fn ($r) => ['id' => $r['id'], 'name' => $r['name'], 'source' => $r['source'], 'mode' => $r['mode'], 'at' => $r['at'],
    'snapAt' => $r['snap']['at'] ?? null, 'rows' => isset($r['snap']['rows']) ? count($r['snap']['rows']) : null, 'link' => !empty($r['link']['on']) ? $r['link']['t'] : ''], (array) jread('reports', [])))]);
  case 'report.get': { $all = (array) jread('reports', []); $r = $all[(string) ($j['id'] ?? '')] ?? null; if (!$r) out(404, ['error' => 'No such report.']);
    $r['link'] = ['on' => !empty($r['link']['on']), 't' => !empty($r['link']['on']) ? $r['link']['t'] : '', 'at' => $r['link']['at'] ?? 0]; out(200, ['report' => $r]); }
  case 'report.save': { $all = (array) jread('reports', []); $in = (array) ($j['report'] ?? []); $old = $all[(string) ($in['id'] ?? '')] ?? null;
    if (!$old && count($all) >= 200) out(400, ['error' => 'Two hundred reports are kept at most: delete one first.']);
    $r = report_clean($in, $old); if (!$old) $r['by'] = (string) ($who['name'] ?? '');
    $all[$r['id']] = $r; if (strlen(json_encode($all)) > 8 * 1024 * 1024) out(400, ['error' => 'The reports would be too big to keep (8 MB): fewer rows in the snapshot, or delete old ones.']);
    jwrite('reports', $all); out(200, ['ok' => true, 'id' => $r['id']]); }
  case 'report.delete': { $all = (array) jread('reports', []); unset($all[(string) ($j['id'] ?? '')]); jwrite('reports', $all); out(200, ['ok' => true]); }
  case 'report.link': {   // { id, on, fresh }: switch the link on or off; fresh makes a new secret (the old link stops)
    $all = (array) jread('reports', []); $id = (string) ($j['id'] ?? ''); if (!isset($all[$id])) out(404, ['error' => 'No such report.']);
    $l = $all[$id]['link'] ?? ['on' => false, 't' => '', 'at' => 0]; $l['on'] = !empty($j['on']);
    if ($l['on'] && (($l['t'] ?? '') === '' || !empty($j['fresh']))) { $l['t'] = rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '='); $l['at'] = time(); }
    $all[$id]['link'] = $l; jwrite('reports', $all); out(200, ['ok' => true, 'on' => $l['on'], 't' => $l['on'] ? $l['t'] : '']); }
  // 🔌 Gear: front and back drawings — your own models, which model and cards each device has, and the cables between ports
  // 🌊 flows (daemon/flows.php): the collector's state, the switch (it opens a UDP port on this server), and the biggest talkers
  case 'flows.state': { $b = jread('flows-beat', []); $s = jread('flows-settings', []); $hours = array_map(fn ($f) => basename($f, '.json'), glob(pc_data() . '/flows/*.json') ?: []); rsort($hours);
    out(200, ['on' => !empty($s['on']), 'port' => (int) ($s['port'] ?? 2055), 'beat' => $b, 'alive' => time() - (int) ($b['at'] ?? 0) < 90, 'hours' => array_slice($hours, 0, 72)]); }
  case 'flows.set': { if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $s = jread('flows-settings', []); if (array_key_exists('on', $j)) $s['on'] = (bool) $j['on'];
    if (isset($j['port'])) { $p = (int) $j['port']; if ($p < 1024 || $p > 65535) out(400, ['error' => 'A port from 1024 to 65535 (2055 is the usual one)']); $s['port'] = $p; }
    jwrite('flows-settings', $s); pc_log('flows-log', ['did' => !empty($s['on']) ? 'on' : 'off', 'port' => (int) ($s['port'] ?? 2055), 'by' => (string) ($who['name'] ?? '')], 100);
    out(200, ['on' => !empty($s['on']), 'port' => (int) ($s['port'] ?? 2055)]); }
  case 'flows.top': { $hours = max(1, min(72, (int) ($j['hours'] ?? 1))); $by = (string) ($j['by'] ?? 'pairs'); $ip = (string) ($j['ip'] ?? ''); $all = [];
    for ($h = 0; $h < $hours; $h++) { $f = pc_data() . '/flows/' . gmdate('Y-m-d-H', time() - $h * 3600) . '.json'; if (!is_file($f)) continue;
      foreach ((array) json_decode((string) file_get_contents($f), true) as $k => $a) { [$src, $dst, $proto, $svc] = array_pad(explode('|', (string) $k), 4, '');
        if ($ip !== '' && $src !== $ip && $dst !== $ip) continue;
        $keys = $by === 'talkers' ? [$src, $dst] : ($by === 'ports' ? ["$proto|$svc"] : ($by === 'protocols' ? [$proto] : ["$src|$dst|$proto|$svc"]));
        foreach ($keys as $kk) { $o = &$all[$kk]; $o = [($o[0] ?? 0) + $a[0], ($o[1] ?? 0) + $a[1], ($o[2] ?? 0) + $a[2]]; unset($o); } } }
    uasort($all, fn ($x, $y) => $y[0] <=> $x[0]); $total = array_sum(array_column($all, 0));
    $rows = []; foreach (array_slice($all, 0, 200, true) as $k => $a) { $p = explode('|', (string) $k);
      $rows[] = ['key' => (string) $k, 'bytes' => $a[0], 'packets' => $a[1], 'flows' => $a[2]] + ($by === 'pairs' ? ['src' => $p[0], 'dst' => $p[1] ?? '', 'proto' => (int) ($p[2] ?? 0), 'port' => (int) ($p[3] ?? 0)]
        : ($by === 'ports' ? ['proto' => (int) $p[0], 'port' => (int) ($p[1] ?? 0)] : ($by === 'protocols' ? ['proto' => (int) $p[0]] : ['ip' => $p[0]]))); }
    out(200, ['hours' => $hours, 'by' => $by, 'total' => $total, 'rows' => $rows]); }
  // 📜 syslog: what craft-net's syslog part kept (data/syslog/<day>.jsonl), newest first, filtered
  case 'syslog.state': { $b = jread('syslog-beat', []); $days = [];
    foreach (glob(__DIR__ . '/../data/syslog/*.jsonl') ?: [] as $f) if (preg_match('/(\d{4}-\d\d-\d\d)\.jsonl$/', $f, $m)) $days[] = ['day' => $m[1], 'size' => filesize($f)];
    usort($days, fn ($a, $b) => strcmp($b['day'], $a['day']));
    out(200, ['beat' => $b ?: null, 'alive' => $b && time() - (int) ($b['at'] ?? 0) < 120, 'days' => $days, 'now' => time()]); }
  case 'syslog.list': {   // { day?, q?, ip?, sev? (this or worse), app?, limit? ≤ 2000 }
    $day = preg_match('/^\d{4}-\d\d-\d\d$/', (string) ($j['day'] ?? '')) ? (string) $j['day'] : gmdate('Y-m-d');
    $f = __DIR__ . "/../data/syslog/$day.jsonl"; $n = max(1, min(2000, (int) ($j['limit'] ?? 500)));
    $q = mb_strtolower(trim((string) ($j['q'] ?? ''))); $ip = trim((string) ($j['ip'] ?? '')); $app = mb_strtolower(trim((string) ($j['app'] ?? '')));
    $sev = isset($j['sev']) && $j['sev'] !== '' ? (int) $j['sev'] : 7; $rows = []; $seen = 0; $hosts = [];
    if (is_file($f) && ($h = fopen($f, 'rb'))) {   // read from the end, 256 KB at a time, until enough rows match (64 MB at most)
      $pos = filesize($f); $rest = ''; $read = 0;
      while ($pos > 0 && count($rows) < $n && $read < 64 * 1024 * 1024) { $len = min(262144, $pos); $pos -= $len; fseek($h, $pos); $chunk = fread($h, $len) . $rest; $read += $len;
        $lines = explode("\n", $chunk); $rest = $pos > 0 ? array_shift($lines) : '';
        for ($i = count($lines) - 1; $i >= 0 && count($rows) < $n; $i--) { if ($lines[$i] === '') continue; $e = json_decode($lines[$i], true); if (!is_array($e)) continue; $seen++;
          $hosts[$e['ip'] ?? ''] = ($hosts[$e['ip'] ?? ''] ?? 0) + 1;
          if ((int) ($e['sev'] ?? 7) > $sev || ($ip !== '' && ($e['ip'] ?? '') !== $ip) || ($app !== '' && mb_strtolower((string) ($e['app'] ?? '')) !== $app)) continue;
          if ($q !== '' && mb_strpos(mb_strtolower(($e['msg'] ?? '') . ' ' . ($e['app'] ?? '') . ' ' . ($e['host'] ?? '') . ' ' . ($e['name'] ?? '') . ' ' . ($e['ip'] ?? '')), $q) === false) continue;
          $rows[] = $e; } }
      fclose($h); }
    out(200, ['day' => $day, 'rows' => $rows, 'more' => count($rows) >= $n, 'seen' => $seen, 'hosts' => $hosts]); }
  case 'gear.get':out(200, ['gear' => jread('gear', ['models' => (object) [], 'cards' => (object) [], 'devices' => (object) [], 'cables' => []])]);
  case 'gear.save': { $g = $j['gear'] ?? null; if (!is_array($g)) out(400, ['error' => 'No gear to save.']);
    $g = ['models' => (array) ($g['models'] ?? []), 'cards' => (array) ($g['cards'] ?? []), 'devices' => (array) ($g['devices'] ?? []), 'cables' => array_values((array) ($g['cables'] ?? []))];
    if (count($g['models']) > 500 || count($g['cables']) > 5000) out(400, ['error' => 'Too many models or cables to keep.']);
    $n = json_encode($g); if (strlen($n) > 4 * 1024 * 1024) out(400, ['error' => 'The gear would be too big to keep (4 MB).']);
    jwrite('gear', json_decode($n, true)); out(200, ['ok' => true]); }
  // the NetBox device-type library (CC0), made into data/gear-lib/ by tools/gear-lib.py
  case 'gear.lib.search': { $f = __DIR__ . '/../data/gear-lib/index.json'; if (!is_file($f)) out(200, ['models' => [], 'missing' => true]);
    $ix = json_decode((string) file_get_contents($f), true); $q = strtolower(trim((string) ($j['q'] ?? ''))); $mk = strtolower(trim((string) ($j['make'] ?? '')));
    $norm = fn ($s) => preg_replace('/[^a-z0-9]/', '', strtolower((string) $s)); $nq = $norm($q); $words = array_filter(preg_split('/\s+/', $q));
    $hits = [];
    foreach ($ix['models'] as $r) { [$make, $model, $slug, $u, $kind, $file, $nif, $part] = $r;
      if (($j['modules'] ?? false) !== ($kind === 'module')) continue;
      if ($mk !== '' && strpos(strtolower($make), $mk) === false) continue;
      $hay = strtolower("$make $model $part $slug"); $ok = true; foreach ($words as $w) if (strpos($hay, $w) === false && strpos($norm($hay), $norm($w)) === false) { $ok = false; break; }
      if (!$ok) continue;
      $score = ($nq !== '' && $norm($model) === $nq ? 0 : ($nq !== '' && str_starts_with($norm($model), $nq) ? 1 : 2));
      $hits[] = [$score, ['make' => $make, 'model' => $model, 'slug' => $slug, 'u' => $u, 'file' => $file, 'ports' => $nif, 'part' => $part]]; }
    usort($hits, fn ($a, $b) => $a[0] <=> $b[0] ?: strcmp($a[1]['make'] . $a[1]['model'], $b[1]['make'] . $b[1]['model']));
    out(200, ['models' => array_map(fn ($h) => $h[1], array_slice($hits, 0, 60)), 'total' => count($hits), 'count' => $ix['count'] ?? 0]); }
  case 'gear.lib.get': { $file = preg_replace('/[^A-Za-z0-9._-]/', '', (string) ($j['file'] ?? '')); $slug = (string) ($j['slug'] ?? '');
    $f = __DIR__ . '/../data/gear-lib/' . (!empty($j['module']) ? 'mod-' : '') . $file . '.json'; if ($file === '' || !is_file($f)) out(404, ['error' => 'No such maker in the library.']);
    $all = json_decode((string) file_get_contents($f), true); if (!isset($all[$slug])) out(404, ['error' => 'No such model in the library.']);
    out(200, ['model' => $all[$slug]]); }
  // 🗺 Map: your own pins (the server, home, sites…), kept private in data/ and seen only when logged in
  case 'map.pins': out(200, ['pins' => jread('map-pins', []), 'status' => (jread('status', ['pins' => []])['pins'] ?? []), 'worker' => jread('tasks-beat', null),
    'home' => (function () { $h = jread('home-status', null); if (!$h) return null; foreach ($h['items'] as &$i) unset($i['recent'], $i['lastMin']); unset($i); return $h; })()]);
  // Cloudflare Radar: the owner's token (kept in data/radar.json; never sent back, only whether one is there)
  case 'radar.state': out(200, ['hasToken' => (jread('radar', [])['token'] ?? '') !== '', 'radar' => jread('radar-data', null)]);
  case 'radar.save': { $tok = trim((string) ($j['token'] ?? '')); if ($tok !== '' && !preg_match('/^[A-Za-z0-9_-]{20,80}$/', $tok)) out(400, ['error' => 'That does not look like a Cloudflare API token.']);
    jwrite('radar', ['token' => $tok, 'by' => $who['name'] ?? '?', 'at' => time()]); out(200, ['ok' => true, 'hasToken' => $tok !== '']); }
  case 'map.probes': out(200, ['probes' => (function () { $p = jread('probes', null); if ($p) foreach ($p['probes'] as &$x) unset($x['hist']); return $p; })()]);
  case 'map.routes': out(200, ['routes' => jread('routes', null)]);
  case 'map.pins.save': {
    $pins = [];
    foreach (array_slice((array) ($j['pins'] ?? []), 0, 500) as $p) { $lat = (float) ($p['lat'] ?? 0); $lon = (float) ($p['lon'] ?? 0); if (abs($lat) > 90 || abs($lon) > 180) continue;
      $pins[] = ['id' => preg_replace('/[^a-z0-9]/', '', (string) ($p['id'] ?? '')) ?: bin2hex(random_bytes(4)), 'name' => mb_substr(trim((string) ($p['name'] ?? 'Pin')), 0, 80), 'icon' => mb_substr((string) ($p['icon'] ?? '📍'), 0, 4), 'lat' => round($lat, 6), 'lon' => round($lon, 6),
        'check' => ($p['check'] ?? '') === 'self' ? 'self' : ''];
      $pv = (array) ($p['pub'] ?? []); $lv = in_array($pv['level'] ?? '', ['state', 'county'], true) ? $pv['level'] : 'hidden';
      $pins[count($pins) - 1]['pub'] = $lv === 'hidden' ? ['level' => 'hidden'] : ['level' => $lv, 'name' => mb_substr(trim((string) ($pv['name'] ?? 'Server')), 0, 60) ?: 'Server', 'label' => mb_substr((string) ($pv['label'] ?? ''), 0, 80),
        'lat' => round(max(-90, min(90, (float) ($pv['lat'] ?? 0))), 2), 'lon' => round(max(-180, min(180, (float) ($pv['lon'] ?? 0))), 2)]; }
    jwrite('map-pins', $pins); out(200, ['ok' => true, 'pins' => $pins]);
  }
  case 'dynu.state': {
    require_once __DIR__ . '/dynu-lib.php'; $s = dynu_settings();
    out(200, ['settings' => ['hostnames' => $s['hostnames'], 'every' => $s['every'], 'ipv6' => $s['ipv6'], 'on' => $s['on'], 'hasPassword' => $s['hash'] !== ''],
      'state' => jread('dynu-state', null), 'log' => array_slice(jread('dynu-log', []), 0, 40), 'worker' => jread('tasks-beat', null), 'task' => (jread('tasks', [])['dynu'] ?? null), 'now' => time(), 'own6' => own_ipv6()]);
  }
  case 'dynu.save': {
    require_once __DIR__ . '/dynu-lib.php'; $s = dynu_settings();
    $hosts = array_values(array_unique(array_filter(array_map(fn ($h) => strtolower(trim((string) $h, " .\t")), (array) ($j['hostnames'] ?? [])), fn ($h) => (bool) preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/', $h))));
    $s['hostnames'] = array_slice($hosts, 0, 50); $s['every'] = max(120, min(86400, (int) ($j['every'] ?? 300))); $s['ipv6'] = !empty($j['ipv6']); $s['on'] = !empty($j['on']);
    if (isset($j['hash']) && $j['hash'] !== '') { if (!preg_match('/^[a-f0-9]{64}$/', (string) $j['hash'])) out(400, ['error' => 'The password’s SHA-256 is not right.']); $s['hash'] = (string) $j['hash']; }
    if (!empty($j['forget'])) $s['hash'] = '';
    jwrite('dynu', $s); pc_log('dynu-log', ['settings' => 'changed by ' . ($who['name'] ?? '?'), 'hosts' => $s['hostnames'], 'ok' => true]);
    out(200, ['ok' => true]);
  }
  case 'dynu.check': { require_once __DIR__ . '/dynu-lib.php'; @set_time_limit(90); out(200, dynu_task(!empty($j['force']))); }
  case 'weather.state': { require_once __DIR__ . '/../tasks/weather.php'; out(200, ['settings' => weather_settings(), 'state' => jread('weather-state', null), 'task' => (jread('tasks', [])['weather'] ?? null), 'now' => time()]); }
  case 'weather.save': { require_once __DIR__ . '/../tasks/weather.php'; $s = weather_settings(); $pl = [];
    foreach (array_slice((array) ($j['places'] ?? []), 0, 12) as $p) { $lat = (float) ($p['lat'] ?? 0); $lon = (float) ($p['lon'] ?? 0); $nm = mb_substr(trim((string) ($p['name'] ?? '')), 0, 80); if ($nm === '' || abs($lat) > 90 || abs($lon) > 180) continue;
      $id = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($nm)), '-') ?: 'place'; $b = $id; for ($n = 2; in_array($id, array_column($pl, 'id'), true); $n++) $id = "$b-$n";
      $pl[] = ['id' => $id, 'name' => $nm, 'lat' => round($lat, 4), 'lon' => round($lon, 4)]; }
    if ($pl) $s['places'] = $pl; $f = (array) ($j['flags'] ?? []);
    $s['flags'] = ['rain' => max(10, min(100, (int) ($f['rain'] ?? 50))), 'snow' => max(0.1, min(48, (float) ($f['snow'] ?? 1))), 'heat' => (int) ($f['heat'] ?? 95), 'cold' => (int) ($f['cold'] ?? 10), 'freeze' => !empty($f['freeze']), 'gust' => max(10, min(150, (int) ($f['gust'] ?? 40)))];
    $s['every'] = max(3600, min(86400, (int) ($j['every'] ?? 10800))); jwrite('weather', $s); out(200, ['ok' => true]); }
  case 'weather.refresh': { require_once __DIR__ . '/../tasks/weather.php'; @set_time_limit(300); out(200, weather_task(isset($j['place']) ? (string) $j['place'] : null)); }
  case 'domains.list': { require_once __DIR__ . '/../tasks/domains.php'; out(200, ['list' => domains_settings()['list']]); }
  case 'domains.state': { require_once __DIR__ . '/../tasks/domains.php'; $s = domains_settings();
    out(200, ['settings' => $s, 'state' => jread('domains-state', null), 'log' => array_slice(jread('domains-log', []), 0, 80), 'task' => (jread('tasks', [])['domains'] ?? null), 'worker' => jread('tasks-beat', null), 'now' => time()]); }
  case 'domains.save': { require_once __DIR__ . '/../tasks/domains.php'; $s = domains_settings();
    $list = array_values(array_unique(array_filter(array_map(fn ($h) => strtolower(trim((string) $h, " .	")), (array) ($j['list'] ?? [])), fn ($h) => (bool) preg_match('/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/', $h))));
    sort($list); $s['list'] = array_slice($list, 0, 300); $s['every'] = max(3600, min(604800, (int) ($j['every'] ?? 86400)));
    jwrite('domains', $s); pc_log('domains-log', ['settings' => 'list changed by ' . ($who['name'] ?? '?') . ' (' . count($s['list']) . ' domains)'], 500); out(200, ['ok' => true]); }
  case 'domains.refresh': { require_once __DIR__ . '/../tasks/domains.php'; @set_time_limit(900); ignore_user_abort(true);
    if (!empty($j['domain'])) { $d = strtolower((string) $j['domain']); $st = jread('domains-state', ['at' => 0, 'own6' => own_ipv6(), 'domains' => []]); $r = domain_pull($d, own_ipv6(), dynu_settings()['hostnames']);
      $st['domains'] = array_values(array_filter($st['domains'], fn ($x) => $x['domain'] !== $d)); $st['domains'][] = $r; usort($st['domains'], fn ($x, $y) => strcmp($x['domain'], $y['domain'])); jwrite('domains-state', $st); out(200, ['ok' => true, 'domain' => $r]); }
    out(200, domains_task()); }
  // 📡 Network scan: the home network's devices (private: only here, never in a public file)
  case 'scan.state': { require_once __DIR__ . '/../tasks/scan.php'; $s = scan_settings(); $w = jread('status', [])['devices'] ?? [];
    $dev = jread('devices', ['at' => 0, 'devices' => []]); foreach ($dev['devices'] as $ip => &$d) { $d['key'] = $ip; $x = $w[$ip] ?? null; $d['status'] = $x ? ['ok' => $x['ok'], 'state' => $x['state'] ?? ($x['ok'] ? 'up' : 'down'), 'behind' => $x['behind'] ?? null, 'up24' => $x['up24'] ?? null, 'up7' => $x['up7'] ?? null, 'up30' => $x['up30'] ?? null, 'changed' => $x['changed'] ?? null, 'recent' => substr((string) ($x['recent'] ?? ''), -120),
      'mon' => array_map(fn ($r) => ['ok' => !empty($r['ok']), 'said' => (string) ($r['said'] ?? ''), 'at' => (int) ($r['at'] ?? 0)], (array) ($x['mon'] ?? [])),
      'lat' => array_values(array_slice((array) ($x['lat'] ?? []), -120))] : null; } unset($d);
    // 🔎 who it is, from Proxmox / mDNS / NetBIOS / DHCP / its web pages / UPnP / SNMP (tasks/ident.php)
    require_once __DIR__ . '/../tasks/ident.php'; $idAll = jread('ident', []); $idDh = jread('ident-dhcp', []);
    foreach ($dev['devices'] as $ip => &$d) { $i = ident_for($d, $idAll, $idDh); if ($i) $d['ident'] = $i; } unset($d);
    $inv = jread('inventory', []); if ($inv) { foreach ($dev['devices'] as $ip => &$d) { foreach ([(string) ($d['key'] ?? $ip), (string) ($d['ip'] ?? '')] as $k) if ($k !== '' && isset($inv[$k])) { $x = $inv[$k]; if (isset($x['software']['names'])) unset($x['software']['names']); foreach ($x['systems'] as &$sy) unset($sy['biosSettings']); unset($sy); $d['inventory'] = $x; break; } } unset($d); }
    $IC = jread('inventory-changes', []); if ($IC) { foreach ($dev['devices'] as $ip => &$d) { $l = []; foreach (array_unique([(string) ($d['key'] ?? $ip), (string) ($d['ip'] ?? ''), (string) $ip]) as $k) if ($k !== '' && isset($IC[$k])) $l = array_merge($l, $IC[$k]);
      if ($l) { usort($l, fn ($a, $b) => $b['at'] <=> $a['at']); $d['invChanges'] = array_slice($l, 0, 12); } } unset($d); }
    $kf = jread('device-facts', []); if ($kf) { foreach ($dev['devices'] as $ip => &$d) { $k = (string) ($d['key'] ?? $ip); if (isset($kf[$k])) $d['facts'] = $kf[$k]; elseif (isset($kf[(string) ($d['ip'] ?? '')])) $d['facts'] = $kf[(string) $d['ip']]; } unset($d); }
    // what the devices say about themselves (UPnP, SNMP: tasks/netinfo.php), by address
    $ni = jread('netinfo', ['devices' => []])['devices'] ?? [];
    foreach ($dev['devices'] as $ip => &$d) { $x = $ni[(string) ($d['ip'] ?? $ip)] ?? null; if (!$x) continue;
      if (!empty($x['upnp'])) $d['upnp'] = $x['upnp'];
      if (!empty($x['snmp']['sys'])) $d['snmp'] = ['sys' => $x['snmp']['sys'], 'ifs' => $x['snmp']['ifs'] ?? [], 'at' => $x['snmp']['at'] ?? 0, 'v' => $x['snmp']['v'] ?? 1] + (!empty($x['snmp']['qnap']) ? ['qnap' => $x['snmp']['qnap']] : []);
      if (!empty($x['snmp']['equip'])) { $e = $x['snmp']['equip']; if (isset($e['host']['software']['names'])) unset($e['host']['software']['names']); $d['snmp']['equip'] = $e; }   // (the software names: device.software)
      if (!empty($x['igd'])) $d['igd'] = $x['igd']; if (!empty($x['tested'])) $d['tested'] = $x['tested']; } unset($d);
    // its numbers now (ping, loss, temperatures, volume free, traffic…: the same as the value monitors and the history read)
    require_once __DIR__ . '/../tasks/status.php';
    foreach ($dev['devices'] as $ip => &$d) { $m = status_metrics($w[$ip] ?? null, $ni[(string) ($d['ip'] ?? $ip)] ?? []); if ($m) $d['metrics'] = $m; } unset($d);
    if ($share) out(200, ['settings' => ['on' => false], 'own' => [], 'devices' => $dev, 'state' => null, 'link' => true]);   // (a report link: the devices only)
    out(200, ['settings' => $s, 'own' => scan_own_ranges(), 'own6' => scan_own6(), 'pinger6' => (int) @filemtime(pc_data() . '/scan-ping6/.beat'), 'state' => jread('scan-state', null), 'devices' => $dev, 'task' => (jread('tasks', [])['scan'] ?? null), 'worker' => jread('tasks-beat', null),
      'pinger' => (int) @filemtime(pc_data() . '/scan-ping/.beat'), 'oui' => jread('oui-state', null), 'now' => time()]); }
  case 'scan.save': { require_once __DIR__ . '/../tasks/scan.php'; $s = jread('scan', []);
    $ranges = array_values(array_filter(array_map('trim', (array) ($j['ranges'] ?? [])))); $why = null; if ($ranges && !scan_expand($ranges, $why)) out(400, ['error' => $why]);
    $ports = array_values(array_unique(array_filter(array_map('intval', (array) ($j['ports'] ?? [])), fn ($p) => $p > 0 && $p < 65536))); if (count($ports) > 16) out(400, ['error' => '16 ports at most.']);
    $s['ranges'] = array_slice($ranges, 0, 16); $s['ports'] = $ports ?: [22, 80, 443, 445, 3389, 8080]; $s['every'] = max(3600, min(604800, (int) ($j['every'] ?? 21600))); $s['on'] = !empty($j['on']);
    jwrite('scan', $s); out(200, ['ok' => true]); }
  case 'scan.start': { require_once __DIR__ . '/../tasks/scan.php'; $s = scan_settings(); $ranges = array_values(array_filter(array_map('trim', (array) ($j['ranges'] ?? [])))) ?: $s['ranges']; $why = null;
    $ports = array_values(array_unique(array_filter(array_map('intval', (array) ($j['ports'] ?? [])), fn ($p) => $p > 0 && $p < 65536))); if (count($ports) > 32) out(400, ['error' => '32 ports at most.']);
    if (!scan_start($ranges, $who['name'] ?? '?', $why, $ports)) out(400, ['error' => $why]); out(200, ['ok' => true]); }
  case 'scan.stop': { $st = jread('scan-state', []); if (($st['job']['state'] ?? '') === 'run') { $st['job']['state'] = 'stopped'; $st['job']['ended'] = time(); jwrite('scan-state', $st); } out(200, ['ok' => true]); }
  // the alert log of the watched devices: every change of state, newest first (tasks/status.php writes it)
  // (with what devices sent by themselves: SNMP traps, data/traps.json, written by daemon/traps.php)
  case 'status.events': { $log = array_merge((array) jread('status-events', []), (array) jread('traps', [])); usort($log, fn ($a, $b) => ($a['at'] ?? 0) <=> ($b['at'] ?? 0));
    $n = max(1, min(500, (int) ($j['last'] ?? 100))); out(200, ['events' => array_reverse(array_slice($log, -$n)), 'now' => time()]); }
  // 🔔 alert actions: one webhook for every change of state (the address is never sent back whole: it can hold a key)
  // 🛠 maintenance windows (blackout periods): planned times when devices may go away, quietly
  case 'maint.get': { require_once __DIR__ . '/maint-lib.php'; $now = time(); $ws = maint_windows();
    out(200, ['windows' => array_map(fn ($w) => $w + ['openUntil' => maint_open($w, $now)], $ws), 'now' => $now, 'active' => maint_now($now)]); }
  case 'maint.save': {   // { windows: [...] } (the whole list)
    $ws = []; foreach (array_slice((array) ($j['windows'] ?? []), 0, 100) as $w) { if (!is_array($w)) continue; $wh = (array) ($w['when'] ?? []);
      $type = ($wh['type'] ?? '') === 'weekly' ? 'weekly' : 'once';
      $when = $type === 'once' ? ['type' => 'once', 'from' => (int) ($wh['from'] ?? 0), 'to' => (int) ($wh['to'] ?? 0)]
        : ['type' => 'weekly', 'days' => array_values(array_unique(array_filter(array_map('intval', (array) ($wh['days'] ?? [])), fn ($d) => $d >= 0 && $d <= 6))),
          'start' => preg_match('/^\d\d?:\d\d$/', (string) ($wh['start'] ?? '')) ? (string) $wh['start'] : '02:00', 'end' => preg_match('/^\d\d?:\d\d$/', (string) ($wh['end'] ?? '')) ? (string) $wh['end'] : '04:00',
          'tz' => in_array((string) ($wh['tz'] ?? ''), DateTimeZone::listIdentifiers(), true) ? (string) $wh['tz'] : 'UTC'];
      if ($type === 'once' && $when['to'] <= $when['from']) out(400, ['error' => 'A window has to end after it starts: ' . ($w['name'] ?? '')]);
      $ws[] = ['id' => preg_replace('/[^a-z0-9]/', '', (string) ($w['id'] ?? '')) ?: bin2hex(random_bytes(5)), 'name' => mb_substr(trim((string) ($w['name'] ?? '')) ?: 'Maintenance', 0, 80),
        'on' => !empty($w['on']), 'all' => !empty($w['all']), 'behind' => !empty($w['behind']), 'keys' => array_values(array_slice(array_map('strval', (array) ($w['keys'] ?? [])), 0, 2000)),
        'when' => $when, 'note' => mb_substr((string) ($w['note'] ?? ''), 0, 500)]; }
    jwrite('maint', ['windows' => $ws]); out(200, ['ok' => true, 'n' => count($ws)]); }
  // 🔔 the Alert Center: open problems (acknowledge), the alert actions (webhooks, emails; at once or later; repeat), the mails handed to EmailCraft
  // (a webhook address is never sent back whole: it can hold a key; only its host)
  case 'alerts.center': { require_once __DIR__ . '/alerts-lib.php'; $all = jread('alerts-settings', []); $S = jread('alert-state', ['open' => []]); $now = time();
    $seen = (int) ($S['seenUntil'] ?? 0); $errs = array_values(array_filter(array_merge((array) jread('status-events', []), (array) jread('traps', [])),
      fn ($e) => in_array($e['to'] ?? '', ['trap-error', 'log-error', 'shared'], true) && (int) ($e['at'] ?? 0) > max($seen, $now - 86400)));
    $ml = jread('alert-mail-log', []);
    out(200, ['now' => $now, 'kinds' => ALERT_KINDS,
      'actions' => array_map(fn ($a) => array_diff_key($a, ['url' => 1]) + ['host' => !empty($a['url']) ? (string) parse_url((string) $a['url'], PHP_URL_HOST) : '', 'last' => $all['lastBy'][$a['id'] ?? ''] ?? null], alerts_actions()),
      'problems' => array_map(fn ($k, $p) => ['key' => (string) $k] + $p, array_keys((array) $S['open']), array_values((array) $S['open'])),
      'errors' => array_slice(array_reverse($errs), 0, 50), 'seenUntil' => $seen, 'mails' => array_slice(array_reverse(is_array($ml) ? $ml : []), 0, 10),
      'mailer' => ['waiting' => count(glob(pc_data() . '/alert-mail/*.json') ?: []), 'beat' => (int) (jread('tasks-beat', [])['beat'] ?? 0)]]); }
  case 'alerts.save': {   // { actions: [...] } (the whole list). A webhook left empty keeps the address it had; clearUrl takes it away.
    require_once __DIR__ . '/alerts-lib.php'; $old = []; foreach (alerts_actions() as $a) $old[$a['id'] ?? ''] = $a; $acts = [];
    foreach (array_slice((array) ($j['actions'] ?? []), 0, 30) as $a) { if (!is_array($a)) continue;
      $id = preg_replace('/[^a-z0-9]/', '', (string) ($a['id'] ?? '')) ?: bin2hex(random_bytes(4)); $was = $old[$id] ?? [];
      $type = ($a['type'] ?? '') === 'email' ? 'email' : 'webhook';
      $x = ['id' => $id, 'name' => mb_substr(trim((string) ($a['name'] ?? '')) ?: ($type === 'email' ? 'Email' : 'Webhook'), 0, 60), 'on' => !empty($a['on']), 'type' => $type,
        'kinds' => array_values(array_intersect(array_map('strval', (array) ($a['kinds'] ?? [])), ALERT_KINDS)),
        'keys' => array_values(array_slice(array_map('strval', (array) ($a['keys'] ?? [])), 0, 2000)),
        'delay' => max(0, min(1440, (int) ($a['delay'] ?? 0))), 'repeat' => max(0, min(1440, (int) ($a['repeat'] ?? 0))), 'times' => max(1, min(100, (int) ($a['times'] ?? 10)))];
      if ($type === 'webhook') { $u = trim((string) ($a['url'] ?? ''));
        if ($u !== '' && !preg_match('~^https?://[^\s]+$~i', $u)) out(400, ['error' => 'A webhook address starts with https:// (or http://): ' . $x['name']]);
        $x['url'] = !empty($a['clearUrl']) ? '' : mb_substr($u !== '' ? $u : (string) ($was['url'] ?? ''), 0, 500); }
      else { $m = (array) ($a['email'] ?? []); $to = array_values(array_filter(array_map('trim', preg_split('/[,;\s]+/', is_array($m['to'] ?? null) ? implode(',', $m['to']) : (string) ($m['to'] ?? ''))), fn ($t) => filter_var($t, FILTER_VALIDATE_EMAIL)));
        if (count($to) > 20) out(400, ['error' => '20 addresses at most: ' . $x['name']]);
        $acct = preg_replace('/[^\w-]/', '', (string) ($m['acct'] ?? ''));
        // (the mail goes from the EmailCraft account of whoever chose it: kept as its owner, so a later save by someone else keeps it theirs)
        $own = ($was['email']['acct'] ?? '') === $acct && !empty($was['email']['owner']) ? (string) $was['email']['owner'] : (string) ($who['id'] ?? '');
        $x['email'] = ['acct' => $acct, 'from' => mb_substr((string) ($m['from'] ?? ''), 0, 200), 'to' => $to, 'owner' => $own]; }
      $acts[] = $x; }
    $all = jread('alerts-settings', []); unset($all['url'], $all['kinds']); $all['actions'] = $acts; jwrite('alerts-settings', $all); out(200, ['ok' => true, 'n' => count($acts)]); }
  case 'alerts.test': { require_once __DIR__ . '/alerts-lib.php';   // { id }: one action, one test message
    [$c, $said] = alerts_send([['at' => time(), 'key' => 'test', 'name' => 'NetCraft test', 'from' => 'down', 'to' => 'up', 'why' => 'a test from NetCraft: this alert action reaches you']], true, (string) ($j['id'] ?? ''));
    out(200, ['ok' => $c >= 200 && $c < 300, 'code' => $c, 'said' => $said]); }
  // ✉✓ the mail chain test (server/mailtest-lib.php): the key never comes back, only "set" or "missing"
  case 'visits.stats': { require_once __DIR__ . '/visits-lib.php'; out(200, vis_public((int) ($j['days'] ?? 30))); }   // 👣 visitors + knocks, the last N days
  case 'mailtest.state': { require_once __DIR__ . '/mailtest-lib.php'; out(200, mt_public()); }
  case 'mailtest.start': { require_once __DIR__ . '/mailtest-lib.php';   // { via: trap | alert | inbound, action, to }
    $t = mt_start((string) ($j['via'] ?? ''), (string) ($j['action'] ?? ''), (string) ($j['to'] ?? ''));
    if (isset($t['error'])) out(400, ['error' => $t['error']]); out(200, ['ok' => true, 'test' => $t]); }
  case 'mailtest.check': { require_once __DIR__ . '/mailtest-lib.php'; $n = mt_check(); out(200, ['ok' => true, 'changed' => $n] + mt_public()); }
  case 'alerts.ack': {   // { key, note, undo }: acknowledge an open problem (no more reminders or escalations for it until it is over)
    $S = jread('alert-state', ['open' => []]); $k = (string) ($j['key'] ?? ''); if (!isset($S['open'][$k])) out(404, ['error' => 'That problem is over already.']);
    $S['open'][$k]['ack'] = !empty($j['undo']) ? null : ['by' => (string) ($who['name'] ?? '?'), 'at' => time(), 'note' => mb_substr(trim((string) ($j['note'] ?? '')), 0, 300)];
    jwrite('alert-state', $S); out(200, ['ok' => true]); }
  case 'alerts.seen': { $S = jread('alert-state', ['open' => []]); $S['seenUntil'] = time(); jwrite('alert-state', $S); out(200, ['ok' => true]); }   // the error messages so far: seen
  // 🛰 network info settings: communities to try for SNMP (never sent back, only how many), UPnP and SNMP on or off; "now" runs it at once
  case 'netinfo.get': { require_once __DIR__ . '/../tasks/netinfo.php'; $s = ni_settings(); $ni = jread('netinfo', []);
    out(200, ['snmp' => $s['snmp'], 'ssdp' => $s['ssdp'], 'communities' => count($s['communities']), 'defaultOnly' => $s['communities'] === ['public'],
      'at' => $ni['at'] ?? 0, 'sweepAt' => $ni['sweepAt'] ?? 0, 'ssdpAt' => $ni['ssdpAt'] ?? 0, 'upnp' => count(array_filter((array) ($ni['devices'] ?? []), fn ($x) => !empty($x['upnp']))),
      'snmpDevices' => count(array_filter((array) ($ni['devices'] ?? []), fn ($x) => !empty($x['snmp']['sys'])))]); }
  // 🤖 the whole network in one compact answer, for an AI agent or Home Assistant: counts, then one flat object per device
  // (only the fields that have something; states: up, down, unreachable, failing; watched devices carry uptime, ping and monitors)
  case 'network.summary': { require_once __DIR__ . '/../tasks/status.php';
    $dev = jread('devices', ['at' => 0, 'devices' => []]); $w = jread('status', [])['devices'] ?? []; $ni = jread('netinfo', ['devices' => []])['devices'] ?? [];
    $list = []; $count = ['devices' => 0, 'up' => 0, 'down' => 0, 'unreachable' => 0, 'failing' => 0, 'watched' => 0, 'shared' => 0];
    foreach ($dev['devices'] as $key => $d) { $x = $w[$key] ?? null; $n = $ni[(string) ($d['ip'] ?? $key)] ?? [];
      $state = $x['state'] ?? (!empty($d['alive']) ? 'up' : 'down'); $count['devices']++; $count[$state] = ($count[$state] ?? 0) + 1; if (!empty($d['watch'])) $count['watched']++;
      $lat = array_values(array_filter((array) ($x['lat'] ?? []), fn ($v) => is_numeric($v) && $v >= 0));
      $q = $n['snmp']['qnap'] ?? null; $shared = count((array) ($d['shared'] ?? [])) > 1 && empty($d['sharedOk']); if ($shared) $count['shared']++;
      $list[] = array_filter([
        'key' => (string) $key, 'name' => ($d['name'] ?? '') ?: (($d['ptr'] ?? '') ?: (($n['upnp']['name'] ?? '') ?: ($n['snmp']['sys']['name'] ?? ''))), 'ip' => $d['ip'] ?? $key,
        'mac' => $d['mac'] ?? '', 'maker' => $d['vendor'] ?? '', 'state' => $state, 'alive' => !empty($d['alive']), 'lastSeen' => (int) ($d['last'] ?? 0),
        'ports' => array_values((array) ($d['ports'] ?? [])), 'ipv6' => array_values(array_map(fn ($v) => $v['a'], array_filter((array) ($d['v6'] ?? []), 'is_array'))),
        'watched' => !empty($d['watch']), 'dependsOn' => $d['parent'] ?? '', 'behind' => $x['behind'] ?? null, 'sharedIp' => $shared ? array_values($d['shared']) : null,
        'uptime24h' => $x['up24'] ?? null, 'uptime30d' => $x['up30'] ?? null, 'pingMs' => $lat ? end($lat) : (is_numeric($d['ms'] ?? null) ? $d['ms'] : null),
        'pingAvgMs' => $lat ? round(array_sum($lat) / count($lat), 1) : null, 'os' => $d['os'] ?? '',
        'monitors' => array_values(array_map(fn ($m) => ['kind' => $m['kind'], 'target' => $m['target'], 'ok' => $x['mon'][$m['id']]['ok'] ?? null, 'said' => $x['mon'][$m['id']]['said'] ?? null], (array) ($d['monitors'] ?? []))),
        'model' => $n['upnp']['model'] ?? ($q['model'] ?? ''), 'upnpName' => $n['upnp']['name'] ?? '', 'adminPage' => $n['upnp']['page'] ?? '',
        'snmp' => isset($n['snmp']['sys']) ? array_filter(['name' => $n['snmp']['sys']['name'] ?? '', 'descr' => $n['snmp']['sys']['descr'] ?? '', 'uptimeDays' => isset($n['snmp']['sys']['uptime']) ? round($n['snmp']['sys']['uptime'] / 8640000, 1) : null,
          'location' => $n['snmp']['sys']['location'] ?? '', 'ports' => array_map(fn ($f) => array_filter(['name' => $f['name'], 'up' => $f['up'], 'mbps' => $f['mbps'] ?: null, 'inBps' => $f['inBps'] ?? null, 'outBps' => $f['outBps'] ?? null], fn ($v) => $v !== null), array_slice((array) ($n['snmp']['ifs'] ?? []), 0, 48))], fn ($v) => $v !== '' && $v !== null && $v !== []) : null,
        'nas' => $q ? array_filter(['model' => $q['model'] ?? null, 'firmware' => $q['firmware'] ?? null, 'cpuTempC' => $q['cpuTemp'] ?? null, 'systemTempC' => $q['sysTemp'] ?? null, 'cpu' => $q['cpu'] ?? null,
          'memTotal' => $q['memTotal'] ?? null, 'memFree' => $q['memFree'] ?? null, 'fans' => $q['fans'] ?? null, 'disks' => $q['disks'] ?? null, 'volumes' => array_map(fn ($v) => $v + (isset($v['size']) ? ['sizeGB' => round($v['size'] * 1024 / 1e9), 'freeGB' => round(($v['free'] ?? 0) * 1024 / 1e9)] : []), (array) ($q['vols'] ?? [])) ?: null], fn ($v) => $v !== null && $v !== '' && $v !== []) : null,
        'internet' => $n['igd'] ?? null, 'metrics' => status_metrics($x, $n) ?: null,
      ], fn ($v) => $v !== null && $v !== '' && $v !== [] && $v !== false); }
    out(200, ['at' => time(), 'scanAt' => (int) ($dev['at'] ?? 0), 'count' => $count, 'devices' => $list,
      'alerts' => array_slice(array_reverse((array) jread('status-events', [])), 0, 20), 'traps' => array_slice(array_reverse((array) jread('traps', [])), 0, 20)]); }
  // 🧰 debug bundle: everything the server keeps for NetCraft, so a helper sees what the owner sees. Secrets stay out:
  // SNMP communities and v3 users (only that one is set, and its version), the webhook address (only its host).
  case 'debug.bundle': { require_once __DIR__ . '/../tasks/status.php';
    $ni = jread('netinfo', ['devices' => []]); $nis = jread('netinfo-settings', []);
    foreach (($ni['devices'] ?? []) as &$x) if (isset($x['snmp']['c'])) $x['snmp']['c'] = $x['snmp']['c'] === 'own' ? 'own' : 'set'; unset($x);
    $own = []; foreach ((array) ($nis['own'] ?? []) as $ip => $o) $own[$ip] = ['v' => $o['v'] ?? null, 'user' => !empty($o['u']) ? 'set' : null, 'community' => !empty($o['c']) ? 'set' : null];
    $hist = []; foreach (glob(pc_data() . '/history/*.json') ?: [] as $f) { $h = json_decode((string) file_get_contents($f), true) ?: [];
      $hist[basename($f, '.json')] = ['points' => count($h['t'] ?? []), 'hours' => count($h['h']['t'] ?? []), 'from' => ($h['t'] ?? [null])[0], 'to' => $h['t'] ? end($h['t']) : null,
        'last' => array_map(fn ($c) => end($c), $h['m'] ?? [])]; }
    $code = []; foreach (array_merge(glob(__DIR__ . '/*.php') ?: [], glob(__DIR__ . '/../tasks/*.php') ?: [], glob(__DIR__ . '/../daemon/*') ?: []) as $f) $code[basename(dirname($f)) . '/' . basename($f)] = substr(md5_file($f), 0, 10) . ' ' . gmdate('Y-m-d H:i', filemtime($f));
    $logf = pc_data() . '/tasks.log'; $log = is_file($logf) ? array_slice(file($logf, FILE_IGNORE_NEW_LINES) ?: [], -300) : [];
    $al = jread('alerts-settings', []);
    out(200, ['at' => time(), 'php' => PHP_VERSION, 'code' => $code, 'status' => jread('status', []), 'netinfo' => $ni,
      'netinfoSettings' => ['ssdp' => $nis['ssdp'] ?? null, 'snmp' => $nis['snmp'] ?? null, 'communities' => count((array) ($nis['communities'] ?? [])), 'own' => $own,
        'sweepAt' => $nis['sweepAt'] ?? null, 'ssdpAt' => $nis['ssdpAt'] ?? null],
      'alerts' => ['actions' => array_map(fn ($a) => array_diff_key((array) $a, ['url' => 1, 'email' => 1]) + ['host' => !empty($a['url']) ? (string) parse_url((string) $a['url'], PHP_URL_HOST) : null], (array) ($al['actions'] ?? [])),
        'legacyWebhook' => !empty($al['url']) ? (string) parse_url((string) $al['url'], PHP_URL_HOST) : null, 'lastBy' => $al['lastBy'] ?? null, 'state' => jread('alert-state', null)],
      'events' => jread('status-events', []), 'traps' => jread('traps', []), 'scanSettings' => jread('scan', []), 'scanState' => jread('scan-state', null),
      'tasks' => jread('tasks', []), 'beat' => jread('tasks-beat', null), 'history' => $hist, 'log' => $log]); }
  // 📈 one device's history: range 1d / 7d (5-minute points) or 30d / 90d (hourly averages). {t: [unix…], m: {metric: [...]}, units}
  case 'device.history': { require_once __DIR__ . '/../tasks/status.php'; $f = status_hist_file((string) ($j['ip'] ?? ''));
    $h = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : []; $r = (string) ($j['range'] ?? '1d'); $days = ['1d' => 1, '7d' => 7, '30d' => 30, '90d' => 90][$r] ?? 1;
    $a = $days > 7 ? ($h['h'] ?? ['t' => [], 'm' => []]) : ['t' => $h['t'] ?? [], 'm' => $h['m'] ?? []]; $from = time() - $days * 86400;
    $i0 = 0; foreach ($a['t'] as $i => $t) if ($t < $from) $i0 = $i + 1;
    out(200, ['range' => $r, 'step' => $days > 7 ? 3600 : 300, 't' => array_slice($a['t'], $i0), 'm' => array_map(fn ($c) => array_slice($c, $i0), $a['m']),
      'units' => array_map(fn ($x) => ['name' => $x[0], 'unit' => $x[1]], STATUS_METRICS) + ['up' => ['name' => 'Up', 'unit' => '%']]]); }
  // 🔌 bandwidth (WhatsUp's interface utilization): every port of every device read over SNMP, now: speed, in, out, use %
  case 'ports.list': { require_once __DIR__ . '/../tasks/status.php'; $dev = jread('devices', ['devices' => []])['devices'] ?? []; $ni = jread('netinfo', ['devices' => []])['devices'] ?? []; $rows = [];
    $keyOf = []; foreach ($dev as $k => $d) $keyOf[(string) ($d['ip'] ?? $k)] = (string) $k;
    foreach ($ni as $ip => $x) { $ifs = (array) ($x['snmp']['ifs'] ?? []); if (!$ifs) continue; $k = $keyOf[(string) $ip] ?? (string) $ip; $d = $dev[$k] ?? [];
      foreach ($ifs as $f) { if (preg_match('/^(lo|docker|veth|br-|virbr)/', (string) ($f['name'] ?? '')) && empty($j['all'])) continue;
        $rows[] = ['key' => $k, 'ip' => (string) $ip, 'dev' => (string) (($d['name'] ?? '') ?: ($x['snmp']['sys']['name'] ?? '') ?: ($d['ptr'] ?? '') ?: $ip), 'i' => (int) ($f['i'] ?? 0),
          'name' => (string) ($f['name'] ?? ''), 'descr' => (string) ($f['descr'] ?? ''), 'alias' => (string) ($f['alias'] ?? ''), 'up' => !empty($f['up']), 'mbps' => (int) ($f['mbps'] ?? 0),
          'in' => isset($f['inBps']) ? round($f['inBps'] / 1e6, 3) : null, 'out' => isset($f['outBps']) ? round($f['outBps'] / 1e6, 3) : null, 'util' => status_port_util($f),
          'inTotal' => $f['inTotal'] ?? null, 'outTotal' => $f['outTotal'] ?? null, 'at' => (int) ($x['snmp']['at'] ?? 0)]; } }
    out(200, ['now' => time(), 'rows' => $rows]); }
  // 🧭 Services: everything you open, with homes for Dashy's and Nginx Proxy Manager's fields (server/services-lib.php)
  case 'services.list': { require_once __DIR__ . '/services-lib.php'; $S = svc_store(); $c = svc_settings();
    out(200, ['now' => time(), 'services' => array_values($S['services']), 'dashy' => $S['dashy'], 'npm' => $S['npm'],
      'settings' => ['dashyUrl' => $c['dashyUrl'], 'npmUrl' => $c['npmUrl'], 'npmUser' => $c['npmUser'], 'npmPassSet' => $c['npmPass'] !== '']]); }
  case 'services.save': { require_once __DIR__ . '/services-lib.php'; $S = svc_store(); $in = (array) ($j['service'] ?? []); $id = (string) ($in['id'] ?? '');
    if ($id !== '' && !isset($S['services'][$id])) out(404, ['error' => 'No such service: ' . $id]);
    if (count($S['services']) >= 2000 && $id === '') out(400, ['error' => 'Two thousand services are kept at most.']);
    $sv = svc_clean($in, $id !== '' ? $S['services'][$id] : null); $S['services'][$sv['id']] = $sv; svc_put($S); out(200, ['service' => $sv]); }
  case 'services.delete': { require_once __DIR__ . '/services-lib.php'; $S = svc_store(); $id = (string) ($j['id'] ?? '');
    if (!isset($S['services'][$id])) out(404, ['error' => 'No such service: ' . $id]); unset($S['services'][$id]); svc_put($S); out(200, ['ok' => true]); }
  case 'services.settings': { require_once __DIR__ . '/services-lib.php'; $c = svc_settings();   // {dashyUrl, npmUrl, npmUser, npmPass (empty = keep), clearNpm}
    foreach (['dashyUrl', 'npmUrl'] as $k) if (isset($j[$k])) { $u = trim((string) $j[$k]); if ($u !== '' && !preg_match('~^https?://[^\s]+$~i', $u)) out(400, ['error' => 'An address that starts with http:// or https://']); $c[$k] = rtrim($u, '/'); }
    if (isset($j['npmUser'])) $c['npmUser'] = mb_substr(trim((string) $j['npmUser']), 0, 200);
    if (isset($j['npmPass']) && (string) $j['npmPass'] !== '') $c['npmPass'] = (string) $j['npmPass'];
    if (!empty($j['clearNpm'])) { $c['npmUser'] = ''; $c['npmPass'] = ''; }
    jwrite('services-settings', $c); @chmod(pc_data() . '/services-settings.json', 0600);
    out(200, ['dashyUrl' => $c['dashyUrl'], 'npmUrl' => $c['npmUrl'], 'npmUser' => $c['npmUser'], 'npmPassSet' => $c['npmPass'] !== '']); }
  // 🔭 nmap runs kept by the probe (data/nmap/<id>.json) and facts kept on a device (data/device-facts.json): private
  case 'nmap.runs': { $out = []; foreach (glob(pc_data() . '/nmap/*.json') ?: [] as $f) { $r = json_decode((string) file_get_contents($f), true); if (!is_array($r)) continue;
      $out[] = ['id' => $r['id'] ?? basename($f, '.json'), 'target' => $r['target'] ?? '', 'profile' => $r['profile'] ?? '', 'label' => $r['label'] ?? '', 'started' => $r['started'] ?? 0, 'took' => $r['took'] ?? 0, 'hosts' => count($r['hosts'] ?? []), 'up' => $r['up'] ?? 0]; }
    usort($out, fn ($x, $y) => $y['started'] <=> $x['started']);
    $t = (string) ($j['target'] ?? ''); if ($t !== '') $out = array_values(array_filter($out, fn ($r) => $r['target'] === $t || str_starts_with($t, explode('/', $r['target'])[0])));
    out(200, ['runs' => array_slice($out, 0, 200)]); }
  case 'nmap.run': { $id = (string) ($j['id'] ?? ''); if (!preg_match('/^[a-z0-9]{6,20}$/', $id) || !is_file($f = pc_data() . "/nmap/$id.json")) out(404, ['error' => 'No such run']);
    out(200, json_decode((string) file_get_contents($f), true) ?: []); }
  case 'nmap.delete': { $id = (string) ($j['id'] ?? ''); if (!preg_match('/^[a-z0-9]{6,20}$/', $id) || !is_file($f = pc_data() . "/nmap/$id.json")) out(404, ['error' => 'No such run']); if (!@unlink($f)) out(500, ['error' => 'The server could not delete it (the probe’s folder)']); out(200, ['ok' => true]); }
  // 🔑 the login vault (server/vault-lib.php): passwords encrypted, never sent back; used by fixed read-only readers
  case 'vault.list': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    out(200, ['kinds' => VAULT_KINDS, 'entries' => array_values(array_map('vault_view', vault_all()))]); }
  case 'vault.save': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $in = (array) ($j['entry'] ?? []); $E = vault_all(); $id = (string) ($in['id'] ?? ''); if ($id !== '' && !isset($E[$id])) out(404, ['error' => 'No such login']);
    $kind = (string) ($in['kind'] ?? ''); if (!isset(VAULT_KINDS[$kind])) out(400, ['error' => 'Which kind of login?']);
    if (strlen((string) ($j['secret'] ?? '')) > 16000) out(400, ['error' => 'That password or key is too long']);
    $addr = trim((string) ($in['address'] ?? '')); if ($addr === '' || !vault_private_host($addr)) out(400, ['error' => 'An address on the home network (a private address) is needed']);
    $old = $id !== '' ? $E[$id] : ['id' => substr(bin2hex(random_bytes(6)), 0, 10), 'secret' => ''];
    $e = ['id' => $old['id'], 'kind' => $kind, 'label' => mb_substr(trim((string) ($in['label'] ?? '')), 0, 80) ?: $addr, 'address' => mb_substr($addr, 0, 200), 'user' => mb_substr(trim((string) ($in['user'] ?? '')), 0, 120),
      'devices' => array_slice(array_values(array_filter(array_map(fn ($x) => mb_substr((string) $x, 0, 80), (array) ($in['devices'] ?? [])))), 0, 20),
      'secret' => (string) ($j['secret'] ?? '') !== '' ? vault_enc((string) $j['secret']) : (string) $old['secret'], 'at' => time(), 'lastRead' => $old['lastRead'] ?? 0, 'lastSaid' => $old['lastSaid'] ?? '',
      'config' => $kind === 'ssh' && in_array((string) ($in['config'] ?? ''), ['linux', 'mikrotik', 'cisco', 'vyos', 'junos', 'fortigate'], true) ? (string) $in['config'] : ''] + array_intersect_key($old, ['configAt' => 1, 'configSaid' => 1, 'configOk' => 1]);
    $E[$e['id']] = $e; vault_put($E); pc_log('vault-log', ['did' => $id === '' ? 'added' : 'changed', 'id' => $e['id'], 'kind' => $kind, 'by' => (string) ($who['name'] ?? '')], 200);
    out(200, ['entry' => vault_view($e)]); }
  case 'vault.forgetkey': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);   // SSH: forget the host key learned on the first read (a replaced machine)
    $E = vault_all(); $e = $E[(string) ($j['id'] ?? '')] ?? null; if (!$e || $e['kind'] !== 'ssh') out(404, ['error' => 'No such SSH login']);
    $a = preg_replace('~^ssh://~i', '', trim((string) $e['address'])); $port = 22; if (preg_match('~^(.+):(\d{1,5})$~', $a, $m)) { $a = $m[1]; $port = (int) $m[2]; } if (str_contains($a, '@')) $a = substr($a, strrpos($a, '@') + 1);
    $ip = filter_var($a, FILTER_VALIDATE_IP) ? $a : gethostbyname($a); $r = probe_post('/sshforget', ['host' => $ip, 'port' => $port], 20);
    pc_log('vault-log', ['did' => 'forgot host key', 'id' => $e['id'], 'by' => (string) ($who['name'] ?? '')], 200); out(!empty($r['ok']) ? 200 : 400, $r); }
  case 'vault.delete': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $E = vault_all(); $id = (string) ($j['id'] ?? ''); if (!isset($E[$id])) out(404, ['error' => 'No such login']); unset($E[$id]); vault_put($E);
    pc_log('vault-log', ['did' => 'deleted', 'id' => $id, 'by' => (string) ($who['name'] ?? '')], 200); out(200, ['ok' => true]); }
  case 'vault.read': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);   // run the reader for one login now
    @set_time_limit(240); $id = (string) ($j['id'] ?? ''); if (!isset(vault_all()[$id])) out(404, ['error' => 'No such login']);
    $r = vault_run($id, (string) ($who['name'] ?? '')); out($r['ok'] ? 200 : 502, $r['ok'] ? ['said' => $r['said'], 'inventory' => $r['inventory']] : ['error' => $r['said']]); }
  // 🗄 config backups (server/config-lib.php): the logins with one, their copies, one copy (secrets masked unless asked), run now
  case 'config.list': { require_once __DIR__ . '/config-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $rows = []; foreach (vault_all() as $id => $e) if (($e['kind'] ?? '') === 'ssh') $rows[] = vault_view($e) + ['copies' => array_map(fn ($x) => array_diff_key($x, ['hash' => 1]), config_index((string) $id))];
    out(200, ['kinds' => CONFIG_KINDS, 'logins' => $rows]); }
  case 'config.get': { require_once __DIR__ . '/config-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $id = preg_replace('/[^a-z0-9]/', '', (string) ($j['id'] ?? '')); $at = (int) ($j['at'] ?? 0); $f = config_dir($id) . "/$at.txt";
    if ($id === '' || !isset(vault_all()[$id]) || !is_file($f)) out(404, ['error' => 'No such copy']);
    $t = (string) file_get_contents($f); $raw = !empty($j['secrets']);
    if ($raw) pc_log('vault-log', ['did' => 'config shown with secrets', 'id' => $id, 'by' => (string) ($who['name'] ?? '')], 200);
    out(200, ['id' => $id, 'at' => $at, 'masked' => !$raw, 'text' => $raw ? $t : config_mask($t)]); }
  case 'config.run': { require_once __DIR__ . '/config-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    @set_time_limit(150); $id = (string) ($j['id'] ?? ''); if (!isset(vault_all()[$id])) out(404, ['error' => 'No such login']);
    $r = config_run($id, (string) ($who['name'] ?? '')); out($r['ok'] ? 200 : 502, $r['ok'] ? $r : ['error' => $r['said']]); }
  // 🧲 Gather everything for one device: every login that belongs to it is read now, and its SNMP equipment is asked for
  // on the next 5-minute pass (the SNMP loop owns netinfo.json). nmap runs from the page through the probe.
  // 📥 the inventory agents that push to craft-net (daemon/agents.mjs): the list, and an optional login they must give
  case 'agents.list': { $S = jread('agents-settings', []); $net = jread('craft-net', []);
    out(200, ['agents' => jread('agents', []), 'port' => (int) ($net['inventoryPort'] ?? 7080), 'login' => !empty($S['user']) && !empty($S['pass']), 'user' => (string) ($S['user'] ?? ''), 'inbox' => count(glob(pc_data() . '/agent-inbox/*.*') ?: [])]); }
  case 'agents.settings': { if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    $S = jread('agents-settings', []); $u = trim((string) ($j['user'] ?? '')); $p = (string) ($j['pass'] ?? '');
    if (!empty($j['clear'])) $S = []; else { if (!preg_match('/^[\w.-]{1,40}$/', $u)) out(400, ['error' => 'A plain user name']); $S['user'] = $u; if ($p !== '') { if (strlen($p) < 8) out(400, ['error' => 'At least 8 characters']); $S['pass'] = $p; } elseif (empty($S['pass'])) out(400, ['error' => 'A password too']); }
    jwrite('agents-settings', $S); @chmod(pc_data() . '/agents-settings.json', 0600); pc_log('vault-log', ['did' => !empty($j['clear']) ? 'agents login off' : 'agents login set', 'by' => (string) ($who['name'] ?? '')], 200);
    out(200, ['login' => !empty($S['user']), 'user' => (string) ($S['user'] ?? '')]); }
  case 'device.gather': { require_once __DIR__ . '/vault-lib.php'; if (($who['role'] ?? '') === 'link') out(403, ['error' => 'Not with a report link']);
    @set_time_limit(600); $key = mb_substr(trim((string) ($j['key'] ?? '')), 0, 80); $ips = array_values(array_filter(array_map('strval', array_slice((array) ($j['ips'] ?? []), 0, 8)), fn ($x) => filter_var($x, FILTER_VALIDATE_IP)));
    if ($key === '' && !$ips) out(400, ['error' => 'Which device?']);
    $logins = []; foreach (vault_for_device($key, $ips) as $id) { $e = vault_all()[$id]; $r = vault_run($id, (string) ($who['name'] ?? '')); $logins[] = ['label' => $e['label'], 'kind' => $e['kind'], 'ok' => $r['ok'], 'said' => $r['said']]; }
    $ni = jread('netinfo', [])['devices'] ?? []; $snmp = '';
    foreach ($ips as $ip) if (!empty($ni[$ip]['snmp'])) { $Q = jread('gather-queue', []); $Q[$ip] = time(); jwrite('gather-queue', $Q); $snmp = $ip; break; }
    pc_log('vault-log', ['did' => 'gather', 'device' => $key, 'logins' => count($logins), 'snmp' => $snmp !== '', 'by' => (string) ($who['name'] ?? '')], 200);
    out(200, ['logins' => $logins, 'snmp' => $snmp !== '' ? 'asked: within 5 minutes' : 'this device does not answer SNMP']); }
  case 'device.software': { $ip = (string) ($j['ip'] ?? ''); $x = jread('netinfo', [])['devices'][$ip] ?? null;   // the installed software a device lists over SNMP (HOST-RESOURCES)
    $names = $x['snmp']['equip']['host']['software']['names'] ?? []; $at = $x['snmp']['equip']['at'] ?? 0; $from = 'snmp';
    if (!$names) { $I = jread('inventory', []); $k = (string) ($j['key'] ?? ''); $w = $I[$k] ?? $I[$ip] ?? null;   // else what Windows (WMI) listed
      if ($w && !empty($w['software']['names'])) { $names = $w['software']['names']; $at = $w['at'] ?? 0; $from = $w['source'] ?? 'wmi'; } }
    out(200, ['ip' => $ip, 'at' => $at, 'from' => $from, 'names' => $names]); }
  case 'device.facts': { $F = jread('device-facts', []); $k = mb_substr(trim((string) ($j['key'] ?? '')), 0, 80);
    if (isset($j['facts'])) { if ($k === '') out(400, ['error' => 'Which device?']); $list = [];
      foreach (array_slice((array) $j['facts'], 0, 200) as $x) { $x = (array) $x; $kk = mb_substr(trim((string) ($x['k'] ?? '')), 0, 60); $v = mb_substr(trim((string) ($x['v'] ?? '')), 0, 500); if ($kk !== '' && $v !== '') $list[] = ['k' => $kk, 'v' => $v, 'from' => mb_substr((string) ($x['from'] ?? ''), 0, 60)]; }
      $F[$k] = ['at' => time(), 'source' => mb_substr((string) ($j['source'] ?? 'nmap'), 0, 60), 'facts' => $list]; jwrite('device-facts', $F); }
    out(200, $k !== '' ? ['key' => $k, 'kept' => $F[$k] ?? null] : ['all' => $F]); }
  case 'services.plan': { require_once __DIR__ . '/services-lib.php';   // {for: dashy | npm}: what a write-back WOULD do; writes nothing anywhere
    $for = (string) ($j['for'] ?? ''); $r = $for === 'npm' ? svc_plan_npm() : ($for === 'dashy' || $for === '' ? svc_plan_dashy() : svc_plan_board($for)); out($r['ok'] ? 200 : 400, $r['ok'] ? $r : ['error' => $r['said']]); }
  case 'services.import': { require_once __DIR__ . '/services-lib.php'; $from = (string) ($j['from'] ?? '');   // {from: dashy | npm}
    if ($from === 'dashy') { $u = svc_settings()['dashyUrl']; if ($u === '') out(400, ['error' => 'Give Dashy’s address first (Services › Settings)']); $r = svc_import_dashy($u); }
    elseif ($from === 'npm') $r = svc_import_npm();
    else out(400, ['error' => 'Import from dashy or npm']);
    pc_log('services-log', ['from' => $from, 'ok' => $r['ok'], 'said' => $r['said'], 'by' => (string) ($who['name'] ?? '')], 100);
    out($r['ok'] ? 200 : 502, $r['ok'] ? $r : ['error' => $r['said']]); }
  // the layer-2 map: who is plugged in where, from each SNMP device's LLDP / CDP neighbours and its bridge (MAC) table
  // → {links: [{a, aPort, b|null, bName, bPort, how, sure}], sources: {key: {name, lldp, cdp, fdb, arp, at}}}
  case 'l2.map': { $dev = jread('devices', ['devices' => []])['devices'] ?? []; $ni = jread('netinfo', ['devices' => []])['devices'] ?? [];
    $keyOf = []; $byMac = []; $byIp = []; $byName = []; $nameOf = [];
    $mac = function ($v) { $h = strtolower(preg_replace('/[^0-9a-f]/i', '', (string) $v)); return strlen($h) === 12 ? implode(':', str_split($h, 2)) : ''; };
    foreach ($dev as $k => $d) { $k = (string) $k; $ip = (string) ($d['ip'] ?? $k); $keyOf[$ip] = $k; $byIp[$ip] = $k; foreach ((array) ($d['also'] ?? []) as $a) $byIp[(string) $a] = $k;
      if ($m = $mac($d['mac'] ?? '')) $byMac[$m] = $k;
      $nm = (string) (($d['name'] ?? '') ?: ($ni[$ip]['snmp']['sys']['name'] ?? '') ?: ($d['ptr'] ?? '') ?: $ip); $nameOf[$k] = $nm;
      foreach ([$d['name'] ?? '', $d['ptr'] ?? '', $ni[$ip]['snmp']['sys']['name'] ?? ''] as $n) if ($n !== '') { $n = strtolower((string) $n); $byName[$n] = $k; $byName[explode('.', $n)[0]] = $k; } }
    foreach ($ni as $ip => $x) foreach ((array) ($x['snmp']['l2']['arp'] ?? []) as $r) { if (isset($byIp[$r['ip']]) && !isset($byMac[$r['mac']])) $byMac[$r['mac']] = $byIp[$r['ip']]; }
    $find = function (string $m, string $ip, string $name) use ($byMac, $byIp, $byName) { if ($m !== '' && isset($byMac[$m])) return $byMac[$m]; if ($ip !== '' && isset($byIp[$ip])) return $byIp[$ip];
      $n = strtolower($name); return $byName[$n] ?? $byName[explode('.', $n)[0]] ?? null; };
    $links = []; $seen = []; $sources = []; $sw = [];
    $add = function (array $l) use (&$links, &$seen) { $id = $l['b'] !== null ? implode('|', [min($l['a'], $l['b']), max($l['a'], $l['b'])]) : $l['a'] . '|' . strtolower($l['bName']) . '|' . $l['aPort'];
      if (isset($seen[$id])) { $o = &$links[$seen[$id]]; if ($l['sure'] && !$o['sure']) { $o = $l; return; }
        if ($o['bPort'] === '' && $l['b'] !== null && $o['a'] === $l['b']) $o['bPort'] = $l['aPort']; return; } $seen[$id] = count($links); $links[] = $l; };
    foreach ($ni as $ip => $x) { $l2 = $x['snmp']['l2'] ?? null; if (!$l2) continue; $a = $keyOf[(string) $ip] ?? (string) $ip;
      $ifn = []; foreach ((array) ($x['snmp']['ifs'] ?? []) as $f) $ifn[(int) $f['i']] = (string) (($f['alias'] ?? '') ?: ($f['name'] ?? ''));
      $sources[$a] = ['name' => $nameOf[$a] ?? (string) $ip, 'lldp' => count($l2['lldp'] ?? []), 'cdp' => count($l2['cdp'] ?? []), 'fdb' => count($l2['fdb'] ?? []), 'arp' => count($l2['arp'] ?? []), 'at' => (int) ($l2['at'] ?? 0)];
      foreach (['lldp' => 'LLDP', 'cdp' => 'CDP'] as $src => $how) foreach ((array) ($l2[$src] ?? []) as $n) { $b = $find((string) ($n['mac'] ?? ''), (string) ($n['ip'] ?? ''), (string) $n['name']); if ($b === $a) continue;
        $add(['a' => $a, 'aPort' => (string) (($n['localName'] ?? '') ?: ($ifn[(int) $n['local']] ?? '') ?: ('port ' . $n['local'])), 'b' => $b, 'bName' => $b !== null ? ($nameOf[$b] ?? $b) : (string) $n['name'], 'bPort' => (string) $n['port'], 'how' => $how, 'sure' => true]); }
      if (!empty($l2['fdb'])) { $ports = []; foreach ($l2['fdb'] as $r) $ports[(int) $r['port']][$r['mac']] = 1; $sw[$a] = ['ports' => $ports, 'ifn' => $ifn]; } }
    // this server's own LLDP daemon (craft-net runs lldpd): data/lldp-self.json, lldpcli's json0 (every value a list of {value})
    $v0 = function ($x) { while (is_array($x) && isset($x[0])) $x = $x[0]; return is_array($x) ? (string) ($x['value'] ?? '') : (string) $x; };
    $self = jread('lldp-self', null); $me = (string) ($_SERVER['SERVER_ADDR'] ?? ''); $a0 = $keyOf[$me] ?? null;
    if (is_array($self)) { $n = 0;
      foreach ((array) ($self['lldp'][0]['interface'] ?? []) as $if) { $ch = $if['chassis'][0] ?? []; $pt = $if['port'][0] ?? []; $n++;
        $cm = ''; foreach ((array) ($ch['id'] ?? []) as $id) if (($id['type'] ?? '') === 'mac') $cm = $mac($id['value'] ?? '');
        $pm = ''; foreach ((array) ($pt['id'] ?? []) as $id) if (($id['type'] ?? '') === 'mac') $pm = $mac($id['value'] ?? '');
        $ip = ''; foreach ((array) ($ch['mgmt-ip'] ?? []) as $m) { $x = (string) ($m['value'] ?? ''); if (filter_var($x, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { $ip = $x; break; } }
        $nm = $v0($ch['name'] ?? ''); $b = $find($cm ?: $pm, $ip, $nm); if ($a0 !== null && $b === $a0) continue;
        $add(['a' => $a0 ?? 'this server', 'aPort' => (string) ($if['name'] ?? ''), 'b' => $b, 'bName' => $b !== null ? ($nameOf[$b] ?? $b) : ($nm ?: ($ip ?: $cm)),
          'bPort' => $v0($pt['descr'] ?? '') ?: $v0($pt['id'] ?? ''), 'how' => strtoupper((string) ($if['via'] ?? 'LLDP')), 'sure' => true]); }
      $sk = $a0 ?? 'this server'; if (isset($sources[$sk])) { $sources[$sk]['lldp'] += $n; $sources[$sk]['own'] = true; } else $sources[$sk] = ['own' => true, 'name' => ($a0 !== null ? ($nameOf[$a0] ?? $me) : 'this server') . ' (its own LLDP)', 'lldp' => $n, 'cdp' => 0, 'fdb' => 0, 'arp' => 0, 'at' => (int) @filemtime(pc_data() . '/lldp-self.json')]; }
    // the bridge tables: a device sits on the port (of any switch) where its MAC is seen with the fewest other MACs;
    // a port that sees another switch's MAC is an uplink (switch to switch), not a device port
    $swMacs = []; foreach (array_keys($sw) as $s) foreach ($byMac as $m => $k) if ($k === $s) $swMacs[$m] = $s;
    foreach ($sw as $s => $info) foreach ($info['ports'] as $p => $ms) foreach ($ms as $m => $_) if (isset($swMacs[$m]) && $swMacs[$m] !== $s) $sw[$s]['up'][$p] = $swMacs[$m];
    foreach ($sw as $s => $info) foreach ((array) ($info['up'] ?? []) as $p => $t) $add(['a' => $s, 'aPort' => (string) (($info['ifn'][$p] ?? '') ?: "port $p"), 'b' => $t, 'bName' => $nameOf[$t] ?? $t, 'bPort' => '', 'how' => 'Bridge table', 'sure' => false]);
    foreach ($byMac as $m => $k) { if (isset($sw[$k])) continue; $best = null;
      foreach ($sw as $s => $info) foreach ($info['ports'] as $p => $ms) { if (!isset($ms[$m]) || isset($info['up'][$p])) continue; if (!$best || count($ms) < $best[2]) $best = [$s, $p, count($ms)]; }
      if ($best) $add(['a' => $best[0], 'aPort' => (string) (($sw[$best[0]]['ifn'][$best[1]] ?? '') ?: "port {$best[1]}"), 'b' => $k, 'bName' => $nameOf[$k] ?? $k, 'bPort' => '', 'how' => 'Bridge table', 'sure' => $best[2] <= 2, 'macs' => $best[2]]); }
    out(200, ['now' => time(), 'links' => $links, 'sources' => $sources]); }
  // one device's ports over time: {ip (its key), i? (one port), range} → {t, ports: {i: {in: [...], out: [...]}}} (Mbps)
  case 'ports.history': { require_once __DIR__ . '/../tasks/status.php'; $f = status_hist_file((string) ($j['ip'] ?? '') . '~ports');
    $h = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : []; $r = (string) ($j['range'] ?? '1d'); $days = ['1d' => 1, '7d' => 7, '30d' => 30, '90d' => 90][$r] ?? 1;
    $a = $days > 7 ? ($h['h'] ?? ['t' => [], 'm' => []]) : ['t' => $h['t'] ?? [], 'm' => $h['m'] ?? []]; $from = time() - $days * 86400;
    $i0 = 0; foreach ($a['t'] as $i => $t) if ($t < $from) $i0 = $i + 1; $one = isset($j['i']) ? (string) (int) $j['i'] : null; $ports = [];
    foreach ((array) $a['m'] as $k => $col) { [$pi, $way] = array_pad(explode(':', (string) $k, 2), 2, ''); if ($one !== null && $pi !== $one) continue; $ports[$pi][$way] = array_slice($col, $i0); }
    out(200, ['range' => $r, 'step' => $days > 7 ? 3600 : 300, 't' => array_slice($a['t'], $i0), 'ports' => $ports]); }
  // 📋 availability report (WhatsUp-style): every watched device, uptime 24 h / 7 d / 30 d, times down in 30 days, the longest outage, average ping
  case 'report.availability': { require_once __DIR__ . '/../tasks/status.php';
    $dev = jread('devices', ['devices' => []])['devices'] ?? []; $w = jread('status', [])['devices'] ?? []; $ev = (array) jread('status-events', []); $from = time() - 30 * 86400; $rows = [];
    foreach ($w as $key => $x) { $d = $dev[$key] ?? []; $downs = 0; $longest = 0; $since = null;
      foreach ($ev as $e) { if (($e['key'] ?? '') !== $key || ($e['at'] ?? 0) < $from) continue;
        if (($e['to'] ?? '') === 'down') { $downs++; $since = $e['at']; } elseif ($since && in_array($e['to'] ?? '', ['up', 'failing'], true)) { $longest = max($longest, $e['at'] - $since); $since = null; } }
      if ($since) $longest = max($longest, time() - $since);
      $f = status_hist_file((string) $key); $h = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
      $p = array_filter(array_slice((array) ($h['m']['ping'] ?? []), -288), fn ($v) => $v !== null);
      $rows[] = ['key' => (string) $key, 'name' => ($d['name'] ?? '') ?: (($d['ptr'] ?? '') ?: ($x['name'] ?? $key)), 'ip' => $d['ip'] ?? $key, 'state' => $x['state'] ?? ($x['ok'] ? 'up' : 'down'),
        'since' => (int) ($x['since'] ?? 0), 'up24' => $x['up24'] ?? null, 'up7' => $x['up7'] ?? null, 'up30' => $x['up30'] ?? null, 'downs30' => $downs, 'longestDown' => $longest,
        'pingAvg24' => $p ? round(array_sum($p) / count($p), 1) : null, 'now' => status_metrics($x, (jread('netinfo', ['devices' => []])['devices'] ?? [])[(string) ($d['ip'] ?? $key)] ?? [])]; }
    usort($rows, fn ($a, $b) => ($a['up30'] ?? 101) <=> ($b['up30'] ?? 101));
    out(200, ['at' => time(), 'rows' => $rows, 'units' => array_map(fn ($x) => ['name' => $x[0], 'unit' => $x[1]], STATUS_METRICS)]); }
  // 🔎 one device by hand: what it speaks (SNMP v1/v2c/v3, UPnP, IGD, web); a community that works is kept for it (never sent back)
  case 'device.speaks': { require_once __DIR__ . '/../tasks/netinfo.php'; $ip = (string) ($j['ip'] ?? '');
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) out(400, ['error' => 'An IPv4 address, please.']);
    $extra = array_values(array_filter(array_map(fn ($x) => mb_substr(trim((string) $x), 0, 64), (array) ($j['communities'] ?? [])), fn ($x) => $x !== ''));
    $users = array_values(array_filter(array_map(fn ($x) => mb_substr(trim((string) $x), 0, 32), (array) ($j['users'] ?? [])), fn ($x) => $x !== '' && strpos($x, '|') === false));
    @set_time_limit(60); out(200, ['ip' => $ip, 'rows' => ni_test($ip, array_slice($extra, 0, 4), array_slice($users, 0, 4))]); }
  // 🔢 read one SNMP value or column now (the SNMP check's Try button): read-only, with the key Network info found; the key itself never comes back
  case 'device.snmpget': { require_once __DIR__ . '/../tasks/netinfo.php'; require_once __DIR__ . '/../tasks/status.php'; $ip = (string) ($j['ip'] ?? ''); $oid = trim((string) ($j['oid'] ?? ''));
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) out(400, ['error' => 'An IPv4 address, please.']);
    if (!preg_match('/^1(\.\d+){3,}(\.\*)?$/', $oid)) out(400, ['error' => 'An OID, please: numbers with dots, or a column ending in .*']);
    $key = status_snmp_key($ip, (jread('netinfo', ['devices' => []])['devices'] ?? [])[$ip] ?? []); if (!$key) out(200, ['ip' => $ip, 'oid' => $oid, 'error' => 'This device does not answer SNMP yet.']);
    $got = status_snmp_read($ip, $key, $oid); if (is_string($got)) out(200, ['ip' => $ip, 'oid' => $oid, 'error' => $got]);
    $rows = []; foreach ($got as $k => $v) $rows[] = ['row' => (string) $k, 'value' => is_string($v) ? mb_substr($v, 0, 120) : $v];
    $chk = isset($j['want']) ? status_snmp_check($got, (string) $j['want'], []) : null;
    out(200, ['ip' => $ip, 'oid' => $oid, 'rows' => $rows] + ($chk ? ['check' => ['ok' => $chk['ok'], 'said' => $chk['said']]] : [])); }
  case 'netinfo.set': { $all = jread('netinfo-settings', []);
    if (isset($j['communities'])) { $c = array_values(array_unique(array_filter(array_map(fn ($x) => mb_substr(trim((string) $x), 0, 64), (array) $j['communities']), fn ($x) => $x !== ''))); $all['communities'] = array_slice($c, 0, 8); }
    foreach (['snmp', 'ssdp'] as $k) if (array_key_exists($k, $j)) $all[$k] = (bool) $j[$k];
    jwrite('netinfo-settings', $all); $ni = jread('netinfo', []); $ni['sweepAt'] = 0; $ni['ssdpAt'] = 0; jwrite('netinfo', $ni);   // (asked again at the next pass)
    out(200, ['ok' => true]); }
  case 'device.keep': case 'device.publish': case 'device.watch': case 'device.name': case 'device.myports': case 'device.parent': case 'device.sharedok': case 'device.monitors': {
    $dev = jread('devices', ['at' => 0, 'devices' => []]); $ip = (string) ($j['ip'] ?? ''); if (!isset($dev['devices'][$ip])) out(404, ['error' => 'No such device: ' . $ip]);
    $k = substr($do, 7); if ($k === 'sharedok') $k = 'sharedOk';   // (a shared address that is meant: no warning)
    if ($k === 'monitors') {   // the checks beyond "does it answer": [{id, kind http|cert|dns, target, want}], 8 at most; any monitor makes it watched
      $ms = []; foreach (array_slice((array) ($j['value'] ?? []), 0, 8) as $m) { if (!is_array($m) || !in_array($m['kind'] ?? '', ['http', 'cert', 'dns', 'port', 'value', 'process', 'json', 'snmp'], true)) continue;
        $t = trim(mb_substr((string) ($m['target'] ?? ''), 0, 300)); if ($t === '') continue;
        if ($m['kind'] === 'http' && !preg_match('~^https?://~i', $t)) out(400, ['error' => 'A web page check needs an address that starts with http:// or https://']);
        if ($m['kind'] === 'snmp' && !preg_match('/^1(\.\d+){3,}(\.\*)?$/', preg_split('/\s+/', $t)[0])) out(400, ['error' => 'An SNMP check needs an OID: numbers with dots, e.g. 1.3.6.1.2.1.33.1.2.4.0, or a column ending in .*']);
        if ($m['kind'] === 'value') { require_once __DIR__ . '/../tasks/status.php'; if (!isset(STATUS_METRICS[$t])) out(400, ['error' => 'Not a measured value: ' . $t . ' (one of ' . implode(', ', array_keys(STATUS_METRICS)) . ')']);
          if (!status_rule((string) ($m['want'] ?? ''))) out(400, ['error' => 'Give the line, e.g. “< 10” or “> 70”']); }
        elseif ($m['kind'] !== 'http' && !preg_match('/^[\w.:\[\]-]+$/u', $t)) out(400, ['error' => 'A name or address only (no spaces or slashes): ' . $t]);
        $ms[] = ['id' => preg_replace('/[^a-z0-9]/', '', (string) ($m['id'] ?? '')) ?: substr(md5($t . count($ms)), 0, 8), 'kind' => $m['kind'], 'target' => $t, 'want' => trim(mb_substr((string) ($m['want'] ?? ''), 0, 120))]; }
      $dev['devices'][$ip]['monitors'] = $ms; if ($ms) { $dev['devices'][$ip]['watch'] = true; $dev['devices'][$ip]['keep'] = true; }
      jwrite('devices', $dev); out(200, ['ok' => true, 'device' => $dev['devices'][$ip]]);
    }
    if ($k === 'parent') {   // what this device depends on (another device's key, or '' for none); no loops
      $p = (string) ($j['value'] ?? ''); if ($p !== '' && !isset($dev['devices'][$p])) out(404, ['error' => 'No such device: ' . $p]);
      for ($x = $p, $n = 0; $x !== '' && $n < 32; $x = (string) ($dev['devices'][$x]['parent'] ?? ''), $n++) if ($x === $ip) out(400, ['error' => 'That would make a loop: it already depends on this device.']);
      $dev['devices'][$ip]['parent'] = $p; jwrite('devices', $dev); out(200, ['ok' => true, 'device' => $dev['devices'][$ip]]);
    }
    $dev['devices'][$ip][$k] = $k === 'name' ? mb_substr(trim((string) ($j['value'] ?? '')), 0, 60)
      : ($k === 'myports' ? array_slice(array_values(array_unique(array_filter(array_map('intval', (array) ($j['value'] ?? [])), fn ($p) => $p > 0 && $p < 65536))), 0, 32) : !empty($j['value']));
    if ($k === 'watch' && !empty($j['value'])) $dev['devices'][$ip]['keep'] = true;   // (watching keeps it)
    jwrite('devices', $dev);
    if ($k === 'keep' || $k === 'watch') { require_once __DIR__ . '/../tasks/scan.php'; scan_targets(); }   // (pinged at once, during a scan too)
    out(200, ['ok' => true, 'device' => $dev['devices'][$ip]]); }
}
out(400, ['error' => 'No such call: ' . $do]);
