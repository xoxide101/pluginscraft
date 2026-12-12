<?php
/* Services: the one place for everything you open on the network (NetCraft's 🧭 Services).
   A service belongs to a device (its server key) and has a home for every field Dashy and Nginx Proxy Manager use:
     { id, device, name, port, proto, inside, outside, notes, at,
       dashy: { section, title, description, icon, url, localUrl, target, statusCheck, statusCheckUrl, pingCheckEnabled,
                provider, tags, order, extra (any other key Dashy has, kept as it was) },
       npm:   { proxyId, domains, scheme, host, port, certificateId, sslForced, http2, hsts, hstsSub, websockets,
                blockExploits, caching, accessListId, locations, advanced, enabled, online, error, modifiedOn } }
   Dashy-wide (page, nav links, theme, sections) and NPM-wide (certificates, access lists, redirections, streams) parts
   have their own homes too. data/services.json now (features first); the database conversion moves it into tables later.
   Secrets: the NPM login stays in data/services-settings.json and is never sent back; certificate keys and access-list
   passwords are never kept. */

// the other dashboards a service can be laid out on (each a home for its own group / title / icon / order / extra keys)
const SVC_BOARDS = ['homepage', 'homer', 'heimdall', 'flame', 'homarr'];
// what a service itself is (so dashboards and tools are records too): moving between dashboards = another layout of the same records
const SVC_KINDS = ['', 'app', 'dashy', 'homepage', 'homer', 'heimdall', 'flame', 'homarr', 'glances', 'beszel', 'npm', 'other'];
const SVC_DASHY_ITEM = ['title', 'description', 'icon', 'url', 'localUrl', 'target', 'statusCheck', 'statusCheckUrl', 'pingCheckEnabled', 'provider', 'tags'];

function svc_store(): array {
  $s = jread('services', []);
  return ['services' => (array) ($s['services'] ?? []), 'dashy' => (array) ($s['dashy'] ?? []), 'npm' => (array) ($s['npm'] ?? []), 'at' => (int) ($s['at'] ?? 0)];
}
function svc_put(array $s): void { $s['at'] = time(); jwrite('services', $s); }
function svc_settings(): array { $s = jread('services-settings', []); return ['dashyUrl' => (string) ($s['dashyUrl'] ?? ''), 'npmUrl' => (string) ($s['npmUrl'] ?? ''), 'npmUser' => (string) ($s['npmUser'] ?? ''), 'npmPass' => (string) ($s['npmPass'] ?? '')]; }
function svc_id(): string { return substr(bin2hex(random_bytes(6)), 0, 10); }

