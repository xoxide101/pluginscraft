/* ABDCraft: the Generate ribbon tab. Every shape the generators make, in families, as live thumbnails drawn by the same
   maths: click one to open the Shape maker on it (sliders, Mix, Ten ideas, layers). The look (colour, black and white,
   one ink) applies to the thumbnails and to what opens. New shape plugins (ABD_geo.addShape) show up by themselves
   under “More” until they are given a family here. */
(function () {
  'use strict';
  if (!window.ABD || !window.ABD_geo || !ABD.addTab) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  // ---------------------------------------------------------------- sections and subjects (data: change them here or in ✎ Sections…)
  // A section has subjects; a subject is a list of entries: a shape family id ("rose"), a whole picture group
  // ("pictures:Holidays") or one picture ("picture:pumpkin"). Your own sections (kept in this browser) are added after
  // these; one with the same id replaces the built-in one, { "id": "xmas", "hide": true } hides it.
  const SECTIONS0 = [
    { id: 'xmas', name: 'Christmas & winter', subjects: { 'Trees & snow': ['tree', 'snow', 'crystal', 'wreath'], Ornaments: ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'], Sweets: ['ribbon', 'wrapped'], Pictures: ['pictures:December', 'picture:snowman', 'picture:gingerbread'] } },
    { id: 'occasions', name: 'Occasions', subjects: { Christmas: ['wreath-noel', 'wreath', 'poinsettia'], Easter: ['wreath-easter', 'egg', 'tulip', 'daisy'], Wedding: ['wreath-wedding', 'rose', 'peony'],
      'Sympathy (funeral, wake)': ['wreath-sympathy', 'mum', 'camellia'], Autumn: ['wreath-autumn', 'pumpkin', 'gourd', 'botleaf', 'sunflower', 'dahlia', 'leaf1'], Spring: ['wreath-spring', 'sakura', 'cosmos'], 'Valentine’s': ['wreath-love', 'heart-st', 'hands', 'rose', 'camellia'] } },
    { id: 'harvest', name: 'Halloween & harvest', subjects: { Pumpkins: ['pumpkin'], 'Gourds & squash': ['gourd'], Ghosts: ['ghost'], 'October pictures': ['pictures:October'], 'November pictures': ['pictures:November'] } },
    { id: 'office', name: 'Office & computers', subjects: { Documents: ['doc'], Folders: ['folder'], Calendars: ['calendar'], Computers: ['computer'], 'Computer parts': ['device'], 'Office pictures': ['pictures:Office', 'pictures:Tech'] } },
    { id: 'styles', name: 'Styles (fills and layouts)', subjects: { Hearts: ['heart-st', 'hands'], Stars: ['star-st'], Circles: ['round-st'], Clouds: ['cloud-st'] } },
    { id: 'nature', name: 'Plants & flowers', subjects: { Flowers: ['flower', 'rose', 'peony', 'daisy', 'sunflower', 'lily', 'dahlia', 'poppy', 'hibiscus', 'gerbera', 'cosmos', 'anemone', 'sakura', 'marigold', 'zinnia', 'aster', 'mum', 'lotus', 'camellia', 'clematis', 'tulip', 'poinsettia'], Trees: ['leafy', 'canopy', 'shrub', 'conifer', 'palm'], Leaves: ['botleaf', 'leaf1'], Pictures: ['pictures:Nature'] } },
    { id: 'pictures', name: 'Pictures', subjects: '@pictures' },   // one subject per picture group
    { id: 'more', name: 'More shapes', subjects: '@rest' },         // every shape family no other section has
  ];
  const SKEY = 'abdcraft-gen-sections';
  let MINE = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || []; } catch (e) { return []; } })();
  const famOfPic = (id) => window.ABD_picvary && ABD_picvary.famOf[id];
  const expand = (entry) => { const e = String(entry).trim(), pv = window.ABD_picvary;
    if (/^pictures:/i.test(e)) { const c = e.slice(9).trim(); return pv && pv.byCat[c] ? pv.byCat[c].map((id) => pv.famOf[id]) : []; }
    if (/^picture:/i.test(e)) { const f = famOfPic(e.slice(8).trim()); return f ? [f] : []; }
    return FAM()[e] || ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'].includes(e) ? [e] : []; };
  function sections() {   // the sections in use: built-in, then yours; '@pictures' and '@rest' filled in
    const out = SECTIONS0.map((x) => ({ ...x, built: true })); MINE.forEach((m) => { if (!m || !m.id) return; const i = out.findIndex((x) => x.id === m.id); if (m.hide) { if (i >= 0) out.splice(i, 1); return; } const v = { ...m, built: false }; if (i >= 0) out[i] = v; else out.push(v); });
    const pv = window.ABD_picvary, named = new Set();
    out.forEach((x) => { if (x.subjects === '@pictures') x.subjects = pv ? Object.fromEntries(pv.cats.map((c) => [c, ['pictures:' + c]])) : {}; });
    out.forEach((x) => { if (x.subjects && typeof x.subjects === 'object') Object.values(x.subjects).forEach((L) => [].concat(L).forEach((e) => expand(e).forEach((f) => named.add(f)))); });
    out.forEach((x) => { if (x.subjects === '@rest') { const rest = Object.keys(FAM()).filter((f) => !FAM()[f].pic && !named.has(f)); x.subjects = rest.length ? { 'Other shapes': rest } : {}; } });
    return out.filter((x) => Object.keys(x.subjects || {}).length); }
  const famsOf = (sec, sub) => { const L = []; Object.entries(sec.subjects).forEach(([k, v]) => { if (!sub || sub === k) [].concat(v).forEach((e) => expand(e).forEach((f) => { if (!L.includes(f)) L.push(f); })); }); return L; };
  const KEY = 'abdcraft-gen-look';
  let look = (() => { try { return localStorage.getItem(KEY) || 'colour'; } catch (e) { return 'colour'; } })();
  const OPT = Object.assign({ style: 'shaded', n: 1, lab: 'names', start: '', pcat: '' }, (() => { try { return JSON.parse(localStorage.getItem(KEY + '-opt')) || {}; } catch (e) { return {}; } })());
  const keepOpt = () => { try { localStorage.setItem(KEY + '-opt', JSON.stringify(OPT)); } catch (e) { /* private mode */ } };
  const COUNTS = [1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 500, 1000];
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
    .abd-genlook{display:flex;flex-direction:column;gap:3px;font:11.5px system-ui;color:#3b4150;padding:2px 4px}.abd-genpanel{padding:6px 8px 10px;display:flex;flex-direction:column;gap:6px}.abd-genpanel .abd-gp-row{display:flex;flex-wrap:wrap;gap:4px}.abd-genpanel .abd-gp-h{font:600 10.5px system-ui;letter-spacing:.04em;text-transform:uppercase;color:#6b7280;margin-top:4px}
    .abd-pick{display:flex;gap:6px;align-items:flex-start}.abd-pick-sels{display:flex;flex-direction:column;gap:3px}.abd-pick-sels select{width:150px}
    .abd-genpanel .abd-pick{flex-direction:column;align-items:stretch}.abd-genpanel .abd-pick-sels{display:grid;grid-template-columns:1fr 1fr;gap:4px}.abd-genpanel .abd-pick-sels select{width:100%;min-width:0}.abd-genpanel .abd-pick-sels>div{grid-column:1/-1}
    .abd-kinds{position:fixed;z-index:2147482500;background:#fff;border:1px solid #cbd2e1;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.22);padding:10px 12px;font:12px system-ui;color:#2b3140;max-height:70vh;overflow:auto;width:min(560px,92vw)}
    .abd-kinds .k-sec{break-inside:avoid;margin:0 0 6px}.abd-kinds .k-cols{columns:3 150px;column-gap:14px}.abd-kinds label{display:flex;gap:4px;align-items:center;cursor:pointer;padding:1px 0}.abd-kinds .k-h{font-weight:600;margin-top:2px}
    .abd-genpanel .abd-gen{grid-template-rows:none;grid-auto-flow:row;grid-template-columns:repeat(auto-fill,34px);grid-auto-columns:auto}.abd-genpanel .abd-gen-none{grid-row:auto;grid-column:1/-1;width:auto;justify-content:center}.abd-genpanel .abd-genopt{grid-template-columns:auto;padding:0}
    .abd-genopt{display:grid;grid-template-columns:auto auto;gap:6px 10px;align-items:center;font:11.5px system-ui;color:#3b4150;padding:4px 4px 0}.abd-genopt label{display:flex;gap:5px;align-items:center}.abd-genopt select,.abd-genopt input{height:21px;padding:0 2px;box-sizing:border-box;font-size:11.5px}.abd-genlook label{display:flex;gap:4px;align-items:center;cursor:pointer}`);
  if (!document.getElementById('abd-gen-css')) document.head.append(css);

  const boxes = [], CT = {}, CM = {}; let lookN = 0;
  const syncOpt = () => document.querySelectorAll('[data-opt]').forEach((e) => { const k = e.dataset.opt; if (k === 'look') e.checked = e.value === look; else if (document.activeElement !== e) e.value = String(OPT[k] ?? ''); });   // ribbon and panel show the same
  const ctl = (name, fn) => { CT[name] = fn; ABD.addCtl(name, fn); }, cmd = (id, c) => { CM[id] = c; ABD.addCmd(id, c); };   // the ribbon and the Design & save tab share them
  function grid(ids) { const box = E('div', { class: 'abd-gen', role: 'list' }); const fill = () => box.replaceChildren(...(typeof ids === 'function' ? ids() : ids).filter((id) => FAM()[id] || ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'].includes(id)).map((id) => {
      const b = E('button', { type: 'button', role: 'listitem', title: `${label(id)}: open it in the Shape maker (sliders, Mix, Ten ideas, layers)${FAM()[id] && FAM()[id].tip ? ' · ' + FAM()[id].tip : ''}`, 'aria-label': label(id), onclick: () => openOn(id),
        oncontextmenu: (e) => { if (!FAM()[id]) return; e.preventDefault(); e.stopPropagation(); if (typeof menu === 'function') menu(e.clientX, e.clientY, [{ head: label(id) }, { label: 'Open it in the Shape maker', act: () => openOn(id) },
          { label: '＋ Add it to the Kept list', act: () => keep({ fam: id, v: {}, col: '#1d2330', mode: look, look: OPT.style }, true).then(() => say('✓ In the Kept list')) },
          { label: `✨ Make ${OPT.n > 1 ? OPT.n : 10} into the Kept list`, act: () => makeMany(id, OPT.n > 1 ? OPT.n : 10) }]); } });
      b.innerHTML = thumb(id); return b; })); fill(); boxes.push(fill); box.refill = fill; return box; }
  // the picker: section ▸ subject ▸ its shapes; ✨ makes many from the subject (or the whole section), 🎲 opens one
  const pickers = [];
  ctl('@gen.pick', () => { const secSel = E('select', { 'aria-label': 'Section', title: 'Section: Christmas & winter, Occasions, Office & computers, Styles, Plants & flowers, Pictures, and your own (✎ Sections…)', style: 'font:11.5px system-ui' }),
      subSel = E('select', { 'aria-label': 'Subject', title: 'Subject inside the section (All = the whole section)', style: 'font:11.5px system-ui' });
    const cur = () => { const S = sections(); return S.find((x) => x.id === OPT.sec) || S[0]; };
    const ids = () => { const sec = cur(); if (!sec) return []; const L = famsOf(sec, OPT.sub && sec.subjects[OPT.sub] ? OPT.sub : ''); return L; };
    const box = grid(() => { const L = ids(); return L.length > 48 ? L.slice(0, 48) : L; });
    const fillSel = () => { const S = sections(), sec = cur(); secSel.replaceChildren(...S.map((x) => E('option', { value: x.id, selected: sec && x.id === sec.id || null }, `${x.name} (${famsOf(x).length})`)));
      const subs = sec ? Object.keys(sec.subjects) : [], big = sec && famsOf(sec).length > 48; if (sec && big && !(OPT.sub && sec.subjects[OPT.sub])) OPT.sub = subs[0];
      subSel.replaceChildren(...(big ? [] : [E('option', { value: '' }, 'All subjects')]), ...subs.map((k) => E('option', { value: k, selected: OPT.sub === k || null }, `${k} (${famsOf(sec, k).length})`))); if (!subs.includes(OPT.sub) && !big) subSel.value = ''; };
    secSel.onchange = () => { OPT.sec = secSel.value; OPT.sub = ''; keepOpt(); pickers.forEach((f) => f()); };
    subSel.onchange = () => { OPT.sub = subSel.value; keepOpt(); pickers.forEach((f) => f()); };
    const refresh = () => { fillSel(); box.refill(); }; pickers.push(refresh); fillSel();
    const n = () => (OPT.n > 1 ? OPT.n : 10), b = (l, t, f) => E('button', { class: 'btn', type: 'button', title: t, style: 'padding:1px 6px', onclick: f }, l);
    return E('div', { class: 'abd-pick' }, E('div', { class: 'abd-pick-sels' }, secSel, subSel,
      E('div', { style: 'display:flex;gap:3px' }, b('✨ Make', 'Make variations from this subject (or the whole section): How many, or 10 when it is 1. All go into Kept', () => { const L = ids(); if (L.length) makeMany(L, n()); }),
        b('🎲', 'One at random from this subject, in the Shape maker', () => { const L = ids(); if (L.length) openOn(L[Math.floor(Math.random() * L.length)], { v: { seed: rndSeed() } }); }),
        b('✎', 'Sections…: see every section and subject, make your own, change or hide one (kept in this browser; save or load as a .json file)', () => sectionsWin()))), box); });

  ctl('@gen.look', () => { const box = E('div', { class: 'abd-genlook', role: 'radiogroup', 'aria-label': 'Look' });
    [['colour', 'Colour', 'Each shape in its own colours'], ['bw', 'Black and white', 'White fills and black lines: prints well and can be coloured in'], ['one', 'One ink', 'One colour with white gaps']].forEach(([v, l, t]) => {
      box.append(E('label', { title: t }, E('input', { type: 'radio', name: 'abd-genlook' + (++lookN), value: v, 'data-opt': 'look', checked: look === v, style: 'margin:0', onchange: () => { look = v; try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } syncOpt(); boxes.forEach((f) => f()); } }), l)); });
    return box; });
  ctl('@gen.count', () => E('div', { class: 'abd-genopt' },
    E('label', { title: 'How many to make at once with Generate similar and Surprise me. All are kept (under Kept); remove the ones you don’t want' }, 'How many',
      E('select', { 'aria-label': 'How many to make', 'data-opt': 'n', style: 'font:12px system-ui', onchange: (e) => { OPT.n = +e.target.value; keepOpt(); syncOpt(); } }, ...COUNTS.map((n) => E('option', { value: n, selected: OPT.n === n }, String(n))))),
    E('label', { title: 'The seed number a batch starts from (each next one counts up: 1234, 1235…). Empty: a new random start each time. The start is written on every item and on the sheet, so a batch can be made again' }, 'Seed',
      E('input', { type: 'text', inputmode: 'numeric', 'aria-label': 'Start seed', 'data-opt': 'start', placeholder: '🎲 random', value: OPT.start, style: 'width:78px;font:12px system-ui', onchange: (e) => { OPT.start = e.target.value.replace(/\D/g, ''); e.target.value = OPT.start; keepOpt(); syncOpt(); } })),
    E('label', { title: 'The style in colour' }, 'Style', E('select', { title: 'Style in colour. Flat: plain colours. Inked: the black and white line art, coloured in. Shaded: inked, with light, shading and highlights. Realistic: light, highlights and a shadow, no ink lines', 'aria-label': 'Style', 'data-opt': 'style', style: 'font:11.5px system-ui;margin-top:1px', onchange: (e) => { OPT.style = e.target.value; keepOpt(); syncOpt(); boxes.forEach((f) => f()); } },
      ...[['flat', 'Flat'], ['inked', 'Inked'], ['shaded', 'Shaded'], ['real', 'Realistic']].map(([v, l]) => E('option', { value: v, selected: OPT.style === v }, l)))),
    E('label', { title: 'Backing for pictures: none (no sticker border), a sticker border, a coin, tile, seal, tag or starburst, a wheel (others round it), or mixed by the seed' }, 'Backing', E('select', { 'aria-label': 'Pictures as', 'data-opt': 'picAs', style: 'font:11.5px system-ui;margin-top:1px', onchange: (e) => { OPT.picAs = e.target.value; keepOpt(); syncOpt(); } },
      ...PIC_AS.map(([v, l]) => E('option', { value: v, selected: (OPT.picAs || 'plain') === v }, l))))));

  // ---------------------------------------------------------------- kept: what you generate is kept by itself (set “Generated”) until you remove it
  const SET = 'generated', MAXK = 2000;
  let kept = [];
  const sig = (g) => JSON.stringify([g.fam, g.seed || 0, g.v || {}, g.mode || 'colour', g.col || '', g.pc || {}, g.off || {}, !!g.colSet, g.look || 'shaded']);
  const touched = (g) => Object.keys(g.v || {}).length || Object.keys(g.pc || {}).length || Object.keys(g.off || {}).length || g.colSet || (g.mode && g.mode !== 'colour') || (g.look && g.look !== OPT.style);
  let keptReady = false, keptLoad = null;
  async function loadKept() {   // waits for the browser's sets to be read; anything kept meanwhile goes in front of what was stored (never saved over it)
    try { if (window.ABD_packs && ABD_packs.ready) await ABD_packs.ready; if (window.ABD_packs && ABD_packs.isLocal(SET)) { const p = await ABD_packs.load(SET), old = (p && p.items) || [], ids = new Set(kept.map((k) => k.id));
      kept = [...kept, ...old.filter((k) => !ids.has(k.id))]; } } catch (e) { console.warn('Kept:', e.message); }
    keptReady = true; boxes.forEach((f) => f()); }
  // the recipe book: every recipe ever made, by its Recipe ID (kept even when the item is removed), so an ID makes it again exactly
  const BOOK = 'abdcraft-recipe-book', book = (() => { try { return JSON.parse(localStorage.getItem(BOOK)) || {}; } catch (e) { return {}; } })();
  const toBook = (list) => { let ch = false; list.forEach((k) => { if (k.rid && k.gen && !book[k.rid]) { book[k.rid] = { n: k.n, g: k.gen.src ? { ...k.gen, src: { name: k.gen.src.name, vb: k.gen.src.vb, box: k.gen.src.box, css: k.gen.src.css, body: k.gen.src.body } } : k.gen, t: k.t }; ch = true; } });
    if (ch) { const ks = Object.keys(book); if (ks.length > 20000) ks.sort((a, b) => book[a].t - book[b].t).slice(0, ks.length - 20000).forEach((x) => delete book[x]);
      try { localStorage.setItem(BOOK, JSON.stringify(book)); } catch (e) { /* full: the sheets still carry every recipe */ } } };
  async function saveKept() { kept.forEach((k) => idsOf(k)); toBook(kept); if (!window.ABD_packs) return; if (!keptReady) await keptLoad; await ABD_packs.saveSet({ id: SET, name: 'Generated', src: 'Generate (kept by itself; remove what you don’t want)', made: new Date().toISOString(), items: kept }); boxes.forEach((f) => f()); if (typeof refresh === 'function') try { refresh(); } catch (e) { /* not ready */ } }
  async function keep(g, force) {   // untouched shapes are not kept by themselves (the gallery makes them again any time); ＋ Kept list forces it
    if (g) delete g.kind; if (!g || !FAM()[g.fam] || (!force && !touched(g))) return; const s = sig(g), i = kept.findIndex((x) => x.sig === s);
    if (i >= 0) { kept.unshift(kept.splice(i, 1)[0]); return saveKept(); }
    let a; try { a = ABD_geo.make({ kind: 'deco', ...g }); } catch (e) { return; }
    const n = kept.filter((x) => x.gen && x.gen.fam === g.fam).length + 1;
    kept.unshift({ id: 'k' + Date.now().toString(36), n: `${label(g.fam).replace(/ \(.*/, '')} ${n}`, cat: 'design', vb: a.vb, box: a.vb, css: a.css || '', body: a.body, gen: { kind: 'deco', ...g }, sig: s, t: Date.now() });
    if (kept.length > MAXK) kept.length = MAXK; return saveKept(); }
  let fromPicNow = false;   // a piece opened by “Generate similar” from a picture is kept even untouched
  async function keepDef(d, must) {   // strips, corners and centre pieces: kept when changed (or made from a picture, or ＋ Kept list)
    const g = d && d.art && d.art.gen; if (!g) { fromPicNow = false; return; } const force = fromPicNow || must; fromPicNow = false;
    if (!force && !Object.keys(g.v || {}).length && !g.edited) return;
    const s = JSON.stringify([d.kind, { ...g, src: g.src ? g.src.name + ':' + (g.src.body || '').length : '' }]), i = kept.findIndex((x) => x.sig === s);
    if (i >= 0) { kept.unshift(kept.splice(i, 1)[0]); return saveKept(); }
    const a = d.art; const nm = g.src && /^From one art/.test(d.name) ? `${g.src.name} ${{ seg: 'strip', corner: 'corner', design: 'round' }[d.kind] || ''}`.trim() : d.name;
    kept.unshift({ id: 'k' + Date.now().toString(36), n: nm, cat: d.kind, vb: a.vb, box: a.box || a.vb, css: a.css || '', body: a.body, unit: a.u, for: a.for, gen: g, sig: s, t: Date.now() });
    if (kept.length > MAXK) kept.length = MAXK; return saveKept(); }
  const reopen = (k) => (k.gen.kind === 'deco' || (!k.gen.kind && FAM()[k.gen.fam]) ? openOn(k.gen.fam, k.gen) : ABD_geo.open(k.gen.kind, k.gen));
  async function unkeep(id) { kept = kept.filter((x) => x.id !== id); return saveKept(); }   // no “are you sure”: removing it says you don’t want it
  ctl('@gen.kept', () => { const box = E('div', { class: 'abd-gen', role: 'list', 'aria-label': 'Kept' }); const fill = () => {
      if (!kept.length) { box.replaceChildren(E('div', { class: 'abd-gen-none', title: 'Change a shape in the Shape maker (a slider, Mix, a layer, its colour or look): it is kept here by itself when you close it or pick another shape' }, 'What you make is kept here by itself')); return; }
      box.replaceChildren(...kept.slice(0, kept.length > 24 ? 23 : 24).map((k) => { const b = E('button', { type: 'button', role: 'listitem', title: `${k.n}: open it in the Shape maker (right-click or × to remove; kept in your set “Generated”)`, 'aria-label': k.n, onclick: (e) => { if (e.target.closest('.x')) return; reopen(k); },
          oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); if (typeof menu === 'function') menu(e.clientX, e.clientY, [{ head: k.n }, { label: 'Open it in the Shape maker', act: () => reopen(k) }, { label: 'ℹ How it was made (its recipe)…', act: () => recipesWin([k], `Recipe: ${k.n}`) }, ...((k.gen.kind || 'deco') === 'deco' && window.ABD_maths ? [{ label: '🔬 The maths…', act: () => ABD_maths.open(k.gen) }] : []), ...(k.gen.kind === 'deco' ? [{ label: 'Make more like it…', act: () => openOn(k.gen.fam, { ...k.gen, v: { ...(k.gen.v || {}), seed: Math.round(Math.random() * 200 - 100) } }) }] : []), { sep: 1 }, { label: 'Remove it', act: () => unkeep(k.id) }]); } });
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
  const rndSeed = () => Math.round(Math.random() * 200 - 100), rndAt = (s) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };   // the shape picked for seed s (Surprise me), the same every time
  let toast = null; const say = (txt, ms = 4000) => { if (!toast) { toast = E('div', { role: 'status', style: 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:9600;background:#1f2937;color:#fff;border-radius:8px;padding:8px 14px;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.3)' }); document.body.append(toast); } toast.textContent = txt; clearTimeout(say.t); if (ms) say.t = setTimeout(() => { if (toast) { toast.remove(); toast = null; } }, ms); };
  // a seed's own take on a shape: each slider moved by up to ±30 (of ±100), the same for the same seed; kinds and styles (small whole-number pickers) stay as they are
  const FIXED = ['w', 'edge', 'seed', 'wild'];
  const varyFor = (fam, seed) => { const v = {}; (ABD_geo.settingsOf ? ABD_geo.settingsOf('deco', fam) : []).forEach((s, j) => { const [k, , mn, , mx, , int] = s;
      if (FIXED.includes(k) || (int && mx - mn <= 6)) return; const d = Math.round((rndAt(seed * 31 + j * 7 + 3) * 2 - 1) * 30); if (d) v[k] = d; }); return v; };
  // pictures: plain unless you choose a backing or a wheel (slider positions: Backing 0–7 and Layout 0–6 are whole steps of 100/7 and 100/6)
  const PIC_AS = [['plain', 'None (no sticker border)'], ['sticker', 'Sticker border'], ['coin', 'Coin'], ['tile', 'Tile'], ['seal', 'Seal'], ['tag', 'Tag'], ['burst', 'Starburst'], ['wheel', 'Wheel (others round it)'], ['any', 'Mixed (by the seed)']];
  const BADGE_OF = { plain: 1, sticker: 4, coin: 2, tile: 3, seal: 6, tag: 7, burst: 5, wheel: 1 };
  const picV = (seed) => { const as = OPT.picAs || 'plain', pb = (b) => Math.round(b / 7 * 100), pm = (m) => Math.round(m / 6 * 100);
    if (as === 'any') return { badge: pb(1 + Math.floor(rndAt(seed * 13 + 5) * 7)), mix: pm(rndAt(seed * 17 + 9) < 0.7 ? 1 : 2 + Math.floor(rndAt(seed * 19 + 1) * 5)) };
    return { badge: pb(BADGE_OF[as] || 1), mix: pm(as === 'wheel' ? 5 : 1) }; };
  async function makeMany(fam, n, mix) {   // mix: each piece in a random style (flat, inked, shaded, realistic)   // fam null: any shape or picture (Surprise me: half and half); a list: any of those
    const all = Object.keys(FAM()), shapes = all.filter((id) => !FAM()[id].pic), pics = all.filter((id) => FAM()[id].pic), list = Array.isArray(fam) ? fam : null, ids = shapes, made = [], start = OPT.start ? +OPT.start : 1 + Math.floor(Math.random() * 999999), batch = { start, n, fam: list ? (list.length === 1 ? list[0] : 'pictures') : fam || 'any', look: OPT.style, mode: look, made: new Date().toISOString() };
    for (let i = 0; i < n; i++) { const f = list ? list[Math.floor(rndAt(start + i) * list.length)] : fam || (pics.length && rndAt(start * 3 + i) < 0.5 ? pics[Math.floor(rndAt(start + i * 7) * pics.length)] : ids[Math.floor(rndAt(start + i) * ids.length)]), g = { kind: 'deco', fam: f, seed: start + i, v: { ...varyFor(f, start + i), ...(FAM()[f] && FAM()[f].pic ? picV(start + i) : {}), wild: 30 }, col: '#1d2330', mode: look, look: mix ? ['flat', 'inked', 'shaded', 'real'][Math.floor(rndAt(start * 5 + i * 11) * 4)] : OPT.style };
      let a; try { a = ABD_geo.make(g); } catch (e) { continue; }
      const k = { id: 'k' + Date.now().toString(36) + i.toString(36), n: '', cat: 'design', vb: a.vb, box: a.vb, css: a.css || '', body: a.body, gen: g, sig: sig(g), t: Date.now(), batch }; made.push(k);
      if (i % 10 === 9) { say(`Making ${i + 1} of ${n}…`, 0); await new Promise((r) => setTimeout(r)); } }
    const cnt = {}; kept.forEach((x) => { const f = x.gen && x.gen.fam; if (f) cnt[f] = (cnt[f] || 0) + 1; });
    made.forEach((k) => { const f = k.gen.fam; cnt[f] = (cnt[f] || 0) + 1; k.n = `${label(f).replace(/ \(.*/, '')} ${cnt[f]}`; });
    kept = [...made, ...kept]; /* the batch in seed order, at the front */ if (kept.length > MAXK) kept.length = MAXK; await saveKept(); say(`✓ ${made.length} made and kept`); keptWin(made.map((k) => k.id)); }
  const similar = (f) => (OPT.n > 1 ? makeMany(f, OPT.n) : openOn(f, { v: { seed: rndSeed(), wild: 30 } }));

  // ---------------------------------------------------------------- the Kept window: all of them, a sheet of SVG, ClipArtCraft
  const svgOfK = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${k.vb.join(' ')}" width="100%" height="100%">${k.css ? `<style>${k.css}</style>` : ''}${k.body}</svg>`;
  const escX = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // ---------------------------------------------------------------- fingerprints: where each piece came from and how
  // Recipe ID = SHA-256 of the recipe (shape, settings, seed, randomness, style, colours, layers, source picture): how it is made.
  // Art ID = SHA-256 of the drawing itself: exactly this picture (the same recipe can draw a little differently when the formulas improve).
  // Our own SHA-256: the browser’s crypto.subtle only works on https pages, and the server is plain http.
  const sha256 = (() => { const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
    return (str) => { const m = new TextEncoder().encode(str), l = m.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n); b.set(m); b[l] = 0x80; const dv = new DataView(b.buffer); dv.setUint32(n - 4, l * 8 >>> 0); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
      const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64), ro = (x, r) => (x >>> r) | (x << (32 - r));
      for (let o = 0; o < n; o += 64) { for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (ro(a, 7) ^ ro(a, 18) ^ (a >>> 3)) + w[i - 7] + (ro(c, 17) ^ ro(c, 19) ^ (c >>> 10))) >>> 0; }
        let [A, B, C, D, E2, F, G, Hh] = H; for (let i = 0; i < 64; i++) { const t1 = (Hh + (ro(E2, 6) ^ ro(E2, 11) ^ ro(E2, 25)) + ((E2 & F) ^ (~E2 & G)) + K[i] + w[i]) >>> 0, t2 = ((ro(A, 2) ^ ro(A, 13) ^ ro(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) >>> 0; Hh = G; G = F; F = E2; E2 = (D + t1) >>> 0; D = C; C = B; B = A; A = (t1 + t2) >>> 0; }
        H[0] += A; H[1] += B; H[2] += C; H[3] += D; H[4] += E2; H[5] += F; H[6] += G; H[7] += Hh; }
      return [...H].map((x) => x.toString(16).padStart(8, '0')).join(''); }; })();
  const canon = (o) => (Array.isArray(o) ? '[' + o.map(canon).join(',') + ']' : o && typeof o === 'object' ? '{' + Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}' : JSON.stringify(o));
  const recipeOf = (k) => { const g = { ...(k.gen || {}) }; if (g.src) g.src = { name: g.src.name, art: sha256(g.src.body || '').slice(0, 16) }; delete g.edited; return { app: 'ABDCraft', kind: g.kind || 'deco', ...g }; };
  const idsOf = (k) => { if (!k.rid) { k.rid = sha256(canon(recipeOf(k))); k.aid = sha256((k.css || '') + k.body); } return k; };   // stored with the item once made
  const short = (h) => h.slice(0, 10);
  // the recipe code: short, readable, and it IS the recipe (a printed sheet alone is enough to make the piece again)
  //   ABD1:rose:1234:l=shaded;wild=30;petals=20;pc=outer.c0392b~core.f1c40f;off=leaves
  const LOOKS = ['flat', 'inked', 'shaded', 'real'], MODES = { bw: 'bw', one: 'one' };
  function codeOf(g) { if (!g || g.src || (g.kind && g.kind !== 'deco')) return ''; const p = [];
    p.push('l=' + (MODES[g.mode] || g.look || 'shaded')); Object.entries(g.v || {}).sort().forEach(([k, v]) => p.push(`${k}=${v}`));
    if (g.colSet && g.col) p.push('c=' + g.col.replace('#', '')); const pc = Object.entries(g.pc || {}); if (pc.length) p.push('pc=' + pc.map(([k, v]) => k + '.' + String(v).replace('#', '')).join('~'));
    const off = Object.entries(g.off || {}).filter(([, v]) => v != null); if (off.length) p.push('off=' + off.map(([k, v]) => (v ? '' : '!') + k).join('~'));
    return `ABD1:${g.fam}:${g.seed || 0}:${p.join(';')}`; }
  function fromCode(s) { const m = String(s).trim().match(/^ABD1:([a-z0-9]+):(\d+):(.*)$/i); if (!m) return null; const g = { kind: 'deco', fam: m[1], v: {}, col: '#1d2330', mode: 'colour', look: 'shaded' }; if (+m[2]) g.seed = +m[2];
    m[3].split(';').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); if (k === 'l') { if (MODES[v]) g.mode = v; else g.look = v; } else if (k === 'c') { g.col = '#' + v; g.colSet = true; }
      else if (k === 'pc') g.pc = Object.fromEntries(v.split('~').map((x) => { const [a, b] = x.split('.'); return [a, '#' + b]; }));
      else if (k === 'off') g.off = Object.fromEntries(v.split('~').map((x) => (x[0] === '!' ? [x.slice(1), false] : [x, true])));
      else g.v[k] = +v; }); return g; }
  const settings = (g) => Object.entries(g.v || {}).filter(([n]) => n !== 'seed' && n !== 'wild').map(([n, v]) => `${n} ${v > 0 ? '+' : ''}${v}`).join(', ');
  const refLines = (k, i) => { idsOf(k); const g = k.gen || {}, c = codeOf(g); return [`${i + 1}. ${k.n}`, `ID ${short(k.rid)}`, c || `${g.kind || ''} ${g.fam || ''}${g.src ? ' · from ' + g.src.name : ''} (recipe in the file)`]; };
  function sheet(list, lab) {   // one SVG: a grid, each cell its art and its label; the full recipes ride inside (metadata), so a sheet brings its items back
    list.forEach(idsOf); const ref = lab === 'ref', n = list.length, FT = 46, cols = Math.max(1, Math.ceil(Math.sqrt(n * (ref ? 1.6 : 1.3)))), C = 240, P = 20, RL = ref ? list.map((k, i) => wrapRef(refLines(k, i))) : null, TH = lab === 'none' ? 0 : ref ? 14 + 15 * Math.max(...RL.map((L) => L.length)) : 30, rows = Math.ceil(n / cols), W = cols * C, H = rows * (C + TH) + FT;
    const cells = list.map((k, i) => { const x = (i % cols) * C, y = Math.floor(i / cols) * (C + TH), L = ref ? RL[i] : [lab === 'numbers' ? String(i + 1) : lab === 'both' ? `${i + 1}. ${k.n}` : k.n];
      return `<g id="abd-${short(k.rid)}" data-recipe-id="${k.rid}" data-art-id="${k.aid}"><svg x="${x + P}" y="${y + P}" width="${C - 2 * P}" height="${C - 2 * P}" viewBox="${k.vb.join(' ')}">${k.css ? `<style>${k.css}</style>` : ''}${k.body}</svg>`
        + (TH ? L.map((s, j) => `<text x="${x + C / 2}" y="${y + C + 6 + j * (ref ? 15 : 0)}" text-anchor="middle" font-family="${ref && j ? 'Consolas, monospace' : 'Arial, sans-serif'}" font-size="${ref ? (j ? 10.5 : 15) : 17}" fill="${j ? '#555' : '#222'}">${escX(ref ? s : s.length > 38 ? s.slice(0, 37) + '…' : s)}</text>`).join('') : '') + '</g>'; }).join('\n');
    const layout = { lab, cols, cell: C }, sid = sheetIdOf(list.map((k) => k.rid), layout), batches = [...new Map(list.filter((k) => k.batch).map((k) => [k.batch.start + ':' + k.batch.made, k.batch])).values()];
    const foot = `Sheet ID ${short(sid)} · ${n} item${n === 1 ? '' : 's'} · ${new Date().toISOString().slice(0, 10)}${batches.length ? ' · ' + batches.slice(0, 3).map((b) => `${b.fam === 'any' ? 'any shape' : b.fam} ×${b.n} from seed ${b.start} (${b.mode !== 'colour' ? b.mode : b.look})`).join('; ') : ''} · ABDCraft`;
    const meta = { format: 'abdcraft-sheet', v: 1, sheetId: sid, layout, batches, engine: 'abd-geo 2026-12-20', made: new Date().toISOString(), items: list.map((k, i) => ({ no: i + 1, name: k.n, recipeId: k.rid, artId: k.aid, code: codeOf(k.gen) || undefined, cat: k.cat, unit: k.unit, for: k.for, batch: k.batch, recipe: k.gen })) };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><metadata id="abd-recipes"><![CDATA[${JSON.stringify(meta).replace(/]]>/g, ']]]]><![CDATA[>')}]]></metadata><rect width="${W}" height="${H}" fill="#fff"/>\n${cells}\n<text x="14" y="${H - 16}" font-family="Consolas, monospace" font-size="13" fill="#444" data-sheet-id="${sid}">${escX(foot)}</text>\n</svg>`; }
  async function sheetPic(s, t) {   // a sheet as PNG or JPG: up to 4800 px on its longer side, on white
    const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = m ? +m[1] : 1000, h = m ? +m[2] : 1000, k = Math.min(4, 4800 / Math.max(w, h)), url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
    try { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise((r) => c.toBlob(r, t === 'jpg' ? 'image/jpeg' : 'image/png', 0.92)); return new Uint8Array(await b.arrayBuffer()); } finally { URL.revokeObjectURL(url); } }
  const sheetIdOf = (rids, layout) => sha256(canon({ items: rids, layout }));   // the whole sheet: which recipes, in which order, laid out how
  const wrapRef = (L) => L.flatMap((s, j) => (j < 2 || s.length <= 36 ? [s] : (s.match(/.{1,40}(;|$)|.{1,40}/g) || [s])));
  async function fromSheet(file) {   // a sheet made here: every item back into Kept, drawn again from its recipe (or as drawn, if its shape is gone)
    const txt = await file.text(), m = txt.match(/<metadata id="abd-recipes"><!\[CDATA\[([\s\S]*?)\]\]><\/metadata>/); if (!m) return 'That SVG has no ABDCraft recipes in it.';
    let meta; try { meta = JSON.parse(m[1].replace(/]]]]><!\[CDATA\[>/g, ']]>')); } catch (e) { return 'The recipes in that sheet could not be read.'; }
    const check = meta.sheetId && meta.layout ? sheetIdOf((meta.items || []).map((x) => x.recipeId), meta.layout) === meta.sheetId : null;
    const doc = new DOMParser().parseFromString(txt.replace(/^<\?xml[^>]*>\s*/, ''), 'image/svg+xml'); let back = 0, same = 0; const got = [];
    for (const it of meta.items || []) { if (kept.some((k) => k.rid === it.recipeId)) { same++; continue; }
      if (!it.art) { const cell = doc.getElementById('abd-' + short(it.recipeId || '')), sv = cell && cell.querySelector('svg'); if (sv) it.art = { vb: (sv.getAttribute('viewBox') || '0 0 200 200').split(/[\s,]+/).map(Number), body: sv.innerHTML, css: '' }; }
      const k = itemFromRecipe(it, back); if (!k) continue; got.push(k); back++; }
    kept = [...got, ...kept]; /* in the sheet’s order, at the front */
    if (kept.length > MAXK) kept.length = MAXK; await saveKept();
    const dr = kept.slice(0, back).filter((k) => k.drift).length;
    return `${check === true ? `Sheet ID ${short(meta.sheetId)} ✓ matches. ` : check === false ? 'Sheet ID does NOT match its contents (changed by hand?). ' : ''}✓ ${back} brought back from the sheet${same ? `, ${same} were here already` : ''}${dr ? `; ${dr} draw a little differently now (newer formulas): same recipe, new Art ID` : ''}.`; }
  // ---------------------------------------------------------------- recipes: see how each piece was made, save, copy, and enter them again (one or many)
  const recipeItem = (k, i) => { idsOf(k); const code = codeOf(k.gen || {}), r = recipeOf(k);
    return { no: i + 1, name: k.n, recipeId: k.rid, artId: k.aid, code: code || undefined, cat: k.cat, unit: k.unit, for: k.for, batch: k.batch, recipe: k.gen && k.gen.src ? { ...k.gen, src: { name: k.gen.src.name, vb: k.gen.src.vb, box: k.gen.src.box, css: k.gen.src.css, body: k.gen.src.body } } : k.gen, art: code ? undefined : { vb: k.vb, box: k.box, css: k.css || '', body: k.body }, kind: r.kind }; };
  const listIdOf = (L) => sha256(canon(L.map((k) => idsOf(k).rid)));
  const recipesFile = (L) => JSON.stringify({ format: 'abdcraft-recipes', v: 1, listId: listIdOf(L), engine: 'abd-geo 2026-12-20', made: new Date().toISOString(), count: L.length, items: L.map(recipeItem) }, null, 1);
  const recipesText = (L) => [`# ABDCraft recipes · ${L.length} item${L.length === 1 ? '' : 's'} · List ID ${short(listIdOf(L))} · ${new Date().toISOString().slice(0, 10)}`, '# one per line: number. name | ID | recipe code (pieces without a code need the .json recipe file)',
    ...L.map((k, i) => { idsOf(k); const c = codeOf(k.gen || {}); return `${i + 1}. ${k.n} | ID ${short(k.rid)} | ${c || `(${(k.gen && k.gen.kind) || k.cat} ${(k.gen && k.gen.fam) || ''}: recipe in the .json file)`}`; })].join('\n');
  function itemFromRecipe(it, n) {   // one entry of a recipe file or sheet: drawn again from its recipe (or as drawn, if its shape is gone here)
    const g = it.recipe || {}; let a = null;
    if ((g.kind === 'deco' || !g.kind) && FAM()[g.fam]) try { a = ABD_geo.make({ kind: 'deco', ...g }); } catch (e) { a = null; }
    if (!a && it.art && it.art.body) a = it.art; if (!a) return null;
    const k = { id: 'k' + Date.now().toString(36) + n.toString(36), n: it.name || label(g.fam || '') || 'Piece', cat: it.cat || 'design', vb: a.vb, box: a.box || a.vb, css: a.css || '', body: a.body, unit: it.unit, for: it.for, gen: g, sig: sig(g), t: Date.now(), batch: it.batch };
    idsOf(k); k.drift = !!(it.artId && k.aid !== it.artId); return k; }
  async function enterRecipes(txt) {   // a recipe file (.json), or lines with recipe codes and/or IDs: every one into Kept (already kept ones are found, not doubled)
    txt = String(txt || '').trim(); if (!txt) return { msg: 'Nothing to enter.', ids: [] }; const out = [], miss = [], add = []; let n = 0, here = 0;
    const take = (k) => { const had = kept.find((x) => x.rid === k.rid) || add.find((x) => x.rid === k.rid); if (had) { here++; if (!out.includes(had)) out.push(had); } else { out.push(k); add.push(k); } };
    if (txt[0] === '{') { let f; try { f = JSON.parse(txt); } catch (e) { return { msg: 'That recipe file could not be read.', ids: [] }; }
      for (const it of f.items || []) { const k = itemFromRecipe(it, n++); if (k) take(k); else miss.push(it.name || it.recipeId); } }
    else for (const line of txt.split(/\r?\n/)) { const s = line.trim(); if (!s || s[0] === '#') continue;
      const cm = s.match(/ABD1:\S+/), nm = (s.match(/^\d+\.\s*([^|]+?)\s*\|/) || [])[1]; let g = cm ? fromCode(cm[0]) : null, name = nm;
      if (!g) { const im = s.match(/\bID\s+([0-9a-f]{6,64})\b/i) || s.match(/^([0-9a-f]{6,64})$/i); const h = im && im[1].toLowerCase(), hit = h ? Object.keys(book).filter((r) => r.startsWith(h)) : [];
        if (hit.length === 1) { g = JSON.parse(JSON.stringify(book[hit[0]].g)); name = name || book[hit[0]].n; } else { miss.push(s.slice(0, 40)); continue; } }
      const k = itemFromRecipe({ recipe: g, name }, n++); if (k) take(k); else miss.push(s.slice(0, 40)); }
    kept = [...add, ...kept]; /* in the order entered, at the front */ if (kept.length > MAXK) kept.length = MAXK; await saveKept();
    return { msg: `✓ ${out.length} entered${here ? ` (${here} were kept already)` : ''}${miss.length ? `; ${miss.length} not found: ${miss.slice(0, 3).join(' · ')}${miss.length > 3 ? '…' : ''}` : ''}.`, ids: out.map((k) => k.id), drift: out.filter((k) => k.drift).length }; }
  function recipesWin(L, title) {   // view, copy, save, load and enter recipes; opens over the Kept window
    document.querySelector('.abd-rw-bg')?.remove(); const bg = E('div', { class: 'abd-rw-bg', style: 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9100;display:flex;align-items:center;justify-content:center' });
    const win = E('div', { role: 'dialog', 'aria-label': 'Recipes', style: 'background:#fff;border-radius:10px;width:min(980px,96vw);height:min(720px,92vh);display:flex;flex-direction:column;font:13px system-ui;box-shadow:0 18px 50px rgba(0,0,0,.35)' });
    const info = E('div', { style: 'padding:4px 12px;color:#555;font-size:12px;min-height:16px' }), cards = E('div', { style: 'flex:1;overflow:auto;padding:8px 12px;display:flex;flex-direction:column;gap:6px;background:#f6f7fb;min-height:120px' });
    const ta = E('textarea', { spellcheck: false, 'aria-label': 'Recipes as text', title: 'The recipes as text: copy them out, or paste recipe lines, recipe codes (ABD1:…), IDs or a whole .json recipe file here, then Enter these', style: 'height:150px;margin:0 12px 8px;font:11.5px Consolas,monospace;resize:vertical;border:1px solid #cbd2e1;border-radius:6px;padding:6px' });
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const show = (list) => { L = list; ta.value = recipesText(L); info.textContent = `${L.length} item${L.length === 1 ? '' : 's'} · List ID ${short(listIdOf(L))} (the same pieces in the same order always give the same List ID)`;
      cards.replaceChildren(...L.slice(0, 300).map((k, i) => { const it = recipeItem(k, i), g = k.gen || {}, sl = Object.entries(g.v || {}).filter(([, v]) => v).map(([a, v]) => `${a} ${v > 0 ? '+' : ''}${v}`).join(' · ');
        const c = E('div', { style: 'display:grid;grid-template-columns:64px 1fr;gap:10px;background:#fff;border:1px solid #e3e6ee;border-radius:8px;padding:6px 8px;content-visibility:auto;contain-intrinsic-size:auto 90px' }), pic = E('div', { style: 'width:64px;height:64px' }); pic.innerHTML = svgOfK(k);
        c.append(pic, E('div', { style: 'min-width:0;font-size:12px;line-height:1.5' })); c.lastChild.innerHTML = `<b>${i + 1}. ${esc(k.n)}</b> <span style="color:#777">${esc(it.kind)}${g.fam ? ' · ' + esc(g.fam) : ''}${g.seed ? ' · seed ' + g.seed : ''}${g.mode && g.mode !== 'colour' ? ' · ' + esc(g.mode) : g.look ? ' · ' + esc(g.look) : ''}${k.batch ? ` · batch from seed ${esc(k.batch.start)}` : ''}${k.drift ? ' · <span style="color:#b45309">draws a little differently now</span>' : ''}</span><br>
          <span style="color:#6b7280">Recipe ID</span> <code style="font:11px Consolas,monospace;color:#5b21b6;word-break:break-all">${k.rid}</code><br><span style="color:#6b7280">Art ID</span> <code style="font:11px Consolas,monospace;color:#555;word-break:break-all">${k.aid}</code><br>
          ${it.code ? `<span style="color:#6b7280">Code</span> <code style="font:11px Consolas,monospace;word-break:break-all">${esc(it.code)}</code>` : `<span style="color:#6b7280">Settings</span> ${esc(sl || 'all normal')}${g.src ? ` · from the art “${esc(g.src.name)}”` : ''} <span style="color:#999">(full recipe in the .json file)</span>`}`; return c; }),
        ...(L.length > 300 ? [E('div', { style: 'color:#777;text-align:center' }, `…and ${L.length - 300} more (all are in the text and the files)`)] : [])); };
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const btn = (l, t, f, pri) => E('button', { class: 'btn' + (pri ? ' pri' : ''), type: 'button', title: t, onclick: f }, l);
    const save = (txt, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const enter = async (sheetToo) => { const r = await enterRecipes(ta.value); info.textContent = r.msg; if (!r.ids.length) return; const list = r.ids.map((id) => kept.find((k) => k.id === id)).filter(Boolean); show(list); info.textContent = r.msg;
      if (sheetToo) download(sheet(list, OPT.lab), `abd-sheet-${list.length}-${sha256(list.map((k) => k.rid).join()).slice(0, 8)}.svg`); keptWin(r.ids, true); document.body.append(bg); };
    win.append(E('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee;flex-wrap:wrap' }, E('b', {}, title || 'Recipes'), E('span', { style: 'flex:1' }),
        btn('Copy', 'Copy the recipes as text (one line each: number, name, ID, recipe code)', () => { navigator.clipboard && navigator.clipboard.writeText(ta.value).then(() => { info.textContent = '✓ Copied'; }, () => { ta.select(); }); }),
        btn('Save recipe file', 'Save every recipe in full as a .json file (it also carries the drawing of pieces that have no short code): Load it later to get the same pieces back', () => save(recipesFile(L), `abd-recipes-${L.length}-${short(listIdOf(L))}.json`, 'application/json')),
        btn('Save as text', 'Save the text lines as a .txt file', () => save(ta.value, `abd-recipes-${L.length}-${short(listIdOf(L))}.txt`, 'text/plain')),
        btn('Load…', 'Load a recipe file (.json or .txt) or a sheet (.svg made here) into the box below, to look at it and enter it', () => { const f = E('input', { type: 'file', accept: '.json,.txt,.svg,application/json,text/plain,image/svg+xml' }); f.onchange = async () => { const file = f.files[0]; if (!file) return; const s = await file.text();
          if (/<svg/i.test(s.slice(0, 2000))) { const m = s.match(/<metadata id="abd-recipes"><!\[CDATA\[([\s\S]*?)\]\]><\/metadata>/); if (!m) { info.textContent = 'That SVG has no ABDCraft recipes in it.'; return; } try { const meta = JSON.parse(m[1]); const got = (meta.items || []).map((it, i) => itemFromRecipe(it, i)).filter(Boolean); ta.value = JSON.stringify({ format: 'abdcraft-recipes', v: 1, items: got.map(recipeItem) }); info.textContent = `${file.name}: ${got.length} recipes from the sheet — Enter these to put them in Kept.`; } catch (e) { info.textContent = 'The recipes in that sheet could not be read.'; } return; }
          ta.value = s; info.textContent = `${file.name} loaded below — Enter these to put them in Kept.`; }; f.click(); }),
        btn('Enter these', 'Make every recipe in the box (codes, IDs or a recipe file) and put them in Kept, shown as one group to pick from', () => enter(false), 1),
        btn('Enter + sheet', 'Enter them and save one SVG sheet of exactly these (labels as chosen in Kept)', () => enter(true)),
        btn('Close', 'Close (Esc)', close)), info, cards, E('div', { style: 'padding:6px 12px 2px;font-size:11.5px;color:#555' }, 'As text — copy out, or paste recipe lines, codes (ABD1:…), IDs or a .json recipe file, then Enter these:'), ta);
    bg.append(win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg); show(L); }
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
    const grid = E('div', { class: 'abd-kw-grid', style: 'flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;padding:12px;align-content:start;background:#f6f7fb' }), info = E('span', { style: 'flex:1 1 100%;order:9;color:#555;font-size:12px' });
    const list = () => (show === 'batch' ? kept.filter((k) => only.includes(k.id)) : kept), picked = new Set(), sel = () => { const L = list(); return picked.size ? L.filter((k) => picked.has(k.id)) : L; };
    const paint = () => { const L = list(); picked.forEach((id) => { if (!L.some((k) => k.id === id)) picked.delete(id); }); info.textContent = `${picked.size ? `${picked.size} of ` : ''}${L.length} ${show === 'batch' ? 'just made' : 'kept'}${picked.size ? ' picked: the buttons use the picked ones' : ' (tick some to use only those)'}${L.filter((k) => k.sent).length ? ` · ${L.filter((k) => k.sent).length} on ClipArtCraft` : ''}`;
      grid.replaceChildren(...L.map((k, i) => { const c = E('div', { title: `${k.n}: click to open it in the Shape maker (every layer still changeable)`, style: `position:relative;background:#fff;border:${picked.has(k.id) ? '2px solid #7c3aed' : '1px solid #d9dde7'};border-radius:8px;padding:6px;cursor:pointer;text-align:center;content-visibility:auto;contain-intrinsic-size:auto 150px`, onclick: (e) => { if (e.target.closest('.x,.pk')) return; close(); reopen(k); } });
        c.append(E('input', { type: 'checkbox', class: 'pk', title: 'Pick it (for a sheet, sending or removing only the picked ones)', checked: picked.has(k.id) || null, style: 'position:absolute;top:5px;left:5px;width:16px;height:16px;cursor:pointer', onchange: (e) => { if (e.target.checked) picked.add(k.id); else picked.delete(k.id); paint(); } }));
        const pic = E('div', { style: 'aspect-ratio:1' }); pic.innerHTML = svgOfK(k);
        idsOf(k); c.append(pic, E('div', { style: 'font-size:11px;color:#444;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, `${i + 1}. ${k.n}${k.sent ? ' ☁' : ''}`),
          E('div', { class: 'kid', title: `Recipe ID (how it is made): ${k.rid}\nArt ID (this exact picture): ${k.aid}\nClick: copy both`, style: 'font:10px Consolas,monospace;color:#7c3aed', onclick: (e) => { e.stopPropagation(); navigator.clipboard && navigator.clipboard.writeText(`Recipe ID ${k.rid}\nArt ID ${k.aid}`).then(() => { e.target.textContent = 'copied'; setTimeout(() => { e.target.textContent = short(k.rid); }, 1200); }, () => {}); } }, short(k.rid)),
          E('span', { class: 'x', title: 'How it was made: its recipe (view, copy, save)', style: 'position:absolute;top:3px;right:22px;color:#7c3aed;font-size:13px', onclick: (e) => { e.stopPropagation(); recipesWin([k], `Recipe: ${k.n}`); } }, 'ℹ'),
          E('span', { class: 'x', title: 'Remove it (no asking)', style: 'position:absolute;top:3px;right:5px;color:#999;font-size:15px', onclick: async (e) => { e.stopPropagation(); await unkeep(k.id); paint(); } }, '×')); return c; })); };
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const btn = (l, t, f, pri) => E('button', { class: 'btn' + (pri ? ' pri' : ''), type: 'button', title: t, onclick: f }, l);
    const labSel = E('select', { style: 'flex:none', title: 'Under each picture on the sheet: its name, its number, both, nothing, or Reference (number, name, Recipe ID, shape, seed, randomness, style and settings). Every sheet also carries the full recipes inside it, so Open a sheet brings the items back', onchange: (e) => { OPT.lab = e.target.value; keepOpt(); } }, ...[['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Numbers and names'], ['ref', 'Reference (ID, seed, recipe)'], ['none', 'No labels']].map(([v, l]) => E('option', { value: v, selected: OPT.lab === v }, l)));
    const which = E('select', { style: 'flex:none', title: 'Show what was just made, or everything kept', onchange: (e) => { show = e.target.value; paint(); } }, ...(only && only.length ? [E('option', { value: 'batch' }, 'Just made')] : []), E('option', { value: 'all', selected: show === 'all' }, 'Everything kept'));
    win.append(E('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee;flex-wrap:wrap' }, E('b', {}, 'Kept'), which, info,
        labSel, fmtBoxes(), btn('📄 Make sheet', 'Look at a sheet of the ticked ones (or all shown) first, then save it', () => makeSheet(sel(), 'Sheet of the Kept list')),
        btn('⬇ Save sheet', 'One sheet of the ticked ones (or all shown), labelled as chosen: SVG (with every recipe inside it) and the formats ticked', async () => { const L = sel(); if (!L.length) return; await saveKept(); const d = await saveSheet(L); say(`✓ Sheet saved: ${d.join(', ')}`); }),
        btn('📦 Make pack…', 'A ZIP for sale of the ticked ones (or all shown): SVG masters, transparent PNGs, JPGs, a details file for each, a preview sheet, the recipes', () => { if (window.ABD_pack) ABD_pack.open(sel()); }, 1),
        btn('📋 Recipes…', 'How each of these was made (the ticked ones, or all shown): look, copy, save as a file; or load and enter recipes to get pieces back for a new sheet', () => recipesWin(sel(), `Recipes: ${picked.size ? 'the ticked ones' : show === 'batch' ? 'just made' : 'everything kept'}`)),
        btn('Make again…', 'Make a piece again exactly: paste its Recipe ID (from the recipe book) or its recipe code (ABD1:…, printed on Reference sheets)', async () => { const q = prompt('Recipe ID or recipe code (ABD1:…):', ''); if (q) { info.textContent = await again(q); show = 'all'; which.value = 'all'; paint(); } }),
        btn('Open a sheet…', 'Bring the items of a sheet made here back into Kept (drawn again from the recipes inside it)', () => { const f = E('input', { type: 'file', accept: '.svg,image/svg+xml' }); f.onchange = async () => { if (!f.files[0]) return; info.textContent = await fromSheet(f.files[0]); show = 'all'; which.value = 'all'; paint(); }; f.click(); }),
        btn('☁ Send to ClipArtCraft', 'Send these to the shared clip-art library (each with its recipe, so it opens here again with its layers); ones already sent are skipped', () => sync(sel(), (s) => { info.textContent = s; })),
        btn('Pick all', 'Tick every one shown', () => { list().forEach((k) => picked.add(k.id)); paint(); }), btn('Pick none', 'Untick all (the buttons then use every one shown)', () => { picked.clear(); paint(); }),
        btn('Remove these', 'Remove the picked ones (or all shown when none are picked) from Kept (no asking)', async () => { const ids = new Set(sel().map((k) => k.id)); picked.clear(); kept = kept.filter((k) => !ids.has(k.id)); await saveKept(); paint(); }),
        btn('Close', 'Close (Esc)', () => close())), grid);
    bg.append(win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg); paint(); }

  async function again(q) {   // a Recipe ID (or its first 6+ characters) from the recipe book, or a recipe code
    q = String(q || '').trim(); if (!q) return ''; let g = fromCode(q), name = '';
    if (!g) { const h = q.replace(/^(recipe )?id\s*/i, '').toLowerCase(); if (h.length < 6) return 'Give at least 6 characters of the ID.'; const hit = Object.keys(book).filter((r) => r.startsWith(h));
      if (!hit.length) return `No recipe with ID ${h} in this browser’s recipe book (open the sheet it is on instead).`; if (hit.length > 1) return `${hit.length} recipes start with ${h}: give more of the ID.`; g = JSON.parse(JSON.stringify(book[hit[0]].g)); name = book[hit[0]].n; }
    if (!FAM()[g.fam] && (g.kind === 'deco' || !g.kind)) return `This browser has no shape “${g.fam}”.`;
    if (g.kind && g.kind !== 'deco') { ABD_geo.open(g.kind, g); return 'Opened in the Shape maker.'; }
    let a; try { a = ABD_geo.make({ kind: 'deco', ...g }); } catch (e) { return 'It could not be drawn: ' + e.message; }
    const k = { id: 'k' + Date.now().toString(36), n: name || `${label(g.fam).replace(/ \(.*/, '')} (again)`, cat: 'design', vb: a.vb, box: a.vb, css: a.css || '', body: a.body, gen: g, sig: sig(g), t: Date.now() }; idsOf(k);
    const had = kept.find((x) => x.rid === k.rid); if (had) return `Already kept: ${had.n} (ID ${short(k.rid)}).`;
    kept.unshift(k); await saveKept(); return `✓ Made again: ${k.n} · ID ${short(k.rid)}`; }
  // ---------------------------------------------------------------- saving: SVG always (the master), PNG / JPG / WebP as ticked in the Save as boxes (one setting, every window)
  const FMT = [['png', 'PNG', 'PNG: a picture with a see-through background'], ['jpg', 'JPG', 'JPG: a picture on white (photos, most printers and shops)'], ['webp', 'WebP', 'WebP: a small picture for web pages (see-through)']];
  if (!OPT.fmts) OPT.fmts = { png: true, jpg: false, webp: false };
  function fmtBoxes() { const lb = (t, ...k) => E('label', { title: t, style: 'display:inline-flex;gap:3px;align-items:center;cursor:pointer' }, ...k);
    return E('span', { class: 'abd-fmts', title: 'What to save: SVG always (the master: every detail, any size), and PNG, JPG or WebP as ticked', style: 'display:inline-flex;gap:8px;align-items:center;font:12px system-ui;white-space:nowrap;flex-wrap:wrap' }, E('span', { style: 'color:#5b6275' }, 'Save as'),
      lb('SVG: the vector master, always saved (every detail, any size)', E('input', { type: 'checkbox', checked: true, disabled: true, style: 'margin:0' }), 'SVG'),
      ...FMT.map(([k, l, t]) => lb(t, E('input', { type: 'checkbox', 'data-fmt': k, checked: OPT.fmts[k] ? true : null, style: 'margin:0', onchange: (e) => { OPT.fmts[k] = e.target.checked; keepOpt(); document.querySelectorAll(`[data-fmt="${k}"]`).forEach((x) => { x.checked = e.target.checked; }); } }), l))); }
  async function rasterOf(svg, t, maxPx, white) {   // an SVG as PNG / JPG / WebP, maxPx on its longer side (JPG always on white)
    const m = svg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/), w = m ? +m[1] : 1000, h = m ? +m[2] : 1000, k = maxPx / Math.max(w, h), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d');
      if (white || t === 'jpg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((r) => c.toBlob(r, t === 'jpg' ? 'image/jpeg' : t === 'webp' ? 'image/webp' : 'image/png', 0.92)); } finally { URL.revokeObjectURL(url); } }
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const safeName = (s) => String(s || 'art').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'art';
  async function saveAll(svg, name, maxPx, white) { dl(new Blob([svg], { type: 'image/svg+xml' }), name + '.svg'); const done = ['SVG'];
    for (const [k, l] of FMT) if (OPT.fmts[k]) { const b = await rasterOf(svg, k, maxPx, white); if (b) { dl(b, `${name}.${k}`); done.push(l); } } return done; }
  const itemOf = (a, n, gen) => ({ id: 't' + Math.random().toString(36).slice(2, 8), n, cat: 'design', vb: [].concat(a.vb), box: [].concat(a.vb), css: a.css || '', body: a.body, gen: gen || null, sig: gen ? sig(gen) : '', t: Date.now() });
  async function saveSheet(items) { const L = items.map(idsOf); if (!L.length) return []; const s = sheet(L, OPT.lab); return saveAll(s, `abd-sheet-${L.length}-${sha256(L.map((k) => k.rid).join()).slice(0, 8)}`, 4800, true); }
  async function savePiece(a, name) {   // one piece: the SVG at 2400 px (whole pixels per unit) and the ticked pictures
    const v = String([].concat(a.vb).join(' ')).trim().split(/[\s,]+/).map(Number), sc = 2400 / Math.max(v[2] || 200, v[3] || 200);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.join(' ')}" width="${Math.round((v[2] || 200) * sc)}" height="${Math.round((v[3] || 200) * sc)}">${a.css ? `<style>${a.css}</style>` : ''}${a.body}</svg>`;
    return saveAll(svg, safeName(name), 2400, false); }
  function makeSheet(items, title) {   // a sheet to look at first: labels, Save as boxes, Save sheet
    const L = items.map(idsOf); if (!L.length) { say('Nothing to put on a sheet yet'); return; }
    const bg = E('div', { style: 'position:fixed;inset:0;z-index:2147482000;background:rgba(15,18,30,.55);display:grid;place-items:center;padding:16px' }), shut = () => bg.remove();
    const view = E('div', { style: 'flex:1;min-height:0;overflow:auto;background:#eef0f5;border-radius:8px;padding:10px;display:grid;place-items:start center' });
    const paint = () => { view.innerHTML = `<img alt="The sheet" style="max-width:100%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheet(L, OPT.lab))}">`; };
    const lab = E('select', { title: 'Under each picture: its name, its number, both, nothing, or Reference (number, name, Recipe ID, recipe)', onchange: (e) => { OPT.lab = e.target.value; keepOpt(); paint(); } }, ...[['names', 'Names'], ['numbers', 'Numbers'], ['both', 'Numbers and names'], ['none', 'No labels'], ['ref', 'Reference']].map(([v, l]) => E('option', { value: v, selected: OPT.lab === v || null }, l)));
    const info = E('span', { style: 'flex:1;color:#4b5563;font-size:12px' }, `${L.length} on the sheet`);
    const save = E('button', { class: 'btn pri', type: 'button', title: 'Save this sheet: SVG (with every recipe inside it) and the formats ticked', onclick: async () => { save.disabled = true; const d = await saveSheet(L); save.disabled = false; info.textContent = `✓ Saved: ${d.join(', ')}`; } }, '⬇ Save sheet');
    bg.append(E('div', { role: 'dialog', 'aria-label': 'Sheet', style: 'width:min(1100px,100%);height:min(820px,100%);background:#fff;border-radius:12px;display:flex;flex-direction:column;gap:8px;padding:12px;font:13px system-ui' },
      E('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, E('b', {}, title || 'Sheet'), lab, fmtBoxes(), info, save, E('button', { class: 'btn', type: 'button', title: 'Close (Esc)', onclick: shut }, 'Close')), view));
    bg.onclick = (e) => { if (e.target === bg) shut(); }; bg.tabIndex = -1; bg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }); document.body.append(bg); paint(); save.focus(); }
  window.ABD_gen = { fmtBoxes, saveAll, saveSheet, savePiece, makeSheet, itemOf, canon, recipeOf, sha256, sections, famsOf, sheetPic, recipeItem, label, recipes: recipesWin, enterRecipes, recipesFile, recipesText, again, codeOf, fromCode, keepWin: keptWin, sheet, fromSheet, idsOf, makeMany, keep, keepDef, unkeep, menu: menuFor, get kept() { return kept.slice(); }, like: likeOf };
  keptLoad = loadKept();

  cmd('gen.maths', { l: 'Maths', i: 'measure', tip: '🔬 The maths of a piece, step by step (recipe → SHA-256 → seed number → random numbers → choices → layers → SVG → Art ID): change numbers, sweep a setting, edit ranges and rules. Opens on the Shape maker’s piece, else the newest kept one', run: () => { if (!window.ABD_maths) return; const c = ABD_geo.current && ABD_geo.current(); ABD_maths.open(c || (kept[0] && kept[0].gen && (kept[0].gen.kind || 'deco') === 'deco' ? kept[0].gen : null)); } });
  function sectionsWin() {   // every section and subject; your own as JSON (kept in this browser; save or load as a file)
    document.querySelector('.abd-sw-bg')?.remove(); const bg = E('div', { class: 'abd-sw-bg', style: 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9300;display:flex;align-items:center;justify-content:center' });
    const win = E('div', { role: 'dialog', 'aria-label': 'Sections', style: 'background:#fff;border-radius:10px;width:min(1080px,96vw);height:min(760px,94vh);display:flex;flex-direction:column;font:13px system-ui;box-shadow:0 18px 50px rgba(0,0,0,.35)' });
    const mono = 'font:11.5px/1.45 Consolas,monospace', msg = E('span', { style: 'flex:1;color:#555;font-size:12px' }), view = E('div', { style: 'overflow:auto;padding:8px 12px;border-right:1px solid #e3e6ee;width:340px;flex:none' });
    const ta = E('textarea', { spellcheck: 'false', style: `${mono};flex:1;width:100%;box-sizing:border-box;resize:none;padding:6px` }, JSON.stringify(MINE, null, 1));
    const ref = E('div', { style: `${mono};overflow:auto;height:150px;border-top:1px solid #e3e6ee;padding:4px 6px;background:#fafbfd` }), find = E('input', { type: 'search', placeholder: 'Find a shape or picture group (click one to put it in)', style: 'width:100%;box-sizing:border-box;padding:3px 6px' });
    const paintView = () => view.replaceChildren(...sections().map((x) => E('div', { style: 'margin-bottom:8px' }, E('div', { style: 'font-weight:600;color:#4c1d95' }, `${x.name} `, E('span', { style: 'font-weight:400;color:#888;font-size:11px' }, `${x.id}${x.built ? ' · built in' : ' · yours'} · ${famsOf(x).length}`)),
      ...Object.keys(x.subjects).map((k) => E('div', { style: 'padding-left:12px;color:#374151' }, `${k} `, E('span', { style: 'color:#888' }, `(${famsOf(x, k).length})`))))));
    const all = () => [...Object.entries(FAM()).filter(([, f]) => !f.pic).map(([k, f]) => [k, f.l]), ...(window.ABD_picvary ? ABD_picvary.cats.map((c) => ['pictures:' + c, `all pictures in “${c}”`]) : []), ...(window.ABD_picvary ? ABD_picvary.ids.map((id) => ['picture:' + id, ICONS[id][0]]) : [])];
    const paintRef = () => { const q = find.value.trim().toLowerCase(); ref.replaceChildren(...all().filter(([k, l]) => !q || k.toLowerCase().includes(q) || String(l).toLowerCase().includes(q)).slice(0, 300).map(([k, l]) => E('div', { style: 'cursor:pointer', title: 'Click: put it into the text where the cursor is', onclick: () => { const t = JSON.stringify(k), a2 = ta.selectionStart; ta.setRangeText(t, a2, ta.selectionEnd, 'end'); ta.focus(); } }, E('b', {}, k), `  ${l}`))); };
    find.oninput = paintRef;
    const save = (L) => { MINE = L; try { localStorage.setItem(SKEY, JSON.stringify(L)); } catch (e) { /* private mode */ } pickers.forEach((f) => f()); paintView(); };
    const btn = (l, t, f, pri) => E('button', { class: 'btn' + (pri ? ' pri' : ''), type: 'button', title: t, onclick: f }, l);
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    win.append(E('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee;flex-wrap:wrap' }, E('b', { style: 'font-size:15px' }, '✎ Sections'), msg,
        btn('Apply', 'Use the sections in the text (kept in this browser)', () => { try { const L = JSON.parse(ta.value || '[]'); if (!Array.isArray(L)) throw new Error('it must be a list: [ … ]'); save(L); msg.textContent = `✓ Applied: ${L.length} of yours`; } catch (e) { msg.textContent = 'Not valid: ' + e.message; } }, 1),
        btn('＋ New section', 'Put a new section in the text to fill in', () => { const L = (() => { try { return JSON.parse(ta.value || '[]'); } catch (e) { return MINE.slice(); } })(); L.push({ id: 'my' + (L.length + 1), name: 'My section', subjects: { 'First subject': ['rose', 'pictures:Food and drink'] } }); ta.value = JSON.stringify(L, null, 1); }),
        btn('Copy a built-in…', 'Copy a built-in section into the text, to change it (yours replaces it: same id)', () => { const id = prompt('Which one? ' + SECTIONS0.map((x) => x.id).join(', '), 'nature'); const x = SECTIONS0.find((q) => q.id === id); if (!x) return; const L = (() => { try { return JSON.parse(ta.value || '[]'); } catch (e) { return []; } })(); L.push(JSON.parse(JSON.stringify(x))); ta.value = JSON.stringify(L, null, 1); }),
        btn('Save file…', 'Save your sections as a .json file', () => { const a = E('a', { href: URL.createObjectURL(new Blob([JSON.stringify(MINE, null, 1)], { type: 'application/json' })), download: 'abdcraft-sections.json' }); document.body.append(a); a.click(); a.remove(); }),
        btn('Load file…', 'Load sections from a .json file into the text (then Apply)', () => { const f = E('input', { type: 'file', accept: '.json,application/json' }); f.onchange = async () => { if (f.files[0]) ta.value = await f.files[0].text(); }; f.click(); }),
        btn('Close', 'Close (Esc)', close)),
      E('div', { style: 'flex:1;display:flex;min-height:0' }, view, E('div', { style: 'flex:1;display:flex;flex-direction:column;min-width:0;padding:8px 12px;gap:6px' },
        E('div', { style: 'color:#555;font-size:12px' }, 'Your sections, as JSON: a list of { "id", "name", "subjects": { "Subject name": [ entries ] } }. An entry is a shape ("rose"), a whole picture group ("pictures:Holidays") or one picture ("picture:pumpkin"). Same id as a built-in = yours replaces it; { "id": "more", "hide": true } hides one.'), ta, find, ref)));
    bg.append(win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg); paintView(); paintRef(); }
  cmd('gen.maker', { l: 'Shape maker', i: 'shape', tip: 'The Shape maker: every decoration and picture (flowers, wreaths, hearts, office things, Christmas…) and the border strips, corners and centre pieces, from formulas, with sliders for everything', run: () => ABD_geo.open() });
  // Kinds: which sections and subjects Surprise me draws from: everything, only the ticked ones, or all but the ticked ones
  if (!OPT.kinds) OPT.kinds = { mode: 'all', subs: [] };
  function kindsPool() { const all = Object.keys(FAM()), K = OPT.kinds; if (K.mode === 'all' || !K.subs.length) return all;
    const set = new Set(), W = []; sections().forEach((sec) => Object.keys(sec.subjects).forEach((sub) => { if (!K.subs.includes(sec.id + '|' + sub)) return; const fs = famsOf(sec, sub).filter((f) => FAM()[f]);
      fs.forEach((f) => set.add(f)); const rep = Math.max(1, Math.round(12 / (fs.length || 1))); fs.forEach((f) => { for (let i = 0; i < rep; i++) W.push(f); }); }));   // each ticked subject gets about the same share: one pumpkin shape weighs as much as 12 October pictures
    const L = K.mode === 'only' ? W : all.filter((f) => !set.has(f)); return L.length ? L : all; }
  const kindsLabel = () => (OPT.kinds.mode === 'all' || !OPT.kinds.subs.length ? 'Everything' : `${OPT.kinds.mode === 'only' ? 'Only' : 'All but'} ${OPT.kinds.subs.length} subject${OPT.kinds.subs.length === 1 ? '' : 's'}`);
  function kindsWin(at) { document.querySelectorAll('.abd-kinds').forEach((x) => x.remove()); const K = OPT.kinds, pop = E('div', { class: 'abd-kinds', role: 'dialog', 'aria-label': 'Kinds for Surprise me' });
    const upd = () => { keepOpt(); document.querySelectorAll('[data-kinds]').forEach((b) => { b.textContent = '🎯 ' + kindsLabel(); }); };
    const mode = E('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px' }, ...[['all', 'Everything', 'Surprise me draws from every shape and picture'], ['only', 'Only the ticked', 'Only the subjects ticked below'], ['except', 'All but the ticked', 'Everything except the subjects ticked below']].map(([v, l, t]) =>
      E('label', { title: t }, E('input', { type: 'radio', name: 'abd-kmode', checked: K.mode === v || null, onchange: () => { K.mode = v; upd(); } }), l)));
    const cols = E('div', { class: 'k-cols' }, ...sections().map((sec) => E('div', { class: 'k-sec' }, E('div', { class: 'k-h', title: `${sec.name}: tick or untick all its subjects` }, E('label', {}, E('input', { type: 'checkbox', checked: Object.keys(sec.subjects).every((sub) => K.subs.includes(sec.id + '|' + sub)) || null, onchange: (e) => { Object.keys(sec.subjects).forEach((sub) => { const k = sec.id + '|' + sub, i = K.subs.indexOf(k); if (e.target.checked && i < 0) K.subs.push(k); if (!e.target.checked && i >= 0) K.subs.splice(i, 1); }); pop.querySelectorAll(`[data-sec="${sec.id}"]`).forEach((c) => { c.checked = e.target.checked; }); if (K.mode === 'all' && K.subs.length) { K.mode = 'only'; mode.querySelectorAll('input')[1].checked = true; } upd(); } }), sec.name)),
      ...Object.keys(sec.subjects).map((sub) => E('label', { title: `${sub} (${famsOf(sec, sub).length} kinds)`, style: 'padding-left:16px' }, E('input', { type: 'checkbox', 'data-sec': sec.id, checked: K.subs.includes(sec.id + '|' + sub) || null, onchange: (e) => { const k = sec.id + '|' + sub, i = K.subs.indexOf(k); if (e.target.checked && i < 0) K.subs.push(k); if (!e.target.checked && i >= 0) K.subs.splice(i, 1); if (K.mode === 'all' && K.subs.length) { K.mode = 'only'; mode.querySelectorAll('input')[1].checked = true; } upd(); } }), sub)))));
    pop.append(E('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:6px' }, E('b', { style: 'flex:1' }, 'Kinds for Surprise me'), E('button', { class: 'btn', type: 'button', title: 'Untick everything (back to Everything)', onclick: () => { K.subs.length = 0; K.mode = 'all'; pop.remove(); upd(); kindsWin(at); } }, 'Clear'), E('button', { class: 'btn', type: 'button', title: 'Close (Esc)', onclick: () => pop.remove() }, 'Close')), mode, cols);
    document.body.append(pop); const r = at && at.getBoundingClientRect ? at.getBoundingClientRect() : { left: 40, bottom: 80 }; pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left)) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.bottom + 4)) + 'px';
    const off = (e) => { if (!pop.contains(e.target) && !(at && at.contains && at.contains(e.target))) { pop.remove(); removeEventListener('pointerdown', off, true); } }; setTimeout(() => addEventListener('pointerdown', off, true)); pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.remove(); }); }
  const kindsBtn = () => E('button', { class: 'btn', type: 'button', 'data-kinds': 1, title: 'Kinds for Surprise me: everything, only the subjects you tick, or all but those', style: 'font:12px system-ui;padding:2px 8px', onclick: (e) => kindsWin(e.currentTarget) }, '🎯 ' + kindsLabel());
  cmd('gen.surprise', { l: 'Surprise me', i: 'flow', tip: 'Ideas from anything: random shapes and pictures from every section (or the Kinds you chose), each in a random style and look; How many sets the number (24 when it is 1). They go into Kept to look through', run: () => { const L = kindsPool(); if (!L.length) return; return makeMany(L, OPT.n > 1 ? OPT.n : 24, true); } });
  ctl('@gen.kinds', () => kindsBtn()); ctl('@gen.fmts', () => fmtBoxes());
  cmd('gen.surprise1', { l: 'One surprise', i: 'flow', tip: 'One random shape or picture, opened in the Shape maker', run: () => { const ids = Object.keys(FAM()), sh = ids.filter((id) => !FAM()[id].pic), pc = ids.filter((id) => FAM()[id].pic); if (!ids.length) return; if (OPT.n > 1) return makeMany(null, OPT.n); const L = pc.length && Math.random() < 0.5 ? pc : sh; openOn(L[Math.floor(Math.random() * L.length)], { v: { seed: rndSeed(), wild: 30 } }); } });
  cmd('gen.kept', { l: 'All kept…', i: 'pics', tip: 'Everything you generated and kept: open, remove, save as one SVG sheet (names or numbers), send to ClipArtCraft', run: () => keptWin() });
  cmd('gen.strip', { l: 'Border strip', i: 'lines', tip: 'Make a border strip (wave, zigzag, beads, chain, rope…) in the Shape maker', run: () => ABD_geo.open('seg') });
  cmd('gen.corner', { l: 'Corner', i: 'shape', tip: 'Make the corner that matches the strip', run: () => ABD_geo.open('corner') });
  cmd('gen.centre', { l: 'Centre piece', i: 'spots', tip: 'Make a centre piece (star, rosette, rose curve, spirograph, medallion…)', run: () => ABD_geo.open('design') });
  // ---------------------------------------------------------------- the same, as a tab of the Design & save panel
  const pane = document.getElementById('p-gen');
  if (pane) { const H = (s) => E('div', { class: 'abd-gp-h' }, s), B = (id, extra) => { const c = CM[id] || extra; return E('button', { class: 'btn', type: 'button', title: c.tip, onclick: () => c.run() }, c.l); };
    pane.classList.add('abd-genpanel');
    pane.append(E('div', { class: 'abd-gp-row' }, B('gen.maker'), B('gen.surprise'), kindsBtn(), B('gen.kept'), B('gen.maths')),
      H('Sections'), CT['@gen.pick'](),
      H('Look and options'), E('div', { class: 'abd-gp-row', style: 'align-items:flex-start;gap:14px' }, CT['@gen.look'](), CT['@gen.count']()),
      H('Saving'), E('div', { class: 'abd-gp-row' }, fmtBoxes()),
      H('Kept'), CT['@gen.kept'](),
      H('Border pieces'), E('div', { class: 'abd-gp-row' }, B('gen.strip'), B('gen.corner'), B('gen.centre'))); }

  ABD.addTab('gen', 'Generate', [['Make', ['gen.maker:big', 'gen.surprise:big', '@gen.kinds', 'gen.kept:big']], ['Border pieces', ['gen.strip', 'gen.corner', 'gen.centre']], ['Look', ['@gen.look']],
    ['Options', ['@gen.count']], ['Sections', ['@gen.pick']], ['Kept', ['@gen.kept']], ['Saving', ['@gen.fmts']], ['Maths', ['gen.maths:big']]], 'home');
})();
