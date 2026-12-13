<?php
/* 🔔 Alert actions (WhatsUp-style alert policies): a list of actions, each one
     a webhook  → ntfy (title + priority), Discord {content}, Slack / Mattermost {text}, anything else {source, title, text, events[]}
     an email   → through EmailCraft's queue, from one of the owner's EmailCraft accounts (server/alert-mail.php hands it over)
   Each action has: which kinds it is for, all devices or chosen ones, when (at once, or only when a problem is still open after
   N minutes: escalation), and repeat (every N minutes while the problem is open and nobody acknowledged it).
   Open problems (a device down or failing) are kept in data/alert-state.json; "acknowledge" stops the repeats and escalations
   for that problem until it is over. Quiet in a maintenance window. data/alerts-settings.json is private (webhooks hold keys). */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/maint-lib.php';

const ALERT_KINDS = ['down', 'unreachable', 'failing', 'up', 'shared', 'single', 'trap-error', 'trap-warning', 'trap-info', 'log-error', 'config-changed'];
const ALERT_OPEN = ['down', 'failing'];   // the kinds that stay open as a problem until the device is well again
const ALERT_DEFAULT_KINDS = ['down', 'failing', 'up', 'shared', 'trap-error', 'trap-warning', 'config-changed'];

// the actions, with the old single webhook (before 2026-12-12) turned into the first one
function alerts_actions(): array {
  $s = jread('alerts-settings', []);
  if (!isset($s['actions'])) return !empty($s['url']) ? [['id' => 'w1', 'name' => (string) parse_url((string) $s['url'], PHP_URL_HOST), 'on' => true, 'type' => 'webhook', 'url' => (string) $s['url'],
    'kinds' => array_values(array_intersect((array) ($s['kinds'] ?? ALERT_DEFAULT_KINDS), ALERT_KINDS)), 'keys' => [], 'delay' => 0, 'repeat' => 0]] : [];
  return array_values(array_filter((array) $s['actions'], 'is_array'));
}

function alerts_word(string $to): string {
  return ['down' => 'DOWN', 'unreachable' => 'unreachable (behind a down device)', 'failing' => 'FAILING', 'up' => 'up again', 'shared' => 'SHARED IP (two network cards)', 'single' => 'one network card again',
    'trap-error' => 'ERROR (it says)', 'trap-warning' => 'warning (it says)', 'trap-info' => 'says', 'log-error' => 'logged an ERROR', 'config-changed' => 'its settings CHANGED', 'maintenance' => 'in maintenance'][$to] ?? $to;
}
function alerts_line(array $e): string {
  $who = (string) ($e['name'] ?? '') !== '' && ($e['name'] ?? '') !== ($e['key'] ?? '') ? "{$e['name']} ({$e['key']})" : (string) ($e['key'] ?? '?');
  return "$who: " . (!empty($e['still']) ? 'still ' : '') . alerts_word((string) ($e['to'] ?? '')) . (!empty($e['still']) ? ' after ' . alerts_for((int) $e['still']) : '')
    . (!empty($e['why']) ? " — {$e['why']}" : '') . (!empty($e['macs']) ? ' — ' . implode(', ', (array) $e['macs']) : '');
}
function alerts_for(int $s): string { $m = intdiv($s, 60); return $m < 60 ? "$m min" : ($m < 2880 ? intdiv($m, 60) . ' h ' . ($m % 60) . ' min' : intdiv($m, 1440) . ' days'); }

// does this action take this event? (kind, device; 'up' only after something was wrong)
function alerts_takes(array $a, array $e): bool {
  if (empty($a['on'])) return false;
  $to = (string) ($e['to'] ?? ''); if (!in_array($to, (array) ($a['kinds'] ?? []), true)) return false;
  if ($to === 'up' && ($e['from'] ?? null) === null) return false;
  $keys = (array) ($a['keys'] ?? []); return !$keys || in_array((string) ($e['key'] ?? ''), $keys, true);
}