// ---- a small YAML reader and writer: block maps, block lists, plain / quoted values, [] and {} (what Dashy's conf.yml uses)
function svc_yaml_scalar(string $v) {
  $v = trim($v);
  if ($v === '' || $v === '~' || $v === 'null') return null;
  if ($v === '[]') return []; if ($v === '{}') return new stdClass();
  if ($v[0] === '"' && substr($v, -1) === '"') return stripcslashes(substr($v, 1, -1));
  if ($v[0] === "'" && substr($v, -1) === "'") return str_replace("''", "'", substr($v, 1, -1));
  if ($v[0] === '[' && substr($v, -1) === ']') { $in = trim(substr($v, 1, -1)); return $in === '' ? [] : array_map('svc_yaml_scalar', str_getcsv($in)); }
  if (preg_match('/^(true|false)$/i', $v)) return strtolower($v) === 'true';
  if (preg_match('/^-?\d+$/', $v)) return (int) $v;
  if (preg_match('/^-?\d+\.\d+$/', $v)) return (float) $v;
  return preg_replace('/\s+#.*$/', '', $v);
}
function svc_yaml_parse(string $text): array {
  $lines = [];
  foreach (preg_split('/\r?\n/', $text) as $l) { if (preg_match('/^\s*(#.*)?$/', $l)) continue; $lines[] = [strlen($l) - strlen(ltrim($l, ' ')), ltrim($l, ' ')]; }
  $i = 0; return (array) svc_yaml_block($lines, $i, 0);
}
function svc_yaml_block(array $L, int &$i, int $ind) {
  if ($i >= count($L)) return null;
  if (strpos($L[$i][1], '- ') === 0 || $L[$i][1] === '-') {   // a list
    $out = [];
    while ($i < count($L) && $L[$i][0] === $ind && ($L[$i][1] === '-' || strpos($L[$i][1], '- ') === 0)) {
      $rest = ltrim(substr($L[$i][1], 1)); $sub = $ind + 2 + (strlen($L[$i][1]) - 1 - strlen($rest) - 1);
      if ($rest === '') { $i++; $out[] = svc_yaml_block($L, $i, $i < count($L) ? $L[$i][0] : $ind + 2); continue; }
      if (preg_match('/^([^:"\']+?):(\s+(.*))?$/', $rest)) { $L[$i] = [$sub, $rest]; $out[] = svc_yaml_map($L, $i, $sub); continue; }
      $out[] = svc_yaml_scalar($rest); $i++;
    }
    return $out;
  }
  return svc_yaml_map($L, $i, $ind);
}
function svc_yaml_map(array &$L, int &$i, int $ind): array {
  $out = [];
  while ($i < count($L) && $L[$i][0] === $ind && preg_match('/^([^:"\'\s][^:]*?|"[^"]+"|\'[^\']+\'):(?:\s+(.*))?$/', $L[$i][1], $m)) {
    $k = trim($m[1], '"\''); $v = $m[2] ?? ''; $i++;
    if (trim($v) === '') {   // a block below: deeper, or a list at the same indent ("key:\n- a")
      if ($i < count($L) && $L[$i][0] > $ind) $out[$k] = svc_yaml_block($L, $i, $L[$i][0]);
      elseif ($i < count($L) && $L[$i][0] === $ind && ($L[$i][1] === '-' || strpos($L[$i][1], '- ') === 0)) $out[$k] = svc_yaml_block($L, $i, $ind);
      else $out[$k] = null; }
    else $out[$k] = svc_yaml_scalar($v);
  }
  return $out;
}
function svc_yaml_q($v): string {
  if ($v === null) return '~'; if (is_bool($v)) return $v ? 'true' : 'false'; if (is_int($v) || is_float($v)) return (string) $v;
  $s = (string) $v; return preg_match('/^[\w .\/@()+-]+$/u', $s) && !preg_match('/^(true|false|null|~|-?\d+(\.\d+)?)$/i', $s) && trim($s) === $s && $s !== '' ? $s : '"' . addcslashes($s, "\"\\\n\r\t") . '"';
}
function svc_yaml_emit($v, int $ind = 0): string {
  $pad = str_repeat(' ', $ind); $out = '';
  if (is_object($v)) return "{}\n";
  if (is_array($v) && $v === []) return "[]\n";
  if (is_array($v) && array_keys($v) === range(0, count($v) - 1)) {
    foreach ($v as $x) {
      if (is_array($x) && $x && array_keys($x) !== range(0, count($x) - 1)) { $body = svc_yaml_emit($x, $ind + 2); $out .= $pad . '- ' . ltrim($body); }
      else $out .= $pad . '- ' . (is_array($x) ? ltrim(svc_yaml_emit($x, $ind + 2)) : svc_yaml_q($x) . "\n");
    }
    return $out;
  }
  foreach ((array) $v as $k => $x) {
    if (is_array($x) && $x !== []) $out .= $pad . $k . ":\n" . svc_yaml_emit($x, array_keys($x) === range(0, count($x) - 1) ? $ind + 2 : $ind + 2);
    else $out .= $pad . $k . ': ' . (is_array($x) ? '[]' : (is_object($x) ? '{}' : svc_yaml_q($x))) . "\n";
  }
  return $out;
}

// ---- which device: a host in an address → the device key (by IPv4, an extra address, or a name the scan knows)
function svc_devices(): array {
  $dev = jread('devices', ['devices' => []])['devices'] ?? []; $by = [];
  foreach ($dev as $k => $d) { $k = (string) $k; $by[strtolower((string) ($d['ip'] ?? $k))] = $k; foreach ((array) ($d['also'] ?? []) as $a) $by[strtolower((string) $a)] = $k;
    foreach ([$d['name'] ?? '', $d['ptr'] ?? ''] as $n) if ($n !== '') { $by[strtolower((string) $n)] = $k; $by[strtolower(explode('.', (string) $n)[0])] = $k; } }
  return $by;
}
function svc_host(string $url): string { $h = parse_url(strpos($url, '://') ? $url : "http://$url", PHP_URL_HOST); return strtolower(trim((string) $h, '[]')); }
function svc_port(string $url): int { $p = parse_url(strpos($url, '://') ? $url : "http://$url"); return (int) ($p['port'] ?? (($p['scheme'] ?? 'http') === 'https' ? 443 : 80)); }
// the same address: scheme-less compare of host, port and path (a trailing / ignored)
function svc_same(string $a, string $b): bool { if ($a === '' || $b === '') return false; $n = fn ($u) => svc_host($u) . ':' . svc_port($u) . rtrim((string) parse_url(strpos($u, '://') ? $u : "http://$u", PHP_URL_PATH), '/'); return $n($a) === $n($b); }
function svc_private(string $h): bool { return (bool) filter_var($h, FILTER_VALIDATE_IP) && !filter_var($h, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE); }
function svc_device_for(array $by, string ...$urls): string { foreach ($urls as $u) { if ($u === '') continue; $h = svc_host($u); if ($h !== '' && isset($by[$h])) return $by[$h]; } return ''; }

