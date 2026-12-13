<?php
/* 🔎 Who is it: more than the scan sees, from places that already know.
     Proxmox   each host's API (a read-only token you give in NetCraft › Discover › Identify): every VM and container by
               its network card's MAC (name, ID, VM or container, node, OS, running or not), and the hosts themselves
     mDNS      Bonjour / zeroconf: a question to the whole network ("who offers what?"); the answers come back to us
               (RFC 6762 legacy unicast): names (.local), services, and the model in their TXT records
     NetBIOS   Windows (and Samba) names and workgroups: a name-status question to each device on UDP 137
     DHCP      what devices say when they ask for an address (daemon/dhcp.php hears the broadcasts): the name they give,
               their vendor class, the options they ask for (a fingerprint of their OS)
   Writes data/ident.json { at, proxmox: {at, vms: {mac: …}, nodes: {ip: …}, errors}, mdns: {ip: …}, nbns: {ip: …}, dhcp: {mac: …} }
   (dhcp is written by the listener into data/ident-dhcp.json). The device list (scan.state) adds what it finds to each
   device as `ident`, and NetCraft shows it with where it came from. Settings: data/ident-settings.json (the tokens stay there). */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';

// ------------------------------------------------------------------ DNS (for mDNS): build a question, read answers
function dns_name_enc(string $n): string { $o = ''; foreach (explode('.', rtrim($n, '.')) as $l) $o .= chr(strlen($l)) . $l; return $o . "\0"; }
function dns_query(array $names, int $type = 12): string {   // PTR questions, "unicast response" bit set
  $q = pack('nnnnnn', 0, 0, count($names), 0, 0, 0);
  foreach ($names as $n) $q .= dns_name_enc($n) . pack('nn', $type, 0x8001);
  return $q;
}
function dns_name_dec(string $p, int &$o, int $depth = 0): string {
  $parts = []; $jumped = false; $end = $o;
  while ($o < strlen($p) && $depth < 20) {
    $l = ord($p[$o]);
    if ($l === 0) { $o++; break; }
    if (($l & 0xC0) === 0xC0) { $ptr = (($l & 0x3F) << 8) | ord($p[$o + 1] ?? "\0"); if (!$jumped) $end = $o + 2; $jumped = true; $o = $ptr; $depth++; continue; }
    $parts[] = substr($p, $o + 1, $l); $o += $l + 1;
  }
  if ($jumped) $o = $end;
  return implode('.', $parts);
}
// a packet → its records [ [name, type, data] ] (data: PTR/CNAME a name, A an address, SRV [port, target], TXT [k => v])
function dns_records(string $p): array {
  if (strlen($p) < 12) return [];
  $h = unpack('nid/nfl/nqd/nan/nns/nar', substr($p, 0, 12)); $o = 12; $out = [];
  for ($i = 0; $i < $h['qd'] && $o < strlen($p); $i++) { dns_name_dec($p, $o); $o += 4; }
  $n = $h['an'] + $h['ns'] + $h['ar'];
  for ($i = 0; $i < $n && $o + 10 <= strlen($p); $i++) {
    $name = dns_name_dec($p, $o); if ($o + 10 > strlen($p)) break;
    $r = unpack('ntype/ncls/Nttl/nlen', substr($p, $o, 10)); $o += 10; $start = $o; $len = $r['len'];
    $d = null;
    if ($r['type'] === 12 || $r['type'] === 5) { $x = $o; $d = dns_name_dec($p, $x); }
    elseif ($r['type'] === 1 && $len === 4) $d = inet_ntop(substr($p, $o, 4));
    elseif ($r['type'] === 28 && $len === 16) $d = inet_ntop(substr($p, $o, 16));
    elseif ($r['type'] === 33 && $len >= 6) { $x = $o + 6; $d = [unpack('n', substr($p, $o + 4, 2))[1], dns_name_dec($p, $x)]; }
    elseif ($r['type'] === 16) { $d = []; $x = $o; while ($x < $start + $len) { $l = ord($p[$x]); $kv = substr($p, $x + 1, $l); $x += $l + 1;
      if ($kv === '') continue; $eq = strpos($kv, '='); if ($eq === false) $d[$kv] = ''; else $d[strtolower(substr($kv, 0, $eq))] = substr($kv, $eq + 1); } }
    $out[] = [$name, $r['type'], $d];
    $o = $start + $len;
  }
  return $out;
}
const MDNS_TYPES = ['_services._dns-sd._udp.local', '_device-info._tcp.local', '_airplay._tcp.local', '_raop._tcp.local', '_googlecast._tcp.local',
  '_ipp._tcp.local', '_ipps._tcp.local', '_printer._tcp.local', '_pdl-datastream._tcp.local', '_scanner._tcp.local', '_uscan._tcp.local', '_hap._tcp.local',
  '_homekit._tcp.local', '_matter._tcp.local', '_esphomelib._tcp.local', '_http._tcp.local', '_smb._tcp.local', '_afpovertcp._tcp.local',
  '_workstation._tcp.local', '_companion-link._tcp.local', '_sleep-proxy._udp.local', '_spotify-connect._tcp.local', '_sonos._tcp.local',
  '_ssh._tcp.local', '_sftp-ssh._tcp.local', '_rfb._tcp.local', '_amzn-wplay._tcp.local', '_androidtvremote2._tcp.local', '_hue._tcp.local',
  '_shelly._tcp.local', '_qdiscover._tcp.local', '_home-assistant._tcp.local', '_axis-video._tcp.local', '_daap._tcp.local', '_touch-able._tcp.local',
  '_mqtt._tcp.local', '_elg._tcp.local', '_nvstream._tcp.local', '_meshcop._udp.local', '_trel._udp.local', '_viziocast._tcp.local', '_roku-rcp._tcp.local'];
