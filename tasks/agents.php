<?php
/* 📥 Agent inventories: what agents pushed to craft-net's receiver (daemon/agents.mjs → data/agent-inbox/) is filed under
   its NetCraft device (matched by MAC, then address, then the address it came from) in data/inventory.json, the same
   shape as the login readers, with hardware changes noted. data/agents.json lists each agent (name, OS, last push).
   GLPI Agent / FusionInventory, JSON or OCS-style XML. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

function ag_lower($v) { if (!is_array($v)) return $v; $o = []; foreach ($v as $k => $x) $o[is_string($k) ? strtolower($k) : $k] = ag_lower($x); return $o; }
function ag_xml(SimpleXMLElement $x) { $o = []; $multi = [];   // (an element seen twice becomes a list)
  foreach ($x->children() as $k => $c) { $k = strtolower((string) $k); $v = $c->count() ? ag_xml($c) : trim((string) $c);
    if (!array_key_exists($k, $o)) $o[$k] = $v; else { if (!isset($multi[$k])) { $o[$k] = [$o[$k]]; $multi[$k] = 1; } $o[$k][] = $v; } }
  return $o; }
function ag_list($v): array { if (!is_array($v) || !$v) return []; return array_is_list($v) ? array_values(array_filter($v, 'is_array')) : [$v]; }
function ag_junk(string $v): string { $v = trim($v); return preg_match('/^(|To Be Filled By O\.E\.M\.|Default string|System Product Name|System manufacturer|Not Specified|None|0+|Unknown|N\/A|0123456789|Not Applicable)$/i', $v) ? '' : $v; }
function ag_inventory(array $c, string $from): array {
  $b = (array) ($c['bios'] ?? []); $h = (array) ($c['hardware'] ?? []); $os = (array) ($c['operatingsystem'] ?? []); $cpus = ag_list($c['cpus'] ?? []);
  $sys = array_filter(['Manufacturer' => ag_junk((string) ($b['smanufacturer'] ?? $b['mmanufacturer'] ?? '')), 'Model' => ag_junk((string) ($b['smodel'] ?? $b['mmodel'] ?? '')), 'SKU' => ag_junk((string) ($b['skunumber'] ?? '')),
    'SerialNumber' => ag_junk((string) ($b['ssn'] ?? '')) ?: ag_junk((string) ($b['enclosureserial'] ?? '')) ?: ag_junk((string) ($b['msn'] ?? '')), 'UUID' => ag_junk((string) ($h['uuid'] ?? '')),
    'BiosVersion' => ag_junk((string) ($b['bversion'] ?? '')), 'BiosVendor' => ag_junk((string) ($b['bmanufacturer'] ?? '')), 'BiosDate' => ag_junk((string) ($b['bdate'] ?? '')),
    'Board' => trim(ag_junk((string) ($b['mmanufacturer'] ?? '')) . ' ' . ag_junk((string) ($b['mmodel'] ?? ''))), 'BoardSerial' => ag_junk((string) ($b['msn'] ?? '')), 'AssetTag' => ag_junk((string) ($b['assettag'] ?? '')),
    'HostName' => (string) ($h['name'] ?? ''), 'Domain' => (string) ($h['workgroup'] ?? '')], fn ($v) => $v !== '');
  $sys['cpu'] = ['Count' => count($cpus) ?: 1, 'Cores' => array_sum(array_map(fn ($x) => (int) ($x['core'] ?? $x['corecount'] ?? 0), $cpus)), 'Threads' => array_sum(array_map(fn ($x) => (int) ($x['thread'] ?? 0), $cpus)), 'Model' => trim((string) ($cpus[0]['name'] ?? $cpus[0]['type'] ?? ''))];
  $sys['memoryGiB'] = round((int) ($h['memory'] ?? 0) / 1024, 1);
  $sys['memory'] = array_values(array_map(fn ($m) => ['Slot' => (string) ($m['caption'] ?? $m['numslots'] ?? ''), 'CapacityMiB' => (int) ($m['capacity'] ?? 0), 'Type' => (string) ($m['type'] ?? ''), 'SpeedMHz' => (int) ($m['speed'] ?? 0),
    'Manufacturer' => ag_junk((string) ($m['manufacturer'] ?? '')), 'PartNumber' => ag_junk((string) ($m['model'] ?? '')), 'SerialNumber' => ag_junk((string) ($m['serialnumber'] ?? ''))], array_filter(ag_list($c['memories'] ?? []), fn ($m) => (int) ($m['capacity'] ?? 0) > 0)));
  $sys['storage'] = array_values(array_map(fn ($x) => ['Name' => (string) ($x['name'] ?? ''), 'Model' => trim((string) ($x['model'] ?? '')), 'SerialNumber' => ag_junk((string) ($x['serial'] ?? $x['serialnumber'] ?? '')), 'CapacityBytes' => (int) ($x['disksize'] ?? 0) * 1048576,
    'Protocol' => (string) ($x['interface'] ?? ''), 'MediaType' => (string) ($x['type'] ?? ''), 'Firmware' => (string) ($x['firmware'] ?? '')], array_filter(ag_list($c['storages'] ?? []), fn ($x) => !preg_match('/cd|dvd|rom|floppy/i', (string) ($x['type'] ?? '')))));
  $sw = []; foreach (ag_list($c['softwares'] ?? []) as $x) { $n = trim((string) ($x['name'] ?? '')); if ($n !== '') $sw[] = $n . (($x['version'] ?? '') !== '' ? ' ' . $x['version'] : ''); }
  $sw = array_values(array_unique($sw)); sort($sw, SORT_NATURAL | SORT_FLAG_CASE);
  $boot = strtotime((string) ($os['boot_time'] ?? '')) ?: 0;
  return ['at' => time(), 'source' => 'agent', 'agent' => (string) ($c['versionclient'] ?? ''), 'from' => $from, 'systems' => [$sys], 'chassis' => [], 'managers' => [],
    'os' => array_filter(['name' => trim((string) ($os['full_name'] ?? $os['name'] ?? '')), 'kernel' => trim(($os['version'] ?? $os['kernel_version'] ?? '') . ' ' . ($os['arch'] ?? '')), 'installed' => (string) ($os['install_date'] ?? ''),
      'virtual' => (string) ($h['vmsystem'] ?? '') !== 'Physical' ? (string) ($h['vmsystem'] ?? '') : '', 'uptimeS' => $boot ? max(0, time() - $boot) : 0]),
    'filesystems' => array_slice(array_values(array_map(fn ($v) => ['on' => trim((string) ($v['letter'] ?? '') . ' ' . ($v['type'] ?? '') . ' ' . ($v['label'] ?? $v['volumn'] ?? '')), 'dev' => (string) ($v['filesystem'] ?? ''),
      'sizeKB' => (int) ($v['total'] ?? 0) * 1024, 'usedKB' => max(0, ((int) ($v['total'] ?? 0) - (int) ($v['free'] ?? 0)) * 1024)], array_filter(ag_list($c['drives'] ?? []), fn ($v) => (int) ($v['total'] ?? 0) > 1024))), 0, 40),
    'graphics' => array_values(array_filter(array_map(fn ($g) => trim((string) ($g['name'] ?? $g['chipset'] ?? '')), ag_list($c['videos'] ?? [])))),
    'nics' => array_slice(array_values(array_map(fn ($n) => ['name' => (string) ($n['description'] ?? ''), 'mac' => strtolower((string) ($n['macaddr'] ?? $n['mac'] ?? '')), 'ip' => (string) ($n['ipaddress'] ?? ''), 'speed' => (int) ($n['speed'] ?? 0) * 1000000],
      array_filter(ag_list($c['networks'] ?? []), fn ($n) => ($n['macaddr'] ?? $n['mac'] ?? '') !== '' && !preg_match('/loopback/i', (string) ($n['type'] ?? ''))))), 0, 16),
    'monitors' => array_values(array_filter(array_map(fn ($m) => trim(($m['manufacturer'] ?? '') . ' ' . ($m['caption'] ?? $m['name'] ?? '') . (($m['serial'] ?? '') !== '' ? ' #' . $m['serial'] : '')), ag_list($c['monitors'] ?? [])))),
    'batteries' => array_values(array_map(fn ($x) => array_filter(['name' => (string) ($x['name'] ?? ''), 'capacity' => (int) ($x['capacity'] ?? 0), 'real' => (int) ($x['real_capacity'] ?? 0)]), ag_list($c['batteries'] ?? []))),
    'antivirus' => array_values(array_map(fn ($x) => trim(($x['name'] ?? '') . ' ' . ($x['version'] ?? '')) . (isset($x['enabled']) ? (((string) $x['enabled'] === '1' || $x['enabled'] === true) ? ' (on)' : ' (off)') : ''), ag_list($c['antivirus'] ?? []))),
    'vms' => count(ag_list($c['virtualmachines'] ?? [])),
    'software' => ['count' => count($sw), 'names' => array_slice($sw, 0, 3000)]];
}
function ag_device(array $inv, string $from): string {   // the NetCraft device: by MAC, then by address, then the address it pushed from
  $dev = jread('devices', ['devices' => []])['devices'] ?? []; $norm = fn ($m) => implode(':', str_split(strtolower(preg_replace('/[^0-9a-f]/i', '', (string) $m)), 2));
  $macs = array_filter(array_map(fn ($n) => $norm($n['mac']), $inv['nics'])); $ips = array_filter(array_merge(array_map(fn ($n) => $n['ip'], $inv['nics']), [$from]));
  foreach ($dev as $ip => $d) if (($m = $norm($d['mac'] ?? '')) !== '' && in_array($m, $macs, true)) return (string) ($d['key'] ?? $ip);
  foreach ($dev as $ip => $d) foreach (array_merge([(string) ($d['ip'] ?? $ip)], (array) ($d['also'] ?? [])) as $a) if (in_array($a, $ips, true)) return (string) ($d['key'] ?? $ip);
  return $from;
}
return [
  'due' => fn (array $last) => time() - (int) ($last['at'] ?? 0) >= 30 && (glob(pc_data() . '/agent-inbox/*.json') || glob(pc_data() . '/agent-inbox/*.xml')),
  'run' => function (): string {
    $files = array_merge(glob(pc_data() . '/agent-inbox/*.json') ?: [], glob(pc_data() . '/agent-inbox/*.xml') ?: []); sort($files); $n = 0; $bad = 0;
    $I = jread('inventory', []); $A = jread('agents', []);
    foreach (array_slice($files, 0, 40) as $f) {
      try { $m = json_decode((string) file_get_contents($f), true); $body = (string) ($m['body'] ?? '');
        if (($m['kind'] ?? '') === 'xml') { $x = @simplexml_load_string($body, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA); if (!$x) throw new RuntimeException('bad XML'); $c = ag_xml($x)['content'] ?? []; }
        else $c = ag_lower((array) (json_decode($body, true)['content'] ?? []));
        if (!$c) throw new RuntimeException('no content');
        $inv = ag_inventory($c, (string) ($m['from'] ?? '')); $key = ag_device($inv, (string) ($m['from'] ?? ''));
        if (isset($I[$key])) inv_note_changes($key, inv_sig((array) $I[$key]), inv_sig($inv), 'agent');
        $I[$key] = $inv; $n++;
        $A[(string) ($m['deviceid'] ?? $key)] = ['device' => $key, 'name' => $inv['systems'][0]['HostName'] ?? '', 'os' => $inv['os']['name'] ?? '', 'agent' => $inv['agent'], 'from' => (string) ($m['from'] ?? ''), 'at' => (int) ($m['at'] ?? time()), 'protocol' => (string) ($m['kind'] ?? '')];
      } catch (Throwable $e) { $bad++; pc_log('agents-log', ['file' => basename($f), 'error' => $e->getMessage()], 200); }
      @unlink($f);
    }
    jwrite('inventory', $I); jwrite('agents', $A);
    return "filed $n" . ($bad ? ", $bad unreadable" : '');
  },
];
