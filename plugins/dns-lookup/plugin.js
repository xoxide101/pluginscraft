/* DNS lookup: any record type, asked of Cloudflare and Google side by side (a change that has not spread everywhere shows as a difference).
   run({ value: 'example.com', types: ['A', 'MX'] }) → { name, rows: [{ type, cloudflare: [..], google: [..], same }] } */
CraftPlugins.define({
  id: 'dns-lookup',
  TYPES: { A: 1, AAAA: 28, CNAME: 5, MX: 15, TXT: 16, NS: 2, SOA: 6, SRV: 33, CAA: 257, PTR: 12 },
  name(v) {
    v = String(v || '').trim().toLowerCase(); if (/^[a-z]+:\/\//.test(v)) { try { v = new URL(v).hostname; } catch (e) { /* as it is */ } }
    if (v.includes('@')) v = v.split('@').pop();
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v.split('.').reverse().join('.') + '.in-addr.arpa';   // (an IP: its reverse name)
    return v.replace(/\.$/, '');
  },
  async ask(base, name, type) {
    const r = await fetch(base + encodeURIComponent(name) + '&type=' + type, { headers: { accept: 'application/dns-json' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); return { status: j.Status, data: (j.Answer || []).filter((a) => a.type === this.TYPES[type]).map((a) => String(a.data).replace(/^"|"$/g, '').replace(/" "/g, '')).sort(), ttl: (j.Answer || [])[0] ? j.Answer[0].TTL : null };
  },
  async run(input) {
    const name = this.name(input && (input.value ?? input)); if (!name) throw new Error('A name, please.');
    const types = (input && input.types) || (name.endsWith('.in-addr.arpa') ? ['PTR'] : ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'CAA']);
    const rows = await Promise.all(types.map(async (t) => {
      const [c, g] = await Promise.all([this.ask('https://cloudflare-dns.com/dns-query?name=', name, t).catch((e) => ({ error: e.message, data: [] })), this.ask('https://dns.google/resolve?name=', name, t).catch((e) => ({ error: e.message, data: [] }))]);
      return { type: t, cloudflare: c.data, google: g.data, ttl: c.ttl ?? g.ttl, same: JSON.stringify(c.data) === JSON.stringify(g.data), nx: c.status === 3 || g.status === 3 };
    }));
    return { name, rows };
  },
  ui(el, input, api) {
    const E = api.el, box = E('textarea', { rows: 1, style: { minHeight: '34px', resize: 'vertical', fontFamily: 'inherit' }, placeholder: 'example.com, an e-mail address, a web address or an IP (several: one a line)', value: input && input.value ? String(input.value) : '' });
    const pick = E('select', null, E('option', { value: '' }, 'The usual records'), Object.keys(this.TYPES).map((t) => E('option', { value: t }, t)));
    const res = E('div');
    const go = async () => {
      const list = api.many(box.value);
      if (list.length > 1) { res.replaceChildren(E('div', { class: 'cpl-many' }, list.map((d) => { const out = E('div', { class: 'cpl-dim' }, 'Asking…'), sum = E('summary', null, d); this.run({ value: d, types: pick.value ? [pick.value] : null }).then((r) => { const diff = r.rows.filter((x) => !x.same).length; sum.append(E('span', { class: diff ? 'cpl-warn' : 'cpl-ok' }, diff ? `  ≠ ${diff}` : '  ✓')); out.className = ''; out.replaceChildren(E('table', { class: 'cpl-table' }, r.rows.filter((x) => x.cloudflare.length || x.google.length).map((x) => E('tr', null, E('td', null, x.type), E('td', { class: 'cpl-mono' }, x.cloudflare.join('\n') || '—'), E('td', { class: x.same ? 'cpl-ok' : 'cpl-warn' }, x.same ? '✓' : '≠ ' + x.google.join(', ')))))); }).catch((e) => { out.textContent = e.message; }); return E('details', null, sum, out); }))); return; }
      res.replaceChildren(E('div', { class: 'cpl-dim' }, 'Asking Cloudflare and Google…'));
      try {
        const r = await this.run({ value: list[0] || box.value, types: pick.value ? [pick.value] : null });
        res.replaceChildren(E('div', { class: 'cpl-dim', style: { margin: '6px 0' } }, r.name),
          E('table', { class: 'cpl-table' }, E('tr', null, ['Type', 'Cloudflare', 'Google', 'TTL', ''].map((x) => E('th', null, x))),
            r.rows.filter((x) => x.cloudflare.length || x.google.length || pick.value).map((x) => E('tr', null, E('td', null, x.type), E('td', { class: 'cpl-mono' }, x.cloudflare.join('\n') || '—'), E('td', { class: 'cpl-mono' }, x.same ? '(the same)' : x.google.join('\n') || '—'),
              E('td', { class: 'cpl-dim' }, x.ttl != null ? x.ttl + ' s' : ''), E('td', { class: x.same ? 'cpl-ok' : 'cpl-warn', title: x.same ? 'Both answer the same' : 'They differ: a change still spreading (or round-robin answers)' }, x.same ? '✓' : '≠')))),
          r.rows.some((x) => x.nx) ? E('div', { class: 'cpl-bad' }, 'The name does not exist (NXDOMAIN).') : null);
      } catch (e) { res.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); }
    };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } }); pick.addEventListener('change', go);
    el.append(E('div', { class: 'cpl-row' }, box, api.domainButton(box, go), pick, E('button', { class: 'main', onclick: go }, 'Look up')), res);
    if (box.value) go(); else box.focus();
  },
});
