/* 📋 My domains: everything about your domains, pulled daily by the craft-tasks worker and kept on the server (owner and admins).
   The card: a table (expires, registrar, IPv4, IPv6, mail, SPF, DMARC, website, what needs a look), each row opens its details
   and the other tools for it; refresh, export CSV, copy as data; the list to keep (settings); what changed (log). */
CraftPlugins.define({
  id: 'domains',
  token() { try { const s = JSON.parse(localStorage.getItem('craft-account') || 'null'); return (s && s.token) || ''; } catch (e) { return ''; } },
  async call(api, body) {
    const r = await fetch(api.base + 'server/api.php', { method: 'POST', headers: { 'content-type': 'application/json', 'x-craft-token': this.token() }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: 'PluginsCraft’s server did not answer (HTTP ' + r.status + ')' })); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
  },
  async run(input, api) { const d = await this.call(api, { do: 'domains.state' }); return d.state; },
  async ui(el, input, api) {
    const E = api.el, top = E('div'), body = E('div'), day = (s) => (s ? new Date(s).toLocaleDateString() : '—'), when = (t) => (t ? new Date(t * 1000).toLocaleString() : '—');
    let sortBy = 'domain', open = null;
    el.append(top, body);
    const csv = (rows) => { const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const head = ['domain', 'registrar', 'created', 'expires', 'days', 'ipv4', 'ipv6', 'ipv6 is main server', 'mx', 'dynu mail', 'spf', 'dmarc', 'website', 'server', 'dynu updater', 'needs a look'];
      return [head.join(','), ...rows.map((x) => [x.domain, x.reg.registrar, x.reg.created, x.reg.expires, x.reg.days, x.dns.a.join(' '), x.dns.aaaa.join(' '), x.dns.aaaaIs8, x.dns.mx.join(' '), x.dns.dynuMail, x.dns.spf.join(' | '), x.dns.dmarc, x.web.code, x.web.server, x.dynuUpdater, x.flags.map((f) => f[1]).join('; ')].map(q).join(','))].join('\r\n'); };
    const draw = async () => {
      let d; try { d = await this.call(api, { do: 'domains.state' }); } catch (e) { body.replaceChildren(E('div', { class: 'cpl-bad' }, e.message), /Log in/.test(e.message) ? E('p', { class: 'cpl-dim' }, 'Log in as the owner in a Craft app on this site (EmailCraft, AccountCraft), then come back.') : null); return; }
      const st = d.state, rows = (st ? st.domains : []).slice(), msg = E('span', { class: 'cpl-dim' });
      const key = { domain: (x) => x.domain, expires: (x) => (x.reg.days ?? 1e9), registrar: (x) => x.reg.registrar || '', look: (x) => -x.flags.filter((f) => f[0] !== 'dim').length, web: (x) => -(x.web.code || 0), mail: (x) => (x.dns.dynuMail ? 0 : x.dns.mx.length ? 1 : 2) }[sortBy];
      rows.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.domain.localeCompare(b.domain)));
      const refresh = async () => { msg.textContent = `Pulling ${d.settings.list.length} domains (a minute or two)…`; try { const r = await this.call(api, { do: 'domains.refresh' }); msg.textContent = r.said; draw(); } catch (e) { msg.textContent = e.message; msg.className = 'cpl-bad'; } };
      const one = async (dom) => { msg.textContent = 'Pulling ' + dom + '…'; try { await this.call(api, { do: 'domains.refresh', domain: dom }); draw(); } catch (e) { msg.textContent = e.message; } };
      top.replaceChildren(E('div', { class: 'cpl-row' },
        E('button', { class: 'main', onclick: refresh }, '↻ Refresh all now'),
        rows.length ? E('button', { onclick: () => { const a = E('a', { href: URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' })), download: 'my-domains.csv' }); a.click(); } }, '⤓ CSV') : null,
        rows.length ? E('button', { onclick: () => api.copy(JSON.stringify(rows, null, 2)).then((x) => api.toast(x ? 'Copied as data' : 'Could not copy')) }, '⧉ Data') : null,
        E('span', { class: 'cpl-dim' }, st ? `Pulled ${when(st.at)} · ${rows.length} domains · daily by the worker` : 'Not pulled yet: the worker does it within a minute, or ↻ now.'), msg));
      const th = (k, label) => E('th', { style: { cursor: 'pointer' }, title: 'Sort', onclick: () => { sortBy = k; draw(); } }, label + (sortBy === k ? ' ▾' : ''));
      const tick = (b, t) => E('span', { class: b ? 'cpl-ok' : 'cpl-dim', title: t || '' }, b ? '✓' : '—');
      const table = E('table', { class: 'cpl-table', style: { fontSize: '12.5px' } }, E('tr', null, th('domain', 'Domain'), th('expires', 'Expires'), th('registrar', 'Registrar'), E('th', null, 'IPv4'), E('th', null, 'IPv6'), th('mail', 'Mail'), E('th', null, 'SPF'), E('th', null, 'DMARC'), th('web', 'Web'), th('look', 'Needs a look')),
        rows.map((x) => {
          const days = x.reg.days, look = x.flags.filter((f) => f[0] !== 'dim');
          const tr = E('tr', { style: { cursor: 'pointer' }, onclick: () => { open = open === x.domain ? null : x.domain; draw(); } },
            E('td', null, E('b', null, x.domain), x.dynuUpdater ? E('span', { title: 'The Dynu updater keeps its addresses' }, ' 🔄') : null),
            E('td', { class: days == null ? 'cpl-dim' : days < 45 ? 'cpl-bad' : days < 90 ? 'cpl-warn' : '' }, x.reg.expires ? `${day(x.reg.expires)} (${days} d)` : x.reg.error || '—'),
            E('td', { class: 'cpl-dim' }, x.reg.registrar || '—'), E('td', { class: 'cpl-mono' }, x.dns.a.join(', ') || '—'),
            E('td', null, x.dns.aaaa.length ? E('span', { class: x.dns.aaaaIs8 ? 'cpl-ok' : 'cpl-warn', title: x.dns.aaaa.join(', ') }, x.dns.aaaaIs8 ? '✓ main server' : '⚠ other') : E('span', { class: 'cpl-dim' }, '—')),
            E('td', null, x.dns.dynuMail ? 'Dynu' : x.dns.mx.length ? E('span', { title: x.dns.mx.join(', ') }, 'other') : E('span', { class: 'cpl-dim' }, '—')),
            E('td', null, x.dns.spfProblems.length ? E('span', { class: 'cpl-bad', title: x.dns.spfProblems.join(', ') }, '✗') : tick(x.dns.spf.length, x.dns.spf[0])),
            E('td', null, x.dns.dmarc ? E('span', { class: x.dns.dmarcPolicy === 'none' ? 'cpl-warn' : 'cpl-ok', title: x.dns.dmarc }, x.dns.dmarcPolicy || '✓') : E('span', { class: 'cpl-dim' }, '—')),
            E('td', { class: x.web.code >= 200 && x.web.code < 400 ? 'cpl-ok' : x.web.code ? 'cpl-warn' : 'cpl-dim', title: x.web.server || '' }, x.web.code || '—'),
            E('td', null, look.map((f) => E('div', { class: 'cpl-' + f[0] }, f[1]))));
          if (open !== x.domain) return tr;
          const kv = (k, v) => (v && (!Array.isArray(v) || v.length) ? E('tr', null, E('th', null, k), E('td', { class: 'cpl-mono' }, Array.isArray(v) ? v.join('\n') : v)) : null);
          return [tr, E('tr', null, E('td', { colspan: 10, style: { background: 'var(--bg,#15161b)', padding: '8px 10px' } },
            E('div', { class: 'cpl-row' }, E('b', null, x.domain), E('button', { onclick: () => CraftPlugins.open('domain-check', { value: x.domain }) }, '🌐 Domain check'), E('button', { onclick: () => CraftPlugins.open('dns-lookup', { value: x.domain }) }, '🔎 DNS'),
              E('button', { onclick: () => CraftPlugins.open('whois', { value: x.domain }) }, '📇 Whois'), x.web.code ? E('button', { onclick: () => window.open('http://' + x.domain + '/', '_blank') }, '↗ Website') : null, E('button', { onclick: () => one(x.domain) }, '↻ Pull this one')),
            E('table', { class: 'cpl-table' }, kv('Registrar', x.reg.registrar), kv('Created', day(x.reg.created)), kv('Expires', x.reg.expires ? `${day(x.reg.expires)} (${days} days)` : ''), kv('Last changed', day(x.reg.changed)), kv('Status', x.reg.status), kv('Name servers', x.reg.ns && x.reg.ns.length ? x.reg.ns : x.dns.ns),
              kv('A', x.dns.a), kv('AAAA', x.dns.aaaa), kv('MX', x.dns.mx), kv('SPF', x.dns.spf), kv('SPF problems', x.dns.spfProblems), kv('DMARC', x.dns.dmarc), kv('Other TXT', x.dns.txt), kv('Website', x.web.code ? `${x.web.code} ${x.web.server}${x.web.location ? ' → ' + x.web.location : ''}${x.web.via ? ' (checked from ' + x.web.via + ')' : ''}` : 'no answer'), kv('Pulled', when(x.at)))))];
        }));
      const list = E('textarea', { style: { minHeight: '120px' }, value: d.settings.list.join('\n'), placeholder: 'one domain a line' });
      const every = E('select', null, [[3600, 'every hour'], [21600, 'every 6 hours'], [86400, 'every day'], [604800, 'every week']].map(([v, l]) => E('option', { value: v, selected: v === d.settings.every }, l)));
      body.replaceChildren(rows.length ? table : E('div', { class: 'cpl-dim' }, 'Nothing pulled yet.'),
        E('details', { style: { margin: '10px 0' }, open: !d.settings.list.length }, E('summary', null, `⚙ The list (${d.settings.list.length} domains)`), list,
          E('div', { class: 'cpl-row' }, every, E('button', { class: 'main', onclick: async () => { try { await this.call(api, { do: 'domains.save', list: list.value.split(/[\s,;]+/), every: +every.value }); api.toast('Saved'); draw(); } catch (e) { api.toast(e.message); } } }, 'Save'))),
        d.log.length ? E('details', null, E('summary', null, `What changed (${d.log.length})`), E('table', { class: 'cpl-table', style: { fontSize: '12px' } }, d.log.map((l) => E('tr', null, E('td', { class: 'cpl-dim' }, when(l.at)), E('td', null, l.domain || ''), E('td', { class: 'cpl-mono' }, l.settings || (l.changes || []).join('\n')))))) : null);
    };
    draw();
  },
});