// ---- one clean service
function svc_clean(array $in, ?array $old = null): array {
  $o = $old ?? []; $s = static fn ($v, $n = 300) => mb_substr(trim((string) $v), 0, $n);
  $r = ['id' => (string) ($o['id'] ?? svc_id()), 'device' => $s($in['device'] ?? $o['device'] ?? '', 80), 'name' => $s($in['name'] ?? $o['name'] ?? '', 120) ?: 'Service',
    'port' => max(0, min(65535, (int) ($in['port'] ?? $o['port'] ?? 0))), 'proto' => in_array($p = strtolower((string) ($in['proto'] ?? $o['proto'] ?? 'http')), ['http', 'https', 'tcp', 'udp', 'ssh', 'other'], true) ? $p : 'http',
    'inside' => $s($in['inside'] ?? $o['inside'] ?? ''), 'outside' => $s($in['outside'] ?? $o['outside'] ?? ''), 'notes' => $s($in['notes'] ?? $o['notes'] ?? '', 4000), 'at' => time(),
    'kind' => in_array($k = (string) ($in['kind'] ?? $o['kind'] ?? ''), SVC_KINDS, true) ? $k : ''];
  $bo = (array) ($in['boards'] ?? $o['boards'] ?? []); $r['boards'] = [];
  foreach (SVC_BOARDS as $b) { $x = (array) ($bo[$b] ?? []); $y = [];
    foreach (['group' => 120, 'title' => 120, 'icon' => 400, 'description' => 400] as $f => $n) if (($x[$f] ?? '') !== '') $y[$f] = $s($x[$f], $n);
    if (isset($x['order']) && $x['order'] !== '') $y['order'] = (int) $x['order']; if (!empty($x['hide'])) $y['hide'] = true;
    if (!empty($x['extra']) && is_array($x['extra'])) $y['extra'] = $x['extra'];
    if ($y) $r['boards'][$b] = $y; }
  $dy = (array) ($in['dashy'] ?? $o['dashy'] ?? []); $d = ['section' => $s($dy['section'] ?? '', 120), 'order' => (int) ($dy['order'] ?? 0)];
  foreach (SVC_DASHY_ITEM as $k) if (array_key_exists($k, $dy)) $d[$k] = $dy[$k] === null || is_bool($dy[$k]) || is_int($dy[$k]) || is_array($dy[$k]) ? $dy[$k] : $s($dy[$k], 2000);
  if (!empty($dy['extra']) && is_array($dy['extra'])) $d['extra'] = $dy['extra'];
  $r['dashy'] = $d;
  $np = (array) ($in['npm'] ?? $o['npm'] ?? []);
  $r['npm'] = $np ? array_intersect_key($np, array_flip(['proxyId', 'domains', 'scheme', 'host', 'port', 'certificateId', 'sslForced', 'http2', 'hsts', 'hstsSub', 'websockets',
    'blockExploits', 'caching', 'accessListId', 'locations', 'advanced', 'enabled', 'online', 'error', 'modifiedOn'])) : [];
  return $r;
}

