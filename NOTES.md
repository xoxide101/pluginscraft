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
- domain-check: MX, SPF (one record, unknown parts / typos, 10-lookup limit, ~all/-all), DMARC, DKIM (common selectors), A/AAAA, verdicts.
- text-clean: HTML → text, quoted-printable, base64, invisible characters, spaces, quoted lines.
- password: passwords and passphrases (crypto random, nothing sent).

## Next
- weather (server-side collector: NWS, Open-Meteo ensembles + archive, CPC outlooks; day-by-day 30-day outlook with confidence; flags for scheduling).
- A plugin maker: describe a tool, the AI writes it in this format, you review and switch it on.
