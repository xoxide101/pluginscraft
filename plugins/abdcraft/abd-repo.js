/* ABDCraft – THE REPOSITORY LINK: ABDCraft ↔ ClipArtCraft, and each art's history.
   ABDCraft keeps its own copy and history (this browser); ClipArtCraft keeps the full shared repository. Every art sent
   there takes its ABDCraft record with it (the clip-art server keeps it beside the item: meta.abdcraft), so it comes
   back as a border piece: which corner it is drawn for, its repeat unit and band edges or margin box, named anchors,
   merge zones, where its lines cross each end, and the drawing before merging.
     record(def)  → { format: 'abd-art', v: 1, … }       send(def)     → the item on the server (made, or updated)
     list()       → border art on the server            bringIn(items) → into the set "From ClipArtCraft"
     note(def, why) / history(id) / restore(def, h)     open()        → the window (Your art | On ClipArtCraft | Info)
   window.ABD_repo */
'use strict';
(function () {
  const when = (iso, sec) => { const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}${sec ? ':' + p(d.getSeconds()) : ''}`; };   // your own clock
  const NS = 'http://www.w3.org/2000/svg', clone = (o) => JSON.parse(JSON.stringify(o)), r3 = (v) => Math.round(v * 1000) / 1000;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // ------------------------------------------------------------------ the record
  function anchorsOf(def) {
    const a = def.art, L = [];
    if (def.kind === 'seg' && a.u) { const [x, y, w, h] = a.u;
      L.push({ id: 'a.out', at: [x, y], n: 'start, band’s outer edge' }, { id: 'a.c', at: [x, y + h / 2], n: 'start, centre line' }, { id: 'a.in', at: [x, y + h], n: 'start, band’s inner edge' },
        { id: 'b.out', at: [x + w, y], n: 'end, band’s outer edge' }, { id: 'b.c', at: [x + w, y + h / 2], n: 'end, centre line' }, { id: 'b.in', at: [x + w, y + h], n: 'end, band’s inner edge' }); }
    else if (a.box) { const [x, y, w, h] = a.box, f = a.for || 'tl', ox = f[1] === 'l' ? x : x + w, oy = f[0] === 't' ? y : y + h;
      L.push({ id: 'outer', at: [ox, oy], n: 'outer corner (sits on the border’s corner)' }, { id: 'inner', at: [f[1] === 'l' ? x + w : x, f[0] === 't' ? y + h : y], n: 'inner corner' },
        { id: 'tl', at: [x, y], n: 'margin box top left' }, { id: 'tr', at: [x + w, y], n: 'margin box top right' }, { id: 'br', at: [x + w, y + h], n: 'margin box bottom right' }, { id: 'bl', at: [x, y + h], n: 'margin box bottom left' }); }
    return L.map((p) => ({ ...p, at: p.at.map(r3) }));
  }
  function endsOf(def) {
    const V = window.ABD_vector, a = def.art; if (!V || !V.liveEnds) return null;
    try { if (def.kind === 'seg') return V.liveEnds(def); if (a.box) { const b = a.box; return V.liveEnds(def, { a: [b[1], b[1] + b[3]], b: [b[0], b[0] + b[2]] }); } } catch (e) { /* none */ }
    return null;
  }
  function record(def) {
    const a = def.art || {}, body = a.body || '', paths = (body.match(/<(path|polygon|polyline|rect|circle|ellipse|line)\b/g) || []).length, pts = (body.match(/-?\d*\.?\d+/g) || []).length >> 1;
    const ends = endsOf(def), R = { format: 'abd-art', v: 1, kind: def.kind, name: def.name || '', vb: a.vb, anchors: anchorsOf(def), stats: { paths, numbers: pts * 2, bytes: body.length, made: new Date().toISOString(), by: 'ABDCraft' } };
    if (def.kind === 'seg') R.unit = a.u; else { R.box = a.box; R.for = a.for || 'tl'; }
    if (a.mz) R.mz = clone(a.mz); if (a.src) R.src = a.src; if (a.css) R.css = a.css;
    if (ends) R.ends = { a: (ends.a || []).map(r3), b: (ends.b || []).map(r3), across: def.kind === 'seg' ? 'the band (0 = outer edge, 1 = inner edge)' : 'the margin box' };
    return R;
  }
  const svgText = (art, w) => `<svg xmlns="${NS}" viewBox="${art.vb.join(' ')}"${w ? ` width="${art.vb[2]}" height="${art.vb[3]}"` : ''}>${art.css ? `<style>${art.css}</style>` : ''}${art.body}</svg>`;
  const dataUrl = (art) => 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(svgText(art)), (b) => String.fromCharCode(b)).join(''));
  // an SVG file back into art { vb, css, body }
  function artOfSvg(t) {
    const sv = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement; if (!sv || sv.nodeName.toLowerCase() !== 'svg') throw new Error('not an SVG');
    let vb = (sv.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); if (vb.length !== 4 || vb.some((v) => !isFinite(v))) vb = [0, 0, parseFloat(sv.getAttribute('width')) || 100, parseFloat(sv.getAttribute('height')) || 100];
    let css = ''; sv.querySelectorAll('style').forEach((s) => { css += s.textContent; s.remove(); }); return { vb, css, body: sv.innerHTML };
  }
  // a PNG made from the art (the master), for the clip-art library's picture and thumbnail
  async function pngOf(art) {
    const img = new Image(); img.src = dataUrl(art); await img.decode(); const k = Math.max(1, Math.round(2400 / Math.max(art.vb[2], art.vb[3]))), c = document.createElement('canvas');   // the SVG is the master: a whole number of pixels per unit, about 2400 px
    c.width = Math.max(1, Math.round(art.vb[2] * k)); c.height = Math.max(1, Math.round(art.vb[3] * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png').split(',')[1];
  }
  // ------------------------------------------------------------------ the clip-art server (the one ClipArtCraft is connected to)
  const tidy = (u) => String(u || '').trim().replace(/\/+$/, '');
  let cdb = null; const cRead = async (k) => { cdb = cdb || new Promise((ok, no) => { const r = indexedDB.open('craft-clipart', 1); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' }); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const d = await cdb; return new Promise((ok) => { try { const q = d.transaction('meta', 'readonly').objectStore('meta').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch (e) { ok(null); } }); };
  async function answers(u) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 3000), r = await fetch(u + '/api/info', { signal: c.signal }); clearTimeout(t); const j = await r.json(); return j && j.server ? j : null; } catch (e) { return null; } }
  let SRV = null;
  async function server() {
    if (SRV) return SRV; const tries = [], s = tidy(await cRead('server')); if (s) tries.push(s);
    if (/^https?:$/.test(location.protocol)) tries.push(tidy(new URL('../../../clipartcraft/server/clipart-server.php', location.href).href), tidy(new URL('/craft/clipartcraft/server/clipart-server.php', location.href).href));
    for (const u of tries) { const i = await answers(u); if (i) return (SRV = { url: u, info: i }); }
    throw new Error('No clip-art server answers. Open ClipArtCraft and connect it to its server, then try again.');
  }
  async function headers(u) {
    const h = {}; try { const A = window.CraftAccount, s = JSON.parse(localStorage.getItem('craft-account') || 'null'); if (A && A.user && A.user() && s && s.token && new URL(u, location.href).origin === new URL(A.server(), location.href).origin) h['x-craft-token'] = s.token; } catch (e) { /* no login */ }
    if (tidy(await cRead('server')) === tidy(u)) { const k = await cRead('serverKey'); if (k) h['x-craft-key'] = k; } return h;
  }
  const SENTK = 'abdcraft-sent', sent = () => { try { return JSON.parse(localStorage.getItem(SENTK) || '{}'); } catch (e) { return {}; } };
  const sentOf = (d) => sent()[d.id] || (d.art && d.art.cc && d.art.cc.id ? { server: d.art.cc.server, id: d.art.cc.id, name: d.name, at: d.art.cc.at || '' } : null);   // sent from here, or brought in from there
  async function send(def) {
    const { url } = await server(), H = { ...(await headers(url)), 'content-type': 'application/json' }, art = def.art, S0 = sentOf(def);
    const rec = record(def), body = { name: def.name || 'Border art', category: def.category || 'Borders', form: def.form || 'border', style: def.style || 'line art', tags: ['abdcraft', def.kind === 'seg' ? 'strip' : def.kind, def.packName || '', ...(def.tags || [])].filter(Boolean),
      description: `ABDCraft ${def.kind === 'seg' ? 'segment strip' : def.kind === 'corner' ? 'corner (drawn for the ' + (art.for || 'tl') + ')' : 'design'}${def.packName ? ' from ' + def.packName : ''}`, source: 'ABDCraft',
      svg: svgText(art, true), png: await pngOf(art), pngExt: 'png', meta: { abdcraft: rec } };
    const again = S0 && tidy(S0.server) === tidy(url);
    let r = await fetch(url + '/api/items' + (again ? '/' + encodeURIComponent(S0.id) : ''), { method: again ? 'PATCH' : 'POST', headers: H, body: JSON.stringify(body) });
    if (again && r.status === 404) r = await fetch(url + '/api/items', { method: 'POST', headers: H, body: JSON.stringify(body) });   // deleted there: sent anew
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? 'The clip-art server needs your key or login to add pictures. Open ClipArtCraft, connect it with the key (on the server’s setup page) or sign in, then send again.' : j.error || 'The server said ' + r.status);
    const m = sent(); m[def.id] = { server: url, id: j.id, name: j.name, at: new Date().toISOString() }; localStorage.setItem(SENTK, JSON.stringify(m));
    return j;
  }
  async function list() {
    const { url } = await server(), H = await headers(url), out = [];
    for (let off = 0; off < 5000; off += 500) { const r = await fetch(`${url}/api/items?meta=abdcraft&limit=500&offset=${off}`, { headers: H }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'The server said ' + r.status); out.push(...j.items.filter((it) => it.meta && it.meta.abdcraft)); if (out.length >= j.total || !j.items.length) break; }
    return out;
  }
  // into the set "From ClipArtCraft" (in this browser), records intact: they show in the art packs like any set
  async function bringIn(items) {
    const P = window.ABD_packs; if (!P) throw new Error('The packs part is missing.');
    let set = null; try { set = P.isLocal('clipartcraft') ? clone(await P.load('clipartcraft')) : null; } catch (e) { set = null; }
    const keep = set ? set.items : [], ids = new Set(keep.map((x) => x.id)); let n = 0;
    for (const it of items) { const rec = it.meta.abdcraft, svg = it.links && it.links.svg; if (!svg) continue;
      const art = artOfSvg(await (await fetch(svg)).text()), id = 'c' + String(it.id).replace(/\W/g, '');
      const item = { id, n: String(it.name || rec.name || 'Art').slice(0, 40), cat: rec.kind || 'design', vb: rec.vb || art.vb, box: rec.box || art.vb, css: art.css || rec.css || '', body: art.body, unit: rec.unit, for: rec.for, mz: rec.mz, src: rec.src, cc: { server: SRV && SRV.url, id: it.id } };
      if (item.cat === 'seg' && !item.unit) item.unit = item.vb.slice();
      if (ids.has(id)) keep.splice(keep.findIndex((x) => x.id === id), 1, item); else { keep.push(item); ids.add(id); } n++; }
    await P.saveSet({ id: 'clipartcraft', name: 'From ClipArtCraft', src: 'ClipArtCraft', made: new Date().toISOString(), items: keep });
    return n;
  }
  // ------------------------------------------------------------------ history (this browser): every change to an art, newest last
  let hdb = null; const H = () => (hdb = hdb || new Promise((ok, no) => { const r = indexedDB.open('abdcraft-history', 1); r.onupgradeneeded = () => { const s = r.result.createObjectStore('v', { keyPath: 'n', autoIncrement: true }); s.createIndex('key', 'key'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const htx = async (mode, f) => { const d = await H(); return new Promise((ok, no) => { const t = d.transaction('v', mode), q = f(t.objectStore('v')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
  const history = (id) => htx('readonly', (s) => s.index('key').getAll(id));
  async function note(def, why) { if (!def || !def.art) return; try { if (why !== 'before' || !(await history(def.id)).length) await htx('readwrite', (s) => s.add({ key: def.id, name: def.name, kind: def.kind, why, at: new Date().toISOString(), art: clone(def.art) })); } catch (e) { console.warn('history', e); } }
  function restore(def, h) {   // the border's own copy gets that version (pack art stays as it is in its pack)
    snap(); const nd = { ...clone(def), art: clone(h.art) }; S.pcd = { ...(S.pcd || {}), [def.id]: nd }; if (window.ABD_styles && ABD_styles.register) ABD_styles.register(nd);
    if (def.pack && window.ABD_packs) { const P = ABD_packs.get(def.pack), d = P && P.defs.find((x) => x.id === def.id); if (d) d.art = clone(h.art); } note(nd, 'restored ' + when(h.at)); refresh();
  }
  // ------------------------------------------------------------------ the window
  function infoHtml(def) {
    const R = record(def), f = (v) => (Array.isArray(v) ? v.map(r3).join(', ') : esc(v));
    const rows = [['Kind', R.kind === 'seg' ? 'segment strip' : R.kind], R.for ? ['Drawn for', { tl: 'top-left', tr: 'top-right', br: 'bottom-right', bl: 'bottom-left' }[R.for] + ' corner'] : null, ['View box', f(R.vb)],
      R.unit ? ['Repeat unit', `${f(R.unit)} <span class="rq">(x, y, width, height: y and y+height are the band’s outer and inner edge)</span>`] : null, R.box ? ['Margin box', f(R.box) + ' <span class="rq">(x, y, width, height)</span>'] : null,
      ['Anchors', R.anchors.map((p) => `<span title="${esc(p.n)}">${esc(p.id)} (${f(p.at)})</span>`).join(' · ') || 'none'],
      ['Merge zones', R.mz ? (R.mz.on ? `on: depth ${R.mz.s && R.mz.s.a ? R.mz.s.a.w : '?'} %, curve ${R.mz.s && R.mz.s.a ? R.mz.s.a.curve : '?'}, ${Object.entries(R.mz.fx || {}).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(', ') || 'no effects'}` : 'set, off') : 'none'],
      ['Line ends', R.ends ? `start: ${R.ends.a.length} (${R.ends.a.map((v) => v.toFixed(2)).join(' ')}) · end: ${R.ends.b.length} (${R.ends.b.map((v) => v.toFixed(2)).join(' ')}) <span class="rq">across ${esc(R.ends.across)}</span>` : 'not worked out (only lines that reach an end count)'],
      ['Drawing', `${R.stats.paths} shapes, ${(R.stats.bytes / 1024).toFixed(1)} KB${R.src ? ', with the drawing before merging' : ''}`]].filter(Boolean);
    const s = sentOf(def);
    return `<table class="rqt">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}<tr><th>ClipArtCraft</th><td>${s ? `${s.at ? 'sent ' + esc(when(s.at)) : 'brought in from there'} as “${esc(s.name)}” <span class="rq">(id ${esc(s.id)})</span>` : 'not sent yet'}</td></tr></table>
      <details><summary>The record as data (what ClipArtCraft keeps)</summary><textarea readonly class="rqj">${esc(JSON.stringify(R, null, 1))}</textarea></details>`;
  }
  function open() {
    const E = (t, a, ...c) => { const e = document.createElement(t); Object.entries(a || {}).forEach(([x, v]) => (x.startsWith('on') ? (e[x] = v) : e.setAttribute(x, v))); c.flat().forEach((y) => y != null && e.append(typeof y === 'string' ? document.createTextNode(y) : y)); return e; };
    const bg = E('div', { style: 'position:fixed;inset:0;z-index:9000;background:rgba(20,24,34,.45);display:flex;align-items:center;justify-content:center' });
    const st = E('style', {}, `.rqw{background:#fff;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.35);width:min(1180px,97vw);height:min(780px,95vh);display:flex;flex-direction:column;font:13px system-ui;color:#1d2330}
      .rqc{flex:1;display:grid;grid-template-columns:1fr 1fr;min-height:0}.rqp{display:flex;flex-direction:column;min-height:0;padding:10px;gap:6px}.rqp+.rqp{border-left:1px solid #e3e6ee}
      .rql{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;align-content:start}.rqi{border:1px solid #e3e6ee;border-radius:6px;padding:5px;display:flex;flex-direction:column;gap:3px;cursor:pointer;background:#fff}
      .rqi.on{border-color:#7c3aed;box-shadow:0 0 0 2px #ddd6fe}.rqi img{width:100%;height:60px;object-fit:contain;background:#fafbfc}.rqi b{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rq{color:#6b7385;font-size:11px}
      .rqinfo{border-top:1px solid #e3e6ee;padding:8px 10px;max-height:38%;overflow:auto}.rqt th{text-align:left;padding:2px 10px 2px 0;color:#4b5366;vertical-align:top;white-space:nowrap}.rqt td{padding:2px 0}.rqj{width:100%;height:140px;font:11px ui-monospace,monospace}
      .rqb{display:flex;gap:5px;flex-wrap:wrap;align-items:center}.rqs{font-size:11px;color:#16a34a}`);
    const win = E('div', { class: 'rqw', role: 'dialog', 'aria-label': 'ClipArtCraft and history' }), status = E('span', { class: 'rq', style: 'flex:1' }), info = E('div', { class: 'rqinfo' }, 'Click an art to see its information.');
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const say = (t, bad) => { status.textContent = t; status.style.color = bad ? '#b91c1c' : '#4b5366'; };
    // left: your art (the border's own copies, or a pack / set)
    const src = E('select', { title: 'Which art: the art this border uses (its own copies), or a pack or set of yours' }), mine = E('div', { class: 'rql' }), picked = new Set();
    const packs = () => (window.ABD_packs ? ABD_packs.list() : []);
    src.append(E('option', { value: '' }, 'This border’s art'), ...packs().map((p) => E('option', { value: p.id }, (p.local ? '★ ' : '') + p.name)));
    let defs = [], cur = null;
    async function fillMine() {
      picked.clear(); mine.innerHTML = ''; if (!src.value) defs = Object.values(S.pcd || {}).filter((d) => d && d.art); else { try { defs = (await ABD_packs.load(src.value)).defs || []; } catch (e) { defs = []; say(e.message, true); } }
      if (!defs.length) { mine.append(E('div', { class: 'rq', style: 'grid-column:1/-1' }, src.value ? 'No art in this pack.' : 'This border uses no art yet: pick a pack or set above.')); return; }
      for (const d of defs) { const hn = (await history(d.id)).length, c = E('div', { class: 'rqi', title: d.name + ': click for its information; Ctrl/Shift+click to pick more' });
        c.append(E('img', { src: dataUrl(d.art), alt: '' }), E('b', {}, d.name || d.id), E('span', { class: 'rq' }, (d.kind === 'seg' ? 'strip' : d.kind) + (hn ? ` · ${hn} version${hn > 1 ? 's' : ''}` : '')), ...(sentOf(d) ? [E('span', { class: 'rqs', title: 'On ClipArtCraft as “' + sentOf(d).name + '”' }, '✓ on ClipArtCraft')] : []));
        c.onclick = (e) => { if (!(e.ctrlKey || e.shiftKey || e.metaKey)) { picked.clear(); mine.querySelectorAll('.rqi').forEach((x) => x.classList.remove('on')); } picked.add(d); c.classList.add('on'); cur = d; showInfo(d); };
        mine.append(c); }
    }
    async function showInfo(d) {
      info.innerHTML = `<div class="rqb" style="margin-bottom:4px"><b>${esc(d.name || d.id)}</b></div>` + infoHtml(d);
      const hs = await history(d.id); if (!hs.length) return;
      const hl = E('div', { class: 'rqb', style: 'margin-top:6px' }, E('b', {}, 'History'));
      hs.slice().reverse().forEach((h) => hl.append(E('button', { class: 'btn', title: `${h.why}, ${when(h.at, true)}: click to put this version back into this border (Undo takes it back)`, onclick: () => { restore(d, h); say('Put back the version of ' + when(h.at) + ' (Undo takes it back).'); } }, `${when(h.at).slice(5)} · ${h.why}`)));
      info.append(hl);
    }
    src.onchange = fillMine;
    const sendB = E('button', { class: 'btn', title: 'Put the picked art on ClipArtCraft with its record (a second send updates the same item)', onclick: async () => {
      const L = [...picked]; if (!L.length) { say('Pick an art first (Ctrl/Shift+click for more).', true); return; } let n = 0;
      try { for (const d of L) { say(`Sending ${d.name} (${n + 1} of ${L.length})…`); await send(d); n++; } say(`${n} sent to ClipArtCraft with ${n > 1 ? 'their records' : 'its record'}.`); fillMine(); fillTheirs(); } catch (e) { say(e.message, true); } } }, '⇧ Send to ClipArtCraft');
    // right: border art on ClipArtCraft
    const theirs = E('div', { class: 'rql' }), tpick = new Set(); let items = [];
    async function fillTheirs() {
      theirs.innerHTML = ''; tpick.clear(); theirs.append(E('div', { class: 'rq', style: 'grid-column:1/-1' }, 'Looking…'));
      try { items = await list(); } catch (e) { theirs.innerHTML = ''; theirs.append(E('div', { class: 'rq', style: 'grid-column:1/-1;color:#b91c1c' }, e.message)); return; }
      theirs.innerHTML = ''; if (!items.length) { theirs.append(E('div', { class: 'rq', style: 'grid-column:1/-1' }, 'No border art on ClipArtCraft yet: send some from the left.')); return; }
      items.forEach((it) => { const R = it.meta.abdcraft, c = E('div', { class: 'rqi', title: it.name + ': click to pick, Ctrl/Shift+click to pick more' });
        c.append(E('img', { src: (it.links && (it.links.thumb || it.links.png || it.links.svg)) || '', alt: '' }), E('b', {}, it.name), E('span', { class: 'rq' }, (R.kind === 'seg' ? 'strip' : R.kind) + (R.mz && R.mz.on ? ' · merge zones' : '') + ` · ${R.anchors ? R.anchors.length : 0} anchors`));
        c.onclick = (e) => { if (!(e.ctrlKey || e.shiftKey || e.metaKey)) { tpick.clear(); theirs.querySelectorAll('.rqi').forEach((x) => x.classList.remove('on')); } tpick.add(it); c.classList.add('on');
          info.innerHTML = `<b>${esc(it.name)}</b> <span class="rq">on ClipArtCraft (id ${esc(it.id)})</span><details open><summary>Its ABDCraft record</summary><textarea readonly class="rqj">${esc(JSON.stringify(R, null, 1))}</textarea></details>`; };
        theirs.append(c); });
    }
    const inB = E('button', { class: 'btn', title: 'Bring the picked art into this browser as the set “From ClipArtCraft” (with anchors, margins and merge zones); it shows in the art packs', onclick: async () => {
      const L = [...tpick]; if (!L.length) { say('Pick art on the right first (Ctrl/Shift+click for more).', true); return; }
      try { say('Bringing in…'); const n = await bringIn(L); say(`${n} brought into the set “From ClipArtCraft” (★ in the art packs).`); } catch (e) { say(e.message, true); } } }, '⇩ Bring into ABDCraft');
    win.append(E('div', { class: 'rqb', style: 'padding:8px 12px;border-bottom:1px solid #e3e6ee' }, E('b', {}, 'ClipArtCraft and history'), status, E('button', { class: 'btn', title: 'Close (Esc)', onclick: close }, 'Close')),
      E('div', { class: 'rqc' },
        E('div', { class: 'rqp' }, E('div', { class: 'rqb' }, E('b', {}, 'Your art'), src, sendB), E('div', { class: 'rq' }, 'Kept here with its history. Send puts it on ClipArtCraft with its record (anchors, margins, merge zones, line ends).'), mine),
        E('div', { class: 'rqp' }, E('div', { class: 'rqb' }, E('b', {}, 'On ClipArtCraft'), E('button', { class: 'btn', title: 'Look again', onclick: fillTheirs }, '↻'), inB), E('div', { class: 'rq' }, 'Border art in the shared repository: every Craft app can use the pictures; ABDCraft also reads their records.'), theirs)),
      info);
    bg.append(st, win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg);
    server().then((s) => say('Clip-art server: ' + s.url.replace(/^https?:\/\//, ''))).catch((e) => say(e.message, true));
    fillMine(); fillTheirs();
  }
  // another clip-art server than the one ClipArtCraft uses (its address, e.g. http://192.168.1.20:8790); '' = back to ClipArtCraft's
  async function useServer(u) { SRV = null; if (!u) return null; const i = await answers(tidy(u)); if (!i) throw new Error('That clip-art server does not answer.'); return (SRV = { url: tidy(u), info: i }); }
  window.ABD_repo = { record, send, list, bringIn, note, history, restore, open, artOfSvg, server, useServer };
})();
