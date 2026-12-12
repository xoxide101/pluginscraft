<?php
/* NetCraft's probe on this server (the agent): craft-trace runs daemon/netcraft-probe.mjs (a copy of netcraft/probe/probe.mjs) on
   127.0.0.1:7077, as root on the host network, so ping, trace, DNS, SNMP, Wake-on-LAN, TCP and nmap sweeps see the whole home network.
   This passes one call through for the site's owner or an admin only (the x-craft-token of a Craft login, like server/api.php):
   probe.php/ping?host=192.168.1.1 → http://127.0.0.1:7077/ping?host=192.168.1.1 */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
$fail = function (int $c, string $e): void { http_response_code($c); echo json_encode(['ok' => false, 'error' => $e]); exit; };
$who = craft_user((string) ($_SERVER['HTTP_X_CRAFT_TOKEN'] ?? ''));
if (!$who) $fail(401, 'Log in with your Craft account on this site first (in any Craft app).');
if (!in_array($who['role'] ?? '', ['owner', 'admin'], true)) $fail(403, 'Only the site’s owner or an admin may use the server’s probe.');
$path = (string) ($_SERVER['PATH_INFO'] ?? '');
if ($path === '' || $path === '/') $path = '/health';
if (!preg_match('~^/[a-z]{2,16}$~', $path)) $fail(404, 'No such probe call.');
@set_time_limit(200);
$q = (string) ($_SERVER['QUERY_STRING'] ?? '');
$ctx = stream_context_create(['http' => ['timeout' => 180, 'ignore_errors' => true]]);
$pp = (int) (jread('craft-net', [])['probePort'] ?? 7077); if ($pp < 1 || $pp > 65535) $pp = 7077;
$b = @file_get_contents("http://127.0.0.1:$pp" . $path . ($q !== '' ? "?$q" : ''), false, $ctx);
if ($b === false) $fail(502, 'The server’s probe is not answering: craft-trace starts it (the first start installs Node and nmap, about a minute).');
$code = 200; foreach ($http_response_header ?? [] as $h) if (preg_match('~^HTTP/\S+\s+(\d{3})~', $h, $m)) $code = (int) $m[1];
http_response_code($code); echo $b;
