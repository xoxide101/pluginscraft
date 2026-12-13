<?php
/* 🌊 Flow collector (WhatsUp Gold's Network Traffic Analysis): routers and firewalls that export flows send them here
   (in the device: NetFlow / IPFIX / "Traffic Flow" collector = this server, UDP port 2055; OpenWrt softflowd, MikroTik,
   pfSense / OPNsense, EdgeRouter, Cisco). Understands NetFlow v5, NetFlow v9 and IPFIX (v10), with their templates.
   OFF until the owner or an admin turns it on in NetCraft (Monitor › Flows): turning it on opens the UDP port on this server.
   Keeps per hour who talked to whom over which service: data/flows/YYYY-MM-DD-HH.json (UTC), the 3,000 biggest
   conversations an hour, 72 hours kept, private. data/flows-beat.json: on, listening, each exporter's last packet.
   Ends itself when its code changes (craft-net starts it again). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

const FL_KEEP_HOURS = 72;
const FL_TOP = 3000;

function fl_dir(): string { $d = pc_data() . '/flows'; if (!is_dir($d)) @mkdir($d, 0750, true); return $d; }
function fl_settings(): array { $s = jread('flows-settings', []); return ['on' => !empty($s['on']), 'port' => max(1024, min(65535, (int) ($s['port'] ?? 2055)))]; }
function fl_ip(string $b): string { return strlen($b) === 4 || strlen($b) === 16 ? (string) inet_ntop($b) : ''; }
function fl_u(string $b): int { $n = 0; for ($i = 0, $l = strlen($b); $i < $l; $i++) $n = $n * 256 + ord($b[$i]); return $n; }

// one flow → the aggregate key: who → whom, the protocol and the service port (the smaller port: usually the server's)
function fl_add(array &$agg, array $f, int $mult = 1): void {
  if (($f['src'] ?? '') === '' || ($f['dst'] ?? '') === '') return;
  $sp = (int) ($f['sp'] ?? 0); $dp = (int) ($f['dp'] ?? 0); $svc = $sp && $dp ? min($sp, $dp) : max($sp, $dp);
  $k = "{$f['src']}|{$f['dst']}|" . (int) ($f['proto'] ?? 0) . "|$svc";
  $a = &$agg[$k]; $a[0] = ($a[0] ?? 0) + (int) ($f['bytes'] ?? 0) * $mult; $a[1] = ($a[1] ?? 0) + (int) ($f['pkts'] ?? 0) * $mult; $a[2] = ($a[2] ?? 0) + 1; unset($a);
}

// NetFlow v5: fixed records of 48 bytes → flows
function fl_v5(string $p): array {
  if (strlen($p) < 24) return []; $n = fl_u(substr($p, 2, 2)); $samp = fl_u(substr($p, 22, 2)) & 0x3fff; $out = [];
  for ($i = 0; $i < $n && 24 + ($i + 1) * 48 <= strlen($p); $i++) { $r = substr($p, 24 + $i * 48, 48);
    $out[] = ['src' => fl_ip(substr($r, 0, 4)), 'dst' => fl_ip(substr($r, 4, 4)), 'pkts' => fl_u(substr($r, 16, 4)), 'bytes' => fl_u(substr($r, 20, 4)),
      'sp' => fl_u(substr($r, 32, 2)), 'dp' => fl_u(substr($r, 34, 2)), 'proto' => ord($r[38]), 'mult' => max(1, $samp)]; }
  return $out;
}
// NetFlow v9 and IPFIX: templates first (kept per exporter, domain and id), then data records read through them
function fl_tpl(string $set, bool $ipfix, array &$T, string $where): int {
  $i = 0; $n = 0; $L = strlen($set);
  while ($i + 4 <= $L) { $id = fl_u(substr($set, $i, 2)); $cnt = fl_u(substr($set, $i + 2, 2)); $i += 4; if ($id < 256 || $cnt === 0) break; $f = [];
    for ($k = 0; $k < $cnt && $i + 4 <= $L; $k++) { $t = fl_u(substr($set, $i, 2)); $len = fl_u(substr($set, $i + 2, 2)); $i += 4; $ent = 0;
      if ($ipfix && ($t & 0x8000)) { $t &= 0x7fff; $ent = fl_u(substr($set, $i, 4)); $i += 4; }
      $f[] = [$ent ? -1 : $t, $len]; }
    $T["$where|$id"] = $f; $n++; }
  return $n;
}
function fl_data(string $set, array $tpl, bool $ipfix): array {
  $out = []; $i = 0; $L = strlen($set); $fixed = 0; foreach ($tpl as [, $len]) { if ($len === 65535) { $fixed = 0; break; } $fixed += $len; }
  while ($i < $L) { if ($fixed && $i + $fixed > $L) break; $f = ['bytes' => 0, 'pkts' => 0]; $start = $i;
    foreach ($tpl as [$t, $len]) {
      if ($len === 65535) { if ($i >= $L) break 2; $len = ord($set[$i++]); if ($len === 255) { $len = fl_u(substr($set, $i, 2)); $i += 2; } }
      if ($i + $len > $L) break 2; $v = substr($set, $i, $len); $i += $len;
      switch ($t) {
        case 1: case 85: case 23: $f['bytes'] += fl_u($v); break;   // in bytes / total bytes / out bytes
        case 2: case 86: case 24: $f['pkts'] += fl_u($v); break;
        case 4: $f['proto'] = fl_u($v); break;
        case 7: $f['sp'] = fl_u($v); break;
        case 11: $f['dp'] = fl_u($v); break;
        case 8: case 27: $f['src'] = fl_ip($v); break;
        case 12: case 28: $f['dst'] = fl_ip($v); break;
      } }
    if ($i === $start) break; $out[] = $f; if ($L - $i < 4 && $fixed === 0) break; }
  return $out;
}
// one packet → [version, flows, templates learned]
function fl_packet(string $p, string $from, array &$T): array {
  if (strlen($p) < 4) return [0, [], 0]; $ver = fl_u(substr($p, 0, 2));
  if ($ver === 5) return [5, fl_v5($p), 0];
  if ($ver !== 9 && $ver !== 10) return [$ver, [], 0];
  $ipfix = $ver === 10; $i = $ipfix ? 16 : 20; if (strlen($p) < $i) return [$ver, [], 0];
  $where = $from . '|' . fl_u(substr($p, $ipfix ? 12 : 16, 4)); $end = $ipfix ? min(strlen($p), fl_u(substr($p, 2, 2))) : strlen($p);
  $flows = []; $learned = 0;
  while ($i + 4 <= $end) { $sid = fl_u(substr($p, $i, 2)); $slen = fl_u(substr($p, $i + 2, 2)); if ($slen < 4 || $i + $slen > $end) break; $body = substr($p, $i + 4, $slen - 4);
    if ($sid === ($ipfix ? 2 : 0)) $learned += fl_tpl($body, $ipfix, $T, $where);
    elseif ($sid >= 256 && isset($T["$where|$sid"])) array_push($flows, ...fl_data($body, $T["$where|$sid"], $ipfix));
    $i += $slen; }
  return [$ver, $flows, $learned];
}
// the hour's file: merge the new counts in, keep the biggest conversations
function fl_merge(string $hour, array $agg): void {
  $f = fl_dir() . "/$hour.json"; $old = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
  foreach ($agg as $k => $a) { $o = &$old[$k]; $o = [($o[0] ?? 0) + $a[0], ($o[1] ?? 0) + $a[1], ($o[2] ?? 0) + $a[2]]; unset($o); }
  if (count($old) > FL_TOP) { uasort($old, fn ($x, $y) => $y[0] <=> $x[0]); $old = array_slice($old, 0, FL_TOP, true); }
  file_put_contents("$f.tmp", json_encode($old, JSON_UNESCAPED_SLASHES), LOCK_EX); rename("$f.tmp", $f);
}
function fl_prune(): void { foreach (glob(fl_dir() . '/*.json') ?: [] as $f) if (preg_match('/(\d{4}-\d\d-\d\d)-(\d\d)\.json$/', $f, $m) && strtotime("$m[1] $m[2]:00:00 UTC") < time() - FL_KEEP_HOURS * 3600) @unlink($f); }
function fl_version(): string { $h = ''; foreach ([__FILE__, __DIR__ . '/../server/common.php'] as $f) $h .= @filemtime($f) . ':' . @filesize($f) . ';'; return $h; }

if (getenv('FLOWS_TEST')) return;   // (a test loads the functions only)
$ver = fl_version(); $sock = null; $port = 0; $T = []; $agg = []; $ex = []; $lastFlush = time(); $lastBeat = 0; $checked = time(); $said = '';
$beat = function () use (&$sock, &$port, &$ex, &$said) { $s = fl_settings();
  jwrite('flows-beat', ['at' => time(), 'on' => $s['on'], 'port' => $s['port'], 'listening' => (bool) $sock, 'said' => $said, 'exporters' => $ex]); };
while (true) {
  $s = fl_settings();
  if ($s['on'] && (!$sock || $port !== $s['port'])) { if ($sock) fclose($sock); $port = $s['port'];
    $sock = @stream_socket_server("udp://0.0.0.0:$port", $en, $es, STREAM_SERVER_BIND); $said = $sock ? '' : "cannot listen on UDP $port: $es";
    if ($sock) stream_set_blocking($sock, false); fwrite(STDERR, gmdate('c') . ' flows: ' . ($sock ? "listening on UDP $port" : $said) . "\n"); $beat(); }
  if (!$s['on'] && $sock) { fclose($sock); $sock = null; $said = ''; fwrite(STDERR, gmdate('c') . " flows: off\n"); $beat(); }
  if ($sock) { $r = [$sock]; $w = $e = null;
    if (@stream_select($r, $w, $e, 1) > 0) for ($i = 0; $i < 500; $i++) { $pkt = @stream_socket_recvfrom($sock, 65535, 0, $peer); if ($pkt === false || $pkt === '') break;
      $from = trim(preg_replace('/:\d+$/', '', (string) $peer), '[]'); [$v, $flows, $learned] = fl_packet($pkt, $from, $T);
      $x = &$ex[$from]; $x = ['at' => time(), 'version' => $v, 'packets' => ($x['packets'] ?? 0) + 1, 'flows' => ($x['flows'] ?? 0) + count($flows), 'templates' => ($x['templates'] ?? 0) + $learned,
        'waiting' => $v >= 9 && !$flows && !$learned ? 'data before its template (it comes within minutes)' : '']; unset($x);
      foreach ($flows as $f) fl_add($agg, $f, (int) ($f['mult'] ?? 1)); }
  } else sleep(5);
  if ($agg && time() - $lastFlush >= 60) { fl_merge(gmdate('Y-m-d-H'), $agg); $agg = []; $lastFlush = time(); fl_prune(); }
  if (time() - $lastBeat >= 30) { $lastBeat = time(); $beat(); }
  if (time() - $checked >= 20) { $checked = time(); clearstatcache(); if (fl_version() !== $ver) { if ($agg) fl_merge(gmdate('Y-m-d-H'), $agg); fwrite(STDERR, gmdate('c') . " flows: new code, starting again\n"); exit(0); } }
}
