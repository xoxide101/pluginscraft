/* Whois (RDAP): who registered a domain, when, until when, at which registrar, its name servers and status.
   RDAP is the registries' own modern whois (rdap.org finds the right registry). run({ value: 'example.com' }) → { domain, created, expires, … } */
CraftPlugins.define({
  id: 'whois',
  dom(v) {
    v = String(v || '').trim().toLowerCase(); if (/^[a-z]+:\/\//.test(v)) { try { v = new URL(v).hostname; } catch (e) { return ''; } }
    if (v.includes('@')) v = v.split('@').pop(); v = v.replace(/^www\./, '').replace(/\.$/, '');
    const p = v.split('.'); return p.length > 2 && !/^(co|com|org|net|ac|gov)$/.test(p[p.length - 2]) ? p.slice(-2).join('.') : v;   // (the registered name: mail.example.com → example.com)
  },
  async run(input) {
    const d = this.dom(input && (input.value ?? input)); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) throw new Error('A domain, please.');
    const r = await fetch('https://rdap.org/domain/' + encodeURIComponent(d), { headers: { accept: 'application/rdap+json' } }).catch(() => null);
    if (!r) throw new Error('The registry could not be asked from this page (no internet, or it does not allow it).');
    if (r.status === 404) return { domain: d, registered: false };
    if (!r.ok) throw new Error('The registry answered ' + r.status);
    const j = await r.json(), ev = (a) => ((j.events || []).find((e) => e.eventAction === a) || {}).eventDate || '';
    const ent = (role) => (j.entities || []).find((e) => (e.roles || []).includes(role)), vn = (e) => e && e.vcardArray ? ((e.vcardArray[1] || []).find((x) => x[0] === 'fn') || [])[3] || '' : '';
    const created = ev('registration'), age = created ? Math.floor((Date.now() - Date.parse(created)) / 86400000) : null;
    return { domain: d, registered: true, created, changed: ev('last changed'), expires: ev('expiration'), ageDays: age, registrar: vn(ent('registrar')), registrant: vn(ent('registrant')),
      nameservers: (j.nameservers || []).map((n) => (n.ldhName || '').toLowerCase()), status: j.status || [], source: r.url };
  },
  ui(el, input, api) {
    const E = api.el, box = E('input', { type: 'text', placeholder: 'example.com', value: input && input.value ? this.dom(input.value) : '' }), res = E('div');
    const day = (s) => (s ? new Date(s).toLocaleDateString() : '—');
    const go = async () => {
      res.replaceChildren(E('div', { class: 'cpl-dim' }, 'Asking the registry…'));
      try {
        const r = await this.run({ value: box.value });
        if (!r.registered) return res.replaceChildren(E('div', { class: 'cpl-ok' }, `${r.domain} is not registered (it is free).`));
        const young = r.ageDays != null && r.ageDays < 90, row = (k, v, c) => E('tr', null, E('th', null, k), E('td', { class: c || '' }, v));
        res.replaceChildren(E('table', { class: 'cpl-table' }, row('Domain', r.domain), row('Registered', `${day(r.created)}${r.ageDays != null ? ` (${r.ageDays.toLocaleString()} days ago)` : ''}`, young ? 'cpl-warn' : ''),
          row('Expires', day(r.expires)), row('Last changed', day(r.changed)), row('Registrar', r.registrar || '—'), r.registrant ? row('Registrant', r.registrant) : null,
          row('Name servers', r.nameservers.join(', ') || '—'), row('Status', r.status.join(', ') || '—')),
          young ? E('div', { class: 'cpl-warn' }, '⚠ A young domain: brand-new domains are a common sign of spam and scams.') : null,
          E('div', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'From ' + r.source));
      } catch (e) { res.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); }
    };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    el.append(E('div', { class: 'cpl-row' }, box, E('button', { class: 'main', onclick: go }, 'Look up')), res);
    if (box.value) go(); else box.focus();
  },
});
