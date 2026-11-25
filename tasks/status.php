<?php
/* 🟢 Status: every minute, how each watched pin is doing. For now one kind of check: "self", the server this runs on
   (its web server answers, and it reaches the internet). A minute with no check at all (the worker or the server was down) counts as down.
   Kept: data/status.json (private: the details and every minute of the last day, minutes up per day for 31 days)
   and data/status-public.json (only what anyone may see: the public name, the area's middle point, the light, uptime %). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function status_pct(int $ok, int $all): ?float { return $all > 0 ? round(100 * min($ok, $all) / $all, 2) : null; }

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
  jwrite('status', $st); jwrite('status-public', ['at' => $now, 'places' => $pub]);
  return $said ? implode(', ', $said) : 'nothing watched';
}

return ['name' => 'Status', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 55; }, 'run' => function (): string { return status_task(); }];
