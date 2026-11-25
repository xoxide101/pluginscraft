<?php
/* 🔄 Dynu updater: the task (its functions: server/dynu-lib.php). */
declare(strict_types=1);
require_once __DIR__ . '/../server/dynu-lib.php';
// the scheduled worker asks this: due when its time has come (and it is switched on)
return ['name' => 'Dynu updater', 'due' => function (array $last): bool { $s = dynu_settings(); return $s['on'] && $s['hostnames'] && time() - (int) ($last['at'] ?? 0) >= max(120, (int) $s['every']); },
  'run' => function (): string { $r = dynu_task(false); return (string) ($r['said'] ?? ''); }];
