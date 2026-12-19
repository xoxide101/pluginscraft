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
  function svg(W, H) {
    const P = pcs(), sty = ST[P.style]; if (!sty || !window.ABD_pieces) return '';
    const sub = (F, a, b) => ({ ...F, P: (x, y) => F.P(a + x, y), L: b - a });
    const G = ABD_pieces.geo(W, H), J = ABD_pieces.set;
    const one = (pc) => { if (pc.kind !== 'corner') return sty.seg(pc);
      let o = sty.corner(pc); legs(pc).forEach((F, n) => { const end = F.L - F.H * 1.55; if (end > F.H) o += sty.seg({ ...pc, side: n ? 'left' : 'top' }, sub(F, 0, end), true); });
      return pc.fade ? fadeOver(pc, o) : o; };
    // segments first, corners on top (a fading corner lies over the segment it meets)
    return G.filter((p) => p.kind !== 'corner').map(one).join('') + G.filter((p) => p.kind === 'corner').map(one).join('') + (J.weld.on ? welds(G, J.weld) : '');
  }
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
  const LIST = [['none', 'None (classic lines)', 'The border’s own lines, as before'], ...Object.entries(ST).map(([k, s]) => [k, s.name, s.tip])];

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
  window.ABD_styles = { svg, list: () => LIST.map((x) => x[0]), get style() { return pcs().style; }, replaces: () => { const P = pcs(); return P.style !== 'none' && !!ST[P.style] && P.replace; },
    use: (k) => { if (k !== 'none' && !ST[k]) return false; setP({ style: k }); return true; } };
})();
