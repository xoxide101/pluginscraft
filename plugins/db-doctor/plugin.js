/* Database doctor: every Craft app's databases on one page (the same craft-db.php routes as the database light on each
   app's status bar). Per app: each database green = alive, yellow = unconfigured for use on that server, red = down;
   ★ preferred, ▶ in use, answer time. Diagnostics (owner): connect and ping speeds, server facts (version, uptime,
   connections, memory cache and hit rate, change-log expiry), every table with rows, data and index sizes, and what is
   running now.   run() → [{ app, status }]   run({ diag: true }) → [{ app, status, diag }] */
CraftPlugins.define({
  id: 'db-doctor',
  apps: [   // a new app with a database: add it here (its API must answer /api/db/*)
    { app: 'FoodCraft', api: '../foodcraft/api.php/' },
  ],
  token() { try { const s = JSON.parse(localStorage.getItem('craft-account') || 'null'); return (s && s.token) || ''; } catch (e) { return ''; } },
  async ask(a, path, method) {
    const r = await fetch(new URL(a.api + path, location.href), { method: method || 'GET', cache: 'no-store', headers: { 'content-type': 'application/json', 'x-craft-token': this.token() }, body: method === 'POST' ? '{}' : undefined });
    const j = await r.json().catch(() => ({ error: 'HTTP ' + r.status }));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  },
  async run(input) {
    const diag = !!(input && input.diag);
    return Promise.all(this.apps.map(async (a) => {
      const out = { app: a.app };
      try { out.status = await this.ask(a, 'api/db/check', 'POST'); } catch (e) { out.error = e.message; }
      if (diag && out.status) { try { out.diag = await this.ask(a, 'api/db/diag'); } catch (e) { out.diagError = e.message; } }
      return out;
    }));
  },
  async ui(el, input, api) {
    const E = api.el;
    const WORD = { alive: 'alive', unconfigured: 'unconfigured for use on that server', down: 'down', off: 'switched off' };
    const COL = { alive: '#2fb344', unconfigured: '#e6b800', down: '#d63939', off: '#888' };
    const dot = (s) => E('span', { style: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: COL[s] || '#888' } });
    const bytes = (n) => { n = Number(n) || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return n.toFixed(i ? 1 : 0) + ' ' + u[i]; };
    const num = (n) => Number(n || 0).toLocaleString();
    const out = E('div', null, E('p', { class: 'cpl-dim' }, 'Checking every app’s databases…'));
    let last = null;
    const draw = (res) => {
      last = res;
      out.replaceChildren(...res.map((r) => {
        const box = E('div', { style: { marginBottom: '18px' } }, E('h3', { style: { margin: '6px 0' } }, r.app));
        if (r.error) { box.append(E('p', { style: { color: '#d63939' } }, r.error)); return box; }
        box.append(E('table', { class: 'cpl-table' },
          E('tr', null, ...['', 'Database', 'Address', 'State', 'Answer'].map((h) => E('th', null, h))),
          ...r.status.servers.map((x) => E('tr', null, E('td', null, dot(x.state)),
            E('td', null, E('b', null, x.name), (x.preferred ? ' ★ preferred' : '') + (x.inUse ? ' ▶ in use' : '') + (x.thisServer ? ' (this server)' : '')),
            E('td', { class: 'cpl-mono' }, x.host ? x.host + ':' + x.port + '/' + x.database : '—'),
            E('td', null, (WORD[x.state] || x.state) + (x.error ? ' — ' + x.error : '')),
            E('td', { class: 'cpl-mono' }, x.ms != null ? x.ms + ' ms' : '—')))));
        if (r.diagError) box.append(E('p', { style: { color: '#d63939' } }, 'Diagnostics: ' + r.diagError));
        for (const d of (r.diag && r.diag.databases) || []) {
          box.append(E('h4', { style: { margin: '10px 0 4px' } }, d.name + '  ', E('span', { class: 'cpl-dim cpl-mono' }, (d.host || '') + ':' + (d.port || '') + '/' + (d.database || ''))));
          if (d.error || !d.speed) { box.append(E('p', { class: 'cpl-dim' }, d.error || (WORD[d.probe && d.probe.state] || 'not reachable') + (d.probe && d.probe.error ? ': ' + d.probe.error : ''))); continue; }
          const v = d.server.variables, g = d.server.status, sp = d.speed;
          const keep = v.log_bin !== 'ON' ? 'off' : Number(v.binlog_expire_logs_seconds) ? Math.round(v.binlog_expire_logs_seconds / 86400) + ' days' : Number(v.expire_logs_days) ? v.expire_logs_days + ' days' : 'forever (can fill the disk)';
          box.append(E('table', { class: 'cpl-table' },
            ...[['Hello + login', d.probe.ms + ' ms'], ['Connect', sp.connectMs + ' ms'], ['Ping min / avg / max', sp.pingMs.min + ' / ' + sp.pingMs.avg + ' / ' + sp.pingMs.max + ' ms'], ['Catalog read', sp.catalogMs + ' ms'],
              ['Version', v.version], ['Up', Math.round((g.Uptime || 0) / 3600) + ' hours'], ['Connections', g.Threads_connected + ' now, ' + g.Threads_running + ' busy, most ' + g.Max_used_connections + ' of ' + v.max_connections],
              ['Memory cache', bytes(v.innodb_buffer_pool_size) + (d.server.cacheHitPercent != null ? ', ' + d.server.cacheHitPercent + ' % hits' : '')], ['Queries', d.server.queriesPerSecond + ' a second, ' + num(g.Slow_queries) + ' slow'],
              ['Change logs kept', keep], ['Data folder', v.datadir]].map(([k, val]) => E('tr', null, E('th', null, k), E('td', { class: 'cpl-mono' }, String(val))))));
          box.append(E('table', { class: 'cpl-table', style: { marginTop: '6px' } },
            E('tr', null, ...['Table', 'Engine', 'Rows (about)', 'Data', 'Indexes', 'Free', 'Changed'].map((h) => E('th', null, h))),
            ...d.tables.map((t) => E('tr', null, E('td', { class: 'cpl-mono' }, t.name), E('td', null, t.engine || ''), E('td', { class: 'cpl-mono' }, num(t.rows_estimate)), E('td', { class: 'cpl-mono' }, bytes(t.data_bytes)), E('td', { class: 'cpl-mono' }, bytes(t.index_bytes)), E('td', { class: 'cpl-mono' }, bytes(t.free_bytes)), E('td', null, t.updated || ''))),
            E('tr', null, E('th', null, d.totals.tables + ' tables'), E('th', null, ''), E('th', null, num(d.totals.rows_estimate)), E('th', null, bytes(d.totals.data_bytes)), E('th', null, bytes(d.totals.index_bytes)), E('th', null, ''), E('th', null, ''))));
          if (d.processes && d.processes.length) box.append(E('table', { class: 'cpl-table', style: { marginTop: '6px' } }, E('tr', null, ...['Running', 'Login', 'Seconds', 'State', 'Query'].map((h) => E('th', null, h))),
            ...d.processes.map((p) => E('tr', null, E('td', null, p.command + ' #' + p.id), E('td', null, p.user), E('td', { class: 'cpl-mono' }, String(p.seconds)), E('td', null, p.state || ''), E('td', { class: 'cpl-mono' }, p.query || '')))));
        }
        return box;
      }));
    };
    const go = async (diag, b) => { if (b) { b.disabled = true; b.textContent = diag ? 'Measuring…' : 'Checking…'; } try { draw(await this.run({ diag })); } catch (e) { out.replaceChildren(E('p', null, e.message)); } if (b) { b.disabled = false; b.textContent = diag ? 'Full diagnostics' : 'Check now'; } };
    const bar = E('p', null,
      E('button', { onclick: (e) => go(false, e.target) }, 'Check now'), ' ',
      E('button', { onclick: (e) => go(true, e.target) }, 'Full diagnostics'), ' ',
      E('button', { onclick: () => api.copy(JSON.stringify(last, null, 2)).then((x) => api.toast(x ? 'Copied (no passwords in it)' : 'Could not copy')) }, 'Copy all'),
      E('span', { class: 'cpl-dim', style: { marginLeft: '8px', fontSize: '12px' } }, 'Green alive · yellow unconfigured for use on that server · red down. Full diagnostics: owner, home network.'));
    el.append(bar, out);
    go(false);
  },
});
