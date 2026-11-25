<?php
/* ⚠ The internet's outages over the last day (IODA), as the outages task keeps them: public data, served to anyone. */
declare(strict_types=1);
require_once __DIR__ . '/common.php'; ini_set('serialize_precision', '-1');
header('Content-Type: application/json'); header('Cache-Control: max-age=120'); header('Access-Control-Allow-Origin: *');
echo json_encode(jread('outages', ['at' => 0, 'countries' => [], 'regions' => [], 'carriers' => []]), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
