// ABDCraft · abd-panels: the panels: Settings rows and tabs, design list, right-click menus, the picture picker, the Spots map, the Flowing strip, Placed.
// Split out of index.html's one big script (2026-12-18), unchanged; the parts load in this order and share the page's globals.
'use strict';
// ---------------- the choices ----------------
const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => { if (k.startsWith('on')) e[k] = v; else if (v != null) e.setAttribute(k, v); }); kids.flat().forEach((k) => k != null && e.append(k)); return e; };
// every setting has a default: the theme's value, or the lab's own starting value
const defOf = (key) => { const tv = themeVals(S.theme); if (key in tv) return tv[key]; if (key === 'room') { const u = USES.find((x) => x[0] === S.use); return u && u[2] ? u[2] : BASE.room; } return BASE[key]; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const OPTLBL = {}, LABELS = {}; // a choice's words, for "Back to default (Waves)"
const showVal = (key, v) => (OPTLBL[key] && OPTLBL[key][v] != null ? OPTLBL[key][v] : /^ic/.test(key) ? (ICONS[v] ? ICONS[v][0] : 'none') : typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));
let optTab = 'page', TABKEYS = {};
const STYLEKEYS = ['margin', 'weight', 'gap', 'dash', 'amp', 'offPos', 'rCorner', 'rCenter', 'rOff', 'szCorner', 'szCenter', 'szOff', 'szFlow', 'flowNear', 'size', 'slim'];
function markChg() { document.querySelectorAll('#opts [data-k]').forEach((l) => l.classList.toggle('chg', !same(S[l.dataset.k], defOf(l.dataset.k)))); }
function resetKeys(keys) { snap(); keys.forEach((k) => { S[k] = JSON.parse(JSON.stringify(defOf(k))); }); refresh(); }
function resetAll() { snap(); applyTheme(S.theme); STYLEKEYS.forEach((k) => { S[k] = BASE[k]; }); S.flowEach = {}; refresh(); }
// a setting's row: its label, the control, and ↺ (back to default) when it has been changed
function row(key, label, ctl, extra) {
  (TABKEYS[optTab] = TABKEYS[optTab] || []).push(key); LABELS[key] = label.trim();
  const rs = el('button', { class: 'rs', type: 'button', title: 'Back to default', onclick: (e) => { e.preventDefault(); resetKeys([key]); } }, '↺');
  return el('label', { 'data-k': key, class: same(S[key], defOf(key)) ? '' : 'chg' }, el('span', {}, label), ctl, extra || null, rs);
}
const sel = (key, label, opts, num, after) => { OPTLBL[key] = Object.fromEntries(opts.map(([v, l]) => [v, l]));
  const s = el('select', { onchange: () => { snap(); S[key] = num ? +s.value : s.value; if (after) after(); draw(); markChg(); } }, opts.map(([v, l]) => el('option', { value: v, ...(String(S[key]) === String(v) ? { selected: '' } : {}) }, l))); return row(key, label, s); };
// a picture box: grouped by kind (office, shop… and the months); a picture can be dropped on it too (it is "all of them")
const SLOT_KIND = { icCorner: 'c', icCenter: 'm', icOff: 'o' }, KEY_OF = { c: 'icCorner', m: 'icCenter', o: 'icOff' }, KN = { c: 'corners', m: 'centres', o: 'off-centres' };
const icSel = (key, label) => { const s = el('select', { onchange: () => { snap(); setSlot(key, s.value); refresh(); } }, el('option', { value: '' }, '(none)'),
  CATS.map((c) => el('optgroup', { label: c }, Object.keys(ICONS).filter((k) => CAT[k] === c).map((k) => el('option', { value: k, ...(S[key] === k ? { selected: '' } : {}) }, ICONS[k][0])))));
  const r = row(key, label, s); r.classList.add('slot'); r.dataset.key = key; r.title = `Pick here, or drag a picture onto this box: all the ${KN[SLOT_KIND[key]]}`; return r; };
// a centred slider: 0 in the middle = as designed (the setting is kept as % of normal: 100 + the slider), −/+ either side
const sgn = (v) => (v > 0 ? '+' + v : v < 0 ? '−' + Math.abs(v) : '0');
const crng = (key, label, span, step = 5, tip) => { const cur = () => Math.round(S[key] - 100), v = el('span', { class: 'val', title: `${S[key]} % of normal` }, sgn(cur()));
  const r = el('input', { type: 'range', min: -span, max: span, step, value: cur(), title: tip || '0 (the middle) = normal; left smaller, right bigger',
    onpointerdown: snap, onkeydown: snap, ondblclick: () => { snap(); S[key] = 100; r.value = 0; v.textContent = '0'; draw(); markChg(); },
    oninput: () => { S[key] = 100 + +r.value; v.textContent = sgn(+r.value); v.title = `${S[key]} % of normal`; draw(); markChg(); } }); return row(key, label, r, v); };
const rng = (key, label, min, max, step = 1) => { const v = el('span', { class: 'val' }, String(S[key])); const r = el('input', { type: 'range', min, max, step, value: S[key], onpointerdown: snap, onkeydown: snap, oninput: () => { S[key] = +r.value; v.textContent = r.value; draw(); markChg(); } }); return row(key, label, r, v); };
// a measurement: the slider works in the stored unit (inches, or the drawing's 96 an inch); the box beside it shows and
// takes the value in the unit chosen (the rulers' Units: inches, mm, cm, points or pixels at the design's DPI)
const lenRng = (key, label, min, max, step, base) => {
  const U = () => window.ABD_units || { short: 'in', dec: 3, to: (x) => x, from: (x) => x };
  const perIn = base === 'in' ? 1 : IN, show = (x) => { const u = U(); return String(+u.to(x / perIn).toFixed(u.dec)); };
  const r = el('input', { type: 'range', min, max, step, value: S[key], onpointerdown: snap, onkeydown: snap, oninput: () => { S[key] = +r.value; box.value = show(S[key]); draw(); markChg(); } });
  const box = el('input', { type: 'number', class: 'lenbox', value: show(S[key]), title: 'Type the size in ' + U().name, onfocus: () => { snap(); setTimeout(() => box.select(), 0); },
    onchange: () => { const u = U(), v = u.from(+box.value) * perIn; if (!isFinite(v)) return; S[key] = Math.max(+min, Math.min(+max, +v.toFixed(4))); r.value = S[key]; box.value = show(S[key]); draw(); markChg(); } });
  return row(key, label + ' (' + U().short + ')', r, box);
};
const col = (key, label) => { const c = el('input', { type: 'color', value: S[key], onpointerdown: snap, oninput: () => { S[key] = c.value; draw(); markChg(); } }); return row(key, label, c); };
const tick = (key, label) => { const c = el('input', { type: 'checkbox', ...(S[key] ? { checked: '' } : {}), onchange: () => { snap(); S[key] = c.checked; draw(); markChg(); } });
  (TABKEYS[optTab] = TABKEYS[optTab] || []).push(key); LABELS[key] = label; return el('label', { 'data-k': key, class: same(S[key], defOf(key)) ? '' : 'chg' }, c, label, el('button', { class: 'rs', type: 'button', title: 'Back to default', onclick: (e) => { e.preventDefault(); resetKeys([key]); } }, '↺')); };
