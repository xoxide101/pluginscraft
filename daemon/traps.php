<?php
/* 📨 SNMP trap receiver: devices that send traps (a QNAP: Control Panel › SNMP › trap address = this server) tell us at once
   what happened, instead of waiting for the next 5-minute read.
   Listens on UDP 162 (needs root for the port only: it drops to the web user 99 right after) and understands
     SNMP v1 traps, v2c traps and informs (an inform gets its answer), v3 without privacy (an encrypted v3 trap is logged as such);
     a QNAP's own messages (its MIB: Info / Warn / Error with text), and the standard ones (cold start, link down / up, bad login).
   Writes data/traps.json (private, last 300) — read by status.events (the Alerts window) and network.summary (agents) —
   and sends warnings and errors to the alert webhook. At most 30 a minute from one device (a flood is counted, not logged).
   Ends itself when its code changes; the container starts it again. */
declare(strict_types=1);
require_once __DIR__ . '/../tasks/netinfo.php';      // (the BER reader, jread / jwrite)
require_once __DIR__ . '/../server/alerts-lib.php';

const TRAP_STD = ['1.3.6.1.6.3.1.1.5.1' => ['info', 'started (cold start)'], '1.3.6.1.6.3.1.1.5.2' => ['info', 'restarted its SNMP (warm start)'],
  '1.3.6.1.6.3.1.1.5.3' => ['warning', 'a network port went down'], '1.3.6.1.6.3.1.1.5.4' => ['info', 'a network port came up'],
  '1.3.6.1.6.3.1.1.5.5' => ['warning', 'someone used a wrong SNMP community or user']];
const TRAP_SKIP = ['1.3.6.1.2.1.1.3.0', '1.3.6.1.6.3.1.1.4.1.0', '1.3.6.1.6.3.1.1.4.3.0', '1.3.6.1.6.3.18.1.3.0', '1.3.6.1.6.3.18.1.4.0'];

// one packet → ['v', 'oid', 'vars' => [[oid, value]], 'inform' => answer packet or null] or null
function trap_parse(string $pkt): ?array {
  $top = ni_read($pkt, 0); if (!$top || $top[0] !== 0x30) return null; $m = ni_seq($top[1]); if (count($m) < 3 || $m[0][0] !== 0x02) return null;
  $ver = (int) ni_value(0x02, $m[0][1]);
  if ($ver === 3) {
    if (count($m) < 4) return null; $h = ni_seq($m[1][1]); $flags = isset($h[2]) ? ord($h[2][1][0] ?? "\0") : 0;
    if ($flags & 2 || $m[3][0] !== 0x30) return ['v' => 3, 'oid' => '', 'vars' => [], 'locked' => true];
    $sc = ni_seq($m[3][1]); if (count($sc) < 3) return null; $pdu = $sc[2];
  } else $pdu = $m[2];
  $p = ni_seq($pdu[1]); $vars = [];
  if ($pdu[0] === 0xA4 && count($p) >= 6) {   // v1: enterprise, agent, generic, specific, time, vars
    $gen = (int) ni_value(0x02, $p[2][1]); $ent = ni_oidstr($p[0][1]);
    foreach (ni_seq($p[5][1]) as $vb) { $x = ni_seq($vb[1]); if (count($x) === 2) $vars[] = [ni_oidstr($x[0][1]), ni_value($x[1][0], $x[1][1])]; }
    return ['v' => 1, 'oid' => $gen === 6 ? "$ent.0." . (int) ni_value(0x02, $p[3][1]) : '1.3.6.1.6.3.1.1.5.' . ($gen + 1), 'vars' => $vars, 'agent' => ni_value(0x40, $p[1][1])];
  }
  if (!in_array($pdu[0], [0xA7, 0xA6], true) || count($p) < 4) return null;
  $oid = ''; foreach (ni_seq($p[3][1]) as $vb) { $x = ni_seq($vb[1]); if (count($x) !== 2) continue; $o = ni_oidstr($x[0][1]); $v = ni_value($x[1][0], $x[1][1]);
    if ($o === '1.3.6.1.6.3.1.1.4.1.0') $oid = (string) $v; else $vars[] = [$o, $v]; }
  // an inform wants its answer: the same message back as a Response (v2c; v3 informs are left unanswered)
  $ans = null; if ($pdu[0] === 0xA6 && $ver < 3) { $ans = $pkt; $at = strlen($pkt) - strlen($top[1]) + $m[1][2]; if (($ans[$at] ?? '') === chr(0xA6)) $ans[$at] = chr(0xA2); else $ans = null; }
  return ['v' => $ver === 3 ? 3 : ($ver === 1 ? 2 : 1), 'oid' => $oid, 'vars' => $vars, 'inform' => $ans];
}

