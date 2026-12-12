<?php
/* 📜 Syslog receiver: routers, firewalls (OPNsense), switches, NAS boxes and access points send their log lines here
   (in the device: remote syslog server = this server, port 514, UDP or TCP).
   Listens on UDP 514 and TCP 514 (root only to open the port, then the web user 99) and understands
     RFC 5424  <PRI>1 2026-12-11T10:00:00Z host app pid msgid [data] message
     RFC 3164  <PRI>Dec 11 10:00:00 host tag[pid]: message   (and the many devices that send less than that)
   TCP: one line per message, or the "length space message" framing (RFC 6587).
   Writes data/syslog/YYYY-MM-DD.jsonl (one line per message, kept 14 days, private) and data/syslog-beat.json (alive + counts).
   Errors and worse (severity 0–3) go to the alert webhook as “log-error”, at most one a device every 5 minutes.
   At most 300 lines a minute from one device (a flood is counted, not kept). Ends itself when its code changes. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
require_once __DIR__ . '/../server/alerts-lib.php';

const SL_SEV = ['emerg', 'alert', 'crit', 'error', 'warning', 'notice', 'info', 'debug'];
const SL_FAC = ['kern', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news', 'uucp', 'cron', 'authpriv', 'ftp', 'ntp', 'audit', 'alert', 'clock',
  'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7'];
const SL_KEEP_DAYS = 14;
const SL_PER_MIN = 300;

// one message → ['sev' 0–7, 'fac', 'host', 'app', 'msg', 'ts' (when the device says, or null)]
function sl_parse(string $s): array {
  $s = rtrim($s, "\r\n\0"); $pri = 13;   // no <PRI> = user.notice (RFC 3164 § 4.3.3)
  if (preg_match('/^<(\d{1,3})>/', $s, $m)) { $pri = min(191, (int) $m[1]); $s = substr($s, strlen($m[0])); }
  $r = ['sev' => $pri % 8, 'fac' => SL_FAC[intdiv($pri, 8)] ?? 'local7', 'host' => '', 'app' => '', 'msg' => '', 'ts' => null];
  // RFC 5424
  if (preg_match('/^1 (\S+) (\S+) (\S+) (\S+) (\S+) (-|(?:\[(?:[^\]\\\\]|\\\\.)*\])+)\s?(.*)$/s', $s, $m)) {
    $r['ts'] = $m[1] !== '-' ? (strtotime($m[1]) ?: null) : null; $r['host'] = $m[2] !== '-' ? $m[2] : ''; $r['app'] = $m[3] !== '-' ? $m[3] : '';
    $msg = preg_replace('/^\xEF\xBB\xBF/', '', $m[7]); $r['msg'] = $m[6] !== '-' ? trim($m[6] . ' ' . $msg) : $msg; return $r;
  }
  // RFC 3164: “Mmm dd hh:mm:ss” (or an ISO time, which many devices send instead), then host, then tag[pid]:
  if (preg_match('/^([A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d|\d{4}-\d\d-\d\dT\S+)\s+/', $s, $m)) {
    $t = strtotime($m[1]); if ($t && $t > time() + 86400 * 2) $t = strtotime($m[1] . ' -1 year'); $r['ts'] = $t ?: null; $s = substr($s, strlen($m[0]));
    if (preg_match('/^([A-Za-z0-9._:\-]+)\s+(?=\S+?(?:\[\d+\])?:)/', $s, $h)) { $r['host'] = $h[1]; $s = substr($s, strlen($h[0])); }
  }
  if (preg_match('/^([A-Za-z0-9_.\/\-]{1,48})(?:\[(\d+)\])?:\s?/', $s, $m)) { $r['app'] = $m[1]; $s = substr($s, strlen($m[0])); }
  $r['msg'] = $s; return $r;
}

function sl_dir(): string { $d = pc_data() . '/syslog'; if (!is_dir($d)) @mkdir($d, 0750, true); return $d; }
function sl_names(): array { $n = []; foreach ((array) (jread('devices', ['devices' => []])['devices'] ?? []) as $d) if (!empty($d['ip'])) $n[$d['ip']] = ($d['name'] ?? '') ?: (($d['ptr'] ?? '') ?: ''); return $n; }
function sl_version(): string { $h = ''; foreach ([__FILE__, __DIR__ . '/../server/alerts-lib.php', __DIR__ . '/../server/common.php'] as $f) $h .= @filemtime($f) . ':' . @filesize($f) . ';'; return $h; }
function sl_prune(): void { foreach (glob(sl_dir() . '/*.jsonl') ?: [] as $f) if (preg_match('/(\d{4}-\d\d-\d\d)\.jsonl$/', $f, $m) && strtotime($m[1]) < time() - SL_KEEP_DAYS * 86400) @unlink($f); }

if (getenv('SYSLOG_TEST')) return;   // (a test loads the functions only)
$PORT = (int) (getenv('CRAFT_SYSLOG_PORT') ?: 514);   // (craft-net can move it, e.g. for a test beside the running one)
$udp = @stream_socket_server("udp://0.0.0.0:$PORT", $en, $es, STREAM_SERVER_BIND);
$tcp = @stream_socket_server("tcp://0.0.0.0:$PORT", $en2, $es2);
if (!$udp && !$tcp) { fwrite(STDERR, "syslog: cannot listen on $PORT: $es $es2\n"); sleep(60); exit(1); }
if (function_exists('posix_getuid') && posix_getuid() === 0) { posix_setgid(0); posix_setuid(99); }
fwrite(STDERR, gmdate('c') . ' syslog: listening on' . ($udp ? " UDP $PORT" : '') . ($tcp ? " TCP $PORT" : '') . ' as uid ' . (function_exists('posix_getuid') ? posix_getuid() : '?') . "\n");
if ($tcp) stream_set_blocking($tcp, false);
if ($udp) stream_set_blocking($udp, false);   // (read a burst at once; an empty read ends it)

$ver = sl_version(); $checked = 0; $rate = []; $alerted = []; $buf = []; $peers = []; $clients = []; $cbuf = [];
$names = sl_names(); $namesAt = time(); $count = []; $flood = []; $day = gmdate('Y-m-d');
$beat = function () use (&$count, &$flood, &$day, $udp, $tcp, &$clients) {
  jwrite('syslog-beat', ['at' => time(), 'udp' => (bool) $udp, 'tcp' => (bool) $tcp, 'tcpClients' => count($clients), 'day' => $day, 'today' => $count, 'flood' => $flood]);
};
$take = function (string $ip, string $raw) use (&$rate, &$alerted, &$buf, &$names, &$count, &$flood, &$day) {
  $now = time(); $min = intdiv($now, 60); if (($rate[$ip][0] ?? -1) !== $min) $rate[$ip] = [$min, 0];
  if (++$rate[$ip][1] > SL_PER_MIN) { $flood[$ip] = ($flood[$ip] ?? 0) + 1; return; }
  $p = sl_parse($raw); if (trim($p['msg']) === '' && $p['app'] === '') return;
  $e = ['at' => $now, 'ip' => $ip, 'name' => $names[$ip] ?? '', 'sev' => $p['sev'], 'fac' => $p['fac'], 'host' => mb_substr($p['host'], 0, 80), 'app' => mb_substr($p['app'], 0, 48), 'msg' => mb_substr($p['msg'], 0, 2000)];
  if ($p['ts'] && abs($p['ts'] - $now) > 120) $e['ts'] = $p['ts'];   // the device's own clock, only when it is off
  $buf[] = $e; $count[$ip] = ($count[$ip] ?? 0) + 1;
  if ($p['sev'] <= 3 && $now - ($alerted[$ip] ?? 0) >= 300) { $alerted[$ip] = $now;
    alerts_send([['at' => $now, 'key' => $ip, 'name' => $e['name'] ?: ($e['host'] ?: $ip), 'from' => null, 'to' => 'log-error', 'why' => SL_SEV[$p['sev']] . ': ' . ($e['app'] ? $e['app'] . ': ' : '') . mb_substr($e['msg'], 0, 240)]]); }
};
$flush = function () use (&$buf, &$day, &$count, &$flood) {
  if (!$buf) return; $d = gmdate('Y-m-d');
  if ($d !== $day) { $day = $d; $count = []; $flood = []; sl_prune(); }
  $lines = ''; foreach ($buf as $e) $lines .= json_encode($e, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . "\n";
  file_put_contents(sl_dir() . "/$day.jsonl", $lines, FILE_APPEND | LOCK_EX); $buf = [];
};
sl_prune(); $beat(); $lastFlush = microtime(true); $lastBeat = time();

while (true) {
  $r = array_values(array_filter(array_merge([$udp, $tcp], $clients))); $w = $e = null;
  if (@stream_select($r, $w, $e, 1) > 0) foreach ($r as $s) {
    if ($s === $udp) { for ($i = 0; $i < 200; $i++) { $pkt = @stream_socket_recvfrom($udp, 65535, 0, $peer); if ($pkt === false || $pkt === '') break;
        $take(trim(preg_replace('/:\d+$/', '', (string) $peer), '[]'), $pkt); } continue; }
    if ($s === $tcp) { $c = @stream_socket_accept($tcp, 0, $peer); if ($c && count($clients) < 64) { stream_set_blocking($c, false); $id = (int) $c; $clients[$id] = $c; $cbuf[$id] = '';
        $peers[$id] = trim(preg_replace('/:\d+$/', '', (string) $peer), '[]'); } elseif ($c) fclose($c); continue; }
    $id = (int) $s; $chunk = @fread($s, 65536);
    if ($chunk === '' || $chunk === false) { if (feof($s)) { fclose($s); unset($clients[$id], $cbuf[$id], $peers[$id]); } continue; }
    $cbuf[$id] .= $chunk;
    while ($cbuf[$id] !== '') {   // “123 <PRI>…” (octet counting) or one line each
      if (preg_match('/^(\d{1,6}) /', $cbuf[$id], $m)) { $n = (int) $m[1]; if (strlen($cbuf[$id]) < strlen($m[0]) + $n) break; $take($peers[$id], substr($cbuf[$id], strlen($m[0]), $n)); $cbuf[$id] = substr($cbuf[$id], strlen($m[0]) + $n); continue; }
      $nl = strpos($cbuf[$id], "\n"); if ($nl === false) { if (strlen($cbuf[$id]) > 65536) { $take($peers[$id], $cbuf[$id]); $cbuf[$id] = ''; } break; }
      $line = substr($cbuf[$id], 0, $nl); $cbuf[$id] = substr($cbuf[$id], $nl + 1); if (trim($line) !== '') $take($peers[$id], $line);
    }
  }
  if ($buf && (count($buf) >= 100 || microtime(true) - $lastFlush >= 1)) { $flush(); $lastFlush = microtime(true); }
  if (time() - $lastBeat >= 30) { $lastBeat = time(); $beat(); }
  if (time() - $namesAt >= 120) { $namesAt = time(); $names = sl_names(); }
  if (time() - $checked >= 20) { $checked = time(); clearstatcache(); if (sl_version() !== $ver) { $flush(); fwrite(STDERR, gmdate('c') . " syslog: new code, starting again\n"); exit(0); } }
}
