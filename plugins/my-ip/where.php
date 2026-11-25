<?php
// My addresses: the address this server sees the caller at (on your own network: the local one), and this server's own
// IPv6 addresses (so the page can ask again over IPv6 and learn the caller's IPv6 too). Nothing is kept.
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
$v6 = str_contains($ip, ':'); if ($v6 && str_starts_with(strtolower($ip), '::ffff:')) { $ip = substr($ip, 7); $v6 = false; }
$local = (bool) preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|fe80:|fc|fd|::1$)/i', $ip);
// this server's IPv6 addresses: global ones (fixed first, temporary ones left out), and local-only ones (fd00::/8)
$own = [];
foreach (@file('/proc/net/if_inet6', FILE_IGNORE_NEW_LINES) ?: [] as $l) {
  $p = preg_split('/\s+/', trim($l)); if (count($p) < 6 || $p[3] !== '00') continue;   // (scope 00: global)
  $flags = hexdec($p[4]); if ($flags & 0x01 || $flags & 0x20 || $flags & 0x40) continue;   // (temporary, deprecated, tentative)
  $a = inet_ntop(hex2bin($p[0])); if ($a && !in_array($a, $own, true)) $own[] = $a;
}
usort($own, fn ($x, $y) => (int) str_contains($y, 'ff:fe') <=> (int) str_contains($x, 'ff:fe'));   // (the ones made from the card's MAC first: they keep their ending)
echo json_encode(['ip' => $ip, 'family' => $v6 ? 'IPv6' : 'IPv4', 'local' => $local, 'server' => (string) ($_SERVER['SERVER_ADDR'] ?? ''), 'server6' => $own, 'host' => (string) ($_SERVER['SERVER_NAME'] ?? '')]);
