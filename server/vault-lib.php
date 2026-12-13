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
const VAULT_KINDS = ['redfish' => 'Redfish (server management board: iDRAC, iLO, XClarity, Supermicro…)', 'ssh' => 'SSH (Linux: dmidecode, read-only)', 'wmi' => 'Windows (WMI, read-only)', 'ipmi' => 'IPMI (older server boards: Supermicro, ASRock Rack…, read-only)'];
function vault_view(array $e): array { return ['id' => $e['id'], 'kind' => $e['kind'], 'label' => $e['label'], 'address' => $e['address'], 'user' => $e['user'], 'devices' => $e['devices'] ?? [],
  'secretSet' => ($e['secret'] ?? '') !== '', 'at' => $e['at'] ?? 0, 'lastRead' => $e['lastRead'] ?? 0, 'lastSaid' => $e['lastSaid'] ?? '',
  'config' => $e['config'] ?? '', 'configAt' => $e['configAt'] ?? 0, 'configSaid' => $e['configSaid'] ?? '', 'configOk' => $e['configOk'] ?? null]; }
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

/* ── SSH reader: the probe (craft-net) runs one fixed read-only script over SSH; here its sections become the same
   inventory shape as Redfish (systems[0]) plus os / disks / filesystems. Serial numbers and dmidecode need root
   (or sudo without a password for dmidecode); without them the rest still comes. */
