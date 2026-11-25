/* 🔄 Dynu updater: your domains' addresses at Dynu, kept right by the craft-tasks worker on the main server.
   The card: each name's addresses now and the ones wanted, the last check, the log, the worker's heartbeat; settings for
   the site's owner or an admin (the IP Update Password is turned into its SHA-256 here, in the browser: only that is sent and kept). */
CraftPlugins.define({
  id: 'dynu',
  token() { try { const s = JSON.parse(localStorage.getItem('craft-account') || 'null'); return (s && s.token) || ''; } catch (e) { return ''; } },
  async call(api, body) {
    const r = await fetch(api.base + 'server/api.php', { method: 'POST', headers: { 'content-type': 'application/json', 'x-craft-token': this.token() }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: 'PluginsCraft’s server did not answer (HTTP ' + r.status + ')' })); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
  },
  async run(input, api) { return this.call(api, { do: input && input.check ? 'dynu.check' : 'dynu.state' }); },
  async ui(el, input, api) {
    const E = api.el, top = E('div'), body = E('div'), when = (t) => (t ? new Date(t * 1000).toLocaleString() : '—');
    el.append(top, body);
    const draw = async () => {
      let d; try { d = await this.call(api, { do: 'dynu.state' }); } catch (e) { body.replaceChildren(E('div', { class: 'cpl-bad' }, e.message), e.message.includes('Log in') ? E('p', { class: 'cpl-dim' }, 'Open EmailCraft or AccountCraft on this same site, log in as the owner, then come back.') : null); return; }
      const s = d.settings, st = d.state, w = d.worker, alive = w && d.now - w.beat < 120;
      top.replaceChildren(E('div', { class: 'cpl-row' },
        E('span', { class: alive ? 'cpl-ok' : 'cpl-warn' }, alive ? `● The worker is running (checked in ${d.now - w.beat} s ago)` : '⚠ The craft-tasks worker is not running yet (Container Station: the pluginscraft application)'),
        E('span', { class: s.on ? 'cpl-ok' : 'cpl-dim' }, s.on ? `· on, every ${Math.round(s.every / 60)} min` : '· switched off'),
        E('span', { class: 'cpl-dim' }, `· this server’s IPv6: ${d.own6 || '(none found)'}`)));
      const pass = E('input', { type: 'password', placeholder: s.hasPassword ? '(set: type to change)' : 'Dynu IP Update Password', autocomplete: 'new-password' });
      const hosts = E('textarea', { style: { minHeight: '70px' }, value: s.hostnames.join('\n'), placeholder: 'one domain a line: example.com' });
      const every = E('select', null, [120, 300, 600, 900, 1800, 3600].map((x) => E('option', { value: x, selected: x === s.every }, x < 3600 ? x / 60 + ' min' : '1 hour')));
      const v6 = E('input', { type: 'checkbox', checked: s.ipv6 }), on = E('input', { type: 'checkbox', checked: s.on }), msg = E('span', { class: 'cpl-dim' });
      const save = async (extra = {}) => {
        try {
          let hash = ''; if (pass.value) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass.value)); hash = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
          await this.call(api, { do: 'dynu.save', hostnames: hosts.value.split(/[\s,;]+/), every: +every.value, ipv6: v6.checked, on: on.checked, hash, ...extra }); pass.value = ''; api.toast('Saved'); draw();
        } catch (e) { msg.textContent = e.message; msg.className = 'cpl-bad'; }
      };
      const check = async (force) => { msg.textContent = force ? 'Sending to Dynu…' : 'Checking…'; msg.className = 'cpl-dim'; try { const r = await this.call(api, { do: 'dynu.check', force }); msg.textContent = r.said; msg.className = /bad|no |not|wrong/i.test(r.said) ? 'cpl-warn' : 'cpl-ok'; draw(); } catch (e) { msg.textContent = e.message; msg.className = 'cpl-bad'; } };
      body.replaceChildren(
        st ? E('div', null, E('div', { class: 'cpl-dim', style: { margin: '6px 0' } }, `Last check ${when(st.at)}: ${st.said}`),
          E('table', { class: 'cpl-table' }, E('tr', null, ['Name', 'IPv4 at Dynu', 'IPv6 at Dynu', ''].map((x) => E('th', null, x))),
            st.rows.map((r) => E('tr', null, E('td', null, r.host), E('td', { class: 'cpl-mono ' + (r.want4 && !r.a.includes(r.want4) ? 'cpl-bad' : '') }, r.a.join(', ') || '—'),
              E('td', { class: 'cpl-mono ' + (r.want6 && !r.aaaa.includes(r.want6) ? 'cpl-bad' : '') }, (r.aaaa.join(', ') || '—') + (r.want6 && !r.aaaa.includes(r.want6) ? `\n→ ${r.want6}` : '')),
              E('td', { class: r.ok ? 'cpl-ok' : 'cpl-bad' }, r.ok ? '✓' : '✗'))))) : E('div', { class: 'cpl-dim' }, 'Not checked yet.'),
        E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: () => check(false) }, '↻ Check now'), E('button', { title: 'Send every name to Dynu now, even the right ones', onclick: () => check(true) }, '⇪ Update all now'), msg),
        E('details', { open: !s.hostnames.length || !s.hasPassword, style: { margin: '10px 0' } }, E('summary', null, '⚙ Settings'),
          E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'The domains whose address Dynu keeps (their wildcards and www follow them). IPv4: what the internet sees of your house. IPv6: this server’s own (it serves the websites). The IP Update Password (Dynu › Control Panel › My Account) is turned into its SHA-256 in this browser: only that leaves it, and only that is kept.'),
          hosts, E('div', { class: 'cpl-row' }, pass, E('label', null, 'every ', every), E('label', null, v6, ' publish IPv6'), E('label', null, on, ' on')),
          E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: () => save() }, 'Save'), s.hasPassword ? E('button', { onclick: () => save({ forget: true }) }, 'Forget the password') : null)),
        d.log.length ? E('details', null, E('summary', null, `Log (${d.log.length})`), E('table', { class: 'cpl-table' }, d.log.map((l) => E('tr', null, E('td', { class: 'cpl-dim' }, when(l.at)),
          E('td', { class: l.ok === false ? 'cpl-bad' : '' }, l.settings ? `⚙ ${l.settings}` : `${(l.hosts || []).join(', ')} → ${l.v4 || ''}${l.v6 ? ' / ' + l.v6 : ''}: ${(l.answer || []).join(' · ')}`))))) : null);
    };
    draw();
  },
});
