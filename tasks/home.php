<?php
/* 🏠 Home: every home server and service, up or down, once a minute. The list is Dashy's own (its conf.yml, read live from Dashy
   every 10 minutes, the last good copy kept): each item with a home address (localUrl on the home network), grouped by Dashy's sections.
   A service is up when its address answers over HTTP (any answer, a login page or "forbidden" too); else its port is tried (open = up).
   Kept private: data/home-status.json (never in the public status). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

// This server's own addresses live in tasks/home.local.php (never in git): HOME_DASHY_URL and HOME_NET_RE.
if (is_file(__DIR__ . '/home.local.php')) require_once __DIR__ . '/home.local.php';
define('HOME_DASHY', defined('HOME_DASHY_URL') ? HOME_DASHY_URL : '');
define('HOME_NET', defined('HOME_NET_RE') ? HOME_NET_RE : '/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/');   // any private address until set

// Dashy's YAML, only as far as we need it: sections (name) → items (title, url, localUrl)
function home_parse(string $yml): array {
  $groups = []; $g = null; $it = null; $in = false;
  foreach (preg_split('/\r?\n/', $yml) as $line) {
    if (preg_match('/^sections:\s*$/', $line)) { $in = true; continue; }
    if (!$in) continue;
    if (preg_match('/^\S/', $line)) break;   // the next top-level key (pages: …)
    if (preg_match('/^  - name:\s*(.+)$/', $line, $m)) { if ($it && $g !== null) $groups[$g]['items'][] = $it; $it = null; $groups[] = ['name' => trim($m[1], " '\""), 'items' => []]; $g = count($groups) - 1; continue; }
    if (preg_match('/^      - title:\s*(.*)$/', $line, $m)) { if ($it && $g !== null) $groups[$g]['items'][] = $it; $it = ['title' => trim($m[1], " '\""), 'url' => '', 'localUrl' => '']; continue; }
    if ($it && preg_match('/^        (url|localUrl):\s*(.*)$/', $line, $m)) $it[$m[1]] = trim($m[2], " '\"");
  }
  if ($it && $g !== null) $groups[$g]['items'][] = $it;
  return $groups;
}

function home_conf(): array {
  $c = jread('home-dashy', ['at' => 0, 'yml' => '']);
  if (time() - (int) $c['at'] >= 600 || $c['yml'] === '') {
    if (HOME_DASHY === '') { $c['stale'] = 'No Dashy address for this server yet (tasks/home.local.php)'; return [$c, home_parse((string) $c['yml'])]; }
    [$code, $body] = http(HOME_DASHY, true, 6);
    if ($code === 200 && strpos($body, 'sections:') !== false) { $c = ['at' => time(), 'yml' => $body, 'from' => HOME_DASHY]; jwrite('home-dashy', $c); }
    else $c['stale'] = "Dashy did not answer ($code): the last copy is used";
  }
  return [$c, home_parse((string) $c['yml'])];
}

// all checks at once: HTTP where curl is there, else a plain connection to the port
function home_check(array $targets): array {
  $out = [];
  if (function_exists('curl_multi_init')) {
    $mh = curl_multi_init(); $hs = [];
    foreach ($targets as $k => $t) { $h = curl_init($t['url']);
      curl_setopt_array($h, [CURLOPT_NOBODY => false, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 6, CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_RANGE => '0-0', CURLOPT_USERAGENT => 'PluginsCraft-Home/1.0']);
      curl_multi_add_handle($mh, $h); $hs[$k] = $h; }
    $why = [];
    do { curl_multi_exec($mh, $run); while ($m = curl_multi_info_read($mh)) $why[(int) $m['handle']] = (int) $m['result']; if ($run) curl_multi_select($mh, 0.5); } while ($run);
    foreach ($hs as $k => $h) { $code = (int) curl_getinfo($h, CURLINFO_HTTP_CODE); $err = $why[(int) $h] ?? curl_errno($h);
      $out[$k] = ['ok' => $code > 0, 'code' => $code, 'ms' => (int) round(curl_getinfo($h, CURLINFO_TOTAL_TIME) * 1000), 'err' => $code ? '' : ([7 => 'refused (nothing on that port)', 28 => 'no answer (timed out)', 6 => 'no such host', 52 => 'answered nothing', 35 => 'TLS failed', 56 => 'connection dropped'][$err] ?? (curl_strerror($err) ?: 'no answer'))];
      curl_multi_remove_handle($mh, $h); curl_close($h); }
    curl_multi_close($mh); return $out;
  }
  $socks = []; $t0 = microtime(true);
  foreach ($targets as $k => $t) { $s = @stream_socket_client("tcp://{$t['host']}:{$t['port']}", $en, $es, 4, STREAM_CLIENT_CONNECT | STREAM_CLIENT_ASYNC_CONNECT); if ($s) { stream_set_blocking($s, false); $socks[$k] = $s; } else $out[$k] = ['ok' => false, 'code' => 0, 'ms' => 0, 'err' => $es ?: 'no connection']; }
  while ($socks && microtime(true) - $t0 < 4) { $w = $socks; $r = $e = null; if (@stream_select($r, $w, $e, 0, 200000) === false) break;
    foreach ($w as $s) { $k = array_search($s, $socks, true); $ok = @stream_socket_get_name($s, true) !== false; $out[$k] = ['ok' => $ok, 'code' => 0, 'ms' => (int) ((microtime(true) - $t0) * 1000), 'err' => $ok ? '' : 'refused']; fclose($s); unset($socks[$k]); } }
  foreach ($socks as $k => $s) { $out[$k] = ['ok' => false, 'code' => 0, 'ms' => 4000, 'err' => 'no answer in 4 s']; fclose($s); }
  return $out;
}

function home_task(): string {
  [$conf, $groups] = home_conf(); $prev = jread('home-status', ['items' => []]); $min = intdiv(time(), 60);
  $targets = []; $rows = []; $bad = [];
  foreach ($groups as $gi => $g) foreach ($g['items'] as $ii => $it) {
    $lu = $it['localUrl']; if ($lu === '') continue;
    $p = parse_url($lu); $host = $p['host'] ?? '';
    if (!preg_match(HOME_NET, $host)) { if (preg_match('/^192\.168\./', $host) || preg_match('~^https?://192\.168~', $lu)) $bad[] = "{$it['title']}: “{$lu}” is not a whole address"; continue; }
    $port = (int) ($p['port'] ?? (($p['scheme'] ?? 'http') === 'https' ? 443 : 80)); $key = md5($g['name'] . '|' . $it['title']);
    $targets[$key] = ['url' => $lu, 'host' => $host, 'port' => $port]; $rows[$key] = ['group' => $g['name'], 'title' => $it['title'], 'local' => $lu, 'host' => $host, 'port' => $port, 'outside' => $it['url']];
  }
  $res = $targets ? home_check($targets) : [];
  $items = []; $up = 0;
  foreach ($rows as $k => $r) { $c = $res[$k] ?? ['ok' => false, 'code' => 0, 'ms' => 0, 'err' => '?']; $o = $prev['items'][$k] ?? ['recent' => '', 'lastMin' => 0];
    if (($o['lastMin'] ?? 0) !== $min) { $gap = $o['lastMin'] ? min(1440, $min - $o['lastMin'] - 1) : 0; $o['recent'] = substr(($o['recent'] ?? '') . str_repeat('0', max(0, $gap)) . ($c['ok'] ? '1' : '0'), -1440); $o['lastMin'] = $min; }
    $changed = (($o['ok'] ?? null) === $c['ok']) ? ($o['changed'] ?? time()) : time();
    $items[$k] = $r + $c + ['recent' => $o['recent'], 'lastMin' => $min, 'changed' => $changed, 'up24' => strlen($o['recent']) ? round(100 * substr_count($o['recent'], '1') / strlen($o['recent']), 2) : null];
    if ($c['ok']) $up++; }
  jwrite('home-status', ['at' => time(), 'dashy' => ['at' => $conf['at'] ?? 0, 'stale' => $conf['stale'] ?? null], 'bad' => $bad, 'up' => $up, 'total' => count($items), 'items' => $items]);
  $down = array_values(array_map(fn ($i) => $i['title'], array_filter($items, fn ($i) => !$i['ok'])));
  return "$up of " . count($items) . ' up' . ($down ? ' (down: ' . implode(', ', array_slice($down, 0, 6)) . (count($down) > 6 ? '…' : '') . ')' : '');
}

return ['name' => 'Home', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 55; }, 'run' => function (): string { return home_task(); }];
