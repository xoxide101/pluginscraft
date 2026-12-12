<?php
/* 🔔 Alert actions: every change the alert log gets (down, unreachable, failing, up again, a shared address) is also sent to one
   webhook the owner sets, in the shape its service wants:
     ntfy (ntfy.sh or your own ntfy server)  → plain text, with a title and a priority
     Discord webhook                          → {content}
     Slack (or Mattermost / Rocket.Chat)      → {text}
     anything else (Home Assistant, n8n, your own script) → {source, text, events[]}
   Kept in data/alerts-settings.json (private: a webhook address can hold a key). Sent from the worker, 6 s at most, never twice for one change. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/maint-lib.php';

const ALERT_KINDS = ['down', 'unreachable', 'failing', 'up', 'shared', 'single', 'trap-error', 'trap-warning', 'trap-info', 'log-error'];
function alerts_settings(): array { $s = jread('alerts-settings', []); return ['url' => (string) ($s['url'] ?? ''), 'kinds' => array_values(array_intersect((array) ($s['kinds'] ?? ['down', 'failing', 'up', 'shared', 'trap-error', 'trap-warning']), ALERT_KINDS)), 'last' => $s['last'] ?? null]; }

function alerts_line(array $e): string {
  $w = ['down' => 'DOWN', 'unreachable' => 'unreachable (behind a down device)', 'failing' => 'FAILING', 'up' => 'up again', 'shared' => 'SHARED IP (two network cards)', 'single' => 'one network card again', 'trap-error' => 'ERROR (it says)', 'trap-warning' => 'warning (it says)', 'trap-info' => 'says', 'log-error' => 'logged an ERROR', 'maintenance' => 'in maintenance'][$e['to']] ?? (string) $e['to'];
  $who = (string) ($e['name'] ?? '') !== '' && ($e['name'] ?? '') !== ($e['key'] ?? '') ? "{$e['name']} ({$e['key']})" : (string) ($e['key'] ?? '?');
  return "$who: $w" . (!empty($e['why']) ? " — {$e['why']}" : '') . (!empty($e['macs']) ? ' — ' . implode(', ', (array) $e['macs']) : '');
}

// → [http code, said]; $force sends even when no kind matches (the test)
function alerts_send(array $events, bool $force = false): array {
  $s = alerts_settings(); if ($s['url'] === '') return [0, 'no webhook set'];
  $ev = $force ? $events : array_values(array_filter($events, fn ($e) => in_array($e['to'] ?? '', $s['kinds'], true) && !($e['to'] === 'up' && ($e['from'] ?? null) === null)));
  if (!$force) { $mn = maint_now(); if ($mn) $ev = array_values(array_filter($ev, fn ($e) => !maint_of((string) ($e['key'] ?? ''), $mn))); }   // 🛠 quiet in a maintenance window
  if (!$ev) return [0, 'nothing to send'];
  $text = implode("\n", array_map('alerts_line', $ev)); $bad = (bool) array_filter($ev, fn ($e) => in_array($e['to'] ?? '', ['down', 'shared', 'trap-error', 'log-error'], true));
  $title = count($ev) === 1 ? 'Network: ' . alerts_line($ev[0]) : 'Network: ' . count($ev) . ' changes';
  $u = $s['url']; $host = strtolower((string) parse_url($u, PHP_URL_HOST)); $hdr = ['User-Agent: PluginsCraft/1.0 (alerts)'];
  if (strpos($host, 'ntfy') !== false || preg_match('~/ntfy/~', $u)) { $body = $text; $hdr[] = 'Title: ' . mb_substr(preg_replace('/[\r\n]+/', ' ', $title), 0, 120); $hdr[] = 'Priority: ' . ($bad ? 'high' : 'default'); $hdr[] = 'Tags: ' . ($bad ? 'rotating_light' : 'white_check_mark'); $hdr[] = 'Content-Type: text/plain; charset=utf-8'; }
  elseif (preg_match('~(^|\.)discord(app)?\.com$~', $host)) { $body = json_encode(['content' => mb_substr("**$title**\n$text", 0, 1900)], JSON_UNESCAPED_UNICODE); $hdr[] = 'Content-Type: application/json'; }
  elseif (strpos($host, 'slack.com') !== false || preg_match('~/hooks/~', $u)) { $body = json_encode(['text' => "*$title*\n$text"], JSON_UNESCAPED_UNICODE); $hdr[] = 'Content-Type: application/json'; }
  else { $body = json_encode(['source' => 'NetCraft', 'title' => $title, 'text' => $text, 'events' => $ev], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); $hdr[] = 'Content-Type: application/json'; }
  $code = 0; $err = '';
  if (function_exists('curl_init')) { $h = curl_init($u); curl_setopt_array($h, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => $hdr, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4]);
    curl_exec($h); $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $err = curl_error($h); curl_close($h); }
  $said = $code >= 200 && $code < 300 ? 'sent' : ($code ? "the webhook said HTTP $code" : ($err ?: 'no answer'));
  $all = jread('alerts-settings', []); $all['last'] = ['at' => time(), 'code' => $code, 'said' => $said, 'n' => count($ev)]; jwrite('alerts-settings', $all);
  return [$code, $said];
}
