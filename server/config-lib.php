<?php
/* 🗄 Config backup (NetCraft, WhatsUp Gold's configuration management): an SSH login in the vault (🔑 Logins) can say what
   kind of device it is (Linux / OpenWrt / Proxmox, MikroTik, Cisco-like, VyOS / EdgeRouter, Junos, FortiGate). Once a day
   the probe prints that device's settings with one fixed, read-only command (daemon/netcraft-probe.mjs /sshconfig), and
   a copy is kept here only when it changed: data/configs/<login>/<time>.txt, 60 copies a login, with index.json.
   A change is an alert (config-changed) and a line in the hardware change log. Backups hold secrets (Wi-Fi keys, hashes):
   pages see them masked; only "Show secrets" by the owner or an admin gives the whole text. data/ is closed to the web. */
declare(strict_types=1);
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/vault-lib.php';

const CONFIG_KINDS = ['linux' => 'Linux, OpenWrt, Proxmox (settings files, read-only)', 'mikrotik' => 'MikroTik RouterOS (/export)', 'cisco' => 'Cisco and look-alikes (show running-config)',
  'vyos' => 'VyOS / EdgeRouter (show configuration commands)', 'junos' => 'Juniper Junos (show configuration)', 'fortigate' => 'FortiGate (show)'];
const CONFIG_KEEP = 60;

