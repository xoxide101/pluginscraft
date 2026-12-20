/* ABDCraft · abd-styles: border STYLES drawn from the pieces (abd-pieces.js): every corner and segment is drawn from its
   A / B / C centres and their 7 levels, so a style follows the room, the segments per side and every level you move.
   Styles: Art Deco, Greek (key frieze, fluted columns, capital blocks), and the scroll-work family: Art Nouveau, Baroque,
   Filigree, Victorian. In colour; the Black and white setting shows them as print (line art). All vector.
   Kept in the design: S.pcs = { style, replace } (replace: the style takes the place of the classic border lines). */
(function () {
  'use strict';
  if (!window.ABD) return;
  const f = (v) => Math.round(v * 10) / 10, TAU = Math.PI * 2;
  const BW = () => !!S.bw, K = (c) => (BW() ? '#000' : c), FL = (c) => (BW() ? 'none' : c);
  const pcs = () => ({ style: 'none', replace: true, ...(S.pcs || {}) });

  // ---------------------------------------------------------------- a piece's local frame: x along it, y across (+ = out)
  function frame(S0, S1) {
    const ax = S0.c[0], ay = S0.c[1], dx = S1.c[0] - ax, dy = S1.c[1] - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    let vx = S0.mo[0] - ax, vy = S0.mo[1] - ay; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
    const ho = Math.hypot(S0.o[0] - ax, S0.o[1] - ay), hi = Math.hypot(S0.i[0] - ax, S0.i[1] - ay);
    return { P: (x, y) => [ax + ux * x + vx * y, ay + uy * x + vy * y], L, ho, hi, H: (ho + hi) / 2 || 1 };
  }
  const xy = (p) => `${f(p[0])} ${f(p[1])}`;
  const poly = (F, pts, z) => 'M' + pts.map((p) => xy(F.P(p[0], p[1]))).join('L') + (z ? 'Z' : '');
  const pth = (F, cmds) => cmds.map((c) => { const a = []; for (let i = 1; i < c.length; i += 2) a.push(xy(F.P(c[i], c[i + 1]))); return c[0] + a.join(' '); }).join('');
  // a piece's lines and frames come from its legs (abd-pieces: leg / at), so every join method bends them the same way
  const samp = (G, n, rev) => { const N = G.a0 || G.a1 ? 48 : 1, p = []; for (let i = 0; i <= N; i++) p.push(ABD_pieces.at(G, n, G.L * i / N)); return rev ? p.reverse() : p; };
  const lvPts = (pc, n) => (pc.legs.length === 1 ? samp(pc.legs[0], n) : [...samp(pc.legs[0], n), ...samp(pc.legs[1], n, true).slice(1)]);
  const lvLine = (pc, n) => 'M' + lvPts(pc, n).map(xy).join('L');
  const band = (pc, a = 'o', b = 'i') => 'M' + lvPts(pc, a).map(xy).join('L') + 'L' + lvPts(pc, b).reverse().map(xy).join('L') + 'Z';
  function pframe(G) {   // x along the leg, y across (+ out), scaled to the width at each place (so patterns follow every join)
    const r = (n) => Math.hypot(G.S0[n][0] - G.S0.c[0], G.S0[n][1] - G.S0.c[1]) || 1, ho = r('o'), hi = r('i');
    const P = (x, y) => { const c = ABD_pieces.at(G, 'c', x), e = ABD_pieces.at(G, y >= 0 ? 'o' : 'i', x), k = y >= 0 ? y / ho : -y / hi; return [c[0] + (e[0] - c[0]) * k, c[1] + (e[1] - c[1]) * k]; };
    return { P, L: G.L, ho, hi, H: (ho + hi) / 2 };
  }
  const st = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${K(c)}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${x}/>`;
  const fl = (d, c, w) => `<path d="${d}" fill="${FL(c)}"${BW() ? ` stroke="#000" stroke-width="${f(w)}" stroke-linejoin="round"` : ''}/>`;
  const dot = (p, r, c) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r)}" fill="${FL(c)}"${BW() ? ` stroke="#000" stroke-width="${f(r * 0.35)}"` : ''}/>`;
  // a spiral (local units): from radius r0 down to r1, starting at angle a0, sg = ±1 the way round
  const spiral = (cx, cy, r0, r1, a0, turns, sg, n = 28) => { const p = [], N = Math.ceil(n * turns); for (let s = 0; s <= N; s++) { const t = s / N, a = a0 + sg * TAU * turns * t, r = r0 + (r1 - r0) * t; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  // a leaf / petal (page units): from (x, y) pointing at angle ang, length l, width w
  const leaf = (x, y, ang, l, w) => { const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c, tx = x + c * l, ty = y + s * l;
    return `M${f(x)} ${f(y)}C${f(x + c * l * 0.3 + nx * w)} ${f(y + s * l * 0.3 + ny * w)} ${f(x + c * l * 0.75 + nx * w * 0.6)} ${f(y + s * l * 0.75 + ny * w * 0.6)} ${f(tx)} ${f(ty)}` +
      `C${f(x + c * l * 0.75 - nx * w * 0.6)} ${f(y + s * l * 0.75 - ny * w * 0.6)} ${f(x + c * l * 0.3 - nx * w)} ${f(y + s * l * 0.3 - ny * w)} ${f(x)} ${f(y)}Z`; };
  const inward = (pc) => Math.atan2(pc.B.mi[1] - pc.B.mo[1], pc.B.mi[0] - pc.B.mo[0]);   // from a corner's bend into the page
  const legs = (pc) => pc.legs.map(pframe);   // a corner's two legs, each running from an end to the bend
  const units = (L, w) => { const n = Math.max(1, Math.round(L / w)); return { n, w: L / n }; };
  const sq = (c, h) => `M${f(c[0] - h)} ${f(c[1] - h)}H${f(c[0] + h)}V${f(c[1] + h)}H${f(c[0] - h)}Z`;

  // ---------------------------------------------------------------- the styles
  const ST = {};
  // ART DECO: gold and black parallel lines, stepped ziggurats, a sunburst in the middle, nested squares at the corners
  ST.deco = { name: 'Art Deco', tip: 'Parallel gold and black lines, stepped ziggurats, a sunburst in each segment, nested squares at the corners',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : (fl(band(pc), '#f7f1e1', H * 0.03) + st(lvLine(pc, 'o'), '#b8860b', H * 0.14) + st(lvLine(pc, 'i'), '#b8860b', H * 0.14) + st(lvLine(pc, 'oc'), '#111', H * 0.05) + st(lvLine(pc, 'ic'), '#111', H * 0.05));
      const U = units(F.L, H * 1.7), mid = F.L / 2, Z = 1.75;
      for (let j = 0; j < U.n; j++) { const x0 = j * U.w, cx = x0 + U.w / 2; if (Math.abs(cx - mid) < H * 1.6) continue;
        const w = U.w, s = [[x0 + 0.12 * w, -0.3 * Z * H], [x0 + 0.12 * w, -0.1 * Z * H], [x0 + 0.28 * w, -0.1 * Z * H], [x0 + 0.28 * w, 0.1 * Z * H], [x0 + 0.42 * w, 0.1 * Z * H], [x0 + 0.42 * w, 0.3 * Z * H],
          [x0 + 0.58 * w, 0.3 * Z * H], [x0 + 0.58 * w, 0.1 * Z * H], [x0 + 0.72 * w, 0.1 * Z * H], [x0 + 0.72 * w, -0.1 * Z * H], [x0 + 0.88 * w, -0.1 * Z * H], [x0 + 0.88 * w, -0.3 * Z * H]];
        o += fl(poly(F, s, true), j % 2 ? '#0f766e' : '#111', H * 0.04); }
      const c0 = [mid, -0.38 * H]; for (let r = 0; r <= 10; r++) { const a = Math.PI * r / 10, e = [mid + Math.cos(a) * H * 0.95, -0.38 * H + Math.sin(a) * H * 0.85]; o += st(poly(F, [c0, e]), '#b8860b', H * 0.05); }
      o += fl(pth(F, [['M', mid - 0.3 * H, -0.38 * H], ['C', mid - 0.3 * H, -0.05 * H, mid + 0.3 * H, -0.05 * H, mid + 0.3 * H, -0.38 * H], ['Z']]), '#111', H * 0.04);
      return o; },
    corner(pc) { const H = legs(pc)[0].H; let o = fl(band(pc), '#f7f1e1', H * 0.03);
      ['o', 'i'].forEach((n) => { o += st(lvLine(pc, n), '#b8860b', H * 0.14); }); ['oc', 'ic'].forEach((n) => { o += st(lvLine(pc, n), '#111', H * 0.05); });
      [[1.15, '#111'], [0.82, '#b8860b'], [0.52, '#0f766e'], [0.24, '#b8860b']].forEach(([k, c]) => { o += fl(sq(pc.B.c, H * k), c, H * 0.05); });
      return o; } };

  // GREEK: a key (meander) frieze along the top and bottom, fluted columns down the sides, capital blocks with a volute at the corners
  ST.greek = { name: 'Greek', tip: 'Key (meander) frieze top and bottom, fluted columns down the sides, capital blocks with a volute at the corners',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : (fl(band(pc), '#f3e3c3', H * 0.03) + st(lvLine(pc, 'o'), '#1c1917', H * 0.12) + st(lvLine(pc, 'i'), '#1c1917', H * 0.12));
      if (pc.side === 'top' || pc.side === 'bottom') {
        const U = units(F.L, H * 1.45), y0 = -0.62 * H, y1 = 0.62 * H; let d = poly(F, [[0, y0], [F.L, y0]]);
        for (let j = 0; j < U.n; j++) { const x = j * U.w, w = U.w; d += poly(F, [[x, y0], [x, y1], [x + 0.8 * w, y1], [x + 0.8 * w, -0.3 * H], [x + 0.3 * w, -0.3 * H], [x + 0.3 * w, 0.3 * H], [x + 0.55 * w, 0.3 * H], [x + 0.55 * w, 0]]); }
        o += st(d, '#b4532a', H * 0.13);
      } else {
        [-0.62, -0.31, 0, 0.31, 0.62].forEach((k) => { o += st(poly(F, [[F.L * 0.07, k * H], [F.L * 0.93, k * H]]), '#b4532a', H * 0.08); });
        [[0, 0.045], [0.955, 1]].forEach(([a, b]) => { o += fl(poly(F, [[F.L * a, -F.hi], [F.L * b, -F.hi], [F.L * b, F.ho], [F.L * a, F.ho]], true), '#b4532a', H * 0.04); });
      }
      return o; },
    corner(pc) { const H = legs(pc)[0].H; let o = fl(band(pc), '#f3e3c3', H * 0.03) + st(lvLine(pc, 'o'), '#1c1917', H * 0.12) + st(lvLine(pc, 'i'), '#1c1917', H * 0.12);
      o += fl(sq(pc.B.c, H * 1.2), '#b4532a', H * 0.05) + st(sq(pc.B.c, H * 0.95), '#f3e3c3', H * 0.08);
      const c = pc.B.c, sp = spiral(0, 0, H * 0.75, H * 0.08, inward(pc) + Math.PI, 2.1, 1).map(([x, y]) => [c[0] + x, c[1] + y]);
      return o + st('M' + sp.map(xy).join('L'), '#f3e3c3', H * 0.1); } };

  // ART NOUVEAU: a whiplash vine with curls and leaves, lilies at the corners
  ST.nouveau = { name: 'Art Nouveau', tip: 'A flowing whiplash vine with curls and leaves; lilies at the corners',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : (st(lvLine(pc, 'o'), '#a16207', H * 0.05));
      const U = units(F.L, H * 3.2), A = 0.75 * H, cmds = [['M', 0, 0]];
      for (let j = 0; j < U.n * 2; j++) { const x0 = j * U.w / 2, hw = U.w / 2, sg = j % 2 ? -1 : 1; cmds.push(['C', x0 + hw * 0.3, A * sg, x0 + hw * 0.7, A * sg, x0 + hw, 0]); }
      o += st(pth(F, cmds), '#3f6212', H * 0.11);
      for (let j = 0; j < U.n * 2; j++) { const x = j * U.w / 2 + U.w / 4, sg = j % 2 ? -1 : 1, y = 0.56 * A * sg;
        if (j % 2) { const p = F.P(x, y), q = F.P(x + 1, y + sg * 1.4); o += fl(leaf(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), H * 0.85, H * 0.28), '#7e22ce', H * 0.04); }
        else o += st('M' + spiral(x + H * 0.32, y + sg * H * 0.1, H * 0.32, H * 0.05, Math.PI, 1.3, sg).map((p) => xy(F.P(p[0], p[1]))).join('L'), '#3f6212', H * 0.07); }
      return o; },
    corner(pc) { const [F1, F2] = legs(pc), H = F1.H, a = inward(pc), c = pc.B.c; let o = st(lvLine(pc, 'o'), '#a16207', H * 0.05);
      [-0.75, 0, 0.75].forEach((da, n) => { o += fl(leaf(c[0], c[1], a + da, H * (n === 1 ? 1.5 : 1.15), H * 0.36), n === 1 ? '#a16207' : '#7e22ce', H * 0.04); });
      return o + dot(c, H * 0.2, '#3f6212'); } };

  // BAROQUE: double gold lines, C-scrolls back to back with an acanthus leaf, a shell at each corner
  ST.baroque = { name: 'Baroque', tip: 'Gold C-scrolls back to back with acanthus leaves between; a shell at each corner',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : (st(lvLine(pc, 'o'), '#b7791f', H * 0.12) + st(lvLine(pc, 'mo'), '#b7791f', H * 0.04) + st(lvLine(pc, 'i'), '#b7791f', H * 0.08));
      const U = units(F.L, H * 3.4);
      for (let j = 0; j < U.n; j++) { const x0 = j * U.w, w = U.w, m = x0 + w / 2;
        const l = spiral(x0 + w * 0.24, 0, H * 0.78, H * 0.1, 0, 1.35, -1), r = spiral(x0 + w * 0.76, 0, H * 0.78, H * 0.1, Math.PI, 1.35, 1);
        o += st('M' + l.map((p) => xy(F.P(p[0], p[1]))).join('L'), '#b7791f', H * 0.1) + st('M' + r.map((p) => xy(F.P(p[0], p[1]))).join('L'), '#b7791f', H * 0.1);
        const p = F.P(m, -0.75 * H), q = F.P(m, 0.5 * H); o += fl(leaf(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), H * 1.5, H * 0.42), '#7f1d1d', H * 0.04); }
      return o; },
    corner(pc) { const [F1, F2] = legs(pc), H = F1.H, a = inward(pc), c = pc.B.c; let o = st(lvLine(pc, 'o'), '#b7791f', H * 0.12) + st(lvLine(pc, 'mo'), '#b7791f', H * 0.04) + st(lvLine(pc, 'i'), '#b7791f', H * 0.08);
      for (let n = -3; n <= 3; n++) o += fl(leaf(c[0], c[1], a + Math.PI + n * 0.32, H * (1.9 - Math.abs(n) * 0.15), H * 0.27), n % 2 ? '#b7791f' : '#7f1d1d', H * 0.04);
      return o + dot(c, H * 0.25, '#b7791f'); } };

  // FILIGREE: fine beads, two crossing threads with small curls, a rosette of curls at each corner
  ST.filigree = { name: 'Filigree', tip: 'Fine beaded edges, two crossing threads with small curls; a rosette of curls at each corner',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : ('');
      [['o', F.ho], ['i', -F.hi]].forEach(([, y]) => { const U = units(F.L, H * 0.45); for (let j = 0; j <= U.n; j++) o += dot(F.P(j * U.w, y), H * 0.09, '#94a3b8'); });
      const U = units(F.L, H * 2.4), A = 0.55 * H;
      [1, -1].forEach((ph) => { const cmds = [['M', 0, 0]]; for (let j = 0; j < U.n * 2; j++) { const x0 = j * U.w / 2, hw = U.w / 2, sg = (j % 2 ? -1 : 1) * ph; cmds.push(['C', x0 + hw * 0.35, A * sg, x0 + hw * 0.65, A * sg, x0 + hw, 0]); } o += st(pth(F, cmds), '#475569', H * 0.045); });
      for (let j = 0; j < U.n * 2; j++) { const x = j * U.w / 2 + U.w / 4, sg = j % 2 ? -1 : 1; o += st('M' + spiral(x, sg * 0.25 * H, H * 0.24, H * 0.03, sg > 0 ? -Math.PI / 2 : Math.PI / 2, 1.6, sg).map((p) => xy(F.P(p[0], p[1]))).join('L'), '#ca8a04', H * 0.04); }
      return o; },
    corner(pc) { const H = legs(pc)[0].H, c = pc.B.c, a = inward(pc); let o = st(lvLine(pc, 'o'), '#94a3b8', H * 0.04) + st(lvLine(pc, 'i'), '#94a3b8', H * 0.04);
      for (let n = 0; n < 4; n++) { const b = a + Math.PI / 4 + n * Math.PI / 2, p = [c[0] + Math.cos(b) * H * 0.55, c[1] + Math.sin(b) * H * 0.55];
        o += st('M' + spiral(p[0], p[1], H * 0.4, H * 0.04, b + Math.PI, 1.6, 1).map(xy).join('L'), n % 2 ? '#ca8a04' : '#475569', H * 0.045); }
      for (let n = 0; n < 12; n++) { const b = n * TAU / 12; o += dot([c[0] + Math.cos(b) * H * 1.15, c[1] + Math.sin(b) * H * 1.15], H * 0.08, '#94a3b8'); }
      return o + dot(c, H * 0.14, '#ca8a04'); } };

  // VICTORIAN: copperplate loops (pen flourishes) between hairlines, a big flourish swirl at each corner
  ST.victorian = { name: 'Victorian', tip: 'Copperplate pen loops between fine hairlines; a big flourish swirl at each corner',
    seg(pc, F0, bare) { const F = F0 || pframe(pc.legs[0]), H = F.H; let o = bare ? '' : (st(lvLine(pc, 'o'), '#881337', H * 0.035) + st(lvLine(pc, 'i'), '#881337', H * 0.035));
      const U = units(F.L, H * 1.6), r = U.w / TAU, d = r * 1.7, A = 0.62 * H, p = [];
      for (let s = 0; s <= U.n * 24; s++) { const t = s / 24 * TAU; let x = r * t - d * Math.sin(t); x = Math.max(0, Math.min(F.L, x)); p.push([x, -A * Math.cos(t) * 0.9]); }
      return o + st('M' + p.map((q) => xy(F.P(q[0], q[1]))).join('L'), '#1e293b', H * 0.08); },
    corner(pc) { const [F1, F2] = legs(pc), H = F1.H, c = pc.B.c, a = inward(pc); let o = st(lvLine(pc, 'o'), '#881337', H * 0.035) + st(lvLine(pc, 'i'), '#881337', H * 0.035);
      o += st('M' + spiral(c[0], c[1], H * 1.05, H * 0.08, a + Math.PI, 2.2, 1).map(xy).join('L'), '#1e293b', H * 0.1);
      return o; } };

  // ---------------------------------------------------------------- drawing all pieces in the chosen style
  // LAYERS (S.pcl): more rings of segments over or under the frame, each its own design, size (W…T), strip of the band and order.
  // A layer = the frame's engine run again with its own band: at −100…100 across the band (0 = centre, + toward the outer edge),
  // w = its width (0 = a quarter of the band, ±100 = double / half), front = drawn over the frame (else under it)
  const LW = (l) => 0.25 * Math.pow(2, (l.w || 0) / 100);
  let lyTag = '';
  function withLayer(l, fn) { const keep = { margin: S.margin, room: S.room, pc: S.pc, pcs: S.pcs, pcx: S.pcx }, room0 = Math.max(0.05, S.room), w = Math.min(1, LW(l)) * room0;
    try { lyTag = l.id + ':'; S.margin = S.margin + (room0 - w) * (1 - ((l.at || 0) + 100) / 200); S.room = w;
      S.pc = { ...(keep.pc || {}), area: l.size || 's', areas: undefined, own: undefined, ends: undefined, bend: undefined, seg: undefined, weld: undefined };
      S.pcs = { style: 'none', replace: true, seg: l.seg || (keep.pcs && (keep.pcs.seg || keep.pcs.style)) || 'none', corner: 'none', by: l.by || {} }; S.pcx = l.pcx;
      return fn(); } finally { lyTag = ''; Object.assign(S, keep); if (keep.pc === undefined) delete S.pc; if (keep.pcs === undefined) delete S.pcs; if (keep.pcx === undefined) delete S.pcx; } }
  const layers = () => (Array.isArray(S.pcl) ? S.pcl : []);
  let SEGMIN = 0;
  function layerSvg(l, W, H) { if (l.hide) return ''; return withLayer(l, () => { const o = frame(W, H, 'segs'); return o ? `<g data-layer="${l.id}">${o}</g>` : ''; }); }
  // part: 'segs' = every ring of segments (layers behind, the frame's, layers in front), 'corners' = the corners and welds,
  // none = both. The page draws them as two layers (Layers panel: Border corners over Border segments, the default a frame reads by)
  function svg(W, H, part) { DONE = new Set(); try { return svg0(W, H, part); } finally { DONE = null; } }
  function svg0(W, H, part) {
    syncDefs(); if (!window.ABD_pieces || !(anyStyle() || layers().some((l) => !l.hide))) return '';
    let o = '';
    if (part !== 'corners') { const L = layers(); o += L.filter((l) => !l.front).map((l) => layerSvg(l, W, H)).join('') + (anyStyle() ? frame(W, H, 'segs') : '') + L.filter((l) => l.front).map((l) => layerSvg(l, W, H)).join(''); }
    if (part !== 'segs' && anyStyle()) o += frame(W, H, 'corners');
    return o; }
  function frame(W, H, mode) {
    const G = ABD_pieces.geo(W, H), J = ABD_pieces.set; JN = liveJoins(G); SEGMIN = Math.min(...G.filter((p) => p.kind !== 'corner' && p.legs && p.legs[0]).map((p) => p.legs[0].L), Infinity); if (!isFinite(SEGMIN)) SEGMIN = 0;
    const one = (pc) => { const sty = ST[styleOf(pc)]; if (!sty) return ''; const o = xf(pc, piece(sty, pc)); if (!o) return ''; return `<g data-pc="${lyTag}${pc.id}">${pc.fade && pc.kind === 'corner' ? fadeOver(pc, o) : o}</g>`; };   // tagged: a click on its ink finds it
    // segments first, corners on top (a fading corner lies over the segment it meets)
    // under: each side's segments are cut in a mitre at the page's corners, so the sides make a frame even with no corner design
    let segs = '';
    if (mode === 'corners') { /* corners only */ } else if (S.pc && S.pc.under === false) { segs = G.filter((p) => p.kind !== 'corner').map(one).join(''); /* segments stop at the corners */ } else {
      // the mitre: through each corner's outer point at 45°, so it stays true when a side is moved on its own (Settings › Frame)
      const h = Math.min(W, H) / 2, Q = Object.fromEntries(G.filter((p) => p.kind === 'corner').map((p) => [p.id, p.B.mo])), O = { tl: [-1, -1], tr: [1, -1], br: [1, 1], bl: [-1, 1] };
      const quad = (a, b) => [[Q[a][0] + O[a][0] * 300, Q[a][1] + O[a][1] * 300], [Q[b][0] + O[b][0] * 300, Q[b][1] + O[b][1] * 300], [Q[b][0] - O[b][0] * h, Q[b][1] - O[b][1] * h], [Q[a][0] - O[a][0] * h, Q[a][1] - O[a][1] * h]];
      const T = { top: quad('tl', 'tr'), right: quad('tr', 'br'), bottom: quad('br', 'bl'), left: quad('bl', 'tl') }, out = (P) => P;
      segs = Object.keys(T).map((sd) => { const id = 'abm-' + sd + (++fadeN % 1e6); const body = G.filter((p) => p.kind !== 'corner' && p.side === sd).map(one).join(''); if (!body) return '';
        return `<defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><polygon points="${out(T[sd]).map(xy).join(' ')}"/></clipPath></defs><g clip-path="url(#${id})">${body}</g>`; }).join(''); }
    const cor = () => G.filter((p) => p.kind === 'corner').map(one).join('') + (J.weld.on ? welds(G, J.weld) : '');
    return mode === 'segs' ? segs : mode === 'corners' ? cor() : segs + cor();
  }
  // a piece changed by hand (S.pcx[id] = { fx, fy: flipped, rot: turned 90° steps, k: size % −100…100, 0 = HOME }), on top of the
  // automatic mirroring: for a corner (or a segment) that should differ on purpose. Turned/flipped about the piece's own middle.
  // also la (longer/shorter along the piece) and wa (wider/narrower across it): any piece can be stretched to another size
  function xf(pc, o) { const x = (S.pcx || {})[pc.id]; if (!o || !x) return o; const m = boxOf(pc), cx = m[0] + m[2] / 2, cy = m[1] + m[3] / 2, k = Math.pow(2, (x.k || 0) / 100);
    if (!x.fx && !x.fy && !x.rot && !x.k && !x.la && !x.wa && !x.sk) return o;
    const al = Math.pow(2, (x.la || 0) / 100), ac = Math.pow(2, (x.wa || 0) / 100), vert = pc.side === 'left' || pc.side === 'right', sx = (vert ? ac : al) * k * (x.fx ? -1 : 1), sy = (vert ? al : ac) * k * (x.fy ? -1 : 1);
    return `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${(x.rot || 0) * 90})${x.sk ? ` ${vert ? 'skewY' : 'skewX'}(${f2(x.sk * 0.3)})` : ''} scale(${Math.round(sx * 1000) / 1000} ${Math.round(sy * 1000) / 1000}) translate(${f2(-cx)} ${f2(-cy)})">${o}</g>`; }
  function setX(id, fn, fin) { if (fin !== false) snap(); const all = { ...(S.pcx || {}) }, x = { ...(all[id] || {}) }; fn(x); Object.keys(x).forEach((k) => { if (!x[k]) delete x[k]; }); if (Object.keys(x).length) all[id] = x; else delete all[id]; S.pcx = all; if (!Object.keys(all).length) delete S.pcx; if (fin === false) draw(); else refresh(); }
  // one piece in a design: a segment, or a corner (its ornament plus the design's segment pattern along both legs)
  const sub = (F, a, b) => ({ ...F, P: (x, y) => F.P(a + x, y), L: b - a });
  function piece(sty, pc) { if (sty.custom) return sty.draw(pc); if (pc.kind !== 'corner') return sty.seg(pc);
    let o = sty.corner(pc); legs(pc).forEach((F, n) => { const end = F.L - F.H * 1.55; if (end > F.H) o += sty.seg({ ...pc, side: n ? 'left' : 'top' }, sub(F, 0, end), true); }); return o; }
  // which design a piece has: its own (by), else the one for all corners / all segments, else the base style
  function styleOf(pc) { const P = pcs(), by = P.by || {}; return by[pc.id] || (pc.kind === 'corner' ? P.corner : P.seg) || P.style; }
  const anyStyle = () => { const P = pcs(); return [P.style, P.corner, P.seg, ...Object.values(P.by || {})].some((k) => ST[k]); };
  // None: fade over: the corner (made longer by the join distance) fades out over that length, so the segment shows through
  let fadeN = 0;
  function fadeOver(pc, art) {
    const id = 'abf-' + pc.id + '-' + (++fadeN % 1e6), f = pc.fade, big = 4000; let g = '', z = '';
    [['A', 0], ['C', 1]].forEach(([e, n]) => { const end = pc[e].c, st = f[e], dx = end[0] - st[0], dy = end[1] - st[1], l = Math.hypot(dx, dy) || 1, vx = -dy / l * big, vy = dx / l * big;
      g += `<linearGradient id="${id}g${n}" gradientUnits="userSpaceOnUse" x1="${f2(st[0])}" y1="${f2(st[1])}" x2="${f2(end[0])}" y2="${f2(end[1])}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`;
      z += `<path d="M${f2(st[0] + vx)} ${f2(st[1] + vy)}L${f2(end[0] + vx + dx * 9)} ${f2(end[1] + vy + dy * 9)}L${f2(end[0] - vx + dx * 9)} ${f2(end[1] - vy + dy * 9)}L${f2(st[0] - vx)} ${f2(st[1] - vy)}Z" fill="url(#${id}g${n})"/>`;
    });
    // the gradient past the end stays black (spreadMethod pad), so nothing of the corner shows beyond its reach
    return `<defs>${g}<mask id="${id}" maskUnits="userSpaceOnUse" x="-9999" y="-9999" width="29999" height="29999"><rect x="-9999" y="-9999" width="29999" height="29999" fill="#fff"/>${z}</mask></defs><g mask="url(#${id})">${art}</g>`;
  }
  const f2 = (v) => Math.round(v * 100) / 100;
  // Weld: decoration points on each join's three connectors (small: the centre ½ the band, the side ones ¼), hiding the seam
  function welds(G, w) {
    if (!ICONS[w.id] || typeof iconAt !== 'function') return ''; let o = '';
    (G.joins || []).forEach((j) => { const H = Math.hypot(j.oc[0] - j.ic[0], j.oc[1] - j.ic[1]) || 10, k = (w.size || 100) / 100;
      o += iconAt(w.id, j.oc[0], j.oc[1], H * 0.26 * k) + iconAt(w.id, j.ic[0], j.ic[1], H * 0.26 * k) + iconAt(w.id, j.c[0], j.c[1], H * 0.5 * k); });
    return o;
  }
  let LIST = [];
  const relist = () => { LIST = [['none', 'None (classic lines)', 'The border’s own lines, as before'], ...Object.entries(ST).filter(([k, v]) => k !== 'u:__tmp' && !v.pack).map(([k, s]) => [k, s.name, s.tip])]; };
  relist();

  // ---------------------------------------------------------------- YOUR designs (made in the maker, abd-maker.js)
  // Points are kept against the levels, not in pixels: v = +1 max out, .75 outer, .375 outer connector, 0 centre, −.375, −.75, −1 max in
  // (HOME's places). On the page a point drawn on a level stays on that level wherever it moves, so a piece made on its
  // ports keeps meeting its neighbours there: made to join.
  const CAN = [[-1, 'mi'], [-0.75, 'i'], [-0.375, 'ic'], [0, 'c'], [0.375, 'oc'], [0.75, 'o'], [1, 'mo']];
  function lvMap(v, get) {
    let a = CAN[0], b = CAN[1]; if (v >= 1) { a = CAN[5]; b = CAN[6]; } else if (v > -1) for (let i = 0; i < 6; i++) if (v <= CAN[i + 1][0]) { a = CAN[i]; b = CAN[i + 1]; break; }
    const t = (v - a[0]) / (b[0] - a[0]), A = get(a[1]), B = get(b[1]); return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  }
  // the elements, mirrored as the design asks (mirV: across the centre; mirU: the two ends of a segment, or the two legs of a corner)
  function allEls(def) { let L = (def.els || []).map((e) => ({ ...e })); const kind = def.kind;
    const mp = (e, fn) => ({ ...e, pts: e.pts && e.pts.map(fn), p: e.p && fn(e.p) });
    if (def.mirV && kind !== 'corner') L = L.concat(L.map((e) => mp(e, ([u, v]) => [u, -v])));
    if (def.mirU) L = L.concat(L.map((e) => mp(e, kind === 'corner' ? ([a, b]) => [b, a] : ([u, v]) => [1 - u, v])));
    return L; }
  const crCurve = (P, close) => { const n = P.length; if (n < 3) return 'M' + P.map(xy).join('L'); const g = (i) => P[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; let d = 'M' + xy(P[0]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += `C${xy([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${xy([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${xy(p2)}`; } return d + (close ? 'Z' : ''); };
  function drawEls(els, map, bw) { let o = ''; const k = bw / 2;
    els.forEach((e) => { const c = e.col || '#1d2330', w = (e.w == null ? 0.06 : e.w) * k;
      if ((e.t === 'line' || e.t === 'curve') && e.pts && e.pts.length > 1) { const P = e.pts.map(([a, b]) => map(a, b)), d = e.t === 'curve' ? crCurve(P, e.close) : 'M' + P.map(xy).join('L') + (e.close ? 'Z' : '');
        o += e.fill ? `<path d="${d}" fill="${FL(c)}" stroke="${K(c)}" stroke-width="${f(BW() ? Math.max(w, k * 0.03) : w)}" stroke-linejoin="round" stroke-linecap="round"/>` : st(d, c, w); }
      else if (e.t === 'dot' && e.p) o += dot(map(e.p[0], e.p[1]), (e.r || 0.1) * k, c);
      else if (e.t === 'pic' && e.p && ICONS[e.id] && typeof iconAt === 'function') { const q = map(e.p[0], e.p[1]); o += iconAt(e.id, q[0], q[1], (e.s || 0.6) * k * 2); } });
    return o; }
  const bwOf = (G) => { const a = ABD_pieces.at(G, 'mo', 0), b = ABD_pieces.at(G, 'mi', 0); return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  // a segment design along a leg, from x0 to x1: as many whole units as fit (each unit `aspect` band widths long)
  function runSeg(def, G, x0, x1) { const bw = bwOf(G), len = x1 - x0; if (len <= 1) return ''; const n = Math.max(1, Math.round(len / ((def.aspect || 1.5) * bw))), w = len / n, E = allEls(def); let o = '';
    for (let k = 0; k < n; k++) o += drawEls(E, (u, v) => lvMap(v, (nm) => ABD_pieces.at(G, nm, x0 + (k + u) * w)), bw);
    return o; }
  // a corner design: x across the side leg's levels, y across the top leg's (both measured like v), at the bend's levels
  function runCorner(def, pc) { const B = pc.B, bw = Math.abs(B.mo[0] - B.mi[0]) || 1, X = (v) => lvMap(v, (n) => [B[n][0], 0])[0], Y = (v) => lvMap(v, (n) => [B[n][1], 0])[0];
    let o = ''; const reach = def.reach || 2;
    // the leg pattern runs from each end of the corner up to where the ornament starts
    if (def.leg && ST[def.leg]) pc.legs.forEach((G, n) => { const far = n ? Y(-reach) : X(-reach), near = n ? pc.C.c[1] : pc.A.c[0], end = Math.max(0, Math.abs(near - far));
      const L = ST[def.leg]; if (L.custom) o += L.def.kind === 'seg' ? runSeg(L.def, G, 0, end) : ''; else o += L.seg({ ...pc, side: n ? 'left' : 'top' }, sub(pframe(G), 0, end), true); });
    return o + drawEls(allEls(def), (a, b) => [X(a), Y(b)], bw); }
  // ---------------------------------------------------------------- ART from the packs (abd-packs.js): ready-made SVG, sorted on its own
  // seg: one repeat unit (u = x, y, w, h in the art's units) laid along the band, outside edge to inside edge, as many whole units as fit
  // corner: drawn for one corner (for), mirrored to each corner, its outer edges on the band's outer edges, filling the corner piece
  // design: any corner (drawn as a top-left one); designs are also pictures for spots and anchors (corners are not)
  const segFit = (id) => (S.pc && ((id && S.pc.segFitBy && S.pc.segFitBy[id]) || S.pc.segFit)) || 'keep';   // strips: scale from the original (HOME), original size cut to fit, or stretch to the band
  const segKv = (id) => (S.pc && id && S.pc.segKBy && S.pc.segKBy[id] != null ? S.pc.segKBy[id] : (S.pc && S.pc.segK) || 0), segK = (id) => Math.pow(2, segKv(id) / 100);
  // set a strip's Fit or Size: for every piece (Everything picked) or for the piece picked on the map (its own, over the others')
  function setSeg(key, v, fin) { const p = { ...(S.pc || {}) }; if (selP === 'all') { p[key] = v; delete p[key + 'By']; } else { const o = { ...(p[key + 'By'] || {}) }; if (v === (key === 'segK' ? p.segK || 0 : p.segFit || 'keep')) delete o[selP]; else o[selP] = v; p[key + 'By'] = o; if (!Object.keys(o).length) delete p[key + 'By']; } if (fin) snap(); S.pc = p; if (fin) refresh(); else draw(); }   // strip Size: 0 = HOME (the original: the band's width), −100 = ½, +100 = ×2
  const artK = () => Math.pow(2, ((S.pc && S.pc.artK) || 0) / 100);   // Art size: 0 = HOME (fills the corner piece), −100 = ½, +100 = ×2
  // in one page drawing each art goes in once (every piece then uses it): DONE is the set of arts already in, while svg() runs
  let DONE = null;
  const artDefs = (def) => { const a = def.art, id = 'ab-' + def.id; if (DONE) { if (DONE.has(id)) return ''; DONE.add(id); } return `<defs><style>${a.css || ''}</style><g id="${id}">${a.body}</g>` + (a.u ? `<clipPath id="${id}-u" clipPathUnits="userSpaceOnUse"><rect x="${f2(a.u[0] - a.u[2] * 0.004)}" y="${f2(a.u[1] - a.u[3])}" width="${f2(a.u[2] * 1.008)}" height="${f2(a.u[3] * 3)}"/></clipPath>` : '') + '</defs>'; };
  // ---- live merging at the joins: art with merge zones on bends its ends toward the lines of the piece it really meets
  // (a strip's first and last unit, a corner's two leg ends). Both on: they meet half way; only one on: it goes all the way. Off: as drawn.
  let JN = {};
  const hashS = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  function cornerFit(def, pc) { const b = def.art.box, hb = Math.abs(pc.B.mo[0] - pc.B.mi[0]) / 2, d = (p) => Math.hypot(p[0] - pc.B.mo[0], p[1] - pc.B.mo[1]); return { hb, s: Math.max(d(pc.A.mo), d(pc.C.mo)) * artK() / Math.max(b[2], b[3]) }; }
  const cornerBand = (def, pc) => { const b = def.art.box, f = cornerFit(def, pc), w = 2 * f.hb / f.s; return { a: [b[1], b[1] + w], b: [b[0], b[0] + w] }; };   // the band across each leg, in the art's units (outer edge first)
  function liveJoins(G) {
    const V = window.ABD_vector; if (!V || !V.liveBody) return {};
    const artOf = (pc) => { const st = ST[styleOf(pc)], d = st && st.def; return d && d.art && (pc.kind === 'corner') === (d.kind !== 'seg') ? d : null; };
    if (!G.some((pc) => { const d = artOf(pc); return d && d.art.mz && d.art.mz.on; })) return {};
    const ends = [];
    G.forEach((pc) => { const d = artOf(pc); if (!d) return; let E, bw;
      if (pc.kind === 'corner') { const prof = V.liveEnds(d, cornerBand(d, pc)); if (!prof) return; bw = Math.abs(pc.B.mo[0] - pc.B.mi[0]);
        const hz = (q) => Math.abs(q[1] - pc.B.c[1]) < Math.abs(q[0] - pc.B.c[0]), [Hz, Vt] = hz(pc.A.c) ? [pc.A.c, pc.C.c] : [pc.C.c, pc.A.c]; E = [['a', Hz, prof.a], ['b', Vt, prof.b]]; }
      else { const L = pc.legs[0], prof = V.liveEnds(d); if (!prof) return; bw = bwOf(L); E = [['a', ABD_pieces.at(L, 'c', 0), prof.a], ['b', ABD_pieces.at(L, 'c', L.L), prof.b]]; }
      E.forEach(([k, q, v]) => ends.push({ pc, k, q, v, bw, on: !!(d.art.mz && d.art.mz.on) })); });
    const out = {};
    ends.forEach((e) => { if (!e.on) return; let best = null, bd = e.bw * 0.6; ends.forEach((f) => { if (f.pc === e.pc || !f.v || !f.v.length) return; const dd = Math.hypot(f.q[0] - e.q[0], f.q[1] - e.q[1]); if (dd < bd) { bd = dd; best = f; } });
      // a corner's leg end over a strip that runs on under it (the usual mitre): it meets that strip's lines where it ends (the strip stays as drawn under the corner)
      if (!best && e.pc.kind === 'corner') ends.forEach((f) => { if (best || f.pc.kind === 'corner' || f.k !== 'a' || !f.v || !f.v.length) return; const g = ends.find((x) => x.pc === f.pc && x.k === 'b'); if (!g) return;
        const dx = g.q[0] - f.q[0], dy = g.q[1] - f.q[1], L2 = dx * dx + dy * dy || 1, t = ((e.q[0] - f.q[0]) * dx + (e.q[1] - f.q[1]) * dy) / L2, px = f.q[0] + t * dx, py = f.q[1] + t * dy;
        if (t >= 0 && t <= 1 && Math.hypot(px - e.q[0], py - e.q[1]) < e.bw * 0.4) best = { v: f.v, on: false }; });
      if (best) (out[e.pc.id] = out[e.pc.id] || {})[e.k] = { v: best.v, half: best.on }; });
    return out; }
  // the art with its ends merged toward these neighbours (its own id, so each variant goes in the page once)
  function liveDef(def, nbr, band) { if (!nbr || !window.ABD_vector) return def; const body = ABD_vector.liveBody(def, nbr, band); if (!body) return def;
    return { ...def, id: def.id + '~' + hashS(JSON.stringify([nbr, band || 0])), art: { ...def.art, body } }; }
  const mtx = (m) => `matrix(${m.map((v) => Math.round(v * 1e5) / 1e5).join(' ')})`;
  const tint = (def) => (S.bw ? '#000' : (def.col || '#1d2330'));
  function artSeg(def, G, x0, x1, jn, pid) { if (window.ABD_tx) def = ABD_tx.def(def); const a = def.art, u = a.u, len = x1 - x0; if (!u || len <= 1) return '';
    // Fit: 'keep' (HOME) = the art keeps its shape (1:1): a whole number of units, never stretched along, only made smaller (centred
    // on the band) when a segment is shorter: 1×4, 2×8 and 4×16 segments all look like the art. 'stretch' = the band's full width, the units stretched to fit
    // 'cut' = Original size: the art at its size (× Size), shape kept, repeats run through; the part repeats at both ends are cut evenly
    const at = ABD_pieces.at, bw = bwOf(G), fit = segFit(pid), sk = fit === 'stretch' ? 1 : segK(pid), L1 = u[2] * bw / u[3], Ls = L1 * sk;
    let n = Math.max(1, fit === 'stretch' ? Math.round(len / L1) : Math.ceil(len / Ls - 1e-6)), w = fit === 'cut' ? Ls : len / n, kk = fit === 'stretch' ? 1 : fit === 'cut' ? sk : w / L1; const st = fit === 'cut' ? x0 - (n * w - len) / 2 : x0; let o = '';
    // keep: the band keeps ONE thickness on every side (so the sides meet true at the corners' mitres); the few % left over is taken
    // up along the strip (at most ±20 %). Only a side too short for that still makes the art smaller across.
    // SEGMIN: the frame's shortest segment: if even that can't hold a repeat, every side is made smaller by the same amount (one thickness all round)
    if (fit !== 'stretch' && fit !== 'cut') { const kc = SEGMIN && SEGMIN < Ls * 0.65 ? SEGMIN / (Ls * 0.65) : 1, Lc = Ls * kc; n = Math.max(1, Math.round(len / Lc)); w = len / n; kk = sk * kc; }
    const ed = (x, side) => { const c = at(G, 'c', x); return [c[0] + G.vx * side * kk * bw / 2, c[1] + G.vy * side * kk * bw / 2]; };   // the band's outer (1) / inner (−1) edge around the centre line (× kk: the art made smaller keeps its shape)
    let defs = ''; const used = {}, unitDef = (k) => { if (!jn) return def; const nb = {}; if (k === 0 && jn.a) nb.a = jn.a; if (k === n - 1 && jn.b) nb.b = jn.b; return Object.keys(nb).length ? liveDef(def, nb) : def; };
    for (let k = 0; k < n; k++) { const ud = unitDef(k), id = 'ab-' + ud.id; if (!used[id]) { used[id] = 1; defs += artDefs(ud); } const xa = st + k * w, O = ed(xa, 1), X = ed(xa + w, 1), Y = ed(xa, -1), ex = [(X[0] - O[0]) / u[2], (X[1] - O[1]) / u[2]], ey = [(Y[0] - O[0]) / u[3], (Y[1] - O[1]) / u[3]];
      // a part repeat (Original size): only the part inside the segment shows (its own clip, in the art's units)
      let cp = id + '-u'; const ca = Math.max(0, (x0 - xa) / w), cb = Math.min(1, (x0 + len - xa) / w);
      if (ca > 1e-6 || cb < 1 - 1e-6) { cp = id + '-c' + Math.round(ca * 1e4) + '-' + Math.round(cb * 1e4); if (!used[cp]) { used[cp] = 1; defs += `<clipPath id="${cp}" clipPathUnits="userSpaceOnUse"><rect x="${(u[0] + ca * u[2]).toFixed(3)}" y="${u[1]}" width="${((cb - ca) * u[2]).toFixed(3)}" height="${u[3]}"/></clipPath>`; } }
      o += `<g transform="${mtx([ex[0], ex[1], ey[0], ey[1], O[0] - u[0] * ex[0] - u[1] * ey[0], O[1] - u[0] * ex[1] - u[1] * ey[1]])}"><g clip-path="url(#${cp})"><use href="#${id}"/></g></g>`; }
    return defs + `<g fill="${tint(def)}">${o}</g>`; }
  function artCorner(def0, pc) { if (window.ABD_tx) def0 = ABD_tx.def(def0); const def = JN[pc.id] ? liveDef(def0, JN[pc.id], cornerBand(def0, pc)) : def0, a = def.art, b = a.box, id = 'ab-' + def.id, hb = Math.abs(pc.B.mo[0] - pc.B.mi[0]) / 2, ox = pc.id[1] === 'l' ? -1 : 1, oy = pc.id[0] === 't' ? -1 : 1;
    const M = [pc.B.c[0] + ox * hb, pc.B.c[1] + oy * hb], d = (p) => Math.hypot(p[0] - pc.B.mo[0], p[1] - pc.B.mo[1]);   // its outer corner: half a band out from the bend's centre (so it follows the centre)
    const ext = Math.max(d(pc.A.mo), d(pc.C.mo)) * artK(), s = ext / Math.max(b[2], b[3]), f = a.for || 'tl', t = pc.id;
    // the corner it was drawn for → this corner: flip left/right and top/bottom as needed (by where the page's middle is, so it works for any corner)
    const fx = f[1] === 'l' ? 1 : -1, fy = f[0] === 't' ? 1 : -1, tx = t[1] === 'l' ? 1 : -1, ty = t[0] === 't' ? 1 : -1;
    const ax = fx > 0 ? b[0] : b[0] + b[2], ay = fy > 0 ? b[1] : b[1] + b[3], kx = s * fx * tx, ky = s * fy * ty;
    return artDefs(def) + `<g fill="${tint(def)}" transform="${mtx([kx, 0, 0, ky, M[0] - kx * ax, M[1] - ky * ay])}"><use href="#${id}"/></g>`; }
  function register(def) { if (!def || !def.id) return; const k = 'u:' + def.id;
    if (def.art && window.ABD_fit && ABD_fit.fitOf(def.id)) Object.assign(def.art, ABD_fit.fitOf(def.id));
    if (def.art) { ST[k] = { name: def.name, tip: def.tip || 'From the art pack ' + (def.packName || def.pack || ''), kind: def.kind === 'design' ? 'corner' : def.kind, art: def.kind, pack: def.pack || 'art', custom: true, def,
      draw: (pc) => (def.kind === 'seg' ? (pc.kind === 'corner' ? pc.legs.map((L) => artSeg(def, L, 0, L.L, null, pc.id)).join('') : artSeg(def, pc.legs[0], 0, pc.legs[0].L, JN[pc.id], pc.id))   /* a strip on a corner: along both its legs */ : (pc.kind === 'corner' ? artCorner(def, pc) : '')) }; return; }
    ST[k] = { name: def.name || (def.kind === 'corner' ? 'My corner' : 'My segment'), tip: (def.kind === 'corner' ? 'Your corner' : 'Your segment') + ', made in the maker', kind: def.kind, custom: true, def,
      draw: (pc) => (def.kind === 'corner' ? (pc.kind === 'corner' ? runCorner(def, pc) : '') : (pc.kind === 'corner' ? '' : runSeg(def, pc.legs[0], 0, pc.legs[0].L))) };
    if (def.id !== '__tmp') relist(); }
  // your library (this browser) + the copies a design carries (S.pcd), so a saved design always has what it uses
  const LIBK = 'abdcraft-segdefs'; let LIB = {}; try { LIB = JSON.parse(localStorage.getItem(LIBK) || '{}'); } catch { /* none */ }
  Object.values(LIB).forEach(register);
  const keepLib = () => { try { localStorage.setItem(LIBK, JSON.stringify(LIB)); } catch { /* full */ } };
  // a border's own copy of pack art is brought up to date when the pack was re-sorted (e.g. a strip once filed as a design is a segment now)
  const freshen = (d) => { const P = d.pack && window.ABD_packs && ABD_packs.get(d.pack), n = P && P.defs.find((x) => x.id === d.id);
    if (!n || (n.kind === d.kind && (!n.art.u || d.art.u))) return d; S.pcd = { ...S.pcd, [d.id]: n }; return n; };
  const syncDefs = () => Object.values(S.pcd || {}).forEach((d0) => { const d = freshen(d0); if (!ST['u:' + d.id] || ST['u:' + d.id].def !== d) register(d); });

  // the ribbon control (in the Segments tab): the style, and whether it replaces the classic lines
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  let box = null;
  const setP = (o) => { snap(); S.pcs = { ...pcs(), ...o }; refresh(); };
  function ctl() { box = E('div', { style: 'display:flex;flex-direction:column;gap:4px;font:11.5px system-ui;color:#3b4150;padding:2px 4px' }); paint(); return box; }
  function paint() {
    if (!box) return; const P = pcs();
    box.replaceChildren(E('select', { title: 'The border style, drawn from the corners and segments (follows every level and the segments per side)', style: 'font:12px system-ui', onchange: (e) => setP({ style: e.target.value }) },
      ...LIST.map(([v, l, t]) => E('option', { value: v, title: t, selected: P.style === v }, l))),
    E('label', { title: 'The style takes the place of the classic border lines (off: both are drawn)', style: 'display:flex;gap:4px;align-items:center' }, E('input', { type: 'checkbox', checked: P.replace, style: 'margin:0', onchange: (e) => setP({ replace: e.target.checked }) }), 'Replace the lines'),
    E('label', { title: 'See it as print: black and white line art', style: 'display:flex;gap:4px;align-items:center' }, E('input', { type: 'checkbox', checked: !!S.bw, style: 'margin:0', onchange: (e) => { snap(); S.bw = e.target.checked; refresh(); } }), 'Black and white'));
  }
  ABD.addCtl('@pc.style', ctl); ABD.onUpdate(paint);
  // ---------------------------------------------------------------- the Segments home (Pictures panel › Segments): a selector + the library
  let selP = 'all', libKey = '', hooked = false, curL = null;
  const lyOf = (id) => layers().find((l) => l.id === id);
  function setL(id, fn, fin) { if (!lyOf(id)) return; if (fin !== false) snap(); S.pcl = layers().map((l) => (l.id === id ? (() => { const c = { ...l }; fn(c); return c; })() : l)); if (fin === false) draw(); else refresh(); }
  function addLayer() { snap(); const L = layers(), n = L.reduce((m, l) => Math.max(m, +l.id.slice(1) || 1), 1) + 1, P = pcs();
    S.pcl = [...L, { id: 'L' + n, name: 'Layer ' + n, size: 's', at: 70, w: 0, front: true, seg: P.seg || P.style || 'none' }]; curL = 'L' + n; selP = 'all'; refresh(); }
  // the art packs browser (one per kind): which pack, which sort (corner row: corners, designs or both), which page
  const PK = { corner: { pack: '', cat: 'all', page: 0 }, seg: { pack: '', cat: 'seg', page: 0 } }, PER = 24;
  function openDesign(d) { if (!d) return;
    if (d.art) {
      const copies = () => { const all = [d, ST['u:' + d.id] && ST['u:' + d.id].def, S.pcd && S.pcd[d.id]]; const P = window.ABD_packs && d.pack && ABD_packs.get(d.pack); if (P) all.push(P.defs.find((x) => x.id === d.id)); return new Set(all.filter(Boolean)); };
      const note = (why) => window.ABD_repo && ABD_repo.note(S.pcd && S.pcd[d.id] || d, why);   // its history (this browser): the first version, then every change
      const fitter = () => { if (window.ABD_fit) { note('before'); ABD_fit.open(d, (fit) => { snap(); copies().forEach((x) => Object.assign(x.art, fit)); libKey = ''; slotKey = ''; refresh(); note('margins'); }); } };
      // the mini vector editor first (abd-vector.js); Save + margins goes on to the fitter. An edited pack art is kept in the design as its own copy
      const onPart = (art, name) => { const nd = { id: 'imp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: d.kind, name: String(name).slice(0, 40), imported: true, pack: '', art: { ...art, ...(d.kind === 'corner' ? { for: d.art.for || 'tl' } : {}) } };
        register(nd); S.pcd = { ...(S.pcd || {}), [nd.id]: nd }; libKey = ''; slotKey = ''; refresh(); };
      if (window.ABD_vector) { note('before'); } if (window.ABD_vector) ABD_vector.open(d, (art, margins) => { snap(); copies().forEach((x) => { x.art = { ...x.art, ...art }; }); S.pcd = { ...(S.pcd || {}), [d.id]: { ...(S.pcd && S.pcd[d.id] || d), art: { ...d.art } } }; register(S.pcd[d.id]); libKey = ''; slotKey = ''; refresh(); note('edited'); if (margins) fitter(); }, { onPart });
      else fitter(); return; }
    if (window.ABD_maker) ABD_maker.open(d.kind, d); }
  function packRow(kind, cur) {
    const AP = window.ABD_packs; if (!AP) return ''; const L = AP.list().filter((p) => (kind === 'seg' ? p.count.seg : (p.count.corner || p.count.design)));
    if (!L.length) return ''; const st = PK[kind]; if (!st.pack || !L.find((p) => p.id === st.pack)) st.pack = L[0].id;
    const cnt = (p) => (kind === 'seg' ? p.count.seg + ' strips' : [p.count.corner ? p.count.corner + ' corners' : '', p.count.design ? p.count.design + ' designs' : ''].filter(Boolean).join(', '));
    let h = `<div class="pkbar"><select data-pk="${kind}" title="An art pack on this server, or an import set of your own (in this browser)">${L.map((p) => `<option value="${p.id}"${p.id === st.pack ? ' selected' : ''}>${p.local ? '★ ' : ''}${p.name} (${p.local ? 'your set, ' : ''}${cnt(p)})</option>`).join('')}</select>`;
    h += (AP.isLocal && AP.isLocal(st.pack) ? `<button class="pkx" data-setx="${st.pack}" title="Save this set as a file (.abdset.json) to keep or open on another computer">⤓</button><button class="pkx" data-setdel="${st.pack}" title="Delete this set from this browser (borders that use its art keep their copy)">✕</button>` : '') + `<button class="pkx" data-setopen="1" title="Open a set file (.abdset.json)">⤒</button>`;
    if (kind === 'corner') h += `<select data-pkc="1" title="Corners, designs or both: designs may go on corners, corners are never designs"><option value="all"${st.cat === 'all' ? ' selected' : ''}>Corners and designs</option><option value="corner"${st.cat === 'corner' ? ' selected' : ''}>Corners</option><option value="design"${st.cat === 'design' ? ' selected' : ''}>Designs</option></select>
      <label title="Art corner size: 0 = HOME (fills the corner piece), − smaller, + bigger. Double-click: back to 0">Size <input type="range" data-artk="1" min="-100" max="100" value="${(S.pc && S.pc.artK) || 0}"></label>`;
    const sid = selP !== 'all' ? selP : '';
    h += `<button class="pkx" data-impart="1" title="Import art, many at once: files, ZIP packs, Corel, your pictures or ClipArtCraft; each gets its kind, anchors, margins and a check, then they are saved as one set">⇪ Import art</button>`;
    h += `<button class="pkx" data-repo="1" title="ClipArtCraft and history: send art to the shared clip-art library with its record (anchors, margins, merge zones), bring border art in from it, see each art’s information and put back an earlier version">⇅ ClipArtCraft</button>`;
    if (kind === 'seg') h += `<select data-segfit="1" title="${sid ? 'For ' + NM(sid) + ' only (picked on the map; Everything: all pieces). ' : 'For every piece (or pick one on the map for its own). '}How a strip fills a segment.\nScale from original (HOME): the art keeps its shape (1:1): whole repeats, scaled down from the original (never stretched) when segments get shorter, as with 2×8 or 4×16.\nOriginal size (cut to fit): the art stays at its size and shape; the repeats run through and the part repeats at both ends are cut evenly.\nStretch to fill: always the band’s full width, the repeats stretched to fit"><option value="keep"${segFit(sid) === 'keep' ? ' selected' : ''}>Scale from original (1:1)</option><option value="cut"${segFit(sid) === 'cut' ? ' selected' : ''}>Original size (cut to fit)</option><option value="stretch"${segFit(sid) === 'stretch' ? ' selected' : ''}>Stretch to fill</option></select>
      <label title="Strip size from the original: 0 = HOME (the original: the band’s width), − smaller, + bigger. With Scale from original and Original size. Double-click: back to 0">Size <input type="range" data-segk="1" min="-100" max="100" value="${segKv(sid)}"${segFit(sid) === 'stretch' ? ' disabled' : ''}></label>${sid ? `<span class="pkwho" title="Fit and Size are for this piece only (picked on the map). Everything: back to all pieces">${NM(sid)}${S.pc && ((S.pc.segFitBy || {})[sid] || (S.pc.segKBy || {})[sid] != null) ? ' (own)' : ''}</span>` : ''}`;
    const P = AP.get(st.pack); if (!P) { AP.load(st.pack).catch((e) => console.warn(e.message)); return h + '</div><div class="pkwait">Loading the pack…</div>'; }
    const items = P.defs.filter((d) => (kind === 'seg' ? d.kind === 'seg' : st.cat === 'all' ? d.kind !== 'seg' : d.kind === st.cat)), pages = Math.max(1, Math.ceil(items.length / PER)); st.page = Math.min(st.page, pages - 1);
    h += pages > 1 ? `<span class="pkpg"><button data-pg="${kind}:-1" title="Page back">‹</button>${st.page + 1}/${pages}<button data-pg="${kind}:1" title="Next page">›</button></span>` : '';
    h += `</div><div class="sgrow${kind === 'seg' ? ' two' : ''}"><button class="sgt${cur === 'none' ? ' on' : ''}" data-kind="${kind}" data-v="none" title="None: leave ${selP === 'all' ? 'these pieces' : 'this piece'} empty"><span><svg width="${kind === 'seg' ? 120 : 58}" height="${kind === 'seg' ? 24 : 58}"><text x="50%" y="60%" text-anchor="middle" font-size="11" fill="#8a93a5">None</text></svg></span><b>None</b></button>` + items.slice(st.page * PER, st.page * PER + PER).map((d) => { const a = d.art, b = a.box, vb = kind === 'seg' && a.u ? [a.u[0] - a.u[2] * 0.25, b[1], a.u[2] * 2.5, b[3]] : b;
      const tw = kind === 'seg' ? 120 : 58, th = kind === 'seg' ? Math.max(14, Math.min(40, Math.round(tw * vb[3] / vb[2]))) : 58;
      return `<button class="sgt pkt${cur === 'u:' + d.id ? ' on' : ''}" data-art="${d.id}" data-kind="${kind}" title="${d.name}: ${d.kind === 'seg' ? 'a segment strip' : d.kind === 'corner' ? 'a corner (drawn for the ' + NM(a.for || 'tl').toLowerCase() + ', mirrored to each corner)' : 'a design (goes on corners, and on spots as a picture)'}"><i class="sged" data-fit="${d.pack}:${d.id}" title="Fit this art: its repeat or margins, edges and anchor (always there, set them right)">✎</i><span><svg viewBox="${vb.map(f2).join(' ')}" width="${tw}" height="${th}" preserveAspectRatio="xMidYMid meet"><style>${a.css || ''}</style><g fill="#1d2330">${a.body}</g></svg></span><b>${d.name}</b></button>`; }).join('') + `<button class="sgt sgnew" data-imp="${kind}" title="Import your own art (SVG or a picture) as a ${kind === 'seg' ? 'segment strip' : 'corner'}: it gets its anchors and margins at once (even if wrong) and the fitter opens to set them right"><span style="font-size:20px;line-height:40px;color:#7c3aed">⇪</span><b>Import art</b></button></div>`;
    return h; }
  const NM = (id) => ({ tl: 'Top-left corner', tr: 'Top-right corner', br: 'Bottom-right corner', bl: 'Bottom-left corner' }[id] || id.replace(/^([a-z]+)(\d+)$/, (m, a, n) => a[0].toUpperCase() + a.slice(1) + ' segment ' + n));
  const boxOf = (pc) => { const xs = [], ys = []; ['A', 'B', 'C'].forEach((q) => ['mo', 'mi'].forEach((l) => { xs.push(pc[q][l][0]); ys.push(pc[q][l][1]); })); const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(w, h) * 0.06; return [x0 - m, y0 - m, w + 2 * m, h + 2 * m]; };
  const svgOf = (vb, inner, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(f2).join(' ')}" width="${w}" height="${h}">${inner}</svg>`;
  // ---------------------------------------------------------------- the PLACEMENT window: every pick asks where it goes, with a live preview
  // (Everything / the pieces you click / a side; strips: Fit and Size). Nothing changes until Accept; Cancel leaves the border as it was.
  // "Ask where each time" can be turned off in the window (then a pick goes straight on, as before; the map's picked piece or everything).
  const ASKK = 'abdcraft-askplace', askOn = () => localStorage.getItem(ASKK) !== '0';
  function applyPick(kind, k, where, fit, sk, all) {   // where: the piece ids; all: every piece of that kind
    const P = { ...pcs() }, by = { ...(P.by || {}) }, isK = (id) => (kind === 'corner' ? id.length === 2 : id.length > 2);
    if (all) { if (kind === 'corner') P.corner = k; else P.seg = k; Object.keys(by).forEach((id) => { if (isK(id)) delete by[id]; }); } else where.forEach((id) => { by[id] = k; });
    P.by = by; S.pcs = P; if (k.startsWith('u:') && ST[k]) S.pcd = { ...(S.pcd || {}), [ST[k].def.id]: ST[k].def };
    if (kind === 'seg' && fit) { const p = { ...(S.pc || {}) };
      if (all) { p.segFit = fit; p.segK = sk; delete p.segFitBy; delete p.segKBy; }
      else { const fb = { ...(p.segFitBy || {}) }, kb = { ...(p.segKBy || {}) }; where.forEach((id) => { if (fit === (p.segFit || 'keep')) delete fb[id]; else fb[id] = fit; if (sk === (p.segK || 0)) delete kb[id]; else kb[id] = sk; }); p.segFitBy = fb; p.segKBy = kb; if (!Object.keys(fb).length) delete p.segFitBy; if (!Object.keys(kb).length) delete p.segKBy; }
      S.pc = p; }
  }
  function placeAsk(kind, k) {
    if (curL && kind === 'seg' && lyOf(curL)) return assign(kind, k);   // a layer is chosen: the design goes on that layer
    if (!askOn()) return assign(kind, k);
    const [W, H] = size(), isK = (pc) => (kind === 'corner' ? pc.kind === 'corner' : pc.kind !== 'corner'); let G = ABD_pieces.geo(W, H).filter(isK), ids = G.map((pc) => pc.id);
    // segments per side (the Segments tab's W 4 … T 32 tiles), tried here on the preview; Accept makes it the border's
    const PER = { whole: 1, l: 2, m: 4, s: 6, t: 8 }, AN = ABD_pieces.AN, curA = S.pc && S.pc.areas && Object.keys(S.pc.areas).length ? '' : ABD_pieces.areaAll(); let ar = null;
    const setAr = () => { if (!ar || ar === curA) return; const p = { ...(S.pc || {}) }; p.area = ar; delete p.areas; delete p.n; S.pc = p; };
    const nm = k === 'none' ? 'None' : ST[k] ? ST[k].name : (LIST.find((x) => x[0] === k) || [, k])[1], noun = kind === 'corner' ? 'corners' : 'segments';
    let pick = new Set(selP !== 'all' && ids.includes(selP) ? [selP] : ids), fit = kind === 'seg' ? segFit(selP !== 'all' ? selP : '') : '', sk = kind === 'seg' ? segKv(selP !== 'all' ? selP : '') : 0;
    const E = (t, a, ...c) => { const e = document.createElement(t); Object.entries(a || {}).forEach(([x, v]) => (x.startsWith('on') ? (e[x] = v) : e.setAttribute(x, v))); c.flat().forEach((y) => y != null && e.append(y)); return e; };
    const bg = E('div', { style: 'position:fixed;inset:0;z-index:9000;background:rgba(20,24,34,.45);display:flex;align-items:center;justify-content:center' });
    const box = E('div', { role: 'dialog', 'aria-label': 'Placement', style: 'background:#fff;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.35);width:97vw;height:95vh;display:flex;flex-direction:column;font:13px system-ui;color:#1d2330' });
    const view = E('div', { style: 'flex:1;min-width:0;background:#eef0f5;padding:14px;overflow:hidden' }), side = E('div', { style: 'width:clamp(260px,22vw,340px);flex-shrink:0;padding:12px;display:flex;flex-direction:column;gap:9px;overflow:auto;border-left:1px solid #e3e6ee' });
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); };
    const all = () => pick.size === ids.length;
    // the preview: the border as it would be (worked out on a copy of the settings, then put back), with every piece outlined: click to add or take out
    function paint() {
      const keep = { pcs: S.pcs, pcd: S.pcd, pc: S.pc }; let svg = '';
      try { const was = all(); setAr(); G = ABD_pieces.geo(W, H).filter(isK); ids = G.map((pc) => pc.id); pick = was ? new Set(ids) : new Set([...pick].filter((id) => ids.includes(id))); applyPick(kind, k, [...pick], fit, sk, all()); svg = drawSvg(W, H, false); } catch (er) { svg = ''; console.warn(er); } finally { S.pcs = keep.pcs; S.pcd = keep.pcd; S.pc = keep.pc; if (!keep.pcs) delete S.pcs; if (!keep.pcd) delete S.pcd; if (!keep.pc) delete S.pc; }
      const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''), poly = (pc) => { const s = pc.kind === 'corner' ? ['A', 'B', 'C'] : ['A', 'C']; return [...s.map((q) => pc[q].mo), ...s.reverse().map((q) => pc[q].mi)].map((p) => f2(p[0]) + ',' + f2(p[1])).join(' '); };
      view.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:100%;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,.22))">${inner}${G.map((pc) => `<polygon data-pp="${pc.id}" points="${poly(pc)}" fill="${pick.has(pc.id) ? 'rgba(124,58,237,.10)' : 'rgba(0,0,0,0)'}" stroke="${pick.has(pc.id) ? '#7c3aed' : '#9aa3b5'}" stroke-width="${pick.has(pc.id) ? 2 : 1}" vector-effect="non-scaling-stroke" stroke-dasharray="${pick.has(pc.id) ? '' : '4 3'}" style="cursor:pointer"><title>${NM(pc.id)}: ${pick.has(pc.id) ? 'gets it (click: leave it as it is)' : 'left as it is (click: give it this one)'}</title></polygon>`).join('')}</svg>`;
      cnt.textContent = all() ? `Every ${noun.slice(0, -1)} (${ids.length})` : pick.size ? `${pick.size} of ${ids.length} ${noun}: ${[...pick].map(NM).join(', ')}` : 'None picked: click the pieces on the preview';
      ok.disabled = !pick.size; perRow.querySelectorAll('[data-per]').forEach((b) => b.classList.toggle('on', b.dataset.per === (ar || curA))); fitBox.style.display = kind === 'seg' && k !== 'none' ? '' : 'none'; sz.disabled = fit === 'stretch'; szv.textContent = (sk > 0 ? '+' : '') + sk;
    }
    view.onclick = (e) => { const p = e.target.closest('[data-pp]'); if (!p) return; const id = p.dataset.pp; if (pick.has(id)) pick.delete(id); else pick.add(id); paint(); };
    const qb = (label, tip, fn) => E('button', { class: 'btn', title: tip, style: 'padding:3px 8px', onclick: () => { fn(); paint(); } }, label);
    const sideOf = (id) => (id.match(/^[a-z]+/) || [''])[0];
    const quick = kind === 'corner' ? [qb('All 4', 'Every corner', () => { pick = new Set(ids); }), qb('Top two', 'Top-left and top-right', () => { pick = new Set(['tl', 'tr']); }), qb('Bottom two', 'Bottom-left and bottom-right', () => { pick = new Set(['bl', 'br']); }), qb('Clear', 'None picked (then click the ones you want)', () => { pick = new Set(); })]
      : [qb('All', 'Every segment', () => { pick = new Set(ids); }), ...['top', 'right', 'bottom', 'left'].map((sd) => qb(sd[0].toUpperCase() + sd.slice(1), 'Every segment on the ' + sd + ' side', () => { pick = new Set(ids.filter((id) => sideOf(id) === sd)); })),
        qb('Top + bottom', 'The segments across the top and the bottom', () => { pick = new Set(ids.filter((id) => /^(top|bottom)/.test(id))); }), qb('Sides', 'The segments down the left and right', () => { pick = new Set(ids.filter((id) => /^(left|right)/.test(id))); }),
        qb('Every other', 'Every other segment on each side (1, 3, 5…)', () => { pick = new Set(ids.filter((id) => +id.replace(/^\D+/, '') % 2 === 1)); }), qb('Clear', 'None picked (then click the ones you want)', () => { pick = new Set(); })];
    const cnt = E('div', { style: 'color:#4b5366;line-height:1.35' });
    const tile = (a) => { const n = PER[a];
      return E('button', { type: 'button', 'data-per': a, class: 'abd-per', title: `${AN[a]}: ${n} segment${n > 1 ? 's' : ''} per side, ${n * 4} in all${a === 'whole' ? ' (straight across the centre spot)' : ''}. For the whole border: try it here, Accept keeps it`, onclick: () => { ar = a; paint(); } },
        E('span', { style: 'display:block' }), `${AN[a][0]} ${n * 4}`); };
    const perRow = E('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px' }, ...Object.keys(PER).map(tile));
    perRow.querySelectorAll('[data-per]').forEach((b) => { const a = b.dataset.per, n = PER[a], w = 30, h = 39, m = 5, tk = []; for (let q = 1; q < n; q++) { const x = m + (w - 2 * m) * q / n, y = m + (h - 2 * m) * q / n; tk.push(`M${f2(x)} 0V${m}M${f2(x)} ${h}V${h - m}M0 ${f2(y)}H${m}M${w} ${f2(y)}H${w - m}`); }
      b.firstChild.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="#fff" stroke="#b8c0d0"/><path d="M0 0H${w}V${h}H0Z M${m} ${m}V${h - m}H${w - m}V${m}Z" fill="#ede9fe" fill-rule="evenodd"/><path d="${tk.join('')}" stroke="#7c3aed" stroke-width="1"/></svg>`; });
    if (!document.getElementById('abd-per-css')) document.head.append(E('style', { id: 'abd-per-css' }, '.abd-per{border:1px solid #d5d9e2;background:#fff;border-radius:6px;padding:3px 0;cursor:pointer;font:11px system-ui;color:#4b5366;display:flex;flex-direction:column;align-items:center;gap:2px}.abd-per:hover{border-color:#a78bfa}.abd-per.on{border-color:#7c3aed;background:#f5f3ff;color:#5b21b6;font-weight:600}'));
    const fsel = E('select', { title: 'How the strip fills each picked segment', onchange: () => { fit = fsel.value; paint(); } }, ...[['keep', 'Scale from original (1:1)'], ['cut', 'Original size (cut to fit)'], ['stretch', 'Stretch to fill']].map(([v, l]) => E('option', v === fit ? { value: v, selected: '' } : { value: v }, l)));
    const szv = E('span', { style: 'min-width:34px;text-align:right' }), sz = E('input', { type: 'range', min: -100, max: 100, value: sk, title: 'Size from the original: 0 = HOME (the band’s width), − smaller, + bigger. Double-click: 0', oninput: () => { sk = +sz.value; paint(); }, ondblclick: () => { sk = 0; sz.value = 0; paint(); } });
    const fitBox = E('div', { style: 'display:flex;flex-direction:column;gap:6px;border-top:1px solid #eef0f5;padding-top:8px' }, E('b', {}, 'Fit'), fsel, E('label', { style: 'display:flex;gap:6px;align-items:center' }, 'Size', sz, szv),
      E('div', { style: 'color:#6b7385;font-size:12px' }, 'Scale from original keeps the art’s shape and makes it smaller on short segments; Original size keeps its size and cuts the part repeats at both ends.'));
    const ask = E('input', { type: 'checkbox', checked: '', onchange: () => localStorage.setItem(ASKK, ask.checked ? '1' : '0') });
    const ok = E('button', { class: 'btn', style: 'background:#7c3aed;color:#fff;border-color:#7c3aed;padding:5px 14px', title: 'Put it on the picked pieces (Enter)', onclick: () => { snap(); setAr(); applyPick(kind, k, [...pick], fit, sk, all()); selP = 'all'; libKey = ''; close(); refresh(); wentTo(all() ? `“${nm}” is on every ${noun.slice(0, -1)} now.` : `“${nm}” is on ${pick.size} of ${ids.length} ${noun}.`); } }, 'Accept');
    side.append(E('b', { style: 'font-size:14px' }, nm), E('div', { style: 'color:#6b7385' }, `A ${kind === 'corner' ? 'corner design' : 'segment design'}: pick where it goes. The preview shows it before anything changes.`),
      ...(kind === 'seg' ? [E('b', { title: 'How many segments each side has (the same as the tiles in Pictures › Segments). It changes the whole border, so it shows here first' }, 'Segments per side'), perRow] : []), E('b', {}, 'Where'), E('div', { style: 'display:flex;flex-wrap:wrap;gap:4px' }, ...quick), cnt, E('div', { style: 'color:#6b7385;font-size:12px' }, 'Click pieces on the preview to add or take them out.'), fitBox,
      E('label', { style: 'margin-top:auto;display:flex;gap:6px;align-items:center;color:#4b5366', title: 'Off: a pick goes straight on (to everything, or the piece picked on the map), as before. Turn it on again here or in the Segments tab (Ask where each time)' }, ask, 'Ask where each time'));
    box.append(E('div', { style: 'display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid #e3e6ee' }, E('b', {}, 'Placement: ' + nm), E('span', { style: 'flex:1' }),
      E('button', { class: 'btn', title: 'Leave the border as it was (Esc)', onclick: close }, 'Cancel'), ok), E('div', { style: 'flex:1;display:flex;min-height:0' }, view, side));
    bg.append(box); bg.onclick = (e) => { if (e.target === bg) close(); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Enter' && !ok.disabled && !/select|input|button/i.test(e.target.tagName)) { e.preventDefault(); ok.click(); } };
    addEventListener('keydown', key, true); document.body.append(bg); paint();
  }
  // a short note on where a pick went (so a pick that lands on a layer or on one piece never looks like “nothing happened”)
  function wentTo(t) { let d = document.getElementById('abd-went'); if (!d) { d = document.createElement('div'); d.id = 'abd-went'; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;left:50%;bottom:44px;transform:translateX(-50%);z-index:9500;background:#1d2330;color:#fff;font:12.5px system-ui;padding:7px 14px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:80vw;pointer-events:none;transition:opacity .3s'; document.body.append(d); }
    d.textContent = t; d.style.opacity = '1'; clearTimeout(d.__t); d.__t = setTimeout(() => { d.style.opacity = '0'; }, 4200); }
  const nmOf = (k) => (k === 'none' ? 'None' : ST[k] ? ST[k].name : (LIST.find((x) => x[0] === k) || [, k])[1]);
  function assign(kind, k) {
    if (curL && kind === 'seg' && lyOf(curL)) { if (k.startsWith('u:') && ST[k]) S.pcd = { ...(S.pcd || {}), [ST[k].def.id]: ST[k].def }; setL(curL, (l) => { l.seg = k; }); wentTo(`“${nmOf(k)}” went on the layer “${(lyOf(curL) || {}).name || 'picked layer'}”, not the frame. To use it on the frame, pick the frame in the Layers panel first.`); return; }   // a layer is chosen: the design goes on it
    snap(); const P = { ...pcs() }, by = { ...(P.by || {}) };
    if (selP === 'all') { if (kind === 'corner') { P.corner = k; Object.keys(by).forEach((id) => { if (id.length === 2) delete by[id]; }); } else { P.seg = k; Object.keys(by).forEach((id) => { if (id.length > 2) delete by[id]; }); } }
    else by[selP] = k;
    P.by = by; S.pcs = P; if (k.startsWith('u:') && ST[k]) S.pcd = { ...(S.pcd || {}), [ST[k].def.id]: ST[k].def }; refresh();
    wentTo(selP === 'all' ? `“${nmOf(k)}” is on every ${kind === 'corner' ? 'corner' : 'segment'} now.` : `“${nmOf(k)}” went on one piece only (${NM(selP)}, picked on the map). Click Everything first to use it on all of them.`);
  }
  function segHome() {
    const host = document.getElementById('p-seg'); if (!host || !window.ABD_pieces) return;
    if (!host.offsetParent && host.dataset.built) return;   // hidden: built again when shown
    if (!hooked && window.ABD_packs) { hooked = true; ABD_packs.onChange(() => { libKey = ''; segHome(); }); }
    const P = pcs(), key = JSON.stringify([S.pc, S.pcs, S.bw, S.margin, S.room, selP, PK, window.ABD_packs ? ABD_packs.list().length : 0]); if (host.dataset.built && key === libKey) return; libKey = key; host.dataset.built = 1;
    host.className = ''; const G = ABD_pieces.geo(816, 1056), k = 0.2, pick = G.find((p) => p.id === selP);
    // the map: the page with every piece, click one to pick it
    const poly = (pc) => { const s = pc.kind === 'corner' ? ['A', 'B', 'C'] : ['A', 'C']; return [...s.map((q) => pc[q].mo), ...s.reverse().map((q) => pc[q].mi)].map((p) => f2(p[0] * k) + ',' + f2(p[1] * k)).join(' '); };
    const map = `<svg class="sgmap" viewBox="-2 -2 ${816 * k + 4} ${1056 * k + 4}" width="${816 * k + 4}" height="${1056 * k + 4}"><rect width="${816 * k}" height="${1056 * k}" fill="#fff" stroke="#c9cfdb"/>` +
      G.map((pc) => { const own = (P.by || {})[pc.id], on = selP === pc.id || selP === 'all'; return `<polygon data-id="${pc.id}" points="${poly(pc)}" fill="${selP === pc.id ? '#7c3aed' : own ? '#c4b5fd' : on ? '#ddd6fe' : '#e5e7eb'}" stroke="#6d28d9" stroke-width="${selP === pc.id ? 1.4 : 0.5}" style="cursor:pointer"><title>${NM(pc.id)}: ${(LIST.find((x) => x[0] === styleOf(pc)) || [, 'None'])[1]}${own ? ' (its own)' : ''}</title></polygon>`; }).join('') + '</svg>';
    // the library tiles, drawn from a real piece of this border (so they follow every level)
    const tl = G.find((p) => p.id === 'tl'), sg = G.find((p) => p.kind === 'seg' && p.side === 'top' && p.k === Math.min(1, p.n - 1)) || G.find((p) => p.kind === 'seg');
    const box = boxOf;
    const cur = (kind) => { if (pick) return styleOf(pick); const v = kind === 'corner' ? P.corner : P.seg; return v || P.style; };
    const tiles = (kind, pc) => { const vb = box(pc), c = cur(kind), tw = kind === 'corner' ? 70 : 140, th = Math.round(tw * vb[3] / vb[2]);
      return `<div class="sgrow${kind === 'seg' ? ' two' : ''}">` + LIST.filter(([v]) => !ST[v] || !ST[v].kind || ST[v].kind === kind).map(([v, l, t]) => `<button class="sgt${c === v ? ' on' : ''}" data-kind="${kind}" data-v="${v}" title="${l}: ${t}">${ST[v] && ST[v].custom ? `<i class="sged" data-edit="${v}" title="Change this design in the maker">✎</i>` : ''}<span>${v === 'none' ? `<svg width="${tw}" height="${Math.min(th, 70)}"><text x="50%" y="55%" text-anchor="middle" font-size="11" fill="#8a93a5">None</text></svg>` : svgOf(vb, '<rect x="-9999" y="-9999" width="29999" height="29999" fill="#fff"/>' + piece(ST[v], pc), tw, Math.min(th, 70))}</span><b>${l.replace(/ \(.*\)/, '')}</b></button>`).join('') + `<button class="sgt sgnew" data-new="${kind}" title="Make your own ${kind === 'corner' ? 'corner' : 'segment'}: the maker shows its ports, so it is made to join"><span style="font-size:22px;line-height:40px;color:#7c3aed">＋</span><b>Make one</b></button></div>`; };
    const showC = !pick || pick.kind === 'corner', showS = !pick || pick.kind !== 'corner';
    host.innerHTML = `<style>#p-seg{font:12px system-ui;color:#1d2330;padding:2px}#p-seg .sghd{display:flex;gap:8px;align-items:flex-start}#p-seg .sgsel{display:flex;flex-direction:column;gap:4px;font-size:11.5px}
      #p-seg .sgsel button,#p-seg .sgall{font:11.5px system-ui;border:1px solid #c9cfdb;background:#fff;border-radius:5px;padding:3px 6px;cursor:pointer}#p-seg .sgall.on{background:#ede9fe;border-color:#7c3aed}
      #p-seg h4{margin:8px 0 3px;font-size:11.5px;color:#4b5366;text-transform:uppercase;letter-spacing:.04em}#p-seg .sgrow{display:flex;flex-wrap:wrap;gap:4px}#p-seg .sgrow.two{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr))}#p-seg .sgrow.two .sgt{min-width:0}#p-seg .sgrow.two .sgt span{width:100%;display:block}#p-seg .sgrow.two .sgt svg{width:100%;height:auto;max-height:70px}#p-seg .sgrow.two .sgt b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #p-seg .sgt{display:flex;flex-direction:column;align-items:center;gap:1px;border:1px solid #d5d9e2;background:#fff;border-radius:6px;padding:3px;cursor:pointer;font:10.5px system-ui;color:#3b4150}
      #p-seg .sgt.on{border-color:#7c3aed;box-shadow:0 0 0 2px #ddd6fe}#p-seg .sgt b{font-weight:500}#p-seg .sgt{position:relative}#p-seg .sged{position:absolute;top:1px;right:3px;font-style:normal;color:#7c3aed;cursor:pointer;font-size:12px}#p-seg .sgnew{min-width:70px;justify-content:center;border-style:dashed}
      #p-seg .pkbar{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:6px 0 3px}#p-seg .pkwho{font:600 11px system-ui;color:#7c3aed;background:#f3edff;border-radius:8px;padding:1px 7px;cursor:help}#p-seg .pkx{font:12px system-ui;padding:1px 6px;border:1px solid #d5dae4;border-radius:5px;background:#fff;cursor:pointer}#p-seg .pkx:hover{background:#f3efff}#p-seg .pkbar select{font:11.5px system-ui;max-width:190px}#p-seg .pkbar input[type=range]{width:80px;vertical-align:middle}
      #p-seg .pkpg button{border:1px solid #c9cfdb;background:#fff;border-radius:4px;margin:0 3px;cursor:pointer}#p-seg .pkt b{max-width:116px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#p-seg .pkwait{color:#6b7385;padding:4px}</style>
      <div class="sghd">${map}<div class="sgsel"><b>${pick ? NM(pick.id) : 'Everything'}</b><span style="color:#6b7385">${pick ? 'Pick a design for this piece only' : 'Click a piece on the map to give it its own design'}</span>
      <button class="sgall${selP === 'all' ? ' on' : ''}" data-act="all" title="Corner tiles go to every corner, segment tiles to every segment">Everything</button>
      ${pick ? `<label title="This piece’s own centre: 0 = the same as the others, + further out (toward the edge), − further in. It stays joined to its neighbours. Double-click: 0" style="display:flex;gap:4px;align-items:center">Centre <input type="range" data-own="${pick.id}" min="-100" max="100" value="${ABD_pieces.own(pick.id)}" style="width:90px"><span>${ABD_pieces.own(pick.id)}</span></label>` : ''}
      ${pick && (P.by || {})[pick.id] ? '<button data-act="same" title="This piece takes the same design as the others again">Same as the others</button>' : ''}
      <button data-act="home" title="One design for everything again: every piece’s own design and the corner/segment choices are cleared">Home (one design)</button>
      <label title="On: every pick opens the Placement window (where it goes, with a preview). Off: a pick goes straight on, to everything or the piece picked on the map" style="display:flex;gap:5px;align-items:center;color:#4b5366"><input type="checkbox" data-askp${askOn() ? ' checked' : ''}> Ask where each time</label></div></div>
      ${showC ? '<h4>Corners</h4>' + tiles('corner', pick && pick.kind === 'corner' ? pick : tl) + packRow('corner', cur('corner')) : ''}${showS ? '<h4>Segments</h4>' + tiles('seg', pick && pick.kind !== 'corner' ? pick : sg) + packRow('seg', cur('seg')) : ''}`;
    host.onchange = (e) => { const t = e.target;
      if (t.hasAttribute('data-askp')) { localStorage.setItem(ASKK, t.checked ? '1' : '0'); wentTo(t.checked ? 'Picks open the Placement window again.' : 'Picks go straight on now (to everything, or the piece picked on the map).'); return; }
      if (t.dataset.pk) { PK[t.dataset.pk].pack = t.value; PK[t.dataset.pk].page = 0; segHome(); }
      else if (t.dataset.pkc) { PK.corner.cat = t.value; PK.corner.page = 0; segHome(); }
      else if (t.dataset.own) ABD_pieces.setOwn(t.dataset.own, +t.value, true);
      else if (t.dataset.artk) { snap(); S.pc = { ...(S.pc || {}), artK: +t.value }; refresh(); }
      else if (t.dataset.segfit) setSeg('segFit', t.value, true);
      else if (t.dataset.segk) setSeg('segK', +t.value, true); };
    host.oninput = (e) => { if (e.target.dataset.own) { ABD_pieces.setOwn(e.target.dataset.own, +e.target.value, false); e.target.nextElementSibling.textContent = e.target.value; return; } if (e.target.dataset.artk) { S.pc = { ...(S.pc || {}), artK: +e.target.value }; draw(); } if (e.target.dataset.segk) setSeg('segK', +e.target.value, false); };
    host.ondblclick = (e) => { if (e.target.dataset.own) { ABD_pieces.setOwn(e.target.dataset.own, 0, true); return; } if (e.target.dataset.artk) { snap(); S.pc = { ...(S.pc || {}), artK: 0 }; refresh(); } if (e.target.dataset.segk) setSeg('segK', 0, true); };
    host.onpointerdown = tileDrag;
    host.onclick = (e) => { if (dragged) return; const pg = e.target.closest('polygon[data-id]'), t = e.target.closest('.sgt'), a = e.target.closest('[data-act]');
      if (pg) { selP = selP === pg.dataset.id ? 'all' : pg.dataset.id; segHome(); draw(); return; }
      const ed = e.target.closest('[data-edit]'); if (ed) { openDesign(ST[ed.dataset.edit] && ST[ed.dataset.edit].def); return; }
      const im = e.target.closest('[data-imp]'); if (im) { if (!window.ABD_fit) return; let first = true;
        ABD_fit.importFile(im.dataset.imp, (def) => { def.pack = ''; register(def); S.pcd = { ...(S.pcd || {}), [def.id]: def }; if (first) { first = false; assign(im.dataset.imp, 'u:' + def.id); } else refresh(); }); return; }
      const sx = e.target.closest('[data-setx],[data-setdel],[data-setopen]');
      if (sx) { const AP = window.ABD_packs; if (sx.dataset.setx) AP.exportSet(sx.dataset.setx);
        else if (sx.dataset.setdel) { const p = AP.list().find((x) => x.id === sx.dataset.setdel); if (p && confirm(`Delete the set “${p.name}” from this browser? Borders that use its art keep their own copy.`)) AP.deleteSet(p.id); }
        else { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => i.files[0] && AP.openSetFile(i.files[0]).catch((er) => alert('That set file could not be opened: ' + er.message)); i.click(); }
        return; }
      if (e.target.closest('[data-impart]')) { if (window.ABD_import) ABD_import.open(); return; }
      if (e.target.closest('[data-repo]')) { if (window.ABD_repo) ABD_repo.open(); else alert('The repository part is missing (abd-repo.js).'); return; }
      const fi = e.target.closest('[data-fit]'); if (fi) { const [pk, id] = fi.dataset.fit.split(':'), P = window.ABD_packs && ABD_packs.get(pk); openDesign(P && P.defs.find((x) => x.id === id)); return; }
      const pgb = e.target.closest('[data-pg]'); if (pgb) { const [kd, d] = pgb.dataset.pg.split(':'); PK[kd].page = Math.max(0, PK[kd].page + +d); segHome(); return; }
      if (t && t.dataset.art) { const P = window.ABD_packs && ABD_packs.get(PK[t.dataset.kind].pack), d = P && P.defs.find((x) => x.id === t.dataset.art); if (d) { register(d); if (e.shiftKey) localStorage.setItem(ASKK, '1'); placeAsk(t.dataset.kind, 'u:' + d.id); } return; }
      if (t && t.dataset.new) { if (window.ABD_maker) ABD_maker.open(t.dataset.new); return; }
      if (t) { if (e.shiftKey) localStorage.setItem(ASKK, '1'); placeAsk(t.dataset.kind, t.dataset.v); return; }
      if (a) { const A = a.dataset.act; if (A === 'all') { selP = 'all'; segHome(); draw(); } else if (A === 'same') { snap(); const Q = { ...pcs() }, by = { ...(Q.by || {}) }; delete by[selP]; Q.by = by; S.pcs = Q; refresh(); }
        else { snap(); const Q = { ...pcs() }; if (Q.style === 'none') Q.style = Q.corner || Q.seg || 'none'; delete Q.corner; delete Q.seg; delete Q.by; S.pcs = Q; refresh(); } } };
  }
  // ---------------------------------------------------------------- the anchor points' SEGMENTS and CORNERS tabs: where each piece goes,
  // how big it is (each side = two areas split at its centre spot: Whole, Large 1, Medium 2, Small 3, Tiny 4) and its design.
  // A design is dragged from Pictures › Segments onto a slot (or: click a slot, then a design). Every slot reads outer edge up.
  let slotKey = '', dragged = false;
  const ROT = { top: 0, right: -90, bottom: 180, left: 90 }, SIDENM = { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' };
  function thumb(pc, w, h) { const sty = ST[styleOf(pc)]; if (!sty) return `<i class="slnone" title="No design: the classic lines">—</i>`;
    const v = boxOf(pc), r = pc.kind === 'corner' ? 0 : ROT[pc.side] || 0, cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2, vb = r % 180 ? [cx - v[3] / 2, cy - v[2] / 2, v[3], v[2]] : v;
    return svgOf(vb, `<g transform="rotate(${r} ${f2(cx)} ${f2(cy)})">${xf(pc, piece(sty, pc))}</g>`, w, h).replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" '); }
  const pxLen = (pc) => Math.round(Math.hypot(pc.C.c[0] - pc.A.c[0], pc.C.c[1] - pc.A.c[1]) / IN * (typeof window.docDpi === 'function' ? window.docDpi() : S.dpi || 300)).toLocaleString();
  function placeOn(id, k) { snap(); const P = { ...pcs() }, by = { ...(P.by || {}) }; by[id] = k; P.by = by; S.pcs = P; if (k.startsWith('u:') && ST[k]) S.pcd = { ...(S.pcd || {}), [ST[k].def.id]: ST[k].def }; refresh(); }
  function slotsCss() { if (document.getElementById('slcss')) return; const c = document.createElement('style'); c.id = 'slcss'; c.textContent = `
    .slwrap{font:11.5px system-ui;color:#1d2330}.slwrap .slhd{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:2px 0 6px}.slwrap .slhd button{font:11px system-ui;min-width:24px;border:1px solid #c8cfdc;border-radius:4px;background:#fff;cursor:pointer;padding:1px 4px}.slwrap .slhd button.on{border-color:#6d28d9;background:#ede9fe;color:#5b21b6}
    .slside{display:grid;grid-template-columns:44px 1fr;gap:4px;align-items:center;margin:3px 0}.slareas{display:flex;align-items:center;gap:3px}.slarea{flex:1;display:flex;flex-direction:column;gap:2px;border:1px dashed #d5d9e2;border-radius:6px;padding:2px}.slarea select{font:10.5px system-ui;width:100%}
    .slrow{display:flex;gap:2px}.slm{width:7px;height:7px;border-radius:50%;background:#2453c7;flex:none}.slm[title]{cursor:help}
    .slot{position:relative;flex:1;min-width:0;border:1.5px solid #d5d9e2;border-radius:5px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;height:26px;overflow:visible}.slot svg{width:100%;height:100%;display:block}
    .slot.own{border-color:#a78bfa}.slot.on{border-color:#7c3aed;box-shadow:0 0 0 2px #ddd6fe}.slot.drop{border-color:#16a34a;box-shadow:0 0 0 2px #bbf7d0}.slot .slx{position:absolute;top:-5px;right:-5px;width:13px;height:13px;border-radius:50%;background:#1d2330;color:#fff;font:700 9px/13px system-ui;text-align:center;cursor:pointer;z-index:2}.slot .slx:hover{background:#c92a2a}
    .lybar{display:flex;gap:3px;flex-wrap:wrap;margin:0 0 6px}.lybar button{font:11px system-ui;padding:2px 7px;border:1px solid #c8cfdc;border-radius:10px;background:#fff;cursor:pointer}.lybar button.on{background:#7c3aed;border-color:#6d28d9;color:#fff}.lybar button.off{opacity:.55;text-decoration:line-through}.lybar [data-lyadd]{border-style:dashed;color:#6d28d9}.lydes b{font-weight:600}
    .slminis{display:flex;gap:4px;margin:2px 0 6px}.slmini{display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 3px 2px;border:1px solid #d5d9e2;border-radius:6px;background:#fff;cursor:pointer;font:10px system-ui;color:#4b5366}.slmini b{font-weight:600}.slmini.on{border-color:#7c3aed;box-shadow:0 0 0 2px #ddd6fe;color:#5b21b6}.slmini:hover{border-color:#a78bfa}
    .slmixed{font-size:10.5px;color:#9a3412;margin:-2px 0 4px}.slmapbox{position:relative;margin:4px auto 6px;background:#f6f7fb;border:1px solid #e2e6ee;border-radius:4px}.slpage{position:absolute;background:#fff;border:1px dashed #d5d9e2}
    .slot.slmap{position:absolute;flex:none;height:auto;border-width:1px;border-radius:2px;padding:0;overflow:visible;background:#fff}.slot.slmap svg{width:100%;height:100%}.slot.slcorner{background:#f1eefb;opacity:.85}.slmd{position:absolute;z-index:2;pointer-events:auto}
    .slper summary{cursor:pointer;font-weight:600;font-size:11px;margin:2px 0}.slpergrid{display:grid;gap:3px;margin:3px 0}.slpergrid label{display:flex;gap:4px;align-items:center;font-size:11px}.slpergrid label select{font:11px system-ui;flex:1}
    .slnone{color:#9aa3b5;font-style:normal}.slcor{display:grid;grid-template-columns:1fr 1fr;gap:8px}.slcor .slot{height:74px;flex-direction:column}.slcor .slot svg{height:58px}.slcor .slot b{font:500 10.5px system-ui;color:#4b5366}
    .sltip{color:#6b7385;font-size:10.5px;margin-top:6px}
    .slbar{border:1.5px solid #7c3aed;background:#faf5ff;border-radius:7px;padding:4px 6px;margin:0 0 6px;display:flex;flex-direction:column;gap:3px;font:11.5px system-ui}.slbt{display:flex;gap:4px;align-items:center;flex-wrap:wrap}.slbar button{font:11px system-ui;border:1px solid #c8cfdc;border-radius:4px;background:#fff;cursor:pointer;padding:1px 6px}.slbar button.on{border-color:#6d28d9;background:#ede9fe;color:#5b21b6}.slbar button:disabled{opacity:.45;cursor:default}.slbar input[type=range]{width:110px}body.sldrag .slot{outline:1px dashed #16a34a}`; document.head.append(c); }
  function slots() {
    const hs = document.getElementById('slotSegs'), hc = document.getElementById('slotCorners'); if (!hs || !hc || !window.ABD_pieces) return;
    const key = JSON.stringify([S.pc, S.pcs, S.pcx, S.pcl, S.bw, S.margin, S.room, S.dpi, selP, curL]); if (key === slotKey && hs.dataset.built) return; slotKey = key; hs.dataset.built = 1; slotsCss();
    const G = ABD_pieces.geo(816, 1056), P = pcs(), by = P.by || {}, AN = ABD_pieces.AN, all = ABD_pieces.areaAll(), mixed = !!(S.pc && S.pc.areas && Object.keys(S.pc.areas).length);
    const slot = (pc, w, h, extra) => `<div class="slot${by[pc.id] ? ' own' : ''}${selP === pc.id ? ' on' : ''}" data-piece="${pc.id}" title="${NM(pc.id)}${pc.kind === 'corner' ? '' : ' · ' + (pc.area ? 'area ' + pc.area + ', ' + AN[pc.size].toLowerCase() : 'whole side') + ' · ' + pxLen(pc) + ' px long'}: ${(LIST.find((x) => x[0] === styleOf(pc)) || [, ST[styleOf(pc)] ? ST[styleOf(pc)].name : 'None'])[1]}${by[pc.id] ? ' (its own; × = same as the others)' : ''}. Click to pick it; drop a design here">${thumb(pc, w, h)}${extra || ''}${by[pc.id] ? '<span class="slx" title="Back to the same design as the others">×</span>' : ''}</div>`;
    const sizeSel = (side, a) => { const v = ABD_pieces.areaOf(side, a); return `<select data-area="${side}.${a}" title="Size of the segments in this area (${side}, ${a === 1 ? 'first' : 'second'} half)">${Object.entries(AN).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`; };
    const pick = selP !== 'all' && G.find((p) => p.id === selP), X = (S.pcx || {})[selP] || {};
    const bar = (kind) => { if (!pick || (kind === 'corner') !== (pick.kind === 'corner')) return '';
      const sty = ST[styleOf(pick)], canEdit = sty && sty.custom, b = (a, l, t, on) => `<button data-x="${a}" title="${t}"${on ? ' class="on"' : ''}>${l}</button>`;
      return `<div class="slbar"><div class="slbt"><b>${NM(pick.id)}</b> · ${sty ? sty.name || (LIST.find((x) => x[0] === styleOf(pick)) || [, ''])[1] : 'empty'}${by[pick.id] ? ' (its own)' : ''}<button data-x="close" title="Let go of this piece" style="margin-left:auto">✕</button></div>
        <div class="slbt">${b('fx', '⇋ Flip', 'Flip left to right (on top of the automatic mirroring)', X.fx)}${b('fy', '⇵ Flip', 'Flip top to bottom', X.fy)}${pick.kind === 'corner' ? b('rot', '↻ 90°', 'Turn a quarter (each click: another quarter)', X.rot) : ''}${b('auto', 'Auto', 'Back to the automatic placing: no flips, no turn, HOME size', 0)}</div>
        <label class="slbt" title="This piece’s size: 0 = HOME, − smaller, + bigger (double-click: 0)">Size <input type="range" data-xk="k" min="-100" max="100" value="${X.k || 0}"><span>${X.k || 0}</span></label>
        <label class="slbt" title="${pick.kind === 'corner' ? 'Wider or narrower' : 'Longer or shorter along the border'} (it can reach over its neighbours, like a bigger size): 0 = HOME (double-click: 0)">${pick.kind === 'corner' ? 'Wide' : 'Length'} <input type="range" data-xk="la" min="-100" max="100" value="${X.la || 0}"><span>${X.la || 0}</span></label>
        <label class="slbt" title="${pick.kind === 'corner' ? 'Taller or shorter' : 'Thicker or thinner across the border'}: 0 = HOME (double-click: 0)">${pick.kind === 'corner' ? 'Tall' : 'Width'} <input type="range" data-xk="wa" min="-100" max="100" value="${X.wa || 0}"><span>${X.wa || 0}</span></label>
        <label class="slbt" title="Skew: lean it along the border (up to 30°), 0 = straight (double-click: 0)">Skew <input type="range" data-xk="sk" min="-100" max="100" value="${X.sk || 0}"><span>${X.sk || 0}</span></label>
        <label class="slbt" title="This piece’s own centre: 0 = the same as the others, + further out, − further in; it stays joined (double-click: 0)">Centre <input type="range" data-own="${pick.id}" min="-100" max="100" value="${ABD_pieces.own(pick.id)}"><span>${ABD_pieces.own(pick.id)}</span></label>
        <div class="slbt">${b('change', 'Change…', 'Pick another design for this piece: the Pictures › Segments library opens; click a design there (or drag one here)', 0)}${b('edit', '✎ Edit', canEdit ? (sty.art ? 'Fit this art: its repeat or margins, edges and anchor' : 'Change this design in the maker') : 'The built-in styles are drawn by code: pick a design from the library to edit one', 0).replace('<button', canEdit ? '<button' : '<button disabled')}${by[pick.id] ? b('same', 'Same as others', 'This piece takes the same design as the others again', 0) : ''}${b('del', '🗑 Delete', 'Nothing on this piece (empty). Undo, or Same as others, brings it back', 0)}</div></div>`; };
    // the Segments map: 5 mini maps (one per size: 4, 8, 16, 24, 32 segments) and the big map, every segment where it is on the page and
    // turned as it is there (top along the top, right side upright, bottom as on the page), the corners for context
    const PER = { whole: 1, l: 2, m: 4, s: 6, t: 8 };
    const mini = (k) => { const n = PER[k], w = 34, h = 44, b = 5, tk = [];
      for (let q = 1; q < n; q++) { const x = b + (w - 2 * b) * q / n, y = b + (h - 2 * b) * q / n; tk.push(`M${f2(x)} 0V${b}M${f2(x)} ${h}V${h - b}M0 ${f2(y)}H${b}M${w} ${f2(y)}H${w - b}`); }
      return `<button class="slmini${!mixed && all === k ? ' on' : ''}" data-all="${k}" title="${AN[k]}: ${n} segment${n > 1 ? 's' : ''} per side, ${n * 4} in all${k === 'whole' ? ' (straight across the centre spot)' : ''}. Every area gets this size"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="#fff" stroke="#b8c0d0"/><path d="M${b} ${b}H${w - b}V${h - b}H${b}Z" fill="none" stroke="#d5d9e2"/><path d="M0 0H${w}V${h}H0Z M${b} ${b}V${h - b}H${w - b}V${b}Z" fill="#ede9fe" fill-rule="evenodd"/><path d="${tk.join('')}" stroke="#7c3aed" stroke-width="1"/></svg><b>${AN[k][0]} ${n * 4}</b></button>`; };
    const MW = 236, MH = Math.round(MW * 1056 / 816), T = 30, pos = (pc, sd, ps) => {   // a piece's box on the map: along its side between the corners, by where it is on the page
      const ax = sd === 'top' || sd === 'bottom' ? 0 : 1, lo = Math.min(...ps.map((q) => Math.min(q.A.c[ax], q.C.c[ax]))), hi = Math.max(...ps.map((q) => Math.max(q.A.c[ax], q.C.c[ax]))) || 1;
      const t0 = (Math.min(pc.A.c[ax], pc.C.c[ax]) - lo) / ((hi - lo) || 1), t1 = (Math.max(pc.A.c[ax], pc.C.c[ax]) - lo) / ((hi - lo) || 1), L = (ax ? MH : MW) - 2 * T, a0 = T + t0 * L, a1 = T + t1 * L;
      return sd === 'top' ? [a0, 0, a1 - a0, T] : sd === 'bottom' ? [a0, MH - T, a1 - a0, T] : sd === 'left' ? [0, a0, T, a1 - a0] : [MW - T, a0, T, a1 - a0]; };
    const mslot = (pc, r) => { const sty = ST[styleOf(pc)], v = boxOf(pc);
      const img = sty ? svgOf(v, xf(pc, piece(sty, pc)), Math.max(4, Math.round(r[2]) - 2), Math.max(4, Math.round(r[3]) - 2)).replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" ') : `<i class="slnone">—</i>`;
      return slot(pc, 0, 0).replace(/^<div class="slot/, '<div class="slot slmap').replace(/data-piece="/, `style="left:${f2(r[0])}px;top:${f2(r[1])}px;width:${f2(r[2])}px;height:${f2(r[3])}px" data-piece="`).replace(/(Click to pick it; drop a design here">)[\s\S]*?(<span class="slx"|<\/div>$)/, (m0, a, b) => a + img + b); };
    let map = '';
    ['top', 'right', 'bottom', 'left'].forEach((sd) => { const ps = G.filter((p) => p.kind === 'seg' && p.side === sd); ps.forEach((pc) => { map += mslot(pc, pos(pc, sd, ps)); }); });
    [['tl', 0, 0], ['tr', MW - T, 0], ['br', MW - T, MH - T], ['bl', 0, MH - T]].forEach(([id, x, y]) => { const pc = G.find((p) => p.id === id); if (pc) map += mslot(pc, [x, y, T, T]).replace('class="slot slmap', 'class="slot slmap slcorner'); });
    map += [[MW / 2, T / 2], [MW - T / 2, MH / 2], [MW / 2, MH - T / 2], [T / 2, MH / 2]].map(([x, y]) => `<i class="slm slmd" style="left:${f2(x - 3.5)}px;top:${f2(y - 3.5)}px" title="The centre spot (M): always a join between the two areas"></i>`).join('');
    const areaRow = ['top', 'right', 'bottom', 'left'].map((sd) => `<label title="${SIDENM[sd]} side: the size in each of its two areas (first half / second half, clockwise)">${SIDENM[sd]} ${sizeSel(sd, 1)}${sizeSel(sd, 2)}</label>`).join('');
    if (curL && !lyOf(curL)) curL = null;
    const LY = layers(), cl = curL && lyOf(curL), nmL = (l) => l.name || l.id;
    const lyBar = `<div class="lybar" title="Layers: the frame, and more rings of segments over or under it (each its own design, size and strip of the band)"><button data-ly="" class="${cl ? '' : 'on'}" title="The frame: its segments and corners">Frame</button>${LY.map((l) => `<button data-ly="${l.id}" class="${cl === l ? 'on' : ''}${l.hide ? ' off' : ''}" title="${nmL(l)}: ${l.front ? 'over' : 'under'} the frame${l.hide ? ' (hidden)' : ''}">${l.front ? '▲' : '▼'} ${nmL(l)}</button>`).join('')}<button data-lyadd="1" title="Add a layer: another ring of segments, a thin strip near the outer edge to start (move it and size it below)">＋ Layer</button></div>`;
    if (cl) { const dn = (ST[cl.seg] && ST[cl.seg].name) || (LIST.find((x) => x[0] === cl.seg) || [, 'None'])[1], sl2 = (k, lab, tip) => `<label class="slbt" title="${tip} (double-click: 0)">${lab} <input type="range" data-lyk="${k}" min="-100" max="100" value="${cl[k] || 0}"><span>${cl[k] || 0}</span></label>`;
      hs.innerHTML = lyBar + `<div class="slwrap"><div class="slbar"><div class="slbt"><b>${nmL(cl)}</b> · ${dn}</div>
        <div class="slbt"><button data-lyx="hide" title="Show or hide this layer"${cl.hide ? ' class="on"' : ''}>${cl.hide ? '🚫 Hidden' : '👁 Shown'}</button><button data-lyx="front" title="Over the frame (front) or under it (behind)">${cl.front ? '▲ In front' : '▼ Behind'}</button><button data-lyx="del" title="Delete this layer (Undo brings it back)">🗑 Delete</button></div>
        ${sl2('at', 'Across', 'Where across the band: 0 = the middle, + toward the outer edge, − toward the page')}${sl2('w', 'Width', 'How wide: 0 = a quarter of the band, + wider (100 = half), − narrower')}
        <div class="slbt lydes">Design: <b>${dn}</b> <button data-lyx="change" title="Pick another design: click one in Pictures › Segments, it goes on this layer">Change…</button><button data-lyx="none" title="No design on this layer">None</button></div></div>
        <div class="slminis" title="This layer’s segment size">${Object.keys(AN).map((k) => mini(k).replace('data-all=', 'data-lsize=').replace(/class="slmini( on)?"/, `class="slmini${(cl.size || 's') === k ? ' on' : ''}"`)).join('')}</div>
        <div class="sltip">While a layer is chosen, a click on a design in Pictures › Segments puts it on this layer. Frame goes back to the frame’s own pieces.</div></div>`; }
    else hs.innerHTML = lyBar + bar('seg') + `<div class="slwrap"><div class="slminis" title="Five maps, one per segment size: click one to use it in every area">${Object.keys(AN).map(mini).join('')}</div>${mixed ? '<div class="slmixed">Mixed sizes (set per area below)</div>' : ''}
      <div class="slmapbox" style="width:${MW}px;height:${MH}px"><div class="slpage" style="left:${T}px;top:${T}px;right:${T}px;bottom:${T}px"></div>${map}</div>
      <details class="slper"${mixed ? ' open' : ''}><summary title="Each side is two areas, split at its centre spot (M): give each area its own size">Per area</summary><div class="slpergrid">${areaRow}</div></details>
      <div class="sltip">Every segment is shown where it is and turned as it is on the page. Click one to pick it (the edit bar opens), drag a design from Pictures › Segments onto it, × = back to the same design as the others.</div></div>`;
    hc.innerHTML = bar('corner') + `<div class="slwrap"><div class="slcor">${['tl', 'tr', 'bl', 'br'].map((id) => { const pc = G.find((p) => p.id === id); return slot(pc, 90, 58, `<b>${NM(id)}</b>`); }).join('')}</div>
      <div class="sltip">Drag a corner or a design from Pictures › Segments onto a corner, or click a corner and then a design. Designs can go on corners; corners are never designs.</div></div>`;
    const act = (e) => { if (dragged) return; const xb = e.target.closest('[data-x]');
      if (xb && pick) { const a = xb.dataset.x, id = pick.id;
        if (a === 'close') { selP = 'all'; libKey = ''; segHome(); slots(); draw(); }
        else if (a === 'fx' || a === 'fy') setX(id, (x) => { x[a] = !x[a]; });
        else if (a === 'rot') setX(id, (x) => { x.rot = ((x.rot || 0) + 1) % 4; });
        else if (a === 'auto') setX(id, (x) => { delete x.fx; delete x.fy; delete x.rot; delete x.k; delete x.la; delete x.wa; delete x.sk; });
        else if (a === 'del') placeOn(id, 'none');
        else if (a === 'same') { snap(); const Q = { ...pcs() }, bb = { ...(Q.by || {}) }; delete bb[id]; Q.by = bb; S.pcs = Q; refresh(); }
        else if (a === 'edit') openDesign(ST[styleOf(pick)] && ST[styleOf(pick)].def);
        else if (a === 'change') { const t = [...document.querySelectorAll('button,[role=tab]')].find((q) => q.textContent.trim() === 'Segments' && q.closest('#pick, .pickpanel, [id*=pic]')); if (t) t.click(); const h = document.getElementById('p-seg'); if (h) h.scrollIntoView({ block: 'nearest' }); }
        return; }
      const ly = e.target.closest('[data-ly]'); if (ly) { curL = ly.dataset.ly || null; selP = 'all'; libKey = ''; segHome(); slots(); draw(); return; }
      if (e.target.closest('[data-lyadd]')) { addLayer(); return; }
      const lx = e.target.closest('[data-lyx]'); if (lx && curL) { const a = lx.dataset.lyx;
        if (a === 'hide') setL(curL, (l) => { l.hide = !l.hide; }); else if (a === 'front') setL(curL, (l) => { l.front = !l.front; }); else if (a === 'none') setL(curL, (l) => { l.seg = 'none'; });
        else if (a === 'del') { snap(); S.pcl = layers().filter((l) => l.id !== curL); if (!S.pcl.length) delete S.pcl; curL = null; refresh(); }
        else if (a === 'change') { const t = [...document.querySelectorAll('button,[role=tab]')].find((q) => q.textContent.trim() === 'Segments' && q.closest('#pick, .pickpanel, [id*=pic]')); if (t) t.click(); }
        return; }
      const lz = e.target.closest('[data-lsize]'); if (lz && curL) { setL(curL, (l) => { l.size = lz.dataset.lsize; }); return; }
      const x = e.target.closest('.slx'), sl = e.target.closest('.slot'), b = e.target.closest('[data-all]');
      if (b) { ABD_pieces.setArea('all', b.dataset.all); return; }
      if (x && sl) { snap(); const Q = { ...pcs() }, bb = { ...(Q.by || {}) }; delete bb[sl.dataset.piece]; Q.by = bb; S.pcs = Q; refresh(); return; }
      if (sl) { selP = selP === sl.dataset.piece ? 'all' : sl.dataset.piece; libKey = ''; segHome(); slots(); draw(); } };
    hs.onclick = act; hc.onclick = act;
    const inp = (e) => { const t = e.target; if (t.dataset.lyk) { setL(curL, (l) => { l[t.dataset.lyk] = +t.value; }, false); t.nextElementSibling.textContent = t.value; return; } if (t.dataset.xk) { setX(selP, (x) => { x[t.dataset.xk] = +t.value; }, false); t.nextElementSibling.textContent = t.value; } else if (t.dataset.own) { ABD_pieces.setOwn(t.dataset.own, +t.value, false); t.nextElementSibling.textContent = t.value; } };
    const chg = (e) => { const t = e.target; if (t.dataset.lyk) { ABD.update(); return; } if (t.dataset.xk) ABD.update(); else if (t.dataset.own) ABD_pieces.setOwn(t.dataset.own, +t.value, true); };
    const dbl = (e) => { const t = e.target; if (t.dataset.lyk) { setL(curL, (l) => { delete l[t.dataset.lyk]; }); return; } if (t.dataset.xk) setX(selP, (x) => { delete x[t.dataset.xk]; }); else if (t.dataset.own) ABD_pieces.setOwn(t.dataset.own, 0, true); };
    [hs, hc].forEach((h) => { h.onpointerdown = (e) => { if (e.target.dataset.xk || e.target.dataset.lyk) snap(); }; h.oninput = inp; h.ondblclick = dbl; h.onchange = chg; }); hs.onchange = (e) => { chg(e); const a = e.target.dataset.area; if (!a) return; const v = e.target.value; if (v === 'whole') { ABD_pieces.setArea(a.split('.')[0] + '.1', 'whole'); } else ABD_pieces.setArea(a, v); };
  }
  ABD.onUpdate(slots);
  // drag a design tile (Pictures › Segments) onto a slot in the anchor points' Segments or Corners tab
  function tileKey(t) { if (t.dataset.art) { const P = window.ABD_packs && ABD_packs.get(PK[t.dataset.kind].pack), d = P && P.defs.find((x) => x.id === t.dataset.art); if (!d) return ''; register(d); return 'u:' + d.id; } return t.dataset.v || ''; }
  function tileDrag(e) { const t = e.target.closest('.sgt'); if (!t || t.dataset.new || e.target.closest('[data-edit], [data-fit]') || e.button) return; const sx = e.clientX, sy = e.clientY; let gh = null;
    const over = (ev) => { const o = document.elementFromPoint(ev.clientX, ev.clientY), sl = o && o.closest('[data-piece]'); if (!sl) return null; const pk = sl.dataset.piece.length === 2 ? 'corner' : 'seg'; return pk === t.dataset.kind ? sl : null; };
    const mv = (ev) => { if (!gh && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return; if (!gh) { gh = t.cloneNode(true); gh.style.cssText = `position:fixed;pointer-events:none;z-index:99999;opacity:.85;width:${t.offsetWidth}px;background:#fff`; document.body.append(gh); document.body.classList.add('sldrag'); }
      gh.style.left = ev.clientX + 10 + 'px'; gh.style.top = ev.clientY + 10 + 'px'; document.querySelectorAll('.slot.drop').forEach((x) => x.classList.remove('drop')); const sl = over(ev); if (sl) sl.classList.add('drop'); };
    const up = (ev) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (!gh) return; gh.remove(); document.body.classList.remove('sldrag'); dragged = true; setTimeout(() => { dragged = false; }, 0);
      const sl = over(ev); if (!sl) return; const k = tileKey(t); if (k) placeOn(sl.dataset.piece, k); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); }
  // on the page too, while the Segments home shows: the picked piece is outlined, and a click on a piece's band picks it
  const homeOn = () => { const h = document.getElementById('p-seg'); return !!(h && h.offsetParent); };
  const band4 = (pc) => { const s = pc.kind === 'corner' ? ['A', 'B', 'C'] : ['A', 'C']; return [...s.map((q) => pc[q].mo), ...s.slice().reverse().map((q) => pc[q].mi)]; };
  const inside = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const slotsOn = () => ['slotSegs', 'slotCorners'].some((i) => { const h = document.getElementById(i); return h && h.offsetParent; });
  // every piece under a point: first the ones whose drawn art is there (top first, as the browser hit-tests it: art can reach past its band),
  // then the ones whose band holds the point (so an empty or thin piece is found too)
  const piecesAt = (p) => { if (!window.ABD_pieces || !anyStyle()) return []; const G = ABD_pieces.geo(p.W, p.H), ids = [];
    const pp = document.getElementById('paper'), r = pp && pp.getBoundingClientRect();
    if (r && p.k) (document.elementsFromPoint(r.left + p.x * p.k, r.top + p.y * p.k) || []).forEach((el) => { const g = el.closest && el.closest('#paper [data-pc]'); if (g && !ids.includes(g.dataset.pc)) ids.push(g.dataset.pc); });
    [...G.filter((q) => q.kind === 'corner'), ...G.filter((q) => q.kind !== 'corner')].forEach((q) => { if (!ids.includes(q.id) && inside([p.x, p.y], band4(q))) ids.push(q.id); });
    // a fixed order (corners on top first, then the segments as numbered), so repeated clicks step through the same list every time
    return [...G.filter((q) => q.kind === 'corner'), ...G.filter((q) => q.kind !== 'corner')].filter((q) => ids.includes(q.id)); };
  function pickPiece(id) { selP = id || 'all'; libKey = ''; slotKey = ''; const pc = id && ABD_pieces.geo(816, 1056).find((q) => q.id === id);
    if (pc && typeof setTab === 'function') setTab(pc.kind === 'corner' ? 'corners' : 'segs'); segHome(); slots(); draw(); }
  // a click on the page's band picks the piece there; clicking again at the same place picks the next piece under it (overlaps: a corner
  // over a segment, a segment over another), so every one can be reached
  window.ABD_segPick = (p) => { if (!(homeOn() || slotsOn()) || !window.ABD_pieces) return false;
    { const pp = document.getElementById('paper'), r = pp && pp.getBoundingClientRect(), top = r && p.k && (document.elementsFromPoint(r.left + p.x * p.k, r.top + p.y * p.k) || []).find((el) => el.closest && el.closest('#paper [data-pc]')), lg = top && top.closest('[data-layer]');
      if (lg) { curL = curL === lg.dataset.layer ? null : lg.dataset.layer; selP = 'all'; if (typeof setTab === 'function') setTab('segs'); slotKey = ''; slots(); draw(); return true; } }
    const L = piecesAt(p); if (!L.length) return false; const i = L.findIndex((q) => q.id === selP);
    pickPiece(i < 0 ? L[0].id : i === L.length - 1 ? 'all' : L[i + 1].id); return true; };
  // the page's right-click menu lists every piece under the pointer: pick (edit) or empty each one
  window.ABD_piecesMenu = (p) => { const L = piecesAt(p); if (!L.length) return [];
    const nm = (q) => NM(q.id) + ' · ' + ((ST[styleOf(q)] && ST[styleOf(q)].name) || (LIST.find((x) => x[0] === styleOf(q)) || [, 'empty'])[1]);
    return [{ sep: 1 }, { head: L.length > 1 ? `Border pieces here (${L.length}, top first)` : 'Border piece here' },
      ...L.flatMap((q) => [{ label: 'Edit: ' + nm(q), act: () => { pickPiece(q.id); editPiece(q.id); } }, ...(genOf(q) ? [{ label: '   Change its layers, colours and details (Shape maker)…', act: () => editGen(q) }] : []), { label: '   Empty this one', dis: styleOf(q) === 'none', act: () => placeOn(q.id, 'none') }])]; };
  { const prev = window.ABD_overlay;
    window.ABD_overlay = (W, H) => { let o = prev ? prev(W, H) : ''; if (selP === 'all' || !homeOn() || !window.ABD_pieces) return o;
      const pc = ABD_pieces.geo(W, H).find((q) => q.id === selP); if (!pc) return o; const d = 'M' + band4(pc).map(xy).join('L') + 'Z', k = Math.max(W, H) / 1056;
      return o + `<path d="${d}" fill="#7c3aed" fill-opacity=".12" stroke="#7c3aed" stroke-width="${f2(2.2 * k)}" stroke-dasharray="${f2(7 * k)} ${f2(4 * k)}" pointer-events="none"/>`; }; }
  // built when its tab is shown, and again when anything changes while it shows
  ABD.onUpdate(segHome);
  setTimeout(() => { const h = document.getElementById('p-seg'); if (!h) return; const mo = new MutationObserver(() => segHome()); for (let e = h; e && e !== document.body; e = e.parentElement) mo.observe(e, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] }); segHome(); let was = homeOn(); new MutationObserver(() => { const on = homeOn(); if (on !== was) { was = on; if (selP !== 'all') draw(); } }).observe(h.parentElement, { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden'] }); }, 300);
  // Edit selected (abd-picedit.js): the picked piece's art opens in the editor; false when that piece is a drawn style, not art
  // a piece made by the Shape maker keeps its recipe: it opens there again, every layer still changeable, and “✓ Update it” puts it back
  const defOfQ = (q) => { const st = styleOf(q), d = st && ST[st] && ST[st].def; return d ? (S.pcd && S.pcd[d.id]) || d : null; };
  const genOf = (q) => { const d = defOfQ(q); return d && d.art && d.art.gen && window.ABD_geo ? d.art.gen : null; };
  function editGen(q) { const d = defOfQ(q), g = d.art.gen, kind = g.kind || (d.kind === 'design' ? 'deco' : d.kind);
    ABD_geo.open(kind, { ...g, kind }, { update: (nd) => { const keep = { ...d, art: { ...d.art, ...nd.art, for: d.art.for || nd.art.for } }; window.ABD_styles.save(keep); } }); }
  function editPiece(id) { id = id || selP; if (!id || id === 'all' || !window.ABD_pieces) return false; const pc = ABD_pieces.geo(816, 1056).find((q) => q.id === id); if (!pc) return false;
    const st = styleOf(pc), d = st && ST[st] && ST[st].def; if (!d || !d.art) return false; openDesign((S.pcd && S.pcd[d.id]) || d); return true; }
  window.ABD_styles = { slots, pickPiece, svg, register, editPiece, get selPiece() { return selP; }, list: () => LIST.map((x) => x[0]), get style() { return pcs().style; }, replaces: () => { syncDefs(); return anyStyle() && pcs().replace; }, any: () => syncDefs() || anyStyle() || layers().some((l) => !l.hide && l.seg && l.seg !== 'none'),
    // for the maker: the library, a preview of a design on a real piece, and putting it to use
    lib: () => LIB, CAN,
    save: (def) => { LIB[def.id] = def; keepLib(); register(def); if (S.pcd && S.pcd[def.id]) { S.pcd = { ...S.pcd, [def.id]: def }; } libKey = ''; refresh(); },
    remove: (id) => { delete LIB[id]; keepLib(); if (!(S.pcd && S.pcd[id])) { delete ST['u:' + id]; relist(); } libKey = ''; refresh(); },
    useFor: (kind, k) => assign(kind, k), get picked() { return selP; },
    preview: (def, w, h) => { register({ ...def, id: '__tmp' }); const G = ABD_pieces.geo(816, 1056);
      const pc = def.kind === 'corner' ? G.find((p) => p.id === 'tl') : (G.find((p) => p.kind === 'seg' && p.side === 'top' && p.k === Math.min(1, p.n - 1)) || G.find((p) => p.kind === 'seg'));
      const vb = boxOf(pc); if (def.kind !== 'corner') { const ex = vb[2] * 0.6; vb[0] -= ex; vb[2] += 2 * ex; }
      const others = def.kind === 'corner' ? '' : G.filter((p) => p.kind === 'seg' && p.side === 'top' && p !== pc).map((p) => ST['u:__tmp'].draw(p)).join('');
      return svgOf(vb, `<rect x="-9999" y="-9999" width="29999" height="29999" fill="#fff"/><g opacity=".35">${others}</g>` + ST['u:__tmp'].draw(pc), w, h); }, styleOf, piece, names: () => Object.fromEntries(LIST),
    use: (k) => { if (k !== 'none' && !ST[k]) return false; setP({ style: k }); return true; } };
})();
