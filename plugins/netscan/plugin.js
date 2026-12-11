/* 📡 Network scan: what is on your home network (Angry-IP-style finding), kept as devices you can watch (WhatsUp-style).
   The scan runs on the main server (the craft-tasks worker, a slice of addresses every 30 s; craft-trace pings), so this card only
   starts it and shows what it found. Owner and admins only: the list of your devices never goes in a public file.
   Ticks: Keep (stays even when not seen for a month), Watch (Status checks it every minute: uptime 24 h / 7 d / 30 d),
   Publish (marks it for Dynu: per-device names are the next step), Open (its web page, when it has one). */
CraftPlugins.define({
  id: 'netscan',
  async run(input, api) { return api.call({ do: 'scan.state' }); },
  async ui(el, input, api) {
    const E = api.el, when = (t) => (t ? new Date(t * 1000).toLocaleString() : '—');
    const ago = (t, now) => { if (!t) return '—'; const s = now - t; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : s < 172800 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago'; };
    const tip = { MAC: 'MAC address: the network card’s own number (the first half names its maker)', PTR: 'PTR: the reverse name your network’s DNS gives this address',
      IPv6: 'IPv6 addresses of this device, joined to it by its MAC (★ = the stable one: made from its MAC, or the one it has had longest). 🌐 global: on the internet, no NAT in front · 🏠 ULA: home-only (fd…) · 🔗 link-local: this segment only (fe80…) · ⏱ temporary: a privacy address that changes about daily', ULA: 'ULA: unique local address (fc00::/7, usually fd…): IPv6’s home-only kind, like 192.168.x', EUI: 'EUI-64: an IPv6 ending made from the MAC, so it stays the same', ms: 'ms: milliseconds to answer (a real ping from craft-trace; “tcp” = the quick knock on a port, half a second at most)', TTL: 'TTL: time to live in the ping’s answer, a hint at the system: 64 Linux, macOS or Android · 128 Windows · 255 network gear (a host can change its own)', CIDR: 'CIDR: a range written as address/size, e.g. /24 = 254 addresses' };
    const ab = (t) => E('abbr', { title: tip[t] }, t);
    const top = E('div'), form = E('div'), list = E('div'); el.append(top, form, list);
    let d = null, filter = 'alive', timer = 0;
    const ipIn = input && (input.value ?? input) ? String(input.value ?? input).trim() : '';
    const ranges = E('textarea', { style: { minHeight: '52px', width: '100%' }, placeholder: 'one a line: 192.168.1.0/24 · 10.0.0.10-60 · one address' });
    if (/^\d+\.\d+\.\d+\.\d+$/.test(ipIn)) ranges.value = ipIn.replace(/\.\d+$/, '.0/24');   // (“Scan around this address”)
    const msg = E('span', { class: 'cpl-dim' }), bar = E('div', { style: { height: '6px', background: 'var(--cpl-line,#ddd)', borderRadius: '3px', overflow: 'hidden', margin: '6px 0' } }, E('div', { style: { height: '100%', width: '0', background: 'var(--cpl-ok,#3a3)' } }));
    const say = (t, c = 'cpl-dim') => { msg.textContent = t; msg.className = c; };
    const call = async (body) => { try { return await api.call(body); } catch (e) { say(e.message, 'cpl-bad'); throw e; } };
    const rangeList = () => ranges.value.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);
    const runPorts = E('input', { placeholder: 'ports for this scan (empty: the settings’)', style: { width: '16em' }, title: 'Only for this scan, e.g. 554 8554 for cameras, 8006 for Proxmox, 631 9100 for printers. A range line can also carry its own: 192.168.1.50 8006 9443' });
    const start = async () => { say('Starting…'); await call({ do: 'scan.start', ranges: rangeList(), ports: runPorts.value.split(/[\s,;]+/).filter(Boolean) }); say('Scan started: the server works through 32 addresses every 30 s.', 'cpl-ok'); draw(); };
    const stop = async () => { await call({ do: 'scan.stop' }); say('Stopped.'); draw(); };
    const tick = async (ip, k, v) => { await call({ do: 'device.' + k, ip, value: v }); draw(); };
    form.append(E('div', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'What to scan (home-network addresses only, up to 1,024 at a time; ', ab('CIDR'), ', a-b ranges or single addresses; IPv6: one address or a short last part, fd00::10-ff — IPv6 devices are also found by themselves). A line can carry its own ports after it: 192.168.1.50 8006 9443. Empty = the networks the server itself is on.'),
      ranges, E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: start }, '▶ Scan'), runPorts, E('button', { onclick: stop }, '■ Stop'), msg), bar);
    const host = (a) => (String(a).includes(':') ? '[' + a + ']' : a), kind6 = { global: '🌐', ula: '🏠', link: '🔗' }, kname = { global: 'global (on the internet: no NAT in front)', ula: 'home-only (ULA)', link: 'link-local (this segment only)' };
    const cell = (v, cls) => E('td', { class: cls || '' }, v == null || v === '' ? '—' : v);
    const rowsFor = (devs) => devs.map((x) => ({ address: x.ip, name: x.name, ptr: x.ptr, mac: x.mac, maker: x.vendor, ipv6: (x.v6 || []).map((v) => v.a).join(' '), stable_ipv6: x.stable6 || '', ipv6_only: x.v6only ? 'yes' : '', ipv6_ports: (x.ports6 || []).join(' '), ports: (x.ports || []).join(' '),
      ping_ms: x.ms ?? '', tcp_ms: x.tcpms ?? '', ttl: x.ttl ?? '', system_hint: x.os || '', web: (x.web || []).map((w) => `${w.port} ${w.code} ${w.server || ''} ${w.title || ''}`.trim()).join(' | '), alive: x.alive ? 'yes' : 'no', last_seen: x.last ? new Date(x.last * 1000).toISOString() : '', keep: x.keep ? 'yes' : '', watch: x.watch ? 'yes' : '', publish: x.publish ? 'yes' : '', was: (x.was || []).join(' ') }));
    const save = (text, type, ext) => { const a = E('a', { href: URL.createObjectURL(new Blob([text], { type })), download: 'network-scan-' + new Date().toISOString().slice(0, 10) + '.' + ext }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const exp = (kind, devs) => { const rows = rowsFor(devs), keys = Object.keys(rows[0] || { address: '' });
      if (kind === 'csv') save([keys.join(','), ...rows.map((r) => keys.map((k) => /[",\n]/.test(String(r[k])) ? '"' + String(r[k]).replace(/"/g, '""') + '"' : r[k]).join(','))].join('\r\n'), 'text/csv', 'csv');
      if (kind === 'txt') { const w = keys.map((k) => Math.max(k.length, ...rows.map((r) => String(r[k]).length))); save([keys.map((k, i) => k.padEnd(w[i])).join('  '), ...rows.map((r) => keys.map((k, i) => String(r[k]).padEnd(w[i])).join('  '))].join('\r\n'), 'text/plain', 'txt'); }
      if (kind === 'xml') { const x = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
        save('<?xml version="1.0" encoding="UTF-8"?>\n<devices>\n' + rows.map((r) => '  <device>' + keys.map((k) => `<${k}>${x(r[k])}</${k}>`).join('') + '</device>').join('\n') + '\n</devices>\n', 'application/xml', 'xml'); } };
    const draw = async () => {
      clearTimeout(timer);
      try { d = await api.call({ do: 'scan.state' }); } catch (e) { list.replaceChildren(E('div', { class: 'cpl-bad' }, e.message), e.login ? E('p', { class: 'cpl-dim' }, 'Log in as the owner or an admin in any Craft app on this site, then come back.') : null); return; }
      const s = d.settings, st = d.state || {}, job = st.job, w = d.worker, alive = w && d.now - w.beat < 120, running = job && job.state === 'run';
      if (!ranges.value && !ranges.dataset.touched) ranges.placeholder = (s.auto ? 'the server’s own: ' : '') + s.ranges.join(' · ');
      top.replaceChildren(E('div', { class: 'cpl-row' },
        E('span', { class: alive ? 'cpl-ok' : 'cpl-warn' }, alive ? '● The worker is running' : '⚠ The craft-tasks worker is not running (Container Station: the pluginscraft application)'),
        E('span', { class: d.pinger && d.now - d.pinger < 900 ? 'cpl-dim' : 'cpl-warn', title: 'craft-trace pings the addresses (it needs the new trace.sh: copied in, it starts itself again)' }, d.pinger ? `· pings ${ago(d.pinger, d.now)}` : '· no pings yet'),
        E('span', { class: 'cpl-dim', title: 'The networks the server is on right now (used when the box is empty)' }, '· server on: ' + (d.own.join(', ') || '(none found)')),
        E('span', { class: 'cpl-dim', title: 'This server’s own IPv6 prefixes: an IPv6 /64 is far too big to sweep, so devices are found by asking every IPv6 device on the segment (ff02::1) and by trying each one’s MAC-made address in these prefixes' }, ' · IPv6: ' + ([...new Set((d.own6 || []).filter((o) => o.kind !== 'link').map((o) => o.prefix + '/64 ' + (o.kind === 'ula' ? '🏠' : '🌐')))].join(', ') || 'none')),
        E('span', { class: d.pinger6 && d.now - d.pinger6 < 900 ? 'cpl-dim' : 'cpl-warn', title: 'craft-trace’s IPv6 pings (needs the new trace.sh: it starts itself again)' }, d.pinger6 ? ` · v6 pings ${ago(d.pinger6, d.now)}` : ' · no IPv6 pings yet'),
        d.oui && !d.oui.n ? E('span', { class: 'cpl-warn', title: 'The makers list comes from IEEE once; it is tried again daily' }, '· makers list not loaded yet') : null));
      if (job) { const pc = Math.round(100 * job.i / Math.max(1, job.total)); bar.firstChild.style.width = pc + '%';
        if (!msg.textContent || running) say(running ? `Scanning ${job.i} of ${job.total} · ${job.found} answered · started ${ago(job.started, d.now)}` : `Last scan ${when(job.ended)}: ${job.found} of ${job.total} answered${job.state === 'stopped' ? ' (stopped)' : ''}`, running ? 'cpl-ok' : 'cpl-dim'); }
      const all = Object.values(d.devices.devices || {}), now = d.now;
      const shown = all.filter((x) => filter === 'all' || (filter === 'alive' ? x.alive : filter === 'v6' ? (x.v6 || []).length : x.keep || x.watch));
      const fbtn = (k, t) => E('button', { class: filter === k ? 'main' : '', onclick: () => { filter = k; draw(); } }, t);
      const tickBox = (x, k, title) => E('input', { type: 'checkbox', checked: !!x[k], title, onchange: (ev) => tick(x.key || x.ip, k, ev.target.checked) });
      list.replaceChildren(
        E('div', { class: 'cpl-row' }, fbtn('alive', `Answering (${all.filter((x) => x.alive).length})`), fbtn('kept', `Kept (${all.filter((x) => x.keep || x.watch).length})`), fbtn('v6', `IPv6 (${all.filter((x) => (x.v6 || []).length).length})`), fbtn('all', `All (${all.length})`),
          all.length ? E('span', { class: 'cpl-dim' }, ' Save as ') : null, ...(all.length ? ['csv', 'txt', 'xml'].map((k) => E('button', { title: `Every device in the list shown, as ${k.toUpperCase()}`, onclick: () => exp(k, shown) }, k.toUpperCase())) : [])),
        shown.length ? E('div', { style: { overflowX: 'auto' } }, E('table', { class: 'cpl-table' },
          E('tr', null, E('th', { title: 'Answering now (green), watched and down (red), not answering (grey)' }, ''), E('th', null, 'Address'), E('th', null, 'Name'), E('th', null, ab('PTR')), E('th', null, ab('MAC'), ' · maker'), E('th', null, ab('IPv6')),
            E('th', { title: 'Ports that answered (22 SSH, 80 web, 443 secure web, 445 file sharing, 3389 Remote Desktop, 8080 web)' }, 'Ports'), E('th', null, 'Ping ', ab('ms')), E('th', null, 'System (', ab('TTL'), ')'), E('th', { title: 'Web detect: what each web port says it is (Server header and page title); 🔒 = its certificate, with the date it ends' }, 'Web'), E('th', null, 'Last seen'),
            E('th', { title: 'Keep: stays in the list even when not seen for a month' }, 'Keep'), E('th', { title: 'Watch: checked every minute, with uptime (24 h / 7 days)' }, 'Watch'),
            E('th', { title: 'Publish: a Dynu name for this device (the per-device Dynu step comes next)' }, 'Publish'), E('th', null, 'Open')),
          shown.map((x) => { const web = (x.ports || []).find((p) => [443, 80, 8080].includes(p)); const stt = x.status;
            const light = stt ? (stt.ok ? '🟢' : '🔴') : x.alive ? '🟢' : '⚪';
            const name = E('input', { value: x.name || '', placeholder: 'name it', style: { width: '9em' }, onchange: (ev) => tick(x.key || x.ip, 'name', ev.target.value) });
            return E('tr', null, E('td', { title: stt ? `Watched: ${stt.up24 ?? '—'}% up in 24 h, ${stt.up7 ?? '—'}% in 7 days` : x.alive ? 'Answering' : 'Not answering' }, light),
              E('td', { class: 'cpl-mono', title: x.was && x.was.length ? 'Was: ' + x.was.join(', ') + ' (same MAC: followed)' : '' }, x.ip ? x.ip : '—', x.was && x.was.length ? ' ↺' : '', x.v6only ? E('div', { class: 'cpl-dim', style: { fontSize: '11px' }, title: 'Seen only on IPv6 so far: when its MAC shows on IPv4 too, the two cards become one (name and ticks kept)' }, 'IPv6 only') : null), E('td', null, name), cell(x.ptr, 'cpl-mono'),
              E('td', { class: 'cpl-mono' }, x.mac || '—', x.vendor ? E('div', { class: 'cpl-dim' }, x.vendor) : null),
              E('td', { class: 'cpl-mono', style: { fontSize: '11px' } }, (x.v6 || []).length ? (x.v6 || []).map((v, i) => E('div', { title: [kname[v.kind] || '', v.eui ? 'made from its MAC (EUI-64): stable' : v.temp ? 'temporary privacy address: changes about daily' : '', 'seen since ' + when(v.first), v.if ? 'on ' + v.if : '', v.ms != null ? 'ping ' + v.ms + ' ms' : ''].filter(Boolean).join(' · ') },
                (i === 0 ? '★ ' : '') + (kind6[v.kind] || '') + (v.temp ? '⏱' : '') + ' ' + v.a + (v.ms != null ? '  ' + v.ms + ' ms' : ''))) : '—',
                (x.ports6 || []).length ? E('div', { class: x.ports6On && kind6[x.v6 && x.v6[0] && x.v6[0].kind] === '🌐' ? 'cpl-warn' : 'cpl-dim', title: 'Ports open on ' + x.ports6On + (String(x.ports6On || '').match(/^[23]/) ? ': a GLOBAL address, so no NAT in front. Reachable from the internet unless the router’s IPv6 firewall blocks it.' : ' (home-only)') }, 'v6 ports: ' + x.ports6.join(' ') + ((x.ports6 || []).some((p) => !(x.ports || []).includes(p)) && !x.v6only ? ' (not on IPv4!)' : '')) : null),
              E('td', { class: 'cpl-mono' }, (x.ports || []).join(' ') || '—', E('div', null, E('input', { value: (x.myports || []).join(' '), placeholder: '+ its own', style: { width: '7em', fontSize: '11px' },
                title: 'This device’s own ports: added to every scan of it, and the first one is what Watch checks (e.g. 554 for a camera, 8006 for Proxmox)', onchange: (ev) => tick(x.key || x.ip, 'myports', ev.target.value.split(/[\s,;]+/).filter(Boolean)) }))), E('td', { title: x.ms != null ? 'A real ping (craft-trace)' : x.tcpms != null ? 'The quick knock on a port (TCP), half a second at most' : '' }, x.ms != null ? x.ms : x.tcpms != null ? 'tcp ' + x.tcpms : '—'),
              E('td', { title: x.ttl ? 'TTL ' + x.ttl : '' }, x.os || '—'),
              E('td', { style: { fontSize: '11px', maxWidth: '22em' } }, (x.web || []).length ? x.web.map((w) => E('div', { title: [w.server && 'Server: ' + w.server, w.where && 'Sends you to: ' + w.where, w.certEnds && 'Certificate ends ' + new Date(w.certEnds * 1000).toISOString().slice(0, 10)].filter(Boolean).join('\n') },
                E('a', { href: (w.tls ? 'https://' : 'http://') + host(x.ip) + ':' + w.port + '/', target: '_blank', rel: 'noopener' }, ':' + w.port), ' ', w.title || w.server || ('HTTP ' + w.code),
                w.certEnds ? E('span', { class: w.certEnds - now < 30 * 86400 ? 'cpl-warn' : 'cpl-dim' }, ' 🔒' + new Date(w.certEnds * 1000).toISOString().slice(0, 10)) : null)) : '—'),
              E('td', { class: 'cpl-dim' }, ago(x.last, now)),
              E('td', null, tickBox(x, 'keep', 'Keep it in the list')), E('td', null, tickBox(x, 'watch', 'Check it every minute (keeps it too)')),
              E('td', null, tickBox(x, 'publish', 'Mark it for Dynu. Publishing makes this device findable from the internet: in the router’s IPv6 firewall allow only the ports you mean to open.')),
              E('td', null, web ? E('a', { href: (web === 443 ? 'https://' : 'http://') + host(x.ip) + (web === 8080 ? ':8080' : '') + '/', target: '_blank', rel: 'noopener', title: 'Open its web page' }, '↗') : ''));
          }))) : E('p', { class: 'cpl-dim' }, all.length ? 'Nothing in this view.' : 'No devices yet: press ▶ Scan.'),
        E('details', { style: { margin: '10px 0' } }, E('summary', null, '⚙ Settings'), (() => {
          const ports = E('input', { value: s.ports.join(' '), style: { width: '20em' }, title: 'Ports tried on each address (16 at most)' });
          const every = E('select', null, [[3600, '1 hour'], [21600, '6 hours'], [43200, '12 hours'], [86400, '1 day'], [604800, '1 week']].map(([v, t]) => E('option', { value: v, selected: v === s.every }, t)));
          const on = E('input', { type: 'checkbox', checked: s.on }), keepR = E('input', { type: 'checkbox', checked: !s.auto, title: 'Save the box’s list as the ranges to scan (else: the server’s own networks, found each time)' });
          return E('div', null, E('div', { class: 'cpl-row' }, E('label', null, 'Ports ', ports), E('label', null, on, ' scan by itself every ', every), E('label', null, keepR, ' use the box’s list (not the server’s own networks)')),
            E('button', { class: 'main', onclick: async () => { await call({ do: 'scan.save', ports: ports.value.split(/[\s,;]+/), every: +every.value, on: on.checked, ranges: keepR.checked ? rangeList() : [] }); api.toast('Saved'); draw(); } }, 'Save'),
            E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'MAC addresses and IPv6 neighbours are only seen on the server’s own network segment. A device that moves to another address keeps its card (followed by its MAC; phones’ private random MACs cannot be followed).'));
        })()));
      if (running) timer = setTimeout(draw, 10000);
    };
    ranges.addEventListener('input', () => { ranges.dataset.touched = '1'; });
    draw();
  },
});
