<?php
/* 👣 One page view (no login): the Craft apps' bar (craft-rail.js) and the home page send it as they open.
   POST {a: app, p: page path, r: referrer}  (text/plain JSON, from navigator.sendBeacon) → 204.
   Kept per day in data/visits/YYYY-MM-DD.jsonl: the app, the page (no query), where they came from (a host only),
   the browser / system / device, inside or outside, the address cut short (a.b.c.0) and the day’s visitor mark.
   No full address, no cookie, no id that lasts past the day. “Do not track” / Global Privacy Control: not counted. */
declare(strict_types=1);
require_once __DIR__ . '/visits-lib.php';
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit; }
if (($_SERVER['HTTP_DNT'] ?? '') === '1' || ($_SERVER['HTTP_SEC_GPC'] ?? '') === '1') { http_response_code(204); exit; }

$j = json_decode((string) file_get_contents('php://input', false, null, 0, 4096), true);
if (!is_array($j)) { http_response_code(400); exit; }
$app = strtolower((string) ($j['a'] ?? ''));
if (!preg_match('/^[a-z0-9][a-z0-9-]{0,29}$/', $app)) { http_response_code(400); exit; }
$path = (string) ($j['p'] ?? '/'); $path = '/' . ltrim(mb_substr(strtok($path, '?#') ?: '/', 0, 160), '/');
if (preg_match('/[\x00-\x1f]/', $path)) $path = '/';
// where they came from: only the other site’s name (a link inside the Craft site counts as “inside”)
$ref = ''; $rh = strtolower((string) (parse_url((string) ($j['r'] ?? ''), PHP_URL_HOST) ?? ''));
$me = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
if ($rh !== '' && $rh !== $me && preg_match('/^[a-z0-9.\-]{1,100}$/', $rh)) $ref = preg_replace('/^www\./', '', $rh);

$ip = vis_client_ip(); $ua = mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
[$kind, $b, $o, $d] = vis_ua($ua);
$day = gmdate('Y-m-d'); $f = vis_dir('visits') . "/$day.jsonl";
if (is_file($f) && filesize($f) > VIS_DAY_MAX) { http_response_code(204); exit; }   // a flood: counted no further today
$in = vis_private($ip);
$row = ['t' => time(), 'a' => $app, 'p' => $path, 'r' => $ref, 'k' => $kind, 'b' => $b, 'o' => $o, 'd' => $d,
  'in' => $in, 'ip' => $in ? '' : vis_short($ip), 'm' => vis_mark($ip, $ua, $day), 'h' => $me === '' ? '' : mb_substr($me, 0, 80)];
file_put_contents($f, json_encode($row, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
http_response_code(204);
