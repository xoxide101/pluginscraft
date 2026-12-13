<?php
/* 🧲 The daily gather: each login in the vault (🔑 Logins) is read again once a day (at most 3 a pass, a pass every
   15 minutes), so every device's Hardware row stays fresh. A login that failed waits a day too (no hammering a wrong password). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
require_once __DIR__ . '/../server/vault-lib.php';
return [
  'due' => fn (array $last) => time() - (int) ($last['at'] ?? 0) >= 900,
  'run' => function (): string {
    $done = []; $now = time();
    foreach (vault_all() as $id => $e) { if (count($done) >= 3) break;
      if (!in_array($e['kind'] ?? '', ['redfish', 'ssh', 'wmi'], true) || empty($e['secret']) || $now - (int) ($e['lastRead'] ?? 0) < 20 * 3600) continue;
      if (($e['kind'] ?? '') === 'ssh' && ($e['config'] ?? '') !== '' && $e['config'] !== 'linux') continue;   // (a router's login is for its config backup: it has no Linux to read)
      $r = vault_run((string) $id, 'daily'); $done[] = ($e['label'] ?? $id) . ($r['ok'] ? ' ✓' : ' ✗'); }
    return $done ? 'read ' . implode(', ', $done) : 'nothing due';
  },
];