// TXT keys that say what it is (the model first)
const MDNS_MODEL_KEYS = ['md', 'model', 'am', 'usb_mdl', 'ty', 'product', 'mdl', 'modelname', 'device', 'hw', 'fn'];
// ask the whole network (and every device straight, for the shy ones); listen ~3 s → ip → {host, services, model, txt}
function ident_mdns(array $ips = []): array {
  $s = @stream_socket_client('udp://224.0.0.251:5353', $en, $es, 2); if (!$s) return [];
  stream_set_blocking($s, false);
  $pk = []; foreach (array_chunk(MDNS_TYPES, 12) as $c) $pk[] = dns_query($c);
  foreach ($pk as $q) @fwrite($s, $q);
  // the same questions to each device on its own address (answers come from devices that ignore multicast from us)
  $direct = [];
  foreach (array_slice($ips, 0, 400) as $ip) { $d = @stream_socket_client("udp://$ip:5353", $en, $es, 1); if ($d) { stream_set_blocking($d, false); @fwrite($d, $pk[0]); @fwrite($d, $pk[1]); $direct[] = $d; } }
  $recs = []; $end = microtime(true) + 3.0;
  while (microtime(true) < $end) {
    $r = array_merge([$s], $direct); $w = $e = null;
    if (@stream_select($r, $w, $e, 0, 250000) > 0) foreach ($r as $sock) while (($pkt = @stream_socket_recvfrom($sock, 9000, 0, $peer)) !== false && $pkt !== '') {
      $ip = trim(preg_replace('/:\d+$/', '', (string) $peer), '[]'); foreach (dns_records($pkt) as $x) $recs[] = [$ip, $x];
    }
  }
  fclose($s); foreach ($direct as $d) fclose($d);
  // put together: service types, instances → host + TXT, hosts → address
  $hostIp = []; $inst = []; $byIp = [];
  // (names compare without case; the instance keeps the case it was given, for its label)
  foreach ($recs as [$from, [$name0, $type, $d]]) {
    $name = strtolower($name0);
    if ($type === 1 && is_string($d)) { $hostIp[$name] = $d; continue; }
    if ($type === 33 && is_array($d)) { $inst[$name]['srv'] = $d; $inst[$name]['label'] = $inst[$name]['label'] ?? $name0; }
    if ($type === 16 && is_array($d)) { $inst[$name]['txt'] = ($inst[$name]['txt'] ?? []) + $d; $inst[$name]['label'] = $inst[$name]['label'] ?? $name0; }
    if ($type === 12 && is_string($d) && $name !== '_services._dns-sd._udp.local') { $k = strtolower($d); $inst[$k]['svc'] = $name; $inst[$k]['label'] = $d; $inst[$k]['from'] = $from; }
    if ($type === 33 || $type === 16) { $inst[$name]['from'] = $inst[$name]['from'] ?? $from; }
  }
  foreach ($inst as $iname0 => $x) {
    $iname = (string) ($x['label'] ?? $iname0);
    $host = is_array($x['srv'] ?? null) ? strtolower((string) $x['srv'][1]) : '';
    $ip = ($host !== '' ? ($hostIp[$host] ?? '') : '') ?: (string) ($x['from'] ?? '');
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) continue;
    $b = &$byIp[$ip];
    $b['host'] = $b['host'] ?? ($host !== '' ? preg_replace('/\.local$/', '', $host) : '');
    $svc = (string) ($x['svc'] ?? ''); if ($svc === '' && preg_match('/^[^.]+\.(_[^.]+\._(tcp|udp))\.local$/', $iname, $m)) $svc = $m[1] . '.local';
    if ($svc !== '') { $short = preg_replace('/\.local$/', '', $svc); $b['services'][$short] = true; }
    $label = preg_replace('/\._[^.]+\._(tcp|udp)\.local$/', '', $iname); if ($label !== $iname && $label !== '' && empty($b['name'])) $b['name'] = mb_substr(stripcslashes($label), 0, 80);
    foreach ((array) ($x['txt'] ?? []) as $k => $v) { if ($v === '' || strlen((string) $v) > 120) continue; $b['txt'][$k] = mb_substr((string) $v, 0, 120);
      // (Samba and NAS boxes say they are an Xserve or a RackMac only so a Mac shows a server icon: not a model)
      if (empty($b['model']) && in_array($k, MDNS_MODEL_KEYS, true) && !preg_match('/^[0-9a-f]{12,}$/i', (string) $v) && !preg_match('/^(Xserve|RackMac|MacSamba|PowerBook|TimeCapsule)\d*(,\d+)?$/i', (string) $v)) $b['model'] = mb_substr((string) $v, 0, 80); }
    unset($b);
  }
  foreach ($byIp as &$b) { $b['services'] = array_keys($b['services'] ?? []); if (isset($b['txt'])) $b['txt'] = array_slice($b['txt'], 0, 20, true); } unset($b);
  return $byIp;
}