// ---- import from Dashy (its conf.yml): sections and their settings, page info, and each item as a service's Dashy part
function svc_import_dashy(string $url): array {
  $url = rtrim($url, '/'); $src = preg_match('~\.ya?ml$~i', $url) ? $url : "$url/conf.yml";
  $ch = curl_init($src); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 5]);
  $text = (string) curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
  if ($code !== 200 || $text === '') return ['ok' => false, 'said' => "Dashy did not give its conf.yml ($src: HTTP $code)"];
  $y = svc_yaml_parse($text); if (empty($y['sections']) || !is_array($y['sections'])) return ['ok' => false, 'said' => 'That conf.yml has no sections'];
  $dir = pc_data() . '/dashy-versions'; @mkdir($dir, 0775, true); $last = glob("$dir/*-imported.yml") ?: []; sort($last); if (!$last || md5_file(end($last)) !== md5($text)) file_put_contents("$dir/" . gmdate('Ymd-His') . '-imported.yml', $text);
  $old = glob("$dir/*.yml") ?: []; sort($old); foreach (array_slice($old, 0, max(0, count($old) - 30)) as $f) @unlink($f);
  $S = svc_store(); $by = svc_devices(); $n = ['new' => 0, 'updated' => 0, 'devices' => 0];
  $S['dashy'] = ['url' => $url, 'at' => time(), 'appConfig' => (array) ($y['appConfig'] ?? []), 'pageInfo' => (array) ($y['pageInfo'] ?? []), 'pages' => (array) ($y['pages'] ?? []),
    'sections' => [], 'other' => array_diff_key($y, array_flip(['appConfig', 'pageInfo', 'pages', 'sections']))];
  foreach ($y['sections'] as $si => $sec) { if (!is_array($sec)) continue; $sname = (string) ($sec['name'] ?? "Section " . ($si + 1));
    $S['dashy']['sections'][] = ['name' => $sname, 'icon' => (string) ($sec['icon'] ?? ''), 'displayData' => (array) ($sec['displayData'] ?? []), 'extra' => array_diff_key($sec, array_flip(['name', 'icon', 'displayData', 'items']))];
    foreach ((array) ($sec['items'] ?? []) as $ii => $it) { if (!is_array($it)) continue;
      $title = (string) ($it['title'] ?? ''); $u = (string) ($it['url'] ?? ''); $lu = (string) ($it['localUrl'] ?? '');
      $dy = ['section' => $sname, 'order' => $ii, 'extra' => array_diff_key($it, array_flip(SVC_DASHY_ITEM))]; foreach (SVC_DASHY_ITEM as $k) if (array_key_exists($k, $it)) $dy[$k] = $it[$k];
      $hit = null; foreach ($S['services'] as $id => $sv) if (($sv['dashy']['section'] ?? '') === $sname && ($sv['dashy']['title'] ?? '') === $title) { $hit = $id; break; }
      $inside = $lu !== '' ? $lu : (svc_private(svc_host($u)) ? $u : ''); $outside = $u !== '' && !svc_private(svc_host($u)) ? $u : '';
      if ($hit === null) foreach ($S['services'] as $id => $sv) if (($sv['dashy']['title'] ?? '') === '' && ($sv['dashy']['section'] ?? '') === '') if (($outside !== '' && svc_same($sv['outside'] ?? '', $outside)) || ($inside !== '' && svc_same($sv['inside'] ?? '', $inside))) { $hit = $id; break; }
      $dev = svc_device_for($by, $inside, $u); if ($dev !== '') $n['devices']++;
      $old = $hit !== null ? $S['services'][$hit] : null;
      $sv = svc_clean(['name' => $old['name'] ?? $title, 'device' => ($old['device'] ?? '') ?: $dev, 'inside' => ($old['inside'] ?? '') ?: $inside, 'outside' => ($old['outside'] ?? '') ?: $outside,
        'port' => ($old['port'] ?? 0) ?: ($inside !== '' ? svc_port($inside) : 0), 'proto' => ($old['proto'] ?? '') ?: (parse_url($inside ?: $u, PHP_URL_SCHEME) ?: 'http'), 'dashy' => $dy], $old);
      $S['services'][$sv['id']] = $sv; $hit === null ? $n['new']++ : $n['updated']++; } }
  svc_put($S);
  return ['ok' => true, 'said' => "Dashy: {$n['new']} new, {$n['updated']} updated, {$n['devices']} matched to a device; " . count($S['dashy']['sections']) . ' sections', 'n' => $n];
}

