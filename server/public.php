<?php
/* 🟢 The public status (no login): only what data/status-public.json holds: a name, an area and its middle point, the light, uptime %.
   No addresses, coordinates of the real place, hostnames, IPs or ports ever reach this file (the status task leaves them out). */
declare(strict_types=1);
require_once __DIR__ . '/common.php'; ini_set('serialize_precision', '-1');
header('Content-Type: application/json'); header('Cache-Control: max-age=30'); header('Access-Control-Allow-Origin: *');
$p = jread('status-public', ['at' => 0, 'places' => []]);
$stale = time() - (int) ($p['at'] ?? 0) > 300;   // the checks stopped: not known
foreach ($p['places'] as &$x) if ($stale) $x['state'] = 'unknown';
unset($x);
echo json_encode(['at' => (int) ($p['at'] ?? 0), 'places' => $p['places']], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
