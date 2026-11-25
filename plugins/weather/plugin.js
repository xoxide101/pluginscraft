/* 🌦 Weather outlook: 30 days ahead for your places, for scheduling and business (not a weather app).
   Made every 3 hours by the craft-tasks worker (NWS, the models, a 31-run ensemble, 30 years of history), kept on the server.
   The card: alerts, then a row a day (what, high and low with their likely range, rain, snow, gusts, how sure, flags),
   places (add by name or ZIP), your thresholds, refresh, CSV, data. */
CraftPlugins.define({
  id: 'weather',
  async run(input, api) { const d = await api.call({ do: 'weather.state' }); return d.state; },
  async ui(el, input, api) {
    const E = api.el, top = E('div'), body = E('div'); let place = null;
    el.append(top, body);
    const CONF = { high: ['high', '#16a34a'], good: ['good', '#65a30d'], fair: ['fair', '#ca8a04'], low: ['low', '#ea580c'], outlook: ['outlook', '#64748b'] };
    const wd = (s) => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const draw = async () => {
      let d; try { d = await api.call({ do: 'weather.state' }); } catch (e) { body.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); return; }
      const st = d.state || { places: {} }, places = d.settings.places; place = place && places.some((p) => p.id === place) ? place : (places[0] || {}).id;
      const o = st.places[place], msg = E('span', { class: 'cpl-dim' });
      const refresh = async () => { msg.textContent = 'Asking the sources…'; try { const r = await api.call({ do: 'weather.refresh', place }); msg.textContent = r.said; draw(); } catch (e) { msg.textContent = e.message; } };
      top.replaceChildren(E('div', { class: 'cpl-row' },
        places.length > 1 ? E('select', { onchange: (e) => { place = e.target.value; draw(); } }, places.map((p) => E('option', { value: p.id, selected: p.id === place }, p.name))) : E('b', null, (places[0] || {}).name || ''),
        E('button', { class: 'main', onclick: refresh }, '↻ Now'),
        o ? E('button', { onclick: () => { const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"'; const rows = [['date', 'what', 'high', 'high range', 'low', 'low range', 'rain %', 'rain in', 'snow in', 'gust mph', 'confidence', 'flags'], ...o.days.map((x) => [x.date, x.text, x.hi, (x.hiR || []).join('-'), x.lo, (x.loR || []).join('-'), x.pop, x.precip, x.snow, x.gust, x.conf, x.flags.join('; ')])];
          const a = E('a', { href: URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), download: `weather-${place}.csv` }); a.click(); } }, '⤓ CSV') : null,
        o ? E('button', { onclick: () => api.copy(JSON.stringify(o, null, 2)).then((x) => api.toast(x ? 'Copied as data' : 'Could not copy')) }, '⧉ Data') : null,
        E('span', { class: 'cpl-dim', style: { fontSize: '12px' } }, o ? `Pulled ${new Date(o.at * 1000).toLocaleString()} · ` + Object.entries(o.sources).filter(([, v]) => v).map(([k, v]) => k === 'ensemble' ? `ensemble (${v})` : k === 'history' ? `history ${v}` : k.toUpperCase() === 'NWS' ? 'NWS' : k).join(' · ') : 'Not pulled yet (the worker does it within a minute, or ↻ Now)'), msg));
      if (!o) { body.replaceChildren(settings(d)); return; }
      const alerts = o.alerts.length ? E('div', { style: { margin: '6px 0' } }, o.alerts.map((a) => E('div', { class: /extreme|severe/i.test(a.severity) ? 'cpl-bad' : 'cpl-warn' }, `⚠ ${a.event}: ${a.headline}`))) : null;
      let week = null;
      const table = E('table', { class: 'cpl-table', style: { fontSize: '13px' } }, E('tr', null, ['Day', '', 'What', 'High', 'Low', 'Rain', 'Snow', 'Gusts', 'Sure', 'Flags'].map((x) => E('th', null, x))),
        o.days.flatMap((x) => {
          const wk = Math.floor(x.i / 7), sep = week !== null && wk !== week ? E('tr', null, E('td', { colspan: 10, style: { borderTop: '1px solid var(--line,#3a3e4c)', padding: 0 } })) : null; week = wk;
          const c = CONF[x.conf] || CONF.outlook, n = x.normal;
          const tip = `${x.detail || x.text}\nFrom: ${x.src.join(', ')}${n ? `\nUsual for the date: ${Math.round(n.hi)}° / ${Math.round(n.lo)}°, rain ${n.pop}% of years` : ''}`;
          return [sep, E('tr', { title: tip },
            E('td', { style: { whiteSpace: 'nowrap', fontWeight: x.i === 0 ? 700 : 400 } }, x.i === 0 ? 'Today' : wd(x.date)), E('td', { style: { fontSize: '17px' } }, x.icon),
            E('td', { class: 'cpl-dim', style: { maxWidth: '170px' } }, x.text),
            E('td', null, E('b', null, x.hi != null ? x.hi + '°' : '—'), x.hiR ? E('small', { class: 'cpl-dim' }, ` ${x.hiR[0]}–${x.hiR[1]}`) : null),
            E('td', null, x.lo != null ? x.lo + '°' : '—', x.loR ? E('small', { class: 'cpl-dim' }, ` ${x.loR[0]}–${x.loR[1]}`) : null),
            E('td', { class: x.pop >= 50 ? 'cpl-warn' : '' }, x.pop != null ? x.pop + '%' : '—', x.precip ? E('small', { class: 'cpl-dim' }, ` ${x.precip}″`) : null),
            E('td', { class: x.snow >= 1 ? 'cpl-warn' : '' }, x.snow ? x.snow + '″' : x.snow === 0 ? '—' : ''),
            E('td', { class: x.gust >= 40 ? 'cpl-warn' : '' }, x.gust ? Math.round(x.gust) : ''),
            E('td', null, E('span', { style: { background: c[1], color: '#fff', borderRadius: '8px', padding: '0 6px', fontSize: '11px' } }, c[0])),
            E('td', null, x.flags.map((f) => E('div', { class: /likely|snow|heat|cold|gust/.test(f) ? 'cpl-warn' : 'cpl-dim' }, f))))];
        }));
      body.replaceChildren(alerts || E('div'), table,
        E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'The range is where the high or low will most likely land (the ensemble’s spread, wider further out). Days 1–7 lean on the National Weather Service and the models; 8–16 on the models and the ensemble; 17–30 on the ensemble and 30 years of history (an outlook: warmer, colder or wetter than usual counts more than the exact number). Hover a day for its details.'),
        settings(d));
    };
    // settings: places (add by name or ZIP), thresholds, how often
    const settings = (d) => {
      const s = d.settings, places = s.places.map((p) => ({ ...p })), list = E('div');
      const drawList = () => list.replaceChildren(...places.map((p, i) => E('div', { class: 'cpl-row', style: { margin: '2px 0' } }, E('span', null, `📍 ${p.name}`), E('small', { class: 'cpl-dim' }, `${p.lat}, ${p.lon}`), E('button', { onclick: () => { places.splice(i, 1); drawList(); } }, '✕'))));
      const q = E('input', { type: 'text', placeholder: 'A place or ZIP code (Castle Rock, 80104…)' }), found = E('div');
      const search = async () => {
        found.textContent = 'Looking…';
        try { const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=' + encodeURIComponent(q.value.trim()))).json();
          found.replaceChildren(...(r.results || []).map((g) => E('button', { style: { margin: '2px 4px 2px 0' }, onclick: () => { places.push({ name: [g.name, g.admin1_code || g.admin1, g.country_code].filter(Boolean).join(', '), lat: +g.latitude.toFixed(4), lon: +g.longitude.toFixed(4) }); found.replaceChildren(); q.value = ''; drawList(); } }, `＋ ${g.name}, ${g.admin1 || ''} ${g.country_code || ''}${g.postcodes ? ' (' + g.postcodes.slice(0, 2).join(', ') + ')' : ''}`)));
          if (!(r.results || []).length) found.textContent = 'Nothing found.'; } catch (e) { found.textContent = e.message; }
      };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
      const f = s.flags, num = (v, w) => E('input', { type: 'number', value: v, style: { width: w || '64px' } });
      const rain = num(f.rain), snow = num(f.snow), heat = num(f.heat), cold = num(f.cold), gust = num(f.gust), freeze = E('input', { type: 'checkbox', checked: !!f.freeze });
      const every = E('select', null, [[3600, 'every hour'], [10800, 'every 3 hours'], [21600, 'every 6 hours'], [43200, 'twice a day']].map(([v, l]) => E('option', { value: v, selected: v === s.every }, l)));
      drawList();
      return E('details', { style: { margin: '10px 0' } }, E('summary', null, `⚙ Places and flags (${s.places.length} place${s.places.length === 1 ? '' : 's'})`),
        list, E('div', { class: 'cpl-row' }, q, E('button', { onclick: search }, 'Find')), found,
        E('div', { class: 'cpl-row' }, E('label', null, 'Rain likely at ', rain, '%'), E('label', null, 'Snow from ', snow, '″'), E('label', null, 'Heat from ', heat, '°'), E('label', null, 'Cold below ', cold, '°'), E('label', null, freeze, ' freeze'), E('label', null, 'Gusts from ', gust, ' mph')),
        E('div', { class: 'cpl-row' }, every, E('button', { class: 'main', onclick: async () => { try { await api.call({ do: 'weather.save', places, every: +every.value, flags: { rain: +rain.value, snow: +snow.value, heat: +heat.value, cold: +cold.value, gust: +gust.value, freeze: freeze.checked } }); api.toast('Saved: the next pull uses them'); draw(); } catch (e) { api.toast(e.message); } } }, 'Save')));
    };
    draw();
  },
});
