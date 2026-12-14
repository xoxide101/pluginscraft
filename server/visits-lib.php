<?php
/* 👣 Visitors: who uses the Craft site, and who knocks on it. Two sources, one summary:
     people  — every Craft app's page view (craft-rail.js sends it to server/visit.php): app, page, where they came from,
               browser / system / phone or computer, inside the house or outside. No address is kept: only the address
               cut short (a.b.c.0) and a day-only visitor mark (a hash that changes every day), so visitors can be counted
               without being followed.
     knocks  — every connection from outside to the web ports (80 / 443), seen by daemon/knocks.php in the host’s
               connection table: scanners and bots too, which never run a page. Their full address IS kept (it is a
               stranger knocking on the door: the security view), 31 days.
   Raw day files: data/visits/YYYY-MM-DD.jsonl and data/knocks/YYYY-MM-DD.json (31 days); the summary: data/visits-summary.json
   (a year), made by tasks/visits.php. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';

const VIS_KEEP_DAYS = 31, VIS_SUMMARY_DAYS = 400, VIS_DAY_MAX = 30000000;   // raw days kept · summary days kept · bytes per raw day (a flood stops there)

function vis_dir(string $sub): string { $d = pc_data() . "/$sub"; if (!is_dir($d)) @mkdir($d, 0775, true); return $d; }

// a private / own address (inside the house, or the server itself)
function vis_private(string $ip): bool {
  $ip = preg_replace('/^::ffff:/i', '', $ip);
  if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) return !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
  $l = strtolower($ip); return $l === '::1' || str_starts_with($l, 'fe80') || str_starts_with($l, 'fd') || str_starts_with($l, 'fc');
}

// the address cut short: a.b.c.0 · the first three parts of an IPv6 (its site)
function vis_short(string $ip): string {
  $ip = preg_replace('/^::ffff:/i', '', $ip);
  if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) return preg_replace('/\.\d+$/', '.0', $ip);
  $b = @inet_pton($ip); if ($b === false) return '?';
  return inet_ntop(substr($b, 0, 6) . str_repeat("\0", 10)) . '/48';
}

// the day’s visitor mark: the same person on the same day = the same mark; tomorrow a new one (the secret stays on the server)
function vis_mark(string $ip, string $ua, string $day): string {
  $f = vis_dir('visits') . '/.secret';
  if (!is_file($f)) file_put_contents($f, bin2hex(random_bytes(24)), LOCK_EX);
  return substr(hash_hmac('sha256', "$day|$ip|$ua", (string) file_get_contents($f)), 0, 16);
}

// the browser’s words → [kind person|bot, browser, system, device]
function vis_ua(string $ua): array {
  $bot = (bool) preg_match('/bot|crawl|spider|slurp|curl|wget|python|go-http|java\/|httpclient|scan|zgrab|masscan|nmap|headless|monitor|uptime|preview|facebookexternalhit|feed/i', $ua) || $ua === '';
  $b = match (true) { (bool) preg_match('/Edg\//', $ua) => 'Edge', (bool) preg_match('/OPR\/|Opera/', $ua) => 'Opera', (bool) preg_match('/SamsungBrowser/', $ua) => 'Samsung Internet',
    (bool) preg_match('/Firefox\//', $ua) => 'Firefox', (bool) preg_match('/Chrome\//', $ua) => 'Chrome', (bool) preg_match('/Safari\//', $ua) => 'Safari', default => $bot ? 'bot / tool' : 'other' };
  $o = match (true) { (bool) preg_match('/Windows/', $ua) => 'Windows', (bool) preg_match('/Android/', $ua) => 'Android', (bool) preg_match('/iPhone|iPad|iOS/', $ua) => 'iOS / iPadOS',
    (bool) preg_match('/Mac OS X|Macintosh/', $ua) => 'macOS', (bool) preg_match('/CrOS/', $ua) => 'ChromeOS', (bool) preg_match('/Linux/', $ua) => 'Linux', default => 'other' };
  $d = $bot ? 'bot' : (preg_match('/iPad|Tablet/', $ua) ? 'tablet' : (preg_match('/Mobi|Android|iPhone/', $ua) ? 'phone' : 'computer'));
  return [$bot ? 'bot' : 'person', $b, $o, $d];
}

// the visitor’s real address: the connection’s, or (only when the connection is from a proxy at home, like Nginx Proxy Manager) the one it passes on
function vis_client_ip(): string {
  $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
  if (vis_private($ip)) foreach (['HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR'] as $h) if (!empty($_SERVER[$h])) {
    $c = trim(explode(',', (string) $_SERVER[$h])[0]); if (filter_var($c, FILTER_VALIDATE_IP)) return $c; }
  return $ip;
}

function vis_top(array $counts, int $n): array { arsort($counts); return array_slice($counts, 0, $n, true); }

// one day’s page views → its summary
function vis_sum_day(string $day): array {
  $s = ['views' => 0, 'visitors' => 0, 'people' => 0, 'bots' => 0, 'outside' => 0, 'inside' => 0, 'outsideVisitors' => 0,
    'apps' => [], 'pages' => [], 'refs' => [], 'browsers' => [], 'systems' => [], 'devices' => [], 'hours' => array_fill(0, 24, 0), 'places' => [], 'domains' => []];
  $f = vis_dir('visits') . "/$day.jsonl"; if (!is_file($f)) return $s;
  $marks = []; $outMarks = [];
  $h = fopen($f, 'r'); while (($line = fgets($h)) !== false) {
    $v = json_decode($line, true); if (!is_array($v)) continue;
    $s['views']++; $s[$v['k'] === 'bot' ? 'bots' : 'people']++; $s[$v['in'] ? 'inside' : 'outside']++;
    $marks[$v['m']] = 1; if (!$v['in']) $outMarks[$v['m']] = 1;
    $inc = function (string $k, string $x) use (&$s) { if ($x !== '') $s[$k][$x] = ($s[$k][$x] ?? 0) + 1; };
    $inc('apps', (string) $v['a']); $inc('domains', preg_replace('/^www\./', '', (string) ($v['h'] ?? ''))); $inc('pages', (string) $v['p']); $inc('refs', (string) ($v['r'] ?? ''));
    if ($v['k'] !== 'bot') { $inc('browsers', (string) $v['b']); $inc('systems', (string) $v['o']); $inc('devices', (string) $v['d']); }
    if (!$v['in']) $inc('places', (string) $v['ip']);
    $s['hours'][(int) gmdate('G', (int) $v['t'])]++;
  }
  fclose($h);
  $s['visitors'] = count($marks); $s['outsideVisitors'] = count($outMarks);
  foreach (['apps' => 30, 'pages' => 25, 'refs' => 25, 'browsers' => 10, 'systems' => 10, 'devices' => 5, 'places' => 25, 'domains' => 30] as $k => $n) $s[$k] = vis_top($s[$k], $n);
  return $s;
}

// one day’s knocks → its summary
function vis_knocks_day(string $day): array {
  $k = jread_path(vis_dir('knocks') . "/$day.json");
  $ips = (array) ($k['ips'] ?? []); $conns = 0; $talked = 0; $ports = [];
  foreach ($ips as $x) { $conns += (int) ($x['n'] ?? 0); $talked += (int) ($x['est'] ?? 0); foreach ((array) ($x['ports'] ?? []) as $p => $n) $ports[$p] = ($ports[$p] ?? 0) + $n; }
  uasort($ips, fn ($a, $b) => ($b['n'] ?? 0) <=> ($a['n'] ?? 0));
  $top = []; foreach (array_slice($ips, 0, 30, true) as $ip => $x) $top[] = ['ip' => (string) $ip, 'n' => (int) $x['n'], 'est' => (int) ($x['est'] ?? 0), 'ports' => $x['ports'] ?? [], 'first' => (int) ($x['first'] ?? 0), 'last' => (int) ($x['last'] ?? 0)];
  return ['addresses' => count($ips), 'connections' => $conns, 'talked' => $talked, 'ports' => $ports, 'top' => $top, 'watching' => (int) ($k['at'] ?? 0)];
}

function jread_path(string $f): array { $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null; return is_array($j) ? $j : []; }

// the summary file brought up to date (today and yesterday made again); old raw days removed
function vis_roll(): string {
  $sum = jread('visits-summary', ['days' => []]); $days = (array) ($sum['days'] ?? []);
  foreach ([gmdate('Y-m-d', time() - 86400), gmdate('Y-m-d')] as $d) $days[$d] = ['views' => vis_sum_day($d), 'knocks' => vis_knocks_day($d)];
  // a day that has raw files but no summary yet (first run, or the task was off)
  foreach (['visits' => '/*.jsonl', 'knocks' => '/*.json'] as $sub => $pat) foreach (glob(vis_dir($sub) . $pat) ?: [] as $f) {
    $d = substr(basename($f), 0, 10); if (!isset($days[$d]) && preg_match('/^\d{4}-\d\d-\d\d$/', $d)) $days[$d] = ['views' => vis_sum_day($d), 'knocks' => vis_knocks_day($d)]; }
  ksort($days); $days = array_slice($days, -VIS_SUMMARY_DAYS, null, true);
  $cut = gmdate('Y-m-d', time() - VIS_KEEP_DAYS * 86400); $gone = 0;
  foreach (['visits' => '/*.jsonl', 'knocks' => '/*.json'] as $sub => $pat) foreach (glob(vis_dir($sub) . $pat) ?: [] as $f) if (substr(basename($f), 0, 10) < $cut) { @unlink($f); $gone++; }
  jwrite('visits-summary', ['at' => time(), 'days' => $days]);
  $t = $days[gmdate('Y-m-d')];
  return "today {$t['views']['views']} views by {$t['views']['visitors']} visitors ({$t['views']['outsideVisitors']} from outside), {$t['knocks']['addresses']} addresses knocked" . ($gone ? ", $gone old day files removed" : '');
}

// what NetCraft shows: the last N days (today fresh)
function vis_public(int $n): array {
  $sum = jread('visits-summary', ['days' => []]); $days = (array) ($sum['days'] ?? []);
  $today = gmdate('Y-m-d'); $days[$today] = ['views' => vis_sum_day($today), 'knocks' => vis_knocks_day($today)];
  ksort($days); $days = array_slice($days, -max(1, min(400, $n)), null, true);
  $tasks = jread('tasks', []);
  return ['at' => time(), 'today' => $today, 'days' => $days, 'knockWatch' => (int) ($days[$today]['knocks']['watching'] ?? 0), 'task' => $tasks['visits'] ?? null];
}
