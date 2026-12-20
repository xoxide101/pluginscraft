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
  const HOME = { n: 4, fit: 'count', arm: 100, ends: { c: 0, q: 75, cn: 50 }, bend: { c: 0, q: 75, cn: 50 }, seg: { c: 0, q: 75, cn: 50 }, join: 'smooth', jd: 0, js: 0, under: true, weld: { on: false, id: 'daisy', size: 100 } };
  const VK = 'abdcraft-pieces'; let V = { show: false, all: true, ports: true, part: 'ends' };
  try { Object.assign(V, JSON.parse(localStorage.getItem(VK) || '{}')); } catch { /* defaults */ }
  const keepV = () => { try { localStorage.setItem(VK, JSON.stringify(V)); } catch { /* full */ } };
  const pc = () => { const p = S.pc || {}; const o = { ...HOME, ...p, ends: { ...HOME.ends, ...(p.ends || {}) }, bend: { ...HOME.bend, ...(p.bend || {}) }, seg: { ...HOME.seg, ...(p.seg || {}) }, weld: { ...HOME.weld, ...(p.weld || {}) } }; if (o.join === 'blend') o.join = 'smooth'; if (o.join === 'weld') { o.join = 'none'; o.weld.on = true; } return o; };
  const LV = ['mo', 'o', 'oc', 'c', 'ic', 'i', 'mi'];
  const NAMES = { mo: 'Max out', o: 'Outer', oc: 'Outer connector', c: 'Centre', ic: 'Inner connector', i: 'Inner', mi: 'Max in' };

  // ---------------------------------------------------------------- the model (distances from the page edge, design units)
  function room() { const mo = S.margin * IN, mi = mo + Math.max(0.05, S.room * (typeof boxK === 'function' ? boxK() : 1)) * IN; return { mo, mi }; }   // a box: the band shrinks with it
  function levels(L, R) {   // L = { c, q, cn }: centre (−100…100), outer/inner at q % of the way to max, connectors at cn % of the way to outer/inner
    const mid = (R.mo + R.mi) / 2, half = (R.mi - R.mo) / 2, cd = mid - (L.c / 100) * half, q = L.q / 100, cn = L.cn / 100;
    const o = cd + (R.mo - cd) * q, i = cd + (R.mi - cd) * q;
    return { mo: R.mo, o, oc: cd + (o - cd) * cn, c: cd, ic: cd + (i - cd) * cn, i, mi: R.mi };
  }
  function geo(W, H) {
    const P = pc(), R = room(), band = R.mi - R.mo, arm = Math.min(Math.min(W, H) / 2 - 1, R.mi + band * P.arm / 100);
    // each piece may have its own centre (S.pc.own[id].c, added to its part's centre: 0 = the same as the others)
    const lvOwn = (id, L) => { const o = (P.own || {})[id]; return levels(o && o.c ? { ...L, c: Math.max(-100, Math.min(100, L.c + o.c)) } : L, R); };
    // each side may sit further out (+) or in (−) on its own: S.pc.sides[side] in % of the band (Settings › Frame); 0 = HOME
    const off = (sd) => ((P.sides || {})[sd] || 0) / 100 * band, CS = { tl: ['left', 'top'], tr: ['right', 'top'], br: ['right', 'bottom'], bl: ['left', 'bottom'] };
    const E = levels(P.ends, R), out = [], FO = P.join === 'fade' ? Math.min(jdist(P, R), Math.min(W, H) / 2 - 1 - arm) : 0, armC = arm + Math.max(0, FO);
    // the 4 corners, clockwise from the top left; sx, sy: which way is "into the page" from that corner
    [['tl', 0, 0, 1, 1], ['tr', W, 0, -1, 1], ['br', W, H, -1, -1], ['bl', 0, H, 1, -1]].forEach(([id, X, Y, sx, sy]) => {
      const ox = off(CS[id][0]), oy = off(CS[id][1]);
      const st = (lv, k) => Object.fromEntries(LV.map((n) => [n, k === 'A' ? [X + sx * armC, Y + sy * (lv[n] - oy)] : k === 'C' ? [X + sx * (lv[n] - ox), Y + sy * armC] : [X + sx * (lv[n] - ox), Y + sy * (lv[n] - oy)]]));
      const E = lvOwn(id, P.ends), B = lvOwn(id, P.bend);
      out.push({ kind: 'corner', id, lv: E, adj: {}, fade: FO > 0 ? { len: FO, A: [X + sx * arm, Y + sy * (E.c - oy)], C: [X + sx * (E.c - ox), Y + sy * arm] } : null, A: st(E, 'A'), B: st(B, 'B'), C: st(E, 'C') });
    });
    // the sides between the corners: N segments each (or the same size everywhere: the count follows the length)
    // Under (HOME): the segments make the frame on their own: each side runs from corner to corner (meeting its neighbours in a mitre,
    // see abd-styles.js) and the corners lie on top of them, blending over. Off: the segments run between the corners' ends.
    const a0 = P.under ? R.mo : arm;
    const sides = [['top', a0, 0, W - a0, 0, 0, 1], ['right', W, a0, W, H - a0, -1, 0], ['bottom', W - a0, H, a0, H, 0, -1], ['left', 0, H - a0, 0, a0, 1, 0]];
    const lens = sides.map(([, ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay)), short = Math.min(...lens);
    sides.forEach(([id, ax, ay, bx, by, nx, ny], s) => {
      // AREAS: each side is two areas, split at its centre spot (M); each area has Large 1, Medium 2, Small 3 or Tiny 4 segments
      // (or the whole side is one segment, straight across M). So C and M are always joins; O is a join only with Medium.
      const A1 = areaOf(P, id, 1), A2 = areaOf(P, id, 2), sc = (k) => (P.fit === 'size' ? Math.max(1, Math.round(k * lens[s] / short)) : k);
      const cuts = A1 === 'whole' || A2 === 'whole' ? [[0, 1, 0, 1]] : [...Array(sc(AK[A1])).keys()].map((i, _, a) => [i / a.length / 2, (i + 1) / a.length / 2, 1, i + 1]).concat([...Array(sc(AK[A2])).keys()].map((i, _, a) => [0.5 + i / a.length / 2, 0.5 + (i + 1) / a.length / 2, 2, i + 1]));
      const n = cuts.length;
      for (let k = 0; k < n; k++) {
        const so = off(id), at = (t, d) => [ax + (bx - ax) * t + nx * (d - so), ay + (by - ay) * t + ny * (d - so)], [t0, t1, area, ai] = cuts[k];
        const st = (t, L) => Object.fromEntries(LV.map((nm) => [nm, at(t, L[nm])]));
        const G = lvOwn(id + (k + 1), P.seg);
        out.push({ kind: 'seg', id: id + (k + 1), side: id, k, n, area, ai, size: area ? areaOf(P, id, area) : 'whole', lv: G, adj: {}, A: st(t0, G), B: st((t0 + t1) / 2, G), C: st(t1, G) });
      }
    });
    // the JOINS (made for every component the same way): where two pieces meet, each gives part of the difference between
    // their levels over part of the join distance (the share), and they meet at one point. Only the join zone changes;
    // the rest of each piece stays itself. The curve of the change is the join method (ease, below).
    const segs = out.filter((p) => p.kind === 'seg'), cor = Object.fromEntries(out.filter((p) => p.kind === 'corner').map((p) => [p.id, p]));
    const ends = { top: [['tl', 'A'], ['tr', 'A']], right: [['tr', 'C'], ['br', 'C']], bottom: [['br', 'A'], ['bl', 'A']], left: [['bl', 'C'], ['tl', 'C']] };
    const D = jdist(P, R), g = Math.max(0, Math.min(1, 0.5 + P.js / 100));   // g: the segment's share (0.5 = half each)
    const pair = (sg, se, co, ce) => { if (P.join === 'none' || P.join === 'fade' || P.under) return;
      const ds = Object.fromEntries(LV.map((n) => [n, (co.lv[n] - sg.lv[n]) * g])), dc = Object.fromEntries(LV.map((n) => [n, (sg.lv[n] - co.lv[n]) * (1 - g)]));
      sg.adj[se] = { len: D * g, d: ds }; co.adj[ce] = { len: D * (1 - g), d: dc }; };
    // segment to segment (one side, next to each other): half each, so a segment with its own centre still meets its neighbours
    const pss = (a, b) => { if (P.join === 'none' || P.join === 'fade') return; const da = Object.fromEntries(LV.map((n) => [n, (b.lv[n] - a.lv[n]) / 2])), db = Object.fromEntries(LV.map((n) => [n, (a.lv[n] - b.lv[n]) / 2]));
      if (LV.some((n) => Math.abs(da[n]) > 0.01)) { a.adj.C = { len: D / 2, d: da }; b.adj.A = { len: D / 2, d: db }; } };
    segs.forEach((sg, i) => { if (sg.k > 0) pss(segs[i - 1], sg); });
    segs.forEach((sg) => { const [[c0, e0], [c1, e1]] = ends[sg.side]; if (sg.k === 0) pair(sg, 'A', cor[c0], e0); if (sg.k === sg.n - 1) pair(sg, 'C', cor[c1], e1); });
    out.forEach((p) => { p.legs = (p.kind === 'seg' ? [0] : [0, 1]).map((k) => leg(p, k)); });
    // where the weld pictures go: each join's three connectors (with no join method: halfway between the two pieces)
    const J = [], mid = (a, b) => Object.fromEntries(['oc', 'c', 'ic'].map((n) => [n, [(a[n][0] + b[n][0]) / 2, (a[n][1] + b[n][1]) / 2]]));
    const atEnd = (p, e) => { const L = p.legs[p.kind === 'seg' ? 0 : e === 'C' ? 1 : 0], x = p.kind === 'seg' && e === 'C' ? L.L : 0; return Object.fromEntries(['oc', 'c', 'ic'].map((n) => [n, at(L, n, x)])); };
    segs.forEach((sg) => { const [[c0, e0], [c1, e1]] = ends[sg.side];
      if (P.under) { if (sg.k > 0) J.push(atEnd(sg, 'A')); return; }   // under: the joins are between the segments (the corners lie on top)
      J.push(sg.k === 0 ? (P.join === 'none' || P.join === 'fade' ? mid(sg.A, cor[c0][e0]) : atEnd(sg, 'A')) : atEnd(sg, 'A'));
      if (sg.k === sg.n - 1) J.push(P.join === 'none' || P.join === 'fade' ? mid(sg.C, cor[c1][e1]) : atEnd(sg, 'C')); });
    out.joins = J;
    return out;
  }
  // the join distance, in design units: HOME = 2 × the room's width; P.jd is the change in % (0 = HOME, −100 = none)
  const jdist = (P, R) => Math.max(0, (R.mi - R.mo) * 2 * (1 + P.jd / 100));
  // the join METHODS: how much of the difference is taken at u (1 = at the join, 0 = where the join zone ends)
  const SM = (u) => u * u * (3 - 2 * u);
  const METHODS = [['straight', 'Straight', 'A straight slope (a chamfer)', (u) => u], ['smooth', 'Smooth', 'An S-curve: level where it starts and where it meets (G1)', SM],
    ['smoother', 'Smoother', 'An even softer S-curve: no change of bend anywhere (G2)', (u) => u * u * u * (u * (6 * u - 15) + 10)],
    ['soft-start', 'Soft start', 'Leaves its own level gently, comes into the join more steeply', (u) => u * u], ['soft-end', 'Soft end', 'Leaves its own level at once, settles gently into the join', (u) => 1 - (1 - u) * (1 - u)],
    ['arc', 'Arc', 'A round arc: like a quarter circle into the join', (u) => 1 - Math.sqrt(Math.max(0, 1 - u * u))],
    ['tiny', 'Tiny curve', 'Level almost to the join, then a small rounded step', (u) => SM(Math.max(0, Math.min(1, (u - 0.8) / 0.2)))],
    ['none', 'None', 'Edge to edge: no join zone (use Weld to hide the seam)', () => 0],
    ['fade', 'None: fade over', 'No join: the corner reaches over the segment and fades out across the join distance', () => 0]];
  const ease = (u) => { const m = METHODS.find((x) => x[0] === pc().join) || METHODS[1]; return m[3](Math.max(0, Math.min(1, u))); };
  // a piece's leg (a segment has one, a corner two: each from an end to the bend) and a level's point on it at x along
  function leg(p, k) {
    const [s0, s1, a0, a1] = p.kind === 'seg' ? ['A', 'C', p.adj.A, p.adj.C] : k ? ['C', 'B', p.adj.C, null] : ['A', 'B', p.adj.A, null];
    const S0 = p[s0], S1 = p[s1], dx = S1.c[0] - S0.c[0], dy = S1.c[1] - S0.c[1], L = Math.hypot(dx, dy) || 1;
    let vx = S0.mo[0] - S0.c[0], vy = S0.mo[1] - S0.c[1]; const vl = Math.hypot(vx, vy) || 1;
    return { S0, S1, L, ux: dx / L, uy: dy / L, vx: vx / vl, vy: vy / vl, a0: a0 && a0.len > 0.01 ? { ...a0, len: Math.min(a0.len, L * (a1 ? 0.5 : 0.9)) } : null, a1: a1 && a1.len > 0.01 ? { ...a1, len: Math.min(a1.len, L * 0.5) } : null };
  }
  // the size of each area: P.area for all (HOME 'm'), P.areas['top.1'] for one; the old "segments per side" (P.n) maps over
  const AK = { l: 1, m: 2, s: 3, t: 4 }, AN = { whole: 'Whole side', l: 'Large', m: 'Medium', s: 'Small', t: 'Tiny' };
  const areaAll = (P) => P.area || { 1: 'whole', 2: 'l', 4: 'm', 6: 's', 8: 't' }[P.n] || 'm';
  const areaOf = (P, side, a) => ((P.areas || {})[side + '.' + a]) || areaAll(P);
  function setArea(key, v) { setPc((p) => { if (key === 'all') { p.area = v; delete p.areas; delete p.n; } else { const o = { ...(p.areas || {}) }; if (!p.area) p.area = areaAll(p); if (v === p.area) delete o[key]; else o[key] = v; p.areas = o; } }, true); }
  // one piece's own centre (−100…100 added to its part's centre; 0 = none)
  function setOwn(id, c, final) { setPc((p) => { const o = { ...(p.own || {}) }; if (c) o[id] = { ...(o[id] || {}), c }; else delete o[id]; p.own = o; }, final); }
  function at(G, n, x) {
    const t = Math.max(0, Math.min(1, x / G.L)); let dd = 0;
    if (G.a0 && x < G.a0.len) dd += G.a0.d[n] * ease(1 - x / G.a0.len);
    if (G.a1 && x > G.L - G.a1.len) dd += G.a1.d[n] * ease(1 - (G.L - x) / G.a1.len);
    return [G.S0[n][0] + (G.S1[n][0] - G.S0[n][0]) * t - G.vx * dd, G.S0[n][1] + (G.S1[n][1] - G.S0[n][1]) * t - G.vy * dd];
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
    const cur = P.areas && Object.keys(P.areas).length ? '' : areaAll(P);
    const btn = (v) => E('button', { type: 'button', class: cur === v ? 'on' : null, title: AN[v] + (v === 'whole' ? ': one segment per side, straight across the centre spot' : `: ${AK[v]} segment${AK[v] > 1 ? 's' : ''} per area (${AK[v] * 2} per side). Every area; one area only: Anchor points › Segments`), onclick: () => setArea('all', v) }, v === 'whole' ? 'W' : v.toUpperCase());
    const fit = E('select', { title: 'On a page that isn’t square: the same number of segments on every side (the long sides get longer ones), or the same size everywhere (the long sides get more)', onchange: (e) => setPc((p) => { p.fit = e.target.value; }, true) },
      E('option', { value: 'count', selected: P.fit === 'count' }, 'Same count'), E('option', { value: 'size', selected: P.fit === 'size' }, 'Same size'));
    const arm = E('input', { type: 'range', min: -100, max: 200, step: 5, value: P.arm - 100, title: 'How far each corner reaches along the edges (0 = HOME: one band past the room; double-click for HOME)', style: 'width:96px;accent-color:#6d28d9' });
    arm.oninput = () => setPc((p) => { p.arm = +arm.value + 100; }, false); arm.onchange = () => setPc((p) => { p.arm = +arm.value + 100; }, true); arm.ondblclick = () => { arm.value = 0; setPc((p) => { p.arm = 100; }, true); };
    nBox.replaceChildren(E('div', { title: 'Segment size in each area (half a side, corner to centre): W whole side, L large, M medium, S small, T tiny' }, ...['whole', 'l', 'm', 's', 't'].map(btn)), fit, E('label', { style: 'display:flex;gap:4px;align-items:center', title: arm.title }, 'Corner reach', arm));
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
  function jCtl() { jBox = E('div', { class: 'abdpcn', style: 'width:200px;gap:1px' }); paintJ(); return jBox; }
  function paintJ() {
    if (!jBox || (jBox.contains(document.activeElement) && document.activeElement.type === 'range')) return; const P = pc(), R = room();
    const how = E('select', { title: 'The join method: how two pieces meet (the curve of the change inside the join zone)', onchange: (e) => setPc((p) => { p.join = e.target.value; }, true) },
      ...METHODS.map(([v, l, t]) => E('option', { value: v, title: t, selected: P.join === v }, l)));
    const px = () => Math.round(jdist(pc(), R) / IN * (S.dpi || 300)).toLocaleString();
    const lab = E('span', { title: 'The join distance in pixels at the design’s DPI (both pieces together)' }, px() + ' px');
    const sl = (k, mn, mx, tip, after) => { const r = E('input', { type: 'range', min: mn, max: mx, step: 1, value: P[k], title: tip + ' (0 = HOME; double-click for HOME)', style: 'width:84px;accent-color:#6d28d9' });
      r.oninput = () => { setPc((p) => { p[k] = +r.value; }, false); if (after) after(); }; r.onchange = () => setPc((p) => { p[k] = +r.value; }, true); r.ondblclick = () => { r.value = 0; setPc((p) => { p[k] = 0; }, true); }; return r; };
    const kids = [how, E('label', { style: 'display:flex;gap:4px;align-items:center', title: 'Join distance: the length of the join zone, both pieces together' }, 'Distance', sl('jd', -100, 400, 'Join distance', () => { lab.textContent = px() + ' px'; }), lab),
      E('label', { style: 'display:flex;gap:4px;align-items:center', title: 'Who gives way: − the corner changes more, + the segment changes more, 0 half each' }, 'Corner', sl('js', -50, 50, 'Share between both pieces'), 'Seg.'),
      E('label', { style: 'display:flex;gap:4px;align-items:center', title: 'Weld: small decoration pictures on every join’s three connectors (on top of any method)' },
        E('input', { type: 'checkbox', checked: P.weld.on, style: 'margin:0', onchange: (e) => setPc((p) => { p.weld.on = e.target.checked; }, true) }), 'Weld'),
      E('label', { style: 'display:flex;gap:4px;align-items:center', title: 'Segments under corners (HOME): the segments run corner to corner and make the whole frame; the corners lie on top and blend over them. Off: segments stop at the corners’ ends and join them' },
        E('input', { type: 'checkbox', checked: P.under, style: 'margin:0', onchange: (e) => setPc((p) => { p.under = e.target.checked; }, true) }), 'Under corners')];
    if (P.weld.on) {
      const names = Object.keys(ICONS).sort((a, b) => ICONS[a][0].localeCompare(ICONS[b][0]));
      const r = E('input', { type: 'range', min: -80, max: 200, step: 5, value: P.weld.size - 100, title: 'Weld picture size (0 = HOME; double-click for HOME)', style: 'width:56px;accent-color:#6d28d9' });
      r.oninput = () => setPc((p) => { p.weld.size = +r.value + 100; }, false); r.onchange = () => setPc((p) => { p.weld.size = +r.value + 100; }, true); r.ondblclick = () => { r.value = 0; setPc((p) => { p.weld.size = 100; }, true); };
      kids[3].append(E('select', { title: 'The weld picture', style: 'max-width:70px', onchange: (e) => setPc((p) => { p.weld.id = e.target.value; }, true) }, ...names.map((n) => E('option', { value: n, selected: P.weld.id === n }, ICONS[n][0]))), r);
    }
    jBox.replaceChildren(...kids);
  }
  ABD.addCtl('@pc.join', jCtl); ABD.onUpdate(paintJ);
  ABD.addCtl('@pc.n', nCtl); ABD.addCtl('@pc.lv', lvCtl);
  ABD.onUpdate(() => { paintLv(); paintN(); });
  ABD.addTab('pieces', 'Segments', [['Style', ['@pc.style']], ['Show', ['pc.show:big', 'pc.all', 'pc.ports']], ['Segments', ['@pc.n']], ['Joins', ['@pc.join']], ['Levels', ['@pc.lv']], ['Home', ['pc.home:big']]], 'points');
  window.ABD_pieces = { setArea, areaOf: (side, a) => areaOf(pc(), side, a), areaAll: () => areaAll(pc()), AN, AK, geo, levels, room, HOME, leg, at, setOwn, change: setPc, get shown() { return V.show; }, own: (id) => ((pc().own || {})[id] || {}).c || 0, methods: () => METHODS.map((m) => m[0]), get set() { return pc(); }, show: (v) => { V.show = v !== false; keepV(); draw(); ABD.update(); } };
  draw();
})();
