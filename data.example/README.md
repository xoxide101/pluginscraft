# data.example: what goes in data/

PluginsCraft keeps each server's own settings, state and logs in `data/` (made by the server, blocked from the web by its own .htaccess, never in git, never copied by the deploy).
This folder shows the settings files with **example values only**. To set one up by hand, copy it into `data/` and put your own values in.

| File | What it holds | Made by |
|---|---|---|
| `dynu.json` | Dynu updater: your hostnames, the SHA-256 of your Dynu IP Update Password (the password itself is never kept), how often (seconds), IPv6 on/off, updater on/off | the Dynu plugin's Save button (or copy this example) |
| `dynu-state.json`, `dynu-log.json` | last IPs sent and the update log | the updater itself |
| `scan.json` | 📡 Network scan settings: ranges (one a line, a line may carry its own ports; empty list = the server's own networks), ports, how often (seconds), scan by itself on/off | the Network scan card's Save |
| `scan-state.json`, `devices.json`, `device-names.json`, `oui.json` | the running scan, the devices found (private: your home network), reverse names, the makers list | the scan task |
| `acct-<sha256>.json` | per-account plugin data | the server |

`example.com` and `example.net` are the domains reserved for documentation: they never point at anyone's real site.