function ssh_kv(string $t, string $sep = '='): array { $o = []; foreach (preg_split('/\r?\n/', $t) as $l) { $i = strpos($l, $sep); if ($i === false) continue; $k = trim(substr($l, 0, $i)); $v = trim(trim(substr($l, $i + 1)), '"'); if ($k !== '' && $v !== '') $o[$k] = $v; } return $o; }
function ssh_junk(string $v): string { $v = trim($v); return preg_match('/^(|To Be Filled By O\.E\.M\.|To be filled by O\.E\.M\.|Default string|System Product Name|System manufacturer|Not Specified|None|0+|Unknown|N\/A|0123456789|Not Applicable)$/i', $v) ? '' : $v; }
function ssh_read(array $e): array {
  $s = vault_dec((string) ($e['secret'] ?? '')); if ($s === '') throw new RuntimeException('No password or key in the vault for this login');
  $a = trim((string) $e['address']); $a = preg_replace('~^ssh://~i', '', $a); $port = 22;
  if (preg_match('~^(.+):(\d{1,5})$~', $a, $m) && strpos($m[1], ':') === false) { $a = $m[1]; $port = (int) $m[2]; }
  if (str_contains($a, '@')) $a = substr($a, strrpos($a, '@') + 1);
  $ip = filter_var($a, FILTER_VALIDATE_IP) ? $a : gethostbyname($a); if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) throw new RuntimeException("Cannot find $a");
  $r = probe_post('/sshread', ['host' => $ip, 'port' => $port, 'user' => (string) $e['user'], 'secret' => $s], 90); $s = '';
  if (empty($r['ok'])) throw new RuntimeException('SSH: ' . (string) ($r['error'] ?? 'no answer'));
  $x = (array) $r['sections']; $d = ssh_kv((string) ($x['dmi'] ?? '')); $os = ssh_kv((string) ($x['os'] ?? ''));
  $cpuL = preg_split('/\r?\n/', trim((string) ($x['cpu'] ?? ''))); $cpuModel = trim(preg_replace('/^model name\s*:\s*/', '', $cpuL[0] ?? ''));
  $mem = ssh_kv((string) ($x['mem'] ?? ''), ':'); $kb = fn($v) => (int) preg_replace('/\D/', '', (string) $v);
  $disks = []; foreach (preg_split('/\r?\n/', trim((string) ($x['disks'] ?? ''))) as $l) { $p = preg_split('/\s+/', trim($l), 5); if (count($p) < 3 || !ctype_digit($p[1])) continue;
    if (preg_match('/^(loop|ram|zram|sr|fd|nbd|dm-|md|zd|drbd|mtdblock)/', $p[0]) || (int) $p[1] === 0) continue; $rest = $p[4] ?? ''; $tran = $p[3] ?? '';
    if ($tran !== '' && !preg_match('/^(sata|sas|nvme|usb|ata|scsi|virtio|mmc|iscsi|fc|spi|ide)$/i', $tran)) { $rest = trim("$tran $rest"); $tran = ''; }
    $w = preg_split('/\s+/', $rest); $serial = count($w) > 1 ? array_pop($w) : ''; if ($serial !== '' && !preg_match('/\d/', $serial)) { $w[] = $serial; $serial = ''; }
    $disks[] = ['Name' => $p[0], 'Model' => trim(implode(' ', $w)), 'SerialNumber' => ssh_junk($serial), 'CapacityBytes' => (int) $p[1], 'MediaType' => $p[2] === '1' ? 'HDD' : 'SSD', 'Protocol' => strtoupper($tran)]; }
  $fs = []; foreach (preg_split('/\r?\n/', trim((string) ($x['df'] ?? ''))) as $l) { $p = preg_split('/\s+/', trim($l)); if (count($p) < 6) continue; $fs[] = ['on' => $p[5], 'dev' => $p[0], 'sizeKB' => (int) $p[1], 'usedKB' => (int) $p[2]]; }
  $dmi = trim((string) ($x['dmidecode'] ?? '')); $memMods = []; $cpuCount = 0;
  if ($dmi !== '') foreach (preg_split('/\n(?=Handle )/', $dmi) as $blk) {
    if (str_contains($blk, 'Memory Device') && preg_match('/^\s*Size:\s*(\d+)\s*(MB|GB)/m', $blk, $m)) { $f = ssh_kv($blk, ':');
      $memMods[] = ['Slot' => $f['Locator'] ?? '', 'CapacityMiB' => (int) $m[1] * ($m[2] === 'GB' ? 1024 : 1), 'Type' => $f['Type'] ?? '', 'SpeedMHz' => (int) ($f['Speed'] ?? 0), 'Manufacturer' => ssh_junk($f['Manufacturer'] ?? ''), 'PartNumber' => ssh_junk($f['Part Number'] ?? ''), 'SerialNumber' => ssh_junk($f['Serial Number'] ?? '')]; }
    if (str_contains($blk, 'Processor Information') && preg_match('/Status: Populated/', $blk)) $cpuCount++; }
  $sys = array_filter(['Manufacturer' => ssh_junk($d['sys_vendor'] ?? ''), 'Model' => ssh_junk($d['product_name'] ?? ''), 'SKU' => ssh_junk($d['product_version'] ?? ''),
    'SerialNumber' => ssh_junk($d['product_serial'] ?? ''), 'UUID' => ssh_junk($d['product_uuid'] ?? ''), 'BiosVersion' => ssh_junk($d['bios_version'] ?? ''),
    'BiosVendor' => ssh_junk($d['bios_vendor'] ?? ''), 'BiosDate' => ssh_junk($d['bios_date'] ?? ''),
    'Board' => trim(ssh_junk($d['board_vendor'] ?? '') . ' ' . ssh_junk($d['board_name'] ?? '')), 'BoardSerial' => ssh_junk($d['board_serial'] ?? ''),
    'ChassisSerial' => ssh_junk($d['chassis_serial'] ?? ''), 'HostName' => trim((string) ($x['hostname'] ?? ''))], fn($v) => $v !== '');
  $dt = preg_split('/\r?\n/', trim((string) ($x['dt'] ?? '')));   // ARM boards (Raspberry Pi…) name themselves in the device tree, not DMI
  if (($sys['Model'] ?? '') === '' && trim($dt[0] ?? '') !== '') $sys['Model'] = trim($dt[0]);
  if (($sys['SerialNumber'] ?? '') === '' && ssh_junk($dt[1] ?? '') !== '') $sys['SerialNumber'] = ltrim(trim($dt[1]), '0') ?: trim($dt[1]);
  $sys['cpu'] = ['Count' => $cpuCount ?: max(1, (int) ($cpuL[2] ?? 1)), 'Threads' => (int) ($cpuL[1] ?? 0), 'Model' => $cpuModel];
  $sys['memoryGiB'] = round($kb($mem['MemTotal'] ?? 0) / 1048576, 1); $sys['memory'] = $memMods; $sys['storage'] = $disks;
  $up = (int) floatval(trim((string) ($x['uptime'] ?? '')));
  $inv = ['at' => time(), 'source' => 'ssh', 'systems' => [$sys], 'chassis' => [], 'managers' => [],
    'os' => array_filter(['name' => $os['PRETTY_NAME'] ?? '', 'kernel' => trim((string) ($x['uname'] ?? '')), 'proxmox' => trim((string) ($x['pve'] ?? '')),
      'virtual' => trim(str_replace("\n", ' ', (string) ($x['virt'] ?? ''))), 'uptimeS' => $up]), 'filesystems' => array_slice($fs, 0, 40),
    'rootOnly' => ($sys['SerialNumber'] ?? '') === '' && $dmi === ''];
  $ct = []; $dockerNo = array_key_exists('nodocker', $x);   // the containers (docker ps -a, one JSON line each); a "@@nodocker" section = Docker is there, this user may not ask it
  foreach (preg_split('/\r?\n/', trim((string) ($x['docker'] ?? ''))) as $l) { $c = json_decode($l, true); if (!is_array($c) || empty($c['Names'])) continue;
    $ct[] = ['name' => mb_substr((string) $c['Names'], 0, 80), 'image' => mb_substr((string) ($c['Image'] ?? ''), 0, 120), 'state' => mb_substr((string) ($c['State'] ?? ''), 0, 20),
      'status' => mb_substr((string) ($c['Status'] ?? ''), 0, 60), 'ports' => mb_substr((string) ($c['Ports'] ?? ''), 0, 200), 'id' => substr((string) ($c['ID'] ?? ''), 0, 12)]; }
  if ($ct || $dockerNo) { $inv['containers'] = array_slice($ct, 0, 200); $inv['containersAt'] = time(); if ($dockerNo) $inv['containersNote'] = 'Docker is there, but this login may not list its containers (needs the docker group, root, or sudo without a password)'; }
  $inv['said'] = trim(implode(' ', array_filter([$sys['Manufacturer'] ?? '', $sys['Model'] ?? '']))) ?: 'read';
  $inv['said'] .= ' · ' . ($inv['os']['name'] ?? 'Linux') . (count($disks) ? ' · ' . count($disks) . ' disk(s)' : '') . ($ct ? ' · ' . count($ct) . ' container(s)' : ($dockerNo ? ' · Docker: no rights' : '')) . ($inv['rootOnly'] ? ' · serials need root (or sudo for dmidecode)' : '');
  return $inv;
}

