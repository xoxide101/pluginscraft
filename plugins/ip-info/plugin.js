/* IP info: an address's reverse name, its owner and network (RDAP: ARIN, RIPE, APNIC…), country, and a few spam blocklists.
   run({ value: '1.2.3.4' }) → { ip, ptr, network, owner, country, cidr, lists: [{ list, listed }] } */
CraftPlugins.define({
  id: 'ip-info',
  LISTS: ['bl.spamcop.net', 'psbl.surriel.com', 'dnsbl-1.uceprotect.net', 'zen.spamhaus.org'],
  async run(input, api) {
    const ip = String(input && (input.value ?? input) || '').trim().replace(/^\[|\]$/g, ''); const v4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(ip);
    if (!v4 && !/^[0-9a-f:]+$/i.test(ip)) throw new Error('An IP address, please (like 203.0.113.7).');
    const rev = v4 ? ip.split('.').reverse().join('.') : null;
    const [ptr, rd, ...bl] = await Promise.all([rev ? api.dns(rev + '.in-addr.arpa', 'PTR').catch(() => null) : null,
      fetch('https://rdap.org/ip/' + encodeURIComponent(ip), { headers: { accept: 'application/rdap+json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ...(v4 ? this.LISTS.map((l) => api.dns(rev + '.' + l, 'A').catch(() => null)) : [])]);
    const ent = rd && (rd.entities || []).find((e) => (e.roles || []).some((r) => /registrant|administrative/.test(r))), vn = (e) => e && e.vcardArray ? ((e.vcardArray[1] || []).find((x) => x[0] === 'fn') || [])[3] || '' : '';
    const cidr = rd && rd.cidr0_cidrs ? rd.cidr0_cidrs.map((c) => (c.v4prefix || c.v6prefix) + '/' + c.length).join(', ') : rd ? `${rd.startAddress} – ${rd.endAddress}` : '';
    return { ip, ptr: ptr ? ptr.answers.map((a) => a.data.replace(/\.$/, '')).join(', ') : '', network: rd ? rd.name || '' : '', owner: vn(ent) || (rd && rd.remarks ? '' : ''), country: rd ? rd.country || '' : '', cidr,
      lists: v4 ? this.LISTS.map((l, i) => { const a = bl[i] ? bl[i].answers.map((x) => x.data) : []; return { list: l, listed: a.some((x) => /^127\.0\.0\.\d+$/.test(x)), refused: a.some((x) => /^127\.255\.255\./.test(x)), answer: a.join(', ') }; }) : [],
      residential: /(^|[.-])(dsl|dyn|dynamic|pool|cable|cpe|dhcp|res|broadband|ppp|client|user|home|ip\d+|\d+-\d+-\d+-\d+)[.-]/i.test(ptr ? ptr.answers.map((a) => a.data).join(' ') : '') };
  },
  ui(el, input, api) {
    const E = api.el, box = E('input', { type: 'text', placeholder: '203.0.113.7', value: input && input.value ? String(input.value) : '' }), res = E('div');
    const go = async () => {
      res.replaceChildren(E('div', { class: 'cpl-dim' }, 'Asking…'));
      try {
        const r = await this.run({ value: box.value }, api), row = (k, v, c) => E('tr', null, E('th', null, k), E('td', { class: c || '' }, v || '—'));
        res.replaceChildren(E('table', { class: 'cpl-table' }, row('Address', r.ip), row('Reverse name', r.ptr, r.residential ? 'cpl-warn' : ''), row('Network', r.network), row('Owner', r.owner), row('Country', r.country), row('Range', r.cidr)),
          r.residential ? E('div', { class: 'cpl-warn' }, '⚠ Looks like a home or dynamic connection: real mail servers rarely send from those (a hijacked PC sending spam often does).') : null,
          r.lists.length ? E('div', { style: { marginTop: '8px' } }, E('b', null, 'Spam blocklists'), r.lists.map((x) => E('div', { class: x.refused ? 'cpl-dim' : x.listed ? 'cpl-bad' : 'cpl-ok' }, `${x.refused ? '·' : x.listed ? '✗ listed' : '✓ not listed'} · ${x.list}${x.refused ? ' (it does not answer public DNS: check on its own site)' : x.listed ? ' (' + x.answer + ')' : ''}`))) : null);
      } catch (e) { res.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); }
    };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    el.append(E('div', { class: 'cpl-row' }, box, E('button', { class: 'main', onclick: go }, 'Look up')), res);
    if (box.value) go(); else box.focus();
  },
});
