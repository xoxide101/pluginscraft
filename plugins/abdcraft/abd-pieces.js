/* ABDCraft · abd-pieces: the border as PIECES, step 1 (the model, shown as guides; the drawing is not changed yet).
   A piece is a line with three centres: A (start), B (middle) and C (end). A CORNER bends at B; a SEGMENT is the same, straight.
   Each side between the corners is N segments (1, 2, 4, 8…: it's all just scale).
   At every centre, 7 levels across the band, out to in:
     max out  · the room's outer limit (the printer margin)            ┐ dynamic: from the page and its settings
     outer    · ¾ of the way from the centre to max out (HOME)          │
     outer connector · between the centre and outer (½, HOME)          │ ← the three connectors are the JOIN points
     centre   · movable, −100 … +100 (0 = the middle of the room)       │   (where a piece meets the next one:
     inner connector · between the centre and inner (½, HOME)          │    a blend or a weld, next step)
     inner    · ¾ of the way from the centre to max in (HOME)          │
     max in   · the room's inner limit (margin + Room)                  ┘
   Every value is a fraction of the one above it, so a new page size or room carries through to every point.
   Kept in the design (undo works): S.pc = { n, fit, arm, ends:{c,q,cn}, bend:{c,q,cn}, seg:{c,q,cn} }.
   All the maths is vector: ABD_pieces.geo(W, H) gives every piece's points for the next steps (blends as Bézier bridges). */
