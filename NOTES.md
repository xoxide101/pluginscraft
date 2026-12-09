# PluginsCraft

Mini tools every Craft app can use (the 🧩 Tools menu, and right-click on what a tool takes).

- `craft-plugins.js`: the framework (window.CraftPlugins). MASTER COPY here; apps keep a copy in their js/ (like craft-keys.js).
  It finds PluginsCraft beside the app (`../../pluginscraft/` from `/craft/<app>/js/`), or `window.CraftPluginsBase`.
- `plugins/catalog.js`: one card per tool: id, name, icon, about, takes (types), gives, verbs (right-click labels per type), group.
- `plugins/<id>/plugin.js`: the tool: `CraftPlugins.define({ id, run(input, api) → result, ui(el, input, api) })`.
  Loaded only when used, only from PluginsCraft's own folder (never from another web address).
- Types: text, html, domain, email, ip, url, image, file, date, place.
- `api` given to tools: el() (make elements), copy(), toast(), dns(name, type) (DNS over HTTPS).

## Tools
- Domains and network: domain-check (MX, SPF incl. duplicates/typos/10 lookups, DMARC, DKIM, verdicts), dns-lookup (any type, Cloudflare and Google side by side), whois (RDAP via rdap.org; young domains flagged), ip-info (PTR, RDAP owner/network, home-connection hint, blocklists via DoH; Spamhaus refuses public DNS), my-ip (ipify for internet v4/v6; plugins/my-ip/where.php for the local address as the server sees it).
- Text: encoders (Base64, Base64URL, URL, HTML entities, quoted-printable, hex, punycode both ways (RFC 3492 decoder), JWT read, Unix time, UUID), hashes (MD5 (own), SHA-1/256/384/512 (SubtleCrypto), CRC32; text or file), text-clean.
- Security: password.

## Using them from other places
- A link: `…/pluginscraft/?tool=<id>&value=<…>` opens it.
- Any page: `<script src="…/pluginscraft/craft-plugins.js">` then CraftPlugins.open(id, { value }) or await CraftPlugins.run(id, { value }).
- The page shows `</> Use it` snippets per tool, and a guide at the bottom.
- Inline scripts: write `<\/script>` inside strings (a plain one ends the page's script).

## Next
- weather (server-side collector: NWS, Open-Meteo ensembles + archive, CPC outlooks; day-by-day 30-day outlook with confidence; flags for scheduling).
- A plugin maker: describe a tool, the AI writes it in this format, you review and switch it on.

## 📡 Network scan (2026-12-08)
Angry IP Scanner's finding + WhatsUp Gold's watching, on the parts already here (craft-tasks, craft-trace, status). Card: plugins/netscan (owner and admins; the device list is never in a public file).
- **What to scan:** a list, one a line: CIDR (/22–/32), `a-b` ranges or single addresses; home-network addresses only (10.x, 172.16–31.x, 192.168.x), 1,024 a job. Empty = the networks the server itself is on (`ip -4 addr`, container bridges left out), found each time: a new router or range is followed.
- **Ports are individual:** settings' list (default 22 80 443 445 3389 8080) < ports typed for one scan < a line's own (`192.168.1.50 8006 9443`) — plus each device's own ports (its card), added to every scan of it; Watch checks its first.
- **tasks/scan.php:** one job in data/scan-state.json with a cursor, 32 addresses a pass (the worker never stalls status or weather); TCP connects all at once; the ARP table (/proc/net/arp) gives MACs — and finds devices with every port shut (they answer the ARP question); IPv6 neighbours (`ip -6 neigh`), the stable one first (EUI-64 from its MAC, else the one seen longest); reverse names (PTR, private addresses allowed, a few a pass, data/device-names.json); makers from Wireshark's `manuf` (IEEE's list; IEEE's own site answers scripts 418), built once into data/oui.json; a private random MAC says so.
- **A device that moves** (DHCP gave it another address) is followed by its MAC: card, name and ticks go with it; `was` keeps the old addresses. Phones' private random MACs cannot be followed.
- **Ticks:** Keep (stays when not seen for 30 days), Watch (tasks/status.php: every minute, port or ping, the 1,440-minute string, uptime 24 h / 7 d / 30 d), Publish (marked for Dynu; per-device Dynu names are the next step: the IPv6 firewall note sits on the tick), Open (its web page).
- **daemon/trace.sh:** pings data/scan-targets.txt (the running scan's addresses, else kept and watched devices) into data/scan-ping/, 32 at a time, within 5 s of a new list.
- **Save as** CSV, TXT or XML (the list shown).
- Limits: MACs and IPv6 neighbours only on the server's own segment; the server reaches only networks it can route to; one scan at a time.
- Next: a watchdog response container (acts when something watched goes down: restart, alert); per-device Dynu names (`source: device:<address>`; domains.php must compare each name with its own source, not the server's IPv6).

## Server side (since 2026-11-25)
- server/common.php: data/ (blocked from the web by its own .htaccess; never copied by the deploy), jread/jwrite/pc_log, http() (IPv4 only when asked), doh(), own_ipv6() (global, not temporary, EUI-64 first), craft_user() (AccountCraft /api/me).
- server/api.php: the tools' server calls; Dynu: owner or admin only.
- server/tasks.php: craft-tasks, the scheduled worker (daemon/docker-compose.yml: Container Station application "pluginscraft", network_mode host so its IPv6 is the server's own). Each tasks/<id>.php returns ['name', 'due' => fn(last), 'run' => fn()]. Restarts itself on new code. data/tasks.json, data/tasks-beat.json, data/tasks.log.
- tasks/dynu.php: 🔄 Dynu updater. IPv4 from api.ipify.org over IPv4; IPv6 = this server's own; compares with DNS (DoH); api.dynu.com/nic/update only for wrong names (hostname list, myip, myipv6, password = SHA-256 of the IP Update Password, made in the browser). data/dynu.json, dynu-state.json, dynu-log.json.