// one action, these events → [http code (202 = an email queued), said]
function alerts_do(array $a, array $ev): array {
  $text = implode("\n", array_map('alerts_line', $ev)); $bad = (bool) array_filter($ev, fn ($e) => in_array($e['to'] ?? '', ['down', 'shared', 'trap-error', 'log-error', 'failing'], true));
  $title = count($ev) === 1 ? 'Network: ' . alerts_line($ev[0]) : 'Network: ' . count($ev) . ' changes';
  if (($a['type'] ?? '') === 'email') {   // → data/alert-mail/, one file a mail (the craft-tasks worker hands it to EmailCraft's queue within half a minute)
    $m = (array) ($a['email'] ?? []); if (empty($m['owner']) || empty($m['acct']) || empty($m['to'])) return [0, 'the email action is not finished (account, to)'];
    $d = pc_data() . '/alert-mail'; if (!is_dir($d)) @mkdir($d, 0775, true);
    $f = $d . '/' . sprintf('%.6f', microtime(true)) . '-' . bin2hex(random_bytes(3)) . '.json';
    $ok = @file_put_contents($f, json_encode(['owner' => (string) $m['owner'], 'acct' => (string) $m['acct'], 'to' => array_values((array) $m['to']), 'action' => (string) ($a['id'] ?? ''),
      'subject' => mb_substr(preg_replace('/[\r\n]+/', ' ', $title), 0, 180), 'text' => $text . "\n\n— NetCraft (alert action “" . ($a['name'] ?? '') . "”)", 'at' => time()], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $ok ? [202, 'handed to EmailCraft’s queue'] : [0, 'could not write the mail to data/alert-mail'];
  }
  $u = (string) ($a['url'] ?? ''); if ($u === '') return [0, 'no webhook address'];
  $host = strtolower((string) parse_url($u, PHP_URL_HOST)); $hdr = ['User-Agent: PluginsCraft/1.0 (alerts)'];
  if (strpos($host, 'ntfy') !== false || preg_match('~/ntfy/~', $u)) { $body = $text; $hdr[] = 'Title: ' . mb_substr(preg_replace('/[\r\n]+/', ' ', $title), 0, 120); $hdr[] = 'Priority: ' . ($bad ? 'high' : 'default'); $hdr[] = 'Tags: ' . ($bad ? 'rotating_light' : 'white_check_mark'); $hdr[] = 'Content-Type: text/plain; charset=utf-8'; }
  elseif (preg_match('~(^|\.)discord(app)?\.com$~', $host)) { $body = json_encode(['content' => mb_substr("**$title**\n$text", 0, 1900)], JSON_UNESCAPED_UNICODE); $hdr[] = 'Content-Type: application/json'; }
  elseif (strpos($host, 'slack.com') !== false || preg_match('~/hooks/~', $u)) { $body = json_encode(['text' => "*$title*\n$text"], JSON_UNESCAPED_UNICODE); $hdr[] = 'Content-Type: application/json'; }
  else { $body = json_encode(['source' => 'NetCraft', 'title' => $title, 'text' => $text, 'events' => $ev], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); $hdr[] = 'Content-Type: application/json'; }
  $code = 0; $err = '';
  if (function_exists('curl_init')) { $h = curl_init($u); curl_setopt_array($h, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => $hdr, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4]);
    curl_exec($h); $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $err = curl_error($h); curl_close($h); }
  return [$code, $code >= 200 && $code < 300 ? 'sent' : ($code ? "the webhook said HTTP $code" : ($err ?: 'no answer'))];
}
function alerts_note(string $id, int $code, string $said, int $n): void {   // the last send of each action, for the page
  $all = jread('alerts-settings', []); $all['lastBy'][$id] = ['at' => time(), 'code' => $code, 'said' => $said, 'n' => $n]; jwrite('alerts-settings', $all);
}

// the changes as they happen → every action that sends at once. $force: a test of one action (its id in $only)
function alerts_send(array $events, bool $force = false, string $only = ''): array {
  $acts = alerts_actions(); if (!$acts) return [0, 'no alert action set'];
  if (!$force) { $mn = maint_now(); if ($mn) $events = array_values(array_filter($events, fn ($e) => !maint_of((string) ($e['key'] ?? ''), $mn))); }   // 🛠 quiet in a maintenance window
  $res = [0, $force ? 'no such action' : 'nothing to send'];
  foreach ($acts as $a) {
    if ($force) { if (($a['id'] ?? '') !== $only) continue; $ev = $events; }
    else { if ((int) ($a['delay'] ?? 0) > 0) continue; $ev = array_values(array_filter($events, fn ($e) => alerts_takes($a, $e))); }   // (the escalations: alerts_tick)
    if (!$ev) continue;
    $res = alerts_do($a, $ev); alerts_note((string) ($a['id'] ?? ''), $res[0], $res[1], count($ev));
  }
  return $res;
}

// every minute (tasks/status.php), once the states are known: the open problems, their repeats and escalations.
// $devs: each watched device's status (state, name). → what was sent, in words
function alerts_tick(array $devs, int $now): array {
  $S = jread('alert-state', ['open' => []]); $open = (array) ($S['open'] ?? []); $acts = alerts_actions(); $said = [];
  foreach ($devs as $k => $o) { $k = (string) $k; $st = (string) ($o['state'] ?? '');
    if (in_array($st, ALERT_OPEN, true)) {
      if (!isset($open[$k]) || $open[$k]['kind'] !== $st) $open[$k] = ['kind' => $st, 'since' => $now, 'sent' => [], 'ack' => null];
      $open[$k]['name'] = (string) ($o['name'] ?? $k);
      // (an action that sends at once sent it already, with the change: its repeats count from there)
      foreach ($acts as $a) if ((int) ($a['delay'] ?? 0) === 0 && alerts_takes($a, ['to' => $st, 'key' => $k]) && !isset($open[$k]['sent'][$a['id']])) $open[$k]['sent'][$a['id']] = ['at' => $open[$k]['since'], 'n' => 1];
    } else unset($open[$k]);   // well again (or in maintenance): the problem is over, and so is its acknowledgement
  }
  foreach (array_keys($open) as $k) if (!isset($devs[$k])) unset($open[$k]);   // (no longer watched)
  foreach ($open as $k => &$p) { if (!empty($p['ack'])) continue;
    $e = ['at' => $now, 'key' => $k, 'name' => $p['name'], 'to' => $p['kind'], 'still' => $now - (int) $p['since']];
    foreach ($acts as $a) { $id = (string) ($a['id'] ?? ''); if (!alerts_takes($a, $e)) continue;
      $d = (int) ($a['delay'] ?? 0); $r = (int) ($a['repeat'] ?? 0); $s = $p['sent'][$id] ?? null;
      $due = !$s ? ($d > 0 && $now - (int) $p['since'] >= $d * 60) : ($r > 0 && (int) $s['n'] <= max(1, (int) ($a['times'] ?? 10)) && $now - (int) $s['at'] >= $r * 60);
      if (!$due) continue;
      [$c, $w] = alerts_do($a, [$e]); alerts_note($id, $c, $w, 1);
      $p['sent'][$id] = ['at' => $now, 'n' => (int) ($s['n'] ?? 0) + 1];
      $said[] = ($s ? 'reminder' : 'escalation') . ' to ' . ($a['name'] ?? $id) . ': ' . $p['name']; }
  } unset($p);
  $S['open'] = $open; jwrite('alert-state', $S);
  return $said;
}
