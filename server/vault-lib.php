<?php
/* 🔑 The login vault: logins NetCraft's readers need (Redfish / BMC now; SSH and Windows later). Kept in data/vault.json with
   each password encrypted (AES-256-GCM, the key in data/.vault-key, mode 600). A page only ever sees "password set"; the
   passwords are used here on the server by fixed, read-only readers and never sent back. Private addresses only. */

function vault_key(): string {
  $f = pc_data() . '/.vault-key';
  if (!is_file($f)) { file_put_contents($f, base64_encode(random_bytes(32)), LOCK_EX); @chmod($f, 0600); }
  $k = base64_decode((string) file_get_contents($f), true); if (!is_string($k) || strlen($k) !== 32) throw new RuntimeException('The vault key is damaged');
  return $k;
}
function vault_enc(string $plain): string { $iv = random_bytes(12); $tag = ''; $c = openssl_encrypt($plain, 'aes-256-gcm', vault_key(), OPENSSL_RAW_DATA, $iv, $tag); return base64_encode($iv . $tag . $c); }
function vault_dec(string $blob): string { $b = base64_decode($blob, true); if ($b === false || strlen($b) < 29) return '';
  $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', vault_key(), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16)); return $p === false ? '' : $p; }
function vault_all(): array { return (array) (jread('vault', [])['entries'] ?? []); }
function vault_put(array $e): void { jwrite('vault', ['entries' => $e]); @chmod(pc_data() . '/vault.json', 0600); }
const VAULT_KINDS = ['redfish' => 'Redfish (server management board: iDRAC, iLO, XClarity, Supermicro…)', 'ssh' => 'SSH (Linux: dmidecode, read-only)', 'wmi' => 'Windows (WMI, read-only)'];
function vault_view(array $e): array { return ['id' => $e['id'], 'kind' => $e['kind'], 'label' => $e['label'], 'address' => $e['address'], 'user' => $e['user'], 'devices' => $e['devices'] ?? [],
  'secretSet' => ($e['secret'] ?? '') !== '', 'at' => $e['at'] ?? 0, 'lastRead' => $e['lastRead'] ?? 0, 'lastSaid' => $e['lastSaid'] ?? '']; }
function vault_private_host(string $addr): bool {
  $h = parse_url(strpos($addr, '://') ? $addr : "https://$addr", PHP_URL_HOST); $h = trim((string) $h, '[]'); if ($h === '') return false;
  $ips = filter_var($h, FILTER_VALIDATE_IP) ? [$h] : (gethostbynamel($h) ?: []);
  foreach ($ips as $ip) if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;   // a public address: refused
  return (bool) $ips;
}

// ---- Redfish: read only (GET), the BMC's own self-signed certificate accepted (a private address only)
function rf_get(string $base, string $path, string $user, string $pass): ?array {
  $ch = curl_init(rtrim($base, '/') . $path);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0,
    CURLOPT_HTTPAUTH => CURLAUTH_BASIC, CURLOPT_USERPWD => "$user:$pass", CURLOPT_HTTPHEADER => ['Accept: application/json', 'OData-Version: 4.0']]);
  $out = (string) curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
  if ($code === 401 || $code === 403) throw new RuntimeException('The board said no to the login (HTTP ' . $code . ')');
  $j = json_decode($out, true); return $code === 200 && is_array($j) ? $j : null;
}
function rf_members(string $b, string $p, string $u, string $s): array { $c = rf_get($b, $p, $u, $s); return array_values(array_filter(array_map(fn ($m) => (string) ($m['@odata.id'] ?? ''), (array) ($c['Members'] ?? [])))); }
function rf_pick(?array $j, array $keys): array { $o = []; foreach ($keys as $k) { $v = $j[$k] ?? null; if (is_scalar($v) && (string) $v !== '') $o[$k] = $v; } return $o; }
function redfish_read(array $e): array {
  $b = (string) $e['address']; if (!preg_match('~^https?://~', $b)) $b = "https://$b";
  $u = (string) $e['user']; $s = vault_dec((string) ($e['secret'] ?? '')); if ($s === '') throw new RuntimeException('No password in the vault for this login');
  $root = rf_get($b, '/redfish/v1/', $u, $s); if (!$root) throw new RuntimeException('No Redfish answer at ' . parse_url($b, PHP_URL_HOST));
  $inv = ['at' => time(), 'source' => 'redfish', 'service' => rf_pick($root, ['Vendor', 'Product', 'RedfishVersion', 'UUID']), 'systems' => [], 'chassis' => [], 'managers' => []];
  foreach (array_slice(rf_members($b, '/redfish/v1/Systems', $u, $s), 0, 8) as $p) { $x = rf_get($b, $p, $u, $s); if (!$x) continue;
    $sys = rf_pick($x, ['Manufacturer', 'Model', 'SKU', 'SerialNumber', 'PartNumber', 'BiosVersion', 'HostName', 'PowerState', 'SystemType', 'UUID', 'AssetTag']);
    $sys['cpu'] = rf_pick((array) ($x['ProcessorSummary'] ?? []), ['Count', 'Model', 'CoreCount', 'LogicalProcessorCount']); $sys['memoryGiB'] = $x['MemorySummary']['TotalSystemMemoryGiB'] ?? null;
    $sys['health'] = $x['Status']['HealthRollup'] ?? $x['Status']['Health'] ?? '';
    $bios = rf_get($b, "$p/Bios", $u, $s); if ($bios) { $sys['biosAttributes'] = count((array) ($bios['Attributes'] ?? [])); $sys['biosSettings'] = array_slice((array) ($bios['Attributes'] ?? []), 0, 400, true); }
    $sys['processors'] = []; foreach (array_slice(rf_members($b, "$p/Processors", $u, $s), 0, 16) as $q) if ($c = rf_get($b, $q, $u, $s)) $sys['processors'][] = rf_pick($c, ['Socket', 'Manufacturer', 'Model', 'TotalCores', 'TotalThreads', 'MaxSpeedMHz']);
    $sys['memory'] = []; foreach (array_slice(rf_members($b, "$p/Memory", $u, $s), 0, 48) as $q) if ($c = rf_get($b, $q, $u, $s)) { $m = rf_pick($c, ['DeviceLocator', 'Manufacturer', 'PartNumber', 'SerialNumber', 'CapacityMiB', 'OperatingSpeedMhz', 'MemoryDeviceType']); if (!empty($m['CapacityMiB'])) $sys['memory'][] = $m; }
    $sys['storage'] = []; foreach (array_slice(rf_members($b, "$p/Storage", $u, $s), 0, 8) as $q) if ($c = rf_get($b, $q, $u, $s)) foreach (array_slice((array) ($c['Drives'] ?? []), 0, 32) as $dv) if (($dp = (string) ($dv['@odata.id'] ?? '')) && ($d = rf_get($b, $dp, $u, $s))) $sys['storage'][] = rf_pick($d, ['Name', 'Manufacturer', 'Model', 'SerialNumber', 'CapacityBytes', 'MediaType', 'Protocol', 'Revision']);
    $inv['systems'][] = $sys; }
  foreach (array_slice(rf_members($b, '/redfish/v1/Chassis', $u, $s), 0, 8) as $p) if ($x = rf_get($b, $p, $u, $s)) $inv['chassis'][] = rf_pick($x, ['Name', 'ChassisType', 'Manufacturer', 'Model', 'SerialNumber', 'PartNumber', 'SKU', 'AssetTag']);
  foreach (array_slice(rf_members($b, '/redfish/v1/Managers', $u, $s), 0, 4) as $p) if ($x = rf_get($b, $p, $u, $s)) $inv['managers'][] = rf_pick($x, ['Name', 'Model', 'FirmwareVersion', 'ManagerType']);
  return $inv;
}
