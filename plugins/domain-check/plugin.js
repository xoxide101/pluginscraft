/* Domain check: the mail records of a domain and what is wrong with them (MX, SPF, DMARC, DKIM, A/AAAA).
   Input: { value: 'example.com' | 'me@example.com' | 'https://example.com/…' }. Asks DNS over HTTPS (Cloudflare, else Google). */
CraftPlugins.define({
  id: 'domain-check',
  async run(input, api) {
    const dom = domainOf(input && (input.value ?? input)); if (!dom) throw new Error('A domain, an e-mail address or a web address, please.');
    const q = (n, t) => api.dns(n, t).catch(() => ({ status: -1, answers: [] }));
    const SEL = ['default', 'google', 'selector1', 'selector2', 'k1', 'k2', 'dkim', 'mail', 's1', 's2', 'mx', 'smtp', 'everlytickey1', 'protonmail'];
    const [mx, txt, dm, a, aaaa, ...dk] = await Promise.all([q(dom, 'MX'), q(dom, 'TXT'), q('_dmarc.' + dom, 'TXT'), q(dom, 'A'), q(dom, 'AAAA'), ...SEL.map((s) => q(s + '._domainkey.' + dom, 'TXT'))]);
    const out = { domain: dom, exists: mx.status !== 3 && txt.status !== 3, mx: [], spf: { records: [], lookups: 0, problems: [] }, dmarc: null, dkim: [], a: a.answers.filter((x) => x.type === 1).map((x) => x.data), aaaa: aaaa.answers.filter((x) => x.type === 28).map((x) => x.data), verdict: [] };
    out.mx = mx.answers.filter((x) => x.type === 15).map((x) => { const [p, h] = x.data.split(/\s+/); return { pri: +p, host: (h || '').replace(/\.$/, '') }; }).sort((x, y) => x.pri - y.pri);
    // SPF
    const spf = txt.answers.map((x) => x.data).filter((t) => /^v=spf1\b/i.test(t)); out.spf.records = spf;
    const KNOWN = /^[+\-~?]?(all|include:|a\b|a:|a\/|mx\b|mx:|mx\/|ptr|ip4:|ip6:|exists:|redirect=|exp=|v=spf1)/i;
    for (const r of spf) for (const w of r.split(/\s+/).slice(1)) {
      if (!KNOWN.test(w)) out.spf.problems.push(`unknown part “${w}” (a typo? receivers stop reading the record here)`);
      if (/^[+\-~?]?(include:|a\b|a:|mx\b|mx:|ptr|exists:|redirect=)/i.test(w)) out.spf.lookups++;
      if (/^\+?all$/i.test(w)) out.spf.problems.push('“+all” lets anyone send as this domain');
    }
    if (spf.length > 1) out.spf.problems.unshift(`${spf.length} SPF records: SPF fails for every message (keep one)`);
    if (out.spf.lookups > 10) out.spf.problems.push(`${out.spf.lookups} DNS lookups (the limit is 10): SPF fails`);
    const end = spf[0] ? (spf[0].match(/([+\-~?]?)all\b/i) || [])[1] : null;
    // DMARC
    const d = dm.answers.map((x) => x.data).find((t) => /^v=DMARC1/i.test(t));
    if (d) { const tag = (k) => ((d.match(new RegExp('\\b' + k + '=([^;]+)', 'i')) || [])[1] || '').trim(); out.dmarc = { record: d, p: tag('p').toLowerCase(), sp: tag('sp').toLowerCase(), pct: tag('pct'), rua: tag('rua'), ruf: tag('ruf') }; }
    // DKIM
    SEL.forEach((s, i) => { const t = dk[i].answers.map((x) => x.data).find((x) => /v=DKIM1|k=rsa|p=/i.test(x)); if (t) out.dkim.push({ selector: s, record: t.slice(0, 80) + (t.length > 80 ? '…' : ''), empty: /p=\s*(;|$)/.test(t) }); });
    // what it all means
    const v = out.verdict, ok = (t) => v.push(['ok', t]), warn = (t) => v.push(['warn', t]), bad = (t) => v.push(['bad', t]);
    if (!out.exists) bad('The domain does not exist in DNS.');
    else {
      out.mx.length ? ok(`Mail goes to ${out.mx.map((x) => x.host).join(', ')}.`) : warn('No MX: this domain does not take mail.');
      if (!spf.length) warn('No SPF: anyone can claim to send as this domain, and receivers trust it less.');
      else if (out.spf.problems.length) out.spf.problems.forEach(bad);
      else ok(`SPF is one record, ${out.spf.lookups} lookup${out.spf.lookups === 1 ? '' : 's'}${end === '-' ? ', strict (-all: other senders are refused)' : end === '~' ? ', soft (~all: other senders are marked, not refused)' : end === '?' ? ' (?all: no opinion about other senders)' : ''}.`);
      if (!out.dmarc) warn('No DMARC: receivers do not know what to do with mail that fails SPF / DKIM, and you get no reports.');
      else if (out.dmarc.p === 'none') warn('DMARC p=none: watching only (fine while setting up; quarantine or reject protects the domain).');
      else ok(`DMARC p=${out.dmarc.p}${out.dmarc.rua ? ', reports to ' + out.dmarc.rua : ''}.`);
      out.dkim.length ? ok(`DKIM keys found: ${out.dkim.map((x) => x.selector).join(', ')}${out.dkim.some((x) => x.empty) ? ' (one is empty: revoked)' : ''}.`) : v.push(['dim', 'No DKIM key under the usual names (a sender can use any name: the selector is in its mail’s DKIM-Signature).']);
    }
    return out;
  },
  async ui(el, input, api) {
    const E = api.el, box = E('textarea', { rows: 1, style: { minHeight: '34px', resize: 'vertical', fontFamily: 'inherit' }, placeholder: 'example.com, me@example.com or a web address (several: one a line)', value: input && input.value ? String(input.value) : '' });
    const res = E('div');
    const go = async () => {
      const list = api.many(box.value).map(domainOf).filter(Boolean);
      if (list.length > 1) { res.replaceChildren(E('div', { class: 'cpl-many' }, list.map((d) => { const out = E('div', { class: 'cpl-dim' }, 'Asking DNS…'), sum = E('summary', null, d); this.run({ value: d }, api).then((r) => { const bad = r.verdict.filter((x) => x[0] === 'bad').length, warn = r.verdict.filter((x) => x[0] === 'warn').length; sum.append(E('span', { class: bad ? 'cpl-bad' : warn ? 'cpl-warn' : 'cpl-ok' }, bad ? `  ✗ ${bad}` : warn ? `  ⚠ ${warn}` : '  ✓')); out.className = ''; out.replaceChildren(...r.verdict.map(([c, t]) => E('div', { class: 'cpl-' + c }, t))); }).catch((e) => { out.textContent = e.message; }); return E('details', null, sum, out); }))); return; }
      res.replaceChildren(E('div', { class: 'cpl-dim' }, 'Asking DNS…'));
      try {
        const r = await this.run({ value: list[0] || box.value }, api), icon = { ok: '✓', warn: '⚠', bad: '✗', dim: '·' };
        const row = (k, v) => E('tr', null, E('th', null, k), E('td', { class: 'cpl-mono' }, v));
        res.replaceChildren(
          E('div', { style: { margin: '8px 0' } }, r.verdict.map(([c, t]) => E('div', { class: 'cpl-' + c }, icon[c] + ' ' + t))),
          E('table', { class: 'cpl-table' },
            row('MX', r.mx.map((x) => `${x.pri} ${x.host}`).join('\n') || '—'), row('SPF', r.spf.records.join('\n') || '—'),
            row('DMARC', r.dmarc ? r.dmarc.record : '—'), row('DKIM', r.dkim.map((x) => `${x.selector}: ${x.record}`).join('\n') || '—'),
            row('A', r.a.join(', ') || '—'), row('AAAA', r.aaaa.join(', ') || '—')),
          E('div', { class: 'cpl-row' }, E('button', { onclick: () => api.copy(JSON.stringify(r, null, 2)).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, 'Copy as data')));
      } catch (e) { res.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); }
    };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
    el.append(E('div', { class: 'cpl-row' }, box, api.domainButton(box, go), E('button', { class: 'main', onclick: go }, 'Check')), res);
    if (box.value) go(); else box.focus();
  },
});
function domainOf(v) {
  v = String(v || '').trim().toLowerCase(); if (!v) return '';
  if (/^[a-z]+:\/\//.test(v)) { try { v = new URL(v).hostname; } catch (e) { return ''; } }
  if (v.includes('@')) v = v.split('@').pop();
  v = v.replace(/^www\./, '').replace(/[>\s].*$/, '').replace(/\.$/, '');
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(v) ? v : '';
}