// ------------------------------------------------------------------ NetBIOS name status (UDP 137) → ip → {name, group, mac}
function ident_nbns(array $ips): array {
  $q = pack('nnnnnn', 0x4e42, 0, 1, 0, 0, 0) . "\x20" . 'CKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' . "\0" . pack('nn', 0x21, 1);
  $socks = [];
  foreach (array_slice($ips, 0, 400) as $ip) { $s = @stream_socket_client("udp://$ip:137", $en, $es, 1); if ($s) { stream_set_blocking($s, false); @fwrite($s, $q); $socks[$ip] = $s; } }
  $out = []; $end = microtime(true) + 2.0;
  while ($socks && microtime(true) < $end) {
    $r = array_values($socks); $w = $e = null;
    if (@stream_select($r, $w, $e, 0, 200000) > 0) foreach ($r as $s) {
      $ip = array_search($s, $socks, true); $p = @fread($s, 2000);
      if ($p !== false && strlen($p) > 57) {
        $o = 12; dns_name_dec($p, $o); $o += 10; $cnt = ord($p[$o] ?? "\0"); $o++; $name = ''; $group = '';
        for ($i = 0; $i < $cnt && $o + 18 <= strlen($p); $i++) {
          $nm = rtrim(substr($p, $o, 15)); $suf = ord($p[$o + 15]); $fl = unpack('n', substr($p, $o + 16, 2))[1]; $o += 18;
          if ($suf === 0x00 && !($fl & 0x8000) && $name === '') $name = $nm; elseif ($suf === 0x00 && ($fl & 0x8000) && $group === '') $group = $nm;
        }
        $mac = strlen($p) >= $o + 6 ? implode(':', str_split(bin2hex(substr($p, $o, 6)), 2)) : '';
        if ($name !== '') $out[(string) $ip] = ['name' => $name, 'group' => $group, 'mac' => $mac === '00:00:00:00:00:00' ? '' : $mac];
      }
      fclose($s); unset($socks[$ip]);
    }
  }
  foreach ($socks as $s) fclose($s);
  return $out;
}

// ------------------------------------------------------------------ Proxmox (its API, with a read-only token)
function pve_get(array $h, string $path): array {
  $url = rtrim((string) $h['url'], '/') . '/api2/json' . $path;
  $a = http_req($url, ['timeout' => 8, 'insecure' => true,   // (a Proxmox host has its own certificate, on the home network)
    'headers' => ["Authorization: PVEAPIToken={$h['id']}={$h['secret']}", 'Accept: application/json']]);
  $b = $a['body']; $code = $a['code'];
  if ($code === 0) throw new RuntimeException('no answer from ' . parse_url($url, PHP_URL_HOST));
  if ($code === 401) throw new RuntimeException('the token was refused (401): check its ID and secret');
  if ($code === 403) throw new RuntimeException('the token may not read this (403): give it the PVEAuditor role on /');
  if ($code >= 400) throw new RuntimeException("Proxmox said $code");
  $j = json_decode((string) $b, true); return is_array($j['data'] ?? null) ? $j['data'] : [];
}
const PVE_OS = ['l26' => 'Linux', 'l24' => 'Linux 2.4', 'win11' => 'Windows 11', 'win10' => 'Windows 10', 'win8' => 'Windows 8', 'win7' => 'Windows 7', 'wxp' => 'Windows XP',
  'w2k8' => 'Windows Server 2008', 'w2k3' => 'Windows Server 2003', 'other' => 'other', 'solaris' => 'Solaris', 'debian' => 'Debian', 'ubuntu' => 'Ubuntu', 'alpine' => 'Alpine',
  'centos' => 'CentOS', 'fedora' => 'Fedora', 'archlinux' => 'Arch Linux', 'opensuse' => 'openSUSE', 'gentoo' => 'Gentoo', 'nixos' => 'NixOS', 'devuan' => 'Devuan', 'unmanaged' => 'unmanaged'];
