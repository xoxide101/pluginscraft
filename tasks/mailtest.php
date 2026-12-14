<?php
/* ✉✓ Mail chain tests: while a test waits for its mail, look in the test inbox (AgentMail) every 20 seconds.
   The work is in server/mailtest-lib.php; the Alert Center starts the tests. */
declare(strict_types=1);
require_once __DIR__ . '/../server/mailtest-lib.php';

return ['name' => 'Mail chain tests',
  'due' => fn (array $last) => time() - (int) ($last['at'] ?? 0) >= 20 && (bool) array_filter(mt_state()['tests'], fn ($t) => ($t['status'] ?? '') === 'waiting'),
  'run' => function (): string { $n = mt_check(); return $n ? "$n test(s) settled" : 'still waiting'; }];