/* ── Windows reader: the probe runs daemon/wmiread.py (fixed WQL SELECT queries over WMI with Impacket); here the rows
   become the same inventory shape (systems[0]) plus os, volumes, graphics, network cards and the installed programs. */
function probe_post(string $path, array $body, int $timeout = 100): array {
  $key = trim((string) @file_get_contents(pc_data() . '/.probe-local')); if ($key === '') throw new RuntimeException('The probe’s local key is missing: is the craft-net container running?');
  $pp = (int) (jread('craft-net', [])['probePort'] ?? 7077);
  $ctx = stream_context_create(['http' => ['method' => 'POST', 'timeout' => $timeout, 'ignore_errors' => true, 'header' => "content-type: application/json\r\nx-craft-local: $key\r\n", 'content' => json_encode($body)]]);
  $r = json_decode((string) @file_get_contents("http://127.0.0.1:$pp$path", false, $ctx), true);
  if (!is_array($r)) throw new RuntimeException('The server’s probe is not answering (the craft-net container)');
  return $r;
}
function wmi_date(string $v): string { return preg_match('/^(\d{4})(\d{2})(\d{2})/', $v, $m) ? "$m[1]-$m[2]-$m[3]" : ''; }
function wmi_read(array $e): array {
  $s = vault_dec((string) ($e['secret'] ?? '')); if ($s === '') throw new RuntimeException('No password in the vault for this login');
  $a = trim(preg_replace('~^[a-z]+://~i', '', (string) $e['address']), '/'); $ip = filter_var($a, FILTER_VALIDATE_IP) ? $a : gethostbyname($a);
  if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) throw new RuntimeException("Cannot find $a");
  $r = probe_post('/wmiread', ['host' => $ip, 'user' => (string) $e['user'], 'secret' => $s]); $s = '';
  if (empty($r['ok'])) throw new RuntimeException('Windows: ' . (string) ($r['error'] ?? 'no answer'));
  $d = (array) $r['data']; $one = fn($k) => (array) (($d[$k] ?? [])[0] ?? []);
  $cs = $one('system'); $pr = $one('product'); $bi = $one('bios'); $bo = $one('board'); $en = $one('enclosure'); $os = $one('os'); $cpus = (array) ($d['cpu'] ?? []);
  $sys = array_filter(['Manufacturer' => ssh_junk((string) ($cs['Manufacturer'] ?? '')), 'Model' => ssh_junk((string) ($cs['Model'] ?? '')), 'SKU' => ssh_junk((string) ($pr['Version'] ?? '')),
    'SerialNumber' => ssh_junk((string) ($bi['SerialNumber'] ?? '')) ?: ssh_junk((string) ($pr['IdentifyingNumber'] ?? '')) ?: ssh_junk((string) ($en['SerialNumber'] ?? '')),
    'UUID' => ssh_junk((string) ($pr['UUID'] ?? '')), 'BiosVersion' => ssh_junk((string) ($bi['SMBIOSBIOSVersion'] ?? '')), 'BiosVendor' => ssh_junk((string) ($bi['Manufacturer'] ?? '')),
    'BiosDate' => wmi_date((string) ($bi['ReleaseDate'] ?? '')), 'Board' => trim(ssh_junk((string) ($bo['Manufacturer'] ?? '')) . ' ' . ssh_junk((string) ($bo['Product'] ?? ''))),
    'BoardSerial' => ssh_junk((string) ($bo['SerialNumber'] ?? '')), 'AssetTag' => ssh_junk((string) ($en['SMBIOSAssetTag'] ?? '')),
    'HostName' => (string) ($cs['Name'] ?? ''), 'Domain' => (string) ($cs['Domain'] ?? '')], fn($v) => $v !== '');
  $sys['cpu'] = ['Count' => count($cpus) ?: 1, 'Cores' => array_sum(array_map(fn($c) => (int) ($c['NumberOfCores'] ?? 0), $cpus)), 'Threads' => array_sum(array_map(fn($c) => (int) ($c['NumberOfLogicalProcessors'] ?? 0), $cpus)), 'Model' => trim((string) ($cpus[0]['Name'] ?? ''))];
  $sys['memoryGiB'] = round((float) ($cs['TotalPhysicalMemory'] ?? 0) / 1073741824, 1);
  $MT = [20 => 'DDR', 21 => 'DDR2', 24 => 'DDR3', 26 => 'DDR4', 34 => 'DDR5'];
  $sys['memory'] = array_map(fn($m) => ['Slot' => (string) ($m['DeviceLocator'] ?? ''), 'CapacityMiB' => (int) round((float) ($m['Capacity'] ?? 0) / 1048576), 'Type' => $MT[(int) ($m['SMBIOSMemoryType'] ?? 0)] ?? '', 'SpeedMHz' => (int) ($m['Speed'] ?? 0),
    'Manufacturer' => ssh_junk((string) ($m['Manufacturer'] ?? '')), 'PartNumber' => ssh_junk((string) ($m['PartNumber'] ?? '')), 'SerialNumber' => ssh_junk((string) ($m['SerialNumber'] ?? ''))], (array) ($d['memory'] ?? []));
  $sys['storage'] = array_map(fn($x) => ['Name' => 'disk ' . (int) ($x['Index'] ?? 0), 'Model' => trim((string) ($x['Model'] ?? '')), 'SerialNumber' => ssh_junk(trim((string) ($x['SerialNumber'] ?? ''))), 'CapacityBytes' => (int) ($x['Size'] ?? 0),
    'Protocol' => (string) ($x['InterfaceType'] ?? ''), 'MediaType' => (string) ($x['MediaType'] ?? '')], (array) ($d['disks'] ?? []));
  $boot = (string) ($os['LastBootUpTime'] ?? ''); $up = 0; if (preg_match('/^(\d{14})/', $boot, $m)) { $t = DateTime::createFromFormat('YmdHis', $m[1]); if ($t) $up = max(0, time() - $t->getTimestamp()); }
  $sw = array_values(array_unique(array_filter(array_map(fn($x) => trim((string) ($x['Name'] ?? '')) . (($x['Version'] ?? '') !== '' ? ' ' . $x['Version'] : ''), (array) ($d['software'] ?? [])))));
  sort($sw, SORT_NATURAL | SORT_FLAG_CASE);
  $inv = ['at' => time(), 'source' => 'wmi', 'systems' => [$sys], 'chassis' => [], 'managers' => [],
    'os' => array_filter(['name' => trim((string) ($os['Caption'] ?? '')), 'kernel' => trim(($os['Version'] ?? '') . ' ' . ($os['OSArchitecture'] ?? '')), 'installed' => wmi_date((string) ($os['InstallDate'] ?? '')), 'uptimeS' => $up]),
    'filesystems' => array_map(fn($v) => ['on' => (string) ($v['DeviceID'] ?? '') . (($v['VolumeName'] ?? '') !== '' ? ' ' . $v['VolumeName'] : ''), 'dev' => (string) ($v['FileSystem'] ?? ''), 'sizeKB' => (int) ((float) ($v['Size'] ?? 0) / 1024), 'usedKB' => (int) (((float) ($v['Size'] ?? 0) - (float) ($v['FreeSpace'] ?? 0)) / 1024)], (array) ($d['volumes'] ?? [])),
    'graphics' => array_map(fn($g) => trim((string) ($g['Name'] ?? '')) . (($g['DriverVersion'] ?? '') !== '' ? ' · driver ' . $g['DriverVersion'] : ''), (array) ($d['gpu'] ?? [])),
    'nics' => array_map(fn($n) => ['name' => (string) ($n['Description'] ?? ''), 'mac' => strtolower((string) ($n['MACAddress'] ?? '')), 'speed' => (int) ($n['Speed'] ?? 0)], (array) ($d['nics'] ?? [])),
    'software' => ['count' => count($sw), 'names' => array_slice($sw, 0, 3000)], 'missing' => (array) ($r['missing'] ?? [])];
  $inv['said'] = trim(($sys['Manufacturer'] ?? '') . ' ' . ($sys['Model'] ?? '')) ?: 'read';
  $inv['said'] .= ' · ' . ($inv['os']['name'] ?? 'Windows') . (count($sys['storage']) ? ' · ' . count($sys['storage']) . ' disk(s)' : '') . (count($sw) ? ' · ' . count($sw) . ' programs' : '');
  return $inv;
}

