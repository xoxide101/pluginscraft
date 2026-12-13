<?php
/* 🗄 The daily config backup (server/config-lib.php): each SSH login with a config backup set is printed once a day
   (at most 3 a pass, a pass every 15 minutes); a copy is kept only when something changed. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
require_once __DIR__ . '/../server/config-lib.php';
return [
  'name' => 'Config backup',
  'due' => fn (array $last) => time() - (int) ($last['at'] ?? 0) >= 900,
  'run' => function (): string {
    $done = []; $now = time();
    foreach (vault_all() as $id => $e) { if (count($done) >= 3) break;
      if (($e['kind'] ?? '') !== 'ssh' || !isset(CONFIG_KINDS[(string) ($e['config'] ?? '')]) || empty($e['secret']) || $now - (int) ($e['configAt'] ?? 0) < 22 * 3600) continue;
      $r = config_run((string) $id, 'daily'); $done[] = ($e['label'] ?? $id) . ($r['ok'] ? ($r['changed'] ? ' changed' : ' ✓') : ' ✗'); }
    return $done ? 'config ' . implode(', ', $done) : 'nothing due';
  },
];
