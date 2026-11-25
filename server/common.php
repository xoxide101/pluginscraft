<?php
/* PluginsCraft server side: what the tasks and the tools' server calls share.
   - data/: settings, state and logs (made here, blocked from the web by its own .htaccess, never copied by the deploy)
   - http(): web requests (IPv4 only when asked: what the internet sees of this house); doh(): DNS over HTTPS
   - own_ipv6(): this server's own fixed IPv6 (global, not temporary; the one made from the card's MAC first)
   - craft_user(): the person behind a Craft login token (asked of AccountCraft beside PluginsCraft) */
declare(strict_types=1);
const PC_DATA = __DIR__ . '/../data';
function pc_data(): string {
  if (!is_dir(PC_DATA)) @mkdir(PC_DATA, 0775, true);
  $h = PC_DATA . '/.htaccess'; if (!is_file($h)) @file_put_contents($h, "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
  return PC_DATA;
}
function jread(string $name, $d = []) { $f = pc_data() . "/$name.json"; $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null; return $j === null ? $d : $j; }
function jwrite(string $name, $v): void { $f = pc_data() . "/$name.json"; file_put_contents("$f.tmp", json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX); rename("$f.tmp", $f); }
function pc_log(string $name, array $entry, int $keep = 300): void { $l = jread($name, []); array_unshift($l, ['at' => time()] + $entry); jwrite($name, array_slice($l, 0, $keep)); }
function http(string $url, bool $v4 = false, int $timeout = 12): array {
  $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'ignore_errors' => true, 'header' => "User-Agent: PluginsCraft/1.0\r\nAccept: */*\r\n"], 'socket' => $v4 ? ['bindto' => '0.0.0.0:0'] : []]);
  $body = @file_get_contents($url, false, $ctx); $code = 0;
  foreach ($http_response_header ?? [] as $h) if (preg_match('~^HTTP/\S+\s+(\d+)~', $h, $m)) $code = (int) $m[1];
  return [$code, $body === false ? '' : (string) $body];
}
function doh(string $name, string $type): array {   // → the answers' data (Google, else Cloudflare)
  foreach (['https://dns.google/resolve?name=', 'https://cloudflare-dns.com/dns-query?name='] as $u) {
    [$c, $b] = http($u . rawurlencode($name) . '&type=' . $type, false, 8); $j = json_decode($b, true);
    if ($c === 200 && is_array($j)) { $t = ['A' => 1, 'AAAA' => 28, 'TXT' => 16, 'MX' => 15][$type] ?? 0; return array_values(array_map(fn ($a) => trim((string) $a['data'], '"'), array_filter($j['Answer'] ?? [], fn ($a) => (int) $a['type'] === $t))); }
  }
  return [];
}
function own_ipv6(): string {
  $all = [];
  foreach (@file('/proc/net/if_inet6', FILE_IGNORE_NEW_LINES) ?: [] as $l) {
    $p = preg_split('/\s+/', trim($l)); if (count($p) < 6 || $p[3] !== '00') continue;
    $f = hexdec($p[4]); if ($f & 0x01 || $f & 0x20 || $f & 0x40) continue;   // (temporary, deprecated, tentative)
    $a = inet_ntop(hex2bin($p[0])); if ($a && !preg_match('/^(fd|fc)/i', $a)) $all[] = $a;
  }
  usort($all, fn ($x, $y) => (int) str_contains($y, 'ff:fe') <=> (int) str_contains($x, 'ff:fe'));
  return $all[0] ?? '';
}
function craft_user(string $tok): ?array {
  if (!preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
  $f = pc_data() . '/acct-' . hash('sha256', $tok) . '.json';
  if (is_file($f) && filemtime($f) > time() - 60) { $u = json_decode((string) file_get_contents($f), true); return is_array($u) ? $u : null; }
  $u = (string) ($_SERVER['SCRIPT_NAME'] ?? ''); $i = strpos($u, '/pluginscraft/'); $url = ($i !== false ? substr($u, 0, $i) : '') . '/accountcraft/account.php/api/me';
  $ctx = stream_context_create(['http' => ['timeout' => 4, 'ignore_errors' => true, 'header' => "x-craft-token: $tok\r\nHost: " . ($_SERVER['HTTP_HOST'] ?? 'localhost') . "\r\n"]]);
  $j = json_decode((string) @file_get_contents('http://127.0.0.1:' . ($_SERVER['SERVER_PORT'] ?? 80) . $url, false, $ctx), true);
  $usr = is_array($j) && isset($j['user']['id']) && ($j['user']['status'] ?? '') === 'active' ? $j['user'] : null;
  @file_put_contents($f, json_encode($usr ?: false));
  return $usr;
}