/* IPMI: ipmitool text → the inventory shape. "Key : Value" lines; FRU blocks start at "FRU Device Description". */
function ipmi_kv(string $t): array { $o = []; foreach (preg_split('/\R/', $t) as $l) if (preg_match('/^\s*([^:]+?)\s+:\s?(.*)$/', $l, $m)) { $k = trim($m[1]); if (!isset($o[$k])) $o[$k] = trim($m[2]); } return $o; }
function ipmi_read(array $e): array {
  $s = vault_dec((string) ($e['secret'] ?? '')); if ($s === '') throw new RuntimeException('No password in the vault for this login');
  $a = vault_host_key($e); $ip = filter_var($a, FILTER_VALIDATE_IP) ? $a : gethostbyname($a);
  if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) throw new RuntimeException("Cannot find $a");
  $r = probe_post('/ipmiread', ['host' => $ip, 'user' => (string) $e['user'], 'secret' => $s], 160); $s = '';
  if (empty($r['ok'])) throw new RuntimeException('IPMI: ' . (string) ($r['error'] ?? 'no answer'));
  return ipmi_parse($r);
}
function ipmi_parse(array $r): array {
  $mc = ipmi_kv((string) ($r['mc'] ?? '')); $lan = ipmi_kv((string) ($r['lan'] ?? '')); $ch = ipmi_kv((string) ($r['chassis'] ?? ''));
  $frus = []; foreach (preg_split('/^(?=FRU Device Description)/m', (string) ($r['fru'] ?? '')) as $b) { $kv = ipmi_kv($b); if (count($kv) > 1) $frus[] = $kv; }
  $f = $frus[0] ?? []; $g = fn(...$ks) => (function () use ($ks, $f) { foreach ($ks as $k) { $v = ssh_junk((string) ($f[$k] ?? '')); if ($v !== '') return $v; } return ''; })();
  $sys = array_filter(['Manufacturer' => $g('Product Manufacturer', 'Board Mfg'), 'Model' => $g('Product Name', 'Board Product'), 'SKU' => $g('Product Part Number', 'Product Version'),
    'SerialNumber' => $g('Product Serial', 'Chassis Serial', 'Board Serial'), 'Board' => trim($g('Board Mfg') . ' ' . $g('Board Product')), 'BoardSerial' => $g('Board Serial'),
    'AssetTag' => $g('Product Asset Tag'), 'BoardDate' => preg_match('/1996/', $g('Board Mfg Date')) ? '' : $g('Board Mfg Date'), 'ChassisType' => $g('Chassis Type')], fn($v) => $v !== '');
  $sensors = []; foreach (preg_split('/\R/', (string) ($r['sdr'] ?? '')) as $l) { $p = array_map('trim', explode('|', $l));
    if (count($p) >= 5 && $p[0] !== '' && !in_array(strtolower($p[2]), ['ns', ''], true)) $sensors[] = ['name' => $p[0], 'status' => $p[2], 'value' => $p[4]]; if (count($sensors) >= 120) break; }
  $parts = array_map(fn($x) => trim(($x['FRU Device Description'] ?? '') . ': ' . trim(($x['Product Name'] ?? $x['Board Product'] ?? '') . ' ' . ($x['Product Serial'] ?? $x['Board Serial'] ?? ''))), array_slice($frus, 1, 30));
  $inv = ['at' => time(), 'source' => 'ipmi', 'systems' => [$sys], 'chassis' => [],
    'managers' => [array_filter(['Name' => trim('BMC ' . ($mc['Manufacturer Name'] ?? '') . ' ' . ($mc['Product Name'] ?? '')), 'FirmwareVersion' => (string) ($mc['Firmware Revision'] ?? ''),
      'IPMI' => (string) ($mc['IPMI Version'] ?? ''), 'MAC' => strtolower((string) ($lan['MAC Address'] ?? '')), 'via' => (string) ($r['iface'] ?? ''), 'Power' => (string) ($ch['System Power'] ?? '')], fn($v) => $v !== '')],
    'sensors' => $sensors, 'fruParts' => array_values(array_filter($parts, fn($x) => strlen($x) > 3))];
  $inv['said'] = (trim(($sys['Manufacturer'] ?? '') . ' ' . ($sys['Model'] ?? '')) ?: 'read') . ' · ' . count($sensors) . ' sensors';
  return $inv;
}
/* Run one login's reader and keep what it found (on its devices, else on its address). Used by ▶ Read, by
   "Gather everything" and by the nightly pass (tasks/gather.php). → ['ok' => bool, 'said' => text, 'inventory' => …] */
