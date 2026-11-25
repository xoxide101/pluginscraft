<?php
// My addresses: the address this server sees the caller at (on your own network: the local one). Nothing is kept.
header('Content-Type: application/json'); header('Cache-Control: no-store');
$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
$v6 = str_contains($ip, ':'); if ($v6 && str_starts_with(strtolower($ip), '::ffff:')) { $ip = substr($ip, 7); $v6 = false; }
$local = (bool) preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|fe80:|fc|fd|::1$)/i', $ip);
echo json_encode(['ip' => $ip, 'family' => $v6 ? 'IPv6' : 'IPv4', 'local' => $local, 'server' => (string) ($_SERVER['SERVER_ADDR'] ?? ''), 'host' => (string) ($_SERVER['SERVER_NAME'] ?? '')]);
