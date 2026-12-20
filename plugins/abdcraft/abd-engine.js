// ABDCraft · abd-engine: the drawing engine: frame, the 16 points, the line path and its bends, zones, flowing pictures, stacking, borderBody, drawSvg, fitting, spot places.
// Split out of index.html's one big script (2026-12-18), unchanged; the parts load in this order and share the page's globals.
'use strict';
// ---------------- geometry ----------------
const IN = 96;
const norm = (a) => { while (a < 0) a += Math.PI * 2; while (a >= Math.PI * 2) a -= Math.PI * 2; return a; };
let SHIFT = 0; // in from the margin, so the outward bends and pictures stay inside the room (see fitted)
function frame(W, H, d) { const m = S.margin * IN + SHIFT + d; return { x0: m, y0: m, x1: W - m, y1: H - m }; }
// the 16 points, clockwise from the top-left corner: c corner, m centre, o off-centre
function points(r) {
  const f = S.offPos / 100, X = [r.x0, r.x0 + (r.x1 - r.x0) * f, (r.x0 + r.x1) / 2, r.x1 - (r.x1 - r.x0) * f, r.x1], Y = [r.y0, r.y0 + (r.y1 - r.y0) * f, (r.y0 + r.y1) / 2, r.y1 - (r.y1 - r.y0) * f, r.y1];
  const out = [[X[0], Y[0], 'c'], [X[1], Y[0], 'o'], [X[2], Y[0], 'm'], [X[3], Y[0], 'o'], [X[4], Y[0], 'c'], [X[4], Y[1], 'o'], [X[4], Y[2], 'm'], [X[4], Y[3], 'o'],
    [X[4], Y[4], 'c'], [X[3], Y[4], 'o'], [X[2], Y[4], 'm'], [X[1], Y[4], 'o'], [X[0], Y[4], 'c'], [X[0], Y[3], 'o'], [X[0], Y[2], 'm'], [X[0], Y[1], 'o']].map(([x, y, k], j) => ({ x, y, k, j }));
  // points moved by hand (abd-points.js): S.nodes.mv = { j: [dx, dy] } as parts of the frame's width and height
  const N = S.nodes; if (N && N.mv) { const w = r.x1 - r.x0, h = r.y1 - r.y0; for (const j in N.mv) { const m = N.mv[j], p = out[j]; if (p && m) { p.x += m[0] * w; p.y += m[1] * h; } } }
  return out;
}
// the whole outline: the 16 points plus points added by hand (S.nodes.add: [{ id, a, t, fx, fy }] = between point a and the
// next, t of the way along, moved fx/fy of the frame), in order round the frame; without added points it is the 16 points
function path(r) {
  const P = points(r), N = S.nodes; if (!N || !N.add || !N.add.length) return P;
  const w = r.x1 - r.x0, h = r.y1 - r.y0, out = [];
  P.forEach((p, j) => { out.push(p); const q = P[(j + 1) % 16];
    N.add.filter((a) => a.a === j).sort((x, y) => x.t - y.t).forEach((a) => out.push({ x: p.x + (q.x - p.x) * a.t + (a.fx || 0) * w, y: p.y + (q.y - p.y) * a.t + (a.fy || 0) * h, k: 'p', j: -1, id: a.id, tr: a.tr || 'through' })); });
  return out;
}
// the shape between two points: how far in (+) or out (−) of the straight line, at t from 0 to 1
function bend(t, len) {
  const A = S.amp, k = Math.max(1, S.waves);
  switch (S.shape) {
    case 'scallopOut': { const n = k, u = (t * n) % 1; return -A * Math.sin(Math.PI * u); }
    case 'scallopIn': { const n = k, u = (t * n) % 1; return A * Math.sin(Math.PI * u); }
    case 'bumps': { const n = Math.max(1, Math.round(len / ((Math.abs(A) || 1) * 2.2))), u = (t * n) % 1; return -A * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); }
    case 'wave': return A * Math.sin(Math.PI * 2 * k * t);
    case 'zigzag': { const u = (t * k * 2) % 2; return A * (u < 1 ? u * 2 - 1 : 3 - u * 2) * (1); }
    default: return 0;
  }
}
// a point whose picture was moved off it lets the lines run through whole (the picture's clear zone masks them instead)
// a picture moved off its home, or given its own clear zone, keeps the lines whole (the zone fades them, never a square cut)
const ownZone = (j) => !!(S.wrapPt && S.wrapPt[j] && S.wrapPt[j].sh && S.wrapPt[j].sh !== 'none');
const treatOf = (p) => (p.j >= 0 && ((S.ptOff && S.ptOff[p.j]) || ownZone(p.j)) ? 'through' : treatHome(p));
// the treatment the settings give (the flowing pattern always uses this: moving a spot picture never adds or moves flowing pictures)
const treatHome = (p) => (p.k === 'c' ? S.corner : p.k === 'm' ? S.center : p.k === 'p' ? (p.tr || 'through') : S.off);
const radOf = (p) => (p.k === 'c' ? S.rCorner : p.k === 'm' ? S.rCenter : S.rOff);
// one line of the border, d in from the outermost: a list of runs (each a list of [x, y]) and rings ([cx, cy, r])
function lineGeometry(W, H, d) {
  const r = frame(W, H, d), P = points(r), B16 = points(frame(W, H, 0)), B = path(frame(W, H, 0)), NB = B.length, runs = [], rings = [];
  // dense samples round the outermost line, each knowing its segment; a line further in runs alongside it, the same
  // distance in all the way round (true parallels: waves stay waves, they never cross)
  const S0 = [];
  for (let i = 0; i < NB; i++) {
    const a = B[i], b = B[(i + 1) % NB], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux, steps = Math.max(24, Math.ceil(len / 2));
    for (let s = 0; s < steps; s++) { const t = s / steps, o = bend(t, len); S0.push({ x: a.x + dx * t + nx * o, y: a.y + dy * t + ny * o, i, t }); }
  }
  const S2 = !d ? S0 : S0.map((q, k) => { const a = S0[(k - 2 + S0.length) % S0.length], b = S0[(k + 2) % S0.length], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1; return { ...q, x: q.x - ty / l * d, y: q.y + tx / l * d }; });
  // the points that change the line: what is near them is taken out, then joined round them (or left open)
  const zones = P.map((p, j) => { const tr = treatOf(p); if (tr === 'through' || (tr === 'round' && p.k !== 'c')) return null;
    const base = B16[j], R = tr === 'round' ? Math.max(3, radOf(p) - d) : radOf(p) + d * (tr === 'notch' ? 1 : tr === 'bulge' ? -1 : 1);
    return { j, tr, cx: tr === 'round' ? p.x : base.x, cy: tr === 'round' ? p.y : base.y, R: Math.max(2, R), p }; }).filter(Boolean);
  // a gap is cut straight across the lines (square at a corner), so every line of a set ends at the same place
  const inZone = (q) => zones.find((z) => { if (z.tr !== 'gap') return Math.hypot(q.x - z.cx, q.y - z.cy) < z.R;
    const ax = Math.abs(q.x - z.cx), ay = Math.abs(q.y - z.cy), r0 = radOf(z.p), reach = r0 + Math.abs(S.amp) + 40;
    if (z.p.k === 'c') return ax < r0 && ay < r0;
    const horiz = Math.abs(z.cy - B16[0].y) < 1 || Math.abs(z.cy - B16[8].y) < 1; // on the top or bottom side
    return horiz ? ax < r0 && ay < reach : ay < r0 && ax < reach; });
  const flags = S2.map(inZone);
  if (!zones.length) { runs.push(S2.map((q) => [q.x, q.y]).concat([[S2[0].x, S2[0].y]])); return { runs, rings, P }; }
  // start just after a zone, walk once round
  let st = flags.findIndex((f, i) => !f && flags[(i - 1 + flags.length) % flags.length]); if (st < 0) st = 0;
  let cur = [];
  for (let n = 0; n <= S2.length; n++) {
    const i = (st + n) % S2.length, q = S2[i], f = flags[i];
    if (!f) { cur.push([q.x, q.y]); continue; }
    // entering a zone: find where it is left, then join round it
    let e = n; while (e < S2.length && flags[(st + e) % S2.length] === f) e++;
    const out = S2[(st + e) % S2.length], z = f;
    const prev = cur.length ? cur[cur.length - 1] : [q.x, q.y];
    if (z.tr === 'round') { const steps = 14; for (let s = 1; s <= steps; s++) { const t = s / steps, x = (1 - t) ** 2 * prev[0] + 2 * (1 - t) * t * z.cx + t * t * out.x, y = (1 - t) ** 2 * prev[1] + 2 * (1 - t) * t * z.cy + t * t * out.y; cur.push([x, y]); } }
    else if (z.tr === 'notch' || z.tr === 'bulge') {
      // the way round: inward for a notch, outward for a bulge (for a corner, along its middle)
      const j = z.j, pa = P[(j + 15) % 16], pb = P[(j + 1) % 16], p = z.p;
      const n1 = [-(p.y - pa.y), p.x - pa.x], n2 = [-(pb.y - p.y), pb.x - p.x], l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
      let vx = n1[0] / l1 + n2[0] / l2, vy = n1[1] / l1 + n2[1] / l2; if (z.tr === 'bulge') { vx = -vx; vy = -vy; }
      const a0 = Math.atan2(prev[1] - z.cy, prev[0] - z.cx), a1 = Math.atan2(out.y - z.cy, out.x - z.cx), av = Math.atan2(vy, vx);
      const d1 = norm(a1 - a0), dv = norm(av - a0), sweep = dv < d1 ? d1 : d1 - Math.PI * 2;
      const r0 = Math.hypot(prev[0] - z.cx, prev[1] - z.cy), r1 = Math.hypot(out.x - z.cx, out.y - z.cy), steps = 28;
      for (let s = 1; s < steps; s++) { const t = s / steps, a = a0 + sweep * t, rr = r0 + (r1 - r0) * t; cur.push([z.cx + Math.cos(a) * rr, z.cy + Math.sin(a) * rr]); }
    } else { // ring or gap: the line stops
      if (cur.length > 1) runs.push(cur); cur = [];
      if (z.tr === 'ring' && !rings.some((g) => g[3] === z.j)) rings.push([z.cx, z.cy, z.R, z.j]);
    }
    n = e - 1;
  }
  if (cur.length > 1) runs.push(cur);
  return { runs, rings, P };
}
const pathOf = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');