// ---- Nginx Proxy Manager: its API (a token from the login, then the lists)
function svc_npm_call(string $base, string $method, string $path, ?array $body = null, string $token = ''): array {
  $ch = curl_init(rtrim($base, '/') . '/api' . $path);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json', 'Accept: application/json'], $token !== '' ? ["Authorization: Bearer $token"] : [])]);
  if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
  $out = (string) curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $err = curl_error($ch); curl_close($ch);
  return [$code, json_decode($out, true), $err];
}
function svc_npm_token(): array {
  $c = svc_settings(); if ($c['npmUrl'] === '' || $c['npmUser'] === '' || $c['npmPass'] === '') return [null, 'Give Nginx Proxy Manager’s address and its login first (Services › Settings)'];
  [$code, $j, $err] = svc_npm_call($c['npmUrl'], 'POST', '/tokens', ['identity' => $c['npmUser'], 'secret' => $c['npmPass']]);
  if ($code !== 200 || empty($j['token'])) return [null, $code ? "Nginx Proxy Manager said no to the login (HTTP $code)" : "Nginx Proxy Manager did not answer ($err)"];
  return [(string) $j['token'], ''];
}
function svc_import_npm(): array {
  [$tok, $why] = svc_npm_token(); if (!$tok) return ['ok' => false, 'said' => $why];
  $base = svc_settings()['npmUrl']; $get = function (string $p) use ($base, $tok) { [$c, $j] = svc_npm_call($base, 'GET', $p, null, $tok); return $c === 200 && is_array($j) ? $j : []; };
  $hosts = $get('/nginx/proxy-hosts?expand=certificate,access_list');
  $certs = array_map(fn ($c) => ['id' => $c['id'] ?? 0, 'name' => $c['nice_name'] ?? '', 'domains' => $c['domain_names'] ?? [], 'provider' => $c['provider'] ?? '', 'expires' => $c['expires_on'] ?? ''], $get('/nginx/certificates'));
  $lists = array_map(fn ($a) => ['id' => $a['id'] ?? 0, 'name' => $a['name'] ?? '', 'satisfyAny' => !empty($a['satisfy_any']), 'passAuth' => !empty($a['pass_auth'])], $get('/nginx/access-lists'));
  $redir = array_map(fn ($r) => ['id' => $r['id'] ?? 0, 'domains' => $r['domain_names'] ?? [], 'to' => ($r['forward_scheme'] ?? '') . '://' . ($r['forward_domain_name'] ?? ''), 'code' => $r['forward_http_code'] ?? 0, 'enabled' => !empty($r['enabled'])], $get('/nginx/redirection-hosts'));
  $streams = array_map(fn ($r) => ['id' => $r['id'] ?? 0, 'port' => $r['incoming_port'] ?? 0, 'to' => ($r['forwarding_host'] ?? '') . ':' . ($r['forwarding_port'] ?? ''), 'tcp' => !empty($r['tcp_forwarding']), 'udp' => !empty($r['udp_forwarding']), 'enabled' => !empty($r['enabled'])], $get('/nginx/streams'));
  $S = svc_store(); $by = svc_devices(); $n = ['new' => 0, 'updated' => 0, 'devices' => 0];
  $S['npm'] = ['url' => $base, 'at' => time(), 'certificates' => $certs, 'accessLists' => $lists, 'redirections' => $redir, 'streams' => $streams];
  foreach ($hosts as $h) { if (!is_array($h)) continue;
    $doms = array_values(array_map('strval', (array) ($h['domain_names'] ?? []))); $scheme = (string) ($h['forward_scheme'] ?? 'http'); $fh = (string) ($h['forward_host'] ?? ''); $fp = (int) ($h['forward_port'] ?? 0);
    $np = ['proxyId' => (int) ($h['id'] ?? 0), 'domains' => $doms, 'scheme' => $scheme, 'host' => $fh, 'port' => $fp, 'certificateId' => (int) ($h['certificate_id'] ?? 0), 'sslForced' => !empty($h['ssl_forced']),
      'http2' => !empty($h['http2_support']), 'hsts' => !empty($h['hsts_enabled']), 'hstsSub' => !empty($h['hsts_subdomains']), 'websockets' => !empty($h['allow_websocket_upgrade']), 'blockExploits' => !empty($h['block_exploits']),
      'caching' => !empty($h['caching_enabled']), 'accessListId' => (int) ($h['access_list_id'] ?? 0), 'locations' => (array) ($h['locations'] ?? []), 'advanced' => (string) ($h['advanced_config'] ?? ''), 'enabled' => !empty($h['enabled']),
      'online' => !empty($h['meta']['nginx_online']), 'error' => (string) ($h['meta']['nginx_err'] ?? ''), 'modifiedOn' => (string) ($h['modified_on'] ?? '')];
    $inside = $fh !== '' ? "$scheme://$fh" . ($fp ? ":$fp" : '') : ''; $outside = $doms ? ((int) ($h['certificate_id'] ?? 0) ? 'https' : 'http') . '://' . $doms[0] : '';
    $hit = null;
    foreach ($S['services'] as $id => $sv) if ((int) ($sv['npm']['proxyId'] ?? 0) === $np['proxyId']) { $hit = $id; break; }
    if ($hit === null) foreach ($S['services'] as $id => $sv) { $o = (string) ($sv['outside'] ?? ''); if ($o !== '' && in_array(svc_host($o), array_map('strtolower', $doms), true) && in_array(svc_port($o), [80, 443], true) && strlen((string) parse_url($o, PHP_URL_PATH)) <= 1) { $hit = $id; break; } }
    if ($hit === null && $inside !== '') foreach ($S['services'] as $id => $sv) if (($sv['inside'] ?? '') !== '' && svc_host($sv['inside']) === strtolower($fh) && svc_port($sv['inside']) === $fp) { $hit = $id; break; }
    $dev = svc_device_for($by, $inside); if ($dev !== '') $n['devices']++;
    $old = $hit !== null ? $S['services'][$hit] : null;
    $sv = svc_clean(['name' => ($old['name'] ?? '') ?: ($doms[0] ?? $inside), 'device' => ($old['device'] ?? '') ?: $dev, 'inside' => ($old['inside'] ?? '') ?: $inside, 'outside' => ($old['outside'] ?? '') ?: $outside,
      'port' => ($old['port'] ?? 0) ?: $fp, 'proto' => ($old['proto'] ?? '') ?: $scheme, 'npm' => $np, 'dashy' => $old['dashy'] ?? []], $old);
    $S['npm']['hosts'][(string) $np['proxyId']] = $np;
    $S['services'][$sv['id']] = $sv; $hit === null ? $n['new']++ : $n['updated']++; }
  svc_put($S);
  return ['ok' => true, 'said' => "Nginx Proxy Manager: " . count($hosts) . " proxy hosts ({$n['new']} new, {$n['updated']} joined to a service), {$n['devices']} matched to a device; " . count($certs) . ' certificates, ' . count($lists) . ' access lists, ' . count($redir) . ' redirections, ' . count($streams) . ' streams', 'n' => $n];
}