const sub = (t) => el('div', { class: 'sub' }, t);
const tiny = (t) => el('div', { class: 'tiny' }, t);
// a point kind's picture: the box, and any single points of that kind go back to it
function setSlot(key, id) { S[key] = id; points(frame(1000, 1300, 0)).forEach((p, j) => { if (p.k === SLOT_KIND[key]) delete S.pt[j]; }); }

const OTABS = [['page', 'Page'], ['accent', 'Accent'], ['lines', 'Lines'], ['shape', 'Shape'], ['spots', 'Spots'], ['flow', 'Flow']];
// the box's size (Paper: Box): width × height in inches, ready shapes, and whether the border shrinks with it
const boxRow = () => { const b = PAPERS.box;
  const num = (i) => el('input', { type: 'number', class: 'lenbox', min: 0.5, max: 60, step: 0.25, value: +b[i], title: i ? 'The box’s height (inches)' : 'The box’s width (inches)', onfocus: snap,
    onchange: (e) => { const nb = PAPERS.box.slice(); nb[i] = Math.max(0.5, Math.min(60, +e.target.value || nb[i])); S.box = nb; draw(); markChg(); if (window.ABD_chrome && ABD_chrome.sync) ABD_chrome.sync(); } });
  const pre = el('select', { title: 'A ready shape for the box', onchange: () => { if (!pre.value) return; snap(); const [w, h] = pre.value.split('x').map(Number); S.box = [w, h]; S.margin = Math.min(S.margin, +(Math.min(w, h) * 0.05).toFixed(3)); build(); draw(); markChg(); } },
    el('option', { value: '' }, 'Shapes…'), BOX_SHAPES.map(([v, l]) => el('option', { value: v }, l)));
  return el('label', { class: 'boxrow', title: 'The box the border frames: a table, a cell, a highlighted area or an accent box', style: 'display:flex;gap:4px;align-items:center;flex-wrap:wrap' }, el('span', {}, 'Box W × H (in)'), num(0), '×', num(1), pre); };
const WOPT = [[0, 'Off'], [1, 'Light'], [2, 'Mid'], [3, 'Heavy']];
const accTo = (p) => { const v = (ACC_PRESETS[p] || [])[1]; if (v) ACC_K.forEach((k, i) => { S[k] = v[i]; }); if (S.accReach == null) S.accReach = 100; if (S.accSoft == null) S.accSoft = 100; };
const accPane = () => { const custom = () => { S.acc = 'custom'; build(); }, on = S.acc && S.acc !== 'full';
  return [sel('acc', 'Show', Object.entries(ACC_PRESETS).map(([k, v]) => [k, v[0]]), false, () => { if (S.acc !== 'custom') accTo(S.acc); else accTo(); build(); }),
    tiny('Borders don’t have to be loud: an accent on the corners or a light frame often says more. Dim the parts that don’t matter and keep the strong part where the eye should go.'),
    ...(on ? [sub('Corners (how strong each shows)'), el('div', { class: 'accgrid', style: 'display:grid;grid-template-columns:1fr 1fr;gap:0 8px' },
      sel('accTL', 'Top-left', WOPT, true, custom), sel('accTR', 'Top-right', WOPT, true, custom), sel('accBL', 'Bottom-left', WOPT, true, custom), sel('accBR', 'Bottom-right', WOPT, true, custom)),
      sub('Sides'), el('div', { class: 'accgrid', style: 'display:grid;grid-template-columns:1fr 1fr;gap:0 8px' },
      sel('accT', 'Top', WOPT, true, custom), sel('accB', 'Bottom', WOPT, true, custom), sel('accL', 'Left', WOPT, true, custom), sel('accR', 'Right', WOPT, true, custom)),
      sub('Corner glow'), crng('accReach', 'Reach', 60, 5, 'How far a corner reaches along its sides: 0 (the middle) = normal, − shorter, + longer. Double-click: back to 0'),
      crng('accSoft', 'Fade', 80, 5, 'How softly a corner fades out: 0 (the middle) = normal, − a sharper end, + a longer fade. Double-click: back to 0'),
      tiny('Light = 30 %, Mid = 60 %, Heavy = full strength. Off hides it. Works on pages and on boxes (tables, cells, headings).')] : [])]; };
