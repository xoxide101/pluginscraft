<?php
/* 🛠 Maintenance windows (WhatsUp Gold's blackout periods): planned times when devices are expected to go away.
   data/maint.json (private): {windows: [{id, name, on, keys: [device keys] or [] with all: true, behind: true (and every device that
   depends on them), when: {type: once, from, to} | {type: weekly, days: [0 Sun … 6 Sat], start: "02:00", end: "04:00", tz: "America/Los_Angeles"}, note}]}
   While a window is open its devices show “maintenance”, their down minutes do not count against uptime, and no alert is sent
   for them (state changes, traps, log errors). The log still keeps every change. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';

function maint_windows(): array { $w = jread('maint', []); return array_values(array_filter((array) ($w['windows'] ?? []), 'is_array')); }

// is this window open at $now? → the time it closes, or 0
function maint_open(array $w, int $now): int {
  if (empty($w['on'])) return 0; $wh = (array) ($w['when'] ?? []);
  if (($wh['type'] ?? '') === 'once') { $a = (int) ($wh['from'] ?? 0); $b = (int) ($wh['to'] ?? 0); return $a <= $now && $now < $b ? $b : 0; }
  if (($wh['type'] ?? '') !== 'weekly') return 0;
  try { $tz = new DateTimeZone((string) ($wh['tz'] ?? 'UTC')); } catch (Throwable $e) { $tz = new DateTimeZone('UTC'); }
  $days = array_map('intval', (array) ($wh['days'] ?? [])); if (!$days) return 0;
  if (!preg_match('/^(\d\d?):(\d\d)$/', (string) ($wh['start'] ?? ''), $s) || !preg_match('/^(\d\d?):(\d\d)$/', (string) ($wh['end'] ?? ''), $e)) return 0;
  $len = (((int) $e[1] * 60 + (int) $e[2]) - ((int) $s[1] * 60 + (int) $s[2]) + 1440) % 1440 ?: 1440;   // (an end before the start = past midnight)
  for ($back = 0; $back <= 1; $back++) {   // started today, or yesterday and still running past midnight
    $d = (new DateTime('@' . $now))->setTimezone($tz)->modify("-$back day")->setTime((int) $s[1], (int) $s[2]);
    if (!in_array((int) $d->format('w'), $days, true)) continue;
    $a = $d->getTimestamp(); $b = $a + $len * 60; if ($a <= $now && $now < $b) return $b;
  }
  return 0;
}

// every device in maintenance now → [key => ['name' => window name, 'until' => ts]]; ['*'] when a window covers all
function maint_now(int $now = 0, ?array $dev = null): array {
  $now = $now ?: time(); $out = [];
  foreach (maint_windows() as $w) { $until = maint_open($w, $now); if (!$until) continue; $tag = ['name' => (string) ($w['name'] ?? 'Maintenance'), 'until' => $until, 'id' => (string) ($w['id'] ?? '')];
    if (!empty($w['all'])) { $out['*'] = $tag; continue; }
    foreach ((array) ($w['keys'] ?? []) as $k) $out[(string) $k] = $tag;
    if (!empty($w['behind'])) {   // everything whose parent chain reaches one of its devices
      $dev = $dev ?? (jread('devices', ['devices' => []])['devices'] ?? []); $keys = array_flip(array_map('strval', (array) ($w['keys'] ?? [])));
      foreach ($dev as $k => $d) { $p = (string) ($d['parent'] ?? ''); $seen = [];
        while ($p !== '' && !isset($seen[$p]) && count($seen) < 16) { if (isset($keys[$p])) { $out[(string) $k] = $out[(string) $k] ?? $tag; break; } $seen[$p] = 1; $p = (string) ($dev[$p]['parent'] ?? ''); } }
    }
  }
  return $out;
}
function maint_of(string $key, array $now): ?array { return $now[$key] ?? ($now['*'] ?? null); }
