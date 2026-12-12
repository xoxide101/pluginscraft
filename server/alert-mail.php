<?php
/* ✉ One alert email → EmailCraft's queue (a 'send' job, from the owner's own EmailCraft account), then its outbound lane at once.
   php server/alert-mail.php <data/alert-mail/….json>   (run by tasks/alertmail.php in the craft-tasks container, one mail a run,
   so EmailCraft's functions never meet PluginsCraft's). EmailCraft's folder: $EMAILCRAFT_DIR, /emailcraft (the container), or next door.
   Prints one JSON line: {ok, job, status, said}. EmailCraft itself is not changed: its queue.php is loaded the way it offers ("lib"). */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$say = function (array $r): void { echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n"; exit; };
$m = json_decode((string) @file_get_contents((string) ($argv[1] ?? '')), true);
if (!is_array($m) || empty($m['owner']) || empty($m['acct']) || empty($m['to'])) $say(['ok' => false, 'said' => 'not an alert mail']);
$dir = '';
foreach ([getenv('EMAILCRAFT_DIR') ?: '', '/emailcraft', __DIR__ . '/../../emailcraft'] as $d) if ($d !== '' && is_file("$d/server/queue.php")) { $dir = $d; break; }
if ($dir === '') $say(['ok' => false, 'said' => 'EmailCraft is not reachable from here: craft-tasks needs the emailcraft folder at /emailcraft (daemon/docker-compose.yml)']);
chdir("$dir/server");
$argv = [$argv[0], 'lib'];   // (queue.php run from the command line: "lib" = only its functions)
require "$dir/server/queue.php";
$C = cfg();
try {
  $row = account_row((string) $m['owner'], (string) $m['acct']);
  if (!$row) $say(['ok' => false, 'said' => 'that EmailCraft account is not there any more (choose another in the alert action)']);
  $set = jdec($row['settings']) ?: [];
  $msg = ['from' => ['name' => (string) ($set['name'] ?? '') ?: 'NetCraft', 'email' => (string) $row['email']], 'to' => array_map(fn ($e) => ['name' => '', 'email' => (string) $e], (array) $m['to']),
    'cc' => [], 'bcc' => [], 'subject' => (string) ($m['subject'] ?? 'Network alert'), 'text' => (string) ($m['text'] ?? ''), 'html' => '', 'charset' => 'utf-8', 'files' => []];
  $id = add_job((string) $m['owner'], 'send', ['message' => $msg, 'sent' => '', 'stamp' => 'headers'], (string) $m['acct'], null, 'NetCraft alert: ' . $msg['subject']);
  run_lane('front', now() + 45, $id);   // (busy? EmailCraft's listener runs it on its next round)
  $x = q1('SELECT status, error FROM jobs WHERE id = ?', [$id]);
  $say(['ok' => $x['status'] === 'done', 'job' => $id, 'status' => $x['status'], 'said' => $x['status'] === 'done' ? 'sent' : ($x['error'] ?: 'waiting in EmailCraft’s queue')]);
} catch (Throwable $e) { $say(['ok' => false, 'said' => $e->getMessage()]); }
