<?php
/* ✉✓ The mail chain test: proves an alert email ARRIVES, not only that it was sent.
     via 'trap'  : a real SNMP v2c trap (QNAP-style warning) to this server's trap listener → the alert actions that take
                   trap warnings → EmailCraft → the test inbox
     via 'alert' : one alert straight through one alert action (like its Test button) → EmailCraft → the test inbox
     via 'inbound': the test inbox sends a mail TO an address (an EmailCraft account of yours): the receiving side
   Each test carries a code word (CT-XXXXXX) in its subject; the test inbox (AgentMail) is searched for it.
   The key and the inbox: data/agentmail.local.php  →  <?php return ['key' => 'am_…', 'inbox' => 'name@agentmail.to'];
   (or the AGENTMAIL_API_KEY / AGENTMAIL_INBOX environment). The key never leaves this file: pages learn "set" or "missing".
   State: data/mailtest.json (the last 30 tests). Checked by tasks/mailtest.php while a test waits, and by mailtest.check. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';

const AM_BASE = 'https://api.agentmail.to/v0';
const MT_WAIT = 600;   // seconds a test waits for its mail before it is called late

function am_cfg(): array {
  $c = []; $f = pc_data() . '/agentmail.local.php';
  if (is_file($f)) { $x = (static function (string $p) { return include $p; })($f); if (is_array($x)) $c = $x; }
  $key = trim((string) ($c['key'] ?? '')); if ($key === '') $key = trim((string) getenv('AGENTMAIL_API_KEY'));
  $inbox = trim((string) ($c['inbox'] ?? '')); if ($inbox === '') $inbox = trim((string) getenv('AGENTMAIL_INBOX'));
  return ['key' => $key, 'inbox' => $inbox, 'file' => is_file($f)];
}

// → [http code, decoded JSON or null, words]
function am_call(string $method, string $path, ?array $body = null): array {
  $c = am_cfg(); if ($c['key'] === '') return [0, null, 'no AgentMail key yet (data/agentmail.local.php)'];
  $o = ['method' => $method, 'timeout' => 15, 'headers' => ['Authorization: Bearer ' . $c['key'], 'Accept: application/json']];
  if ($body !== null) { $o['body'] = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); $o['headers'][] = 'Content-Type: application/json'; }
  $r = http_req(AM_BASE . $path, $o); $j = json_decode((string) $r['body'], true); $code = (int) $r['code'];
  $msg = is_array($j) ? (string) ($j['message'] ?? ($j['error'] ?? '')) : '';
  $said = $code === 0 ? 'AgentMail did not answer (network?)'
    : ($code === 401 || $code === 403 ? "AgentMail refused the key (HTTP $code): a new key, or one with message_read and message_send for this inbox"
    : ($code === 404 ? 'AgentMail does not know that inbox (check the inbox in data/agentmail.local.php)'
    : ($code >= 300 ? "AgentMail said HTTP $code" . ($msg !== '' ? ': ' . mb_substr($msg, 0, 160) : '') : 'ok')));
  return [$code, is_array($j) ? $j : null, $said];
}

function mt_state(): array { $s = jread('mailtest', ['tests' => []]); return is_array($s) && isset($s['tests']) ? $s : ['tests' => []]; }
function mt_save(array $s): void { $s['tests'] = array_slice(array_values($s['tests']), -30); jwrite('mailtest', $s); }

// the alert actions that would carry a test to the test inbox (email actions with the inbox among their To)
function mt_routes(string $inbox): array {
  require_once __DIR__ . '/alerts-lib.php';
  $out = [];
  foreach (alerts_actions() as $a) {
    if (($a['type'] ?? '') !== 'email') continue;
    $to = array_map('strtolower', array_map('trim', (array) (($a['email'] ?? [])['to'] ?? [])));
    $out[] = ['id' => (string) ($a['id'] ?? ''), 'name' => (string) ($a['name'] ?? ''), 'on' => !empty($a['on']),
      'toInbox' => $inbox !== '' && in_array(strtolower($inbox), $to, true), 'trapWarning' => in_array('trap-warning', (array) ($a['kinds'] ?? []), true),
      'devices' => count((array) ($a['keys'] ?? []))];
  }
  return $out;
}

// a v2c trap packet: QNAP's "warning" trap OID, with the words as its text (traps.php reads it as a warning with these words)
function mt_trap_packet(string $community, string $words): string {
  $vb = function (string $oid, string $val): string { return ni_tlv(0x30, ni_oid($oid) . $val); };
  $vars = $vb('1.3.6.1.2.1.1.3.0', ni_tlv(0x43, "\x00"))                                        // sysUpTime.0 = 0
    . $vb('1.3.6.1.6.3.1.1.4.1.0', ni_oid('1.3.6.1.4.1.55062.1.12.2.2'))                     // snmpTrapOID.0 = QNAP warning
    . $vb('1.3.6.1.4.1.55062.1.12.3.0', ni_tlv(0x04, $words));                               // the text
  $pdu = ni_tlv(0xA7, ni_int(random_int(1, 2000000000)) . ni_int(0) . ni_int(0) . ni_tlv(0x30, $vars));
  return ni_tlv(0x30, ni_int(1) . ni_tlv(0x04, $community) . $pdu);
}

// start a test → the test record (or ['error' => …])
function mt_start(string $via, string $action = '', string $to = ''): array {
  $c = am_cfg(); if ($c['key'] === '' || $c['inbox'] === '') return ['error' => 'The test inbox is not set up: data/agentmail.local.php needs the key and the inbox.'];
  $token = 'CT-' . strtoupper(bin2hex(random_bytes(3))); $now = time();
  $t = ['id' => $token, 'via' => $via, 'started' => $now, 'status' => 'waiting', 'sent' => '', 'arrived' => null];
  if ($via === 'trap') {
    require_once __DIR__ . '/../tasks/netinfo.php';
    $port = (int) (getenv('CRAFT_TRAPS_PORT') ?: 162);
    $words = "Craft mail test $token (a test trap from the Alert Center)";
    $sock = @stream_socket_client("udp://127.0.0.1:$port", $en, $es, 3);
    if (!$sock) return ['error' => "Could not open UDP to the trap listener on port $port: $es"];
    $n = @fwrite($sock, mt_trap_packet('public', $words)); fclose($sock);
    if (!$n) return ['error' => 'The trap could not be sent.'];
    $routes = array_filter(mt_routes($c['inbox']), fn ($r) => $r['on'] && $r['toInbox'] && $r['trapWarning'] && !$r['devices']);
    $t['sent'] = "SNMP v2c trap sent to the listener (UDP $port)" . ($routes ? '' : ' · ⚠ no alert action is on, takes “trap warning” for every device, and mails the test inbox: the mail cannot come');
  } elseif ($via === 'alert') {
    require_once __DIR__ . '/alerts-lib.php';
    if ($action === '') return ['error' => 'Choose the alert action to test.'];
    [$code, $said] = alerts_send([['at' => $now, 'key' => 'mailtest', 'name' => "Craft mail test $token", 'from' => 'down', 'to' => 'up', 'why' => 'a test of the whole mail chain from the Alert Center']], true, $action);
    $t['sent'] = "alert action: $said"; if ($code < 200 || $code >= 300) { $t['status'] = 'failed'; }
  } elseif ($via === 'inbound') {
    $to = trim($to); if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return ['error' => 'Give the address the test inbox sends to (one of your EmailCraft accounts).'];
    [$code, $j, $said] = am_call('POST', '/inboxes/' . rawurlencode($c['inbox']) . '/messages/send',
      ['to' => [$to], 'subject' => "Craft mail test $token (inbound)", 'text' => "A test mail from the Craft test inbox.\nIf you read this in EmailCraft, receiving works.\nCode: $token"]);
    $t['to'] = $to; $t['sent'] = $code >= 200 && $code < 300 ? "sent from the test inbox to $to: look for $token in EmailCraft" : $said;
    $t['status'] = $code >= 200 && $code < 300 ? 'sent' : 'failed';
  } else return ['error' => 'Unknown test.'];
  $s = mt_state(); $s['tests'][] = $t; mt_save($s);
  return $t;
}

// look for the waiting tests' mails in the test inbox → how many changed
function mt_check(): int {
  $s = mt_state(); $c = am_cfg(); $n = 0; $now = time();
  foreach ($s['tests'] as &$t) {
    if (($t['status'] ?? '') !== 'waiting') continue;
    if ($c['key'] === '' || $c['inbox'] === '') { $t['status'] = 'failed'; $t['sent'] .= ' · the test inbox is not set up'; $n++; continue; }
    [$code, $j, $said] = am_call('GET', '/inboxes/' . rawurlencode($c['inbox']) . '/messages?limit=5&include_spam=true&subject=' . rawurlencode($t['id']));
    if ($code >= 200 && $code < 300 && !empty($j['messages'])) {
      $m = $j['messages'][0]; $at = strtotime((string) ($m['timestamp'] ?? ($m['created_at'] ?? ''))) ?: $now;
      $spam = in_array('spam', (array) ($m['labels'] ?? []), true);
      $t['status'] = 'arrived'; $t['arrived'] = ['at' => $at, 'secs' => max(0, $at - (int) $t['started']), 'from' => mb_substr((string) ($m['from'] ?? ''), 0, 120),
        'subject' => mb_substr((string) ($m['subject'] ?? ''), 0, 180), 'spam' => $spam]; $n++;
    } elseif ($code !== 0 && ($code < 200 || $code >= 300)) { $t['check'] = $said; }
    elseif ($now - (int) $t['started'] > MT_WAIT) { $t['status'] = 'late'; $n++; }
  }
  unset($t); if ($n || array_filter($s['tests'], fn ($t) => isset($t['check']))) mt_save($s);
  return $n;
}

// for the page: never the key
function mt_public(): array {
  $c = am_cfg(); $s = mt_state();
  return ['key' => $c['key'] !== '' ? 'set' : 'missing', 'inbox' => $c['inbox'], 'file' => $c['file'],
    'routes' => mt_routes($c['inbox']), 'tests' => array_reverse($s['tests'])];
}
