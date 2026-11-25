<?php
/* PluginsCraft's server calls (POST JSON { do, … } with the x-craft-token of a Craft login on this site).
   The Dynu updater's settings and runs: only the site's owner or an admin. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
header('Content-Type: application/json'); header('Cache-Control: no-store');
function out(int $c, $v): void { http_response_code($c); echo json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); exit; }
$j = json_decode((string) file_get_contents('php://input'), true); if (!is_array($j)) out(400, ['error' => 'A JSON call, please.']);
$who = craft_user((string) ($_SERVER['HTTP_X_CRAFT_TOKEN'] ?? ''));
if (!$who) out(401, ['error' => 'Log in with your Craft account on this site first (in any Craft app).', 'login' => true]);
if (!in_array($who['role'] ?? '', ['owner', 'admin'], true)) out(403, ['error' => 'Only the site’s owner or an admin may see or change this.']);
$do = (string) ($j['do'] ?? '');
switch ($do) {
  case 'dynu.state': {
    require_once __DIR__ . '/../tasks/dynu.php'; $s = dynu_settings();
    out(200, ['settings' => ['hostnames' => $s['hostnames'], 'every' => $s['every'], 'ipv6' => $s['ipv6'], 'on' => $s['on'], 'hasPassword' => $s['hash'] !== ''],
      'state' => jread('dynu-state', null), 'log' => array_slice(jread('dynu-log', []), 0, 40), 'worker' => jread('tasks-beat', null), 'task' => (jread('tasks', [])['dynu'] ?? null), 'now' => time(), 'own6' => own_ipv6()]);
  }
  case 'dynu.save': {
    require_once __DIR__ . '/../tasks/dynu.php'; $s = dynu_settings();
    $hosts = array_values(array_unique(array_filter(array_map(fn ($h) => strtolower(trim((string) $h, " .\t")), (array) ($j['hostnames'] ?? [])), fn ($h) => (bool) preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/', $h))));
    $s['hostnames'] = array_slice($hosts, 0, 50); $s['every'] = max(120, min(86400, (int) ($j['every'] ?? 300))); $s['ipv6'] = !empty($j['ipv6']); $s['on'] = !empty($j['on']);
    if (isset($j['hash']) && $j['hash'] !== '') { if (!preg_match('/^[a-f0-9]{64}$/', (string) $j['hash'])) out(400, ['error' => 'The password’s SHA-256 is not right.']); $s['hash'] = (string) $j['hash']; }
    if (!empty($j['forget'])) $s['hash'] = '';
    jwrite('dynu', $s); pc_log('dynu-log', ['settings' => 'changed by ' . ($who['name'] ?? '?'), 'hosts' => $s['hostnames'], 'ok' => true]);
    out(200, ['ok' => true]);
  }
  case 'dynu.check': { require_once __DIR__ . '/../tasks/dynu.php'; @set_time_limit(90); out(200, dynu_task(!empty($j['force']))); }
}
out(400, ['error' => 'No such call: ' . $do]);
