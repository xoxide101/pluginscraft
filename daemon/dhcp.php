<?php
/* 📡 DHCP listener: hears the address requests every device broadcasts when it joins the network (it answers none: the
   router stays the DHCP server). What a request carries tells who it is, even behind a private (random) MAC:
     the name it gives (option 12), its vendor class (60: "android-dhcp-14", "MSFT 5.0", "udhcp"), the options it asks for
     (55: a fingerprint of its OS). Kept per MAC in data/ident-dhcp.json (private, the newest 2000), read by tasks/ident.php.
   Needs root for UDP 67 only (it drops to the web user 99 at once). Ends itself when its code changes. */
declare(strict_types=1);
require_once __DIR__ . '/../tasks/ident.php';   // dhcp_parse, jread / jwrite

function dhcp_version(): string { $h = ''; foreach ([__FILE__, __DIR__ . '/../tasks/ident.php', __DIR__ . '/../server/common.php'] as $f) $h .= @filemtime($f) . ':' . @filesize($f) . ';'; return $h; }
if (getenv('DHCP_TEST')) return;
$ctx = stream_context_create(['socket' => ['so_reuseport' => true, 'so_broadcast' => true]]);
$sock = @stream_socket_server('udp://0.0.0.0:' . (int) (getenv('CRAFT_DHCP_PORT') ?: 67), $en, $es, STREAM_SERVER_BIND, $ctx);
if (!$sock) { fwrite(STDERR, "dhcp: cannot listen on UDP 67: $es (is a DHCP server running on this machine?)\n"); sleep(300); exit(1); }
if (function_exists('posix_getuid') && posix_getuid() === 0) { posix_setgid(0); posix_setuid(99); }
fwrite(STDERR, gmdate('c') . ' dhcp: listening on UDP 67 as uid ' . (function_exists('posix_getuid') ? posix_getuid() : '?') . "\n");
$ver = dhcp_version(); $checked = time(); $pending = []; $wrote = 0;
while (true) {
  $r = [$sock]; $w = $e = null;
  if (@stream_select($r, $w, $e, 20) > 0) {
    $pkt = stream_socket_recvfrom($sock, 2000, 0, $peer);
    if ($pkt !== false && $pkt !== '' && ($d = dhcp_parse($pkt))) $pending[$d['mac']] = $d + ['at' => time()];
  }
  if ($pending && time() - $wrote >= 5) {   // (a burst of requests is written once)
    $all = jread('ident-dhcp', []); if (!is_array($all)) $all = [];
    foreach ($pending as $mac => $d) { $old = $all[$mac] ?? []; foreach (['host', 'vendor', 'fqdn'] as $k) if ($d[$k] === '' && !empty($old[$k])) $d[$k] = $old[$k];
      $d['first'] = $old['first'] ?? $d['at']; $d['seen'] = ($old['seen'] ?? 0) + 1; unset($all[$mac]); $all[$mac] = $d; }
    if (count($all) > 2000) $all = array_slice($all, -2000, null, true);
    jwrite('ident-dhcp', $all); $pending = []; $wrote = time();
  }
  if (time() - $checked >= 30) { $checked = time(); clearstatcache(); if (dhcp_version() !== $ver) { fwrite(STDERR, "dhcp: new code, starting again\n"); exit(0); } }
}