function ident_proxmox(array $hosts): array {
  $vms = []; $nodes = []; $errors = [];
  foreach ($hosts as $h) {
    if (empty($h['url']) || empty($h['id']) || empty($h['secret'])) continue;
    $where = (string) parse_url((string) $h['url'], PHP_URL_HOST);
    try {
      $st = pve_get($h, '/cluster/status'); $cl = '';   // a cluster names itself in the same list (type cluster); a lone node has none
      foreach ($st as $n) if (($n['type'] ?? '') === 'cluster' && !empty($n['name'])) $cl = (string) $n['name'];
      foreach ($st as $n) if (($n['type'] ?? '') === 'node' && !empty($n['ip']) && !isset($nodes[(string) $n['ip']])) {
        $node = ['name' => (string) $n['name'], 'online' => !empty($n['online']), 'via' => $where, 'cluster' => $cl];
        // the node itself (PVEAuditor may read it): version, CPU, memory, load, uptime
        if ($node['online']) try { $ns = pve_get($h, '/nodes/' . rawurlencode($node['name']) . '/status');
          $ci = (array) ($ns['cpuinfo'] ?? []); $mem = (array) ($ns['memory'] ?? []); $rfs = (array) ($ns['rootfs'] ?? []);
          $node['pve'] = ['version' => preg_replace('~^pve-manager/([\d.]+).*$~', '$1', (string) ($ns['pveversion'] ?? '')), 'kernel' => preg_replace('~^Linux (\S+).*$~', '$1', (string) ($ns['kversion'] ?? '')),
            'cpuModel' => trim((string) ($ci['model'] ?? '')), 'cores' => (int) ($ci['cpus'] ?? 0), 'sockets' => (int) ($ci['sockets'] ?? 0), 'cpuPct' => round(100 * (float) ($ns['cpu'] ?? 0), 1),
            'ramTotal' => (int) ($mem['total'] ?? 0), 'ramUsed' => (int) ($mem['used'] ?? 0), 'rootTotal' => (int) ($rfs['total'] ?? 0), 'rootUsed' => (int) ($rfs['used'] ?? 0),
            'load' => implode(' ', array_slice((array) ($ns['loadavg'] ?? []), 0, 3)), 'uptime' => (int) ($ns['uptime'] ?? 0)];
        } catch (Throwable $e) { /* the list still has the node */ }
        $nodes[(string) $n['ip']] = $node;
      }
      foreach (pve_get($h, '/cluster/resources?type=vm') as $v) {
        $type = (string) ($v['type'] ?? ''); if (!in_array($type, ['qemu', 'lxc'], true)) continue;
        $vmid = (int) $v['vmid']; $node = (string) $v['node'];
        try { $cfg = pve_get($h, "/nodes/$node/$type/$vmid/config"); } catch (Throwable $e) { $cfg = []; }
        $os = (string) ($cfg['ostype'] ?? '');
        foreach ($cfg as $k => $val) {
          if (!preg_match('/^net\d+$/', (string) $k)) continue;
          if (!preg_match('/([0-9A-F]{2}(?::[0-9A-F]{2}){5})/i', (string) $val, $m)) continue;
          $ipc = preg_match('/(?:^|,)ip=([\d.]+)/', (string) $val, $mm) ? $mm[1] : '';
          $vms[strtolower($m[1])] = ['name' => (string) ($v['name'] ?? "VM $vmid"), 'vmid' => $vmid, 'kind' => $type === 'lxc' ? 'container' : 'vm', 'node' => $node,
            'status' => (string) ($v['status'] ?? ''), 'os' => PVE_OS[$os] ?? $os, 'nic' => (string) $k, 'ip' => $ipc, 'tags' => (string) ($v['tags'] ?? ''), 'via' => $where,
            'cpus' => (int) ($v['maxcpu'] ?? 0), 'ram' => (int) ($v['maxmem'] ?? 0), 'ramUsed' => (int) ($v['mem'] ?? 0), 'disk' => (int) ($v['maxdisk'] ?? 0), 'cpuPct' => round(100 * (float) ($v['cpu'] ?? 0), 1), 'uptime' => (int) ($v['uptime'] ?? 0)];
        }
      }
    } catch (Throwable $e) { $errors[] = "$where: " . $e->getMessage(); }
  }
  return ['at' => time(), 'vms' => $vms, 'nodes' => $nodes, 'errors' => $errors];
}

