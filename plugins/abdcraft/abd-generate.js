/* ABDCraft: the Generate ribbon tab. Every shape the generators make, in families, as live thumbnails drawn by the same
   maths: click one to open the Shape maker on it (sliders, Mix, Ten ideas, layers). The look (colour, black and white,
   one ink) applies to the thumbnails and to what opens. New shape plugins (ABD_geo.addShape) show up by themselves
   under “More” until they are given a family here. */
(function () {
  'use strict';
  if (!window.ABD || !window.ABD_geo || !ABD.addTab) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  const FAMS = [
    ['xmas', 'Christmas & winter', ['tree', 'snow', 'crystal', 'wreath', 'bauble', 'cane', 'star', 'bell', 'holly', 'gift']],
    ['flowers', 'Flowers', ['flower', 'rose', 'peony', 'daisy', 'sunflower', 'lily', 'dahlia', 'poppy', 'hibiscus']],
    ['plants', 'Trees & plants', ['leafy', 'canopy', 'shrub', 'conifer', 'palm', 'leaf1']],
  ];
  const KEY = 'abdcraft-gen-look';
  let look = (() => { try { return localStorage.getItem(KEY) || 'colour'; } catch (e) { return 'colour'; } })();
  const OPT = Object.assign({ style: 'shaded', n: 1, lab: 'names' }, (() => { try { return JSON.parse(localStorage.getItem(KEY + '-opt')) || {}; } catch (e) { return {}; } })());
  const keepOpt = () => { try { localStorage.setItem(KEY + '-opt', JSON.stringify(OPT)); } catch (e) { /* private mode */ } };
  const COUNTS = [1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 500];
  const FAM = () => (window.ABD_geo && ABD_geo.shapes) || {};
  const label = (id) => { const s = FAM()[id]; return s ? s.l : ({ bauble: 'Bauble', cane: 'Candy cane', star: 'Christmas star', bell: 'Bell', holly: 'Holly', gift: 'Gift box' }[id] || id); };
  const cache = new Map();
  function thumb(id) { const k = id + '|' + look + '|' + OPT.style; if (cache.has(k)) return cache.get(k);
    let s = ''; try { const a = ABD_geo.make({ kind: 'deco', fam: id, v: {}, mode: look, look: OPT.style, col: '#1d2330' }); s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}" width="100%" height="100%">${a.body}</svg>`; } catch (e) { s = ''; }
    cache.set(k, s); return s; }
  const openOn = (id, extra = {}) => ABD_geo.open('deco', { kind: 'deco', fam: id, v: {}, col: '#1d2330', mode: look, look: OPT.style, ...extra });

  const css = E('style', { id: 'abd-gen-css' }, `.abd-gen{display:grid;grid-template-rows:repeat(2,34px);grid-auto-flow:column;grid-auto-columns:34px;gap:3px;padding:0 2px}
    .abd-gen button{width:34px;height:34px;padding:2px;border:1px solid #d9dde7;border-radius:6px;background:#fff;cursor:pointer;display:flex}
    .abd-gen button:hover{border-color:#7c3aed;box-shadow:0 0 0 2px #ede9fe}.abd-gen button:focus-visible{outline:2px solid #7c3aed}
    .abd-gen button{position:relative}.abd-gen .x{position:absolute;top:-4px;right:-4px;width:14px;height:14px;border-radius:50%;background:#fff;border:1px solid #c9cedb;font:10px/12px system-ui;text-align:center;color:#555;display:none}.abd-gen button:hover .x{display:block}.abd-gen .x:hover{background:#fee2e2;color:#b91c1c}
    .abd-gen-none{grid-row:1/3;grid-column:span 3;width:108px;font:10.5px/1.3 system-ui;color:#7a8091;display:flex;align-items:center;text-align:center;cursor:help}
    .abd-genlook{display:flex;flex-direction:column;gap:3px;font:11.5px system-ui;color:#3b4150;padding:2px 4px}.abd-genlook label{display:flex;gap:4px;align-items:center;cursor:pointer}`);
  if (!document.getElementById('abd-gen-css')) document.head.append(css);

  const boxes = [];
  function grid(ids) { const box = E('div', { class: 'abd-gen', role: 'list' }); const fill = () => box.replaceChildren(...ids.filter((id) => FAM()[id] || ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'].includes(id)).map((id) => {
      const b = E('button', { type: 'button', role: 'listitem', title: `${label(id)}: open it in the Shape maker (sliders, Mix, Ten ideas, layers)${FAM()[id] && FAM()[id].tip ? ' · ' + FAM()[id].tip : ''}`, 'aria-label': label(id), onclick: () => openOn(id) });
      b.innerHTML = thumb(id); return b; })); fill(); boxes.push(fill); return box; }
  FAMS.forEach(([k, , ids]) => ABD.addCtl('@gen.' + k, () => grid(ids)));
  ABD.addCtl('@gen.more', () => { const known = new Set(FAMS.flatMap((f) => f[2])); return grid(Object.keys(FAM()).filter((id) => !known.has(id))); });
  ABD.addCtl('@gen.look', () => { const box = E('div', { class: 'abd-genlook', role: 'radiogroup', 'aria-label': 'Look' });
    [['colour', 'Colour', 'Each shape in its own colours'], ['bw', 'Black and white', 'White fills and black lines: prints well and can be coloured in'], ['one', 'One ink', 'One colour with white gaps']].forEach(([v, l, t]) => {
      box.append(E('label', { title: t }, E('input', { type: 'radio', name: 'abd-genlook', value: v, checked: look === v, style: 'margin:0', onchange: () => { look = v; try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } boxes.forEach((f) => f()); } }), l)); });
    return box; });
  ABD.addCtl('@gen.count', () => E('div', { class: 'abd-genlook' },
    E('label', { title: 'How many to make at once with Generate similar and Surprise me. All are kept (under Kept); remove the ones you don’t want' }, 'How many',
      E('select', { 'aria-label': 'How many to make', style: 'font:12px system-ui', onchange: (e) => { OPT.n = +e.target.value; keepOpt(); } }, ...COUNTS.map((n) => E('option', { value: n, selected: OPT.n === n }, String(n))))),
    E('label', { title: 'The style in colour' }, 'Style', E('select', { title: 'Style in colour. Flat: plain colours. Inked: the black and white line art, coloured in. Shaded: inked, with light, shading and highlights. Realistic: light, highlights and a shadow, no ink lines', 'aria-label': 'Style', style: 'font:11.5px system-ui;margin-top:1px', onchange: (e) => { OPT.style = e.target.value; keepOpt(); boxes.forEach((f) => f()); } },
      ...[['flat', 'Flat'], ['inked', 'Inked'], ['shaded', 'Shaded'], ['real', 'Realistic']].map(([v, l]) => E('option', { value: v, selected: OPT.style === v }, l))))));

  // ---------------------------------------------------------------- kept: what you generate is kept by itself (set “Generated”) until you remove it
  const SET = 'generated', MAXK = 2000;
  let kept = [];
  const sig = (g) => JSON.stringify([g.fam, g.v || {}, g.mode || 'colour', g.col || '', g.pc || {}, g.off || {}, !!g.colSet, g.look || 'shaded']);
  const touched = (g) => Object.keys(g.v || {}).length || Object.keys(g.pc || {}).length || Object.keys(g.off || {}).length || g.colSet || (g.mode && g.mode !== 'colour') || (g.look && g.look !== OPT.style);
  async function loadKept() { try { if (window.ABD_packs && ABD_packs.isLocal(SET)) { const p = await ABD_packs.load(SET); kept = (p && p.items) || []; } } catch (e) { kept = []; } boxes.forEach((f) => f()); }
  async function saveKept() { if (!window.ABD_packs) return; await ABD_packs.saveSet({ id: SET, name: 'Generated', src: 'Generate (kept by itself; remove what you don’t want)', made: new Date().toISOString(), items: kept }); boxes.forEach((f) => f()); if (typeof refresh === 'function') try { refresh(); } catch (e) { /* not ready */ } }
  async function keep(g) {   // untouched shapes are not kept: the gallery makes them again any time
    if (!g || !FAM()[g.fam] || !touched(g)) return; const s = sig(g), i = kept.findIndex((x) => x.sig === s);
    if (i >= 0) { kept.unshift(kept.splice(i, 1)[0]); return saveKept(); }
    let a; try { a = ABD_geo.make({ kind: 'deco', ...g }); } catch (e) { return; }
    const n = kept.filter((x) => x.gen && x.gen.fam === g.fam).length + 1;
    kept.unshift({ id: 'k' + Date.now().toString(36), n: `${label(g.fam).replace(/ \(.*/, '')} ${n}`, cat: 'design', vb: a.vb, box: a.vb, css: a.css || '', body: a.body, gen: { kind: 'deco', ...g }, sig: s, t: Date.now() });
    if (kept.length > MAXK) kept.length = MAXK; return saveKept(); }
  let fromPicNow = false;   // a piece opened by “Generate similar” from a picture is kept even untouched
  async function keepDef(d) {   // strips, corners and centre pieces: kept when changed (or made from a picture)
    const g = d && d.art && d.art.gen; if (!g) { fromPicNow = false; return; } const force = fromPicNow; fromPicNow = false;
    if (!force && !Object.keys(g.v || {}).length && !g.edited) return;
    const s = JSON.stringify([d.kind, { ...g, src: g.src ? g.src.name + ':' + (g.src.body || '').length : '' }]), i = kept.findIndex((x) => x.sig === s);
    if (i >= 0) { kept.unshift(kept.splice(i, 1)[0]); return saveKept(); }
    const a = d.art; const nm = g.src && /^From one art/.test(d.name) ? `${g.src.name} ${{ seg: 'strip', corner: 'corner', design: 'round' }[d.kind] || ''}`.trim() : d.name;
    kept.unshift({ id: 'k' + Date.now().toString(36), n: nm, cat: d.kind, vb: a.vb, box: a.box || a.vb, css: a.css || '', body: a.body, unit: a.u, for: a.for, gen: g, sig: s, t: Date.now() });
    if (kept.length > MAXK) kept.length = MAXK; return saveKept(); }
  const reopen = (k) => (k.gen.kind === 'deco' || (!k.gen.kind && FAM()[k.gen.fam]) ? openOn(k.gen.fam, k.gen) : ABD_geo.open(k.gen.kind, k.gen));
  async function unkeep(id) { kept = kept.filter((x) => x.id !== id); return saveKept(); }   // no “are you sure”: removing it says you don’t want it
  ABD.addCtl('@gen.kept', () => { const box = E('div', { class: 'abd-gen', role: 'list', 'aria-label': 'Kept' }); const fill = () => {
      if (!kept.length) { box.replaceChildren(E('div', { class: 'abd-gen-none', title: 'Change a shape in the Shape maker (a slider, Mix, a layer, its colour or look): it is kept here by itself when you close it or pick another shape' }, 'What you make is kept here by itself')); return; }
      box.replaceChildren(...kept.slice(0, kept.length > 24 ? 23 : 24).map((k) => { const b = E('button', { type: 'button', role: 'listitem', title: `${k.n}: open it in the Shape maker (right-click or × to remove; kept in your set “Generated”)`, 'aria-label': k.n, onclick: (e) => { if (e.target.closest('.x')) return; reopen(k); },
          oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); if (typeof menu === 'function') menu(e.clientX, e.clientY, [{ head: k.n }, { label: 'Open it in the Shape maker', act: () => reopen(k) }, ...(k.gen.kind === 'deco' ? [{ label: 'Make more like it…', act: () => openOn(k.gen.fam, { ...k.gen, v: { ...(k.gen.v || {}), seed: Math.round(Math.random() * 200 - 100) } }) }] : []), { sep: 1 }, { label: 'Remove it', act: () => unkeep(k.id) }]); } });
        b.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${k.vb.join(' ')}" width="100%" height="100%">${k.body}</svg>`;
        b.append(E('span', { class: 'x', title: 'Remove it (no asking: it is gone from “Generated”)', onclick: (e) => { e.stopPropagation(); unkeep(k.id); } }, '×')); return b; }), ...(kept.length > 24 ? [E('button', { type: 'button', title: `All ${kept.length} kept: open, remove, save as one SVG sheet, send to ClipArtCraft`, style: 'font:600 11px system-ui;color:#5b21b6;align-items:center;justify-content:center', onclick: () => keptWin() }, `+${kept.length - 23}`)] : [])); };
    fill(); boxes.push(fill); return box; });

  // ---------------------------------------------------------------- right-click a picture › Generate similar
  const LIKE = [[/sunflower/, 'sunflower'], [/\brose/, 'rose'], [/peony/, 'peony'], [/daisy|marguerite/, 'daisy'], [/lily|lotus|water ?lil/, 'lily'], [/dahlia|chrysanth|\baster\b|zinnia/, 'dahlia'], [/poppy|anemone/, 'poppy'], [/hibiscus/, 'hibiscus'],
    [/flower|blossom|bloom|tulip|floral|bouquet|petal/, 'flower'], [/snowflake|snow ?flake|winter|frost/, 'snow'], [/crystal|icicle/, 'crystal'], [/christmas ?tree|xmas ?tree/, 'tree'],
    [/pine|spruce|conifer|cypress|\bfir\b|evergreen/, 'conifer'], [/palm|coconut|tropic/, 'palm'], [/bush|shrub|hedge/, 'shrub'], [/bonsai|\bpark\b/, 'canopy'], [/\btree|forest|\boak\b(?! ?leaf)/, 'leafy'],
    [/leaf|leaves|maple|fern|\bivy|monstera|ginkgo|shamrock|clover/, 'leaf1'], [/wreath|garland/, 'wreath'], [/ornament|bauble/, 'bauble'], [/candy ?cane|\bcane\b/, 'cane'], [/\bstar/, 'star'], [/\bbell/, 'bell'], [/holly|mistletoe|\bberr(y|ies)\b/, 'holly'], [/gift|\bpresents?\b|parcel/, 'gift']];
  const likeOf = (txt) => { const s = String(txt || '').toLowerCase(), out = []; LIKE.forEach(([re, f]) => { if (re.test(s) && !out.includes(f) && (FAM()[f] || ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'].includes(f))) out.push(f); }); return out.slice(0, 3); };
  function artOfPic(id) { const ic = typeof ICONS !== 'undefined' && ICONS[id]; if (!ic) return null; const nm = ic[0], d = String(ic[1] || '');
    if (!d.startsWith('data:') && !/^(https?:|blob:)/.test(d)) return { name: nm, vb: [0, 0, 24, 24], body: d };
    if (d.startsWith('data:image/svg')) try { const txt = d.includes(';base64,') ? atob(d.split(',')[1]) : decodeURIComponent(d.split(',')[1]), m = txt.match(/viewBox="([^"]+)"/), vb = m ? m[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 100, 100];
      return { name: nm, vb, body: txt.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '') }; } catch (e) { /* fall through to a picture */ }
    return { name: nm, vb: [0, 0, 100, 100], body: `<image href="${d}" x="0" y="0" width="100" height="100"/>` }; }
  function fromPic(id) { const a = artOfPic(id); if (!a) return; fromPicNow = true; ABD_geo.open('design', { kind: 'design', fam: 'radial', v: {}, col: '#4c1d95', fill: true }); try { ABD_geo.W && ABD_geo.W.setSrc(a); } catch (e) { /* the maker shows its own source */ } }
  const menuFor = (id) => { const ic = typeof ICONS !== 'undefined' && ICONS[id]; if (!ic) return [];
    const like = likeOf(ic[0]);   // its own name (the group name would pull every holiday picture to one shape)
    return [{ sep: 1 }, ...like.map((f) => ({ label: `✨ Generate similar: ${label(f)}${OPT.n > 1 ? ` (${OPT.n})` : ''}`, act: () => similar(f) })),
      { label: like.length ? '✨ Generate from this picture itself…' : '✨ Generate similar (from this picture)…', act: () => fromPic(id) }]; };
  // ---------------------------------------------------------------- many at once
  const rndSeed = () => Math.round(Math.random() * 200 - 100);
  let toast = null; const say = (txt, ms = 4000) => { if (!toast) { toast = E('div', { role: 'status', style: 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:9600;background:#1f2937;color:#fff;border-radius:8px;padding:8px 14px;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.3)' }); document.body.append(toast); } toast.textContent = txt; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { if (toast) { toast.remove(); toast = null; } }, ms); };
  async function makeMany(fam, n) {   // fam null: any shape (Surprise me)
    const ids = Object.keys(FAM()), made = [];
    for (let i = 0; i < n; i++) { const f = fam || ids[Math.floor(Math.random() * ids.length)], g = { kind: 'deco', fam: f, v: { seed: rndSeed(), wild: 30 }, col: '#1d2330', mode: look, look: OPT.style };
      let a; try { a = ABD_geo.make(g); } catch (e) { continue; }
      const k = { id: 'k' + Date.now().toString(36) + i.toString(36), n: '', cat: 'design', vb: a.vb, box: a.vb, css: a.css || '', body: a.body, gen: g, sig: sig(g), t: Date.now() }; made.push(k);
      if (i % 10 === 9) { say(`Making ${i + 1} of ${n}…`, 0); await new Promise((r) => setTimeout(r)); } }
    const cnt = {}; kept.forEach((x) => { const f = x.gen && x.gen.fam; if (f) cnt[f] = (cnt[f] || 0) + 1; });
    made.forEach((k) => { const f = k.gen.fam; cnt[f] = (cnt[f] || 0) + 1; k.n = `${label(f).replace(/ \(.*/, '')} ${cnt[f]}`; });
    kept = [...made.reverse(), ...kept]; if (kept.length > MAXK) kept.length = MAXK; await saveKept(); say(`✓ ${made.length} made and kept`); keptWin(made.map((k) => k.id)); }
  const similar = (f) => (OPT.n > 1 ? makeMany(f, OPT.n) : openOn(f, { v: { seed: rndSeed(), wild: 30 } }));

  // ---------------------------------------------------------------- the Kept window: all of them, a sheet of SVG, ClipArtCraft
  const svgOfK = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${k.vb.join(' ')}" width="100%" height="100%">${k.css ? `<style>${k.css}</style>` : ''}${k.body}</svg>`;
  const escX = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function sheet(list, lab) {   // one SVG: a grid, each cell its art and (if asked) its name or number underneath
    const n = list.length, cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.3))), C = 240, P = 20, TH = lab === 'none' ? 0 : 30, rows = Math.ceil(n / cols), W = cols * C, H = rows * (C + TH);
    const cells = list.map((k, i) => { const x = (i % cols) * C, y = Math.floor(i / cols) * (C + TH);
      return `<svg x="${x + P}" y="${y + P}" width="${C - 2 * P}" height="${C - 2 * P}" viewBox="${k.vb.join(' ')}">${k.css ? `<style>${k.css}</style>` : ''}${k.body}</svg>`
        + (TH ? `<text x="${x + C / 2}" y="${y + C + 8}" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" fill="#222">${escX(lab === 'numbers' ? String(i + 1) : lab === 'both' ? `${i + 1}. ${k.n}` : k.n)}</text>` : ''); }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>\n${cells}\n</svg>`; }
  const download = (txt, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'image/svg+xml' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  async function sync(list, out) {   // to the shared clip-art library, each with its record; sent ones are not sent twice
    if (!window.ABD_repo) { out('ClipArtCraft link is missing.'); return; } const todo = list.filter((k) => !k.sent); let done = 0;
    for (const k of todo) { const deco = !k.gen || k.gen.kind === 'deco' || !k.gen.kind;
      try { await ABD_repo.send({ id: k.id, name: k.n, kind: k.cat, art: { vb: k.vb, box: k.box, css: k.css, body: k.body, u: k.unit, for: k.for, gen: k.gen }, category: deco ? 'Decorations' : 'Borders', form: deco ? 'clip art' : 'border', style: deco ? ({ flat: 'flat colour', inked: 'inked colour', shaded: 'shaded', real: 'realistic' }[k.gen && k.gen.look] || 'colour') : 'line art', tags: ['generated', k.gen && k.gen.fam].filter(Boolean) }); k.sent = new Date().toISOString(); done++; out(`Sending to ClipArtCraft: ${done} of ${todo.length}…`); }
      catch (e) { out(`Stopped after ${done}: ${e.message}`); await saveKept(); return; } }
    await saveKept(); out(todo.length ? `✓ ${done} sent to ClipArtCraft (${list.length - todo.length} were there already).` : 'All of these are on ClipArtCraft already.'); }
  function keptWin(only) {
    document.querySelector('.abd-kw-bg')?.remove(); let show = only && only.length ? 'batch' : 'all'; const bg = E('div', { class: 'abd-kw-bg', style: 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9000;display:flex;align-items:center;justify-content:center' });
    const win = E('div', { role: 'dialog', 'aria-label': 'Kept', style: 'background:#fff;border-radius:10px;width:min(1100px,96vw);height:min(760px,94vh);display:flex;flex-direction:column;font:13px system-ui;box-shadow:0 18px 50px rgba(0,0,0,.35)' });
    const grid = E('div', { style: 'flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;padding:12px;align-content:start;background:#f6f7fb' }), info = E('span', { style: 'flex:1;color:#555' });
    const list = () => (show === 'batch' ? kept.filter((k) => only.includes(k.id)) : kept);
    const paint = () => { const L = list(); info.textContent = `${L.length} ${show === 'batch' ? 'just made' : 'kept'}${L.filter((k) => k.sent).length ? ` · ${L.filter((k) => k.sent).length} on ClipArtCraft` : ''}`;
      grid.replaceChildren(...L.map((k, i) => { const c = E('div', { title: `${k.n}: click to open it in the Shape maker (every layer still changeable)`, style: 'position:relative;background:#fff;border:1px solid #d9dde7;border-radius:8px;padding:6px;cursor:pointer;text-align:center', onclick: (e) => { if (e.target.closest('.x')) return; close(); reopen(k); } });
        const pic = E('div', { style: 'aspect-ratio:1' }); pic.innerHTML = svgOfK(k);
        c.append(pic, E('div', { style: 'font-size:11px;color:#444;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, `${i + 1}. ${k.n}${k.sent ? ' ☁' : ''}`),
          E('span', { class: 'x', title: 'Remove it (no asking)', style: 'position:absolute;top:3px;right:5px;color:#999;font-size:15px', onclick: async (e) => { e.stopPropagation(); await unkeep(k.id); paint(); } }, '×')); return c; })); };
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const btn = (l, t, f, pri) => E('button', { class: 'btn' + (pri ? ' pri' : ''), type: 'button', title: t, onclick: f }, l);
    const labSel = E('select', { title: 'Under each picture on the sheet: its name, its number, both or nothing', onchange: (e) => { OPT.lab = e.target.value; keepOpt(); } }, ...[['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Numbers and names'], ['none', 'No labels']].map(([v, l]) => E('option', { value: v, selected: OPT.lab === v }, l)));
    const which = E('select', { title: 'Show what was just made, or everything kept', onchange: (e) => { show = e.target.value; paint(); } }, ...(only && only.length ? [E('option', { value: 'batch' }, 'Just made')] : []), E('option', { value: 'all', selected: show === 'all' }, 'Everything kept'));
    win.append(E('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee;flex-wrap:wrap' }, E('b', {}, 'Kept'), which, info,
        labSel, btn('Save as SVG sheet', 'One SVG with all of these in a grid, labelled as chosen', () => { const L = list(); if (L.length) download(sheet(L, OPT.lab), `generated-${L.length}.svg`); }),
        btn('☁ Send to ClipArtCraft', 'Send these to the shared clip-art library (each with its recipe, so it opens here again with its layers); ones already sent are skipped', () => sync(list(), (s) => { info.textContent = s; })),
        btn('Remove these', 'Remove all of these from Kept (no asking)', async () => { const ids = new Set(list().map((k) => k.id)); kept = kept.filter((k) => !ids.has(k.id)); await saveKept(); paint(); }),
        btn('Close', 'Close (Esc)', () => close())), grid);
    bg.append(win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg); paint(); }

  window.ABD_gen = { keepWin: keptWin, sheet, makeMany, keep, keepDef, unkeep, menu: menuFor, get kept() { return kept.slice(); }, like: likeOf };
  loadKept();

  ABD.addCmd('gen.maker', { l: 'Shape maker', i: 'shape', tip: 'Open the Shape maker: border strips, corners, centre pieces and decorations from formulas', run: () => ABD_geo.open() });
  ABD.addCmd('gen.surprise', { l: 'Surprise me', i: 'flow', tip: 'Random shapes with a random Mix (How many sets the number; more than one go straight into Kept)', run: () => { const ids = Object.keys(FAM()); if (!ids.length) return; if (OPT.n > 1) return makeMany(null, OPT.n); openOn(ids[Math.floor(Math.random() * ids.length)], { v: { seed: rndSeed(), wild: 30 } }); } });
  ABD.addCmd('gen.kept', { l: 'All kept…', i: 'pics', tip: 'Everything you generated and kept: open, remove, save as one SVG sheet (names or numbers), send to ClipArtCraft', run: () => keptWin() });
  ABD.addCmd('gen.strip', { l: 'Border strip', i: 'lines', tip: 'Make a border strip (wave, zigzag, beads, chain, rope…) in the Shape maker', run: () => ABD_geo.open('seg') });
  ABD.addCmd('gen.corner', { l: 'Corner', i: 'shape', tip: 'Make the corner that matches the strip', run: () => ABD_geo.open('corner') });
  ABD.addCmd('gen.centre', { l: 'Centre piece', i: 'spots', tip: 'Make a centre piece (star, rosette, rose curve, spirograph, medallion…)', run: () => ABD_geo.open('design') });
  ABD.addTab('gen', 'Generate', [['Make', ['gen.maker:big', 'shape.deco:big', 'gen.surprise:big', 'gen.kept:big']], ['Border pieces', ['gen.strip', 'gen.corner', 'gen.centre']], ['Look', ['@gen.look']],
    ['Options', ['@gen.count']], ['Kept', ['@gen.kept']], ...FAMS.map(([k, l]) => [l, ['@gen.' + k]]), ...(Object.keys(FAM()).some((id) => !FAMS.some((f) => f[2].includes(id))) ? [['More', ['@gen.more']]] : [])], 'home');
})();