// ---- plans only (nothing is written to Dashy or NPM): what a write-back WOULD do
// The Dashy file these records would make: the page parts as read, the sections in their order, each item's fields.
function svc_dashy_item(array $sv): array {
  $d = (array) ($sv['dashy'] ?? []); $it = ['title' => (string) (($d['title'] ?? '') !== '' ? $d['title'] : $sv['name'])];
  foreach (SVC_DASHY_ITEM as $k) if ($k !== 'title' && array_key_exists($k, $d)) $it[$k] = $d[$k];
  foreach ((array) ($d['extra'] ?? []) as $k => $v) if (!isset($it[$k])) $it[$k] = $v;
  return $it;
}
function svc_build_dashy(array $S): array {
  $D = (array) $S['dashy']; $secs = []; $order = [];
  foreach ((array) ($D['sections'] ?? []) as $sec) { $order[] = $sec['name']; $secs[$sec['name']] = array_filter(['name' => $sec['name'], 'icon' => $sec['icon'] ?? '', 'displayData' => $sec['displayData'] ?? []], fn ($v) => $v !== '' && $v !== []) + (array) ($sec['extra'] ?? []); }
  $items = [];
  foreach ($S['services'] as $sv) { $sn = (string) ($sv['dashy']['section'] ?? ''); if ($sn === '') continue; if (!isset($secs[$sn])) { $secs[$sn] = ['name' => $sn]; $order[] = $sn; } $items[$sn][] = $sv; }
  $out = [];
  foreach ($order as $sn) { $list = $items[$sn] ?? []; usort($list, fn ($a, $b) => ((int) ($a['dashy']['order'] ?? 0)) <=> ((int) ($b['dashy']['order'] ?? 0)) ?: strcmp($a['name'], $b['name']));
    $out[] = $secs[$sn] + ['items' => array_map('svc_dashy_item', $list)]; }
  $y = []; if (!empty($D['appConfig'])) $y['appConfig'] = $D['appConfig']; if (!empty($D['pageInfo'])) $y['pageInfo'] = $D['pageInfo'];
  $y['sections'] = $out; $y['pages'] = (array) ($D['pages'] ?? []); foreach ((array) ($D['other'] ?? []) as $k => $v) $y[$k] = $v;
  return $y;
}
function svc_plan_dashy(): array {
  $S = svc_store(); if (empty($S['dashy']['at'])) return ['ok' => false, 'said' => 'Import from Dashy first: the plan compares with the file Dashy has'];
  $files = glob(pc_data() . '/dashy-versions/*-imported.yml') ?: []; sort($files); $was = $files ? svc_yaml_parse((string) file_get_contents(end($files))) : [];
  $now = svc_build_dashy($S); $text = "# Made by NetCraft Services (a plan: not written to Dashy)\n" . svc_yaml_emit($now);
  $flat = function (array $y) { $m = []; foreach ((array) ($y['sections'] ?? []) as $sec) foreach ((array) ($sec['items'] ?? []) as $it) $m[($sec['name'] ?? '') . ' › ' . ($it['title'] ?? '')] = $it; return $m; };
  $a = $flat($was); $b = $flat($now); $add = array_values(array_diff(array_keys($b), array_keys($a))); $gone = array_values(array_diff(array_keys($a), array_keys($b))); $chg = [];
  foreach (array_intersect(array_keys($a), array_keys($b)) as $k) { $f = []; foreach (array_unique(array_merge(array_keys($a[$k]), array_keys($b[$k]))) as $x) if (json_encode($a[$k][$x] ?? null) !== json_encode($b[$k][$x] ?? null)) $f[] = $x; if ($f) $chg[] = ['item' => $k, 'fields' => $f]; }
  $secA = array_map(fn ($s) => $s['name'] ?? '', (array) ($was['sections'] ?? [])); $secB = array_map(fn ($s) => $s['name'], $now['sections']);
  return ['ok' => true, 'text' => $text, 'lines' => substr_count($text, "\n"), 'items' => count($b), 'added' => $add, 'removed' => $gone, 'changed' => $chg,
    'sectionsAdded' => array_values(array_diff($secB, $secA)), 'sectionsOrder' => $secA !== array_values(array_intersect($secB, $secA)) ? 'changed' : 'same', 'pageSame' => json_encode($was['pageInfo'] ?? null) === json_encode($now['pageInfo'] ?? null) && json_encode($was['appConfig'] ?? null) === json_encode($now['appConfig'] ?? null)];
}
// The NPM changes these records would make: new proxy hosts, changed fields of existing ones, hosts no service holds.
function svc_plan_npm(): array {
  $S = svc_store(); if (empty($S['npm']['at'])) return ['ok' => false, 'said' => 'Import from Nginx Proxy Manager first: the plan compares with the hosts it has'];
  $snap = (array) ($S['npm']['hosts'] ?? []); $create = []; $update = []; $held = [];
  foreach ($S['services'] as $sv) { $np = (array) ($sv['npm'] ?? []); if (!$np) continue; $id = (string) ($np['proxyId'] ?? 0);
    if ($id === '0' || !isset($snap[$id])) { if (!empty($np['domains']) && ($np['host'] ?? '') !== '') $create[] = ['service' => $sv['name'], 'domains' => $np['domains'], 'to' => ($np['scheme'] ?? 'http') . '://' . $np['host'] . ':' . (int) ($np['port'] ?? 0)]; continue; }
    $held[$id] = true; $f = [];
    foreach (['domains', 'scheme', 'host', 'port', 'certificateId', 'sslForced', 'http2', 'hsts', 'hstsSub', 'websockets', 'blockExploits', 'caching', 'accessListId', 'advanced', 'enabled', 'locations'] as $k) if (json_encode($np[$k] ?? null) !== json_encode($snap[$id][$k] ?? null)) $f[] = $k;
    if ($f) $update[] = ['service' => $sv['name'], 'proxyId' => (int) $id, 'fields' => $f]; }
  $free = array_values(array_map(fn ($h) => ['proxyId' => $h['proxyId'], 'domains' => $h['domains']], array_diff_key($snap, $held)));
  return ['ok' => true, 'create' => $create, 'update' => $update, 'notHeld' => $free, 'hosts' => count($snap)];
}