// ------------------------------------------------------------------ DHCP: what a request says (shared with daemon/dhcp.php)
// a packet (BOOTP + options) → [mac, host, vendor, prl, req ip] or null
function dhcp_parse(string $p): ?array {
  if (strlen($p) < 240 || ord($p[0]) !== 1 || substr($p, 236, 4) !== "\x63\x82\x53\x63") return null;
  $mac = implode(':', str_split(bin2hex(substr($p, 28, 6)), 2));
  $o = 240; $opt = [];
  while ($o < strlen($p)) { $c = ord($p[$o]); if ($c === 255) break; if ($c === 0) { $o++; continue; } $l = ord($p[$o + 1] ?? "\0"); $opt[$c] = substr($p, $o + 2, $l); $o += 2 + $l; }
  $type = isset($opt[53]) ? ord($opt[53]) : 0; if (!in_array($type, [1, 3, 8], true)) return null;   // discover, request, inform
  $prl = isset($opt[55]) ? implode(',', array_map('ord', str_split($opt[55]))) : '';
  $clean = fn ($s) => mb_substr(preg_replace('/[^\x20-\x7e]/', '', (string) $s), 0, 80);
  return ['mac' => $mac, 'host' => $clean($opt[12] ?? ''), 'vendor' => $clean($opt[60] ?? ''), 'prl' => $prl, 'ip' => isset($opt[50]) && strlen($opt[50]) === 4 ? inet_ntop($opt[50]) : '',
    'fqdn' => isset($opt[81]) ? $clean(substr($opt[81], 3)) : ''];
}
// the OS a request points to (the vendor class first, then known option lists) → [os, why]
function dhcp_os(array $d): array {
  $v = strtolower((string) ($d['vendor'] ?? '')); $prl = (string) ($d['prl'] ?? ''); $h = strtolower((string) ($d['host'] ?? ''));
  if (preg_match('/^android-dhcp-(\d+)/', $v, $m)) return ["Android $m[1]", "its DHCP vendor class ($d[vendor])"];
  if (str_starts_with($v, 'msft 5.0')) return ['Windows', "its DHCP vendor class ($d[vendor])"];
  if (str_starts_with($v, 'msft')) return ['Windows (old)', "its DHCP vendor class ($d[vendor])"];
  if (str_contains($v, 'udhcp')) return ['Linux (embedded, BusyBox)', "its DHCP vendor class ($d[vendor])"];
  if (str_contains($v, 'dhcpcd')) return [preg_match('/android/i', $v) ? 'Android' : 'Linux (dhcpcd)', "its DHCP vendor class ($d[vendor])"];
  if (str_contains($v, 'espressif') || str_contains($h, 'esp')) return ['ESP32 / ESP8266 (smart device)', $v !== '' ? "its DHCP vendor class ($d[vendor])" : "its DHCP name ($d[host])"];
  if (str_contains($v, 'cisco') || str_contains($v, 'polycom') || str_contains($v, 'yealink')) return [$d['vendor'], 'its DHCP vendor class'];
  $set = $prl === '' ? [] : explode(',', $prl);
  if ($set && in_array('108', $set, true) && in_array('114', $set, true)) return ['Apple (iOS / macOS, recent)', 'the DHCP options it asks for (108, 114: Apple)'];
  if ($set && $set[0] === '1' && in_array('121', $set, true) && in_array('95', $set, true) && in_array('252', $set, true)) return ['Apple (iOS / macOS)', 'the DHCP options it asks for (Apple’s list)'];
  if ($set && in_array('249', $set, true) && in_array('252', $set, true)) return ['Windows', 'the DHCP options it asks for (249, 252: Windows)'];
  if ($prl === '1,3,6,15,26,28,51,58,59,43' || $prl === '1,3,6,15,26,28,51,58,59,43,114' || $prl === '1,3,6,15,26,28,51,58,59,43,114,108') return ['Android', 'the DHCP options it asks for (Android’s list)'];
  if ($prl === '1,3,6,12,15,28,42' || $prl === '1,3,28,6' || $prl === '1,3,6,15,28,33') return ['Linux (embedded)', 'the DHCP options it asks for (a small list)'];
  if ($set && in_array('119', $set, true) && in_array('121', $set, true) && in_array('42', $set, true)) return ['Linux', 'the DHCP options it asks for (a Linux client’s list)'];
  return ['', ''];
}

// ------------------------------------------------------------------ what a device's own web pages say: make, model, name, firmware, serial
// Many products answer a known "about me" address. Only tried where the scan saw the port open; each answer kept a day.
const IDENT_WEB = [   // [port, path, brand parser]
  [8060, '/query/device-info', 'roku'], [1400, '/xml/device_description.xml', 'upnpxml'], [8008, '/setup/eureka_info?params=name,device_info,build_info', 'cast'],
  [80, '/shelly', 'shelly'], [80, '/cm?cmnd=Status%200', 'tasmota'], [80, '/api/config', 'hue'], [443, '/api/config', 'hue'],
  [8080, '/cgi-bin/authLogin.cgi', 'qnap'], [443, '/cgi-bin/authLogin.cgi', 'qnap'], [80, '/cgi-bin/authLogin.cgi', 'qnap'],
  [80, '/', 'page'], [443, '/', 'page'], [8080, '/', 'page'], [8443, '/', 'page'], [8006, '/', 'page'], [5000, '/', 'page'], [5001, '/', 'page'], [8123, '/', 'page'], [9000, '/', 'page']];
