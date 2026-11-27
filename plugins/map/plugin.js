/* 🗺 Map: the world, zoomable to the USA, Colorado and down to the street. The base for maps of our things (what goes on it comes next).
   A street map underneath (dark, light, street, satellite or none) and our own borders on top: countries everywhere, US states
   from zoom 3, US counties from zoom 6. A click names the place (World › United States › Colorado › Douglas County) and zooms
   to it, the coordinates under the mouse are shown and copied with a click. Everything it needs is in plugins/map/ (Leaflet 1.9.4,
   BSD-2; borders from Natural Earth and the US Census via world-atlas / us-atlas, ISC); only the street map tiles come from the web. */
CraftPlugins.define({
  id: 'map',
  async ui(el, input, api) {
    const E = api.el, B = api.base + 'plugins/map/', KEY = 'craft-map-view';
    const FIXED = (input && input.preset) || null;   // a quick view (view.html): fixed choices, nothing saved, no layer panel; your own map is untouched
    const LOADS = (window.CraftMapLoads = window.CraftMapLoads || {});   // one promise per file: a second ask waits for the first
    const load = (f) => LOADS[f] || (LOADS[f] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = B + f; s.onload = ok; s.onerror = () => { delete LOADS[f]; no(new Error('Could not load ' + f)); }; document.head.append(s); }));
    if (!document.querySelector('link[data-cmap]')) document.head.append(E('link', { rel: 'stylesheet', href: B + 'lib/leaflet.css', 'data-cmap': '1' }),
      // popups dark like the tool's window (its buttons and boxes are dark: on Leaflet's white they came out black)
      E('style', { 'data-cmap': '2' }, '.cmap .leaflet-popup-content-wrapper,.cmap .leaflet-popup-tip{background:var(--panel,#1f2129);color:var(--text,#e8e9ee);border:1px solid var(--line,#3a3e4c);box-shadow:0 4px 16px rgba(0,0,0,.5)}'
        + '.cmap .cmap-swarm{animation:cmapswarm 2s ease-in-out infinite}@keyframes cmapswarm{50%{stroke-opacity:.35;fill-opacity:.04}}.cmap .cmap-cable{filter:drop-shadow(0 0 2px rgba(34,211,238,.8))}.cmap .cmap-glow{filter:drop-shadow(0 0 2px rgba(245,158,11,.7))}.cmap .cmap-flow{stroke-dasharray:7 9;stroke-linecap:round;animation:cmapflow 1.1s linear infinite}@keyframes cmapflow{to{stroke-dashoffset:-16}}@media (prefers-reduced-motion:reduce){.cmap .cmap-flow{animation:none}}.cmap .cmap-tip{background:rgba(17,24,39,.85);color:#fff;border:0;box-shadow:none;font:600 11px Segoe UI,sans-serif;padding:1px 6px}.cmap .cmap-tip:before{display:none}.cmap .leaflet-popup-content{margin:10px 14px}.cmap .leaflet-popup-content a{color:#93c5fd}.cmap a.leaflet-popup-close-button{color:#9aa0b0}'
        + '.cmap input[type=text],.cmap select{background:var(--panel-2,#2a2d38);color:inherit;border:1px solid var(--line,#3a3e4c);border-radius:5px;padding:2px 6px;font:inherit}'
        + '.cmap .leaflet-popup-content button{background:var(--panel-2,#2a2d38);color:var(--text,#e8e9ee);border:1px solid var(--line,#3a3e4c);border-radius:6px;padding:3px 9px;cursor:pointer;font:12.5px Segoe UI,sans-serif}.cmap .leaflet-popup-content button:hover{border-color:#7c3aed}'));
    const win = el.closest('.cpl-win'); if (win) { win.style.width = 'min(1400px, 98vw)'; win.style.maxHeight = '96vh'; }
    el.append(E('div', { class: 'cpl-dim' }, 'Loading the map…'));
    await load('lib/leaflet.js'); await load('lib/topojson-client.min.js'); await load('world.js'); await load('keys.local.js').catch(() => null);   // keys.local.js: this server's map keys (not in git)
    const L = window.L, T = window.topojson, D = window.CraftMapData;
    const get = (k, d) => { if (FIXED) return k in FIXED ? FIXED[k] : (typeof d === 'boolean' ? false : d); try { return JSON.parse(localStorage.getItem(KEY))[k] ?? d; } catch (e) { return d; } };
    const put = (k, v) => { if (FIXED) return; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); o[k] = v; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private window */ } };

    // the places we jump to (the USA as the lower 48: its real bounds run round the world through Alaska's islands)
    const VIEWS = { world: [[-58, -170], [78, 190]], usa: [[24.4, -125], [49.5, -66.9]], colorado: [[36.99, -109.06], [41.0, -102.04]] };
    const BASES = {
      dark: ['Dark', 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', 'Esri, HERE, Garmin, © OpenStreetMap contributors', 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'],
      light: ['Light', 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', 'Esri, HERE, Garmin, © OpenStreetMap contributors', 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}'],
      ocean: ['Ocean floor (Esri)', 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}', 'Esri, GEBCO, NOAA, National Geographic, DeLorme, HERE, Geonames.org, and other contributors', 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}'],
      topo: ['Terrain (topographic)', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', 'Esri, HERE, Garmin, USGS, © OpenStreetMap contributors'],
      street: ['Street (OpenStreetMap)', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap contributors'],
      satellite: ['Satellite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imagery © Esri, Maxar, Earthstar Geographics'],
      none: ['Borders only (no web)', null, ''],
    };
    // CARTO's maps when this server has a key for them (first in the list)
    const CK = (window.CraftMapKeys || {}).carto;
    if (CK) { const c = (n, label) => [label, `https://basemaps.cartocdn.com/rastertiles/${n}/{z}/{x}/{y}{r}.png?key=${CK}`, '© OpenStreetMap contributors © CARTO'];
      const old = { ...BASES }; Object.keys(BASES).forEach((k) => delete BASES[k]);
      Object.assign(BASES, { voyager: c('voyager', 'Voyager (CARTO)'), cdark: c('dark_all', 'Dark (CARTO)'), clight: c('light_all', 'Light (CARTO)'), voyager0: c('voyager_nolabels', 'Voyager, no names (CARTO)'), cdark0: c('dark_nolabels', 'Dark, no names (CARTO)') }, old);
      old.dark[0] = 'Dark (Esri)'; old.light[0] = 'Light (Esri)'; }
    const firstBase = CK ? 'voyager' : 'dark', savedBase = BASES[get('base', '')] ? get('base', '') : firstBase;

    const where = E('span', { class: 'cpl-dim', style: { minWidth: '260px' } }, ' ');
    const coords = E('code', { class: 'cpl-mono', style: { cursor: 'copy' }, title: 'The point under the mouse (click the map to keep one, click here to copy it)' }, '');
    const baseSel = E('select', { title: 'What is under the borders' }, Object.entries(BASES).map(([k, v]) => E('option', { value: k, selected: k === savedBase }, v[0])));
    const chk = (k, label, on) => { const c = E('input', { type: 'checkbox', checked: get(k, on) }); return [c, E('label', { style: { whiteSpace: 'nowrap' } }, c, ' ' + label)]; };
    const [cC, lC] = chk('countries', 'Countries', true), [cS, lS] = chk('states', 'States', true), [cK, lK] = chk('counties', 'Counties', true), [cY, lY] = chk('cities', '🏙 Cities', true), [cG, lG] = chk('power', '⚡ Power', false), [cQ, lQ] = chk('plants', '🏭 Power plants', false), [cD, lD] = chk('defense', '🛡 Defense & nuclear', false), [cI, lI] = chk('interstates', 'Interstates', true), [cR, lR] = chk('roads', 'Highways', true), [cZ, lZ] = chk('secondary', 'Secondary', true), [cP, lP] = chk('pins', '🔒 My places', true), [cU, lU] = chk('status', '🟢 Status', true), [cT, lT] = chk('routes', '🔒 Routes', true), [cX, lX] = chk('provider', '📡 Xfinity', true), [cE, lE] = chk('exchanges', '🔗 Exchanges', true), [cB, lB] = chk('backbone', '🛤 Backbone', true), [cNw, lNw] = chk('networks-on', '🕸 Networks (the picked ones)', true), [cAt, lAt] = chk('atlas', '🏢 Data centers (ATLAS)', false), [cA, lA] = chk('probes', '📶 Probes', true), [cO, lO] = chk('outages', '⚠ Outages', true), [cW, lW] = chk('cables', '🌊 Cables', true), [cH, lH] = chk('hazards', '🌪 Hazards', true);
    const [wR, lwR] = chk('w-radar', '🌧 Radar (US)', false), [wRw, lwRw] = chk('w-radar-world', '🌧 Radar (world)', false), [wSat, lwSat] = chk('w-sat', '☁ Satellite (infrared)', false),
      [wVis, lwVis] = chk('w-vis', '☁ Satellite (visible)', false), [wT, lwT] = chk('w-temp', '🌡 Temperature (US, next hours)', false), [wL, lwL] = chk('w-lightning', '⚡ Lightning', false),
      [wW, lwW] = chk('w-warn', '⚠ All NWS warnings', false), [wC, lwC] = chk('w-cyclone', '🌀 Hurricane cones & tracks', false), [wSu, lwSu] = chk('w-surge', '🌊 Storm surge', false), [wSst, lwSst] = chk('w-sst', '🌡 Sea temperature', false),
      [wCo, lwCo] = chk('w-co-radar', '🌧 Colorado radars (super-res)', false), [wQ, lwQ] = chk('w-mrms', '🌧 Rain totals (MRMS)', false),
      [wBu, lwBu] = chk('w-buoys', '🛟 Buoys (NOAA)', false), [wDa, lwDa] = chk('w-dart', '🌊 Tsunami buoys (DART)', false),
      [kB, lkB] = chk('k-bridges', '🌉 Bridges: poor or closed', false), [kD, lkD] = chk('k-dams', '🧱 Dams: poor or unsatisfactory', false),
      [hQ, lhQ] = chk('g-quakes', '📜 Historic earthquakes (since 1900)', false),
      [oG, loG] = chk('o-gebco', '🌊 Ocean floor (GEBCO, latest)', false), [oI, loI] = chk('o-ice', '🧊 Under the ice (GEBCO)', false), [oB, loB] = chk('o-bluetopo', '🇺🇸 US seafloor detail (NOAA BlueTopo)', false);
    const [pU, lpU] = chk('p-unesco', '🏛 UNESCO World Heritage', false), [pN, lpN] = chk('p-nps', '🏞 National parks & monuments', false), [pS, lpS] = chk('p-state', '🌲 State parks', false),
      [pC, lpC] = chk('p-craters', '☄ Impact craters', false), [pF, lpF] = chk('p-fireballs', '🌠 Fireballs (NASA)', false), [pW, lpW] = chk('p-water', '🧱 Dams (big and high-hazard)', false), [pA, lpA] = chk('p-airports', '✈ Airports', false);
    const [gP, lgP] = chk('g-plates', 'Plates', true), [gL, lgL] = chk('g-large', 'Large', true), [gM, lgM] = chk('g-medium', 'Medium', true), [gN, lgN] = chk('g-minor', 'Minor', false),
      [gV, lgV] = chk('g-volc', '🌋 Volcanoes', true), [gS, lgS] = chk('g-super', '⬢ Supervolcanoes', true);
    const geoRow = E('div', { class: 'cpl-row', style: { fontSize: '12.5px' } }, E('span', { class: 'cpl-dim' }, '⛰ Geology:'), lgP, E('span', { class: 'cpl-dim' }, 'Faults:'), lgL, lgM, lgN, lgV, lgS);
    const rMode = E('select', { title: 'Routes on the real map (hops at their buildings and cities), or as rings round home', style: { marginLeft: '2px' }, onchange: (e) => { put('routesMode', e.target.value); typeof drawRoutes === 'function' && drawRoutes(); } },
      E('option', { value: 'map', selected: get('routesMode', 'map') === 'map' }, 'on the map'), E('option', { value: 'rings', selected: get('routesMode', 'map') === 'rings' }, 'as rings'));
    const box = E('div', { class: 'cmap', style: { height: FIXED ? '100%' : 'min(74vh, 820px)', minHeight: '320px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--line,#3a3e4c)', background: '#1b1d24' } });
    const jump = (k) => map.fitBounds(VIEWS[k], { animate: true });
    const BADGES = {};
    const badge = (emo, ring, size = 18, glow = false) => { const k = emo + ring + size + glow; return BADGES[k] || (BADGES[k] = L.divIcon({ className: '', iconSize: null,
      html: `<div style="transform:translate(-50%,-50%);width:${size}px;height:${size}px;border-radius:50%;background:rgba(15,23,42,.88);border:1.6px solid ${ring};display:flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.58)}px;line-height:1;box-shadow:0 0 ${glow ? 8 : 3}px ${ring};cursor:pointer">${emo}</div>` })); };
    // the key: every icon and what it means
    const MAPKEY = [['Internet', [['🔗', '#a855f7', 'internet exchange (size: networks meeting)'], ['🏢', '#94a3b8', 'data center (ATLAS ring: Amazon orange, Google blue, Microsoft sky, Meta, Oracle, Equinix red, Digital Realty violet)'], ['⚓', '#22d3ee', 'undersea cable landing'], ['🌐', '#06b6d4', 'backbone hub city'],
        ['📶', '#22c55e', 'probe (RIPE anchor): green fine, amber slow, red down'], ['🤝', '#a78bfa', 'where Comcast peers'], ['📡', '#0ea5e9', 'Comcast data center / Xfinity regional hub'], ['⚠', '#ef4444', 'internet outage (IODA)']]],
      ['Your routes', [['🏠', '#7c3aed', 'home'], ['📶', '#38bdf8', 'your Xfinity node'], ['📡', '#0ea5e9', 'Xfinity / Comcast'], ['🔀', '#f59e0b', 'another carrier'], ['🧭', '#22c55e', 'where a route ends (red: not answering)']]],
      ['Power and defense', [['⚡', '#f97316', 'substation (colour: voltage)'], ['🏭', '#44403c', 'power plant (icon: fuel; 🔥 gas, 💧 hydro, 💨 wind, ☀ solar, ☢ nuclear…)'], ['🛡', '#65a30d', 'military installation'], ['☢️', '#facc15', 'nuclear power plant']]],
      ['Earth', [['🌋', '#f97316', 'volcano (US: coloured by its alert)'], ['⬢', '#dc2626', 'supervolcano / great caldera (dotted red: the Yellowstone hotspot track)'], ['〰', '#d946ef', 'earthquake swarm'], ['●', '#ef4444', 'historic earthquake by depth: red shallow, orange, yellow, green, blue deep'], ['☢️', '#a855f7', 'nuclear test (USGS)'], ['🌐', '#ef4444', 'earthquake'], ['🔥', '#f97316', 'wildfire'], ['🌀', '#ef4444', 'tropical cyclone'], ['🌊', '#3b82f6', 'flood / tsunami']]],
      ['Roads (each with its own on/off: Interstates, Highways, Secondary)', [['<span style="background:#1d4ed8;color:#fff;border-top:2px solid #dc2626;border-radius:2px 2px 5px 5px;font:700 7px Arial;padding:0 1px">25</span>', '#dc2626', 'interstate (red line)'], ['<span style="background:#fff;color:#111;border:1px solid #111;border-radius:2px;font:700 7px Arial;padding:0 1px">85</span>', '#2563eb', 'US route (blue line)'], ['<span style="background:#fff;color:#14532d;border:1px solid #16a34a;border-radius:4px;font:700 7px Arial;padding:0 1px">86</span>', '#16a34a', 'state highway and other secondary roads (green line; Colorado so far; its own on/off: Secondary)'], ['━', '#d97706', 'other freeway (amber line)']]],
      ['Infrastructure health', [['🌉', '#ef4444', 'bridge closed (red), poor and scour critical (orange), poor (amber)'], ['🧱', '#ef4444', 'dam in poor or unsatisfactory condition (ring: what is at risk if it failed)']]],
      ['Places', [['★', '#fbbf24', 'state capital'], ['●', '#f1f5f9', 'county seat or biggest town'], ['🖥', '#7c3aed', 'your server (login)']]]];
    const qpeSel = E('select', { title: 'Rain over the last…', style: { marginLeft: '18px', fontSize: '11px' }, onchange: (e) => { put('w-mrms-h', e.target.value); if (wxMade.has(wQ)) { map.removeLayer(wxMade.get(wQ)); wxMade.delete(wQ); } showWeather(); } },
      ...[['1hr', 'last hour'], ['3hr', '3 hours'], ['6hr', '6 hours'], ['12hr', '12 hours'], ['24hr', '24 hours'], ['48hr', '48 hours'], ['72hr', '72 hours']].map(([v, l]) => E('option', { value: v, selected: v === get('w-mrms-h', '24hr') }, l)));
    const SECTIONS = [['🔑 Key: infrastructure health', [lkB, lkD]], ['🗺 Map', [lC, lS, lK, lY]], ['🛣 Roads', [lI, lR, lZ]], ['🌐 Internet', [lNw, lAt, lB, lW, lE, lA, lO, lX, lU]], ['🔒 Mine (login)', [lP, lT, rMode]],
      ['⚡ Power & defense', [lG, lQ, lD]], ['⛰ Earth', [lH, lhQ, lgP, lgL, lgM, lgN, lgV, lgS, loG, loI, loB]], ['🌦 Weather & sky', [lwR, lwCo, lwQ, qpeSel, lwRw, lwSat, lwVis, lwT, lwL, lwW, lwC, lwSu, lwSst, lwBu, lwDa]],
      ['🏛 Heritage & parks', [lpU, lpN, lpS, lpC, lpF]], ['💧 Water', [lpW]], ['✈ Transport', [lpA]]];
    const setAll = (labels, on) => labels.forEach((l) => { const c = l.querySelector && l.querySelector('input[type=checkbox]'); if (c && c.checked !== on) { c.checked = on; c.dispatchEvent(new Event('change')); } });
    const LayersCtl = L.Control.extend({ options: { position: 'topleft' }, onAdd() { const d = L.DomUtil.create('div'); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      const card = () => { const dk = dark(); return { background: dk ? 'rgba(24,26,33,.95)' : 'rgba(255,255,255,.97)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,.35)', font: '12.5px Segoe UI, Arial, sans-serif' }; };
      const small = { padding: '0 6px', fontSize: '11px', cursor: 'pointer', borderRadius: '5px', background: 'rgba(127,127,127,.16)', color: 'inherit', border: '1px solid rgba(127,127,127,.45)' };
      const panel = E('div', { style: { ...card(), padding: '6px 8px', marginTop: '4px', width: 'min(250px, 62vw)', maxHeight: Math.round(box.clientHeight * 0.78) + 'px', overflow: 'auto', display: get('layersOpen', true) ? '' : 'none' } },
        E('div', { style: { display: 'flex', gap: '4px', marginBottom: '4px' } }, E('b', { style: { flex: 1 } }, 'Layers'),
          E('button', { style: small, title: 'Turn every layer off', onclick: () => SECTIONS.forEach(([, ls]) => setAll(ls, false)) }, 'All off')),
        ...SECTIONS.map(([name, labels]) => { const key = 'sec:' + name, body = E('div', { style: { display: get(key, true) ? '' : 'none', padding: '2px 0 4px 6px' } }, ...labels.map((l) => E('div', { style: { margin: '2px 0' } }, l)));
          const count = E('span', { style: { color: '#888', fontSize: '11px' } }); const upd = () => { const cs = labels.map((l) => l.querySelector && l.querySelector('input[type=checkbox]')).filter(Boolean); count.textContent = ` ${cs.filter((c) => c.checked).length}/${cs.length}`; };
          labels.forEach((l) => l.addEventListener && l.addEventListener('change', upd)); upd();
          const arrow = E('span', { style: { width: '12px', display: 'inline-block' } }, get(key, true) ? '▾' : '▸');
          return E('div', { style: { borderTop: '1px solid rgba(127,127,127,.25)', paddingTop: '3px', marginTop: '3px' } },
            E('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
              E('span', { style: { cursor: 'pointer', flex: 1, fontWeight: 600 }, onclick: () => { const o = body.style.display === 'none'; body.style.display = o ? '' : 'none'; arrow.textContent = o ? '▾' : '▸'; put(key, o); } }, arrow, name, count),
              E('button', { style: small, title: 'All on in ' + name, onclick: () => { setAll(labels, true); upd(); } }, 'on'), E('button', { style: small, title: 'All off in ' + name, onclick: () => { setAll(labels, false); upd(); } }, 'off')), body); }));
      const btn = E('button', { style: { ...card(), cursor: 'pointer', padding: '4px 10px', fontWeight: 700 }, onclick: () => { const o = panel.style.display === 'none'; panel.style.display = o ? '' : 'none'; put('layersOpen', o); } }, '☰ Layers');
      d.append(btn, panel); return d; } });
    const KeyCtl = L.Control.extend({ options: { position: 'bottomright' }, onAdd() { const d = L.DomUtil.create('div'); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      const draw = () => { const open = get('keyOpen', false), dk = dark(); d.replaceChildren();
        const card = { background: dk ? 'rgba(24,26,33,.94)' : 'rgba(255,255,255,.96)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,.35)', font: '12px Segoe UI, Arial, sans-serif' };
        if (open) d.append(E('div', { style: { ...card, padding: '6px 9px', marginBottom: '4px', width: 'min(300px, 70vw)', maxHeight: Math.round(box.clientHeight * 0.65) + 'px', overflow: 'auto' } },
          ...MAPKEY.map(([group, rows]) => E('div', { style: { marginBottom: '5px' } }, E('div', { style: { fontWeight: 700, margin: '2px 0 3px' } }, group),
            ...rows.map(([emo, ring, txt]) => E('div', { style: { display: 'flex', alignItems: 'center', gap: '7px', margin: '2px 0' } },
              E('span', { style: { width: '18px', height: '18px', flex: '0 0 18px', borderRadius: '50%', background: 'rgba(15,23,42,.88)', border: `1.6px solid ${ring}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10.5px' }, ...(emo[0] === '<' ? { html: emo } : {}) }, emo[0] === '<' ? null : emo), txt))))));
        d.append(E('button', { style: { ...card, cursor: 'pointer', padding: '4px 10px', fontWeight: 700 }, onclick: () => { put('keyOpen', !open); draw(); } }, open ? '🗺 Key ▾' : '🗺 Key ▴')); };
      draw(); return d; } });
    // 🕸 one network's likely backbone: a network found at several buildings and exchanges most likely links them itself (PeeringDB)
    const NET_COLORS = ['#f43f5e', '#22d3ee', '#a3e635', '#fbbf24'], netQ = E('input', { type: 'search', placeholder: 'A network: Yahoo, Comcast, AS3356…', style: { width: '230px' } });
    const netHits = E('span'), netChips = E('span', { style: { display: 'inline-flex', gap: '4px', flexWrap: 'wrap' } });
    const netRow = E('div', { class: 'cpl-row', style: { fontSize: '12.5px', display: FIXED ? 'none' : '' } },   // (a quick view: no picking)
      E('span', { class: 'cpl-dim' }, '🕸 Networks:'), netQ, netHits, netChips,
      E('span', { class: 'cpl-dim', title: 'Where a network is (its buildings and exchanges, from PeeringDB) joined into its likely backbone: the shortest set of links joining them all, plus a link to each place’s next nearest for the second paths networks keep' }, 'ⓘ'));
    let netPicked = get('nets', [7922, 3356]);
    el.replaceChildren(
      E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: () => jump('world'), title: 'The whole world' }, '🌍 World'), E('button', { onclick: () => jump('usa'), title: 'The lower 48' }, '🇺🇸 USA'), E('button', { onclick: () => jump('colorado') }, '⛰ Colorado'),
        E('button', { onclick: () => map.fitBounds([[-55, 105], [66, 300]]), title: 'The whole Pacific and its Ring of Fire' }, '🌏 Pacific'),
        ...(FIXED ? [] : [E('span', { style: { marginLeft: '8px' } }, 'Map: '), baseSel, E('span', { class: 'cpl-dim', style: { marginLeft: '8px', fontSize: '12px' } }, 'Layers: ☰ on the map')])),   // (a quick view: the base map is fixed too)
      netRow, box, E('div', { class: 'cpl-row', style: { fontSize: '12.5px' } }, where, E('span', { style: { marginLeft: 'auto' } }, coords)));

    const map = L.map(box, { preferCanvas: false, worldCopyJump: true, minZoom: 1, maxZoom: 19, zoomSnap: 0.25, wheelPxPerZoomLevel: 90 });
    map.createPane('labels'); map.getPane('labels').style.zIndex = 450; map.getPane('labels').style.pointerEvents = 'none';
    let tiles = null, labels = null;
    const setBase = () => { setTimeout(() => typeof drawHome === 'function' && drawHome()); if (tiles) map.removeLayer(tiles); if (labels) map.removeLayer(labels); tiles = labels = null; const b = BASES[baseSel.value]; put('base', baseSel.value); box.style.background = dark() ? '#1b1d24' : '#e8e4da';
      if (b[1]) tiles = L.tileLayer(b[1], { attribution: b[2], maxZoom: 19, maxNativeZoom: /street|voyager|^c/.test(baseSel.value) ? 19 : 16, detectRetina: false, crossOrigin: true }).addTo(map);
      if (b[3]) labels = L.tileLayer(b[3], { maxZoom: 19, maxNativeZoom: 16, pane: 'labels', crossOrigin: true }).addTo(map); restyle(); };
    const dark = () => !/light|street|topo|voyager|ocean/.test(baseSel.value);
    const line = (kind) => ({ countries: dark() ? '#a5b4cc' : '#4b5563', states: dark() ? '#a78bfa' : '#6d28d9', counties: dark() ? '#8391aa' : '#9ca3af' })[kind];
    const style = (kind) => (f) => ({ color: line(kind), weight: kind === 'counties' ? 0.6 : kind === 'states' ? 1.1 : 1, opacity: kind === 'counties' ? 0.8 : 0.9, fill: !(kind === 'states' && countiesOn) && !(kind === 'countries' && statesOn && f && f.id === '840'), fillColor: '#7c3aed', fillOpacity: 0 });

    // the borders: nothing happens on hover (light and fast); a click selects a place (lit, named below the map) and zooms to it
    let countiesOn = false, statesOn = false;   // a layer under a shown finer one keeps only its outline, so the finer one gets the mouse
    const stateName = {}, trail = { countries: null, states: null, counties: null, road: null };
    let picked = null;
    const select = (l, kind, f, name) => {
      if (picked && picked.l !== l) picked.l.setStyle(style(picked.kind)(picked.f)); picked = { l, kind, f };
      l.setStyle({ fillOpacity: 0.14, weight: kind === 'counties' ? 1.6 : 2.2 });
      if (kind === 'countries') { trail.countries = name; trail.states = trail.counties = null; }
      if (kind === 'states') { trail.countries = 'United States'; trail.states = name; trail.counties = null; }
      if (kind === 'counties') { trail.countries = 'United States'; trail.states = stateName[String(f.id).slice(0, 2)]; trail.counties = name; }
      trail.road = null; tell();
    };
    const tell = () => { where.textContent = ['World', trail.countries, trail.states, trail.counties].filter(Boolean).join(' › ') + (trail.road ? '  ·  🛣 ' + trail.road : ''); };
    const layer = (kind, geo, nameOf, fit) => L.geoJSON(geo, { style: style(kind), onEachFeature: (f, l) => {
      l.on('click', (e) => { L.DomEvent.stopPropagation(e); select(l, kind, f, nameOf(f)); keep(e.latlng); map.fitBounds(fit ? fit(f, l) : l.getBounds(), { padding: [20, 20] }); });
    } });
    const unwrap = (fc) => { fc.features.forEach((f) => { if (!f.geometry || f.id === '010') return;   // not Antarctica: it is meant to run round
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
      const east = polys.flat(2).filter((p) => p[0] > 90).length > polys.flat(2).filter((p) => p[0] < -90).length;   // which side most of it is on
      polys.forEach((poly) => poly.forEach((ring) => { if (!ring.some((p, i) => i && Math.abs(p[0] - ring[i - 1][0]) > 180)) return; ring.forEach((p) => { if (east && p[0] < 0) p[0] += 360; if (!east && p[0] > 0) p[0] -= 360; }); }));
    }); return fc; };
    const countries = layer('countries', unwrap(T.feature(D.world, D.world.objects.countries)), (f) => f.properties.name === 'United States of America' ? 'United States' : f.properties.name, (f, l) => (f.id === '840' ? VIEWS.usa : l.getBounds()));
    let states = null, counties = null; const countyFeats = {}, countyLayers = {};
    const countyName = (f) => f.properties.name + (/^(22)/.test(f.id) ? ' Parish' : /^(02)/.test(f.id) ? '' : ' County');
    const countyLayer = (fips) => countyLayers[fips] || (countyLayers[fips] = layer('counties', { type: 'FeatureCollection', features: countyFeats[fips] || [] }, countyName));
    let usP = null;
    const loadUS = () => usP || (usP = (async () => {
      await load('us.js'); const U = window.CraftMapData.us;
      U.objects.states.geometries.forEach((g) => { stateName[g.id] = g.properties.name; });
      states = layer('states', unwrap(T.feature(U, U.objects.states)), (f) => f.properties.name, (f, l) => (f.id === '02' ? [[51, -180], [71.5, -129]] : l.getBounds()));
      unwrap(T.feature(U, U.objects.counties)).features.forEach((f) => (countyFeats[String(f.id).slice(0, 2)] = countyFeats[String(f.id).slice(0, 2)] || []).push(f));
      counties = L.featureGroup();
      show();
    })().catch((e) => { usP = null; throw e; }));
    // US freeways (Census primary roads): interstates from zoom 4, US routes from 6, the other freeways from 7; shields spaced by zoom
    const ROAD = { I: ['#dc2626', 2.6, 4], U: ['#2563eb', 1.9, 6], O: ['#d97706', 1.4, 7] };   // colour, width, from zoom
    const shieldIcon = (t, n) => L.divIcon({ className: '', iconSize: null, html: t === 'S'
      ? `<div style="transform:translate(-50%,-50%);background:#fff;color:#14532d;border:1.5px solid #16a34a;border-radius:7px;font:700 9.5px/1 Segoe UI,Arial,sans-serif;padding:2px 4px;box-shadow:0 1px 3px rgba(0,0,0,.35);white-space:nowrap">${n}</div>`
      : t === 'I'
      ? `<div style="transform:translate(-50%,-50%);background:#1d4ed8;color:#fff;border:1.5px solid #fff;border-top:4px solid #dc2626;border-radius:3px 3px 9px 9px;font:700 10.5px/1 Segoe UI,Arial,sans-serif;padding:2px 4px 3px;box-shadow:0 1px 3px rgba(0,0,0,.45);white-space:nowrap">${n}</div>`
      : `<div style="transform:translate(-50%,-50%);background:#fff;color:#111;border:1.5px solid #111;border-radius:3px;font:700 10px/1 Segoe UI,Arial,sans-serif;padding:2px 4px;box-shadow:0 1px 3px rgba(0,0,0,.35);white-space:nowrap">${n}</div>` });
    const rw = (k) => ROAD[k][1] * (map.getZoom() < 6 ? 0.55 : map.getZoom() < 8 ? 0.8 : 1);   // thinner when zoomed out
    let roads = null, roadP = null, shieldAll = []; const roadSets = {}, shieldLayer = L.layerGroup(), shieldIcons = {};
    const loadRoads = () => roadP || (roadP = (async () => {
      await load('roads-us.js'); const R = window.CraftMapData.roads;   // SVG like the borders: only the line itself takes the mouse
      'OUI'.split('').forEach((k) => { roadSets[k] = L.geoJSON({ type: 'FeatureCollection', features: R.features.filter((f) => f.properties.t === k) }, { smoothFactor: 1.5,
        style: () => ({ color: ROAD[k][0], weight: rw(k), opacity: 0.85 }),
        onEachFeature: (f, l) => { l.on('click', (e) => { L.DomEvent.stopPropagation(e); trail.road = f.properties.n; tell(); keep(e.latlng); }); } }); });
      shieldAll = R.shields.map(([lat, lon, k, n, rank]) => ({ ll: L.latLng(lat, lon), k, n, rank })).sort((a, b) => a.rank - b.rank || (a.k === 'I' ? -1 : 1) - (b.k === 'I' ? -1 : 1));
      map.on('moveend', placeShields);
      roads = true; show();
    })().catch((e) => { roadP = null; throw e; }));
    map.createPane('shields'); map.getPane('shields').style.zIndex = 620; map.getPane('shields').style.pointerEvents = 'none';
    const showRoads = (z) => {
      if ((!cR.checked && !cI.checked && !cZ.checked) || z < 4) { Object.values(roadSets).concat([shieldLayer, stLayer]).forEach((l) => map.hasLayer(l) && map.removeLayer(l)); return; }
      if (!roads) { loadRoads().catch((e) => api.toast(e.message)); return; }
      Object.entries(roadSets).forEach(([k, l]) => { const on = z >= ROAD[k][2] && (k === 'I' ? cI.checked : cR.checked); if (on && !map.hasLayer(l)) l.addTo(map); if (!on && map.hasLayer(l)) map.removeLayer(l); });
      Object.entries(roadSets).forEach(([k, l]) => l.setStyle({ weight: rw(k) })); if (roadSets.I && map.hasLayer(roadSets.I)) roadSets.I.bringToFront();   // interstates over the US routes that share them
      if (!map.hasLayer(shieldLayer)) shieldLayer.addTo(map); placeShields(); showStateRoads();
    };
    // shields only where they fit: none for the whole country, then each one at least ~150 px from any other and ~400 px from its own number
    const STATE_ROADS = { co: [[36.99, -109.06], [41.0, -102.04]] }, stRoads = {}, stLayer = L.layerGroup();
    const showStateRoads = () => { const z = map.getZoom(), v = map.getBounds();
      if (!cZ.checked || z < 7) { if (map.hasLayer(stLayer)) map.removeLayer(stLayer); return; } if (!map.hasLayer(stLayer)) stLayer.addTo(map);
      Object.entries(STATE_ROADS).forEach(([st, bb]) => { if (stRoads[st] || !v.intersects(bb)) return; stRoads[st] = 'loading';
        load(`roads-${st}.js`).then(() => { const R = window.CraftMapData['roads_' + st];
          L.geoJSON(R, { style: (f) => ({ color: f.properties.t === 'S' ? '#16a34a' : '#2563eb', weight: f.properties.t === 'S' ? 1.6 : 1.9, opacity: 0.85 }),
            onEachFeature: (f, l) => l.on('click', (e) => { L.DomEvent.stopPropagation(e); trail.road = f.properties.n; tell(); keep(e.latlng); }) }).addTo(stLayer);
          R.shields.forEach(([lat, lon, k, n, rank]) => shieldAll.push({ ll: L.latLng(lat, lon), k, n, rank: rank + 1, sec: true })); stRoads[st] = true; placeShields(); })
          .catch(() => { delete stRoads[st]; }); }); };
    map.on('moveend', showStateRoads);
    function placeShields() {
      shieldLayer.clearLayers(); const z = map.getZoom(); if (!roads || (!cR.checked && !cI.checked && !cZ.checked) || z < 6) return;
      const view = map.getBounds().pad(0.05), kept = [], far = z < 8 ? 150 : 110, same = z < 8 ? 420 : 300;
      for (const s of shieldAll) {
        if (s.sec ? (z < 8 || !cZ.checked) : (s.k === 'U' && (z < 8 || !cR.checked))) continue; if (s.k === 'I' && !cI.checked) continue; if (!view.contains(s.ll)) continue;
        const p = map.latLngToContainerPoint(s.ll);
        if (kept.some((o) => { const d = o.p.distanceTo(p); return d < far || (o.n === s.n && o.k === s.k && d < same); })) continue;
        kept.push({ p, n: s.n, k: s.k }); L.marker(s.ll, { icon: (shieldIcons[s.k + s.n] = shieldIcons[s.k + s.n] || shieldIcon(s.k, s.n)), interactive: false, keyboard: false, pane: 'shields' }).addTo(shieldLayer);
        if (kept.length >= 60) break;
      }
    }
    // 🔒 My places: your own pins, kept in PluginsCraft's private data on the server (logged in only). Right-click the map to add one.
    let pins = [], pinLayer = L.layerGroup();
    const pinIcon = (p) => L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer"><div style="background:#7c3aed;color:#fff;border:2px solid #fff;border-radius:14px;padding:2px 8px 2px 6px;font:600 12px/1.3 Segoe UI,Arial,sans-serif;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.45)">${p.icon || '📍'} ${String(p.name).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))}${p.check === 'self' && home ? ` <span style="background:${home.up === home.total ? '#16a34a' : '#dc2626'};border-radius:8px;padding:0 6px;margin-left:3px">🏠 ${home.up}/${home.total}</span>` : ''}</div><div style="width:2px;height:10px;background:#7c3aed"></div><div style="width:8px;height:8px;margin-top:-4px;border-radius:50%;background:#fff;border:2px solid #7c3aed"></div></div>` });
    const savePins = async () => { const r = await api.call({ do: 'map.pins.save', pins }); pins = r.pins; drawPins(); };
    let pinStatus = {}, home = null;
    // 🏠 Home at a glance: a corner button (🏠 up/total) that opens a compact grid like Dashy's, by its sections, what is down first
    let homeBox = null;
    const HomeCtl = L.Control.extend({ options: { position: 'topright' }, onAdd() { const d = L.DomUtil.create('div'); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); homeBox = d; drawHome(); return d; } });
    const drawHome = () => {
      if (!homeBox) return; homeBox.replaceChildren(); if (!home) { homeBox.style.display = 'none'; return; } homeBox.style.display = '';
      const open = get('homeOpen', false), allUp = home.up === home.total, dk = dark();
      const card = { background: dk ? 'rgba(24,26,33,.94)' : 'rgba(255,255,255,.96)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,.35)', font: '12px Segoe UI, Arial, sans-serif' };
      const btn = E('button', { title: open ? 'Fold it away' : 'Home: every server and service', onclick: () => { put('homeOpen', !open); drawHome(); },
        style: { ...card, cursor: 'pointer', padding: '4px 10px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' } },
        E('span', { style: { width: '10px', height: '10px', borderRadius: '50%', background: allUp ? '#16a34a' : '#dc2626', boxShadow: `0 0 6px ${allUp ? '#16a34a' : '#dc2626'}` } }), `🏠 ${home.up}/${home.total} up`, open ? ' ▴' : ' ▾');
      homeBox.append(btn); if (!open) return;
      const by = {}; Object.values(home.items).forEach((i) => (by[i.group] = by[i.group] || []).push(i));
      const groups = Object.entries(by).sort((a, b) => b[1].filter((i) => !i.ok).length - a[1].filter((i) => !i.ok).length);
      homeBox.append(E('div', { style: { ...card, marginTop: '4px', padding: '6px 8px', width: 'min(400px, 60vw)', maxHeight: Math.round(box.clientHeight * 0.72) + 'px', overflow: 'auto' } },
        E('div', { style: { color: '#888', fontSize: '11px', marginBottom: '2px' } }, `checked ${ago(home.at)} · from Dashy` + (home.dashy && home.dashy.stale ? ' (its last list: Dashy did not answer)' : '')),
        ...groups.map(([g, list]) => { const dn = list.filter((i) => !i.ok).length;
          return E('div', { style: { margin: '5px 0 2px' } }, E('div', { style: { fontWeight: 700, fontSize: '11.5px', margin: '0 0 3px' } }, g, E('span', { style: { color: dn ? '#dc2626' : '#16a34a', fontWeight: 400, marginLeft: '6px' } }, dn ? `${dn} down` : `all ${list.length} up`)),
            E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px' } }, ...list.sort((a, b) => a.ok - b.ok || a.title.localeCompare(b.title)).map((i) =>
              E('a', { href: i.local, target: '_blank', rel: 'noopener', title: `${i.title}\n${i.local}\n${i.ok ? 'answered in ' + i.ms + ' ms' : 'down: ' + i.err}${i.up24 != null ? '\nup ' + pct(i.up24) + ' of the last day' : ''}`,
                style: { display: 'flex', alignItems: 'center', gap: '4px', maxWidth: '118px', padding: '1px 6px 1px 4px', borderRadius: '4px', textDecoration: 'none', color: 'inherit', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  background: i.ok ? (dk ? 'rgba(22,163,74,.16)' : 'rgba(22,163,74,.12)') : 'rgba(220,38,38,.22)', border: '1px solid ' + (i.ok ? 'rgba(22,163,74,.35)' : 'rgba(220,38,38,.6)') } },
                E('span', { style: { color: i.ok ? '#16a34a' : '#dc2626', fontSize: '9px' } }, '●'), E('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, i.title))))); }),
        ...(home.bad || []).map((b) => E('div', { style: { color: '#d97706', marginTop: '5px', fontSize: '11.5px' } }, '⚠ In Dashy: ' + b))));
    };
    const esc = (s) => String(s ?? '').replace(/[<&>"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' })[c]);
    const pct = (v) => (v == null ? '—' : (v >= 99.995 ? '100' : v.toFixed(v >= 99 ? 2 : 1)) + '%');
    const ago = (s) => { const d = Math.max(0, Date.now() / 1000 - s); return d < 90 ? 'just now' : d < 5400 ? Math.round(d / 60) + ' min ago' : d < 129600 ? Math.round(d / 3600) + ' h ago' : Math.round(d / 86400) + ' days ago'; };
    // the area a pin is in (state or county), and that area's middle point: what the public sees instead of the place
    const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const inFeat = (x, y, f) => { const g = f.geometry, P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return P.some((q) => inRing(x, y, q[0]) && !q.slice(1).some((h) => inRing(x, y, h))); };
    const areaOf = async (p, level) => {
      await loadUS(); const st = states.getLayers().find((l) => inFeat(p.lon, p.lat, l.feature)); if (!st) throw new Error('This pin is not in a US state (public areas are US states and counties for now).');
      const abbr = { '08': 'CO' }[st.feature.id] || st.feature.properties.name;
      if (level === 'state') { const c = st.getBounds().getCenter(); return { label: st.feature.properties.name, lat: c.lat, lon: c.lng }; }
      const co = counties.getLayers().find((l) => String(l.feature.id).startsWith(st.feature.id) && inFeat(p.lon, p.lat, l.feature)); if (!co) throw new Error('No county found for this pin.');
      const c = co.getBounds().getCenter(); return { label: `${co.feature.properties.name} County, ${abbr}`, lat: c.lat, lon: c.lng };
    };
    const drawPins = () => { pinLayer.clearLayers(); pins.forEach((p) => {
      const ll = `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`, s = pinStatus[p.id], pv = p.pub || { level: 'hidden' };
      const watch = E('input', { type: 'checkbox', checked: p.check === 'self' });
      const lvl = E('select', null, [['hidden', 'Not shown'], ['state', 'Its state only'], ['county', 'Its county']].map(([v, l]) => E('option', { value: v, selected: v === pv.level }, l)));
      const pname = E('input', { type: 'text', value: pv.name || (p.check === 'self' ? 'Craft server' : p.name), style: { width: '130px' } });
      const pop = E('div', { style: { font: '13px Segoe UI, sans-serif', minWidth: '250px' } }, E('b', null, `${p.icon} ${p.name}`), E('div', { style: { fontFamily: 'Consolas, monospace', fontSize: '12px', margin: '4px 0' } }, ll),
        s ? E('div', { style: { margin: '4px 0' } }, `${s.ok ? '🟢 Up' : '🔴 Down'} (checked ${ago(s.at)}${s.changed ? ', since ' + new Date(s.changed * 1000).toLocaleString() : ''})`, E('br'),
          `Up: 24 h ${pct(s.up24)} · 7 days ${pct(s.up7)} · 30 days ${pct(s.up30)}`, E('br'), E('small', { style: { color: '#9aa0b0' } }, `web answered ${s.detail.web || 'nothing'}, internet ${s.detail.internet === 200 ? 'reached' : 'not reached'}; watched since ${new Date(s.since * 1000).toLocaleDateString()}`)) : null,
        E('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '4px 0' } },
          E('button', { onclick: () => api.copy(ll).then(() => api.toast('Copied ' + ll)) }, '⧉ Copy'),
          E('button', { onclick: () => { const n = prompt('Name', p.name); if (n) { p.name = n.trim(); savePins().catch((e) => api.toast(e.message)); } } }, '✎ Rename'),
          E('button', { onclick: () => { if (confirm(`Remove the pin “${p.name}”?`)) { pins = pins.filter((x) => x !== p); savePins().catch((e) => api.toast(e.message)); } } }, '✕ Remove')),
        E('details', { style: { marginTop: '4px' }, open: !s && p.check !== 'self' ? undefined : undefined }, E('summary', { style: { cursor: 'pointer' } }, '🟢 Watching and the public'),
          E('label', { style: { display: 'block', margin: '4px 0' } }, watch, ' Watch it: this is the server (checked every minute)'),
          E('div', { style: { margin: '4px 0' } }, 'Anyone sees: ', lvl), E('div', { style: { margin: '4px 0' } }, 'as ', pname),
          E('div', { style: { fontSize: '11.5px', color: '#9aa0b0', margin: '2px 0 6px' } }, 'The public gets only that name, the area’s middle point, the light and the uptime: never this pin, an address, hostnames, IPs or ports.'),
          E('button', { onclick: async (ev) => { ev.target.disabled = true;
            try { p.check = watch.checked ? 'self' : ''; p.pub = lvl.value === 'hidden' ? { level: 'hidden' } : { level: lvl.value, name: pname.value.trim() || 'Server', ...(await areaOf(p, lvl.value)) };
              await savePins(); api.toast(lvl.value === 'hidden' ? 'Saved (not shown to the public)' : 'Saved: the public sees “' + p.pub.name + '” in ' + p.pub.label); setTimeout(loadPublic, 1500); }
            catch (e) { api.toast(e.message); ev.target.disabled = false; } } }, 'Save')));
      L.marker([p.lat, p.lon], { icon: pinIcon(p), pane: 'pins', title: p.name }).bindPopup(pop, { offset: [0, -30], maxWidth: 360 }).addTo(pinLayer); }); };
    // 🟢 Status, for anyone: the public summary (server/public.php), refreshed every minute while the map is open
    const pubLayer = L.layerGroup(), LIGHT = { up: ['#16a34a', 'Up'], down: ['#dc2626', 'Down'], unknown: ['#9ca3af', 'Not known (the checks stopped)'] };
    const loadPublic = async () => {
      try { const r = await (await fetch(api.base + 'server/public.php', { cache: 'no-store' })).json(); pubLayer.clearLayers();
        (r.places || []).forEach((x) => { const [c, word] = LIGHT[x.state] || LIGHT.unknown;
          L.marker([x.lat, x.lon], { pane: 'pins', title: `${x.name}: ${word}`, icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px;background:rgba(17,24,39,.88);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:13px;padding:3px 10px 3px 6px;font:600 12px Segoe UI,Arial,sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.45);cursor:pointer"><span style="width:11px;height:11px;border-radius:50%;background:${c};box-shadow:0 0 7px ${c}"></span>${esc(x.name)}</div>` }) })
            .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b>${esc(x.name)}</b><br><span style="color:#9aa0b0">${esc(x.area)}</span><br><span style="color:${c};font-weight:700">● ${word}</span>${x.state !== 'unknown' ? ` since ${esc(new Date(x.changed * 1000).toLocaleString())}` : ''}<br>Up: 24 h ${pct(x.up24)} · 7 days ${pct(x.up7)} · 30 days ${pct(x.up30)}<br><small style="color:#9aa0b0">watched since ${esc(x.since)} · checked ${ago(r.at)}</small></div>`).addTo(pubLayer); });
      } catch (e) { /* no public status here */ }
    };
    const pubTimer = setInterval(() => { if (!document.body.contains(box)) clearInterval(pubTimer); else { loadPublic(); if (cH.checked && hazards && Date.now() / 1000 - hazards.at > 600) loadHazards(); if (cO.checked && outages && Date.now() / 1000 - outages.at > 600) loadOutages(); if (api.loggedIn()) { loadPins(); if (anP) loadProbes(); } } }, 60000);
    map.createPane('pins'); map.getPane('pins').style.zIndex = 640;
    const loadPins = async () => { if (!api.loggedIn()) { lP.title = 'Log in to see your places'; lP.style.opacity = 0.55; return; }
      try { const r = await api.call({ do: 'map.pins' }); pins = r.pins || []; pinStatus = r.status || {}; home = r.home || null; if (home && !homeBox) new HomeCtl().addTo(map); drawHome(); loadRoutes(); lP.style.opacity = 1; drawPins(); } catch (e) { lP.title = e.message; lP.style.opacity = 0.55; } };
    map.on('contextmenu', (e) => {
      if (!api.loggedIn()) { api.toast('Log in to keep your own places'); return; }
      const n = prompt(`A pin at ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}: its name`, 'My place'); if (!n) return;
      pins.push({ name: n.trim(), icon: '📍', lat: e.latlng.lat, lon: L.Util.wrapNum(e.latlng.lng, [-180, 180], true) }); savePins().then(() => api.toast('Pinned: ' + n)).catch((e2) => api.toast(e2.message));
    });
    // 🔀 Routes (login): home in the middle, each hop one step further out, the routes fanning out to where they end. Drawn in screen space round
    // the home pin (the real hops are mostly in one city), so it reads the same at every zoom. Thicker = more routes share it; colour = time to that hop.
    let routes = null; const routeLayer = L.layerGroup();
    const KIND = { home: ['#a78bfa', 'Home network'], 'provider-local': ['#38bdf8', 'Xfinity: your local node'], provider: ['#0ea5e9', 'Xfinity / Comcast'], carrier: ['#f59e0b', 'Another carrier'], destination: ['#22c55e', 'Where it ends'] };
    const HOP_ICON = { home: '🏠', 'provider-local': '📶', provider: '📡', carrier: '🔀', destination: '🧭' };
    const msColor = (ms) => (ms == null ? '#9aa0b0' : ms < 30 ? '#22c55e' : ms < 80 ? '#f59e0b' : '#ef4444');
    const loadRoutes = async () => { if (!api.loggedIn()) { lT.style.opacity = 0.55; lT.title = 'Log in to see the routes'; return; }
      try { routes = (await api.call({ do: 'map.routes' })).routes; lT.style.opacity = 1; drawRoutes(); } catch (e) { lT.title = e.message; } };
    const nearDC = () => { const hp = pins.find((p) => p.check === 'self'), list = ((window.CraftMapData || {}).provider || []).filter((d) => d.kind === 'comcast' && d.status !== 'planned' && d.lat != null);
      if (!hp || !list.length) return ''; const here = L.latLng(hp.lat, hp.lon), d = list.reduce((a, b) => (here.distanceTo([a.lat, a.lon]) <= here.distanceTo([b.lat, b.lon]) ? a : b));
      return here.distanceTo([d.lat, d.lon]) < 150000 ? `${d.name} (${d.market})` : ''; };
    function drawRoutes() {
      if (rMode.value === 'map') return drawRoutesMap();
      routeLayer.clearLayers(); const hp = pins.find((p) => p.check === 'self'); if (!routes || !hp || !cT.checked) return;
      const H = map.latLngToContainerPoint([hp.lat, hp.lon]), STEP = Math.max(34, Math.min(70, box.clientHeight / 13));
      const list = Object.values(routes.routes), n = list.length || 1;
      const ang = {}; list.forEach((r, i) => { ang[r.label] = -Math.PI / 2 + (2 * Math.PI * (i + 0.5)) / n; });   // each route its own direction
      const pos = { home: H }, byIp = Object.fromEntries(routes.nodes.map((x) => [x.ip, x]));
      routes.nodes.forEach((x) => {   // a node shared by routes sits between their directions; one shared by all goes straight up (the trunk)
        let sx = 0, sy = 0; x.routes.forEach((r) => { sx += Math.cos(ang[r] ?? 0); sy += Math.sin(ang[r] ?? 0); });
        const m = Math.hypot(sx, sy) / Math.max(1, x.routes.length), a = m < 0.35 ? -Math.PI / 2 : Math.atan2(sy, sx);
        const depth = x.kind === 'destination' ? Math.max(x.hop, 7) : x.hop, rad = STEP * (m < 0.35 ? 0.7 * depth : depth);
        pos[x.ip] = L.point(H.x + rad * Math.cos(a), H.y + rad * Math.sin(a));
      });
      const ll = (pt) => map.containerPointToLatLng(pt), maxR = Math.max(1, ...routes.links.map((l) => l.routes.length));
      for (let r = 1; r <= 8; r++) L.circleMarker(ll(H), { radius: r * STEP, color: '#7c3aed', weight: 0.6, opacity: 0.18, fill: false, interactive: false, pane: 'shields' }).addTo(routeLayer);
      routes.links.forEach((l) => { if (!pos[l.from] || !pos[l.to]) return; const to = byIp[l.to];
        L.polyline([ll(pos[l.from]), ll(pos[l.to])], { color: msColor(to && to.ms), weight: 1.5 + 4.5 * (l.routes.length / maxR), opacity: l.gap ? 0.45 : 0.85, className: 'cmap-flow', pane: 'shields', interactive: false }).addTo(routeLayer); });
      Object.values(routes.routes).filter((r) => r.path && r.path.length && !r.reached).forEach((r) => { const p = pos[r.lastHop]; if (p) L.circleMarker(ll(p), { radius: 11, color: '#ef4444', weight: 2, fill: false, pane: 'shields', interactive: false }).addTo(routeLayer); });
      routes.nodes.forEach((x) => { const [c, kindName] = KIND[x.kind] || KIND.carrier, choke = routes.choke.includes(x.ip);
        const mk = L.circleMarker(ll(pos[x.ip]), { radius: x.kind === 'destination' ? 7 : choke ? 7 : 5, color: choke ? '#fff' : c, weight: choke ? 2.5 : 1.5, fillColor: c, fillOpacity: 0.95, pane: 'pins' });
        mk.bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b>${esc(x.label || x.name || x.ip)}</b><br><code>${esc(x.ip)}</code>${x.name && x.label ? `<br><small>${esc(x.name)}</small>` : ''}${x.asn ? `<br>🌐 ${esc(x.as)} (AS${x.asn})${x.upstream ? ` · <b>Comcast upstream</b> (#${x.upstream} in the world)` : ''}` : ''}${x.answers ? `<br>DNS: ${x.answers.ok ? '✓ answers in ' + x.answers.ms + ' ms' : '✗ ' + esc(x.answers.why || 'no answer')}` : ''}<br>${kindName} · hop ${x.hop} · ${x.ms == null ? 'no time' : x.ms + ' ms'}${choke ? '<br><b style="color:#f59e0b">⚠ every route passes here</b>' : ''}${/provider/.test(x.kind) && nearDC() ? `<br><small>📡 likely at ${esc(nearDC())}</small>` : ''}<br><small style="color:#9aa0b0">${x.routes.length} route${x.routes.length === 1 ? '' : 's'}: ${esc(x.routes.join(', '))}</small></div>`);
        if (x.kind === 'destination' && x.answers && !x.answers.ok) mk.setStyle({ fillColor: '#ef4444', color: '#ef4444' });
        if (x.kind === 'destination' && x.main !== false) mk.bindTooltip(`${esc(x.label)} ${x.ms != null ? x.ms + ' ms' : ''}`, { permanent: true, direction: 'right', className: 'cmap-tip', offset: [8, 0] });
        mk.addTo(routeLayer); });
      list.filter((r) => !(r.path && r.path.length)).forEach((r) => { const a = ang[r.label], ok = r.answers && r.answers.ok, p = L.point(H.x + 8.6 * STEP * Math.cos(a), H.y + 8.6 * STEP * Math.sin(a));
        const mk = L.circleMarker(ll(p), { radius: 5, color: ok ? '#22c55e' : '#ef4444', weight: 1.5, fillColor: ok ? '#22c55e' : '#ef4444', fillOpacity: 0.5, dashArray: '2 2', pane: 'pins' })
          .bindPopup(`<b>${esc(r.label)}</b><br>${r.answers ? (ok ? '✓ answers DNS in ' + r.answers.ms + ' ms' : '✗ ' + esc(r.answers.why || 'no answer')) : ''}<br><small style="color:#9aa0b0">no route traced yet</small>`);
        if (r.main !== false) mk.bindTooltip(esc(r.label), { permanent: true, direction: 'right', className: 'cmap-tip', offset: [7, 0] }); mk.addTo(routeLayer); });
      L.circleMarker(ll(H), { radius: 8, color: '#fff', weight: 2, fillColor: '#7c3aed', fillOpacity: 1, pane: 'pins' }).bindPopup(`<b>Home</b><br>${Object.values(routes.routes).filter((r) => r.reached).length} of ${Object.keys(routes.routes).length} routes reach the end${(routes.carriers || []).length ? '<br><b>Carriers past Comcast</b><br>' + routes.carriers.slice(0, 8).map((c) => `${esc(c.as)} (AS${c.asn})${c.upstream ? ' ⬆' : ''}: ${c.routes} route${c.routes === 1 ? '' : 's'}`).join('<br>') : ''}<br><small style="color:#9aa0b0">traced ${ago(Math.max(...Object.values(routes.routes).map((r) => r.at || 0)))} · from ${esc(routes.source)}</small>`).addTo(routeLayer);
    }
    // the routes on the real map: each hop at its anchor (a building or city from its name; unnamed ones where the hop before is),
    // hops at one place spread round it so each can be clicked; anchors named when zoomed in
    function drawRoutesMap() {
      routeLayer.clearLayers(); const hp = pins.find((p) => p.check === 'self'); if (!routes || !hp || !cT.checked) return;
      const z = map.getZoom(), groups = {}, pos = {}, byIp = Object.fromEntries(routes.nodes.map((x) => [x.ip, x]));
      pos.home = L.latLng(hp.lat, hp.lon);
      routes.nodes.forEach((x) => { const loc = x.kind === 'home' || x.kind === 'provider-local' ? { lat: hp.lat, lon: hp.lon, place: x.kind === 'home' ? 'Home' : 'Xfinity: your local node' } : x.loc; if (!loc) return;
        const k = loc.lat.toFixed(3) + ',' + loc.lon.toFixed(3); (groups[k] = groups[k] || { loc, list: [] }).list.push(x); });
      Object.values(groups).forEach((g) => { const c = map.latLngToContainerPoint([g.loc.lat, g.loc.lon]); g.list.sort((a, b) => a.hop - b.hop);
        g.list.forEach((x, i) => { const r = i ? 9 + 7 * Math.sqrt(i) : 0, a = i * 2.39996; pos[x.ip] = map.containerPointToLatLng(L.point(c.x + r * Math.cos(a), c.y + r * Math.sin(a))); });
        if (z >= 10 || (g.loc.how !== 'building' && z >= 5)) L.marker([g.loc.lat, g.loc.lon], { pane: 'shields', interactive: false, icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,calc(-100% - ${12 + 7 * Math.sqrt(g.list.length)}px));font:600 10.5px Segoe UI,sans-serif;color:#c4b5fd;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000">${esc(g.loc.place)}</div>` }) }).addTo(routeLayer); });
      const maxR = Math.max(1, ...routes.links.map((l) => l.routes.length));
      routes.links.forEach((l) => { const a = pos[l.from], b = pos[l.to]; if (!a || !b) return; const to = byIp[l.to];
        L.polyline([a, b], { color: msColor(to && to.ms), weight: 1.2 + 3.8 * (l.routes.length / maxR), opacity: l.gap ? 0.45 : 0.85, className: 'cmap-flow', pane: 'shields', interactive: false }).addTo(routeLayer); });
      routes.nodes.forEach((x) => { if (!pos[x.ip]) return; const [c, kindName] = KIND[x.kind] || KIND.carrier, choke = routes.choke.includes(x.ip), dead = x.kind === 'destination' && x.answers && !x.answers.ok;
        const mk = L.marker(pos[x.ip], { pane: 'pins', icon: badge(HOP_ICON[x.kind] || '🔀', choke ? '#ffffff' : dead ? '#ef4444' : c, x.kind === 'destination' || choke ? 18 : 15, choke) });
        mk.bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b>${esc(x.label || x.name || x.ip)}</b><br><code>${esc(x.ip)}</code>${x.name && x.label ? `<br><small>${esc(x.name)}</small>` : ''}${x.loc ? `<br>📍 ${esc(x.loc.place)} <small style="color:#9aa0b0">(${esc(x.loc.how)})</small>` : ''}${x.asn ? `<br>🌐 ${esc(x.as)} (AS${x.asn})${x.upstream ? ` · <b>Comcast upstream</b> (#${x.upstream})` : ''}` : ''}${x.answers ? `<br>DNS: ${x.answers.ok ? '✓ answers in ' + x.answers.ms + ' ms' : '✗ ' + esc(x.answers.why || 'no answer')}` : ''}<br>${kindName} · hop ${x.hop} · ${x.ms == null ? 'no time' : x.ms + ' ms'}${choke ? '<br><b style="color:#f59e0b">⚠ every route passes here</b>' : ''}<br><small style="color:#9aa0b0">${x.routes.length} route${x.routes.length === 1 ? '' : 's'}: ${esc(x.routes.join(', '))}</small></div>`);
        if (x.kind === 'destination' && x.main !== false && z >= 6) mk.bindTooltip(`${esc(x.label)}${x.ms != null ? ' ' + x.ms + ' ms' : ''}`, { permanent: true, direction: 'right', className: 'cmap-tip', offset: [7, 0] });
        mk.addTo(routeLayer); });
      const unplaced = routes.nodes.filter((x) => !pos[x.ip]).length;
      L.marker(pos.home, { pane: 'pins', icon: badge('🏠', '#7c3aed', 20, true) }).bindPopup(`<b>Home</b><br>${Object.values(routes.routes).filter((r) => r.reached).length} of ${Object.keys(routes.routes).length} routes reach the end${unplaced ? `<br><small style="color:#9aa0b0">${unplaced} hops not placed yet (no name or nearby hop to go by)</small>` : ''}<br><small style="color:#9aa0b0">traced from ${esc(routes.source)}</small>`).addTo(routeLayer);
    }
    map.on('zoomend moveend', () => routes && drawRoutes());
    // 📡 Xfinity: Comcast's own data centers (big tags, dashed while planned) and the ones its network is in (dots); public business addresses
    let provP = null; const provLayer = L.layerGroup();
    const loadProvider = () => provP || (provP = load('provider-us.js').then(() => {
      (window.CraftMapData.provider || []).filter((d) => d.lat != null).forEach((d) => {
        const own = d.kind === 'comcast', planned = d.status === 'planned';
        const icon = own ? L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);background:${planned ? 'rgba(14,165,233,.25)' : '#0ea5e9'};color:#fff;border:2px ${planned ? 'dashed' : 'solid'} #fff;border-radius:6px;padding:1px 6px;font:700 11px Segoe UI,Arial,sans-serif;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.45)">📡 ${esc(d.name.replace('Comcast ', ''))}</div>` })
          : d.kind === 'peering' ? badge('🤝', '#a78bfa', 17) : badge('🏢', '#38bdf8', 15);
        L.marker([d.lat, d.lon], { icon, pane: 'shields', title: d.name }).bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:210px"><b>${esc(d.name)}</b><br>${esc(d.addr)}${d.market ? `<br>Market: ${esc(d.market)}` : ''}<br>${own ? 'Comcast’s own data center' : d.kind === 'peering' ? `🔗 Comcast (AS7922) peers here: ${d.nets} networks, ${d.ixs} internet exchange${d.ixs === 1 ? '' : 's'} in this building<br><a href="https://www.peeringdb.com/fac/${d.pdb}" target="_blank" rel="noopener">PeeringDB</a>` : 'Comcast’s network is present here'}${planned ? ' · <b style="color:#f59e0b">planned</b>' : ''}${d.placed === 'town' ? '<br><small style="color:#9aa0b0">placed by its town</small>' : ''}</div>`).addTo(provLayer);
      });
    }).catch((e) => { provP = null; api.toast(e.message); }));
    // 🔗 Exchanges and data centers worldwide (PeeringDB): exchanges as violet circles sized by their networks (the big ones when zoomed out),
    // the buildings from zoom 6; only what is on screen is drawn (re-drawn as the map moves)
    let exP = null, exIx = null; const exLayer = L.layerGroup();
    const loadEx = () => exP || (exP = load('exchanges.js').then(() => { exIx = Object.fromEntries(window.CraftMapData.exchanges.ix.map((x) => [x[0], x])); drawEx(); }).catch((e) => { exP = null; api.toast(e.message); }));
    function drawEx() {
      exLayer.clearLayers(); const E2 = (window.CraftMapData || {}).exchanges; if (!E2 || !cE.checked) return;
      const z = map.getZoom(), view = map.getBounds().pad(0.1), min = z < 3 ? 150 : z < 4 ? 60 : z < 5 ? 25 : z < 6 ? 8 : 0;
      const facById = {};
      if (z >= 6) E2.fac.filter((f) => view.contains([f[5], f[6]])).sort((a, b) => b[7] - a[7]).slice(0, 700).forEach((f) => { facById[f[0]] = f;
        L.marker([f[5], f[6]], { pane: 'shields', icon: badge('🏢', '#94a3b8', 14 + Math.min(6, Math.round(Math.sqrt(f[7]) / 4))) })
          .bindTooltip(esc(f[1]), { direction: 'top', className: 'cmap-tip' })
          .bindPopup(() => `<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b>🏢 ${esc(f[1])}</b><br>${esc(f[2])}<br>${esc(f[3])}, ${esc(f[4])}<br>${f[7]} networks · ${f[8]} exchange${f[8] === 1 ? '' : 's'}${f[9].length ? '<br><small>' + f[9].map((i) => exIx[i] ? esc(exIx[i][1]) : '').filter(Boolean).slice(0, 12).join(', ') + '</small>' : ''}<br><a href="https://www.peeringdb.com/fac/${f[0]}" target="_blank" rel="noopener">PeeringDB</a></div>`).addTo(exLayer); });
      E2.ix.filter((x) => x[5] >= min && view.contains([x[6], x[7]])).sort((a, b) => a[5] - b[5]).forEach((x) => {
        L.marker([x[6], x[7]], { pane: 'shields', icon: badge('🔗', '#a855f7', 15 + Math.min(15, Math.round(Math.sqrt(x[5]) / 2)), x[5] >= 300) })
          .bindTooltip(`${esc(x[1])} · ${x[5]} networks`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(() => `<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b>🔗 ${esc(x[1])}</b>${x[2] && x[2] !== x[1] ? `<br><small>${esc(x[2])}</small>` : ''}<br>${esc(x[3])}, ${esc(x[4])}<br>${x[5]} networks meet here · ${x[8].length} building${x[8].length === 1 ? '' : 's'}${x[8].length ? '<br><small>' + x[8].slice(0, 8).map((i) => { const f = E2.fac.find((ff) => ff[0] === i); return f ? esc(f[1]) : ''; }).filter(Boolean).join('<br>') + '</small>' : ''}<br><a href="https://www.peeringdb.com/ix/${x[0]}" target="_blank" rel="noopener">PeeringDB</a></div>`).addTo(exLayer); });
    }
    map.on('moveend', () => cE.checked && exIx && drawEx());
    // 🛤 Backbone (a best guess from PeeringDB): the cities where networks meet, linked to the ones they share the most networks with;
    // in the US the links follow the interstates (fiber runs in the highway and rail corridors), elsewhere straight. Cities named by size and zoom.
    let bbP = null; const bbLayer = L.layerGroup(), bbLabels = L.layerGroup();
    const loadBb = () => bbP || (bbP = load('backbone.js').then(() => { buildBb(); drawBbLabels(); }).catch((e) => { bbP = null; api.toast(e.message); }));
    function buildBb() {
      const BB = window.CraftMapData.backbone, M = BB.metros, max = Math.max(...BB.links.map((l) => l[2]));
      BB.links.forEach((l, i) => { const a = M[l[0]], b = M[l[1]], path = BB.corridors[i] ? BB.corridors[i].map(([x, y]) => [y, x]) : [[a[2], a[3]], [b[2], b[3]]];
        L.polyline(path, { color: '#f59e0b', weight: 1 + 4 * Math.sqrt(l[2] / max), opacity: BB.corridors[i] ? 0.7 : 0.45, pane: 'overlayPane', className: 'cmap-glow' })
          .bindTooltip(`${esc(a[0])} ⇄ ${esc(b[0])}`, { sticky: true, className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b>🛤 ${esc(a[0])} ⇄ ${esc(b[0])}</b><br>${l[2]} networks are in both cities · about ${l[4].toLocaleString()} km apart<br>${BB.corridors[i] ? 'Drawn along the interstates (the likely fiber corridor)' : 'Drawn straight (no corridor data here yet)'}<br><small style="color:#9aa0b0">a best guess from PeeringDB, not a carrier's map</small></div>`).addTo(bbLayer); });
      M.forEach((m) => L.marker([m[2], m[3]], { pane: 'shields', icon: badge('🌐', '#06b6d4', 14 + Math.min(10, Math.round(Math.sqrt(m[4]) / 3)), m[4] >= 400) })
        .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b>${esc(m[0])}</b>, ${esc(m[1])}<br>${m[4]} networks meet here · about ${m[5].toLocaleString()} Gbps of exchange ports<br><small>${m[6].map(esc).join(', ')}</small></div>`).addTo(bbLayer));
    }
    function drawBbLabels() {
      bbLabels.clearLayers(); const BB = (window.CraftMapData || {}).backbone; if (!BB || !cB.checked) return;
      const z = map.getZoom(), min = z < 3 ? 400 : z < 4 ? 200 : z < 5 ? 90 : z < 6 ? 35 : 0, view = map.getBounds();
      BB.metros.filter((m) => m[4] >= min && view.contains([m[2], m[3]])).forEach((m) => L.marker([m[2], m[3]], { pane: 'shields', interactive: false, keyboard: false,
        icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(9px,-50%);font:600 ${m[4] >= 200 ? 12 : 10.5}px Segoe UI,sans-serif;color:#e0f2fe;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000,0 0 6px #0369a1">${esc(m[0])}</div>` }) }).addTo(bbLabels));
    }
    map.on('moveend', () => cB.checked && bbP && drawBbLabels());
    // 📶 Probes: RIPE Atlas anchors (servers meant to be measured) worldwide as small dots; the ones pinged from home each round bigger,
    // coloured by how they answer (logged in); each hub city a ring in its worst colour
    let anP = null, probes = null; const anLayer = L.layerGroup();
    const PF = { ok: ['#22c55e', 'fine'], slow: ['#f59e0b', 'slower than its normal'], losing: ['#f97316', 'losing pings'], down: ['#ef4444', 'not answering'], 'not yet': ['#9aa0b0', 'not pinged yet'] };
    const loadAnchors = () => anP || (anP = load('anchors.js').then(() => { loadProbes(); drawProbes(); }).catch((e) => { anP = null; api.toast(e.message); }));
    const loadProbes = async () => { if (!api.loggedIn()) return; try { probes = (await api.call({ do: 'map.probes' })).probes; drawProbes(); } catch (e) { /* not allowed */ } };
    function drawProbes() {
      anLayer.clearLayers(); const AN = (window.CraftMapData || {}).anchors; if (!AN || !cA.checked) return;
      const z = map.getZoom(), view = map.getBounds().pad(0.1), P = (probes && probes.probes) || {};
      AN.filter((a) => (a.probe || z >= 4) && view.contains([a.lat, a.lon])).forEach((a) => { const r = P[a.ip], f = r ? PF[r.flag] || PF['not yet'] : null;
        L.marker([a.lat, a.lon], { pane: 'shields', icon: badge('📶', f ? f[0] : '#2dd4bf', a.probe ? 17 : 12, !!(f && r && r.flag !== 'ok' && r.flag !== 'not yet')) })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b>📶 ${esc(a.city)}, ${esc(a.cc)}</b><br><code>${esc(a.host)}</code><br>${esc(a.org)} (AS${a.asn})${r ? `<br><b style="color:${f[0]}">● ${f[1]}</b>${r.ms != null ? ` · ${r.ms} ms` : ''}${r.normal != null ? ` (normal ${r.normal} ms)` : ''}${r.loss ? ` · ${r.loss}% lost` : ''}<br><small style="color:#9aa0b0">pinged ${ago(r.at)}</small>` : a.probe ? '<br><small style="color:#9aa0b0">pinged from home each round (log in to see how it answers)</small>' : ''}<br><small style="color:#9aa0b0">a RIPE Atlas anchor: a server placed to be measured</small></div>`).addTo(anLayer); });
      ((probes && probes.cities) || []).filter((c) => view.contains([c.lat, c.lon])).forEach((c) => { const f = PF[c.worst] || PF.ok;
        L.circleMarker([c.lat, c.lon], { radius: 13, color: f[0], weight: 2.5, fill: false, opacity: 0.9, pane: 'shields', interactive: true })
          .bindTooltip(`${esc(c.metro)}: ${c.ok} of ${c.n} probes fine`, { direction: 'top', className: 'cmap-tip' }).addTo(anLayer); });
    }
    map.on('moveend', () => cA.checked && anP && drawProbes());
    let netsP = null; const netLayer = L.layerGroup();
    setTimeout(() => quick());
    const loadNets = () => netsP || (netsP = Promise.all([load('exchanges.js'), load('networks.js')]).then(() => { drawNets(); quick(); }).catch((e) => { netsP = null; api.toast(e.message); }));
    const findNet = (asn) => window.CraftMapData.networks.find((n) => n[0] === asn);
    const QUICK = [[7922, 'Comcast'], [3356, 'Lumen'], [1299, 'Arelion'], [174, 'Cogent'], [6939, 'Hurricane'], [6461, 'Zayo'], [10310, 'Yahoo'], [15169, 'Google'], [13335, 'Cloudflare']];   // shown before the network list has loaded
    const quick = () => { netHits.replaceChildren(...QUICK.filter(([a]) => !netPicked.includes(a)).slice(0, 6).map(([a, nm]) => E('button', { style: { padding: '1px 7px', fontSize: '11.5px' }, onclick: () => pick(a) }, nm))); };
    const pick = (asn) => { loadNets(); netPicked = netPicked.includes(asn) ? netPicked.filter((a) => a !== asn) : [...netPicked, asn].slice(-4); put('nets', netPicked); netQ.value = ''; drawNets(); quick(); };
    netQ.addEventListener('input', () => { const N = (window.CraftMapData || {}).networks; if (!N) { loadNets(); return; } const q = netQ.value.trim().toLowerCase().replace(/^as/, ''); if (!q) { quick(); return; }
      netHits.replaceChildren(...N.filter((n) => String(n[0]) === q || n[1].toLowerCase().includes(q)).slice(0, 6).map((n) => E('button', { style: { padding: '1px 7px', fontSize: '11.5px' }, title: `AS${n[0]} · ${n[3].length} buildings, ${n[4].length} exchanges`, onclick: () => pick(n[0]) }, `${n[1]} (${n[3].length + n[4].length})`))); });
    // Xfinity's shape (what is known of it): local node → a regional hub per state → its 3 nearest hubs, and up to the backbone (its peering buildings).
    // The states and hub cities are a best guess at Comcast's footprint (change them here).
    const XF_HUBS = [['CO', 'Denver', 39.74, -104.99], ['UT', 'Salt Lake City', 40.76, -111.89], ['NM', 'Albuquerque', 35.08, -106.65], ['WA', 'Seattle', 47.61, -122.33], ['OR', 'Portland', 45.52, -122.68],
      ['CA', 'San Jose', 37.34, -121.89], ['CA', 'Sacramento', 38.58, -121.49], ['CA', 'Fresno', 36.74, -119.79], ['MN', 'Minneapolis', 44.98, -93.27], ['IL', 'Chicago', 41.88, -87.63], ['MI', 'Detroit', 42.33, -83.05],
      ['IN', 'Indianapolis', 39.77, -86.16], ['TX', 'Houston', 29.76, -95.37], ['GA', 'Atlanta', 33.75, -84.39], ['FL', 'Miami', 25.76, -80.19], ['FL', 'Jacksonville', 30.33, -81.66], ['TN', 'Nashville', 36.16, -86.78],
      ['AL', 'Huntsville', 34.73, -86.59], ['MS', 'Jackson', 32.3, -90.18], ['AR', 'Little Rock', 34.75, -92.29], ['SC', 'Charleston', 32.78, -79.93], ['VA', 'Richmond', 37.54, -77.44], ['DC', 'Washington', 38.91, -77.04],
      ['MD', 'Baltimore', 39.29, -76.61], ['DE', 'Wilmington', 39.74, -75.55], ['PA', 'Philadelphia', 39.95, -75.17], ['PA', 'Pittsburgh', 40.44, -79.99], ['NJ', 'Newark', 40.74, -74.17], ['MA', 'Boston', 42.36, -71.06],
      ['CT', 'Hartford', 41.76, -72.68], ['NH', 'Manchester', 42.99, -71.46], ['VT', 'Burlington', 44.48, -73.21]];
    function drawXfinity(col, pts) {
      const H = XF_HUBS.map(([st, city, lat, lon]) => ({ st, city, lat, lon })), d = (a, b) => L.latLng(a.lat, a.lon).distanceTo([b.lat, b.lon]), done = new Set();
      H.forEach((h, i) => { H.map((g, j) => [d(h, g), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, j]) => { const k = Math.min(i, j) + '-' + Math.max(i, j); if (done.has(k)) return; done.add(k);
          L.polyline([[h.lat, h.lon], [H[j].lat, H[j].lon]], { color: col, weight: 2, opacity: 0.7, dashArray: '6 5', pane: 'shields', interactive: false }).addTo(netLayer); });
        const up = pts.length ? pts.reduce((a, b) => (d(h, a) <= d(h, b) ? a : b)) : null;
        if (up && d(h, up) > 2000) L.polyline([[h.lat, h.lon], [up.lat, up.lon]], { color: col, weight: 1.2, opacity: 0.5, dashArray: '2 4', pane: 'shields', interactive: false }).addTo(netLayer);
        L.marker([h.lat, h.lon], { pane: 'shields', icon: badge('📡', col, 18) })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:210px"><b style="color:${col}">■ Xfinity regional hub</b><br>${esc(h.city)}, ${esc(h.st)}<br><small>Local nodes in ${esc(h.st)} come in here; it links to its 3 nearest hubs (dashed) and up to Comcast's backbone at the nearest peering building (dotted).</small><br><small style="color:#9aa0b0">a best guess at Comcast's shape, not its own map</small></div>`).addTo(netLayer); });
      const hp = pins.find((p) => p.check === 'self');   // home → your local node → the Denver hub (as traced)
      if (hp) L.polyline([[hp.lat, hp.lon], [39.6133, -105.0166], [39.74, -104.99]], { color: col, weight: 2.5, opacity: 0.9, className: 'cmap-flow', pane: 'shields', interactive: false }).addTo(netLayer);
    }
    function drawNets() {
      netLayer.clearLayers(); const N = (window.CraftMapData || {}).networks, EX = (window.CraftMapData || {}).exchanges; if (!N || !EX) return;
      const fac = Object.fromEntries(EX.fac.map((f) => [f[0], f])), ixm = Object.fromEntries(EX.ix.map((x) => [x[0], x]));
      netChips.replaceChildren(...netPicked.map((asn, k) => { const n = findNet(asn); if (!n) return null;
        return E('button', { title: 'Hide it', style: { padding: '1px 7px', fontSize: '11.5px', borderColor: NET_COLORS[k], color: NET_COLORS[k] }, onclick: () => pick(asn) }, `● ${n[1]} ✕`); }));
      netPicked.forEach((asn, k) => { const n = findNet(asn); if (!n) return; const col = NET_COLORS[k];
        // its places (buildings and exchanges), one point per ~5 km
        const pts = [], seen = {};
        n[3].forEach((id) => { const f = fac[id]; if (f) { const key = f[5].toFixed(2) + ',' + f[6].toFixed(2); if (!seen[key]) { seen[key] = pts.length; pts.push({ lat: f[5], lon: f[6], names: [f[1]], city: f[3] }); } else pts[seen[key]].names.push(f[1]); } });
        n[4].forEach((id) => { const x = ixm[id]; if (x) { const key = x[6].toFixed(2) + ',' + x[7].toFixed(2); if (!seen[key]) { seen[key] = pts.length; pts.push({ lat: x[6], lon: x[7], names: [x[1]], city: x[3], ix: true }); } else pts[seen[key]].names.push(x[1]); } });
        const d = (a, b) => L.latLng(a.lat, a.lon).distanceTo([b.lat, b.lon]);
        if (asn === 7922) { drawXfinity(col, pts); pts.forEach((p) => L.circleMarker([p.lat, p.lon], { radius: 4, color: '#fff', weight: 0.8, fillColor: col, fillOpacity: 0.95, pane: 'shields' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b style="color:${col}">● Comcast backbone: a peering building</b><br>${esc(p.city)}<br><small>${p.names.slice(0, 4).map(esc).join('<br>')}</small></div>`).addTo(netLayer)); return; }
        // the shortest set of links joining all (Prim), plus each place's next nearest (networks keep second paths)
        const inT = new Set([0]), best = pts.map((p, i) => (i ? [d(pts[0], p), 0] : [0, 0])), edges = new Set();
        while (inT.size < pts.length) { let j = -1; best.forEach((b, i) => { if (!inT.has(i) && (j < 0 || b[0] < best[j][0])) j = i; }); inT.add(j); edges.add(Math.min(j, best[j][1]) + '-' + Math.max(j, best[j][1]));
          pts.forEach((p, i) => { if (!inT.has(i)) { const v = d(pts[j], p); if (v < best[i][0]) best[i] = [v, j]; } }); }
        if (pts.length <= 400) pts.forEach((p, i) => { const near = pts.map((q, m) => [d(p, q), m]).filter(([, m]) => m !== i).sort((a, b) => a[0] - b[0]).slice(0, 2); near.forEach(([, m]) => edges.add(Math.min(i, m) + '-' + Math.max(i, m))); });
        edges.forEach((e) => { const [a, b] = e.split('-').map(Number); L.polyline([[pts[a].lat, pts[a].lon], [pts[b].lat, pts[b].lon]], { color: col, weight: 1.6, opacity: 0.75, pane: 'shields', interactive: false }).addTo(netLayer); });
        pts.forEach((p) => L.circleMarker([p.lat, p.lon], { radius: p.ix ? 4 : 3, color: '#fff', weight: 0.8, fillColor: col, fillOpacity: 0.95, pane: 'shields' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b style="color:${col}">● ${esc(n[1])}</b> (AS${n[0]})<br>${esc(p.city)}<br><small>${p.names.slice(0, 6).map(esc).join('<br>')}</small><br><small style="color:#9aa0b0">${n[3].length} buildings, ${n[4].length} exchanges worldwide (PeeringDB); lines: its likely backbone</small></div>`).addTo(netLayer));
      });
    }
    // ⚠ Outages (IODA, the last day; public): affected countries and US states as red circles sized by how bad; a corner list, our carriers first
    let outages = null, outBox = null, radar = undefined; const outLayer = L.layerGroup();
    const loadRadar = async () => { if (!api.loggedIn()) return; try { radar = await api.call({ do: 'radar.state' }); drawOutBox(); } catch (e) { radar = null; } };
    // 📊 Cloudflare Radar in the outage panel (logged in): the token box, the Internet Quality Index, Radar's outage reports with causes
    const radarPart = () => {
      if (!api.loggedIn()) return null; if (radar === undefined) { loadRadar(); return null; } if (!radar) return null;
      const tok = E('input', { type: 'password', placeholder: 'Cloudflare API token (Radar › Read)', style: { width: '200px', fontSize: '11.5px' }, autocomplete: 'off' });
      const save = async (v) => { try { await api.call({ do: 'radar.save', token: v }); api.toast(v ? 'Saved: Radar data within a few minutes' : 'Token removed'); radar = undefined; drawOutBox(); } catch (e) { api.toast(e.message); } };
      const R = radar.radar, p50 = (x) => (x && (x.p50 ?? x.p50Value) != null ? Math.round(+(x.p50 ?? x.p50Value)) : '—');
      const iqi = R && R.iqi ? Object.entries(R.iqi).map(([who, m]) => E('div', null, `${who}: latency ${p50(m.latency)} ms · DNS ${p50(m.dns)} ms · bandwidth ${p50(m.bandwidth)} Mbps`, E('small', { style: { color: '#888' } }, ' (median, last day)'))) : [];
      const rep = R && R.outages ? R.outages.slice(0, 8).map((o) => E('div', { style: { margin: '2px 0' }, title: o.about || '' }, E('b', null, (o.where.join(', ') || o.asns.join(', ') || '?')), ` · ${String(o.cause || o.type || 'cause not given').toLowerCase().replace(/_/g, ' ').replace(/^unknown$/, 'cause not known')}`, E('small', { style: { color: '#888' } }, ` (${String(o.start).slice(0, 10)}${o.end ? '' : ', still on'})`))) : [];
      return E('div', { style: { marginTop: '8px', borderTop: '1px solid rgba(127,127,127,.3)', paddingTop: '6px' } }, E('div', { style: { fontWeight: 700, marginBottom: '3px' } }, '📊 Cloudflare Radar'),
        radar.hasToken ? E('div', null, ...(iqi.length ? iqi : [E('div', { style: { color: '#888' } }, 'Token saved: the first data comes within a few minutes.')]),
          rep.length ? E('div', { style: { fontWeight: 600, margin: '5px 0 2px' } }, 'Outage reports (with causes, this week)') : null, ...rep,
          E('button', { style: { marginTop: '4px', fontSize: '11px' }, onclick: () => confirm('Remove the Cloudflare Radar token?') && save('') }, 'Remove the token'))
          : E('div', null, E('div', { style: { color: '#888', marginBottom: '3px' } }, 'Internet Quality Index (stability), traffic (use) and outage causes: paste a free Cloudflare API token with Radar › Read.'), tok, ' ', E('button', { onclick: () => tok.value.trim() && save(tok.value.trim()) }, 'Save')));
    };
    const loadOutages = async () => { try { outages = await (await fetch(api.base + 'server/outages.php', { cache: 'no-store' })).json(); if (outages.regions.some((r) => r.cc === 'US')) await loadUS().catch(() => null); drawOutages(); } catch (e) { /* none yet */ } };
    const OutCtl = L.Control.extend({ options: { position: 'topright' }, onAdd() { const d = L.DomUtil.create('div'); d.style.marginTop = '6px'; L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); outBox = d; drawOutBox(); return d; } });
    const outR = (s) => Math.min(22, 4 + 2.2 * Math.log10(1 + s));
    function outPlace(o, isRegion) {
      const nm = o.name === 'United States' ? 'United States of America' : o.name;
      if (isRegion && o.cc === 'US' && states) { const l = states.getLayers().find((x) => x.feature.properties.name === o.name); return l ? l.getBounds().getCenter() : null; }
      if (isRegion) return null;
      const l = countries.getLayers().find((x) => x.feature.properties.name === nm || x.feature.properties.name === o.name); return l ? (l.feature.id === '840' ? L.latLngBounds(VIEWS.usa).getCenter() : l.getBounds().getCenter()) : null;
    }
    function drawOutages() {
      outLayer.clearLayers(); if (!outages || !cO.checked) { drawOutBox(); return; }
      [['countries', false], ['regions', true]].forEach(([k, isR]) => outages[k].forEach((o) => { const ll = outPlace(o, isR); if (!ll) return; o.ll = ll;
        const srcs = o.sources.map((s) => s.replace(/\.\w+$/, '')), radarSays = !!(radar && radar.radar && (radar.radar.outages || []).some((r) => r.where.some((w) => w === o.name || w === o.country))), sure = srcs.length >= 2 || radarSays;
        L.marker(ll, { pane: 'shields', icon: badge('⚠', sure ? '#ef4444' : '#9ca3af', Math.round((sure ? 12 : 9) + outR(o.score) * (sure ? 1 : 0.6)), sure) })
          .bindTooltip(`⚠ ${esc(o.name)}${isR ? ', ' + esc(o.country) : ''}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b style="color:${sure ? '#ef4444' : '#9ca3af'}">⚠ ${sure ? 'Internet outage' : 'Possible outage (one signal, unconfirmed)'}</b><br>${esc(o.name)}${isR ? ', ' + esc(o.country) : ''}<br>${o.events} event${o.events === 1 ? '' : 's'} in the last day · seen by: ${esc(srcs.map((s) => ({ bgp: 'routing (BGP)', 'ping-slash24': 'active pings', 'merit-nt': 'background traffic (Merit telescope)', gtr: 'Google traffic', 'ucsd-nt': 'background traffic (UCSD telescope)' })[s] || s).join(', ') || 'IODA')}${radarSays ? '<br><b>Cloudflare Radar reports an outage here too</b>' : ''}${sure ? '' : '<br><small>One signal alone is often a measurement change (scanners moving, a network filtering), not people losing service.</small>'}<br><small style="color:#9aa0b0">IODA (Georgia Tech); the size shows how bad</small></div>`).addTo(outLayer); }));
      drawOutBox();
    }
    function drawOutBox() {
      if (!outBox) return; outBox.replaceChildren(); if (!outages || !cO.checked) { outBox.style.display = 'none'; return; } outBox.style.display = '';
      const open = get('outOpen', false), dk = dark(), hit = outages.carriers.filter((c) => c.events.length), n = outages.countries.length + outages.regions.length;
      const card = { background: dk ? 'rgba(24,26,33,.94)' : 'rgba(255,255,255,.96)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,.35)', font: '12px Segoe UI, Arial, sans-serif' };
      outBox.append(E('button', { onclick: () => { put('outOpen', !open); drawOutBox(); }, style: { ...card, cursor: 'pointer', padding: '4px 10px', fontWeight: 700, display: 'flex', gap: '6px', alignItems: 'center', marginLeft: 'auto' } },
        E('span', { style: { color: hit.length ? '#ef4444' : '#f59e0b' } }, '⚠'), `${n} outage${n === 1 ? '' : 's'}${hit.length ? ' · ' + hit.map((c) => c.name).join(', ') : ''}`, open ? ' ▴' : ' ▾'));
      if (!open) return;
      const row = (o, isR) => E('div', { style: { display: 'flex', gap: '6px', padding: '1px 0', cursor: o.ll ? 'pointer' : 'default' }, onclick: () => o.ll && map.setView(o.ll, Math.max(map.getZoom(), isR ? 6 : 4)) },
        E('span', { style: { color: '#ef4444', width: '14px', textAlign: 'center' } }, '●'), E('span', null, `${o.name}${isR ? ', ' + o.country : ''}`), E('span', { style: { marginLeft: 'auto', color: '#888' } }, `${o.events}×`));
      const top = (k, isR) => [...outages[k]].sort((a, b) => b.score - a.score).slice(0, 12).map((o) => row(o, isR));
      outBox.append(E('div', { style: { ...card, marginTop: '4px', padding: '6px 8px', width: 'min(330px, 60vw)', maxHeight: Math.round(box.clientHeight * 0.6) + 'px', overflow: 'auto' } },
        E('div', { style: { fontWeight: 700, margin: '0 0 3px' } }, 'Our carriers'),
        ...outages.carriers.map((c) => E('div', { style: { display: 'flex', gap: '6px' } }, E('span', { style: { color: c.events.length ? '#ef4444' : '#22c55e' } }, c.events.length ? '⚠' : '✓'), `${c.name} (AS${c.asn})`,
          E('span', { style: { marginLeft: 'auto', color: '#888' } }, c.events.length ? `${c.events.length} event${c.events.length === 1 ? '' : 's'}` : c.ok ? 'none' : 'not known'))),
        E('div', { style: { fontWeight: 700, margin: '6px 0 3px' } }, 'Regions (worst first)'), ...top('regions', true),
        E('div', { style: { fontWeight: 700, margin: '6px 0 3px' } }, 'Countries (worst first)'), ...top('countries', false),
        radarPart(),
        E('div', { style: { color: '#888', marginTop: '6px', fontSize: '11px' } }, `IODA, the last day · checked ${ago(outages.at)} · look further: `,
          E('a', { href: 'https://www.thousandeyes.com/outages/', target: '_blank', rel: 'noopener', style: { color: '#93c5fd' } }, 'ThousandEyes'), ' · ',
          E('a', { href: 'https://downdetector.com/', target: '_blank', rel: 'noopener', style: { color: '#93c5fd' } }, 'Downdetector'), ' · ',
          E('a', { href: 'https://radar.cloudflare.com/outage-center', target: '_blank', rel: 'noopener', style: { color: '#93c5fd' } }, 'Cloudflare Radar'))));
    }
    new OutCtl().addTo(map);
    // 🌊 Undersea cables (TeleGeography's Submarine Cable Map): the cables glowing cyan (planned ones dashed), their landing points;
    // a cable tells its year, length, owners and where it lands; a landing point, every cable that comes ashore there
    let cbP = null; const cbLayer = L.layerGroup();
    const loadCables = () => cbP || (cbP = load('cables.js').then(() => {
      const C = window.CraftMapData.cables, land = Object.fromEntries(C.landings.map((l) => [l.id, l])), at = {};
      C.cables.forEach((c) => c.land.forEach((id) => (at[id] = at[id] || []).push(c)));
      C.cables.flatMap((c) => (c.lines.some((ln) => ln.some(([x]) => Math.abs(x) > 170)) ? [c, { ...c, lines: c.lines.map((ln) => ln.map(([x, y]) => [x + (x < 0 ? 360 : -360), y])) }] : [c])).forEach((c) => L.polyline(c.lines.map((ln) => ln.map(([x, y]) => [y, x])), { color: c.planned ? '#67e8f9' : '#22d3ee', weight: 1.4, opacity: c.planned ? 0.55 : 0.75, dashArray: c.planned ? '4 5' : null, className: 'cmap-cable', pane: 'overlayPane' })
        .bindTooltip(esc(c.name), { sticky: true, className: 'cmap-tip' })
        .bindPopup(() => `<div style="font:13px Segoe UI,sans-serif;min-width:240px;max-width:340px"><b>🌊 ${esc(c.name)}</b>${c.planned ? ' <b style="color:#f59e0b">planned</b>' : ''}<br>${c.rfs ? 'In service ' + esc(c.rfs) : ''}${c.len ? ' · ' + esc(c.len) : ''}${c.owners ? `<br><small>Owners: ${esc(c.owners)}</small>` : ''}<br><small>Lands at: ${c.land.map((id) => land[id] ? esc(land[id].name) : '').filter(Boolean).join(' · ')}</small><br><a href="https://www.submarinecablemap.com/submarine-cable/${encodeURIComponent(c.id)}" target="_blank" rel="noopener">Submarine Cable Map</a></div>`).addTo(cbLayer));
      C.landings.forEach((l) => L.marker([l.lat, l.lon], { pane: 'shields', icon: badge('⚓', '#22d3ee', 14) })
        .bindTooltip(esc(l.name), { direction: 'top', className: 'cmap-tip' })
        .bindPopup(() => `<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b>⚓ ${esc(l.name)}</b><br>${(at[l.id] || []).length} cable${(at[l.id] || []).length === 1 ? '' : 's'} come ashore here:<br><small>${(at[l.id] || []).map((c) => esc(c.name) + (c.rfs ? ' (' + esc(c.rfs) + ')' : '')).join('<br>')}</small></div>`).addTo(cbLayer));
    }).catch((e) => { cbP = null; api.toast(e.message); }));
    // 🌪 Hazards (public): GDACS, USGS, NWS, NIFC, NHC events with their reach; what is inside each reach (the impact); NOAA space weather in a corner
    let hazards = null, hzBox = null; const hzLayer = L.layerGroup();
    const HZ_ICON = { swarm: '〰', earthquake: '🌐', 'tropical cyclone': '🌀', flood: '🌊', volcano: '🌋', drought: '☀', wildfire: '🔥', tsunami: '🌊' };
    const hzLevel = (e) => e.kind === 'swarm' ? (e.mag >= 4.5 || e.count >= 30 ? 'red' : 'orange') : e.kind === 'earthquake' && e.src === 'USGS' ? (e.mag >= 6 ? 'red' : e.mag >= 4.5 ? 'orange' : 'yellow') : e.src === 'NIFC' ? (e.acres >= 50000 ? 'red' : e.acres >= 5000 ? 'orange' : 'yellow') : e.src === 'NHC' ? 'red' : (e.level || 'green');
    const HZC = { red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e', extreme: '#ef4444', severe: '#f97316' };
    const hzReach = (e) => e.kind === 'swarm' ? Math.max(30, (e.spread || 0) + 20) + (e.mag >= 5 ? 60 : 0) : e.kind === 'earthquake' ? (e.mag >= 7.5 ? 400 : e.mag >= 7 ? 250 : e.mag >= 6 ? 120 : e.mag >= 5 ? 50 : e.mag ? 20 : ({ red: 250, orange: 120 }[e.level] || 40))
      : e.src === 'NIFC' ? 5 + Math.sqrt(e.acres || 0) / 20 : e.src === 'NHC' ? 400 : (({ red: 300, orange: 150 }[e.level] || 60) * (/cyclone|flood|drought/.test(e.kind) ? 2 : 1));
    const loadHazards = async () => { try { hazards = await (await fetch(api.base + 'server/hazards.php', { cache: 'no-store' })).json(); drawHazards(); if (typeof drawVolcanoes === 'function' && geoP) drawVolcanoes(); if (typeof drawBuoys === 'function') drawBuoys(); } catch (e) { /* none yet */ } };
    // the places we know, for the impact check (loaded when first asked)
    let placesP = null;
    const places = () => placesP || (placesP = Promise.all(['cables.js', 'backbone.js', 'exchanges.js', 'anchors.js', 'provider-us.js', 'power-us.js', 'defense.js', 'plants.js'].map((f) => load(f).catch(() => null))).then(() => {
      const D2 = window.CraftMapData, P = [];
      (D2.cables ? D2.cables.landings : []).forEach((l) => P.push({ kind: 'cable landing', name: l.name, lat: l.lat, lon: l.lon, w: 3 }));
      (D2.backbone ? D2.backbone.metros : []).forEach((m) => P.push({ kind: 'hub city', name: `${m[0]} (${m[4]} networks)`, lat: m[2], lon: m[3], w: 4 }));
      (D2.exchanges ? D2.exchanges.ix : []).forEach((x) => P.push({ kind: 'exchange', name: x[1], lat: x[6], lon: x[7], w: 2 }));
      (D2.exchanges ? D2.exchanges.fac : []).forEach((f) => P.push({ kind: 'data center', name: f[1], lat: f[5], lon: f[6], w: 1 }));
      (D2.anchors || []).filter((a) => a.probe).forEach((a) => P.push({ kind: 'probe', name: `${a.city} (${a.host})`, lat: a.lat, lon: a.lon, w: 1 }));
      (D2.provider || []).forEach((d) => d.lat != null && P.push({ kind: 'Comcast site', name: d.name, lat: d.lat, lon: d.lon, w: 3 }));
      XF_HUBS.forEach(([st, city, lat, lon]) => P.push({ kind: 'Xfinity hub', name: `${city}, ${st}`, lat, lon, w: 3 }));
      ((D2.defense || {}).nuclear || []).filter((n) => n[3] !== 'closed').forEach(([nm, lat, lon]) => P.push({ kind: 'nuclear plant', name: nm, lat, lon, w: 4 }));
      ((D2.defense || {}).mil || []).forEach(([nm, lat, lon]) => P.push({ kind: 'military installation', name: nm, lat, lon, w: 2 }));
      (D2.plants || []).filter((x) => x[4] >= 500).forEach(([nm, cc, lat, lon, mw, fuel]) => P.push({ kind: 'power plant', name: `${nm} (${mw} MW ${fuel})`, lat, lon, w: 3 }));
      ((D2.power || {}).subs || []).filter((s) => s[3] >= 345).forEach(([nm, lon, lat, kv]) => P.push({ kind: 'power substation', name: `${nm} (${kv} kV)`, lat, lon, w: 2 }));
      return P;
    }));
    const mine = () => { const P = []; pins.forEach((p) => P.push({ kind: 'your place', name: p.name, lat: p.lat, lon: p.lon, w: 9 }));
      ((routes && routes.nodes) || []).forEach((x) => x.loc && P.push({ kind: 'your route hop', name: `${x.loc.place} (${x.ip})`, lat: x.loc.lat, lon: x.loc.lon, w: 2 })); return P; };
    const inPoly = (lat, lon, g) => { const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.some((q) => inRing(lon, lat, q[0]) && !q.slice(1).some((h) => inRing(lon, lat, h))); };
    const impact = async (h) => { const P = (await places()).concat(mine()), c = h.lat != null ? L.latLng(h.lat, h.lon) : null, r = (h.reach || 0) * 1000;
      return P.filter((p) => (h.geo ? inPoly(p.lat, p.lon, h.geo) : c.distanceTo([p.lat, p.lon]) <= r)); };
    const impactHtml = (hits) => { if (!hits.length) return '<br><small style="color:#22c55e">Nothing we track is inside its reach.</small>';
      const by = {}; hits.forEach((x) => (by[x.kind] = by[x.kind] || []).push(x.name));
      return '<br><b style="color:#f59e0b">Inside its reach:</b><br><small>' + Object.entries(by).sort((a, b) => (/your/.test(b[0]) - /your/.test(a[0])) || b[1].length - a[1].length).map(([k, v]) => `<b>${v.length} ${esc(k)}${v.length === 1 ? '' : 's'}</b>: ${v.slice(0, 5).map(esc).join(', ')}${v.length > 5 ? '…' : ''}`).join('<br>') + '</small>'; };
    function drawHazards() {
      hzLayer.clearLayers(); if (!hazards || !cH.checked) { drawHzBox(); return; }
      hazards.events.forEach((e) => { const lv = hzLevel(e), col = HZC[lv] || '#eab308'; e.reach = hzReach(e);
        if (e.kind === 'swarm') L.circle([e.lat, e.lon], { radius: e.reach * 1000, color: '#d946ef', weight: 2.5, opacity: 0.9, fillColor: '#d946ef', fillOpacity: 0.12, dashArray: '6 6', className: 'cmap-swarm', pane: 'overlayPane', interactive: false }).addTo(hzLayer);
        else if (lv === 'red' || lv === 'orange') L.circle([e.lat, e.lon], { radius: e.reach * 1000, color: col, weight: 1, opacity: 0.5, fillOpacity: 0.07, pane: 'overlayPane', interactive: false }).addTo(hzLayer);
        const mk = L.marker([e.lat, e.lon], { pane: 'pins', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);font-size:${lv === 'red' ? 20 : lv === 'orange' ? 16 : 12}px;filter:drop-shadow(0 0 3px ${col})">${HZ_ICON[e.kind] || '⚠'}</div>` }) });
        mk.bindTooltip(`${esc(e.name)}${e.mag ? ' · M' + e.mag : ''}`, { direction: 'top', className: 'cmap-tip' });
        mk.bindPopup('…'); mk.on('popupopen', async () => { const base = `<div style="font:13px Segoe UI,sans-serif;min-width:240px;max-width:340px"><b style="color:${col}">${HZ_ICON[e.kind] || '⚠'} ${esc(e.kind)}${e.mag ? ' M' + e.mag : ''}</b> <small>(${esc(e.src)}${e.level ? ', ' + esc(e.level) : ''})</small><br>${esc(e.name)}${e.size ? '<br>' + esc(e.size) : ''}${e.acres ? `<br>${e.acres.toLocaleString()} acres${e.contained != null ? ', ' + e.contained + '% contained' : ''}` : ''}${e.tsunami ? '<br><b style="color:#ef4444">tsunami possible</b>' : ''}${e.kind === 'swarm' ? `<br><b>${e.count} quakes</b> (M2.5+) within ${e.spread} km this week · biggest M${e.mag} · <b>${e.day}</b> in the last day<br><small>from ${esc(String(e.first).slice(0, 16).replace('T', ' '))} to ${esc(String(e.last).slice(0, 16).replace('T', ' '))}</small>` : ''}${e.when ? `<br><small>${esc(String(e.when).replace('T', ' ').slice(0, 16))}</small>` : ''}<br><small>reach used: about ${Math.round(e.reach)} km</small>`;
          mk.setPopupContent(base + '<br><small>checking what is inside…</small></div>'); const hits = await impact(e); mk.setPopupContent(base + impactHtml(hits) + (e.link ? `<br><a href="${esc(e.link)}" target="_blank" rel="noopener">details</a>` : '') + '</div>'); });
        mk.addTo(hzLayer); });
      hazards.areas.forEach((a) => { const col = HZC[a.level] || '#f97316';
        const g = L.geoJSON(a.geo, { style: { color: col, weight: 1.2, fillColor: col, fillOpacity: 0.16 }, pane: 'overlayPane' }).bindTooltip(esc(a.kind), { sticky: true, className: 'cmap-tip' });
        g.bindPopup('…'); g.on('popupopen', async () => { const base = `<div style="font:13px Segoe UI,sans-serif;min-width:240px;max-width:340px"><b style="color:${col}">⚠ ${esc(a.kind)}</b> <small>(NWS, ${esc(a.level)})</small><br><small>${esc(a.name)}</small><br><small>until ${esc(a.until.replace('T', ' ').slice(0, 16))}</small>`;
          g.setPopupContent(base + '<br><small>checking what is inside…</small></div>'); const hits = await impact(a); g.setPopupContent(base + impactHtml(hits) + '</div>'); }); g.addTo(hzLayer); });
      drawHzBox();
    }
    const HzCtl = L.Control.extend({ options: { position: 'topright' }, onAdd() { const d = L.DomUtil.create('div'); d.style.marginTop = '6px'; L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); hzBox = d; drawHzBox(); return d; } });
    const moonAt = (ms) => { const jd = ms / 86400000 + 2440587.5, d = jd - 2451545, r = Math.PI / 180;
      const age = (((jd - 2451550.26) % 29.530588853) + 29.530588853) % 29.530588853, M = (134.963 + 13.064993 * d) * r, D = (297.85 + 12.190749 * d) * r;
      return { age, lit: (1 - Math.cos(2 * Math.PI * age / 29.530588853)) / 2, km: 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D) }; };
    const moonNow = () => { const now = Date.now(), m = moonAt(now), H = 3600000;
      const names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
      const name = names[Math.round(m.age / 29.530588853 * 8) % 8], icon = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][Math.round(m.age / 29.530588853 * 8) % 8];
      const toFull = ((14.765 - m.age) + 29.530588853) % 29.530588853, toNew = (29.530588853 - m.age) % 29.530588853;
      let peri = null; for (let h = 1, prev = m.km, falling = true; h < 24 * 32; h++) { const k = moonAt(now + h * H).km; if (falling && k > prev) { peri = now + (h - 1) * H; break; } falling = k <= prev; prev = k; }
      const day = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const spring = Math.min(toFull, toNew, m.age, Math.abs(m.age - 14.765)) < 2, nearPeri = m.km < 362000 || (peri && peri - now < 2 * 86400000);
      return { icon, name, lit: Math.round(m.lit * 100), km: Math.round(m.km), full: now + toFull * 86400000, new: now + toNew * 86400000, peri, day,
        tide: spring && nearPeri ? 'perigean spring tide: the strongest tidal pull' : spring ? 'spring tide (full or new moon): stronger tidal pull' : nearPeri ? 'near perigee: stronger tidal pull' : 'ordinary tides' }; };
    async function drawHzBox() {
      if (!hzBox) return; hzBox.replaceChildren(); if (!hazards || !cH.checked) { hzBox.style.display = 'none'; return; } hzBox.style.display = '';
      const s = hazards.space || {}, open = get('hzOpen', false), dk = dark(), sev = Math.max(s.G || 0, s.R || 0, s.S || 0), scol = sev >= 3 ? '#ef4444' : sev >= 1 ? '#f59e0b' : '#22c55e';
      const card = { background: dk ? 'rgba(24,26,33,.94)' : 'rgba(255,255,255,.96)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,.35)', font: '12px Segoe UI, Arial, sans-serif' };
      const big = hazards.events.filter((e) => /red|orange/.test(hzLevel(e))).length + hazards.areas.length;
      hzBox.append(E('button', { onclick: () => { put('hzOpen', !open); drawHzBox(); }, style: { ...card, cursor: 'pointer', padding: '4px 10px', fontWeight: 700, display: 'flex', gap: '8px', alignItems: 'center', marginLeft: 'auto' }, title: 'Space weather (NOAA) and the hazards that matter most' },
        E('span', { style: { color: scol } }, `☀ G${s.G ?? '?'} R${s.R ?? '?'} S${s.S ?? '?'}${s.kp != null ? ' · Kp ' + s.kp : ''}`), E('span', null, `🌪 ${big} major`), open ? ' ▴' : ' ▾'));
      if (!open) return;
      const panel = E('div', { style: { ...card, marginTop: '4px', padding: '6px 8px', width: 'min(360px, 62vw)', maxHeight: Math.round(box.clientHeight * 0.6) + 'px', overflow: 'auto' } },
        E('div', { style: { fontWeight: 700 } }, '☀ Space weather (NOAA SWPC)'),
        E('div', null, `Geomagnetic storms G${s.G} · radio blackouts R${s.R} · solar radiation S${s.S}${s.kp != null ? ' · Kp ' + s.kp : ''}`, E('small', { style: { color: '#888' } }, ' (0 quiet, 5 extreme; Kp 5+ is a storm)')),
        (() => { const mo = moonNow(); return E('div', { style: { margin: '6px 0 2px' }, title: 'Worked out in the page from the Moon’s orbit (low-precision formulas). Tidal stress is strongest near full and new moon and when the Moon is closest (perigee); studies find it can nudge faults already close to slipping.' },
          E('b', null, `${mo.icon} Moon: ${mo.name}`), `, ${mo.lit}% lit · ${mo.km.toLocaleString()} km away`, E('br'),
          E('span', { style: { color: /strong/.test(mo.tide) ? '#f59e0b' : '#888' } }, mo.tide), E('br'),
          E('small', { style: { color: '#888' } }, `next full ${mo.day(mo.full)} · next new ${mo.day(mo.new)}${mo.peri ? ' · next perigee ' + mo.day(mo.peri) : ''}`)); })(),
        ...(s.alerts || []).slice(0, 4).map((a) => E('div', { style: { fontSize: '11px', color: '#9aa0b0', margin: '3px 0' }, title: a.text }, `${a.at.slice(0, 16)}: ${a.text.slice(0, 120)}…`)),
        E('div', { style: { fontWeight: 700, margin: '8px 0 3px' } }, '🌪 What they touch (worst first)'), E('div', { class: 'hz-list', style: { color: '#888' } }, 'checking…'));
      hzBox.append(panel);
      const list = [...hazards.events.filter((e) => /red|orange/.test(hzLevel(e))), ...hazards.areas]; const rows = [];
      for (const h of list) { if (h.reach == null && !h.geo) h.reach = hzReach(h); const hits = await impact(h); rows.push([h, hits]); }
      rows.sort((a, b) => b[1].reduce((s2, x) => s2 + x.w, 0) - a[1].reduce((s2, x) => s2 + x.w, 0));
      const lst = panel.querySelector('.hz-list'); lst.style.color = ''; lst.replaceChildren(...rows.slice(0, 25).map(([h, hits]) => E('div', { style: { padding: '2px 0', cursor: 'pointer' }, onclick: () => { const c = h.geo ? L.geoJSON(h.geo).getBounds().getCenter() : L.latLng(h.lat, h.lon); map.setView(c, Math.max(map.getZoom(), 6)); } },
        E('b', { style: { color: HZC[h.geo ? h.level : hzLevel(h)] || '#f97316' } }, (h.geo ? '⚠ ' : (HZ_ICON[h.kind] || '⚠') + ' ') + (h.geo ? h.kind : h.kind + (h.mag ? ' M' + h.mag : ''))), ' ', h.geo ? h.name.slice(0, 50) : h.name,
        E('div', { style: { color: hits.length ? '#f59e0b' : '#888', fontSize: '11px', marginLeft: '14px' } }, hits.length ? `${hits.length} inside: ` + [...new Set(hits.map((x) => x.kind))].join(', ') : 'nothing we track inside'))));
      if (!rows.length) lst.textContent = 'No orange or red events right now.';
    }
    new HzCtl().addTo(map);
    // ⛰ Geology: plate boundaries (the world's big faults), US faults large / medium (USGS, shipped) / minor (asked live for the area on screen, zoomed in),
    // volcanoes (US: threat and live alert level; world: NOAA), supervolcanoes and the big calderas (always named, with who watches them)
    let geoP = null; const plLayer = L.layerGroup(), fLayers = { large: L.layerGroup(), medium: L.layerGroup(), minor: L.layerGroup() }, vLayer = L.layerGroup(), sLayer = L.layerGroup();
    const BOUND = { 'Juan de Fuca|North America': ['Cascadia Subduction Zone', 'https://pnsn.org'], 'North America|Pacific': ['Pacific–North America boundary (San Andreas, Queen Charlotte, Aleutians)', 'https://earthquake.usgs.gov'],
      'Gorda|North America': ['Cascadia Subduction Zone (south)', 'https://pnsn.org'], 'Cocos|North America': ['Middle America Trench', ''], 'Nazca|South America': ['Peru–Chile Trench', ''], 'Pacific|Philippine Sea': ['Mariana / Izu–Bonin trenches', ''], 'India|Eurasia': ['Himalayan front', ''] };
    const FSTYLE = { large: ['#dc2626', 2.4], medium: ['#f97316', 1.5], minor: ['#eab308', 0.9] };
    const faultPopup = (f, cls) => `<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b style="color:${FSTYLE[cls][0]}">⚡ ${esc(f[0])}</b><br>${cls} fault${f[1] ? ' · ' + esc(f[1]) : ''}${cls === 'minor' ? '<br><small>slow, but can still make a large earthquake</small>' : ''}${f[2] ? '<br><small>last moved: ' + esc(f[2]) + '</small>' : ''}<br><small>slip ${cls === 'large' ? 'over 5' : cls === 'medium' ? '1 to 5' : 'under 1'} mm a year (USGS)</small>${f[3] ? `<br><a href="${esc(f[3])}" target="_blank" rel="noopener">USGS fault page</a>` : ''}</div>`;
    const loadGeo = () => geoP || (geoP = Promise.all(['plates.js', 'faults.js', 'volcanoes.js'].map((f) => load(f).catch(() => null))).then(() => { buildGeo(); if (!hazards) loadHazards(); }));
    function buildGeo() {
      const D2 = window.CraftMapData;
      (D2.plates || []).flatMap(([a, b, line]) => [[a, b, line], [a, b, line.map(([x, y]) => [x + 360, y])], [a, b, line.map(([x, y]) => [x - 360, y])]]).forEach(([a, b, line]) => { const k = [a, b].sort().join('|'), nm = BOUND[k] || BOUND[[b, a].join('|')] || BOUND[[a, b].join('|')];
        L.polyline(line.map(([x, y]) => [y, x]), { color: '#b91c1c', weight: 2.8, opacity: 0.55, dashArray: '10 6', pane: 'overlayPane' }).bindTooltip(nm ? esc(nm[0]) : `${esc(a)} – ${esc(b)} plates`, { sticky: true, className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🌍 ${nm ? esc(nm[0]) : 'Plate boundary'}</b><br>${esc(a)} and ${esc(b)} plates meet here${nm && nm[1] ? `<br><a href="${nm[1]}" target="_blank" rel="noopener">who watches it</a>` : ''}<br><small style="color:#9aa0b0">PB2002 (Bird 2003)</small></div>`).addTo(plLayer); });
      ['large', 'medium', 'minor'].forEach((cls) => ((D2.faults || {})[cls] || []).forEach((f) => L.polyline(f[4].map((ln) => ln.map(([x, y]) => [y, x])), { color: FSTYLE[cls][0], weight: FSTYLE[cls][1], opacity: 0.85, pane: 'overlayPane' })
        .bindTooltip(esc(f[0]), { sticky: true, className: 'cmap-tip' }).bindPopup(faultPopup(f, cls)).addTo(fLayers[cls])));
      drawVolcanoes();
      const HS = (D2.volcanoes || {}).hotspot; if (HS) L.polyline(HS.map(([x, y]) => [y, x]), { color: '#dc2626', weight: 3, opacity: 0.6, dashArray: '2 8', lineCap: 'round', pane: 'overlayPane' }).bindTooltip('Yellowstone hotspot track: 16 million years of calderas, oldest in the west', { sticky: true, className: 'cmap-tip' }).addTo(sLayer);
      (((D2.volcanoes || {}).supers) || []).forEach(([nm, lat, lon, where, who, url, note, faults]) => L.marker([lat, lon], { pane: 'pins', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;white-space:nowrap"><span style="font-size:22px;color:#dc2626;filter:drop-shadow(0 0 4px #000)">⬢</span><span style="font:700 11.5px Segoe UI,sans-serif;color:#fecaca;text-shadow:0 0 3px #000,0 0 3px #000">${esc(nm)}</span></div>` }) })
        .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b style="color:#dc2626">⬢ ${esc(nm)}</b><br>${esc(where)}${note ? '<br>' + esc(note) : '<br>A supervolcano or great caldera (a past eruption of VEI 7–8)'}${faults ? '<br><b>Faults:</b> ' + esc(faults) : ''}<br>Watched by: <a href="${esc(url)}" target="_blank" rel="noopener">${esc(who)}</a></div>`).addTo(sLayer));
    }
    const THREAT = ['not ranked', 'very low', 'low', 'moderate', 'high', 'very high'], ACOL = { green: '#22c55e', yellow: '#eab308', orange: '#f97316', red: '#ef4444' };
    function drawVolcanoes() {
      vLayer.clearLayers(); const V = (window.CraftMapData || {}).volcanoes; if (!V) return; const live = (hazards && hazards.volcanoes) || {};
      const z = map.getZoom(), vz = map.getBounds().pad(0.1);
      V.us.forEach(([nm, lat, lon, th, obs, page, vnum]) => { const a = live[vnum], raised = a && a.color !== 'green'; if (z < 5 && th < 4 && !raised) return; if (!vz.contains([lat, lon])) return;
        const col = a ? ACOL[a.color] || '#9aa0b0' : '#9aa0b0', sz = (z < 5 ? 5 : 8) + th * (z < 5 ? 1.6 : 2.2);
        L.marker([lat, lon], { pane: 'shields', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-60%);width:0;height:0;border-left:${sz / 2}px solid transparent;border-right:${sz / 2}px solid transparent;border-bottom:${sz}px solid ${col};filter:drop-shadow(0 0 2px #000)${a && a.color !== 'green' ? ' drop-shadow(0 0 6px ' + col + ')' : ''}"></div>` }) })
          .bindTooltip(`${esc(nm)}${a && a.color !== 'green' ? ' · ' + esc(a.level) : ''}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b>🌋 ${esc(nm)}</b><br>National threat: <b>${THREAT[th] || '?'}</b>${a ? `<br>Now: <b style="color:${col}">${esc(a.level)} / ${esc(a.color.toUpperCase())}</b> <small>(since ${esc(a.since)})</small>${a.notice ? `<br><a href="${esc(a.notice)}" target="_blank" rel="noopener">latest notice</a>` : ''}` : '<br><small>not on the monitored list</small>'}<br>Watched by ${esc(obs || 'USGS')}${page ? ` · <a href="${esc(page)}" target="_blank" rel="noopener">its page</a>` : ''}</div>`).addTo(vLayer); });
      V.world.flatMap((r) => (Math.abs(r[3]) > 100 ? [r, [r[0], r[1], r[2], r[3] + (r[3] < 0 ? 360 : -360), r[4], r[5]]] : [r])).filter(([, , lat, lon, recent]) => (recent || z >= 6) && vz.contains([lat, lon])).forEach(([nm, cc, lat, lon, recent, el]) => L.marker([lat, lon], { pane: 'shields', icon: badge('🌋', recent ? '#f97316' : '#78716c', z < 4 ? 11 : z < 6 ? 13 : recent ? 15 : 12) })
        .bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🌋 ${esc(nm)}</b><br>${esc(cc)}${el ? ' · ' + el + ' m' : ''}<br>${recent ? 'erupted since 1800' : 'no eruption since 1800 on record'}<br><small style="color:#9aa0b0">NOAA NCEI</small></div>`).addTo(vLayer));
    }
    // minor faults: the named ones of the western states are shipped (faults.js); nothing asked live any more
    const loadMinor = () => {};
    map.on('moveend', loadMinor);
    map.on('moveend', () => gV.checked && geoP && window.CraftMapData.volcanoes && drawVolcanoes());
    const showGeo = () => { const on = [[plLayer, gP], [fLayers.large, gL], [fLayers.medium, gM], [fLayers.minor, gN], [vLayer, gV], [sLayer, gS]];
      if (on.some(([, c]) => c.checked)) loadGeo(); on.forEach(([l, c]) => { if (c.checked && !map.hasLayer(l)) l.addTo(map); if (!c.checked && map.hasLayer(l)) map.removeLayer(l); }); loadMinor(); };
    [[gP, 'g-plates'], [gL, 'g-large'], [gM, 'g-medium'], [gN, 'g-minor'], [gV, 'g-volc'], [gS, 'g-super']].forEach(([c, k]) => c.addEventListener('change', () => { put(k, c.checked); showGeo(); }));
    // 🏙 Cities (GeoNames): county seats, state capitals, the biggest place in each county, every place of 25,000+; named by size as you zoom in
    let cityP = null; const cityLayer = L.layerGroup();
    const ROLE = { C: 'the national capital', S: 'state capital', c: 'county seat' };
    const loadCities = () => cityP || (cityP = load('cities-us.js').then(() => drawCities()).catch((e) => { cityP = null; api.toast(e.message); }));
    function drawCities() {
      cityLayer.clearLayers(); const C = (window.CraftMapData || {}).cities; if (!C || !cY.checked) return;
      const z = map.getZoom(), view = map.getBounds().pad(0.05), min = z < 4 ? 1e6 : z < 5 ? 250000 : z < 6 ? 60000 : z < 7 ? 15000 : 0, onlyMain = z < 8;
      const cn = {}; if (counties) Object.values(countyLayers).forEach((l) => l.eachLayer((x) => { cn[x.feature.id] = x.feature.properties.name; }));
      let n = 0;
      for (const c of C) { if (n > 260) break; const [nm, st, fips, lat, lon, pop, el, role, big] = c;
        if (pop < min && !(z >= 7 && (role || big))) continue; if (onlyMain && z >= 7 && !(role || big || pop >= 15000)) continue; if (!view.contains([lat, lon])) continue; n++;
        L.marker([lat, lon], { pane: 'shields', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-4px,-50%);display:flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer">${role === 'S' || role === 'C' ? '<span style="color:#fbbf24;font-size:13px;text-shadow:0 0 2px #000,0 0 2px #000">★</span>' : '<span style="width:6px;height:6px;background:#f1f5f9;border:1.5px solid #111;border-radius:50%"></span>'}<span style="font:${pop >= 250000 ? 700 : 600} ${pop >= 1e6 ? 13 : pop >= 100000 ? 12 : 11}px Segoe UI,sans-serif;color:#f8fafc;text-shadow:0 0 3px #000,0 0 3px #000,0 0 2px #000">${esc(nm)}</span></div>` }) })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b>🏙 ${esc(nm)}</b>, ${esc(st)}${cn[fips] ? `<br>${esc(cn[fips])} County` : ''}${role ? `<br><b>${ROLE[role]}</b>` : ''}${big && role !== 'S' ? `<br>${role ? 'and the' : 'The'} biggest place in its county` : ''}<br>${pop ? pop.toLocaleString() + ' people' : 'population not given'}${el ? ` · ${el.toLocaleString()} m (${Math.round(el * 3.281).toLocaleString()} ft) up` : ''}<br><small>${lat.toFixed(4)}, ${lon.toFixed(4)} · GeoNames</small></div>`).addTo(cityLayer); }
    }
    map.on('moveend', () => cY.checked && cityP && drawCities());
    // ⚡ Power grid (HIFLD): transmission lines of 220 kV and up by voltage, the named substations at their ends (zoomed in)
    let pwP = null; const pwBig = L.layerGroup(), pw230 = L.layerGroup(), pwSubs = L.layerGroup();
    const KV = (kv) => (kv >= 700 ? ['#a855f7', 3.2] : kv >= 450 ? ['#ef4444', 2.4] : kv >= 300 ? ['#f97316', 1.7] : ['#eab308', 1]);
    const loadPower = () => pwP || (pwP = load('power-us.js').then(() => {
      const PW = window.CraftMapData.power;
      PW.lines.forEach(([kv, owner, s1, s2, paths]) => { const [col, w] = KV(kv);
        L.polyline(paths.map((ln) => ln.map(([x, y]) => [y, x])), { color: col, weight: w, opacity: 0.8, pane: 'overlayPane' }).bindTooltip(`${kv} kV`, { sticky: true, className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b style="color:${col}">⚡ ${kv} kV line</b>${owner && !/NOT AVAILABLE/i.test(owner) ? '<br>' + esc(owner) : ''}${s1 || s2 ? `<br><small>${esc(s1 || '?')} ⇄ ${esc(s2 || '?')}</small>` : ''}<br><small style="color:#9aa0b0">HIFLD</small></div>`).addTo(kv >= 300 ? pwBig : pw230); });
      showPower();
    }).catch((e) => { pwP = null; api.toast(e.message); }));
    function drawSubs() {
      pwSubs.clearLayers(); const PW = (window.CraftMapData || {}).power; if (!PW || !cG.checked) return; const z = map.getZoom(), view = map.getBounds().pad(0.05);
      PW.subs.filter((s) => (z >= 8 || (z >= 6 && s[3] >= 345)) && view.contains([s[2], s[1]])).slice(0, 500).forEach(([nm, lon, lat, kv, n]) => { const [col] = KV(kv);
        L.marker([lat, lon], { pane: 'shields', icon: badge('⚡', col, kv >= 450 ? 17 : 14) })
          .bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>⚡ ${esc(nm)}</b><br>substation · up to ${kv} kV · ${n} line${n === 1 ? '' : 's'}<br><small style="color:#9aa0b0">where HIFLD's lines meet (place from the line ends)</small></div>`).addTo(pwSubs); });
    }
    const showPower = () => { const z = map.getZoom(), on = cG.checked;
      [[pwBig, on], [pw230, on && z >= 6], [pwSubs, on]].forEach(([l, v]) => { if (v && !map.hasLayer(l)) l.addTo(map); if (!v && map.hasLayer(l)) map.removeLayer(l); }); if (on) { if (!pwP) loadPower(); drawSubs(); } };
    map.on('zoomend moveend', () => cG.checked && pwP && showPower());
    cG.addEventListener('change', () => { put('power', cG.checked); showPower(); });
    // 🛡 Defense & nuclear (reference only, public data): US military installations (Census) as outlines, named closer in; nuclear power plants (Wikidata)
    let dfP = null; const dfLayer = L.layerGroup(), dfLabels = L.layerGroup();
    const loadDefense = () => dfP || (dfP = load('defense.js').then(() => {
      const DF = window.CraftMapData.defense, note = '<br><small style="color:#9aa0b0">public reference data for emergency planning</small>';
      DF.mil.forEach(([nm, lat, lon, km2, rings]) => L.polygon(rings.map((r) => r.map(([x, y]) => [y, x])), { color: '#65a30d', weight: 1.2, fillColor: '#4d7c0f', fillOpacity: 0.22, pane: 'overlayPane' })
        .bindTooltip(esc(nm), { sticky: true, className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🛡 ${esc(nm)}</b><br>military installation · about ${km2.toLocaleString()} km²${note}<br><small style="color:#9aa0b0">US Census TIGER</small></div>`).addTo(dfLayer));
      DF.mil.filter((m) => m[3] >= 2).forEach(([nm, lat, lon]) => L.marker([lat, lon], { pane: 'shields', icon: badge('🛡', '#65a30d', 15) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).addTo(dfLayer));
      DF.nuclear.forEach(([nm, lat, lon, st, mw]) => L.marker([lat, lon], { pane: 'pins', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);font-size:${st === 'closed' ? 13 : 17}px;${st === 'closed' ? 'opacity:.55;filter:grayscale(1)' : 'filter:drop-shadow(0 0 3px #facc15)'}">☢️</div>` }) })
        .bindTooltip(`${esc(nm)}${st === 'closed' ? ' (closed)' : ''}`, { direction: 'top', className: 'cmap-tip' })
        .bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>☢ ${esc(nm)}</b><br>nuclear power plant · <b>${esc(st)}</b>${mw ? ' · ' + mw.toLocaleString() + ' MW' : ''}${note}<br><small style="color:#9aa0b0">Wikidata</small></div>`).addTo(dfLayer));
      showDefense();
    }).catch((e) => { dfP = null; api.toast(e.message); }));
    function showDefense() {
      const on = cD.checked; [dfLayer, dfLabels].forEach((l) => { if (on && !map.hasLayer(l)) l.addTo(map); if (!on && map.hasLayer(l)) map.removeLayer(l); });
      dfLabels.clearLayers(); const DF = (window.CraftMapData || {}).defense; if (!on) return; if (!DF) { loadDefense(); return; }
      const z = map.getZoom(), view = map.getBounds(); if (z < 7) return;
      DF.mil.filter((m) => view.contains([m[1], m[2]]) && (z >= 9 || m[3] >= 5)).slice(0, 150).forEach(([nm, lat, lon]) => L.marker([lat, lon], { pane: 'shields', interactive: false, icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);font:600 10.5px Segoe UI,sans-serif;color:#d9f99d;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000">🛡 ${esc(nm)}</div>` }) }).addTo(dfLabels));
    }
    map.on('moveend', () => cD.checked && dfP && showDefense());
    cD.addEventListener('change', () => { put('defense', cD.checked); showDefense(); });
    // 🏭 Power plants (Global Power Plant Database): sized by capacity, coloured by fuel; the big ones zoomed out, all of them closer in
    let plP = null; const plantLayer = L.layerGroup();
    const FUEL = { coal: ['#44403c', 'coal'], gas: ['#f97316', 'gas'], oil: ['#78350f', 'oil'], nuclear: ['#facc15', 'nuclear'], hydro: ['#3b82f6', 'hydro'], wind: ['#22d3ee', 'wind'], solar: ['#fde047', 'solar'],
      biomass: ['#65a30d', 'biomass'], waste: ['#a8a29e', 'waste'], geothermal: ['#dc2626', 'geothermal'], storage: ['#a855f7', 'battery storage'], tidal: ['#0ea5e9', 'tidal'], other: ['#9ca3af', 'other'] };
    const FUEL_ICON = { coal: '🏭', gas: '🔥', oil: '🛢', nuclear: '☢️', hydro: '💧', wind: '💨', solar: '☀️', biomass: '🌿', waste: '♻️', geothermal: '♨️', storage: '🔋', tidal: '🌊', other: '⚡' };
    const loadPlants = () => plP || (plP = load('plants.js').then(() => drawPlants()).catch((e) => { plP = null; api.toast(e.message); }));
    function drawPlants() {
      plantLayer.clearLayers(); const PL = (window.CraftMapData || {}).plants; if (!PL || !cQ.checked) return;
      const z = map.getZoom(), view = map.getBounds().pad(0.05), min = z < 4 ? 2000 : z < 5 ? 1000 : z < 6 ? 400 : z < 7 ? 150 : 0; let n = 0;
      for (const [nm, cc, lat, lon, mw, fuel, yr, owner, gen] of PL) { if (mw < min) break; if (!view.contains([lat, lon])) continue; if (++n > 900) break; const [col, word] = FUEL[fuel] || FUEL.other;
        L.marker([lat, lon], { pane: 'shields', icon: L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);font-size:${Math.round(10 + Math.min(12, Math.sqrt(mw) / 6))}px;line-height:1;filter:drop-shadow(0 0 2px ${col}) drop-shadow(0 0 1px #000)">${FUEL_ICON[fuel] || '⚡'}</div>` }) })
          .bindTooltip(`${esc(nm)} · ${mw.toLocaleString()} MW ${word}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b>🏭 ${esc(nm)}</b><br>${FUEL_ICON[fuel] || '⚡'} ${word} · <b>${mw.toLocaleString()} MW</b>${yr ? ' · built ' + yr : ''}${owner ? '<br>' + esc(owner) : ''}${gen ? `<br>${gen.toLocaleString()} GWh a year` : ''}<br><small style="color:#9aa0b0">Global Power Plant Database (WRI)</small></div>`).addTo(plantLayer); }
    }
    map.on('moveend', () => cQ.checked && plP && drawPlants());
    cQ.addEventListener('change', () => { put('plants', cQ.checked); if (cQ.checked) { if (!map.hasLayer(plantLayer)) plantLayer.addTo(map); loadPlants(); drawPlants(); } else map.removeLayer(plantLayer); });
    // 🌦 Weather & sky: live overlays (NOAA nowCOAST WMS, Iowa Environmental Mesonet radar, RainViewer world radar, NOAA NDFD temperature)
    const NC = 'https://nowcoast.noaa.gov/geoserver/ows', wms = (layers, op = 0.75) => L.tileLayer.wms(NC, { layers, format: 'image/png', transparent: true, opacity: op, version: '1.3.0', attribution: 'NOAA nowCOAST', pane: 'overlayPane' });
    const ArcExport = L.TileLayer.extend({ getTileUrl(c) { const s = 256, nw = this._map.unproject([c.x * s, c.y * s], c.z), se = this._map.unproject([(c.x + 1) * s, (c.y + 1) * s], c.z), a = L.CRS.EPSG3857.project(nw), b = L.CRS.EPSG3857.project(se);
      return `${this._url}/export?bbox=${a.x},${b.y},${b.x},${a.y}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image&layers=show:${this.options.show}`; } });
    let rvLayer = null;
    const WX = [[wR, () => L.tileLayer('https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png?_=' + Math.floor(Date.now() / 300000), { opacity: 0.7, attribution: 'NEXRAD via Iowa Environmental Mesonet' })],
      [wRw, () => { const g = L.layerGroup(); fetch('https://api.rainviewer.com/public/weather-maps.json').then((r) => r.json()).then((j) => { const f = j.radar.past[j.radar.past.length - 1]; L.tileLayer(`${j.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, { opacity: 0.7, maxNativeZoom: 7, attribution: 'RainViewer' }).addTo(g); }); return g; }],
      [wSat, () => wms('satellite:global_longwave_imagery_mosaic', 0.6)], [wVis, () => wms('satellite:goes_visible_imagery', 0.7)],
      [wT, () => new ArcExport('https://mapservices.weather.noaa.gov/raster/rest/services/NDFD/NDFD_temp/MapServer', { show: 12, opacity: 0.65, attribution: 'NOAA NDFD (the next hours)' })],
      [wL, () => wms('lightning_detection:ldn_lightning_strike_density', 1)], [wW, () => wms('alerts:watches_warnings_advisories', 0.55)],
      [wC, () => L.layerGroup([wms('tropical_cyclones:tropical_cyclone_cone_of_uncertainty_forecast', 0.5), wms('tropical_cyclones:tropical_cyclone_track_forecast', 0.9), wms('tropical_cyclones:tropical_cyclone_current_wind_extent', 0.5)])],
      [wSu, () => wms('tropical_storm_surge:inundation', 0.6)], [wSst, () => wms('sea_surface_temperature:global_sea_surface_temperature', 0.55)],
      [wCo, () => L.layerGroup(['FTG', 'PUX', 'GJX', 'CYS'].map((s) => L.tileLayer(`https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/ridge::${s}-N0B-0/{z}/{x}/{y}.png?_=${Math.floor(Date.now() / 300000)}`, { opacity: 0.75, attribution: 'NWS radars K' + s + ' via Iowa Environmental Mesonet' })))],
      [wQ, () => new (L.TileLayer.extend({ getTileUrl(c) { const s = 256, nw = this._map.unproject([c.x * s, c.y * s], c.z), se = this._map.unproject([(c.x + 1) * s, (c.y + 1) * s], c.z), a = L.CRS.EPSG3857.project(nw), b = L.CRS.EPSG3857.project(se);
        return `https://mapservices.weather.noaa.gov/raster/rest/services/obs/mrms_qpe/ImageServer/exportImage?bbox=${a.x},${b.y},${b.x},${a.y}&bboxSR=3857&imageSR=3857&size=256,256&format=png&transparent=true&f=image&renderingRule=${encodeURIComponent(JSON.stringify({ rasterFunction: 'rft_' + qpeSel.value }))}`; } }))('', { opacity: 0.7, attribution: 'NOAA MRMS' })],
      [oG, () => L.tileLayer.wms('https://wms.gebco.net/mapserv', { layers: 'GEBCO_LATEST', format: 'image/png', version: '1.3.0', opacity: 0.85, attribution: 'GEBCO Compilation Group (latest grid)' })],
      [oI, () => L.tileLayer.wms('https://wms.gebco.net/mapserv', { layers: 'GEBCO_LATEST_SUB_ICE_TOPO', format: 'image/png', version: '1.3.0', opacity: 0.85, attribution: 'GEBCO Compilation Group (sub-ice topography)' })],
      [oB, () => wms('bluetopo:hillshade', 0.8)]];
    const wxMade = new Map();
    const showWeather = () => WX.forEach(([c, make]) => { if (c.checked) { if (!wxMade.has(c)) wxMade.set(c, make()); const l = wxMade.get(c); if (!map.hasLayer(l)) l.addTo(map); } else if (wxMade.has(c) && map.hasLayer(wxMade.get(c))) map.removeLayer(wxMade.get(c)); });
    WX.forEach(([c], i) => c.addEventListener('change', () => { put(['w-radar', 'w-radar-world', 'w-sat', 'w-vis', 'w-temp', 'w-lightning', 'w-warn', 'w-cyclone', 'w-surge', 'w-sst', 'w-co-radar', 'w-mrms', 'o-gebco', 'o-ice', 'o-bluetopo'][i], c.checked); showWeather(); }));
    setInterval(() => { if (!document.body.contains(box)) return; [wR, wRw, wL, wW, wCo, wQ].forEach((c) => { if (c.checked && wxMade.has(c)) { map.removeLayer(wxMade.get(c)); wxMade.delete(c); } }); showWeather(); }, 600000);   // radar and lightning fresh every 10 minutes
    // 🔑 Infrastructure health (the federal inspections): bridges rated Poor or closed (FHWA National Bridge Inventory), dams rated Poor or Unsatisfactory (USACE NID)
    const RATING = { 9: 'excellent', 8: 'very good', 7: 'good', 6: 'satisfactory', 5: 'fair', 4: 'poor', 3: 'serious', 2: 'critical', 1: 'imminent failure', 0: 'failed' };
    const STATUS = { A: 'open', B: 'open, posting recommended', D: 'open, temporary shoring or repairs', E: 'open, temporary structure', G: 'new, not yet open', K: 'CLOSED', P: 'posted for load', R: 'posted, other limits' };
    let brP = null; const brLayer = L.layerGroup(), dhLayer = L.layerGroup();
    const scourBad = (c) => /^[0-3]$/.test(c);
    function drawBridges() {
      brLayer.clearLayers(); const BR = (window.CraftMapData || {}).bridges; if (!BR || !kB.checked) return; const z = map.getZoom(), v = map.getBounds().pad(0.05); let n = 0;
      for (const b of BR) { const [no, carries, crosses, lat, lon, built, rebuilt, adt, low, rs, scour, insp, st, cond, len] = b, closed = st === 'K';
        if (!v.contains([lat, lon])) continue; if (z < 5 && !(closed && adt >= 1000) && adt < 30000) continue; if (z < 7 && !closed && adt < 3000 && !scourBad(scour)) continue; if (++n > 900) break;
        const col = closed ? '#ef4444' : scourBad(scour) ? '#f97316' : '#f59e0b';
        L.marker([lat, lon], { pane: 'shields', icon: badge('🌉', col, adt >= 20000 ? 18 : 14, closed) }).bindTooltip(`${esc(carries)} over ${esc(crosses)}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:230px"><b style="color:${col}">🌉 ${closed ? 'CLOSED bridge' : 'Bridge in poor condition'}</b><br>carries <b>${esc(carries)}</b> over ${esc(crosses)}<br>built ${built}${rebuilt ? ', rebuilt ' + rebuilt : ''}${adt ? ` · ${(+adt).toLocaleString()} vehicles a day` : ''}${len ? ` · ${Math.round(len)} m long` : ''}
            <br>Lowest rating: <b>${esc(low)} (${RATING[low] || '?'})</b><br><small>deck ${esc(rs[0] || '-')} · superstructure ${esc(rs[1] || '-')} · substructure ${esc(rs[2] || '-')}${rs[3] && rs[3] !== 'N' ? ' · culvert ' + esc(rs[3]) : ''} (0 failed … 9 excellent)</small>
            ${scourBad(scour) ? '<br><b style="color:#f97316">Scour critical: floodwater could undermine it</b>' : ''}<br>Status: ${STATUS[st] || esc(st)} · last inspected ${esc(String(insp).replace(/^(\d{2})(\d{2})$/, '$1/20$2'))}<br><small style="color:#9aa0b0">FHWA National Bridge Inventory · no. ${esc(no)}</small></div>`).addTo(brLayer); }
    }
    function drawDamHealth() {
      dhLayer.clearLayers(); const P = (window.CraftMapData || {}).places; if (!P || !kD.checked) return; const z = map.getZoom(), v = map.getBounds().pad(0.05); let n = 0;
      for (const [nm, river, lat, lon, h, st, hz, cond, yr, purpose, state] of P.dams || []) { if (!/Poor|Unsatisfactory/.test(cond) || !v.contains([lat, lon])) continue; if (z < 6 && hz !== 'H') continue; if (++n > 800) break;
        const col = hz === 'H' ? '#ef4444' : hz === 'S' ? '#f97316' : '#f59e0b';
        L.marker([lat, lon], { pane: 'shields', icon: badge('🧱', col, cond === 'Unsatisfactory' ? 18 : 15, cond === 'Unsatisfactory') }).bindTooltip(`${esc(nm)} · ${esc(cond)}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:220px"><b style="color:${col}">🧱 ${esc(nm)}</b><br>Condition: <b>${esc(cond)}</b>${cond === 'Unsatisfactory' ? ' (a deficiency needing immediate action)' : ''}<br>Hazard if it failed: <b>${{ H: 'HIGH (lives likely lost)', S: 'significant', L: 'low', U: 'not rated' }[hz] || '?'}</b>${river ? '<br>on ' + esc(river) : ''}${state ? ', ' + esc(state) : ''}<br>${h ? h + ' ft high' : ''}${st ? ` · ${st.toLocaleString()} acre-ft` : ''}${yr ? ' · built ' + esc(yr) : ''}<br><small style="color:#9aa0b0">USACE National Inventory of Dams</small></div>`).addTo(dhLayer); }
    }
    const showKey = () => { [[kB, brLayer], [kD, dhLayer]].forEach(([c, g]) => { if (c.checked && !map.hasLayer(g)) g.addTo(map); if (!c.checked && map.hasLayer(g)) map.removeLayer(g); });
      if (kB.checked) (brP || (brP = load('bridges.js'))).then(drawBridges); if (kD.checked) loadPlaces().then(drawDamHealth); };
    [[kB, 'k-bridges'], [kD, 'k-dams']].forEach(([c, k]) => c.addEventListener('change', () => { put(k, c.checked); showKey(); }));
    map.on('moveend', () => { if (kB.checked && brP) drawBridges(); if (kD.checked) drawDamHealth(); });
    // 🏢 Data centers (ATLAS, Ringmast4r's Global-Data-Center-Map, with its credit): the big clouds in their colours; hyperscalers zoomed out, all of them closer in
    let atP = null; const atLayer = L.layerGroup(), ATCRED = 'Data centers © Ringmast4r – <a href="https://github.com/Ringmast4r/Global-Data-Center-Map" target="_blank" rel="noopener">Global-Data-Center-Map</a>';
    const OPS = [[/amazon|aws/i, '#ff9900', 'Amazon'], [/google/i, '#4285f4', 'Google'], [/microsoft|azure/i, '#00a4ef', 'Microsoft'], [/meta|facebook/i, '#0866ff', 'Meta'], [/oracle/i, '#c74634', 'Oracle'], [/apple/i, '#a3a3a3', 'Apple'],
      [/equinix/i, '#ed1c24', 'Equinix'], [/digital realty/i, '#7c3aed', 'Digital Realty']];
    function drawAtlas() {
      atLayer.clearLayers(); const A = (window.CraftMapData || {}).atlas; if (!A || !cAt.checked) return; const z = map.getZoom(), v = map.getBounds().pad(0.05); let n = 0;
      for (const [nm, co, city, st, cc, lat, lon] of A) { if (!v.contains([lat, lon])) continue; const op = OPS.find(([re]) => re.test(co)), hyper = op && OPS.indexOf(op) < 6;
        if (z < 4 && !hyper) continue; if (z < 6 && !op) continue; if (++n > 900) break;
        L.marker([lat, lon], { pane: 'shields', icon: badge('🏢', op ? op[1] : '#94a3b8', hyper ? 17 : 14, hyper) }).bindTooltip(`${esc(co)} · ${esc(nm)}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b>🏢 ${esc(nm)}</b><br><b style="color:${op ? op[1] : 'inherit'}">${esc(co)}</b><br>${esc([city, st, cc].filter(Boolean).join(', '))}<br><small style="color:#9aa0b0">${ATCRED} · locations vary from building to city level</small></div>`).addTo(atLayer); }
    }
    const showAtlas = () => { if (cAt.checked) { if (!map.hasLayer(atLayer)) { atLayer.addTo(map); map.attributionControl.addAttribution(ATCRED); } (atP || (atP = load('datacenters.js'))).then(drawAtlas); } else if (map.hasLayer(atLayer)) { map.removeLayer(atLayer); map.attributionControl.removeAttribution(ATCRED); } };
    cAt.addEventListener('change', () => { put('atlas', cAt.checked); showAtlas(); });
    map.on('moveend', () => cAt.checked && atP && drawAtlas());
    // 📜 Historic earthquakes since 1900 (USGS): coloured by depth (shallow red → deep blue: the subducting slabs show as bands), sized by magnitude;
    // nuclear tests and other explosions as ☢ / ✸; the big ones zoomed out, all of them closer in
    let hqP = null; const hqLayer = L.layerGroup();
    const DEPTH = (km) => (km < 35 ? '#ef4444' : km < 70 ? '#f97316' : km < 150 ? '#eab308' : km < 300 ? '#22c55e' : km < 500 ? '#3b82f6' : '#6366f1');
    function drawHistQuakes() {
      hqLayer.clearLayers(); const Q = (window.CraftMapData || {}).quakesHist; if (!Q || !hQ.checked) return;
      const z = map.getZoom(), v = map.getBounds().pad(0.1), min = z < 3 ? 7 : z < 4 ? 6.5 : z < 5 ? 6 : z < 6 ? 5 : 0; let n = 0;
      for (const [date, lat, lon, mag, dep, place, id, type] of Q) { if (mag < min) break; if (!v.contains([lat, lon])) continue; if (++n > 2500) break;
        const pop = `<div style="font:13px Segoe UI,sans-serif;min-width:200px"><b>${type === 'N' ? '☢ Nuclear test' : type ? '✸ ' + ({ X: 'explosion', Q: 'quarry blast', R: 'rock burst' }[type] || esc(type)) : '📜 Earthquake'} M${mag}</b><br>${esc(place)}<br>${esc(date)} · ${dep} km deep<br><a href="https://earthquake.usgs.gov/earthquakes/eventpage/${esc(id)}" target="_blank" rel="noopener">USGS event page</a></div>`;
        if (type) L.marker([lat, lon], { pane: 'shields', icon: badge(type === 'N' ? '☢️' : '✸', '#a855f7', 12 + Math.round((mag - 4) * 2)) }).bindPopup(pop).addTo(hqLayer);
        else L.circleMarker([lat, lon], { radius: Math.max(2, (mag - 3.5) * 2.4), color: '#111', weight: 0.5, fillColor: DEPTH(dep), fillOpacity: 0.75, pane: 'shields' }).bindTooltip(`M${mag} · ${esc(date.slice(0, 4))}`, { direction: 'top', className: 'cmap-tip' }).bindPopup(pop).addTo(hqLayer); }
    }
    const showHistQuakes = () => { if (hQ.checked) { if (!map.hasLayer(hqLayer)) hqLayer.addTo(map); (hqP || (hqP = load('quakes-hist.js'))).then(drawHistQuakes); } else if (map.hasLayer(hqLayer)) map.removeLayer(hqLayer); };
    hQ.addEventListener('change', () => { put('g-quakes', hQ.checked); showHistQuakes(); });
    map.on('moveend', () => hQ.checked && hqP && drawHistQuakes());
    // 🛟 Buoys (NOAA NDBC, from the hazards feed): wind, gusts, waves, pressure, air and water temperature; 🌊 DART tsunami buoys
    const buoyLayer = L.layerGroup(), dartLayer = L.layerGroup(), C2F = (c) => Math.round(c * 9 / 5 + 32), MS2MPH = (v) => Math.round(v * 2.237);
    function drawBuoys() {
      buoyLayer.clearLayers(); dartLayer.clearLayers(); const B = (hazards && hazards.buoys) || [];
      B.forEach((b) => { if (b.t === 'dart') { if (!wDa.checked) return;
          L.marker([b.lat, b.lon], { pane: 'shields', icon: badge('🌊', '#0ea5e9', 15) }).bindTooltip(`DART ${esc(b.id)}`, { direction: 'top', className: 'cmap-tip' })
            .bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🌊 DART tsunami buoy ${esc(b.id)}</b><br>${esc(b.n)}<br>A deep-ocean pressure sensor that confirms tsunamis<br><a href="https://www.ndbc.noaa.gov/station_page.php?station=${esc(b.id)}" target="_blank" rel="noopener">its live readings</a></div>`).addTo(dartLayer); return; }
        if (!wBu.checked) return; const w = b.wvht, big = w != null && w >= 6 ? '#ef4444' : w != null && w >= 3.5 ? '#f97316' : '#38bdf8';
        L.marker([b.lat, b.lon], { pane: 'shields', icon: badge('🛟', big, w != null && w >= 3.5 ? 17 : 13, w != null && w >= 3.5) }).bindTooltip(`${esc(b.id)}${w != null ? ' · waves ' + (w * 3.281).toFixed(1) + ' ft' : ''}`, { direction: 'top', className: 'cmap-tip' })
          .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:210px"><b>🛟 Buoy ${esc(b.id)}</b>${b.n ? '<br>' + esc(b.n) : ''}${w != null ? `<br>Waves <b>${(w * 3.281).toFixed(1)} ft</b> (${w} m)${b.dpd ? `, every ${b.dpd} s` : ''}` : ''}${b.wspd != null ? `<br>Wind ${MS2MPH(b.wspd)} mph${b.wdir != null ? ' from ' + b.wdir + '°' : ''}${b.gst != null ? `, gusts ${MS2MPH(b.gst)}` : ''}` : ''}${b.pres != null ? `<br>Pressure ${b.pres} hPa${b.ptdy != null ? ` (${b.ptdy > 0 ? '+' : ''}${b.ptdy} in 3 h)` : ''}` : ''}${b.atmp != null ? `<br>Air ${C2F(b.atmp)}°F` : ''}${b.wtmp != null ? ` · water ${C2F(b.wtmp)}°F` : ''}${b.at ? `<br><small style="color:#9aa0b0">${ago(b.at)} · NOAA NDBC</small>` : ''}<br><a href="https://www.ndbc.noaa.gov/station_page.php?station=${esc(b.id)}" target="_blank" rel="noopener">its page</a></div>`).addTo(buoyLayer); });
    }
    const showBuoys = () => { [[wBu, buoyLayer], [wDa, dartLayer]].forEach(([c, g]) => { if (c.checked && !map.hasLayer(g)) g.addTo(map); if (!c.checked && map.hasLayer(g)) map.removeLayer(g); });
      if (wBu.checked || wDa.checked) { if (!hazards) loadHazards(); else drawBuoys(); } };
    [[wBu, 'w-buoys'], [wDa, 'w-dart']].forEach(([c, k]) => c.addEventListener('change', () => { put(k, c.checked); showBuoys(); }));
    // 🏛 Heritage, parks, craters, fireballs, water, airports (places.js; fireballs live from NASA/JPL)
    let plcP = null; const PL = { unesco: L.layerGroup(), nps: L.layerGroup(), state: L.layerGroup(), craters: L.layerGroup(), fireballs: L.layerGroup(), water: L.layerGroup(), airports: L.layerGroup() };
    const loadPlaces = () => plcP || (plcP = load('places.js').then(() => drawPlaces()).catch(() => { plcP = null; }));   // (also used by the dam-health layer)
    function drawPlaces() {
      const P = (window.CraftMapData || {}).places; if (!P) return; const z = map.getZoom(), v = map.getBounds().pad(0.1);
      const put2 = (g, list, mk) => { g.clearLayers(); let n = 0; for (const r of list) { if (n > 700) break; const m = mk(r); if (m) { m.addTo(g); n++; } } };
      if (pU.checked) put2(PL.unesco, P.unesco || [], ([nm, cc, lat, lon, , , danger, url]) => v.contains([lat, lon]) ? L.marker([lat, lon], { pane: 'shields', icon: badge('🏛', danger ? '#ef4444' : '#eab308', 16) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🏛 ${esc(nm)}</b><br>${esc(cc)}<br>UNESCO World Heritage site${danger ? ' · <b style="color:#ef4444">in danger</b>' : ''}${url ? `<br><a href="${esc(url)}" target="_blank" rel="noopener">its page</a>` : ''}</div>`) : null);
      if (pN.checked) put2(PL.nps, P.nps || [], ([nm, kind, lat, lon]) => v.contains([lat, lon]) ? L.marker([lat, lon], { pane: 'shields', icon: badge(/park/i.test(kind) && !/historical|memorial/i.test(kind) ? '🏞' : '🗽', '#16a34a', 16) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🏞 ${esc(nm)}</b><br>${esc(kind)}<br><small style="color:#9aa0b0">Wikidata</small></div>`) : null);
      if (pS.checked) put2(PL.state, z >= 6 ? P.stateparks || [] : [], ([nm, lat, lon]) => v.contains([lat, lon]) ? L.marker([lat, lon], { pane: 'shields', icon: badge('🌲', '#22c55e', 14) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }) : null);
      if (pC.checked) put2(PL.craters, P.craters || [], ([nm, cc, lat, lon, d]) => v.contains([lat, lon]) ? L.marker([lat, lon], { pane: 'shields', icon: badge('☄', '#a8a29e', 13 + Math.min(10, Math.round(Math.sqrt(d || 1) * 1.5))) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>☄ ${esc(nm)}</b><br>impact crater${cc ? ' · ' + esc(cc) : ''}${d ? `<br>about ${d} km across` : ''}<br><small style="color:#9aa0b0">Wikidata</small></div>`) : null);
      if (pW.checked) put2(PL.water, P.dams || [], ([nm, river, lat, lon, h, st, hz, cond, yr, purpose, state]) => v.contains([lat, lon]) && (z >= 7 || (st || 0) >= 50000 || (z >= 5 && hz === 'H')) ? L.marker([lat, lon], { pane: 'shields', icon: badge('🧱', hz === 'H' ? '#ef4444' : hz === 'S' ? '#f59e0b' : '#3b82f6', (st || 0) >= 1e6 ? 19 : (st || 0) >= 50000 ? 16 : 13) }).bindTooltip(esc(nm), { direction: 'top', className: 'cmap-tip' })
        .bindPopup(`<div style="font:13px Segoe UI,sans-serif;min-width:210px"><b>🧱 ${esc(nm)}</b>${river ? '<br>on ' + esc(river) : ''}${state ? ', ' + esc(state) : ''}<br>${h ? h.toLocaleString() + ' ft high' : ''}${st ? ` · holds ${st.toLocaleString()} acre-ft` : ''}${yr ? ' · built ' + esc(yr) : ''}${purpose ? '<br>' + esc(purpose) : ''}<br>Hazard if it failed: <b style="color:${hz === 'H' ? '#ef4444' : hz === 'S' ? '#f59e0b' : '#9aa0b0'}">${{ H: 'HIGH (lives likely lost)', S: 'significant', L: 'low', U: 'not rated' }[hz] || '?'}</b>${cond ? '<br>Condition: ' + esc(cond) : ''}<br><small style="color:#9aa0b0">US Army Corps of Engineers, National Inventory of Dams</small></div>`) : null);
      if (pA.checked) put2(PL.airports, P.airports || [], ([nm, ty, code, town, cc, lat, lon, el]) => v.contains([lat, lon]) && (ty === 'l' || (ty === 'm' && z >= 5) || z >= 8) ? L.marker([lat, lon], { pane: 'shields', icon: badge('✈', ty === 'l' ? '#38bdf8' : '#94a3b8', ty === 'l' ? 18 : ty === 'm' ? 15 : 12) }).bindTooltip(`${esc(code)} · ${esc(nm)}`, { direction: 'top', className: 'cmap-tip' }).bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>✈ ${esc(nm)}</b> (${esc(code)})<br>${esc(town)}, ${esc(cc)} · ${{ l: 'large', m: 'medium', s: 'small' }[ty]} airport${el ? ` · ${el.toLocaleString()} ft` : ''}<br><small style="color:#9aa0b0">OurAirports</small></div>`) : null);
    }
    let fbDone = false;
    const loadFireballs = () => { if (fbDone) return; fbDone = true; fetch('https://ssd-api.jpl.nasa.gov/fireball.api?req-loc=true').then((r) => r.json()).then((j) => { const F = j.fields; (j.data || []).forEach((r) => { const o = Object.fromEntries(F.map((f, i) => [f, r[i]])); if (!o.lat) return;
      const lat = +o.lat * (o['lat-dir'] === 'S' ? -1 : 1), lon = +o.lon * (o['lon-dir'] === 'W' ? -1 : 1), kt = +o['impact-e'];
      L.marker([lat, lon], { pane: 'shields', icon: badge('🌠', kt >= 1 ? '#f97316' : '#fde68a', 12 + Math.min(12, Math.round(Math.sqrt(kt) * 6))) }).bindTooltip(`fireball ${o.date.slice(0, 10)}`, { direction: 'top', className: 'cmap-tip' })
        .bindPopup(`<div style="font:13px Segoe UI,sans-serif"><b>🌠 Fireball</b> ${esc(o.date)} UTC<br>about ${kt} kilotons of TNT${o.alt ? ` · burst ${o.alt} km up` : ''}${o.vel ? ` · ${o.vel} km/s` : ''}<br><small style="color:#9aa0b0">NASA/JPL CNEOS: a meteor that exploded in the air</small></div>`).addTo(PL.fireballs); }); }).catch(() => { fbDone = false; }); };
    const showPlaces = () => { const pairs = [[pU, PL.unesco], [pN, PL.nps], [pS, PL.state], [pC, PL.craters], [pF, PL.fireballs], [pW, PL.water], [pA, PL.airports]];
      pairs.forEach(([c, g]) => { if (c.checked && !map.hasLayer(g)) g.addTo(map); if (!c.checked && map.hasLayer(g)) map.removeLayer(g); });
      if (pF.checked) loadFireballs(); if (pairs.some(([c], i) => c.checked && i !== 4)) { loadPlaces(); drawPlaces(); } };
    [[pU, 'p-unesco'], [pN, 'p-nps'], [pS, 'p-state'], [pC, 'p-craters'], [pF, 'p-fireballs'], [pW, 'p-water'], [pA, 'p-airports']].forEach(([c, k]) => c.addEventListener('change', () => { put(k, c.checked); showPlaces(); }));
    map.on('moveend', () => plcP && drawPlaces());
    // which borders show at this zoom (and as ticked)
    const show = () => {
      const z = map.getZoom();
      const want = [[countries, cC.checked], [states, cS.checked && z >= 3], [counties, cK.checked && z >= 6]];
      if (counties) { const view = map.getBounds(), on = cK.checked && z >= 6 ? new Set(states.getLayers().filter((l) => view.intersects(l.getBounds())).map((l) => l.feature.id)) : new Set();
        Object.keys(countyFeats).forEach((fips) => { const has = countyLayers[fips] && counties.hasLayer(countyLayers[fips]); if (on.has(fips) && !has) counties.addLayer(countyLayer(fips)); if (!on.has(fips) && has) counties.removeLayer(countyLayers[fips]); }); }
      want.forEach(([l, on]) => { if (!l) return; if (on && !map.hasLayer(l)) l.addTo(map); if (!on && map.hasLayer(l)) map.removeLayer(l); });
      const c2 = !!(counties && map.hasLayer(counties)), s2 = !!(states && map.hasLayer(states)); if (c2 !== countiesOn || s2 !== statesOn) { countiesOn = c2; statesOn = s2; restyle(); }
      if (counties && map.hasLayer(counties)) counties.bringToFront(); if (states && map.hasLayer(states)) states.bringToFront();
      if ((cS.checked || cK.checked) && z >= 3 && !states) loadUS().catch((e) => api.toast(e.message));
      showRoads(z);
      if (cP.checked && !map.hasLayer(pinLayer)) pinLayer.addTo(map); if (!cP.checked && map.hasLayer(pinLayer)) map.removeLayer(pinLayer);
      if (cT.checked && !map.hasLayer(routeLayer)) { routeLayer.addTo(map); drawRoutes(); } if (!cT.checked && map.hasLayer(routeLayer)) map.removeLayer(routeLayer);
      showGeo(); showPower(); if (cD.checked) showDefense(); showWeather(); showPlaces(); showBuoys(); showHistQuakes(); showKey(); showAtlas();
      if (cQ.checked) { if (!map.hasLayer(plantLayer)) plantLayer.addTo(map); loadPlants(); }
      if (cY.checked) { if (!map.hasLayer(cityLayer)) cityLayer.addTo(map); loadCities(); } else if (map.hasLayer(cityLayer)) map.removeLayer(cityLayer);
      if (cH.checked) { if (!map.hasLayer(hzLayer)) hzLayer.addTo(map); if (!hazards) loadHazards(); } else if (map.hasLayer(hzLayer)) map.removeLayer(hzLayer);
      if (cW.checked) { if (!map.hasLayer(cbLayer)) cbLayer.addTo(map); loadCables(); } else if (map.hasLayer(cbLayer)) map.removeLayer(cbLayer);
      if (cO.checked) { if (!map.hasLayer(outLayer)) outLayer.addTo(map); if (!outages) loadOutages(); } else if (map.hasLayer(outLayer)) map.removeLayer(outLayer);
      if (cA.checked) { if (!map.hasLayer(anLayer)) anLayer.addTo(map); loadAnchors(); } else if (map.hasLayer(anLayer)) map.removeLayer(anLayer);
      if (cNw.checked) { if (!map.hasLayer(netLayer)) netLayer.addTo(map); if (netPicked.length) loadNets(); } else if (map.hasLayer(netLayer)) map.removeLayer(netLayer);
      if (cB.checked) { [bbLayer, bbLabels].forEach((l) => !map.hasLayer(l) && l.addTo(map)); loadBb(); } else [bbLayer, bbLabels].forEach((l) => map.hasLayer(l) && map.removeLayer(l));
      if (cE.checked) { if (!map.hasLayer(exLayer)) exLayer.addTo(map); loadEx(); } else if (map.hasLayer(exLayer)) map.removeLayer(exLayer);
      if (cX.checked) { loadProvider(); if (!map.hasLayer(provLayer)) provLayer.addTo(map); } else if (map.hasLayer(provLayer)) map.removeLayer(provLayer);
      if (cU.checked && !map.hasLayer(pubLayer)) pubLayer.addTo(map); if (!cU.checked && map.hasLayer(pubLayer)) map.removeLayer(pubLayer);
    };
    const restyle = () => { [[countries, 'countries'], [states, 'states']].forEach(([l, k]) => l && l.setStyle(style(k))); Object.values(countyLayers).forEach((l) => l.setStyle(style('counties'))); if (picked) picked.l.setStyle({ fillOpacity: 0.14 }); };
    cI.addEventListener('change', () => { put('interstates', cI.checked); show(); });
    cNw.addEventListener('change', () => { put('networks-on', cNw.checked); show(); });
    cZ.addEventListener('change', () => { put('secondary', cZ.checked); show(); showStateRoads(); placeShields(); });
    cY.addEventListener('change', () => { put('cities', cY.checked); show(); drawCities(); });
    [cC, cS, cK, cR, cP, cU, cT, cX, cE, cB, cA, cO, cW, cH].forEach((c, i) => c.addEventListener('change', () => { put(['countries', 'states', 'counties', 'roads', 'pins', 'status', 'routes', 'provider', 'exchanges', 'backbone', 'probes', 'outages', 'cables', 'hazards'][i], c.checked); if (i === 13) drawHazards(); show(); if (i === 8) drawEx(); if (i === 9) drawBbLabels(); if (i === 10) drawProbes(); if (i === 11) drawOutages(); }));
    baseSel.addEventListener('change', setBase);

    // where the mouse is, and a kept point (click) that the coordinates box copies
    let kept = null, mark = null;
    const fmt = (ll) => `${ll.lat.toFixed(5)}, ${L.Util.wrapNum(ll.lng, [-180, 180], true).toFixed(5)}`;
    const keep = (ll) => { kept = ll; if (mark) mark.setLatLng(ll); else mark = L.circleMarker(ll, { radius: 5, color: '#fbbf24', weight: 2, fillOpacity: 0.6, interactive: false }).addTo(map); coords.textContent = '📍 ' + fmt(ll) + ` · zoom ${map.getZoom()}`; };
    map.on('mousemove', (e) => { if (!kept) coords.textContent = fmt(e.latlng) + ` · zoom ${map.getZoom()}`; });
    map.on('click', (e) => keep(e.latlng));
    coords.addEventListener('click', () => { const t = kept ? fmt(kept) : coords.textContent.split(' · ')[0]; api.copy(t).then((x) => api.toast(x ? 'Copied ' + t : 'Could not copy')); });
    map.on('moveend', () => { if (counties) show(); });
    map.on('zoomend', () => { show(); if (kept) coords.textContent = '📍 ' + fmt(kept) + ` · zoom ${map.getZoom()}`; });
    map.on('moveend', () => { const c = map.getCenter(); put('view', [c.lat, c.lng, map.getZoom()]); });

    // 🌐 Main sites: a button on the left that opens a dialog: the problem ones first, the stable ones folded by group; each site's servers as numbers (green up, red down)
    let sites = null, sitesBox = null;
    const loadSites = async () => { try { sites = await (await fetch(api.base + 'server/sites.php', { cache: 'no-store' })).json(); drawSites(); } catch (e) { /* none yet */ } };
    const SitesCtl = L.Control.extend({ options: { position: 'topright' }, onAdd() { const d = L.DomUtil.create('div'); d.style.marginTop = '6px'; L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); sitesBox = d; drawSites(); return d; } });
    function drawSites() {
      if (!sitesBox) return; sitesBox.replaceChildren(); const dk = dark(), open = get('sitesOpen', false);
      const card = { background: dk ? 'rgba(24,26,33,.96)' : 'rgba(255,255,255,.98)', color: dk ? '#e8e9ee' : '#111', border: '1px solid ' + (dk ? '#3a3e4c' : '#ccc'), borderRadius: '8px', boxShadow: '0 2px 12px rgba(0,0,0,.4)', font: '12px Segoe UI, Arial, sans-serif' };
      const S = sites ? Object.entries(sites.sites) : [], bad = S.filter(([, s]) => s.state !== 'up' || (s.each || []).some((m) => m < 0)), up = S.filter(([, s]) => s.state === 'up').length;
      sitesBox.append(E('button', { style: { ...card, cursor: 'pointer', padding: '4px 10px', fontWeight: 700, display: 'flex', gap: '6px', alignItems: 'center', marginLeft: 'auto' }, title: 'The main sites everyone uses, checked from home every 5 minutes', onclick: () => { put('sitesOpen', !open); drawSites(); if (!sites) loadSites(); } },
        E('span', { style: { color: !sites ? '#888' : bad.some(([, s]) => s.state !== 'up') ? '#ef4444' : bad.length ? '#f59e0b' : '#22c55e' } }, '●'), sites ? `🌐 Sites ${up}/${S.length}` : '🌐 Sites'));
      if (!open) return; if (!sites) { loadSites(); return; }
      const nums = (s) => E('span', { style: { display: 'inline-flex', gap: '2px' } }, ...(s.each || []).map((m, i) => E('span', { title: `server ${i + 1}${s.servers && s.servers.ips ? ' (' + s.servers.ips[i] + ')' : ''}: ${m < 0 ? 'not answering' : m + ' ms to connect'}`, style: { width: '14px', height: '14px', borderRadius: '3px', fontSize: '9.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fff', background: m < 0 ? '#ef4444' : '#16a34a' } }, String(i + 1))));
      const row = ([n, s]) => { const col = s.state === 'up' ? ((s.each || []).some((m) => m < 0) ? '#f59e0b' : '#22c55e') : '#ef4444', slow = s.normal && s.state === 'up' && s.ms > s.normal * 2 + 300;
        return E('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', padding: '2px 0', borderBottom: '1px solid rgba(127,127,127,.12)' }, title: `${s.u}\n${s.state === 'up' ? 'answered ' + s.code : s.state === 'trouble' ? 'server error ' + s.code : 'no answer'} · ${s.ms} ms (normal ${s.normal ?? '?'} ms) · up ${s.up24 ?? '?'}% of the last day${s.servers ? `\n${s.servers.v4} IPv4 and ${s.servers.v6} IPv6 addresses` : ''}${s.host ? '\nhosted by ' + s.host.as + ' (AS' + s.host.asn + ')' : ''}` },
          E('span', { style: { color: col } }, '●'), E('a', { href: s.u, target: '_blank', rel: 'noopener', style: { color: 'inherit', textDecoration: 'none', flex: '1 1 auto', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, n),
          E('span', { style: { color: slow ? '#f59e0b' : '#888', fontSize: '11px', width: '52px', textAlign: 'right' } }, s.state === 'up' ? s.ms + ' ms' : s.state === 'trouble' ? 'error ' + s.code : 'down'), nums(s),
          E('span', { style: { color: '#888', fontSize: '10.5px', width: '86px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, s.host ? s.host.as.replace(/^[A-Z0-9-]+ - /, '') : '')); };
      const groups = {}; S.forEach((e) => (groups[e[1].g] = groups[e[1].g] || []).push(e));
      sitesBox.append(E('div', { style: { ...card, marginTop: '4px', padding: '7px 9px', width: 'min(430px, 78vw)', maxHeight: Math.round(box.clientHeight * 0.72) + 'px', overflow: 'auto' } },
        E('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' } }, E('b', { style: { flex: 1 } }, `🌐 Main sites: ${up} of ${S.length} up`), E('small', { style: { color: '#888' } }, `checked ${ago(sites.at)} from home`), E('button', { style: { cursor: 'pointer', background: 'none', border: 0, color: 'inherit', fontSize: '14px' }, onclick: () => { put('sitesOpen', false); drawSites(); } }, '✕')),
        bad.length ? E('div', { style: { margin: '2px 0 6px' } }, E('div', { style: { fontWeight: 700, color: '#ef4444', margin: '2px 0' } }, `Needs a look (${bad.length})`), ...bad.map(row)) : E('div', { style: { color: '#22c55e', margin: '2px 0 6px' } }, '✓ Everything answering'),
        ...Object.entries(groups).map(([g, list]) => { const ok = list.filter(([, s]) => s.state === 'up' && !(s.each || []).some((m) => m < 0)), k = 'sites:' + g, body = E('div', { style: { display: get(k, false) ? '' : 'none', paddingLeft: '4px' } }, ...list.map(row));
          return E('div', { style: { marginTop: '3px' } }, E('div', { style: { cursor: 'pointer', fontWeight: 600 }, onclick: () => { const o = body.style.display === 'none'; body.style.display = o ? '' : 'none'; put(k, o); } }, `${get(k, false) ? '▾' : '▸'} ${g} `, E('span', { style: { color: ok.length === list.length ? '#22c55e' : '#f59e0b', fontWeight: 400 } }, `✓ ${ok.length} of ${list.length} stable`)), body); }),
        E('div', { style: { color: '#888', fontSize: '10.5px', marginTop: '6px' } }, 'Numbers: each of a site’s servers (up to 5 of its addresses), checked on its own: green answers, red not. Hover a site for its addresses, its host and its day.')));
    }
    new KeyCtl().addTo(map); if (!FIXED) new LayersCtl().addTo(map); new SitesCtl().addTo(map); loadSites();   // Sites on the right, with outages and hazards
    setInterval(() => { if (document.body.contains(box) && get('sitesOpen', false)) loadSites(); }, 60000);
    countries.addTo(map); setBase(); loadPins(); loadPublic(); window.addEventListener('craft-account', loadPins);
    const v = get('view', null), m = String((input && input.value) || '').match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    setTimeout(() => {   // the window has its size now
      map.invalidateSize();
      if (m) { map.setView([+m[1], +m[2]], 11); keep(L.latLng(+m[1], +m[2])); } else if (input && VIEWS[input.value]) jump(input.value); else if (v) map.setView([v[0], v[1]], v[2]); else jump('world');
      show();
    }, 30);
  },
});