function vault_host_key(array $e): string { $a = preg_replace('~^[a-z]+://~i', '', trim((string) $e['address'])); if (str_contains($a, '@')) $a = substr($a, strrpos($a, '@') + 1);
  $a = preg_replace('~[/?#].*$~', '', $a); if (preg_match('~^(.+):\d{1,5}$~', $a, $m) && !str_contains($m[1], ':')) $a = $m[1]; return trim($a, '[]'); }
function vault_run(string $id, string $by): array {
  $E = vault_all(); if (!isset($E[$id])) return ['ok' => false, 'said' => 'No such login']; $e = $E[$id];
  if (!in_array($e['kind'], ['redfish', 'ssh', 'wmi', 'ipmi'], true)) return ['ok' => false, 'said' => 'No reader for this kind'];
  if (!vault_private_host((string) $e['address'])) return ['ok' => false, 'said' => 'Only a private address'];
  try { if ($e['kind'] === 'redfish') { $inv = redfish_read($e); $said = count($inv['systems']) . ' system(s), ' . count($inv['chassis']) . ' chassis'; }
    else { $inv = $e['kind'] === 'ssh' ? ssh_read($e) : ($e['kind'] === 'ipmi' ? ipmi_read($e) : wmi_read($e)); $said = $inv['said']; unset($inv['said']); } $ok = true; }
  catch (Throwable $t) { $inv = null; $said = $t->getMessage(); $ok = false; }
  $E = vault_all(); if (isset($E[$id])) { $E[$id]['lastRead'] = time(); $E[$id]['lastSaid'] = $said; $E[$id]['lastOk'] = $ok; vault_put($E); }
  if ($inv) { $I = jread('inventory', []); foreach ($e['devices'] ?: [vault_host_key($e)] as $k) { if (isset($I[$k])) inv_note_changes((string) $k, inv_sig((array) $I[$k]), inv_sig($inv), $e['kind']); $I[$k] = $inv; } jwrite('inventory', $I); }
  pc_log('vault-log', ['did' => 'read', 'id' => $id, 'ok' => $ok, 'said' => $said, 'by' => $by], 200);
  return ['ok' => $ok, 'said' => $said, 'inventory' => $inv];
}
// the logins that belong to one device: linked to it by hand, or (when linked to none) pointing at its address
function vault_for_device(string $key, array $ips): array { $out = [];
  foreach (vault_all() as $id => $e) { $devs = (array) ($e['devices'] ?? []);
    if ($devs ? in_array($key, $devs, true) || array_intersect($ips, $devs) : in_array(vault_host_key($e), $ips, true)) $out[] = (string) $id; }
  return $out; }