function ident_web_parse(string $kind, string $b, array $hdr, string $cert): ?array {
  $x = fn ($t) => preg_match("~<$t>\s*([^<]{1,160})\s*</$t>~i", $b, $m) ? html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
  $j = $b !== '' && ($b[0] === '{' || $b[0] === '[') ? json_decode($b, true) : null;
  switch ($kind) {
    case 'roku': return $x('vendor-name') === '' && $x('model-name') === '' ? null : ['maker' => $x('vendor-name') ?: 'Roku', 'model' => trim($x('model-name') . ' ' . $x('model-number')),
      'name' => $x('user-device-name') ?: $x('friendly-device-name'), 'fw' => $x('software-version'), 'serial' => $x('serial-number'), 'how' => 'its Roku device-info'];
    case 'upnpxml': return $x('manufacturer') === '' ? null : ['maker' => $x('manufacturer'), 'model' => trim($x('modelName') . ' ' . $x('modelNumber')), 'name' => $x('roomName') ?: $x('friendlyName'),
      'fw' => $x('softwareVersion') ?: $x('displayVersion'), 'serial' => $x('serialNum') ?: $x('serialNumber'), 'how' => 'its device description'];
    case 'cast': return !is_array($j) || empty($j['name']) ? null : ['maker' => (string) ($j['device_info']['manufacturer'] ?? 'Google'), 'model' => (string) ($j['device_info']['model_name'] ?? 'Chromecast'),
      'name' => (string) $j['name'], 'fw' => (string) ($j['build_info']['cast_build_revision'] ?? ''), 'how' => 'its Google Cast info'];
    case 'shelly': return !is_array($j) || (empty($j['type']) && empty($j['model'])) ? null : ['maker' => 'Shelly (Allterco)', 'model' => (string) ($j['model'] ?? $j['type']),
      'name' => (string) ($j['name'] ?? ''), 'fw' => (string) ($j['fw'] ?? $j['ver'] ?? $j['fw_id'] ?? ''), 'serial' => (string) ($j['mac'] ?? ''), 'how' => 'its Shelly /shelly answer'];
    case 'tasmota': return !is_array($j) || empty($j['StatusFWR']) ? null : ['maker' => 'Tasmota', 'model' => (string) ($j['StatusFWR']['Hardware'] ?? ''),
      'name' => (string) ($j['Status']['DeviceName'] ?? (is_array($j['Status']['FriendlyName'] ?? null) ? $j['Status']['FriendlyName'][0] : '')), 'fw' => (string) ($j['StatusFWR']['Version'] ?? ''), 'how' => 'its Tasmota status'];
    case 'hue': return !is_array($j) || empty($j['bridgeid']) ? null : ['maker' => 'Philips Hue (Signify)', 'model' => 'Hue Bridge ' . ($j['modelid'] ?? ''), 'name' => (string) ($j['name'] ?? ''),
      'fw' => (string) ($j['swversion'] ?? ''), 'serial' => (string) $j['bridgeid'], 'how' => 'its Hue bridge config'];
    case 'qnap': return $x('modelName') === '' && $x('displayModelName') === '' ? null : ['maker' => 'QNAP', 'model' => $x('displayModelName') ?: $x('modelName'), 'name' => $x('hostname'),
      'fw' => trim($x('version') . ' ' . $x('build')), 'how' => 'its QNAP sign-in page'];
    case 'page': {
      $t = preg_match('~<title[^>]*>\s*([^<]{1,120})~i', $b, $m) ? trim(html_entity_decode($m[1], ENT_QUOTES, 'UTF-8')) : '';
      $srv = (string) ($hdr['server'] ?? ''); if ($t === '' && $srv === '' && $cert === '') return null;
      return ['title' => $t, 'server' => mb_substr($srv, 0, 80), 'cert' => $cert, 'how' => 'its web page'];
    }
  }
  return null;
}
function ident_web(array $dev, array $old): array {
  if (!function_exists('curl_multi_init')) return $old;
  $now = time(); $jobs = [];
  foreach ($dev as $d) {
    $ip = (string) ($d['ip'] ?? ''); $ports = array_map('intval', (array) ($d['ports'] ?? [])); if ($ip === '' || !$ports) continue;
    if (($old[$ip]['at'] ?? 0) > $now - 86400) continue;   // (asked today already)
    foreach (IDENT_WEB as [$port, $path, $kind]) if (in_array($port, $ports, true)) $jobs[] = [$ip, $port, $path, $kind];
    if (count($jobs) > 240) break;
  }
  if (!$jobs) return $old;
  $mh = curl_multi_init(); $hs = []; $hdrs = [];
  foreach ($jobs as $k => [$ip, $port, $path, $kind]) {
    $tls = in_array($port, [443, 8443, 8006, 5001], true);
    $h = curl_init(($tls ? 'https' : 'http') . "://$ip:$port$path"); $hdrs[$k] = [];
    curl_setopt_array($h, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_CONNECTTIMEOUT => 2, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0,
      CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 2, CURLOPT_USERAGENT => 'NetCraft/1.0 (device identify)', CURLOPT_CERTINFO => $tls, CURLOPT_RANGE => '0-65535',
      CURLOPT_HEADERFUNCTION => function ($c, $line) use (&$hdrs, $k) { if (strpos($line, ':') !== false) { [$a, $b] = explode(':', $line, 2); $hdrs[$k][strtolower(trim($a))] = trim($b); } return strlen($line); }]);
    curl_multi_add_handle($mh, $h); $hs[$k] = $h;
  }
  do { $st = curl_multi_exec($mh, $run); if ($run) curl_multi_select($mh, 1.0); } while ($run && $st === CURLM_OK);
  $got = [];
  foreach ($jobs as $k => [$ip, $port, $path, $kind]) {
    $h = $hs[$k]; $code = (int) curl_getinfo($h, CURLINFO_RESPONSE_CODE); $b = (string) curl_multi_getcontent($h);
    $cert = ''; if ($kind === 'page') { $ci = @curl_getinfo($h, CURLINFO_CERTINFO); if (is_array($ci) && isset($ci[0]['Subject'])) $cert = preg_match('/CN\s*=\s*([^,\/]+)/', (string) $ci[0]['Subject'], $m) ? trim($m[1]) : ''; }
    curl_multi_remove_handle($mh, $h); curl_close($h);
    $got[$ip]['at'] = $now;
    if ($code < 200 || $code >= 400) continue;
    $r = ident_web_parse($kind, substr($b, 0, 65536), $hdrs[$k], $cert); if (!$r) continue;
    $r = array_filter(array_map(fn ($v) => mb_substr(trim((string) $v), 0, 120), $r), fn ($v) => $v !== '');
    if ($kind === 'page') $got[$ip]['pages'][(string) $port] = $r; else $got[$ip]['brand'] = ($got[$ip]['brand'] ?? []) + $r + ['port' => (string) $port];
  }
  curl_multi_close($mh);
  foreach ($got as $ip => $g) $old[$ip] = $g;
  foreach ($old as $ip => $x) if (($x['at'] ?? 0) < $now - 7 * 86400) unset($old[$ip]);
  return $old;
}

