/* My addresses: your internet IPv4 and IPv6 (what the world sees), and your local IPv4 and IPv6 (what your own server sees
   you at; browsers hide local addresses from pages, so PluginsCraft's server answers that: plugins/my-ip/where.php, asked
   once over IPv4 and once at the server's own IPv6 address).
   run() → { v4, v6, local4, local6, server, server6 } */
CraftPlugins.define({
  id: 'my-ip',
  async run(input, api) {
    const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => t.trim()).catch(() => '');
    const where = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const path = new URL(api.base + 'plugins/my-ip/where.php');
    const [v4, v6, here] = await Promise.all([get('https://api.ipify.org'), get('https://api6.ipify.org'), where(path.href)]);
    // over IPv6: the same page at the server's own IPv6 address (it tells which IPv6 you came from)
    let local6 = '', via6 = '';
    for (const a of (here && here.server6) || []) {
      const u = new URL(path.href); u.hostname = '[' + a + ']';
      const r = await Promise.race([where(u.href), new Promise((ok) => setTimeout(() => ok(null), 2500))]);
      if (r && r.family === 'IPv6') { local6 = r.ip; via6 = a; break; }
    }
    return { v4: /\./.test(v4) ? v4 : '', v6: /:/.test(v6) ? v6 : '', local4: here && here.family === 'IPv4' ? here.ip : '', local6, server: here ? here.server : '', server6: here ? here.server6 || [] : [], via6 };
  },
  async ui(el, input, api) {
    const E = api.el, res = E('div', { class: 'cpl-dim' }, 'Asking…');
    el.append(res);
    const r = await this.run(null, api), copyBtn = (v) => (v ? E('button', { onclick: () => api.copy(v).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, '⧉') : null);
    const row = (k, v, note) => E('tr', null, E('th', null, k), E('td', { class: 'cpl-mono' }, v || '—'), E('td', null, copyBtn(v)), E('td', { class: 'cpl-dim' }, note || ''));
    res.className = ''; res.replaceChildren(E('table', { class: 'cpl-table' },
      row('Internet IPv4', r.v4, 'shared by everything at home (through the router)'),
      row('Internet IPv6', r.v6, r.v6 ? 'this device’s own address (IPv6 is not shared)' : 'no IPv6 to the internet'),
      row('Local IPv4', r.local4, r.local4 ? `as your server ${r.server} sees you` : 'your server could not be asked'),
      row('Local IPv6', r.local6, r.local6 ? `as your server sees you over IPv6 (at ${r.via6})` : r.server6.length ? 'your server’s IPv6 did not answer (a firewall, or no IPv6 here)' : 'your server has no IPv6 address')),
      r.server6.length ? E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'Your server’s own IPv6: ' + r.server6.join(', ')) : null,
      E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'Internet addresses from ipify.org. Browsers do not show a page your local addresses; your own server tells them. On IPv6 the local and the internet address are often the same kind: a device may show a fixed one and a changing (temporary, private) one. ipconfig (Windows) or ip addr (Linux) lists them all.'));
  },
});
