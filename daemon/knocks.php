<?php
/* 🚪 Knocks: every connection from OUTSIDE to this server's web ports, scanners and bots too (they never run a page).
   craft-net shares the host's network, so /proc/net/tcp and tcp6 are the host's own connection table: read once a
   second, a connection seen for the first time is one knock. Kept per day in data/knocks/YYYY-MM-DD.json:
   per address the count, how many really talked (got past the handshake), the ports, first and last seen (500 kB at most a day).
   The ports: CRAFT_KNOCK_PORTS (default "80,443"). Ends itself when its code changes; craft-net starts it again. */
declare(strict_types=1);
require_once __DIR__ . '/../server/visits-lib.php';

$PORTS = array_map('intval', array_filter(explode(',', getenv('CRAFT_KNOCK_PORTS') ?: '80,443')));
const KNOCK_MAX_IPS = 5000;
if (function_exists('posix_getuid') && posix_getuid() === 0) { posix_setgid(0); posix_setuid(99); }   // reading /proc needs no root

function knock_version(): string { $h = ''; foreach ([__FILE__, __DIR__ . '/../server/visits-lib.php', __DIR__ . '/../server/common.php'] as $f) $h .= @filemtime($f) . ':' . @filesize($f) . ';'; return $h; }

// /proc/net hex address → text (IPv4: 4 bytes little-endian; IPv6: 4 words, each little-endian)
function knock_ip(string $hex): string {
  if (strlen($hex) === 8) return long2ip((int) hexdec(implode('', array_reverse(str_split($hex, 2)))));
  $b = ''; foreach (str_split($hex, 8) as $w) $b .= strrev((string) hex2bin($w));
  $ip = (string) inet_ntop($b); return preg_replace('/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i', '$1', $ip);
}

// the connections to the watched ports from outside: key => [ip, port, talked]
function knock_read(array $ports): array {
  $out = [];
  foreach (['/proc/net/tcp', '/proc/net/tcp6'] as $f) {
    $h = @fopen($f, 'r'); if (!$h) continue; fgets($h);
    while (($l = fgets($h)) !== false) {
      $c = preg_split('/\s+/', trim($l)); if (count($c) < 4) continue;
      [$la, $lp] = explode(':', $c[1]); [$ra, $rp] = explode(':', $c[2]); $st = $c[3];
      if ($st === '0A') continue;                                  // listening
      $port = (int) hexdec($lp); if (!in_array($port, $ports, true)) continue;
      $ip = knock_ip($ra); if (vis_private($ip)) continue;
      $out["$ip|" . hexdec($rp) . "|$port"] = [$ip, $port, $st !== '03'];   // 03 = SYN_RECV: knocked, not (yet) talked
    }
    fclose($h);
  }
  return $out;
}

if (getenv('KNOCKS_TEST')) return;
fwrite(STDERR, gmdate('c') . ' knocks: watching ports ' . implode(', ', $PORTS) . "\n");
$ver = knock_version(); $seen = []; $talked = []; $day = gmdate('Y-m-d'); $data = jread_path(vis_dir('knocks') . "/$day.json"); $saved = time(); $dirty = true;
$save = function () use (&$data, &$day) { $data['at'] = time(); $f = vis_dir('knocks') . "/$day.json"; file_put_contents("$f.tmp", json_encode($data, JSON_UNESCAPED_SLASHES)); rename("$f.tmp", $f); };
while (true) {
  $now = knock_read($PORTS); $t = time();
  if (gmdate('Y-m-d', $t) !== $day) { $save(); $day = gmdate('Y-m-d', $t); $data = []; }
  foreach ($now as $k => [$ip, $port, $talk]) {
    $x = &$data['ips'][$ip];
    if (!isset($seen[$k])) {
      if (!$x && count($data['ips'] ?? []) > KNOCK_MAX_IPS) { unset($data['ips'][$ip]); continue; }
      $x['n'] = ($x['n'] ?? 0) + 1; $x['first'] ??= $t; $x['ports'][$port] = ($x['ports'][$port] ?? 0) + 1; $dirty = true;
    }
    if ($talk && !isset($talked[$k])) { $x['est'] = ($x['est'] ?? 0) + 1; $talked[$k] = 1; $dirty = true; }
    $x['last'] = $t; unset($x);
  }
  // forget connections that are gone (their key may come back later as a new knock)
  $seen = array_fill_keys(array_keys($now), 1); $talked = array_intersect_key($talked, $now);
  if (($dirty && $t - $saved >= 30) || $t - $saved >= 60) { $save(); $saved = $t; $dirty = false; }   // a minute at most: also the sign it is alive
  if ($t % 20 === 0) { clearstatcache(); if (knock_version() !== $ver) { $save(); exit(0); } }
  usleep(1000000);
}
