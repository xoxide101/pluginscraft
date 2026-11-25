<?php
/* 📶 Probes: how the internet's hub cities are doing, seen from home. tasks/probes-list.json = RIPE Atlas anchors (servers meant to be measured),
   up to 4 a city. This writes data/ping-targets.txt; craft-trace pings each one (3 pings) every round into data/ping/<address>.txt;
   this reads them, keeps each probe's last 48 times (its own normal), and keeps data/probes.json (private):
   each probe (answers, loss, time, its normal, flag) and each city (how many answer, the worst flag). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function probes_task(): string {
  $d = pc_data(); $list = json_decode((string) file_get_contents(__DIR__ . '/probes-list.json'), true) ?: [];
  file_put_contents("$d/ping-targets.txt", implode("\n", array_map(fn ($p) => "{$p['ip']}  # {$p['host']}", $list)) . "\n");
  $old = jread('probes', ['probes' => []]); $out = []; $cities = [];
  foreach ($list as $p) {
    $f = "$d/ping/{$p['ip']}.txt"; $o = $old['probes'][$p['ip']] ?? ['hist' => []];
    $r = $p + ['at' => 0, 'loss' => null, 'ms' => null, 'flag' => 'not yet', 'hist' => $o['hist']];
    if (is_file($f)) {
      $txt = (string) file_get_contents($f); $r['at'] = filemtime($f);
      if (preg_match('/(\d+)% packet loss/', $txt, $m)) $r['loss'] = (int) $m[1];
      if (preg_match('~= [\d.]+/([\d.]+)/~', $txt, $m)) $r['ms'] = round((float) $m[1], 1);
      if ($r['at'] !== ($o['at'] ?? 0) && $r['ms'] !== null) { $r['hist'][] = $r['ms']; $r['hist'] = array_slice($r['hist'], -48); }
      $h = $r['hist']; sort($h); $r['normal'] = $h ? $h[intdiv(count($h), 2)] : null;
      $r['flag'] = $r['loss'] === 100 || ($r['loss'] === null && $r['ms'] === null) ? 'down'
        : (($r['loss'] ?? 0) > 0 ? 'losing' : ($r['normal'] !== null && count($h) >= 6 && $r['ms'] > $r['normal'] * 1.5 + 10 ? 'slow' : 'ok'));
    }
    $out[$p['ip']] = $r;
    $c = &$cities[$p['metro'] . '|' . $p['cc']]; $c = $c ?? ['metro' => $p['metro'], 'cc' => $p['cc'], 'lat' => $p['lat'], 'lon' => $p['lon'], 'n' => 0, 'ok' => 0, 'flags' => []];
    $c['n']++; if ($r['flag'] === 'ok') $c['ok']++; $c['flags'][] = $r['flag']; unset($c);
  }
  $rank = ['ok' => 0, 'not yet' => 0, 'slow' => 1, 'losing' => 2, 'down' => 3];
  foreach ($cities as &$c) { $w = 'ok'; foreach ($c['flags'] as $fl) if (($rank[$fl] ?? 0) > $rank[$w]) $w = $fl;
    $c['worst'] = $c['ok'] === 0 && $c['n'] > 0 && !in_array('ok', $c['flags'], true) && in_array('down', $c['flags'], true) ? 'down' : $w; unset($c['flags']); } unset($c);
  jwrite('probes', ['at' => time(), 'beat' => (int) @file_get_contents("$d/ping/.beat"), 'probes' => $out, 'cities' => array_values($cities)]);
  $bad = array_filter($out, fn ($r) => !in_array($r['flag'], ['ok', 'not yet'], true));
  return count($out) - count($bad) . ' of ' . count($out) . ' probes fine' . ($bad ? ' (' . implode(', ', array_slice(array_map(fn ($r) => "{$r['metro']} {$r['flag']}", $bad), 0, 6)) . (count($bad) > 6 ? '…' : '') . ')' : '');
}

return ['name' => 'Probes', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 290 || (int) @filemtime(pc_data() . '/ping/.beat') > (int) ($last['at'] ?? 0); }, 'run' => function (): string { return probes_task(); }];
