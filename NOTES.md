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