// → [level, words]
function trap_words(array $t): array {
  if (!empty($t['locked'])) return ['warning', 'sent an encrypted SNMP v3 trap (turn privacy off for this receiver, or it can’t be read)'];
  $o = $t['oid']; $text = '';
  foreach ($t['vars'] as [$k, $v]) if (!in_array($k, TRAP_SKIP, true) && is_string($v) && trim($v) !== '' && !preg_match('/^[0-9a-f]+$/', $v)) $text .= ($text ? ' · ' : '') . trim($v);
  // a QNAP: …55062.1.12.2.{1 info, 2 warn, 4 error}; the older tree …24681.1.10.{1,2,4} (both seen as the trap OID, or as enterprise.0.N in v1)
  if (preg_match('~^1\.3\.6\.1\.4\.1\.(?:55062\.1\.12\.2|24681\.1\.10)(?:\.0)?\.(\d+)$~', $o, $mm)) return [[1 => 'info', 2 => 'warning', 4 => 'error'][(int) $mm[1]] ?? 'info', $text ?: 'said something (no text)'];
  if (isset(TRAP_STD[$o])) { [$lv, $w] = TRAP_STD[$o]; return [$lv, $w . ($text ? " · $text" : '')]; }
  return ['info', ($text ?: 'a trap') . " ($o)"];
}

function trap_version(): string { $h = ''; foreach ([__FILE__, __DIR__ . '/../tasks/netinfo.php', __DIR__ . '/../server/alerts-lib.php', __DIR__ . '/../server/common.php'] as $f) $h .= @filemtime($f) . ':' . @filesize($f) . ';'; return $h; }

if (getenv('TRAPS_TEST')) return;   // (a test loads the functions only)
$PORT = (int) (getenv('CRAFT_TRAPS_PORT') ?: 162);
$sock = @stream_socket_server("udp://0.0.0.0:$PORT", $en, $es, STREAM_SERVER_BIND);
if (!$sock) { fwrite(STDERR, "traps: cannot listen on UDP $PORT: $es\n"); sleep(60); exit(1); }
if (function_exists('posix_getuid') && posix_getuid() === 0) { posix_setgid(0); posix_setuid(99); }   // the port is ours: on as the web user
fwrite(STDERR, gmdate('c') . " traps: listening on UDP $PORT as uid " . (function_exists('posix_getuid') ? posix_getuid() : '?') . "\n");
$ver = trap_version(); $checked = time(); $rate = [];
while (true) {
  $r = [$sock]; $w = $e = null;
  if (@stream_select($r, $w, $e, 30) > 0) {
    $pkt = stream_socket_recvfrom($sock, 65535, 0, $peer);
    $ip = preg_replace('/:\d+$/', '', (string) $peer); $ip = trim($ip, '[]');
    if ($pkt !== '' && $pkt !== false && ($t = trap_parse($pkt))) {
      if (!empty($t['inform'])) @stream_socket_sendto($sock, $t['inform'], 0, (string) $peer);
      $min = intdiv(time(), 60); $rate = array_filter($rate, fn ($x) => $x[0] === $min); $rate[$ip] = [$min, ($rate[$ip][1] ?? 0) + 1];
      if ($rate[$ip][1] <= 30) {
        [$lv, $words] = trap_words($t); $now = time();
        $dev = jread('devices', ['devices' => []])['devices'] ?? []; $name = $ip;
        foreach ($dev as $k => $d) if (($d['ip'] ?? '') === $ip) { $name = ($d['name'] ?? '') ?: (($d['ptr'] ?? '') ?: $ip); break; }
        $ev = ['at' => $now, 'key' => $ip, 'name' => $name, 'from' => null, 'to' => "trap-$lv", 'why' => mb_substr($words, 0, 300), 'snmp' => 'v' . ($t['v'] === 2 ? '2c' : $t['v']), 'oid' => $t['oid']];
        $log = jread('traps', []); $log = array_slice(array_merge(is_array($log) ? $log : [], [$ev]), -300); jwrite('traps', $log);
        alerts_send([$ev]);
      }
    }
  }
  if (time() - $checked >= 20) { $checked = time(); clearstatcache(); if (trap_version() !== $ver) { fwrite(STDERR, gmdate('c') . " traps: new code, starting again\n"); exit(0); } }
}
