/* My addresses: your internet IPv4 and IPv6 (what the world sees), and your local address (what your own server sees you at;
   browsers hide local addresses from pages, so PluginsCraft's server answers that: plugins/my-ip/where.php).
   run() → { v4, v6, local: { ip, family }, server } */
CraftPlugins.define({
  id: 'my-ip',
  async run(input, api) {
    const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => t.trim()).catch(() => '');
    const [v4, v6, here] = await Promise.all([get('https://api.ipify.org'), get('https://api6.ipify.org'),
      fetch(api.base + 'plugins/my-ip/where.php', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
    return { v4: /\./.test(v4) ? v4 : '', v6: /:/.test(v6) ? v6 : '', local: here && here.local ? { ip: here.ip, family: here.family } : null, seenByServer: here ? here.ip : '', server: here ? here.server : '' };
  },
  async ui(el, input, api) {
    const E = api.el, res = E('div', { class: 'cpl-dim' }, 'Asking…');
    el.append(res);
    const r = await this.run(null, api), copyBtn = (v) => (v ? E('button', { onclick: () => api.copy(v).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, '⧉') : null);
    const row = (k, v, note) => E('tr', null, E('th', null, k), E('td', { class: 'cpl-mono' }, v || '—'), E('td', null, copyBtn(v)), E('td', { class: 'cpl-dim' }, note || ''));
    res.className = ''; res.replaceChildren(E('table', { class: 'cpl-table' },
      row('Internet IPv4', r.v4, 'shared by everything at home (through the router)'),
      row('Internet IPv6', r.v6, r.v6 ? 'this device’s own address' : 'no IPv6 to the internet'),
      row('Local (' + (r.local ? r.local.family : 'IPv4') + ')', r.local ? r.local.ip : '', r.local ? `as your server ${r.server || ''} sees you` : r.seenByServer ? `your server sees you at ${r.seenByServer} (from outside your network)` : 'your server could not be asked')),
      E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'Internet addresses from ipify.org. Browsers do not show a page your local address; your own server tells it. A device has a local address per network it is on: ipconfig (Windows) or ip addr (Linux) lists them all.'));
  },
});
