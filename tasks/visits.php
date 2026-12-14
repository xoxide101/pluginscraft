<?php
/* 👣 Visitors: every 10 minutes, today's and yesterday's page views and knocks summed up into data/visits-summary.json
   (kept a year); the raw day files older than 31 days are removed. The work is in server/visits-lib.php. */
declare(strict_types=1);
require_once __DIR__ . '/../server/visits-lib.php';

return ['name' => 'Visitors',
  'due' => fn (array $last) => time() - (int) ($last['at'] ?? 0) >= 600,
  'run' => fn (): string => vis_roll()];