// ------------------------------------------------------------------ the task: every 10 minutes
function ident_task(): string {
  $set = jread('ident-settings', []); $dev = jread('devices', ['devices' => []])['devices'] ?? [];
  $ips = array_values(array_filter(array_map(fn ($d) => (string) ($d['ip'] ?? ''), $dev), fn ($ip) => filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)));
  $id = jread('ident', []); $said = [];
  $m = ident_mdns($ips); if ($m || !isset($id['mdns'])) { $old = (array) ($id['mdns'] ?? []); foreach ($m as $ip => $x) $old[$ip] = $x + ['at' => time()];
    foreach ($old as $ip => $x) if (($x['at'] ?? 0) < time() - 7 * 86400) unset($old[$ip]); $id['mdns'] = $old; }
  $said[] = count($m) . ' by mDNS';
  $n = ident_nbns($ips); $old = (array) ($id['nbns'] ?? []); foreach ($n as $ip => $x) $old[$ip] = $x + ['at' => time()];
  foreach ($old as $ip => $x) if (($x['at'] ?? 0) < time() - 7 * 86400) unset($old[$ip]); $id['nbns'] = $old;
  $said[] = count($n) . ' by NetBIOS';
  $id['web'] = ident_web($dev, (array) ($id['web'] ?? [])); $said[] = count(array_filter($id['web'], fn ($x) => !empty($x['brand']) || !empty($x['pages']))) . ' by their web pages';
  $hosts = (array) ($set['proxmox'] ?? []);
  if ($hosts) { $p = ident_proxmox($hosts); $id['proxmox'] = $p; $said[] = count($p['vms']) . ' VMs/containers from Proxmox' . ($p['errors'] ? ' (' . count($p['errors']) . ' failed)' : ''); }
  else unset($id['proxmox']);
  $id['at'] = time(); jwrite('ident', $id);
  return implode(', ', $said);
}