const PANES = {
  accent: accPane,
  page: () => [sel('paper', 'Paper', Object.keys(PAPERS).map((k) => [k, PAPER_NAMES[k] || k]), false, () => { if (S.paper === 'box' && S.boxFit === undefined) S.boxFit = true; build(); }),
    ...(S.paper === 'box' ? [boxRow(), tick('boxFit', 'Shrink the border with the box (small box: thinner band, smaller pictures)'), tiny('For a table, a cell, a heading or an accent area in a document: the border is its own object, apart from the text it frames. Tip: on small boxes try corners only or a light line (dim it a little).')] : []), sel('orient', 'Turned', [['portrait', 'Portrait'], ['landscape', 'Landscape']]),
    tick('bw', 'Black and white (line art)'), tick('showPts', 'Show the 16 spots (C1, M1, O1…)'),
    sub('Made for'), sel('use', 'Page', USES.map(([k, l]) => [k, l]), false, () => { const u = USES.find((x) => x[0] === S.use); if (u[2]) S.room = u[2]; build(); }),
    S.use === 'free' ? tiny('No limit. Pick a page to keep the border inside the room that page leaves.') : lenRng('room', 'Room', 0.1, 1.5, 0.05, 'in'),
    sub('Size and fit'), crng('size', 'Whole border', 70, 5, 'Everything bigger or smaller: 0 (the middle) = normal, −70 = 30 % of normal, +70 = 170 %. Double-click: back to 0'), crng('slim', 'Lines', 90, 5, 'Slimmer or thicker lines: 0 (the middle) = normal, −90 = 10 % of normal, +90 = 190 %. Double-click: back to 0'), lenRng('margin', 'From the edge', 0.2, 1, 0.01, 'in'),
    tiny('Whole border: everything bigger or smaller, in proportion. Lines: slimmer or thicker lines only (pictures stay their size).')],
  lines: () => [sel('lines', 'Line set', Object.entries(LINESETS).map(([k, v]) => [k, v[0]])), col('color', 'Colour'), col('accent', 'Second colour'),
    lenRng('weight', 'Weight', 0.5, 5, 0.1, 'u'), lenRng('gap', 'Space between', 2, 16, 0.5, 'u'), sel('dash', 'Drawn', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']])],
  shape: () => [sel('shape', 'Shape', SHAPES), rng('waves', 'How many', 1, 8), lenRng('amp', 'How deep', -40, 40, 0.5, 'u'), tiny('Below 0 the shape turns the other way: scallops out become scallops in, waves start the other way.'), rng('offPos', 'Off-centre at %', 10, 40)],
  spots: () => [sub('Pictures (all of each kind)'), icSel('icCorner', 'Corners'), lenRng('szCorner', '  size', 12, 90, 1, 'u'), icSel('icCenter', 'Centres'), lenRng('szCenter', '  size', 12, 80, 1, 'u'), icSel('icOff', 'Off-centres'), lenRng('szOff', '  size', 8, 60, 1, 'u'),
    tiny('One spot only: use the Spots map in the Pictures panel, or right-click a spot.'),
    sub('The line at the spots'), sel('corner', 'Corners', TREATS), lenRng('rCorner', '  room round', 6, 60, 1, 'u'), sel('center', 'Centres', TREATS.filter(([k]) => k !== 'round')), lenRng('rCenter', '  room round', 6, 60, 1, 'u'), sel('off', 'Off-centres', TREATS.filter(([k]) => k !== 'round')), lenRng('rOff', '  room round', 4, 50, 1, 'u')],
  flow: () => [sel('flow', 'Where', FLOWS), lenRng('szFlow', 'Size', 8, 40, 1, 'u'),
    S.flow === 'line' ? null : crng('flowNear', 'From the line', 100, 5, 'All flowing pictures: −100 = on the line, 0 (the middle) = where the pattern puts them, +100 = twice as far. Double-click: back to 0'),
    S.flow === 'line' ? null : tiny('All flowing pictures nearer the line (0 % sits on it) or farther away (200 %). Pictures moved by hand keep their own nudge on top.'),
    flowEachRows(), tiny('Which pictures: the Flowing along tab in the Pictures panel →')],
};
// each kind of flowing picture (the daisies, the leaves…): its own size and distance from the line, and Pick all (for the Transform box)
function flowEachRows() {
  const l = flowList(); if (!l.length) return null;
  const E = S.flowEach || (S.flowEach = {}), get = (id, k) => (E[id] && E[id][k] != null ? E[id][k] : 100);
  const put = (id, k, v) => { E[id] = { ...(E[id] || {}), [k]: v }; if (get(id, 's') === 100 && get(id, 'd') === 100) delete E[id]; draw(); markChg(); };
  const num = (id, k, tip, max) => { const b = el('input', { type: 'number', class: 'lenbox', min: k === 's' ? -80 : -100, max: max - 100, step: 5, value: get(id, k) - 100, title: tip, style: 'width:52px',
    onfocus: () => snap(), onchange: () => { const v = Math.max(+b.min, Math.min(max - 100, Math.round(+b.value || 0))); b.value = v; put(id, k, v + 100); } }); return b; };   // shown as the change: 0 = normal
  const pickAll = (id) => { const L = FLOWPOS.filter((f) => f.id === id && !((S.flo || {})[f.key] || {}).hide).map((f) => (window.ABD_points ? ABD_points.FL : 1000) + f.i);
    if (L.length && window.ABD_points) ABD_points.select(L); };
  return el('div', { class: 'floeach' }, sub('Each picture'),
    el('div', { class: 'floehd', style: 'display:flex;gap:6px;padding-left:30px;font-size:10.5px;color:#6b7385' }, el('span', { style: 'flex:1' }, ''), el('span', { style: 'width:52px', title: 'Size: 0 = as the Size above, −80 … +200' }, 'Size ±'), el('span', { style: 'width:52px', title: 'From the line: −100 = on the line, 0 = as above, +100 = twice as far' }, S.flow === 'line' ? '' : 'Line ±'), el('span', { style: 'width:44px' }, '')),
    [...new Set(l)].map((id) => el('div', { style: 'display:flex;align-items:center;gap:6px;margin:3px 0' },
      (() => { const t = el('span', { style: 'width:22px;height:22px;flex:none;display:inline-flex' }); t.innerHTML = svgOf(id); return t; })(), el('span', { style: 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', title: ICONS[id][0] }, ICONS[id][0]),
      num(id, 's', `Size of every ${ICONS[id][0]} in the flow: 0 = normal, −80 = a fifth, +100 = twice`, 300),
      S.flow === 'line' ? el('span', { style: 'width:52px' }) : num(id, 'd', `How far every ${ICONS[id][0]} sits from the line: −100 = on the line, 0 = its home, +100 = twice as far`, 300),
      el('button', { class: 'btn', type: 'button', style: 'padding:1px 6px;font-size:11px', title: `Pick every ${ICONS[id][0]} in the flow, so the Transform box and drags move them all together`, onclick: () => pickAll(id) }, 'Pick all'),
      el('button', { class: 'rs', type: 'button', title: 'This picture back to 0 and 0 (normal)', onclick: () => { snap(); delete E[id]; build(); draw(); markChg(); } }, '↺'))));
}
function setOptTab(key) { if (optTab === key) return; optTab = key; build(); }
function build() {
  const o = $('#opts'), keep = $('#otbox') ? $('#otbox').scrollTop : 0; o.innerHTML = ''; TABKEYS = {};
  const theme = (() => { const s = el('select', { onchange: () => { snap(); applyTheme(s.value); refresh(); } }, Object.entries(THEMES).map(([k, t]) => el('option', { value: k, ...(S.theme === k ? { selected: '' } : {}) }, t.name))); return el('label', {}, el('span', {}, 'Theme'), s); })();
  o.append(el('div', { class: 'otop' }, HOST ? designBar() : [el('h1', {}, 'Border lab'), el('div', { class: 'note' }, 'Right-click anything for more.')], theme, el('div', { class: 'fitnote', id: 'fitNote' })),
    el('div', { class: 'tabs', id: 'optTabs', role: 'tablist' }, OTABS.map(([k, l]) => el('button', { class: 'tab', role: 'tab', 'data-otab': k, 'aria-selected': String(optTab === k), onclick: () => setOptTab(k) }, l))),
    el('div', { class: 'otbox', id: 'otbox' }, PANES[optTab]()),
    el('div', { class: 'ofoot' },
      el('button', { class: 'btn', onclick: saveSvg, title: 'Vector: sharp at any size, at the paper’s real size' }, 'Save as SVG'),
      el('button', { class: 'btn', onclick: () => saveOut('pdf'), title: 'A PDF the paper’s size, at the resolution below' }, 'Save as PDF'),
      el('button', { class: 'btn', onclick: () => saveOut('png'), title: 'A PNG picture at the resolution below (it keeps its DPI, so it prints at the paper’s size)' }, 'Save as image'),
      el('button', { class: 'btn', onclick: () => resetAll(), title: 'Every setting and picture back to the theme’s (placed pictures stay)' }, 'All back to theme'),
      el('button', { class: 'btn', onclick: saveDesignFile, title: 'The whole design as one file (.abd.json): every setting, piece and art it uses, plus a picture of the page. To keep, share or hand to Claude' }, 'Save design file'),
      el('button', { class: 'btn', onclick: openDesignFile, title: 'Open a design file (.abd.json) and put that design back exactly (Undo goes back)' }, 'Open design file'),
      HOST ? el('button', { class: 'btn primary', id: 'useCur', onclick: useCurrent, 'aria-pressed': String(HOST.usingOnPrint()), title: 'Print with this border, then go back (to the print window you came from, or the Schedule)' }, HOST.usingOnPrint() ? '✓ Use current' : 'Use current') : null,
      el('div', { class: 'note' }, 'Pictures are saved at the DPI chosen above the page.'),
      el('div', { class: 'note', id: 'saveNote' })));
  // three panels of their own: the design + theme, the border settings, saving
  $('#p-design').replaceChildren(o.querySelector('.otop')); $('#p-save').replaceChildren(o.querySelector('.ofoot'));
  $('#otbox').scrollTop = keep;
}

// ---------------- inside ShiftCraft: the designs it keeps ----------------
// ShiftCraft sets window.BORDER_HOST: get() / put(all) the designs, opener() the printout this was opened from,
// back() / goBack() to that print window, useOnPrint(on) / usingOnPrint(). Every change is kept as you go.
const HOST = window.BORDER_HOST || null;
let design = null, keepT = 0;
const DESIGN_SKIP = ['showPts', 'paper', 'orient'];
const designOf = () => { const o = JSON.parse(JSON.stringify(S)); DESIGN_SKIP.forEach((k) => delete o[k]); return o; };
const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function loadDesign(d) { const keep = { paper: S.paper, orient: S.orient, showPts: S.showPts }; Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, JSON.parse(JSON.stringify(BASE)), themeVals(d.s.theme || BASE.theme), JSON.parse(JSON.stringify(d.s)), keep); design = d; hist = []; fut = []; cur = -1; ownSync(); }
function hostStart() {
  const b = HOST.get(); let d = b.designs.find((x) => x.id === b.current) || b.designs[0];
  if (!d) { d = { id: newId(), name: 'My border', s: designOf() }; b.designs.push(d); b.current = d.id; HOST.put(b); }
  if (b.current !== d.id) { b.current = d.id; HOST.put(b); }
  S.paper = 'letter'; S.orient = 'portrait'; loadDesign(d);
  const u = HOST.opener && HOST.opener(); if (u && USES.some((x) => x[0] === u) && S.use !== u) { S.use = u; S.room = USES.find((x) => x[0] === u)[2] || S.room; }
}
function keepNow() { if (!HOST || !design) return; const b = HOST.get(), i = b.designs.findIndex((x) => x.id === design.id); design.s = designOf(); if (i >= 0) b.designs[i] = design; else b.designs.push(design); b.current = design.id; HOST.put(b); }
function keepSoon() { if (!HOST) return; clearTimeout(keepT); keepT = setTimeout(keepNow, 300); }
function switchDesign(id) { keepNow(); const b = HOST.get(), d = b.designs.find((x) => x.id === id); if (!d) return; b.current = id; HOST.put(b); loadDesign(d); refresh(); }
// deleting a design does not ask (not wanting it is the answer); a short Undo bar brings it back
let undoBar = null;
function delDesign() {
  keepNow(); const all = HOST.get(), i = all.designs.findIndex((x) => x.id === design.id); if (i < 0) return; const gone = all.designs[i];
  all.designs.splice(i, 1);
  if (!all.designs.length) { applyTheme(S.theme); STYLEKEYS.forEach((k) => { S[k] = BASE[k]; }); S.flowEach = {}; S.stk = []; S.txt = []; all.designs.push({ id: newId(), name: 'Border 1', s: designOf() }); }   // never none: a fresh one from the theme
  all.current = all.designs[Math.min(i, all.designs.length - 1)].id; HOST.put(all); loadDesign(all.designs.find((x) => x.id === all.current)); refresh();
  if (undoBar) undoBar.remove(); clearTimeout(delDesign.t);
  undoBar = el('div', { role: 'status', style: 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:9500;background:#1f2937;color:#fff;border-radius:8px;padding:8px 10px 8px 14px;font:13px system-ui;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.3)' },
    `Deleted the design “${gone.name}”`,
    el('button', { class: 'btn', type: 'button', title: 'Bring the design back as it was', onclick: () => { const b = HOST.get(); b.designs.splice(Math.min(i, b.designs.length), 0, gone); b.current = gone.id; HOST.put(b); loadDesign(gone); refresh(); undoBar.remove(); undoBar = null; } }, 'Undo'),
    el('button', { type: 'button', title: 'Close', 'aria-label': 'Close', style: 'background:none;border:0;color:#cbd5e1;cursor:pointer;font-size:15px', onclick: () => { undoBar.remove(); undoBar = null; } }, '×'));
  document.body.append(undoBar); delDesign.t = setTimeout(() => { if (undoBar) { undoBar.remove(); undoBar = null; } }, 15000);
}
function designBar() {
  const b = HOST.get(), nm = design ? design.name : '';
  const s2 = el('select', { 'aria-label': 'Design', onchange: () => switchDesign(s2.value) }, b.designs.map((d) => el('option', { value: d.id, ...(design && d.id === design.id ? { selected: '' } : {}) }, d.name)));
  const btn = (label, title, act) => el('button', { class: 'btn', type: 'button', title, onclick: act }, label);
  return el('div', { class: 'dbar' }, el('h1', {}, 'ABDCraft · Art Border Design'),
    el('label', {}, el('span', {}, 'Design'), s2),
    el('div', { class: 'row' },
      btn('New', 'A new design, starting from this theme', () => { keepNow(); const name = `Border ${b.designs.length + 1}`; applyTheme(S.theme); STYLEKEYS.forEach((k) => { S[k] = BASE[k]; }); S.flowEach = {}; S.stk = []; S.txt = []; const d = { id: newId(), name, s: designOf() }; const all = HOST.get(); all.designs.push(d); all.current = d.id; HOST.put(all); loadDesign(d); refresh(); }),
      btn('Copy', 'A copy of this design to change', () => { keepNow(); const d = { id: newId(), name: nm + ' (copy)', s: designOf() }; const all = HOST.get(); all.designs.push(d); all.current = d.id; HOST.put(all); loadDesign(d); refresh(); }),
      btn('Rename…', 'Give this design a name', () => { const n = prompt('Name for this border design:', nm); if (n && n.trim()) { design.name = n.trim().slice(0, 60); keepNow(); build(); } }),
      btn('Delete', 'Delete this design now (no asking: Undo brings it back for a little while)', () => delDesign())),
    HOST.back() ? el('button', { class: 'btn primary', type: 'button', onclick: () => { keepNow(); HOST.goBack(); } }, '← Back to printing') : null,
    el('div', { class: 'note' }, 'Kept in this browser as you change it (ABDCraft’s own list). Right-click anything for more.'));
}

// ---------------- menus (right-click, and "only this one or all?") ----------------
let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function menu(x, y, items) {
  closeMenu();
  const m = el('div', { class: 'menu', role: 'menu' });
  items.forEach((it) => { if (it.sep) m.append(el('hr')); else if (it.head) m.append(el('div', { class: 'mh' }, it.head));
    else m.append(el('div', { class: 'it' + (it.dis ? ' dis' : ''), role: 'menuitem', tabindex: '-1', 'aria-disabled': it.dis ? 'true' : null, onclick: () => { if (it.dis) return; closeMenu(); it.act(); } }, it.label)); });
  document.body.append(m); const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + 'px';
  menuEl = m; const first = m.querySelector('.it:not(.dis)'); if (first) first.focus();
}
addEventListener('pointerdown', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }, true);
addEventListener('scroll', () => closeMenu(), true);
addEventListener('blur', () => closeMenu());
// the menus for each kind of thing
function spotItems(j) {
  const P = points(frame(1000, 1300, 0)), p = P[j], id = ptId(j, p), own = S.pt[j] != null, key = KEY_OF[p.k], def = S[key], nm = ICONS[id] ? ICONS[id][0] : 'nothing';
  return [{ head: `${LBL[j]} · ${PLACE[j]}: ${nm}` },
    { label: `Choose a picture for ${LBL[j]}…`, act: () => { pickSpot = j; setTab('spots'); fillMap(); $('#findPic').focus(); } },
    { label: `Back to default (${ICONS[def] ? ICONS[def][0] : 'nothing'})`, dis: !own, act: () => { snap(); delete S.pt[j]; refresh(); } },
    { label: 'Delete this picture (nothing on this spot)', dis: !ICONS[id], act: () => askDel('the picture on spot ' + LBL[j], () => { snap(); S.pt[j] = ''; refresh(); }) },
    ...(window.ABD_picEdit && ICONS[id] ? ABD_picEdit.items(id, { kind: 'spot', j }) : []),
    { sep: 1 },
    { label: 'Turn back to straight (0°)', dis: !ptRot(j), act: () => { snap(); delete S.ptRot[j]; refresh(); } },
    { label: 'Size back to normal (100%)', dis: ptScale(j) === 1, act: () => { snap(); delete S.ptScale[j]; refresh(); } },
    { label: 'Snap back to its home anchor', dis: !(S.ptOff && S.ptOff[j]), act: () => { snap(); delete S.ptOff[j]; refresh(); } },
    { label: 'Move it: drag the picture (Alt+drag: to another spot)', dis: true },
    ...(window.ABD_wrapItems ? ABD_wrapItems({ kind: 'spot', j }) : []),
    { label: 'All pictures back to their home anchors', dis: !(S.ptOff && Object.keys(S.ptOff).length), act: () => { snap(); delete S.ptOff; refresh(); } },
    { sep: 1 },
    { label: `Use ${ICONS[id] ? nm : 'it'} on all the ${KN[p.k]}`, dis: !ICONS[id], act: () => { snap(); setSlot(key, id); refresh(); } },
    { label: `All the ${KN[p.k]} back to default`, act: () => { snap(); P.forEach((q, i) => { if (q.k === p.k) delete S.pt[i]; }); refresh(); } },
    { label: 'All 16 spots back to default', dis: !Object.keys(S.pt).length, act: () => { snap(); S.pt = {}; refresh(); } }];
}
function tileItems(id) {
  const on = flowList().includes(id), [W, H] = size();
  return [{ head: ICONS[id][0] },
    ...(pickSpot >= 0 ? [{ label: `Put it on ${LBL[pickSpot]}`, act: () => { snap(); S.pt[pickSpot] = id; pickSpot = -1; refresh(); } }] : []),
    { label: 'Put it on all the corners', act: () => { snap(); setSlot('icCorner', id); refresh(); } },
    { label: 'Put it on all the centres', act: () => { snap(); setSlot('icCenter', id); refresh(); } },
    { label: 'Put it on all the off-centres', act: () => { snap(); setSlot('icOff', id); refresh(); } },
    { sep: 1 },
    { label: on ? 'Take it out of the flowing strip' : 'Add it to the flowing strip', act: () => { snap(); const l = flowList(); S.list = (on ? l.filter((x) => x !== id) : [...l, id]).join(','); if (!on && S.flow === 'none') S.flow = flowDefault(); setTab('flow'); refresh(); } },
    { label: 'Place it in the middle of the page', act: () => { snap(); S.stk.push({ id, fx: 0.5, fy: 0.5, size: STK, rot: 0 }); cur = S.stk.length - 1; refresh(); } },
    ...(window.ABD_picEdit ? [{ sep: 1 }, ...ABD_picEdit.items(id)] : []),
    ...(window.ABD_import ? [{ label: 'Make border art from it (strip, corner or design)…', act: () => { const it = ABD_import.fromPicture(id); if (it) ABD_import.open([it]); } }] : []),
    ...(window.ABD_gen ? ABD_gen.menu(id) : [])];
}
function chipItems(i) {
  const l = flowList(), id = l[i], put = (m) => { snap(); S.list = m.join(','); refresh(); };
  return [{ head: ICONS[id][0] }, { label: 'Take it out', act: () => put(l.filter((x, k) => k !== i)) },
    { label: 'Move to the start', dis: i === 0, act: () => put([id, ...l.filter((x, k) => k !== i)]) }, { label: 'Move to the end', dis: i === l.length - 1, act: () => put([...l.filter((x, k) => k !== i), id]) },
    { sep: 1 }, ...stripItems().slice(1)];
}
// every delete asks first (Edit › Ask before deleting; abd-points.js owns the question box)
const askDel = (what, fn) => (window.ABD_ask ? ABD_ask(what, fn) : fn());
function stripItems() {
  const d = defOf('list');
  return [{ head: 'Flowing along' }, { label: 'Clear the strip', dis: !flowList().length, act: () => askDel('every picture in the flowing strip', () => { snap(); S.list = ''; refresh(); }) },
    { label: 'Back to the theme’s pictures', dis: same(S.list, d), act: () => { snap(); S.list = d; refresh(); } }];
}
function stkItems(i) {
  const t = S.stk[i], n = S.stk.length;
  return [{ head: ICONS[t.id][0] + ' (placed)' },
    { label: 'Copy', act: () => { snap(); S.stk.push({ ...t, fx: t.fx + 0.03, fy: t.fy + 0.03 }); cur = S.stk.length - 1; refresh(); } },
    ...(window.ABD_picEdit ? ABD_picEdit.items(t.id, { kind: 'stk', i }) : []),
    ...(window.ABD_wrapItems ? ABD_wrapItems({ kind: 'stk', i }) : []), { sep: 1 },
    ...(window.ABD_bonds ? [...ABD_bonds.items(i), { sep: 1 }] : []),
    { label: `Size back to default (${STK})`, dis: t.size === STK, act: () => { snap(); t.size = STK; refresh(); } },
    { label: 'Turn back to straight', dis: !t.rot, act: () => { snap(); t.rot = 0; refresh(); } },
    { label: 'Delete this picture', act: () => askDel('this placed picture', () => { snap(); S.stk.splice(i, 1); cur = -1; refresh(); }) },
    { sep: 1 }, { label: `Delete every placed picture (${n})`, act: () => askDel(`every placed picture (${n})`, () => { snap(); S.stk = []; cur = -1; refresh(); }) }];
}
function pageItems() {
  return [{ head: 'The page' }, { label: 'Undo', dis: !hist.length, act: undo }, { label: 'Redo', dis: !fut.length, act: redo }, { sep: 1 },
    { label: (S.showPts ? 'Hide' : 'Show') + ' the 16 spots', act: () => { snap(); S.showPts = !S.showPts; refresh(); } },
    { label: S.bw ? 'Back to colour' : 'Black and white (line art)', act: () => { snap(); S.bw = !S.bw; refresh(); } }, { sep: 1 },
    { label: 'All back to the theme', act: resetAll }, { label: 'Save as SVG', act: saveSvg }];
}
function keyItems(k) {
  const d = defOf(k), tabName = OTABS.find((t) => t[0] === optTab)[1];
  return [{ head: LABELS[k] || k }, { label: `Back to default (${showVal(k, d)})`, dis: same(S[k], d), act: () => resetKeys([k]) },
    { label: `Everything on ${tabName} back to default`, act: () => resetKeys(TABKEYS[optTab] || []) }, { label: 'All back to the theme', act: resetAll }];
}
addEventListener('contextmenu', (e) => {
  const t = e.target; if (t.closest('input[type=search], .menu')) return;
  let items = null;
  const sp = t.closest('.spot'), tl = t.closest('.tile'), ch = t.closest('.chip'), lb = t.closest('#opts [data-k]');
  if (sp) items = spotItems(+sp.dataset.j); else if (tl) items = tileItems(tl.dataset.id); else if (ch) items = chipItems(+ch.dataset.i);
  else if (lb) items = keyItems(lb.dataset.k); else if (t.closest('#strip')) items = stripItems();
  else if (t.closest('#paper') && window.ABD_pointsMenu && (items = ABD_pointsMenu(e))) { /* a point, or the outline (abd-points.js) */ }
  else if (t.closest('#paper')) { const p = toPage(e), i = stickerAt(p); if (i >= 0) { cur = i; foot(); draw(); items = stkItems(i); } else { const j = pointPicAt(p); items = j >= 0 ? spotItems(j) : pageItems(); } }
  if (items && t.closest('#paper') && window.ABD_piecesMenu) { const pm = ABD_piecesMenu(toPage(e)); if (pm.length) items = [...pm.slice(1), { sep: 1 }, ...items]; }   // every border piece under the pointer, first
  if (items && t.closest('#paper') && window.ABD_picEdit && ABD_picEdit.sel) { const s = ABD_picEdit.sel(); if (s) items = [{ label: '✎ Edit selected (' + s.n + ')…   Ctrl+E', act: () => ABD_picEdit.editSel() }, { sep: 1 }, ...items]; }   // never greyed while something is picked
  if (!items) return; e.preventDefault(); menu(e.clientX, e.clientY, items);
});

// ---------------- the picture picker ----------------
let pickCat = '*all', pickQ = '', cur = -1, drag = null, hist = [], tilesBw = null;
const flowList = () => (S.list || '').split(',').filter((x) => ICONS[x]);
const svgOf = (id) => `<svg viewBox="0 0 24 24">${S.bw ? lineArt(ICONS[id][1]) : ICONS[id][1]}</svg>`;
function buildPicker() {
  const k = $('#pick'); k.innerHTML = '';
  const q = el('input', { type: 'search', id: 'findPic', placeholder: 'Search pictures: cake, car, pumpkin…', value: pickQ, 'aria-label': 'Search pictures', oninput: () => { pickQ = q.value; fillGrid(); } });
  const lens = el('span', {}); lens.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#2453c7" stroke-width="2.4" stroke-linecap="round"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg>';
  const tab = (key, label) => el('button', { class: 'tab', role: 'tab', 'data-tab': key, id: 'tab-' + key, 'aria-selected': String(pickTab === key), onclick: () => setTab(key) }, label);
  const c = el('select', { 'aria-label': 'Group', onchange: () => { pickCat = c.value; fillGrid(); } }, el('option', { value: '*all' }, `All groups (${Object.keys(ICONS).length})`),
    CATS.map((g) => el('option', { value: g, ...(pickCat === g ? { selected: '' } : {}) }, `${g} (${Object.keys(ICONS).filter((x) => CAT[x] === g).length})`)));
  k.append(el('div', { class: 'hd' }, el('h2', {}, 'Pictures'),
    el('div', { class: 'tabs', role: 'tablist' }, tab('spots', 'Spots'), tab('segs', 'Segments'), tab('corners', 'Corners'), tab('flow', 'Flowing along'), tab('placed', 'Placed')),
    el('div', { class: 'tabbox' },
      el('div', { class: 'pane', 'data-pane': 'spots' }, el('div', { class: 'tiny', style: 'cursor:help;font-size:9.5px', title: 'As on the page: C corners, M centres, O off-centres (faded = the same picture as its kind).\nDrop a picture on a spot to replace just that one, or click a spot, then a picture.\nOuter row: the flowing pictures in page order ; hover one to see if it is inside the line or outside, click one to pick it.' }, 'C corner · M centre · O off-centre · outer row: flowing ⓘ'), el('div', { class: 'map', id: 'map' })),
      el('div', { class: 'pane', 'data-pane': 'segs', id: 'slotSegs' }), el('div', { class: 'pane', 'data-pane': 'corners', id: 'slotCorners' }),
      el('div', { class: 'pane', 'data-pane': 'flow' }, el('div', { class: 'tiny' }, 'These take turns along the border. Click a picture below to add it; drag to reorder; drag one off to take it out.'), el('div', { class: 'strip', id: 'strip' })),
      el('div', { class: 'pane', 'data-pane': 'placed', id: 'foot' })),
    el('div', { class: 'find' }, lens, q), el('div', { class: 'found', id: 'found' }), el('label', {}, c),
    el('div', { class: 'row', style: 'gap:6px;margin-top:6px;flex-wrap:wrap' },
      el('label', { title: 'Symmetry for the pictures on the spots and flowing along (placed pictures keep their own way round).\nOff (HOME): every picture as drawn.\nLeft ↔ right: the right half is mirrored, so the two columns face each other.\nTop ↕ bottom: the bottom half is mirrored.\nAll four ways: each quarter mirrors its neighbours.', style: 'display:flex;gap:4px;align-items:center;font-size:12px' }, 'Mirror',
        el('select', { 'aria-label': 'Mirror the pictures', onchange: (e) => { snap(); if (e.target.value) S.sym = e.target.value; else delete S.sym; refresh(); } },
          ...[['', 'Off'], ['lr', 'Left ↔ right (2 columns)'], ['tb', 'Top ↕ bottom'], ['both', 'All four ways']].map(([v, l]) => el('option', { value: v, ...((S.sym || '') === v ? { selected: '' } : {}) }, l)))),
      HOST && HOST.clipart ? el('button', { class: 'btn', title: 'A picture from the clip-art library (the clip-art server, or this browser’s): kept in this design', onclick: () => HOST.clipart((file, name) => addOwn(file, name)) }, '+ Clip art…') : null,
      el('button', { class: 'btn', title: 'A picture file from this computer: kept in this design', onclick: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && addOwn(i.files[0]); i.click(); } }, (() => { const ic = el('span', { style: 'display:inline-flex;vertical-align:-3px;margin-right:5px' }); ic.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2453c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="13" rx="2"/><circle cx="8" cy="9" r="1.6"/><path d="M3 15l4-4 3 3 2-2 5 5"/><path d="M19.5 13v8M15.5 17h8"/></svg>'; return ic; })(), 'Picture file…'))),
  el('div', { class: 'grid', id: 'grid' }));
  // two panels: the anchor points (spots, flowing along, placed) and the pictures to put on them
  const hd = k.querySelector('.hd'), an = $('#anchors');
  an.replaceChildren(el('div', { class: 'hd' }, hd.querySelector('.tabs'), hd.querySelector('.tabbox')));
  hd.querySelector('h2').remove();
  setTab(pickTab);
  fillGrid(); fillStrip(); fillMap(); foot();
}
// the spots: C1–C4 corners, M1–M4 centres, O1–O8 off-centres, clockwise from the top left (as the page's 16 points)
const LBL = ['C1', 'O1', 'M1', 'O2', 'C2', 'O3', 'M2', 'O4', 'C3', 'O5', 'M3', 'O6', 'C4', 'O7', 'M4', 'O8'];
const NAME = { C: 'Corner', M: 'Centre', O: 'Off-centre' };
const PLACE = ['top left', 'top, left of centre', 'top', 'top, right of centre', 'top right', 'right side, upper', 'right side', 'right side, lower', 'bottom right', 'bottom, right of centre', 'bottom', 'bottom, left of centre', 'bottom left', 'left side, lower', 'left side', 'left side, upper'];
const CELL = [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [4, 1], [3, 1], [2, 1]]; // [row, col]
let pickSpot = -1; // a spot clicked: the next picture clicked goes there
let pickTab = 'spots';
// the tab box: while a picture is dragged over a tab, that tab opens (so the strip can be reached from the spots)
function setTab(key) { pickTab = key; if (window.ABD_styles && ABD_styles.slots) setTimeout(() => ABD_styles.slots(), 0); document.querySelectorAll('#anchors .tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === key))); document.querySelectorAll('#anchors .pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === key)); }
function fillMap() {
  const m = $('#map'); if (!m) return; m.innerHTML = '';
  const P = points(frame(1000, 1300, 0));
  P.forEach((p, j) => {
    const id = ptId(j, p), own = S.pt[j] != null, t = LBL[j];
    const b = el('div', { class: `spot ${t[0].toLowerCase()}${own ? ' own' : ' kind'}${pickSpot === j ? ' chosen' : ''}`, 'data-j': j, style: `grid-row:${CELL[j][0] + 1};grid-column:${CELL[j][1] + 1}`,
      title: `${NAME[t[0]]} ${t.slice(1)} (${PLACE[j]}): ${ICONS[id] ? ICONS[id][0] : 'nothing'}${own ? '' : ICONS[id] ? ' (same as all ' + NAME[t[0]].toLowerCase() + 's)' : ''}`,
      onpointerdown: (e) => { if (e.target.classList.contains('x')) return; if (ICONS[id]) startDrag(e, { kind: 'pic', from: 'point', id, j }); else if (!e.button) { pickSpot = pickSpot === j ? -1 : j; fillMap(); } } });
    b.innerHTML = ICONS[id] ? svgOf(id) : '';
    b.append(el('span', { class: 'lb' }, t));
    // pictures anchored to this spot (abd-bonds.js): a small count; hover lists them
    const tied = (S.stk || []).filter((s) => s.bond && s.bond.to === 'spot:' + j);
    if (tied.length) b.append(el('span', { class: 'bd', title: `Anchored to ${t}: ${tied.map((s) => (ICONS[s.id] ? ICONS[s.id][0] : s.id)).join(', ')}. They follow this spot. Right-click one on the page to let go`,
      style: 'position:absolute;left:-3px;bottom:-3px;min-width:13px;height:13px;padding:0 2px;border-radius:7px;background:#7c3aed;color:#fff;font:600 9px/13px system-ui;text-align:center;pointer-events:auto' }, '⚓' + tied.length));
    if (ICONS[id]) b.append(el('span', { class: 'x', title: 'Nothing on this spot', onpointerdown: (e) => { e.stopPropagation(); snap(); S.pt[j] = ''; refresh(); } }, '×'));
    m.append(b);
  });
  // the flowing pictures, side by side as on the page: outside the line in the outer row, inside it in the inner row
  const [Wp, Hp] = size(); try { drawSvg(Wp, Hp, false); } catch (er) { /* drawn later */ }
  const sideOf = (f) => { const d = [f.hy, Wp - f.hx, Hp - f.hy, f.hx]; return d.indexOf(Math.min(...d)); };   // 0 top, 1 right, 2 bottom, 3 left
  const band = (io, side, style) => { const v = side === 1 || side === 3, b = el('div', { class: `band ${io === 'in' ? 'in' : 'out'}${v ? ' v' : ''}`, style: style || '',
      title: 'Flowing pictures on this side, in page order. Hover one to see if it is inside the line (under), outside (over) or on it. Click one to pick it.' });
    FLOWPOS.filter((f) => sideOf(f) === side).sort((a, c) => (v ? a.hy - c.hy : a.hx - c.hx)).forEach((f) => {
      const g = (S.flo && S.flo[f.key]) || {}, c = 1000 + f.i, sel = window.ABD_points && ABD_points.pic === c;
      const x = el('span', { class: 'mpic ' + (f.io === 'in' ? 'fin' : f.io === 'out' ? 'fout' : 'fon') + (g.hide ? ' hid' : '') + (sel ? ' sel' : ''), title: `Flowing picture ${f.i + 1}: ${ICONS[f.id] ? ICONS[f.id][0] : f.id} · ${f.io === 'in' ? 'inside the line (under)' : f.io === 'out' ? 'outside the line (over)' : 'on the line'}${g.hide ? ' · deleted (right-click it on the page › Bring it back)' : ''}${g.o || g.s || g.r ? ' · changed by hand' : ''}`,
        onclick: () => { if (window.ABD_points && ABD_points.pick) ABD_points.pick(c); } });
      x.innerHTML = ICONS[f.id] ? svgOf(f.id) : '';
      // its own delete, always showing (a deleted one shows ↺: bring it back). Undo also brings it back
      const setHide = (h) => { snap(); const o = { ...((S.flo || {})[f.key] || {}) }; if (h) o.hide = true; else delete o.hide; S.flo = { ...(S.flo || {}), [f.key]: o }; if (!Object.keys(o).length) delete S.flo[f.key]; if (!Object.keys(S.flo).length) delete S.flo; refresh(); };
      x.append(el('span', { class: 'fx' + (g.hide ? ' back' : ''), title: g.hide ? 'Bring this flowing picture back' : 'Delete this flowing picture (only this one; Undo or ↺ brings it back)', onpointerdown: (e) => { e.stopPropagation(); e.preventDefault(); setHide(!g.hide); }, onclick: (e) => e.stopPropagation() }, g.hide ? '↺' : '×'));
      b.append(x); });
    return b; };
  [[0, 'grid-row:1;grid-column:2/7'], [1, 'grid-row:2/7;grid-column:7'], [2, 'grid-row:7;grid-column:2/7'], [3, 'grid-row:2/7;grid-column:1']].forEach(([sd, st]) => m.append(band('out', sd, st)));
  m.append(el('div', { class: 'mapmid', style: 'display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:4px' },
    pickSpot >= 0 ? `Now click a picture for ${LBL[pickSpot]}` : null,
    el('span', { style: 'cursor:help', title: 'Spots: faded = the same picture as all of its kind; solid = its own picture.\nOuter row: the flowing pictures in page order, one strip per segment. Hover one to see if it is inside the line (under), outside (over) or on it. Click one to pick it.' }, 'ⓘ'),
    flowList().length ? el('a', { href: '#', style: 'color:#2453c7', title: 'The flowing pictures repeat from the Flowing along strip, once per segment (between two spots). Click to open it.', onclick: (e) => { e.preventDefault(); setTab('flow'); } }, 'Strip ›') : null));
}
function fillGrid() {
  const g = $('#grid'); g.innerHTML = ''; tilesBw = S.bw;
  const q = pickQ.trim().toLowerCase(), on = flowList();
  const ok = (id) => (!q ? pickCat === '*all' || CAT[id] === pickCat : (id + ' ' + ICONS[id][0] + ' ' + CAT[id]).toLowerCase().includes(q));
  CATS.forEach((grp) => {
    const ids = Object.keys(ICONS).filter((id) => CAT[id] === grp && ok(id)); if (!ids.length) return;
    if (pickCat === '*all' || q) g.append(el('div', { class: 'grp' }, grp));
    ids.forEach((id) => { const b = el('div', { class: 'tile', role: 'button', tabindex: '0', title: ICONS[id][0], 'data-id': id, 'aria-pressed': String(on.includes(id)), onpointerdown: (e) => startDrag(e, { kind: 'pic', from: 'picker', id }) });
      b.innerHTML = svgOf(id);
      if (id.startsWith('my-')) { b.style.position = 'relative'; b.append(el('span', { class: 'x', title: 'Take this picture out of the design', style: 'position:absolute;top:-5px;right:-5px;width:16px;height:16px;border-radius:50%;background:#1d2330;color:#fff;font:700 11px/16px system-ui;text-align:center;cursor:pointer', onpointerdown: (e) => { e.stopPropagation(); e.preventDefault(); snap(); delete S.own[id]; refresh(); } }, '×')); }
      g.append(b); });
  });
  if (!g.children.length) g.append(el('div', { class: 'grp' }, 'No pictures match'));
  const n = g.querySelectorAll('.tile').length, f = $('#found'); if (f) f.textContent = q ? `${n} picture${n === 1 ? '' : 's'} found for “${pickQ.trim()}” in all groups` : '';
}
// a picture made into data for the design: an SVG as it is when small (sharp at any size), else a PNG at most 400 pixels
async function addOwn(file, name) {
  try {
    let url;
    if (/svg/.test(file.type) && file.size < 60000) { const t = await file.text(); url = 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(t), (b) => String.fromCharCode(b)).join('')); }
    else { const u = URL.createObjectURL(file); try { const img = new Image(); img.src = u; await img.decode(); const n = Math.max(img.naturalWidth, img.naturalHeight) || 400, k = Math.min(1, 400 / n), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.naturalWidth || 400) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || 400) * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); url = c.toDataURL('image/png'); } finally { URL.revokeObjectURL(u); } }
    snap(); const id = 'my-' + newId(); S.own = { ...(S.own || {}), [id]: [name || file.name.replace(/\.\w+$/, '') || 'My picture', url] };
    pickCat = MINE; pickQ = ''; refresh();
  } catch (e) { alert('That picture could not be read.'); }
}
function fillStrip() {
  const s = $('#strip'); if (!s) return; s.innerHTML = '';
  const l = flowList();
  if (!l.length) s.append(el('div', { class: 'empty' }, 'Drop pictures here to flow them along the border'));
  l.forEach((id, i) => { const c = el('div', { class: 'chip', title: ICONS[id][0], 'data-i': i, onpointerdown: (e) => { if (e.target.classList.contains('x')) return; startDrag(e, { kind: 'pic', from: 'strip', id, i }); } });
    c.innerHTML = svgOf(id); c.append(el('span', { class: 'x', title: 'Take it out', onpointerdown: (e) => { e.stopPropagation(); snap(); const m = flowList(); m.splice(i, 1); S.list = m.join(','); refresh(); } }, '×')); s.append(c); });
  document.querySelectorAll('#grid .tile').forEach((t) => t.setAttribute('aria-pressed', String(l.includes(t.dataset.id))));
}
// the picker's foot: the chosen placed picture, or what is placed
function foot() {
  const f = $('#foot'); if (!f) return; f.innerHTML = ''; const t = S.stk[cur];
  const tb = $('#tab-placed'); if (tb) tb.textContent = `Placed (${S.stk.length})`;
  if (t && pickTab !== 'placed' && !foot.quiet) setTab('placed');
  if (!t) f.append(el('div', { class: 'tiny' }, 'Drop a picture anywhere on the page (away from the spots) and it stays where you drop it. Click one on the page to size, turn or copy it here.'));
  if (t) {
    const r = (key, label, min, max) => { const v = el('span', { class: 'val' }, String(Math.round(t[key] || 0))); const x = el('input', { type: 'range', min, max, value: t[key] || 0, onpointerdown: snap, oninput: () => { t[key] = +x.value; v.textContent = x.value; draw(); } }); return el('label', {}, el('span', {}, label), x, v); };
    f.append(el('div', { class: 'tiny' }, el('b', {}, ICONS[t.id][0]), ' · drag it, pull its corner to size it, Delete takes it off'), r('size', 'Size', 8, 240), r('rot', 'Turn', -180, 180),
      el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { snap(); S.stk.push({ ...t, fx: t.fx + 0.03, fy: t.fy + 0.03 }); cur = S.stk.length - 1; refresh(); } }, 'Copy'),
        el('button', { class: 'btn', onclick: () => { snap(); S.stk.push(S.stk.splice(cur, 1)[0]); cur = S.stk.length - 1; refresh(); } }, 'To the front'),
        el('button', { class: 'btn', onclick: () => { const i = cur; askDel('this placed picture', () => { snap(); S.stk.splice(i, 1); cur = -1; refresh(); }); } }, 'Delete')));
  } else {
    const nPt = Object.keys(S.pt).length;
    f.append(el('div', { class: 'tiny' }, `${S.stk.length} placed on the page · ${nPt} single point${nPt === 1 ? '' : 's'} changed · Ctrl+Z undoes`),
      el('div', { class: 'row' }, el('button', { class: 'btn', ...(S.stk.length ? {} : { disabled: '' }), onclick: () => { snap(); S.stk = []; refresh(); } }, 'Clear placed pictures'),
        el('button', { class: 'btn', ...(nPt ? {} : { disabled: '' }), onclick: () => { snap(); S.pt = {}; refresh(); } }, 'Points back to their kind')));
  }
}

// ---------------- dragging ----------------
