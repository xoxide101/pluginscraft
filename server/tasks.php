<?php
/* craft-tasks: PluginsCraft's scheduled worker (php server/tasks.php, in the craft-tasks container on the main server).
   Every 30 s it asks each task in tasks/*.php whether it is due, runs it, and notes the result in data/tasks.json;
   its heartbeat: data/tasks-beat.json. New code copied in: it stops between tasks and the container starts it again. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
$version = function (): string { clearstatcache(); $v = ''; foreach (array_merge(glob(__DIR__ . '/*.php') ?: [], glob(__DIR__ . '/../tasks/*.php') ?: []) as $f) $v .= basename($f) . filemtime($f) . filesize($f); return substr(md5($v), 0, 12); };
$code = $version(); $seen = $code; $seenAt = time(); $started = time();
$say = function (string $m) { $l = date('Y-m-d H:i:s') . " $m\n"; fwrite(STDOUT, $l); $f = pc_data() . '/tasks.log'; if (@filesize($f) > 500000) @rename($f, "$f.old"); @file_put_contents($f, $l, FILE_APPEND); };
$tasks = [];   // (each task loaded once: new code means a fresh start anyway)
foreach (glob(__DIR__ . '/../tasks/*.php') ?: [] as $file) { if (str_ends_with($file, '.local.php')) continue;   // a task's own settings (it loads them), not a task
  try { $t = require $file; if (is_array($t) && !empty($t['run'])) $tasks[basename($file, '.php')] = $t; } catch (Throwable $e) { /* below */ } }
$say("craft-tasks started (code $code; tasks: " . (implode(', ', array_keys($tasks)) ?: 'none') . ')');
for (;;) {
  $state = jread('tasks', []);
  foreach ($tasks as $id => $t) {
    try {
      $last = $state[$id] ?? [];
      if (!($t['due'])($last)) continue;
      $t0 = microtime(true); $said = ($t['run'])();
      $state[$id] = ['at' => time(), 'ms' => (int) ((microtime(true) - $t0) * 1000), 'said' => $said, 'ok' => true];
      $say("$id: $said");
    } catch (Throwable $e) { $state[$id] = ['at' => time(), 'said' => $e->getMessage(), 'ok' => false]; $say("$id failed: " . $e->getMessage()); }
    jwrite('tasks', $state);
  }
  jwrite('tasks-beat', ['beat' => time(), 'started' => $started, 'code' => $code, 'pid' => getmypid()]);
  $v = $version(); if ($v !== $seen) { $seen = $v; $seenAt = time(); } elseif ($v !== $code && time() - $seenAt >= 10) { $say("new code ($code → $v): starting again"); exit(0); }
  sleep(30);
}
