<?php
/* 🌐 The main sites' status as the sites task keeps it (public: big public services, checked from this server). */
declare(strict_types=1);
require_once __DIR__ . '/common.php'; ini_set('serialize_precision', '-1');
header('Content-Type: application/json'); header('Cache-Control: max-age=60'); header('Access-Control-Allow-Origin: *');
$s = jread('sites', ['at' => 0, 'sites' => []]);
foreach ($s['sites'] as &$x) unset($x['ms_hist']); unset($x);
echo json_encode($s, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