function config_dir(string $id): string { $d = pc_data() . '/configs/' . preg_replace('/[^a-z0-9]/', '', $id); if (!is_dir($d)) @mkdir($d, 0770, true); return $d; }
function config_index(string $id): array { $f = config_dir($id) . '/index.json'; $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null; return is_array($j) ? $j : []; }
// the lines that change on every print without any setting changing (dates, uptime-like counters): left out of the comparison
function config_norm(string $t): string {
  $t = str_replace("\r", '', $t);
  $t = preg_replace('/^(# \w{3}\/\d\d\/\d{4} .* by RouterOS.*|# \d{4}-\d\d-\d\d \d\d:\d\d:\d\d by RouterOS.*|! Last configuration change at.*|! NVRAM config last updated.*|ntp clock-period.*|## Last commit:.*|#config-version=.*|#conf_file_ver=.*|Building configuration\.\.\.|Current configuration : \d+ bytes)$/m', '', $t);
  return trim(preg_replace("/\n{3,}/", "\n\n", $t));
}
// a value after a secret-sounding word, masked for pages
function config_mask(string $t): string {
  return (string) preg_replace('/((?:password|passwd|secret|psk|passphrase|community|token|pre-shared-key|private-key|auth-key|wpa-psk|(?<![a-z])key)[\w-]*["\']?(?:\s*[=:]\s*|\s+)["\']?)([^\s"\';,]{2,})/i', '$1••••••', $t);
}
// how many lines came and went between two prints (as sets of lines with counts)
function config_delta(string $a, string $b): array {
  $ca = array_count_values(explode("\n", $a)); $cb = array_count_values(explode("\n", $b)); $add = 0; $del = 0;
  foreach ($cb as $l => $n) $add += max(0, $n - ($ca[$l] ?? 0)); foreach ($ca as $l => $n) $del += max(0, $n - ($cb[$l] ?? 0));
  return [$add, $del];
}
// print one login's device now; keep it when it changed → ['ok', 'said', 'changed']
function config_run(string $id, string $by): array {
  $E = vault_all(); $e = $E[$id] ?? null; if (!$e) return ['ok' => false, 'said' => 'No such login'];
  $kind = (string) ($e['config'] ?? ''); if ($e['kind'] !== 'ssh' || !isset(CONFIG_KINDS[$kind])) return ['ok' => false, 'said' => 'This login has no config backup set (an SSH login, with the kind of device)'];
  if (!vault_private_host((string) $e['address'])) return ['ok' => false, 'said' => 'Only a private address'];
  $changed = false;
  try {
    $s = vault_dec((string) ($e['secret'] ?? '')); if ($s === '') throw new RuntimeException('No password or key in the vault for this login');
    $a = preg_replace('~^ssh://~i', '', trim((string) $e['address'])); $port = 22;
    if (preg_match('~^(.+):(\d{1,5})$~', $a, $m) && strpos($m[1], ':') === false) { $a = $m[1]; $port = (int) $m[2]; }
    if (str_contains($a, '@')) $a = substr($a, strrpos($a, '@') + 1);
    $ip = filter_var($a, FILTER_VALIDATE_IP) ? $a : gethostbyname($a); if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) throw new RuntimeException("Cannot find $a");
    $r = probe_post('/sshconfig', ['host' => $ip, 'port' => $port, 'user' => (string) $e['user'], 'secret' => $s, 'profile' => $kind], 100); $s = '';
    if (empty($r['ok'])) throw new RuntimeException('SSH: ' . (string) ($r['error'] ?? 'no answer'));
    $text = str_replace("\r", '', (string) ($r['text'] ?? '')); $text = preg_replace('/\n?@@end\s*$/', '', $text);
    if (trim($text) === '') throw new RuntimeException('The device printed nothing (does this user may read its settings?)');
    $norm = config_norm($text); $hash = substr(hash('sha256', $norm), 0, 16); $I = config_index($id); $last = $I[0] ?? null; $now = time();
    if ($last && $last['hash'] === $hash) { $said = 'no change since ' . gmdate('Y-m-d', (int) $last['at']); $I[0]['seen'] = $now; }
    else {
      $d = config_dir($id); file_put_contents("$d/$now.txt", $text, LOCK_EX); @chmod("$d/$now.txt", 0660);
      [$add, $del] = $last && is_file("$d/{$last['at']}.txt") ? config_delta(config_norm((string) file_get_contents("$d/{$last['at']}.txt")), $norm) : [substr_count($norm, "\n") + 1, 0];
      array_unshift($I, ['at' => $now, 'seen' => $now, 'hash' => $hash, 'bytes' => strlen($text), 'lines' => substr_count($norm, "\n") + 1, 'added' => $add, 'removed' => $del, 'by' => $by]);
      foreach (array_slice($I, CONFIG_KEEP) as $old) @unlink("$d/{$old['at']}.txt"); $I = array_slice($I, 0, CONFIG_KEEP);
      $changed = (bool) $last; $said = $last ? "changed: +$add −$del lines" : 'first copy kept (' . (substr_count($norm, "\n") + 1) . ' lines)';
      if ($changed) {   // the change log beside the hardware changes, and an alert
        $keys = $e['devices'] ?: [vault_host_key($e)]; $C = jread('inventory-changes', []);
        foreach ($keys as $k) $C[$k] = array_slice(array_merge([['at' => $now, 'what' => 'Configuration · ' . ($e['label'] ?? $id), 'from' => gmdate('Y-m-d H:i', (int) $last['at']), 'to' => "+$add −$del lines", 'by' => 'config']], (array) ($C[$k] ?? [])), 0, 60);
        jwrite('inventory-changes', $C);
        if (is_file(__DIR__ . '/alerts-lib.php')) { require_once __DIR__ . '/alerts-lib.php';
          try { alerts_send([['at' => $now, 'key' => (string) $keys[0], 'name' => (string) ($e['label'] ?? $keys[0]), 'from' => null, 'to' => 'config-changed', 'why' => "+$add −$del lines (Config backups shows what)"]]); } catch (Throwable $t) { /* an alert that fails never stops the backup */ } }
      }
    }
    file_put_contents(config_dir($id) . '/index.json', json_encode($I, JSON_UNESCAPED_SLASHES), LOCK_EX); $ok = true;
  } catch (Throwable $t) { $said = $t->getMessage(); $ok = false; }
  $E = vault_all(); if (isset($E[$id])) { $E[$id]['configAt'] = time(); $E[$id]['configSaid'] = $said; $E[$id]['configOk'] = $ok; vault_put($E); }
  pc_log('vault-log', ['did' => 'config backup', 'id' => $id, 'ok' => $ok, 'said' => $said, 'by' => $by], 200);
  return ['ok' => $ok, 'said' => $said, 'changed' => $changed];
}