(function () {
  'use strict';
  if (!window.ABD) return;
  const HOME = { n: 4, fit: 'count', arm: 100, ends: { c: 0, q: 75, cn: 50 }, bend: { c: 0, q: 75, cn: 50 }, seg: { c: 0, q: 75, cn: 50 }, join: 'blend', weld: { id: 'daisy', size: 100 } };
  const VK = 'abdcraft-pieces'; let V = { show: false, all: true, ports: true, part: 'ends' };
  try { Object.assign(V, JSON.parse(localStorage.getItem(VK) || '{}')); } catch { /* defaults */ }
  const keepV = () => { try { localStorage.setItem(VK, JSON.stringify(V)); } catch { /* full */ } };
  const pc = () => { const p = S.pc || {}; return { ...HOME, ...p, ends: { ...HOME.ends, ...(p.ends || {}) }, bend: { ...HOME.bend, ...(p.bend || {}) }, seg: { ...HOME.seg, ...(p.seg || {}) }, weld: { ...HOME.weld, ...(p.weld || {}) } }; };
  const LV = ['mo', 'o', 'oc', 'c', 'ic', 'i', 'mi'];
  const NAMES = { mo: 'Max out', o: 'Outer', oc: 'Outer connector', c: 'Centre', ic: 'Inner connector', i: 'Inner', mi: 'Max in' };

  // ---------------------------------------------------------------- the model (distances from the page edge, design units)
  function room() { const mo = S.margin * IN, mi = mo + Math.max(0.05, S.room) * IN; return { mo, mi }; }
  function levels(L, R) {   // L = { c, q, cn }: centre (−100…100), outer/inner at q % of the way to max, connectors at cn % of the way to outer/inner
    const mid = (R.mo + R.mi) / 2, half = (R.mi - R.mo) / 2, cd = mid - (L.c / 100) * half, q = L.q / 100, cn = L.cn / 100;
    const o = cd + (R.mo - cd) * q, i = cd + (R.mi - cd) * q;
    return { mo: R.mo, o, oc: cd + (o - cd) * cn, c: cd, ic: cd + (i - cd) * cn, i, mi: R.mi };
  }
  function geo(W, H) {
    const P = pc(), R = room(), band = R.mi - R.mo, arm = Math.min(Math.min(W, H) / 2 - 1, R.mi + band * P.arm / 100);
    const E = levels(P.ends, R), B = levels(P.bend, R), G = levels(P.seg, R), out = [];
    // the 4 corners, clockwise from the top left; sx, sy: which way is "into the page" from that corner
    [['tl', 0, 0, 1, 1], ['tr', W, 0, -1, 1], ['br', W, H, -1, -1], ['bl', 0, H, 1, -1]].forEach(([id, X, Y, sx, sy]) => {
      const st = (lv, k) => Object.fromEntries(LV.map((n) => [n, k === 'A' ? [X + sx * arm, Y + sy * lv[n]] : k === 'C' ? [X + sx * lv[n], Y + sy * arm] : [X + sx * lv[n], Y + sy * lv[n]]]));
      out.push({ kind: 'corner', id, A: st(E, 'A'), B: st(B, 'B'), C: st(E, 'C') });
    });
    // the sides between the corners: N segments each (or the same size everywhere: the count follows the length)
    const sides = [['top', arm, 0, W - arm, 0, 0, 1], ['right', W, arm, W, H - arm, -1, 0], ['bottom', W - arm, H, arm, H, 0, -1], ['left', 0, H - arm, 0, arm, 1, 0]];
    const lens = sides.map(([, ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay)), short = Math.min(...lens);
    sides.forEach(([id, ax, ay, bx, by, nx, ny], s) => {
      const n = P.fit === 'size' ? Math.max(1, Math.round(P.n * lens[s] / short)) : P.n;
      for (let k = 0; k < n; k++) {
        const at = (t, d) => [ax + (bx - ax) * t + nx * d, ay + (by - ay) * t + ny * d], t0 = k / n, t1 = (k + 1) / n;
        const st = (t, L) => Object.fromEntries(LV.map((nm) => [nm, at(t, L[nm])]));
        // Blend: where a segment meets a corner it starts at the corner's levels and curves to its own by its middle
        const bl = P.join === 'blend', a0 = bl && k === 0 ? E : G, c1 = bl && k === n - 1 ? E : G;
        out.push({ kind: 'seg', id: id + (k + 1), side: id, k, n, blend: bl && (a0 !== G || c1 !== G), A: st(t0, a0), B: st((t0 + t1) / 2, G), C: st(t1, c1) });
      }
    });
    // the joins: where one piece meets the next (its three connectors, halfway between the two pieces' own)
    const J = [], segs = out.filter((p) => p.kind === 'seg'), cor = Object.fromEntries(out.filter((p) => p.kind === 'corner').map((p) => [p.id, p]));
    const mid = (a, b) => Object.fromEntries(['oc', 'c', 'ic'].map((n) => [n, [(a[n][0] + b[n][0]) / 2, (a[n][1] + b[n][1]) / 2]]));
    const ends = { top: [['tl', 'A'], ['tr', 'A']], right: [['tr', 'C'], ['br', 'C']], bottom: [['br', 'A'], ['bl', 'A']], left: [['bl', 'C'], ['tl', 'C']] };
    segs.forEach((s) => { const [[c0, e0], [c1, e1]] = ends[s.side];
      J.push(mid(s.A, s.k === 0 ? cor[c0][e0] : s.A));
      if (s.k === s.n - 1) J.push(mid(s.C, cor[c1][e1])); });
    out.joins = J;
    return out;
  }

  // ---------------------------------------------------------------- the guides on the page (screen only)
  const COL = { mo: ['#ea580c', 1, '5 4'], o: ['#9a3412', 1.3, ''], oc: ['#d97706', 1, '2 2'], c: ['#6d28d9', 1.8, ''], ic: ['#d97706', 1, '2 2'], i: ['#047857', 1.3, ''], mi: ['#10b981', 1, '5 4'] };
  function overlay(W, H) {
    if (!V.show) return '';
    const u = 1 / (($('#paper').getBoundingClientRect().width / W) || 1), G = geo(W, H), show = V.all ? LV : ['o', 'c', 'i'];
    const pt = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`, line = (pc, n) => [pc.A[n], pc.B[n], pc.C[n]].map(pt).join(' ');
    let o = '<g pointer-events="none">';
    G.forEach((pc) => {
      o += `<polygon points="${line(pc, 'o')} ${[pc.C.i, pc.B.i, pc.A.i].map(pt).join(' ')}" fill="${pc.kind === 'corner' ? '#a78bfa' : '#5eead4'}" fill-opacity=".16"/>`;
      show.forEach((n) => { const [c, w, d] = COL[n]; o += `<polyline points="${line(pc, n)}" fill="none" stroke="${c}" stroke-width="${w * u}"${d ? ` stroke-dasharray="${d.split(' ').map((v) => v * u).join(' ')}"` : ''}/>`; });
      if (V.ports) ['A', 'C'].forEach((k) => ['oc', 'c', 'ic'].forEach((n) => { const p = pc[k][n]; o += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(n === 'c' ? 3 : 2.2) * u}" fill="#d97706" stroke="#fff" stroke-width="${0.6 * u}"/>`; }));
      const b = pc.B.c; o += `<rect x="${(b[0] - 2.6 * u).toFixed(1)}" y="${(b[1] - 2.6 * u).toFixed(1)}" width="${5.2 * u}" height="${5.2 * u}" fill="#6d28d9" transform="rotate(45 ${b[0].toFixed(1)} ${b[1].toFixed(1)})"/>`;
    });
    return o + '</g>';
  }
  const prev = window.ABD_overlay;
  window.ABD_overlay = (W, H) => (prev ? prev(W, H) : '') + overlay(W, H);

  // ---------------------------------------------------------------- changing it (undo: one step per drag)
  let snapped = false;
  const setPc = (fn, final) => { if (!snapped) { snap(); snapped = true; } const p = pc(); fn(p); S.pc = p; draw(); if (final) { snapped = false; ABD.update(); } };
  const isHome = () => JSON.stringify(pc()) === JSON.stringify(HOME);

  // the ribbon control: which part, then its sliders (0 = HOME, in the middle, as everywhere)
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  document.head.append(E('style', {}, `.abdpc{display:grid;grid-template-columns:auto 118px 40px;gap:0 6px;align-items:center;font:11px system-ui;color:#3b4150;padding:0 4px;line-height:1.1}.abdpc input{height:16px;margin:0}.abdpc select{height:20px}
    .abdpc input[type=range]{width:118px;accent-color:#6d28d9}.abdpc input[type=number]{width:40px;font:11px system-ui;padding:0 2px;border:1px solid #c8cfdc;border-radius:4px}
    .abdpc select{font:11.5px system-ui;grid-column:1/4}.abdpcn{display:flex;flex-direction:column;gap:3px;font:11.5px system-ui;color:#3b4150;padding:2px 4px}.abdpcn div{display:flex;gap:3px}
    .abdpcn button{font:12px system-ui;min-width:26px;padding:1px 4px;border:1px solid #c8cfdc;border-radius:4px;background:#fff;cursor:pointer}.abdpcn button.on{border-color:#6d28d9;background:#ede9fe;color:#5b21b6}`));
  const PARTS = [['ends', 'Corner ends (A, C)', 'The two ends of every corner, where it meets the sides'], ['bend', 'Corner bend (B)', 'The bend in the middle of every corner'], ['seg', 'Segments', 'Every straight segment along the sides']];
  // [key, label, internal min, max, HOME, tip]; shown as value − HOME (0 = HOME)
  const ROWS = [['c', 'Centre', -100, 100, 0, 'The centre line: 0 = the middle of the room, + toward max out (the edge), − toward max in (the page)'],
    ['q', 'Outer / inner', 0, 100, 75, 'How far outer and inner sit from the centre toward max out / max in (HOME 0 = ¾ of the way)'],
    ['cn', 'Connectors', 0, 100, 50, 'Where the outer and inner connectors sit between the centre and outer / inner (HOME 0 = halfway): the join points']];
  let lvBox = null;
  function lvCtl() {
    lvBox = E('div', { class: 'abdpc', title: 'The levels of the chosen part: every slider has HOME in the middle (0); double-click a slider for HOME' }); paintLv(); return lvBox;
  }
  function paintLv() {
    if (!lvBox || lvBox.contains(document.activeElement) && document.activeElement.type === 'range') return;
    const P = pc(), L = P[V.part];
    const sel = E('select', { title: 'Which part the sliders change (all four corners, mirrored)', onchange: (e) => { V.part = e.target.value; keepV(); paintLv(); } }, ...PARTS.map(([v, l, t]) => E('option', { value: v, title: t, selected: V.part === v }, l)));
    const kids = [sel];
    ROWS.forEach(([k, l, mn, mx, h, tip]) => {
      const r = E('input', { type: 'range', min: mn - h, max: mx - h, step: 1, value: L[k] - h, title: tip }), n = E('input', { type: 'number', min: mn - h, max: mx - h, value: L[k] - h, title: tip + ` (now ${L[k]}${k === 'c' ? '' : ' %'})` });
      const put = (v, fin) => { v = Math.max(mn - h, Math.min(mx - h, +v || 0)); r.value = n.value = v; setPc((p) => { p[V.part][k] = v + h; }, fin); };
      r.oninput = () => put(r.value, false); r.onchange = () => put(r.value, true); r.ondblclick = () => put(0, true);
      n.onchange = () => put(n.value, true); n.onkeydown = (e) => e.stopPropagation();
      kids.push(E('span', { title: tip }, l), r, n);
    });
    lvBox.replaceChildren(...kids);
  }
  let nBox = null;
  function nCtl() { nBox = E('div', { class: 'abdpcn' }); paintN(); return nBox; }
  function paintN() {
    if (!nBox) return; const P = pc();
    const btn = (v) => E('button', { type: 'button', class: P.n === v ? 'on' : null, title: `${v} segment${v > 1 ? 's' : ''} per side`, onclick: () => setPc((p) => { p.n = v; }, true) }, String(v));
    const fit = E('select', { title: 'On a page that isn’t square: the same number of segments on every side (the long sides get longer ones), or the same size everywhere (the long sides get more)', onchange: (e) => setPc((p) => { p.fit = e.target.value; }, true) },
      E('option', { value: 'count', selected: P.fit === 'count' }, 'Same count'), E('option', { value: 'size', selected: P.fit === 'size' }, 'Same size'));
    const arm = E('input', { type: 'range', min: -100, max: 200, step: 5, value: P.arm - 100, title: 'How far each corner reaches along the edges (0 = HOME: one band past the room; double-click for HOME)', style: 'width:96px;accent-color:#6d28d9' });
    arm.oninput = () => setPc((p) => { p.arm = +arm.value + 100; }, false); arm.onchange = () => setPc((p) => { p.arm = +arm.value + 100; }, true); arm.ondblclick = () => { arm.value = 0; setPc((p) => { p.arm = 100; }, true); };
    nBox.replaceChildren(E('div', { title: 'Segments per side: it’s all just scale' }, ...[1, 2, 4, 8].map(btn)), fit, E('label', { style: 'display:flex;gap:4px;align-items:center', title: arm.title }, 'Corner reach', arm));
  }

  // ---------------------------------------------------------------- commands and the ribbon tab
  ABD.icons.pieces = 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6M12 4v2M12 18v2M4 12h2M18 12h2';
  const C = (id, l, i, tip, run, on, dis) => ABD.addCmd(id, { l, i, tip, run, on, dis });
  C('pc.show', 'Show pieces', 'pieces', 'Show the border as pieces: 4 bent corners and the straight segments, each with its 7 levels (max out, outer, outer connector, centre, inner connector, inner, max in) and its connectors (orange dots: the join points)',
    () => { V.show = !V.show; keepV(); draw(); ABD.update(); }, () => V.show);
  C('pc.all', 'All 7 levels', 'layers', 'Show all 7 levels, or only outer, centre and inner', () => { V.all = !V.all; keepV(); draw(); ABD.update(); }, () => V.all);
  C('pc.ports', 'Connectors', 'target', 'Show the connectors: outer connector, centre and inner connector at both ends of every piece (where pieces join)', () => { V.ports = !V.ports; keepV(); draw(); ABD.update(); }, () => V.ports);
  C('pc.home', 'Pieces home', 'reset', 'Every corner and segment back to HOME (the symmetric start)', () => { snap(); delete S.pc; draw(); ABD.update(); }, null, isHome);
  // the joins: blend (the levels flow into each other), weld (a picture on each join's three connectors) or none
  let jBox = null;
  function jCtl() { jBox = E('div', { class: 'abdpcn', style: 'width:150px' }); paintJ(); return jBox; }
  function paintJ() {
    if (!jBox || (jBox.contains(document.activeElement) && document.activeElement.type === 'range')) return; const P = pc();
    const how = E('select', { title: 'How the pieces join at their connectors', onchange: (e) => setPc((p) => { p.join = e.target.value; }, true) },
      ...[['blend', 'Blend', 'The levels flow into each other: a smooth curve, no seam'], ['weld', 'Weld', 'Each piece keeps its shape; a picture covers every join (its three connectors)'], ['none', 'None', 'Edge to edge']].map(([v, l, t]) => E('option', { value: v, title: t, selected: P.join === v }, l)));
    const kids = [how];
    if (P.join === 'weld') {
      const names = Object.keys(ICONS).sort((a, b) => ICONS[a][0].localeCompare(ICONS[b][0]));
      kids.push(E('select', { title: 'The weld picture', onchange: (e) => setPc((p) => { p.weld.id = e.target.value; }, true) }, ...names.map((n) => E('option', { value: n, selected: P.weld.id === n }, ICONS[n][0]))));
      const r = E('input', { type: 'range', min: -80, max: 200, step: 5, value: P.weld.size - 100, title: 'Weld picture size (0 = HOME; double-click for HOME)', style: 'width:110px;accent-color:#6d28d9' });
      r.oninput = () => setPc((p) => { p.weld.size = +r.value + 100; }, false); r.onchange = () => setPc((p) => { p.weld.size = +r.value + 100; }, true); r.ondblclick = () => { r.value = 0; setPc((p) => { p.weld.size = 100; }, true); };
      kids.push(E('label', { style: 'display:flex;gap:4px;align-items:center', title: r.title }, 'Size', r));
    }
    jBox.replaceChildren(...kids);
  }
  ABD.addCtl('@pc.join', jCtl); ABD.onUpdate(paintJ);
  ABD.addCtl('@pc.n', nCtl); ABD.addCtl('@pc.lv', lvCtl);
  ABD.onUpdate(() => { paintLv(); paintN(); });
  ABD.addTab('pieces', 'Segments', [['Style', ['@pc.style']], ['Show', ['pc.show:big', 'pc.all', 'pc.ports']], ['Segments', ['@pc.n']], ['Joins', ['@pc.join']], ['Levels', ['@pc.lv']], ['Home', ['pc.home:big']]], 'points');
  window.ABD_pieces = { geo, levels, room, HOME, get set() { return pc(); }, show: (v) => { V.show = v !== false; keepV(); draw(); ABD.update(); } };
  draw();
})();