// what is known of one device (by MAC and IPv4) → ['name', 'kind', 'os', 'model', 'how' => [[source, words]], …] or null
function ident_for(array $d, ?array $id = null, ?array $dhcp = null): ?array {
  static $cache = null; if ($id === null) { $cache = $cache ?? [jread('ident', []), jread('ident-dhcp', [])]; [$id, $dhcp] = $cache; }
  $mac = strtolower((string) ($d['mac'] ?? '')); $ip = (string) ($d['ip'] ?? ''); $o = ['how' => []];
  $vm = $mac !== '' ? ($id['proxmox']['vms'][$mac] ?? null) : null;
  if ($vm) { $o['name'] = $vm['name']; $o['kind'] = $vm['kind']; $o['node'] = $vm['node']; $o['vmid'] = $vm['vmid']; $o['running'] = $vm['status'] === 'running'; if ($vm['os'] !== '') $o['os'] = $vm['os'];
    $o['vm'] = array_intersect_key($vm, array_flip(['cpus', 'ram', 'ramUsed', 'disk', 'cpuPct', 'uptime', 'status', 'tags']));
    $o['how'][] = ['Proxmox', ($vm['kind'] === 'container' ? 'container' : 'VM') . " {$vm['vmid']} “{$vm['name']}” on {$vm['node']}" . ($vm['status'] ? " ({$vm['status']})" : '') . ($vm['os'] !== '' ? ", {$vm['os']}" : '')]; }
  $node = $id['proxmox']['nodes'][$ip] ?? null;
  if ($node) { $o['name'] = $o['name'] ?? $node['name']; $o['kind'] = 'hypervisor'; $o['node'] = $node['name']; if (!empty($node['cluster'])) $o['cluster'] = $node['cluster'];
    if (!empty($node['pve'])) $o['pve'] = $node['pve'];
    // its guests: every VM and container Proxmox runs on this node (running or not)
    $g = []; foreach ((array) ($id['proxmox']['vms'] ?? []) as $mac => $v) if (($v['node'] ?? '') === $node['name']) $g[$v['vmid']] = ['name' => $v['name'], 'vmid' => $v['vmid'], 'kind' => $v['kind'], 'status' => $v['status'], 'mac' => $mac, 'os' => $v['os'], 'ip' => $v['ip'] ?? '', 'cpus' => $v['cpus'] ?? 0, 'ram' => $v['ram'] ?? 0, 'disk' => $v['disk'] ?? 0, 'uptime' => $v['uptime'] ?? 0];
    ksort($g); $o['guests'] = array_values($g);
    $o['how'][] = ['Proxmox', "the Proxmox host “{$node['name']}”: " . count(array_filter($g, fn ($x) => $x['kind'] === 'vm')) . ' VMs, ' . count(array_filter($g, fn ($x) => $x['kind'] === 'container')) . ' containers']; }
  $md = $id['mdns'][$ip] ?? null;
  if ($md) { if (!empty($md['model'])) $o['model'] = $md['model']; if (empty($o['name']) && !empty($md['name'])) $o['name'] = $md['name']; elseif (empty($o['name']) && !empty($md['host'])) $o['name'] = $md['host'];
    $o['services'] = $md['services'] ?? [];
    $o['how'][] = ['mDNS', trim(($md['host'] ? "{$md['host']}.local" : '') . (!empty($md['model']) ? " · model {$md['model']}" : '') . ($o['services'] ? ' · ' . implode(' ', array_slice($o['services'], 0, 6)) : ''), ' ·')]; }
  $nb = $id['nbns'][$ip] ?? null;
  if ($nb) { if (empty($o['name'])) $o['name'] = $nb['name']; $o['os'] = $o['os'] ?? 'Windows or Samba'; $o['how'][] = ['NetBIOS', "“{$nb['name']}”" . ($nb['group'] ? " in {$nb['group']}" : '')]; }
  $dh = $mac !== '' ? ($dhcp[$mac] ?? null) : null;
  if ($dh) { [$os, $why] = dhcp_os($dh); if ($os !== '' && empty($o['os'])) $o['os'] = $os; if (empty($o['name']) && $dh['host'] !== '') $o['name'] = $dh['host'];
    $o['how'][] = ['DHCP', trim(($dh['host'] !== '' ? "calls itself “{$dh['host']}”" : '') . ($dh['vendor'] !== '' ? " · vendor class {$dh['vendor']}" : '') . ($os !== '' ? " · $os ($why)" : ''), ' ·')];
    $o['dhcp'] = ['prl' => $dh['prl'], 'vendor' => $dh['vendor']]; }
  // their own web pages (a brand's "about me" first, then the page's title / server / certificate)
  $w = $id['web'][$ip] ?? null;
  if ($w && !empty($w['brand'])) { $b = $w['brand']; foreach (['maker', 'model', 'fw', 'serial'] as $k) if (!empty($b[$k]) && empty($o[$k])) $o[$k] = $b[$k]; if (!empty($b['name']) && empty($o['name'])) $o['name'] = $b['name'];
    $o['how'][] = ['Web', trim(implode(' · ', array_filter([trim(($b['maker'] ?? '') . ' ' . ($b['model'] ?? '')), !empty($b['name']) ? "“{$b['name']}”" : '', !empty($b['fw']) ? "firmware {$b['fw']}" : '', !empty($b['serial']) ? "serial {$b['serial']}" : ''])) . " ({$b['how']}, port {$b['port']})")]; }
  if ($w && !empty($w['pages'])) foreach ($w['pages'] as $port => $pg) { $o['pages'][$port] = $pg;
    $o['how'][] = ['Web', "port $port: " . implode(' · ', array_filter([!empty($pg['title']) ? "“{$pg['title']}”" : '', !empty($pg['server']) ? "server {$pg['server']}" : '', !empty($pg['cert']) ? "certificate {$pg['cert']}" : '']))]; }
  // UPnP and SNMP (the netinfo task asks those): maker, model, what it says it is
  static $ni = null; $ni = $ni ?? (jread('netinfo', ['devices' => []])['devices'] ?? []); $n = $ni[$ip] ?? [];
  if (!empty($n['upnp'])) { $u = $n['upnp']; if (!empty($u['maker']) && empty($o['maker'])) $o['maker'] = $u['maker']; if (!empty($u['model']) && empty($o['model'])) $o['model'] = $u['model'];
    if (!empty($u['name']) && empty($o['name'])) $o['name'] = $u['name'];
    $o['how'][] = ['UPnP', implode(' · ', array_filter([trim(($u['maker'] ?? '') . ' ' . ($u['model'] ?? '')), !empty($u['name']) ? "“{$u['name']}”" : '', $u['about'] ?? '', $u['type'] ?? '']))]; }
  if (!empty($n['snmp']['sys'])) { $sy = $n['snmp']['sys']; if (!empty($sy['name']) && empty($o['name'])) $o['name'] = (string) $sy['name'];
    if (!empty($n['snmp']['qnap']['model']) && empty($o['model'])) { $o['maker'] = $o['maker'] ?? 'QNAP'; $o['model'] = (string) $n['snmp']['qnap']['model']; }
    if (!empty($n['snmp']['qnap']['firmware']) && empty($o['fw'])) $o['fw'] = (string) $n['snmp']['qnap']['firmware'];
    $o['how'][] = ['SNMP', mb_substr(implode(' · ', array_filter([!empty($sy['name']) ? "“{$sy['name']}”" : '', (string) ($sy['descr'] ?? '')])), 0, 200)]; }
  return $o['how'] ? $o : null;
}

return ['name' => 'Identify devices (Proxmox, mDNS, NetBIOS)', 'due' => function (array $last): bool { return time() - (int) ($last['at'] ?? 0) >= 590; }, 'run' => function (): string { return ident_task(); }];
