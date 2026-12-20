/* ABDCraft: ART IN USE (Settings › Art). Change how the border's art looks ON THE BORDER only: thinner or thicker lines,
   another look (one ink, wire outline, hand-drawn, faded), a calligraphy pen (a broad nib swept over the art: thick and
   thin strokes), and for strips drawn as a column, a quarter turn so they run along the side.
   The clip art, the packs and your sets never change. "Save a copy to my set" keeps the changed art as new art;
   "Change it in the editor" makes the changes into a copy of its own (in this design) and opens the editor on it.
   Everything works in the art's own drawing space, before it is laid along a side: so a pen angle or a weight is the same
   on every side (the top's art turned for the right side keeps its strokes), and line art (strokes) and filled art
   (shapes) are each changed the way that suits them: strokes get wider, shapes grow or shrink at their edges.
   Settings per kind: segments (…S) and corners + designs (…C): txW, txLook, txInk, txNib, txAng (zero-centred: 100 = 0), txTurn.
   window.ABD_tx = { def(def), info(def), bake(def) } */
(function () {
  'use strict';
  if (!window.ABD || typeof S === 'undefined') return;
  const D = { W: 100, Look: 'as', Ink: '#1d2330', Nib: 0, Ang: 100, Turn: 'as' }, N = Object.keys(D);
  const KK = (kind) => (kind === 'seg' ? 'S' : 'C'), key = (n, k) => 'tx' + n + k;
  N.forEach((n) => ['S', 'C'].forEach((k) => { if (!(key(n, k) in BASE)) BASE[key(n, k)] = D[n]; }));
  const fill = () => N.forEach((n) => ['S', 'C'].forEach((k) => { if (S[key(n, k)] == null) S[key(n, k)] = D[n]; }));
  const get = (n, k) => (S[key(n, k)] == null ? D[n] : S[key(n, k)]);
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const hs = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

  // what kind of art it is: line art (mostly strokes) or filled shapes; for a strip, whether its repeat runs along or stands up
  const INFO = new WeakMap();
  function info(def) { if (!def || !def.art) return null; let r = INFO.get(def); if (r) return r; const a = def.art, t = (a.body || '') + (a.css || '');
    const shapes = (t.match(/<(path|rect|circle|ellipse|polygon|polyline|line)\b/g) || []).length, strokes = (t.match(/stroke\s*[=:]\s*["']?(?!none)[#a-z]/gi) || []).length, open = (t.match(/fill\s*[=:]\s*["']?none/gi) || []).length;
    const line = shapes > 0 && (strokes >= shapes * 0.6 || open >= shapes * 0.6), u = a.u;
    r = { line, mixed: !line && strokes > 0, shapes, along: !u || u[2] >= u[3] * 0.87, unit: u };
    INFO.set(def, r); return r; }
  const refOf = (a) => { const b = a.u || a.box || a.vb || [0, 0, 24, 24]; return Math.max(1e-3, Math.min(Math.abs(b[2]), Math.abs(b[3]))); };
  const turnBox = (b, t) => (!b ? b : t === 'r' ? [-(b[1] + b[3]), b[0], b[3], b[2]] : t === 'l' ? [b[1], -(b[0] + b[2]), b[3], b[2]] : t === 'flip' ? [b[0], -(b[1] + b[3]), b[2], b[3]] : b);
  const TURN = { r: 'rotate(90)', l: 'rotate(-90)', flip: 'scale(1 -1)' };

  // the art with this kind's changes: a new def (own id, so the page draws it once), or the same def when nothing is changed
  const MEMO = new WeakMap();
  function def(d) { if (!d || !d.art || !d.art.body) return d; const k = KK(d.kind), v = N.map((n) => get(n, k)); const [W, look, , nib, , turn] = v; if (W === 100 && look === 'as' && !(nib > 0) && !(d.kind === 'seg' && turn !== 'as')) return d;
    const sig = v.join('|'), m = MEMO.get(d); if (m && m.sig === sig) return m.out;
    const out = make(d, k, v); MEMO.set(d, { sig, out }); return out; }
  function make(d, k, [W, look, ink, nib, ang, turn]) {
    const a = d.art, ref = refOf(a), I = info(d), fid = 'abx-' + hs(d.id + k + [W, look, ink, nib, ang, turn].join()), f = Math.pow(2, (W - 100) / 100);
    let body = a.body, css = a.css || '', flt = '', last = 'SourceGraphic';
    // weight: line art: every stroke wider or narrower (and those with no width given); shapes: grow or shrink at their edges
    if (W !== 100) {
      if (I.line || I.mixed) { const sw = (s, x) => s.replace(x, (all, n) => all.replace(n, String(r3(+n * f))));
        body = sw(body, /stroke-width\s*=\s*["']([\d.]+)/g); body = sw(body, /stroke-width\s*:\s*([\d.]+)/g); css = sw(css, /stroke-width\s*:\s*([\d.]+)/g);
        body = `<g stroke-width="${r3(f)}">${body}</g>`; }
      if (!I.line) { const rad = r3(Math.abs(f - 1) * ref * (I.mixed ? 0.03 : 0.06)); if (rad > 0) { flt += `<feMorphology in="${last}" operator="${f > 1 ? 'dilate' : 'erode'}" radius="${rad}" result="w"/>`; last = 'w'; } } }
    // the look
    if (look === 'ink') flt += `<feFlood flood-color="${ink}"/><feComposite in2="${last}" operator="in" result="k"/>`;
    else if (look === 'wire') flt += `<feMorphology in="${last}" operator="dilate" radius="${r3(ref * 0.018)}" result="d"/><feComposite in="d" in2="${last}" operator="out" result="o"/><feFlood flood-color="${ink}"/><feComposite in2="o" operator="in" result="k"/>`;
    else if (look === 'hand') flt += `<feTurbulence type="fractalNoise" baseFrequency="${r3(1 / (ref * 0.6))}" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="${last}" in2="t" scale="${r3(ref * 0.03)}" xChannelSelector="R" yChannelSelector="G" result="k"/>`;
    let inner = flt ? `<filter id="${fid}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">${flt}</filter>` : '';
    inner = (inner ? `<defs>${inner}</defs>` : '') + `<g${flt ? ` filter="url(#${fid})"` : ''}${look === 'soft' ? ' opacity=".45"' : ''}>${body}</g>`;
    // the calligraphy pen: a broad nib swept over the art at the pen angle (0 = 35°, the usual pen hold): thick and thin strokes
    if (nib > 0) { const dd = ref * nib / 100 * 0.2, th = (35 + (ang - 100) * 0.9) * Math.PI / 180, n = Math.max(2, Math.min(16, Math.ceil(dd / (ref * 0.008)))), ux = Math.cos(th), uy = Math.sin(th);
      const at = (i) => -dd / 2 + dd * i / (n - 1), id0 = fid + '-n';
      inner = `<g id="${id0}" transform="translate(${r3(ux * at(0))} ${r3(uy * at(0))})">${inner}</g>` + Array.from({ length: n - 1 }, (_, i) => `<use href="#${id0}" transform="translate(${r3(ux * (at(i + 1) - at(0)))} ${r3(uy * (at(i + 1) - at(0)))})"/>`).join(''); }
    const art = { ...a, css, body: inner };
    // a strip drawn as a column: turned so it runs along the side (its repeat box turns with it)
    if (d.kind === 'seg' && TURN[turn]) { const uu = a.u || a.box, cl = uu ? `<defs><clipPath id="${fid}-t" clipPathUnits="userSpaceOnUse"><rect x="${uu[0]}" y="${uu[1]}" width="${uu[2]}" height="${uu[3]}"/></clipPath></defs>` : '';   // one repeat only (the art may hold more): turned, the rest would spill across the band
      art.body = `<g transform="${TURN[turn]}">${cl}<g${cl ? ` clip-path="url(#${fid}-t)"` : ''}>${inner}</g></g>`; art.u = turnBox(a.u, turn); art.box = turnBox(a.box, turn); art.vb = turnBox(a.vb, turn); delete art.mz; }
    return { ...d, id: d.id + '~' + hs(fid), art, txOf: d.id }; }

  // ---------------------------------------------------------------- the art in use now, for a kind (the first piece of that kind)
  function inUse(kind) { if (!window.ABD_pieces || !window.ABD_styles) return null; const pc = ABD_pieces.geo(816, 1056).find((p) => (kind === 'seg' ? p.kind !== 'corner' : p.kind === 'corner')); if (!pc) return null;
    const st = ABD_styles.styleOf(pc); if (!st || !st.startsWith('u:')) return { key: st, def: null }; const id = st.slice(2), d = (S.pcd && S.pcd[id]) || (ABD_styles.lib() || {})[id] || null; return { key: st, def: d && d.art ? d : null }; }
  const kindNow = (k) => (k === 'S' ? 'seg' : 'corner');
  const resetK = (k) => { snap(); N.forEach((n) => { S[key(n, k)] = D[n]; }); build(); draw(); markChg(); };

  // a copy of the art with the changes in it, of its own (this design): used in place of the art, then the editor opens on it
  // for the editor: the pen's copies (<use>) written out as real shapes, so every line can be picked and changed by hand
  function flat(body) { try { const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`, 'image/svg+xml'), root = doc.documentElement; if (root.querySelector('parsererror')) return body;
    root.querySelectorAll('use').forEach((u) => { const h = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').slice(1), src = h && root.querySelector(`[id="${h}"]`); if (!src) return;
      const g = doc.createElementNS('http://www.w3.org/2000/svg', 'g'), c = src.cloneNode(true); c.removeAttribute('id'); g.setAttribute('transform', u.getAttribute('transform') || ''); g.append(c); u.replaceWith(g); });
    root.querySelectorAll('[id$="-n"]').forEach((e) => e.removeAttribute('id'));
    return [...root.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('').replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, ''); } catch (e) { return body; } }
  function bake(kind, then) { const u = inUse(kind); if (!u || !u.def) return null; const d = def(u.def); if (d === u.def && !then) return null;
    const nd = { ...u.def, id: 'tx' + Date.now().toString(36), name: u.def.name + ' (changed)', pack: '', art: { ...d.art, body: flat(d.art.body) } }; delete nd.txOf;
    snap(); ABD_styles.register(nd); S.pcd = { ...(S.pcd || {}), [nd.id]: nd }; N.forEach((n) => { S[key(n, KK(kind))] = D[n]; });
    const P = { ...(S.pcs || {}), by: { ...((S.pcs || {}).by || {}) } }, isK = (id) => (kind === 'seg' ? id.length > 2 : id.length === 2);
    Object.keys(P.by).forEach((id) => { if (isK(id) && P.by[id] === u.key) P.by[id] = 'u:' + nd.id; });
    if (kind === 'seg') { if (!P.seg || P.seg === u.key) P.seg = 'u:' + nd.id; } else if (!P.corner || P.corner === u.key) P.corner = 'u:' + nd.id;
    S.pcs = P; refresh(); return nd; }
  function toEditor(kind, say) { const nd = bake(kind, true); if (!nd) { say('Nothing to edit: pick art (a pack, an import or your set) for these pieces first.'); return; }
    if (!window.ABD_vector) { say('The editor is missing (abd-vector.js).'); return; }
    ABD_vector.open(nd, (art) => { snap(); nd.art = { ...nd.art, ...art }; S.pcd = { ...(S.pcd || {}), [nd.id]: nd }; ABD_styles.register(nd); refresh(); });
    say(`“${nd.name}”: a copy of its own in this design, with the changes drawn in; the original art is as it was.`); }
  async function toSet(kind, say) { const u = inUse(kind); if (!u || !u.def) { say('Pick art for these pieces first.'); return; } const d = def(u.def), a = d.art, id = 'changed-art'; let p = null;
    try { if (ABD_packs.isLocal(id)) p = await ABD_packs.load(id); } catch (e) { p = null; }
    const items = p ? p.items.slice() : []; items.push({ id: 'c' + Date.now().toString(36), n: u.def.name + ' (changed)', cat: u.def.kind, vb: a.vb, box: a.box || a.vb, css: a.css, body: a.body, unit: a.u, for: a.for });
    await ABD_packs.saveSet({ id, name: 'Changed art', src: 'Settings › Art', made: (p && p.made) || new Date().toISOString(), items }); refresh();
    say(`✓ A copy went into your set “Changed art” (★ in the art packs; ${items.length} in it). The border keeps its changes as they are.`); }

  // ---------------------------------------------------------------- Settings › Art
  let FOR = 'S';
  const LOOKS = [['as', 'As drawn'], ['ink', 'One ink (silhouette)'], ['wire', 'Wire (outline only)'], ['hand', 'Hand-drawn (a little wobble)'], ['soft', 'Faded (light)']];
  const TURNS = [['as', 'As drawn (runs along)'], ['r', 'Turn ¼ right (a column → along)'], ['l', 'Turn ¼ left (a column → along)'], ['flip', 'Flip across (inside ↔ outside)']];
  const PRE = [['', 'Quick looks…'], ['bold', 'Bolder', { W: 160 }], ['fine', 'Finer', { W: 50 }], ['cal', 'Calligraphy', { Nib: 55, Ang: 100 }], ['calb', 'Calligraphy, bold', { Nib: 75, W: 130 }],
    ['wire', 'Wire frame', { Look: 'wire' }], ['ink', 'Ink silhouette', { Look: 'ink' }], ['hand', 'Hand-drawn', { Look: 'hand' }], ['hcal', 'Hand-drawn pen', { Look: 'hand', Nib: 45 }], ['soft', 'Faded', { Look: 'soft' }]];
  function pane() { fill(); const k = FOR, kind = kindNow(k), u = inUse(kind), I = u && u.def && info(u.def), msg = el('div', { class: 'tiny', role: 'status' }), say = (t) => { msg.textContent = t; };
    const forSel = el('select', { title: 'Which art these settings change', onchange: () => { FOR = forSel.value; build(); } }, el('option', { value: 'S', ...(k === 'S' ? { selected: '' } : {}) }, 'Segments (strips)'), el('option', { value: 'C', ...(k === 'C' ? { selected: '' } : {}) }, 'Corners and designs'));
    const what = !u ? 'No border style is on.' : !u.def ? 'In use: a built-in style (drawn by code). These changes work on art: a pack, an import or one of your sets.'
      : `In use: “${u.def.name}” · ${I.line ? 'line art (strokes): the weight makes its lines wider or narrower' : I.mixed ? 'lines and shapes' : 'filled shapes: the weight grows or shrinks them at the edges'}${kind === 'seg' && I.unit ? ' · ' + (I.along ? 'runs along (drawn across)' : 'stands up (drawn as a column?): try Turn ¼') : ''}.`;
    const pre = el('select', { title: 'A ready mix of the settings below (then change any of them)', onchange: () => { const p = PRE.find((x) => x[0] === pre.value); if (!p || !p[2]) return; snap(); N.forEach((n) => { S[key(n, k)] = D[n]; }); Object.entries(p[2]).forEach(([n, v]) => { S[key(n, k)] = v; }); build(); draw(); markChg(); } }, PRE.map(([v, l]) => el('option', { value: v }, l)));
    const ang = crng(key('Ang', k), 'Pen angle', 100, 5, 'The pen’s angle: 0 (the middle) = 35°, the usual hold; − flatter, + steeper. It is the angle in the art, so every side matches. Double-click: 0');
    const out = [el('label', { class: 'row' }, el('span', {}, 'For'), forSel), tiny(what), pre,
      crng(key('W', k), 'Line weight', 100, 5, 'Thinner or thicker: 0 (the middle) = as drawn, − thinner, + thicker. Line art: its strokes; shapes: their edges. Double-click: 0'),
      sel(key('Look', k), 'Look', LOOKS, false, build), ...(['ink', 'wire'].includes(get('Look', k)) ? [col(key('Ink', k), 'Ink')] : []),
      sub('Calligraphy pen'), rng(key('Nib', k), 'Pen width', 0, 100, 5), ang,
      ...(kind === 'seg' ? [sub('Direction'), sel(key('Turn', k), 'Drawn as', TURNS)] : []),
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;margin-top:6px' },
        el('button', { class: 'btn', type: 'button', title: 'These settings back to as drawn (for ' + (k === 'S' ? 'segments' : 'corners and designs') + ')', onclick: () => resetK(k) }, '↺ As drawn'),
        el('button', { class: 'btn', type: 'button', title: 'Draw the changes into a copy of its own (in this design), use it in place of the art, and open the editor on it: then change any line by hand', onclick: () => toEditor(kind, say) }, '✎ Change it in the editor'),
        el('button', { class: 'btn', type: 'button', title: 'Keep the changed art as new art in your set “Changed art” (★ in the art packs), to use on any border', onclick: () => toSet(kind, say) }, '＋ Save a copy to my set')),
      msg, tiny('Only the border’s copy changes: the clip art, the packs and your sets stay as they are, unless you save a copy. Pen width 0 = no pen.')];
    return out; }
  if (typeof OTABS !== 'undefined' && !OTABS.some((t) => t[0] === 'art')) { OTABS.splice(OTABS.findIndex((t) => t[0] === 'accent') + 1, 0, ['art', 'Art']); PANES.art = pane; if (document.getElementById('optTabs')) build(); }
  window.ABD_tx = { def, info, bake: (kind) => bake(kind), inUse };
})();
