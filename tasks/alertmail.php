<?php
/* ✉ Alert emails: the mails the alert actions left in data/alert-mail/ go to EmailCraft's queue (server/alert-mail.php, one
   process a mail), oldest first; what happened is kept in data/alert-mail-log.json (the last 100, for the Alert Center).
   A mail that cannot be handed over is tried again 3 times, then given up (and logged). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function alertmail_run(): string {
  $d = pc_data() . '/alert-mail'; $fs = glob("$d/*.json") ?: []; sort($fs); if (!$fs) return 'nothing waiting';
  $log = jread('alert-mail-log', []); $log = is_array($log) ? $log : []; $n = 0; $bad = 0;
  foreach (array_slice($fs, 0, 10) as $f) {
    $m = json_decode((string) @file_get_contents($f), true) ?: [];
    $out = []; $rc = 0; exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../server/alert-mail.php') . ' ' . escapeshellarg($f) . ' 2>&1', $out, $rc);
    $r = json_decode((string) end($out), true); if (!is_array($r)) $r = ['ok' => false, 'said' => mb_substr(trim(implode(' ', $out)) ?: "exit $rc", 0, 300)];
    $handed = !empty($r['job']); $tries = (int) ($m['tries'] ?? 0) + 1;
    if ($handed || $tries >= 3) @unlink($f); else { $m['tries'] = $tries; @file_put_contents($f, json_encode($m, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); }
    $log[] = ['at' => time(), 'subject' => (string) ($m['subject'] ?? ''), 'to' => count((array) ($m['to'] ?? [])), 'action' => (string) ($m['action'] ?? ''), 'ok' => !empty($r['ok']),
      'job' => $r['job'] ?? null, 'said' => (string) ($r['said'] ?? '') . (!$handed && $tries < 3 ? " (try $tries of 3)" : '')];
    $r['ok'] ? $n++ : $bad++;
  }
  jwrite('alert-mail-log', array_slice($log, -100));
  return "$n sent" . ($bad ? ", $bad not (see the Alert Center)" : '');
}

return ['name' => 'Alert emails', 'due' => function (array $last): bool { return (bool) glob(pc_data() . '/alert-mail/*.json'); }, 'run' => function (): string { return alertmail_run(); }];