// ---- the other dashboards: the same records in each one's own format (plans only; nothing is written)
// One neutral view of a service on a board: the board's own home first, then Dashy's, then the service's own fields.
function svc_on(array $sv, string $b): array {
  $x = (array) ($sv['boards'][$b] ?? []); $d = (array) ($sv['dashy'] ?? []);
  $pick = fn ($f, ...$alt) => ($x[$f] ?? '') !== '' ? $x[$f] : (array_values(array_filter($alt, fn ($v) => $v !== '' && $v !== null))[0] ?? '');
  return ['group' => $pick('group', $d['section'] ?? '', 'Services'), 'title' => $pick('title', $d['title'] ?? '', $sv['name']), 'icon' => $pick('icon', $d['icon'] ?? ''),
    'description' => $pick('description', $d['description'] ?? ''), 'order' => (int) ($x['order'] ?? $d['order'] ?? 0), 'hide' => !empty($x['hide']),
    'url' => $sv['outside'] !== '' ? $sv['outside'] : ($d['url'] ?? $sv['inside']), 'inside' => $sv['inside'], 'target' => (string) ($d['target'] ?? ''), 'tags' => (array) ($d['tags'] ?? []), 'extra' => (array) ($x['extra'] ?? [])];
}
// icons: Dashy's hl-name / sh-name and Homepage's name.png are the same dashboard-icons set; fa / mdi / URLs pass through
function svc_icon(string $i, string $to): string {
  if ($i === '') return '';
  if (preg_match('/^(hl|sh)-([\w.-]+)$/', $i, $m)) $name = $m[2]; elseif (preg_match('/^([\w-]+)\.(png|svg|webp)$/', $i, $m)) $name = $m[1]; else $name = '';
  if ($name !== '') return $to === 'homepage' ? "$name.png" : "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/$name.png";
  return $i;
}
function svc_board_groups(array $S, string $b): array {
  $g = []; foreach ($S['services'] as $sv) { if (in_array($sv['kind'] ?? '', ['npm'], true)) continue; $on = svc_on($sv, $b); if ($on['hide'] || $on['url'] === '') continue; $g[$on['group']][] = $on; }
  foreach ($g as &$list) usort($list, fn ($a, $c) => $a['order'] <=> $c['order'] ?: strcmp($a['title'], $c['title'])); unset($list);
  $order = array_map(fn ($x) => $x['name'], (array) ($S['dashy']['sections'] ?? [])); uksort($g, fn ($a, $c) => (($i = array_search($a, $order, true)) === false ? 999 : $i) <=> (($j = array_search($c, $order, true)) === false ? 999 : $j) ?: strcmp($a, $c));
  return $g;
}
function svc_plan_board(string $b): array {
  if (!in_array($b, SVC_BOARDS, true)) return ['ok' => false, 'said' => 'Which dashboard?'];
  $S = svc_store(); $g = svc_board_groups($S, $b); $n = array_sum(array_map('count', $g)); $notes = [];
  switch ($b) {
    case 'homepage':   // services.yaml: - Group: - Title: {href, description, icon, siteMonitor}
      $y = []; foreach ($g as $name => $list) $y[] = [$name => array_map(fn ($o) => [$o['title'] => array_filter(['href' => $o['url'], 'description' => $o['description'], 'icon' => svc_icon($o['icon'], 'homepage'), 'siteMonitor' => $o['inside'] ?: null, 'target' => $o['target'] === 'sametab' ? '_self' : null] + $o['extra'], fn ($v) => $v !== '' && $v !== null)], $list)];
      $file = 'services.yaml'; $text = svc_yaml_emit($y); $notes[] = 'Widgets that need an API key (Homepage’s widget: key) are not made here: keys stay out of plans.'; break;
    case 'homer':      // config.yml: services: - name, items: - name, subtitle, logo|icon, url, target, tag
      $y = ['title' => (string) ($S['dashy']['pageInfo']['title'] ?? 'Home'), 'services' => []];
      foreach ($g as $name => $list) $y['services'][] = ['name' => $name, 'items' => array_map(function ($o) { $ic = svc_icon($o['icon'], 'homer'); $it = ['name' => $o['title']];
        if ($o['description'] !== '') $it['subtitle'] = $o['description']; if (preg_match('/^(fa[srb]?|fas|far|fab) /', $ic)) $it['icon'] = $ic; elseif ($ic !== '') $it['logo'] = $ic;
        $it['url'] = $o['url']; if ($o['target'] === 'newtab') $it['target'] = '_blank'; if ($o['tags']) $it['tag'] = (string) $o['tags'][0]; return $it + $o['extra']; }, $list)];
      $file = 'assets/config.yml'; $text = svc_yaml_emit($y); break;
    case 'heimdall':   // no import file: items as Heimdall keeps them (title, url, colour, icon, description, tags = its groups)
      $y = []; foreach ($g as $name => $list) foreach ($list as $o) $y[] = ['title' => $o['title'], 'url' => $o['url'], 'description' => $o['description'], 'icon' => svc_icon($o['icon'], 'heimdall'), 'colour' => '#161b1f', 'pinned' => true, 'tags' => [$name]] + $o['extra'];
      $file = 'items (made through its own pages or database)'; $text = json_encode($y, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); $notes[] = 'Heimdall groups are its tags.'; break;
    case 'flame':      // its /api/apps: name, url, icon, description, isPinned, isPublic (apps have no groups in Flame; categories are for bookmarks)
      $y = []; $i = 0; foreach ($g as $name => $list) foreach ($list as $o) $y[] = ['name' => $o['title'], 'url' => $o['url'], 'icon' => preg_match('/^mdi-(.+)$/', $o['icon'], $m) ? $m[1] : (svc_icon($o['icon'], 'flame') ?: 'web'), 'description' => $o['description'] ?: $name, 'isPinned' => true, 'isPublic' => true, 'orderId' => $i++] + $o['extra'];
      $file = 'apps (its API)'; $text = json_encode($y, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); $notes[] = 'Flame’s apps have no groups: the group is put in the description when there is none.'; break;
    default:           // homarr: apps (name, description, iconUrl, href, pingUrl); boards and their sections are laid out in Homarr itself
      $y = []; foreach ($g as $name => $list) foreach ($list as $o) $y[] = ['name' => $o['title'], 'description' => $o['description'], 'iconUrl' => svc_icon($o['icon'], 'homarr'), 'href' => $o['url'], 'pingUrl' => $o['inside'] ?: $o['url'], 'section' => $name] + $o['extra'];
      $file = 'apps (its API)'; $text = json_encode($y, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); $notes[] = 'Integrations that need a key are not made here.';
  }
  return ['ok' => true, 'board' => $b, 'file' => $file, 'groups' => count($g), 'items' => $n, 'text' => $text, 'notes' => $notes,
    'where' => array_values(array_map(fn ($sv) => $sv['name'] . ' · ' . ($sv['inside'] ?: $sv['outside']), array_filter($S['services'], fn ($sv) => ($sv['kind'] ?? '') === $b)))];
}
