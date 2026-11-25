<?php
/* 📋 My domains (a PluginsCraft task): everything about your domains, pulled once a day and kept here.
   Per domain: registration (RDAP: registrar, created, expires, status, name servers), DNS (A, AAAA, MX, SPF, DMARC, NS, from
   Dynu's own servers when they are authoritative), the website (does http:// answer, which server), Dynu email, and whether
   the Dynu updater covers it. What changed since the last pull goes into a log.
   Settings: data/domains.json { list, every }; state: data/domains-state.json; log: data/domains-log.json. */
declare(strict_types=1);
require_once __DIR__ . '/../server/common.php';
require_once __DIR__ . '/../server/dynu-lib.php';
function domains_settings(): array { return jread('domains', []) + ['list' => [], 'every' => 86400]; }
function dns_txt(string $name): array { return array_values(array_filter(doh($name, 'TXT'), 'strlen')); }
function domain_pull(string $d, string $own6, array $dynuHosts): array {
  $r = ['domain' => $d, 'at' => time()];
  // registration
  [$c, $b] = http('https://rdap.org/domain/' . rawurlencode($d), false, 15); $j = $c === 200 ? json_decode($b, true) : null;
  if (is_array($j)) {
    $ev = function (string $a) use ($j) { foreach ($j['events'] ?? [] as $e) if (($e['eventAction'] ?? '') === $a) return (string) $e['eventDate']; return ''; };
    $vn = function (string $role) use ($j) { foreach ($j['entities'] ?? [] as $e) if (in_array($role, $e['roles'] ?? [], true)) foreach ($e['vcardArray'][1] ?? [] as $v) if (($v[0] ?? '') === 'fn') return (string) $v[3]; return ''; };
    $r['reg'] = ['registered' => true, 'registrar' => $vn('registrar'), 'created' => $ev('registration'), 'expires' => $ev('expiration'), 'changed' => $ev('last changed'),
      'status' => $j['status'] ?? [], 'ns' => array_map(fn ($n) => strtolower((string) ($n['ldhName'] ?? '')), $j['nameservers'] ?? [])];
  } else $r['reg'] = ['registered' => $c === 404 ? false : null, 'error' => $c === 404 ? 'not registered' : "the registry did not answer ($c)"];
  // DNS (Dynu's own servers for A/AAAA when authoritative; the rest from public DNS)
  [$a, $aaaa] = dynu_ns($d);
  $txt = dns_txt($d); $spf = array_values(array_filter($txt, fn ($t) => stripos($t, 'v=spf1') === 0));
  $dm = array_values(array_filter(dns_txt('_dmarc.' . $d), fn ($t) => stripos($t, 'v=DMARC1') === 0));
  $mx = doh($d, 'MX'); sort($mx);
  $spfProblems = []; $lookups = 0;
  if (count($spf) > 1) $spfProblems[] = count($spf) . ' SPF records (SPF fails)';
  foreach ($spf as $s) foreach (array_slice(preg_split('/\s+/', $s), 1) as $w) {
    if (!preg_match('/^[+\-~?]?(all|include:|a\b|a:|a\/|mx\b|mx:|mx\/|ptr|ip4:|ip6:|exists:|redirect=|exp=)/i', $w)) $spfProblems[] = "unknown part “$w”";
    if (preg_match('/^[+\-~?]?(include:|a\b|a:|mx\b|mx:|ptr|exists:|redirect=)/i', $w)) $lookups++;
  }
  if ($lookups > 10) $spfProblems[] = "$lookups lookups (limit 10)";
  $r['dns'] = ['a' => $a, 'aaaa' => $aaaa, 'aaaaIs8' => $own6 !== '' && in_array($own6, $aaaa, true), 'mx' => $mx, 'dynuMail' => (bool) preg_grep('/dynu\.com\.?$/i', $mx),
    'spf' => $spf, 'spfProblems' => $spfProblems, 'dmarc' => $dm[0] ?? '', 'dmarcPolicy' => preg_match('/\bp=(\w+)/i', $dm[0] ?? '', $m) ? strtolower($m[1]) : '',
    'ns' => array_map(fn ($x) => rtrim(strtolower($x), '.'), doh($d, 'NS')), 'txt' => array_values(array_filter($txt, fn ($t) => stripos($t, 'v=spf1') !== 0))];
  // the website
  // (from outside first; a router that does not loop your own address back gives no answer: then this server's own web server, by the name)
  $head = function (string $url, string $host = '') { $ctx = stream_context_create(['http' => ['method' => 'HEAD', 'timeout' => 8, 'ignore_errors' => true, 'follow_location' => 0, 'header' => "User-Agent: PluginsCraft/1.0\r\n" . ($host ? "Host: $host\r\n" : '')]]);
    $http_response_header = []; @file_get_contents($url, false, $ctx); $code = 0; $server = ''; $loc = '';
    foreach ($http_response_header ?? [] as $h) { if (preg_match('~^HTTP/\S+\s+(\d+)~', $h, $m)) $code = (int) $m[1]; elseif (preg_match('/^Server:\s*(.+)$/i', $h, $m)) $server = trim($m[1]); elseif (preg_match('/^Location:\s*(.+)$/i', $h, $m)) $loc = trim($m[1]); }
    return ['code' => $code, 'server' => $server, 'location' => $loc]; };
  $r['web'] = $head("http://$d/") + ['via' => 'outside'];
  if (!$r['web']['code']) { $in = $head('http://127.0.0.1/', $d); if ($in['code']) $r['web'] = $in + ['via' => 'inside (this server, by name)']; }
  $r['dynuUpdater'] = in_array($d, $dynuHosts, true);
  // what needs a look
  $flags = [];
  $exp = strtotime((string) ($r['reg']['expires'] ?? '')); if ($exp) { $days = (int) floor(($exp - time()) / 86400); $r['reg']['days'] = $days; if ($days < 0) $flags[] = ['bad', 'expired']; elseif ($days < 45) $flags[] = ['bad', "expires in $days days"]; elseif ($days < 90) $flags[] = ['warn', "expires in $days days"]; }
  if ($spfProblems) $flags[] = ['bad', 'SPF: ' . implode(', ', $spfProblems)];
  if ($r['dns']['dynuMail'] && !$spf) $flags[] = ['warn', 'Dynu mail without SPF'];
  if ($r['dns']['dynuMail'] && !$dm) $flags[] = ['warn', 'mail without DMARC'];
  if ($aaaa && $own6 !== '' && !$r['dns']['aaaaIs8']) $flags[] = ['warn', 'IPv6 does not point at the main server'];
  if (!$code && $a) $flags[] = ['dim', 'no website answers'];
  $r['flags'] = $flags;
  return $r;
}
function domains_task(): array {
  $s = domains_settings(); if (!$s['list']) return ['ok' => false, 'said' => 'no domains listed'];
  @set_time_limit(600);
  $own6 = own_ipv6(); $dyn = dynu_settings()['hostnames']; $old = jread('domains-state', ['domains' => []]); $prev = [];
  foreach ($old['domains'] ?? [] as $x) $prev[$x['domain']] = $x;
  $out = []; $changes = 0;
  foreach ($s['list'] as $d) {
    $r = domain_pull($d, $own6, $dyn); $out[] = $r;
    if (isset($prev[$d])) {   // what changed since the last pull
      $p = $prev[$d]; $diff = [];
      foreach (['a', 'aaaa', 'mx', 'spf', 'dmarc', 'ns'] as $k) if (json_encode($p['dns'][$k] ?? null) !== json_encode($r['dns'][$k] ?? null)) $diff[] = strtoupper($k) . ': ' . json_encode($p['dns'][$k] ?? null) . ' → ' . json_encode($r['dns'][$k] ?? null);
      foreach (['expires', 'registrar'] as $k) if (($p['reg'][$k] ?? '') !== ($r['reg'][$k] ?? '') && ($r['reg'][$k] ?? '') !== '') $diff[] = "$k: " . ($p['reg'][$k] ?? '—') . ' → ' . $r['reg'][$k];
      if (($p['web']['code'] ?? 0) !== ($r['web']['code'] ?? 0)) $diff[] = 'website: ' . ($p['web']['code'] ?: 'none') . ' → ' . ($r['web']['code'] ?: 'none');
      if ($diff) { pc_log('domains-log', ['domain' => $d, 'changes' => $diff], 500); $changes++; }
    }
    usleep(300000);
  }
  jwrite('domains-state', ['at' => time(), 'own6' => $own6, 'domains' => $out]);
  $need = count(array_filter($out, fn ($x) => (bool) array_filter($x['flags'], fn ($f) => $f[0] !== 'dim')));
  return ['ok' => true, 'said' => count($out) . ' domains pulled' . ($changes ? ", $changes changed" : '') . ($need ? ", $need need a look" : '')];
}
return ['name' => 'My domains', 'due' => function (array $last): bool { $s = domains_settings(); return (bool) $s['list'] && time() - (int) ($last['at'] ?? 0) >= max(3600, (int) $s['every']); },
  'run' => function (): string { return (string) (domains_task()['said'] ?? ''); }];