// ---------------- the drawing ----------------
// a point's picture: its own (dropped on it) or the one for its kind (corners, centres, off-centres); '' is none
const ptId = (j, p) => (S.pt[j] != null ? S.pt[j] : p.k === 'c' ? S.icCorner : p.k === 'm' ? S.icCenter : S.icOff);
const szOf = (p) => (p.k === 'c' ? S.szCorner : p.k === 'm' ? S.szCenter : S.szOff);
// one spot picture made bigger or smaller by hand (abd-points.js): a scale of its kind's size, so it follows Whole border %
const ptScale = (j) => (S.ptScale && S.ptScale[j]) || 1;
const ptRot = (j) => (S.ptRot && S.ptRot[j]) || 0;   // and turned by hand (degrees)
// Symmetry (Pictures › Mirror): S.sym = 'lr' mirrors the pictures on the right half (two columns facing each other),
// 'tb' the bottom half, 'both' all four quarters; off (HOME) = every picture as drawn. A hand turn is mirrored with it
let SYMWH = [0, 0];
function symOf(x, y) { const m = S.sym || '', [W, H] = SYMWH; if (!m || !W) return [1, 1]; return [(m === 'lr' || m === 'both') && x > W / 2 + 0.5 ? -1 : 1, (m === 'tb' || m === 'both') && y > H / 2 + 0.5 ? -1 : 1]; }
function iconAt(id, x, y, size, rot = 0, own = false) {   // own: a placed picture keeps its own way round (no page mirror)
  const ic = ICONS[id]; if (!ic) return '';
  const body = S.bw ? lineArt(ic[1]).replace('<image class="own"', '<image class="own" style="filter:grayscale(1) contrast(1.6)"') : ic[1], k = size / 24, [fx, fy] = own ? [1, 1] : symOf(x, y);
  return `<g transform="translate(${(x).toFixed(1)} ${(y).toFixed(1)}) rotate(${rot * fx * fy}) scale(${(k * fx).toFixed(3)} ${(k * fy).toFixed(3)}) translate(-12 -12)">${body}</g>`;
}
// each kind of flowing picture: S.flowEach[id] = { s: size %, d: distance-from-the-line % } (Settings › Flow)
const flowK = (id, k) => { const e = (S.flowEach && S.flowEach[id]) || {}; return (e[k] == null ? 100 : +e[k]) / 100; };
// one flowing picture: the pattern gives its HOME; S.flo[key] = { o: [dx, dy], s, r, hide, z, back, id } (id: its own picture instead of the pattern's) is what was changed by hand
// (abd-points.js). key = where it belongs in the pattern ('stretch.slot'), so pictures added or taken away elsewhere never shift it
// stacking (abd-points.js): z orders pictures inside their layer; back: true draws it behind the lines, outside any fade
let FLOWPOS = [], ZITEMS = [], ZBACK = '';
function zEmit() { const by = (a, b) => a.z - b.z || a.n - b.n; let fr = ''; ZITEMS.filter((o) => o.back).sort(by).forEach((o) => { ZBACK += o.h; }); ZITEMS.filter((o) => !o.back).sort(by).forEach((o) => { fr += o.h; }); ZITEMS = []; return fr; }
function flowPic(id, x, y, sz, disc, key, io, lx, ly) {   // lx, ly: its anchor on the line (where it would sit at 0 % from the line)
  const i = FLOWPOS.length, f = (S.flo && S.flo[key]) || {}, pid = id; if (f.id && ICONS[f.id]) id = f.id; FLOWPOS.push({ i, key, id, pid, hx: x, hy: y, hsz: sz, disc, io: io || 'on', lx: lx == null ? x : lx, ly: ly == null ? y : ly });
  if (f.hide) return '';
  const o = f.o || [0, 0], k = f.s || 1, X = x + o[0], Y = y + o[1];
  ZITEMS.push({ n: i, z: +f.z || 0, back: !!f.back, h: (disc ? `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${(disc * k).toFixed(1)}" fill="#fff"/>` : '') + iconAt(id, X, Y, sz * k, f.r || 0) });
  return '';
}
function borderBody(W, H) {
  FLOWPOS = []; ZITEMS = []; ZBACK = ''; SYMWH = [W, H];
  const ink = S.bw ? '#000' : S.color, accent = S.bw ? '#000' : S.accent, w = S.weight, set = LINESETS[S.lines][1](w, S.gap + w * 2);
  const dash = S.dash === 'dashed' ? ` stroke-dasharray="${w * 5} ${w * 3}"` : S.dash === 'dotted' ? ` stroke-dasharray="0.1 ${w * 3}" stroke-linecap="round"` : '';
  let out = '';
  // the lines: the thickest lines in the main colour, thin ones too; the middle line of a triple in the second colour
  set.forEach(([d, lw], li) => {
    const g = lineGeometry(W, H, d), col = set.length === 3 && li === 1 && !S.bw ? accent : ink;
    g.runs.forEach((run) => { out += `<path d="${pathOf(run)}" fill="none" stroke="${col}" stroke-width="${lw.toFixed(2)}" stroke-linejoin="round"${S.dash === 'solid' ? ' stroke-linecap="round"' : ''}${dash}/>`; });
    g.rings.forEach(([cx, cy, R]) => { out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${lw.toFixed(2)}"${dash}/>`; });
  });
  out += '\u0001';   // layers: the lines end here (then flowing pictures, then spot pictures)
  // icons flowing along: in the dips of the waves or scallops, or threaded on the line (on a white disc)
  const base = frame(W, H, 0), P = points(base), Q = path(base), NQ = Q.length, CI = Q.map((q, i) => (q.k === 'c' ? i : -1)).filter((i) => i >= 0), list = (S.list || '').split(',').filter((x) => ICONS[x]);
  // threaded on the line: evenly along each whole side, across the middle of the set of lines, on a white disc
  if (S.flow === 'line' && list.length) {
    let n = 0; const sz = S.szFlow, depth = set.length ? set[set.length - 1][0] : 0, disc = Math.max(sz * 0.62, depth / 2 + w * 2 + 2);
    const zones = P.map((p, j) => (treatHome(p) === 'through' ? (p.k === 'c' || ICONS[ptId(j, p)] ? disc + 4 : 0) : radOf(p) + disc));
    for (let e = 0; e < 4; e++) {
      const i0 = CI[e], i1 = CI[(e + 1) % 4], ns = ((i1 - i0 + NQ) % NQ) || NQ, a = Q[i0], b = Q[i1], L = Math.hypot(b.x - a.x, b.y - a.y), c = Math.max(1, Math.round(L / (sz * 3.2)));
      for (let s2 = 0; s2 < c; s2++) {
        const T = (s2 + 0.5) / c, seg = Math.min(ns - 1, Math.floor(T * ns)), i = (i0 + seg) % NQ, t = T * ns - seg, pa = Q[i], pb = Q[(i + 1) % NQ];
        const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, off = bend(t, len) + depth / 2;
        const x = pa.x + dx * t + nx * off, y = pa.y + dy * t + ny * off;
        if (P.some((p, j) => zones[j] && Math.hypot(p.x - x, p.y - y) < zones[j])) continue;
        { const id = list[n++ % list.length]; out += flowPic(id, x, y, sz * flowK(id, 's'), disc, `L${e}.${s2}`, 'on'); }
      }
    }
  }
  if (S.flow !== 'none' && S.flow !== 'line' && list.length) {
    let n = 0; const sz = S.szFlow, zones = P.map((p) => (treatHome(p) === 'through' ? 0 : radOf(p) + sz * 0.6)), inDepth = set.length > 1 ? set[set.length - 1][0] + set[set.length - 1][1] / 2 : 0;
    for (let i = 0; i < NQ; i++) {
      const a = Q[i], b = Q[(i + 1) % NQ], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
      const spots = [];
      if (S.flow === 'line') { const c = Math.max(1, Math.round(len / (sz * 3.2))); for (let s = 0; s < c; s++) spots.push({ t: (s + 0.5) / c, side: 0 }); }
      else if (S.shape === 'wave') { const k = S.waves * 2; for (let s = 0; s < k; s++) { const t = (s + 0.5) / k, side = Math.sign(bend(t, len)); spots.push({ t, side }); } }
      // zigzag: its dips are at the tips (found by looking along the stretch), not where it crosses the middle
      else if (S.shape === 'zigzag') { const N = 400, v = (t) => bend(t, len); for (let q = 1; q < N; q++) { const t = q / N, a0 = v((q - 1) / N), a1 = v(t), a2 = v((q + 1) / N);
        if (Math.abs(a1) > 1e-6 && ((a1 > a0 && a1 >= a2) || (a1 < a0 && a1 <= a2))) spots.push({ t, side: Math.sign(a1) }); } }
      else if (S.shape === 'scallopOut' || S.shape === 'scallopIn' || S.shape === 'bumps') { const k = S.shape === 'bumps' ? Math.max(1, Math.round(len / ((Math.abs(S.amp) || 1) * 2.2))) : S.waves; for (let s = 0; s <= k; s++) spots.push({ t: s / k, side: (S.shape === 'scallopIn' ? -1 : 1) * (Math.sign(S.amp) || 1), edge: true }); }
      else { const c = Math.max(1, Math.round(len / (sz * 3.2))); for (let s = 0; s < c; s++) spots.push({ t: (s + 0.5) / c, side: 1 }); }
      // scallops and bumps only make room on one side, straight lines only on the other: the missing side gets the same places,
      // flipped across the line (added after the first ones, so pictures already there keep their place and their changes)
      if (S.shape !== 'wave' && S.shape !== 'zigzag') { const one = spots.length, wantOut = S.flow === 'dips-out' || S.flow === 'dips-alt', wantIn = S.flow === 'dips-in' || S.flow === 'dips-alt';
        const firstIn = spots.length && (spots[0].side < 0 || (spots[0].edge && spots[0].side > 0));
        if ((firstIn && wantOut) || (!firstIn && wantIn)) for (let s = 0; s < one; s++) spots.push({ ...spots[s], flip: true }); }
      spots.forEach((sp, si) => {
        // a dip on the inside is where the line bulges out (side −1 means bend outward → room inside), and the other way
        let roomIn = sp.side < 0 || (sp.edge && sp.side > 0); if (sp.flip) roomIn = !roomIn; const roomOut = !roomIn;
        if (S.flow === 'dips-in' && !roomIn && sp.side !== 0) return;
        if (S.flow === 'dips-out' && !roomOut && sp.side !== 0) return;
        if (sp.edge && (sp.t === 0 || sp.t === 1) && Q[(i + 1) % NQ].k === 'c' && sp.t === 1) return;
        const x0 = a.x + dx * sp.t, y0 = a.y + dy * sp.t, o = bend(sp.t, len);
        if (P.some((p, j) => zones[j] && Math.hypot(p.x - x0, p.y - y0) < zones[j])) return;
        // the end of one stretch is the start of the next: one picture there, not two stacked (the one on top stays, same picture)
        if (sp.edge && sp.t === 1) { n++; return; }
        const id = list[n++ % list.length], near = (S.flowNear == null ? 100 : S.flowNear) / 100 * flowK(id, 'd');   // how far from the line: all, then this kind
        let off = o; if (sp.side !== 0) off = o + near * (roomIn ? sz * 0.62 + S.weight * 2 + inDepth : -(sz * 0.62 + S.weight * 2));
        if (S.flow === 'line') off = 0;
        const x = x0 + nx * off, y = y0 + ny * off;
        // which side of the line it sits: toward the page middle (inside) or the page edge (outside)
        const inward = nx * (W / 2 - x0) + ny * (H / 2 - y0) > 0 ? 1 : -1, dOff = off - o;
        const io = S.flow === 'line' || Math.abs(dOff) < 1e-6 ? 'on' : dOff * inward > 0 ? 'in' : 'out';
        out += flowPic(id, x, y, sz * flowK(id, 's'), S.flow === 'line' ? sz * 0.62 : 0, Q[i].k === 'p' ? `p${Q[i].id}.${si}` : `${Q[i].j}.${si}`, io, x0 + nx * o, y0 + ny * o);
      });
    }
  }
  out += zEmit() + '\u0001';
  // icons at the points (on a white disc where the line passes through)
  P.forEach((p, j) => {
    const id = ptId(j, p), sz = szOf(p) * ptScale(j);
    if (!ICONS[id]) return;
    // across the middle of the set of lines (a corner: in along both sides)
    const depth = set.length ? set[set.length - 1][0] / 2 : 0, cx = W / 2, cy = H / 2;
    const off = (S.ptOff && S.ptOff[j]) || [0, 0];   // moved off its home anchor by hand (abd-points.js)
    const x = off[0] + p.x + (p.k === 'c' || Math.abs(p.x - cx) > W / 2 - S.margin * IN - SHIFT - 2 ? Math.sign(cx - p.x) * depth : 0), y = off[1] + p.y + (p.k === 'c' || Math.abs(p.y - cy) > H / 2 - S.margin * IN - SHIFT - 2 ? Math.sign(cy - p.y) * depth : 0);
    let h = ''; const zo = (S.ptZ && S.ptZ[j]) || {};
    if (treatOf(p) === 'through' && !(S.ptOff && S.ptOff[j]) && !ownZone(j)) h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(sz * 0.55, depth + w * 2 + 2).toFixed(1)}" fill="#fff"/>`;
    h += iconAt(id, x, y, sz, ptRot(j)); ZITEMS.push({ n: j, z: +zo.z || 0, back: !!zo.back, h });
  });
  out += zEmit() + '\u0001';
  // the 16 points themselves, to see where they are
  if (S.showPts) P.forEach((p, j) => { const c = p.k === 'c' ? '#e5345a' : p.k === 'm' ? '#2453c7' : '#2e9e48'; out += `<circle cx="${p.x}" cy="${p.y}" r="4" fill="${c}" opacity=".85"/><text x="${p.x + 6}" y="${p.y - 6}" font-size="10" font-family="system-ui" fill="${c}">${LBL[j]}</text>`; });
  return (ZBACK ? ZBACK + '\u0002' : '') + out;   // pictures behind the lines first (in the lines layer, never faded)
}
// ---------------- fitting the room ----------------
// how far the design reaches out from its outermost line (toward the paper edge) and in (toward the printout)
function reach() {
  const w = S.weight, set = LINESETS[S.lines][1](w, S.gap + w * 2), last = set[set.length - 1], depth = last ? last[0] + last[1] / 2 : 0, a = Math.abs(S.amp), sgn = Math.sign(S.amp) || 1;
  let ao = 0, ai = 0;
  if (S.shape === 'wave' || S.shape === 'zigzag') { ao = a; ai = a; }
  else if (S.shape === 'scallopOut' || S.shape === 'bumps') { if (sgn > 0) ao = a; else ai = a; }
  else if (S.shape === 'scallopIn') { if (sgn > 0) ai = a; else ao = a; }
  let out = (set[0] ? set[0][1] / 2 : 0) + ao, inn = depth + ai;
  points(frame(1000, 1300, 0)).forEach((p, j) => { if (!ICONS[ptId(j, p)]) return; const h = szOf(p) / 2; out = Math.max(out, h - depth / 2); inn = Math.max(inn, depth / 2 + h); });
  const list = (S.list || '').split(',').filter((x) => ICONS[x]), sz = S.szFlow;
  if (list.length && S.flow === 'line') { const d = Math.max(sz * 0.62, depth / 2 + w * 2 + 2); out = Math.max(out, d - depth / 2); inn = Math.max(inn, depth / 2 + d); }
  else if (list.length && S.flow !== 'none') { const kk = list.map((id) => [flowK(id, 's'), flowK(id, 'd')]), bigS = Math.max(...kk.map((k) => k[0])), bigD = Math.max(...kk.map((k) => k[1])) * (S.flowNear == null ? 1 : S.flowNear / 100);
    const far = (sz * 0.62 + w * 2) * bigD + sz * bigS / 2; if (S.flow !== 'dips-out') inn = Math.max(inn, ai + far + (set.length > 1 ? depth : 0)); if (S.flow !== 'dips-in') out = Math.max(out, ao + far); }
  return { out, inn };
}
const SCALED = ['weight', 'gap', 'amp', 'rCorner', 'rCenter', 'rOff', 'szCorner', 'szCenter', 'szOff', 'szFlow'];
// the scale that makes the whole design fit the room (1 when it already fits, or for "any page")
function fitScale() { if (S.use === 'free') return 1; const r = reach(), need = r.out + r.inn; return need > 0 ? Math.min(1, S.room * IN / need) : 1; }
// run fn with the sizes scaled to fit, and the lines moved in so nothing reaches past the printer margin
// (first your own Whole border % and Lines %, then smaller still if it must fit the room; fn gets the total for pictures)
function fitted(fn) {
  const keep = {}, m = S.size / 100 * boxK(); SCALED.forEach((k) => { keep[k] = S[k]; S[k] *= m; }); S.weight *= S.slim / 100; S.gap *= S.slim / 100;
  const f = fitScale(); SCALED.forEach((k) => { S[k] *= f; });
  SHIFT = S.use === 'free' ? 0 : reach().out;
  try { return fn(f * m, f); } finally { Object.assign(S, keep); SHIFT = 0; }
}
const picScale = () => fitted((t) => t);
// the smallest picture in use, as printed (inches)
function smallestPic() { return fitted(() => { const sz = []; points(frame(1000, 1300, 0)).forEach((p, j) => { if (ICONS[ptId(j, p)]) sz.push(szOf(p)); }); if (S.flow !== 'none' && flowList().length) sz.push(S.szFlow); return sz.length ? Math.min(...sz) / IN : 0; }); }
let memoK = '', memoV = '';
// ACCENTS (Settings › Accent): show the border only where it matters. Each corner and each side has a weight: 0 off, 1 light,
// 2 mid, 3 heavy (how strong it shows). A mask over the border (lines, pieces, spot and flowing pictures; not loose pictures or text):
// each side owns its mitred quarter of the page, each corner a round glow that fades out along both legs.
const ACC_W = [0, 0.3, 0.6, 1], ACC_K = ['accTL', 'accTR', 'accBR', 'accBL', 'accT', 'accR', 'accB', 'accL'];
const ACC_PRESETS = { full: ['Whole border (no accents)'], corners: ['Corners only, all strong', [3, 3, 3, 3, 0, 0, 0, 0]], a121: ['Accents: 1 heavy, 2 mid, 1 light', [3, 2, 1, 2, 0, 0, 0, 0]],
  a121b: ['Accents, other way round (2nd variant)', [1, 2, 3, 2, 0, 0, 0, 0]], two: ['Two corners (top-left, bottom-right)', [3, 0, 3, 0, 0, 0, 0, 0]], one: ['One corner (top-left)', [3, 0, 0, 0, 0, 0, 0, 0]],
  ctop: ['Corner and top side', [3, 1, 0, 0, 2, 0, 0, 0]], lframe: ['L frame (top and left)', [3, 1, 0, 1, 2, 0, 0, 2]], tb: ['Top and bottom only', [2, 2, 2, 2, 2, 0, 2, 0]],
  sides: ['Left and right only', [2, 2, 2, 2, 0, 2, 0, 2]], quiet: ['Strong corners, quiet sides', [3, 3, 3, 3, 1, 1, 1, 1]], light: ['Light frame all round', [1, 1, 1, 1, 1, 1, 1, 1]], custom: ['My own (set below)'] };
function accentMask(W, H) { if (!S.acc || S.acc === 'full') return null;
  const w = ACC_K.map((k) => ACC_W[Math.max(0, Math.min(3, +S[k] || 0))]); if (w.every((x) => x >= 1)) return null;
  const id = 'abdAcc' + Math.round(W) + 'x' + Math.round(H) + '-' + w.map((x) => x * 10).join(''), R = 0.38 * Math.min(W, H) * (S.accReach || 100) / 100, soft = Math.max(0.05, Math.min(0.95, 0.5 * (S.accSoft || 100) / 100));
  const cx = W / 2, cy = H / 2, tri = (pts, a) => (a ? `<polygon points="${pts}" fill="#fff" fill-opacity="${a}"/>` : '');
  let g = '', m = '<rect width="' + W + '" height="' + H + '" fill="#000"/>' + tri(`0,0 ${W},0 ${cx},${cy}`, w[4]) + tri(`${W},0 ${W},${H} ${cx},${cy}`, w[5]) + tri(`${W},${H} 0,${H} ${cx},${cy}`, w[6]) + tri(`0,${H} 0,0 ${cx},${cy}`, w[7]);
  [[0, 0], [W, 0], [W, H], [0, H]].forEach(([x, y], i) => { if (!w[i]) return; const gi = id + 'c' + i;
    g += `<radialGradient id="${gi}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${R}"><stop offset="0" stop-color="#fff" stop-opacity="${w[i]}"/><stop offset="${1 - soft}" stop-color="#fff" stop-opacity="${w[i]}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
    m += `<rect width="${W}" height="${H}" fill="url(#${gi})"/>`; });
  return { defs: `<defs>${g}<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${m}</mask></defs>`, wrap: (s) => (s ? `<g mask="url(#${id})">${s}</g>` : s) };
}
function drawSvg(W, H, screen) {
  if (window.ABD_bonds) ABD_bonds.apply(W, H);   // bonded pictures follow their anchors (abd-bonds.js)
  const key = JSON.stringify([W, H, { ...S, stk: 0, txt: 0 }]);
  if (key !== memoK) { memoV = fitted(() => borderBody(W, H)); memoK = key; }
  const [bLines0, bFlow = '', bSpots = '', bPts = ''] = memoV.split('\u0001'), [bBack, bLines] = bLines0.includes('\u0002') ? bLines0.split('\u0002') : ['', bLines0];
  // pictures placed anywhere on the page (not scaled: they stay where you put them)
  const stkSvg = (i) => { const t = S.stk[i], b = iconAt(t.id, t.fx * W, t.fy * H, t.size, t.rot || 0, true); return screen && drag && drag.kind === 'stk' && drag.i === i && drag.out ? `<g opacity=".3">${b}</g>` : b; };
  let out;
  // clear zones (abd-wrap.js): the art behind stays whole; a mask fades it out round the objects on top
  const wz = window.ABD_wrap ? ABD_wrap.mask(W, H) : null, mk = (s) => (wz && s ? `<g mask="url(#abdWrap)">${s}</g>` : s);
  const mkF = (s) => (wz && s && S.wrapFlow ? `<g mask="url(#abdWrapF)">${s}</g>` : s);   // flowing pictures: only faded when asked (S.wrapFlow), never by their own zones
  const ac = accentMask(W, H), A = (s) => (ac ? ac.wrap(s) : s);   // accents: the border shows only where it matters (Settings › Accent)
  if (window.ABD_layers) out = (wz ? wz.defs : '') + (ac ? ac.defs : '') + ABD_layers.compose(W, H, screen, { lines: A(bBack + mk(bLines)), flow: A(mkF(bFlow)), spots: A(bSpots), stk: stkSvg, wrap: ac ? A : null });   // in layer order (abd-layers.js)
  else { out = `<rect width="${W}" height="${H}" fill="#fff"/>` + (ac ? ac.defs : '') + A(bBack + bLines + bFlow + bSpots); S.stk.forEach((t, i) => { out += stkSvg(i); }); if (window.ABD_textSvg) out += ABD_textSvg(W, H, screen); }
  out += bPts;
  if (screen && window.ABD_text && ABD_text.marks) out += ABD_text.marks(W, H);   // the picked text's box
  if (screen) out += marks(W, H);
  if (screen && window.ABD_overlay) out += ABD_overlay(W, H);   // guides and measurements (abd-measure.js)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W / IN}in" height="${H / IN}in" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}
// on screen only: the room the border may use, the points while dragging, the chosen picture's box
function marks(W, H) {
  const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k; let o = '';
  if (S.use !== 'free') {
    const m = S.margin * IN, r = S.room * IN, a = `M${m} ${m}H${W - m}V${H - m}H${m}Z`, b = `M${m + r} ${m + r}V${H - m - r}H${W - m - r}V${m + r}Z`;
    o += `<path d="${a}${b}" fill="#2453c7" fill-opacity=".06" fill-rule="evenodd"/><path d="${b}" fill="none" stroke="#2453c7" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`;
    o += `<text x="${m + r + 4 * u}" y="${m + r + 12 * u}" font-size="${10 * u}" font-family="system-ui" fill="#2453c7">the printout starts here</text>`;
  }
  if (drag && drag.moved && drag.kind === 'pic') {
    curPoints(W, H).forEach((p, j) => { const hot = drag.t && drag.t.kind === 'point' && drag.t.j === j; o += `<circle cx="${p.x}" cy="${p.y}" r="${(hot ? 14 : 6) * u}" fill="${hot ? '#2453c7' : '#fff'}" fill-opacity="${hot ? 0.18 : 0.9}" stroke="#2453c7" stroke-width="${(hot ? 2 : 1.2) * u}"/>`; });
  }
  if (window.ABD_bonds) o += ABD_bonds.marks(W, H, u);
  const t = S.stk[cur];
  if (t) { const x = t.fx * W, y = t.fy * H, h = t.size / 2 + 3 * u, hs = 5 * u;
    o += `<rect x="${x - h}" y="${y - h}" width="${h * 2}" height="${h * 2}" fill="none" stroke="#2453c7" stroke-width="${u}" stroke-dasharray="${3 * u} ${2 * u}"/><rect x="${x + h - hs}" y="${y + h - hs}" width="${hs * 2}" height="${hs * 2}" fill="#fff" stroke="#2453c7" stroke-width="${1.2 * u}"/>`; }
  return o;
}
// the 16 points as drawn (fitted to the room)
const curPoints = (W, H) => fitted(() => points(frame(W, H, 0)));
// where a point's picture sits: across the middle of the set of lines (as drawn in borderBody)
function ptSpot(W, H, j, home) { const q = ptHome(W, H, j), o = !home && S.ptOff && S.ptOff[j]; if (o) { q.x += o[0]; q.y += o[1]; } return q; }
function ptHome(W, H, j) { return fitted(() => { const P = points(frame(W, H, 0)), p = P[j], w = S.weight, set = LINESETS[S.lines][1](w, S.gap + w * 2), depth = set.length ? set[set.length - 1][0] / 2 : 0, cx = W / 2, cy = H / 2;
  return { x: p.x + (p.k === 'c' || Math.abs(p.x - cx) > W / 2 - S.margin * IN - SHIFT - 2 ? Math.sign(cx - p.x) * depth : 0), y: p.y + (p.k === 'c' || Math.abs(p.y - cy) > H / 2 - S.margin * IN - SHIFT - 2 ? Math.sign(cy - p.y) * depth : 0), sz: szOf(p) * ptScale(j), rot: ptRot(j), p }; }); }

// @engine-end
