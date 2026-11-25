<?php
/* 🌪 The hazards the hazards task keeps (public data: GDACS, USGS, NWS, NIFC, NHC, NOAA SWPC), served to anyone. */
declare(strict_types=1);
require_once __DIR__ . '/common.php'; ini_set('serialize_precision', '-1');
header('Content-Type: application/json'); header('Cache-Control: max-age=120'); header('Access-Control-Allow-Origin: *');
echo json_encode(jread('hazards', ['at' => 0, 'events' => [], 'areas' => [], 'space' => null]), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
