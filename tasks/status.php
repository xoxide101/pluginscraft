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

// 📡 watched devices (ticked in the Network scan): up = a port that answered before answers again, else its ping (craft-trace) is fresh and answered
function status_devices(array $st, int $now, array &$said): array {
  $dev = jread('devices', ['devices' => []])['devices']; $out = []; $targets = []; $want = []; $at = [];   // ($at: the address to check: an IPv6-only card's key is v6:<mac>)
  foreach ($dev as $ip => $d) { if (empty($d['watch'])) continue; $port = (int) (($d['myports'] ?? [])[0] ?? $d['ports'][0] ?? 0); /* (its own first port, else the first that answered) */ $want[$ip] = $port; $at[$ip] = (string) ($d['ip'] ?? $ip) ?: $ip; if ($port) $targets[$port][] = $at[$ip]; }
  $tcp = [];   // (all at once, the scan's way: one slow device never holds up the minute)
  if ($targets) { require_once __DIR__ . '/scan.php'; foreach ($targets as $port => $ips) foreach (scan_ports($ips, [$port], 2.5) as $a => $open) foreach (array_keys($at, $a, true) as $ip) $tcp[$ip] = (bool) $open; }
  // the quick ping (half a second, a few common ports) for the ones whose own port did not answer: a closed port answering is enough
  require_once __DIR__ . '/scan.php'; $q = scan_tcpping(array_values(array_unique(array_map(fn ($ip) => $at[$ip], array_keys(array_filter($want, fn ($port, $ip) => !($tcp[$ip] ?? false), ARRAY_FILTER_USE_BOTH))))));
  $quick = []; foreach ($at as $ip => $a) if (isset($q[$a])) $quick[$ip] = $q[$a];
  foreach ($want as $ip => $port) {
    $f = pc_data() . (scan_is6($at[$ip]) ? '/scan-ping6/' . str_replace(':', '_', $at[$ip]) : '/scan-ping/' . $at[$ip]) . '.txt'; $ping = is_file($f) && $now - filemtime($f) < 600 && !preg_match('/100% packet loss/', (string) file_get_contents($f));
    $ok = ($tcp[$ip] ?? false) || isset($quick[$ip]) || $ping;
    $out[$ip] = status_track($st['devices'][$ip] ?? null, $ok, $now) + ['name' => ($dev[$ip]['name'] ?: ($dev[$ip]['ptr'] ?: $ip))];
    $out[$ip]['detail'] = ['port' => $port, 'tcp' => $tcp[$ip] ?? null, 'quick' => $quick[$ip] ?? null, 'ping' => $ping];
  }
  // dependencies (WhatsUp-style): a device that does not answer while something it depends on (its parent, or the parent's parent…)
  // is down is "unreachable", not down: the fault is upstream, and only the upstream device raises the alarm
  $downUp = function (string $ip) use ($dev, $out): ?string {
    $seen = []; $p = (string) ($dev[$ip]['parent'] ?? '');
    while ($p !== '' && !isset($seen[$p]) && count($seen) < 16) { $seen[$p] = 1; if (isset($out[$p]) && !$out[$p]['ok']) return $p; $p = (string) ($dev[$p]['parent'] ?? ''); }
    return null;
  };
  foreach ($out as $ip => &$o) {
    $up = $o['ok'] ? null : $downUp($ip);
    $o['state'] = $o['ok'] ? 'up' : ($up !== null ? 'unreachable' : 'down'); $o['behind'] = $up;
    if ($o['state'] === 'down') $said[] = $o['name'] . ' DOWN';
  } unset($o);
  // the alert log: every change of state (up, down, unreachable), newest last, 500 kept (data/status-events.json, private)
  $ev = []; foreach ($out as $ip => $o) { $was = $st['devices'][$ip]['state'] ?? null; if ($was !== $o['state'] && !($was === null && $o['state'] === 'up'))
    $ev[] = ['at' => $now, 'key' => $ip, 'name' => $o['name'], 'from' => $was, 'to' => $o['state'], 'behind' => $o['behind']]; }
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
