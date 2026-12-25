/* ABDCraft shape plugins, set 1: flower, leafy tree (fractal), Christmas tree, snowflake, snow crystal (grown), wreath.
   Each shape = base(o, x): the construction geometry (hidden; all randomness comes from the Mix seed, so the same
   settings always give the same picture) + parts: layers drawn bottom → top, each on/off with its own colour.
   x: o (slider values) · r() seeded random · j(k) = random ± k scaled by Randomness · geo (what base made)
      F(d, c) filled shape · L(d, c, lw) line · L2/F2 details on top (white in one ink) · D(x, y, r, c) dot · shine(d)
      colOf(part) · mode ('colour' | 'bw' | 'one') · w (line weight) · uid (unique id for clips) */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, starPts, hollyLeaf, dk } = ABD_geo.lib;
  const RAD = Math.PI / 180;
  const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const at = (x, y, a, s) => `<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(a)})">${s}</g>`;
  const ngon = (cx, cy, r, n, a0 = -Math.PI / 2) => poly(Array.from({ length: n }, (_, i) => pol(cx, cy, r, a0 + i * 2 * Math.PI / n)), true);
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
  const ell = (cx, cy, rx, ry) => `M${P(cx - rx, cy)}a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(2 * rx)} 0a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(-2 * rx)} 0Z`;
  const leafD = (Lg, W) => `M0 0Q${r2(Lg * 0.45)} ${r2(-W)} ${r2(Lg)} 0Q${r2(Lg * 0.45)} ${r2(W)} 0 0Z`;
  const quad = (a, c, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  // a band along a centre line, tapering from width w0 to w1
  function ribbon(pts, w0, w1) { const A = [], B = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, hw = (w0 + (w1 - w0) * i / (pts.length - 1)) / 2;
      A.push([p[0] - dy / n * hw, p[1] + dx / n * hw]); B.push([p[0] + dy / n * hw, p[1] - dx / n * hw]); }); return poly([...A, ...B.reverse()], true); }
  // a leafy clump: sharp tips joined by curved scoops (the jagged foliage look)
  function clump(cx, cy, R, n, jag, r) { const tips = Array.from({ length: n }, (_, k) => { const a = (k + r() * 0.4) * 2 * Math.PI / n; return pol(cx, cy, R * (0.85 + 0.3 * r()), a); });
    let d = `M${P(tips[0][0], tips[0][1])}`; for (let k = 0; k < n; k++) { const a = tips[k], b = tips[(k + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ci = [cx + (m[0] - cx) * (1 - jag), cy + (m[1] - cy) * (1 - jag)];
      d += `Q${P(ci[0], ci[1])} ${P(b[0], b[1])}`; } return d + 'Z'; }
  const bow = (x, cx, cy, s, c) => x.F(`M${P(cx, cy)}C${P(cx - s * 1.1, cy - s * 0.9)} ${P(cx - s * 1.6, cy + s * 0.1)} ${P(cx - s * 1.1, cy + s * 0.45)}C${P(cx - s * 0.7, cy + s * 0.75)} ${P(cx - s * 0.25, cy + s * 0.25)} ${P(cx, cy)}Z`, c)
    + x.F(`M${P(cx, cy)}C${P(cx + s * 1.1, cy - s * 0.9)} ${P(cx + s * 1.6, cy + s * 0.1)} ${P(cx + s * 1.1, cy + s * 0.45)}C${P(cx + s * 0.7, cy + s * 0.75)} ${P(cx + s * 0.25, cy + s * 0.25)} ${P(cx, cy)}Z`, c)
    + x.F(poly([[cx - s * 0.1, cy], [cx - s * 0.6, cy + s * 1.5], [cx - s * 0.3, cy + s * 1.35], [cx - s * 0.15, cy + s * 1.6]], true), c) + x.F(poly([[cx + s * 0.1, cy], [cx + s * 0.6, cy + s * 1.5], [cx + s * 0.3, cy + s * 1.35], [cx + s * 0.15, cy + s * 1.6]], true), c) + x.D(cx, cy, s * 0.28, c);
  const list = (c) => [].concat(c);

  // garden colourways for the flower: [name, outer petals, inner petals, centre, seeds]
  const FCOL = [['pink', '#e8457a', '#f7a8c4', '#f2b705', '#7a4a10'], ['red', '#d32f2f', '#ff8a80', '#ffd54f', '#5d2a0a'], ['yellow', '#fbc02d', '#fff59d', '#e65100', '#4e2a00'],
    ['purple', '#7e57c2', '#d1c4e9', '#ffeb3b', '#5d3a00'], ['blue', '#3f7be0', '#a9c7ff', '#fff176', '#3e2723'], ['white', '#fafafa', '#eeeeee', '#fbc02d', '#8d5a00'],
    ['orange', '#fb8c00', '#ffcc80', '#6d4c41', '#2e1806'], ['lilac', '#c39bd3', '#f3e5f5', '#f9a825', '#6d4c41'], ['coral', '#ff7061', '#ffc1b8', '#ffe082', '#7a4a10']];
  // leaf outlines along +x, length Lg, half-width W: 1 plain, 2 toothed, 3 long, 4 round, 5 lobed
  function leafShape(k, Lg, W) { if (k >= 6 && ABD_geo.leafKit) return ABD_geo.leafKit.sprig(k - 5, Lg);   // 6–9: small compound leaves from the Leaf maker (pinnate, fern, feathery, trifoliate)
    if (k === 3) return leafD(Lg * 1.1, W * 0.55); if (k === 4) return `M0 0C${P(Lg * 0.05, -W * 1.7)} ${P(Lg, -W * 1.5)} ${P(Lg, 0)}C${P(Lg, W * 1.5)} ${P(Lg * 0.05, W * 1.7)} 0 0Z`;
    if (k === 2 || k === 5) { const A = [], B = [], n = k === 2 ? 14 : 40; for (let i = 0; i <= n; i++) { const t = i / n, base = W * 1.05 * Math.pow(Math.sin(Math.PI * Math.min(t, 0.999)), 0.8),
        hw = k === 2 ? base * (i % 2 ? 0.8 : 1.08) : base * (0.7 + 0.35 * Math.abs(Math.cos(t * Math.PI * 3.5))); A.push([Lg * t, -hw]); B.push([Lg * t, hw]); } return poly([...A, ...B.reverse()], true); }
    return leafD(Lg, W); }

  // ================================================================ FLOWER: stem → leaves → outer petals → petal lines → inner petals → centre → seeds
  function petalD(shape, Lg, W) {
    if (shape === 4) { const A = [], B = []; for (let i = 0; i <= 28; i++) { const t = i / 28, hw = W * Math.pow(Math.sin(Math.PI * t), 0.7) * (1 + 0.14 * Math.sin(t * Math.PI * 9)); A.push([Lg * t, -hw]); B.push([Lg * t, hw]); } return poly([...A, ...B.reverse()], true); }
    if (shape === 1) return `M0 0C${P(Lg * 0.3, -W * 1.2)} ${P(Lg * 0.75, -W * 0.7)} ${P(Lg, 0)}C${P(Lg * 0.75, W * 0.7)} ${P(Lg * 0.3, W * 1.2)} 0 0Z`;
    if (shape === 2) return `M0 0C${P(Lg * 0.15, -W * 1.2)} ${P(Lg * 1.02, -W * 1.3)} ${P(Lg * 0.97, -W * 0.28)}Q${P(Lg * 0.84, 0)} ${P(Lg * 0.97, W * 0.28)}C${P(Lg * 1.02, W * 1.3)} ${P(Lg * 0.15, W * 1.2)} 0 0Z`;
    return `M0 0C${P(Lg * 0.1, -W * 1.1)} ${P(Lg * 0.95, -W * 1.15)} ${P(Lg, 0)}C${P(Lg * 0.95, W * 1.15)} ${P(Lg * 0.1, W * 1.1)} 0 0Z`;
  }
  ABD_geo.addShape('flower', { l: 'Flower', tip: 'Stacked from the stem up: stem, leaves, outer petals, inner petals, centre and seeds', mainPart: 'outer',
    pal: { stem: '#3f8f3a', leaves: '#4caf50', outer: '#e8457a', veins: '#b8325f', inner: '#f7a8c4', core: '#f2b705', seeds: '#7a4a10' },
    s: [['petals', 'Petals', 3, 8, 18, 'Petals in each ring', 1], ['shape', 'Petal shape', 0, 0, 4, 'Round, pointed, heart (notched), thin (daisy), frilled', 1], ['size', 'Flower size', 30, 52, 72, 'How big the flower head is'],
      ['wide', 'Petal width', 20, 60, 100, 'How wide the petals are'], ['inner', 'Inner ring', 0, 60, 90, 'Inner petals, in % of the outer (0 = none)'], ['core', 'Centre', 0, 14, 30, 'The centre’s size'],
      ['seeds', 'Seeds', 0, 24, 80, 'Seeds in the centre (a sunflower spiral)', 1], ['turn', 'Turn', -45, 0, 45, 'Turn the petals'], ['stem', 'Stem', 0, 1, 1, 'A stem (0: just the flower head)', 1],
      ['bend', 'Stem bend', -40, 12, 40, 'How much the stem curves'], ['leaves', 'Leaves', 0, 2, 6, 'Leaves on the stem', 1], ['leaf', 'Leaf size', 20, 34, 50, 'How long the leaves are'],
      ['hue', 'Colours', 0, 0, FCOL.length, '0 = by the seed; 1–' + FCOL.length + ': ' + FCOL.map((c) => c[0]).join(', '), 1], ['lshape', 'Leaf shape', 0, 0, 9, '0 = by the seed (1–5); 1 plain, 2 toothed, 3 long, 4 round, 5 lobed, 6 pinnate (rose-like), 7 fern, 8 feathery (cosmos-like), 9 trifoliate (clover-like)', 1],
      ['vary', 'Variety', 0, 60, 100, 'How far the seed may change the petal shape and count, inner ring, leaves and stem bend (only the sliders you left at 0)']],
    base(o0, x) { const V = (o0.vary || 0) / 100, p0 = x.pos || {}, cw = FCOL[Math.min(FCOL.length, o0.hue || 1 + Math.floor(x.rs() * FCOL.length)) - 1];
      x.note('colours', cw[0], o0.hue ? 'slider' : 'slider 0 → by the seed: 1 + ⌊r × ' + FCOL.length + '⌋');
      const o = { ...o0 }; if (!p0.shape && V) { o.shape = Math.floor(x.rs() * 5); x.note('shape', o.shape, 'slider 0 → by the seed: ⌊r × 5⌋ (round, pointed, heart, thin, frilled)'); }
      const nv = (k, add, int, lo, hi) => { if (p0[k] || !V) return; const r = x.rs(); o[k] = Math.max(lo, Math.min(hi, (int ? Math.round : (q) => q)(o0[k] + (2 * r - 1) * add * V))); x.note(k, o[k], o0[k] + ' + (2r − 1) × ' + add + ' × ' + V + ', r = ' + r.toFixed(4)); };
      nv('petals', 5, 1, 3, 18); nv('inner', 40, 0, 0, 90); nv('leaves', 2.5, 1, 0, 6); nv('bend', 25, 0, -40, 40); nv('wide', 25, 0, 20, 100); nv('core', 6, 0, 0, 30);
      o.lshape = o0.lshape || 1 + Math.floor(x.rs() * 5); x.note('leaf shape', o.lshape, o0.lshape ? 'slider' : 'slider 0 → by the seed: 1 + ⌊r × 5⌋'); x.o = o;
      const st = o.stem >= 1, R = o.size * (st ? 0.85 : 1.3), hx = st ? 100 + o.bend * 0.4 : 100, hy = st ? 74 : 100, k = R / 44, wf = o.shape === 3 ? 0.32 : 1;
      const ring = (len, off) => Array.from({ length: o.petals }, (_, i) => { const ln = len * (1 + x.j(0.18)); return { a: -90 + o.turn + off + i * 360 / o.petals + x.j(360 / o.petals * 0.25), len: ln, wd: ln * o.wide / 100 * 0.5 * wf * (1 + x.j(0.15)) }; });
      return { pal: { outer: cw[1], veins: dk(cw[1]), inner: cw[2], core: cw[3], seeds: cw[4] }, st, R, hx, hy, k, stem: st ? quad([100, 195], [100 + o.bend * 1.2, 140], [hx, hy]) : [], outer: ring(R, 0), inner: o.inner > 1 ? ring(R * o.inner / 100, 180 / o.petals) : [], cr: o.core * R / 52 }; },
    parts: [
      { id: 'stem', l: 'Stem', tip: 'The stem (the bottom layer)', draw: (x, c) => (x.geo.st ? x.F(ribbon(x.geo.stem, 8 * x.geo.k, 4.5 * x.geo.k), c) : '') },
      { id: 'leaves', l: 'Leaves', tip: 'Leaves on the stem', draw: (x, c) => { const g = x.geo, o = x.o; if (!g.st) return ''; let s = '';
        for (let i = 0; i < o.leaves; i++) { const t = 0.12 + 0.6 * (i + 0.5) / o.leaves, p = g.stem[Math.round(t * (g.stem.length - 1))], side = i % 2 ? 1 : -1, Lg = o.leaf * g.k * 1.2 * (1 + x.j(0.2));
          s += at(p[0], p[1], (side > 0 ? -30 : -150) + x.j(20), x.F(leafShape(o.lshape, Lg, Lg * 0.3), c) + x.L2(`M3 0L${r2(Lg * 0.85)} 0`, dk(c), x.w * 0.5)); } return s; } },
      { id: 'outer', l: 'Outer petals', tip: 'The back ring of petals', draw: (x, c) => x.geo.outer.map((p) => at(x.geo.hx, x.geo.hy, p.a, x.F(petalD(x.o.shape, p.len, p.wd), c))).join('') },
      { id: 'veins', l: 'Petal lines', tip: 'A line down each outer petal', draw: (x, c) => x.geo.outer.map((p) => at(x.geo.hx, x.geo.hy, p.a, x.L2(`M${r2(p.len * 0.2)} 0L${r2(p.len * 0.78)} 0`, c, x.w * 0.5))).join('') },
      { id: 'inner', l: 'Inner petals', tip: 'The front ring of petals', draw: (x, c) => x.geo.inner.map((p) => at(x.geo.hx, x.geo.hy, p.a, x.F(petalD(x.o.shape, p.len, p.wd), c))).join('') },
      { id: 'core', l: 'Centre', tip: 'The centre', draw: (x, c) => { const g = x.geo; return g.cr > 0.5 ? x.D(g.hx, g.hy, g.cr, c) + x.shine(circ(g.hx - g.cr * 0.35, g.hy - g.cr * 0.35, g.cr * 0.25)) : ''; } },
      { id: 'seeds', l: 'Seeds', tip: 'Seeds in a sunflower (golden-angle) spiral', draw: (x, c) => { const g = x.geo, n = x.o.seeds; if (g.cr < 3 || !n) return ''; let s = '';
        for (let k = 0; k < n; k++) { const rr = g.cr * 0.84 * Math.sqrt((k + 0.5) / n), a = k * 2.39996; s += x.F2(circ(g.hx + rr * Math.cos(a), g.hy + rr * Math.sin(a), Math.max(0.5, g.cr * 0.075)), c); } return s; } },
    ] });

  // ================================================================ LEAFY TREE (fractal): back leaves → trunk and branches → bark → leaves → sunlit leaves
  ABD_geo.addShape('leafy', { l: 'Leafy tree (fractal)', tip: 'A trunk that splits into branches that split again; a crown of leaf clumps in three greens', mainPart: 'leaves',
    pal: { back: '#2e7d32', trunk: '#8d5a2b', bark: '#5d3a1a', leaves: '#66bb2a', light: '#a5e04a' },
    s: [['depth', 'Splits', 1, 4, 6, 'How many times the branches split (the fractal depth)', 1], ['split', 'Branches', 2, 2, 4, 'Branches at each split', 1], ['spread', 'Spread', 10, 32, 70, 'The angle between branches'],
      ['ratio', 'Shrink', 50, 72, 90, 'Each branch’s length, in % of the one before'], ['trunk', 'Trunk', 20, 34, 55, 'Trunk height'], ['girth', 'Girth', 5, 13, 24, 'Trunk thickness'],
      ['crown', 'Crown', 0, 1, 1, 'Leaves (0: a bare winter tree)', 1], ['leaf', 'Clump size', 30, 60, 100, 'How big the leaf clumps are'], ['jag', 'Jagged', 0, 45, 80, 'How spiky the clumps are'],
      ['lean', 'Lean', -20, 0, 20, 'Lean the tree'], ['reach', 'Reach up', 0, 22, 60, 'How much the branches turn up towards the light (rounder or wider crowns)'], ['fill', 'Fullness', 0, 60, 150, 'Extra clumps filling the crown']],
    base(o, x) { const segs = [], tips = [];
      const grow = (p, ang, len, wd, d) => { const e = [p[0] + len * Math.cos(ang * RAD), p[1] + len * Math.sin(ang * RAD)], bend = x.j(len * 0.25) + len * 0.08 * (x.r() - 0.5);
        const c = [(p[0] + e[0]) / 2 - Math.sin(ang * RAD) * bend, (p[1] + e[1]) / 2 + Math.cos(ang * RAD) * bend]; segs.push({ p, c, e, w0: wd, w1: wd * 0.68, d }); tips.push({ e, d, len });
        if (d >= o.depth) return; const n = Math.max(2, o.split + (d && x.r() < 0.3 ? 1 : 0) - (d > 1 && x.r() < 0.15 ? 1 : 0));
        for (let i = 0; i < n; i++) { const f = i / (n - 1) - 0.5; let a = ang + f * 2 * o.spread * (0.7 + 0.6 * x.r()) + x.j(o.spread * 0.6);
          a += (-90 - a) * o.reach / 100;   // branches bend back towards the light: a rounder crown
          grow(e, a, len * o.ratio / 100 * (0.7 + 0.6 * x.r()), wd * 0.68, d + 1); } };
      grow([0, 0], -90 + o.lean + (x.r() - 0.5) * 8, o.trunk, o.girth, 0);
      const R0 = o.leaf / 100 * o.trunk * 0.55, outer = tips.filter((t) => t.d >= Math.max(1, o.depth - 2)), cl = o.crown >= 1 ? outer.map((t) => ({ x: t.e[0], y: t.e[1], R: R0 * (t.d >= o.depth ? 1 : 0.8) * (0.8 + 0.4 * x.r()) })) : [];
      if (cl.length) { const mx = cl.reduce((s, c) => s + c.x, 0) / cl.length, my = cl.reduce((s, c) => s + c.y, 0) / cl.length;   // fill the crown between the tips
        for (let k = Math.round(cl.length * o.fill / 100); k > 0; k--) { const c = cl[Math.floor(x.r() * outer.length)], f = 0.25 + 0.6 * x.r(); cl.push({ x: mx + (c.x - mx) * f, y: my + (c.y - my) * f, R: R0 * (0.8 + 0.4 * x.r()) }); }
        cl.sort((a, b) => a.y - b.y); }
      // fit everything into the 200 square, standing on the ground line
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = 0; segs.forEach((s) => [s.p, s.e].forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); }));
      cl.forEach((c) => { x0 = Math.min(x0, c.x - c.R * 1.3); x1 = Math.max(x1, c.x + c.R * 1.3); y0 = Math.min(y0, c.y - c.R * 1.3); });
      const k = Math.min(184 / (x1 - x0), 186 / (y1 - y0)), ox = 100 - (x0 + x1) / 2 * k, oy = 195, T = (q) => [ox + q[0] * k, oy + q[1] * k];
      return { k, segs: segs.map((s) => ({ ...s, p: T(s.p), c: T(s.c), e: T(s.e), w0: s.w0 * k, w1: s.w1 * k })), cl: cl.map((c) => ({ x: ox + c.x * k, y: oy + c.y * k, R: c.R * k })) }; },
    parts: [
      { id: 'back', l: 'Back leaves', tip: 'The shaded leaves behind the branches', draw: (x, c) => x.geo.cl.map((q) => x.F(clump(q.x + x.j(3), q.y + q.R * 0.3, q.R * 1.25, 9, x.o.jag / 100, x.r), c)).join('') },
      { id: 'trunk', l: 'Trunk and branches', tip: 'The trunk and every branch (the fractal)', draw: (x, c) => x.F(x.geo.segs.map((s) => ribbon(quad(s.p, s.c, s.e, 10), s.w0, s.w1)).join(''), c) },
      { id: 'bark', l: 'Bark lines', tip: 'Grain lines on the trunk and big branches', draw: (x, c) => x.geo.segs.filter((s) => s.d <= 1).map((s) => [-0.22, 0.18].map((f) => { const dx = s.e[0] - s.p[0], dy = s.e[1] - s.p[1], n = Math.hypot(dx, dy) || 1, ox = -dy / n * s.w0 * f, oy = dx / n * s.w0 * f;
        return x.L2(`M${P(s.p[0] + ox, s.p[1] + oy)}Q${P(s.c[0] + ox * 0.8, s.c[1] + oy * 0.8)} ${P(s.e[0] + ox * 0.6, s.e[1] + oy * 0.6)}`, c, x.w * 0.45); }).join('')).join('') },
      { id: 'leaves', l: 'Leaves', tip: 'The main leaf clumps', draw: (x, c) => x.geo.cl.map((q) => x.F(clump(q.x, q.y, q.R, 10, x.o.jag / 100, x.r), c)).join('') },
      { id: 'light', l: 'Sunlit leaves', tip: 'Light catching the top of each clump (colour only: outlines would crowd)', colourOnly: true, draw: (x, c) => x.geo.cl.map((q) => x.F(clump(q.x - q.R * 0.22, q.y - q.R * 0.3, q.R * 0.55, 8, x.o.jag / 100, x.r), c)).join('') },
    ] });

  // ================================================================ CHRISTMAS TREE: trunk → pot → branches → snow → garland → lights → baubles → topper
  function tierD(q, o, st) { const h = q.base - q.apex, rs = [];
    if (st === 3) for (let s = 1; s <= 3; s++) { const f = s / 3; rs.push([100 + q.hw * f, q.apex + h * f]); if (s < 3) rs.push([100 + q.hw * f * 0.72, q.apex + h * f + h * 0.04]); } else rs.push([100 + q.hw, q.base]);
    let d = `M${P(100, q.apex)}` + rs.map((p) => `L${P(p[0], p[1])}`).join('');
    if (o.jag > 0) { const m = o.jag * 2; for (let k = 1; k <= m; k++) d += `L${P(100 + q.hw - 2 * q.hw * k / m, q.base - (k % 2 ? h * 0.1 : 0) + q.dr * 0.6 * Math.sin(Math.PI * k / m))}`; }
    else { const nb = st === 2 ? Math.max(3, Math.round(q.hw / 16)) : 2; for (let k = 0; k < nb; k++) { const a = 100 + q.hw - 2 * q.hw * k / nb, b = 100 + q.hw - 2 * q.hw * (k + 1) / nb; d += `Q${P((a + b) / 2, q.base + (st === 2 ? Math.max(6, q.dr) : q.dr))} ${P(b, k === nb - 1 ? q.base : q.base - q.dr * 0.25)}`; } }
    return d + rs.slice(0, -1).reverse().map((p) => `L${P(200 - p[0], p[1])}`).join('') + 'Z'; }
  ABD_geo.addShape('tree', { l: 'Christmas tree', tip: 'Stacked: trunk, pot, branches, snow, garland, lights, baubles and a topper', mainPart: 'body',
    pal: { trunk: '#7a4a24', pot: '#b5432f', body: '#1f7a3a', snow: '#ffffff', garland: '#e8b923', lights: ['#ffe066', '#ff6b6b', '#74c0fc', '#8ce99a'], balls: ['#d62828', '#f2b705', '#2a6fdb', '#e86fb0'], top: '#f2b705' },
    s: [['style', 'Style', 0, 0, 4, 'Tiers, one cone, rounded, pine (notched), spiral', 1], ['tiers', 'Tiers', 1, 3, 6, 'Layers of branches', 1], ['wide', 'Width', 40, 72, 100, 'How wide, in % of its height'],
      ['droop', 'Droop', 0, 40, 100, 'How much each tier’s edge hangs down'], ['jag', 'Points', 0, 0, 12, 'Points along each tier’s edge (0: smooth)', 1], ['garland', 'Garland', 0, 1, 2, 'Garland swags on each tier (0 none)', 1],
      ['lights', 'Lights', 0, 0, 40, 'Little lights', 1], ['balls', 'Baubles', 0, 9, 30, 'Baubles', 1], ['top', 'Topper', 0, 1, 3, 'None, a star, a sparkle star, a bow', 1],
      ['trunk', 'Trunk', 0, 12, 24, 'Trunk size (0 none)'], ['pot', 'Pot', 0, 0, 1, 'A pot under it', 1]],
    base(o, x) { const t = o.tiers, yt = 36, yb = o.pot >= 1 ? 156 : 166, Ht = yb - yt, Wm = 176 * o.wide / 100, T = [];
      for (let i = 0; i < t; i++) T.push({ apex: yt + i * Ht / t * 0.78 + (i ? x.j(4) : 0), base: yt + (i + 1) * Ht / t, hw: Wm / 2 * (0.4 + 0.6 * (i + 1) / t) * (1 + x.j(0.08)), dr: o.droop / 100 * 16 * (1 + x.j(0.3)) });
      const cone = o.style === 1 || o.style === 4; return { yt, yb, Wm, T, body: cone ? [{ apex: yt, base: yb, hw: Wm / 2, dr: o.droop / 100 * 10 }] : T }; },
    parts: [
      { id: 'trunk', l: 'Trunk', tip: 'The trunk', draw: (x, c) => { const o = x.o, g = x.geo, tw = o.trunk * 1.4; return o.trunk > 1 ? x.F(rect(100 - tw / 2, g.yb - 4, tw, o.pot >= 1 ? 14 : o.trunk + 8), c) : ''; } },
      { id: 'pot', l: 'Pot', tip: 'The pot or tub', draw: (x, c) => { const yb = x.geo.yb; return x.o.pot >= 1 ? x.F(poly([[74, yb + 9], [126, yb + 9], [119, 195], [81, 195]], true), c) + x.F(rect(69, yb + 4, 62, 9), c) : ''; } },
      { id: 'body', l: 'Branches', tip: 'The green tiers', draw: (x, c) => x.geo.body.map((q) => x.F(tierD(q, x.o, x.o.style), c)).join('') },
      { id: 'snow', l: 'Snow', tip: 'Snow resting on each tier (off at first: tick it)', off: true, draw: (x, c) => x.geo.body.map((q) => { const h = q.base - q.apex, f = 0.3, y = q.apex + h * f, xr = 100 + q.hw * f; let d = `M${P(100, q.apex)}L${P(xr, y)}`;
        for (let k = 0; k < 3; k++) { const a = xr - 2 * q.hw * f * k / 3, b = xr - 2 * q.hw * f * (k + 1) / 3; d += `Q${P((a + b) / 2, y + 5 + x.j(3))} ${P(b, y + x.j(1.5))}`; } return x.F(d + 'Z', c); }).join('') },
      { id: 'garland', l: 'Garland', tip: 'Garland swags (a spiral on the spiral style)', draw: (x, c) => { const o = x.o, g = x.geo; let s = '';
        if (o.style === 4) { const n = o.tiers * 2, H = g.yb - g.yt, hw = (y) => g.Wm / 2 * (y - g.yt) / H; for (let k = 0; k < n; k++) { const y0 = g.yt + H * (k + 0.6) / (n + 0.5), y1 = y0 + H / (n + 0.5) * 0.55; s += x.L2(`M${P(100 - hw(y0) * 0.92, y0)}Q${P(100, y0 + 10)} ${P(100 + hw(y1) * 0.92, y1)}`, c, x.w * 1.2); } return s; }
        if (o.garland < 1) return ''; g.T.forEach((q) => (o.garland >= 2 ? [0.45, 0.8] : [0.62]).forEach((f) => { const y = q.apex + (q.base - q.apex) * f, hx = q.hw * f * 0.92; s += x.L2(`M${P(100 - hx, y - 3)}Q${P(100, y + 10 + x.j(4))} ${P(100 + hx, y - 3)}`, c, x.w * 1.1); })); return s; } },
      { id: 'lights', l: 'Lights', tip: 'Little lights (in colour they glow)', draw: (x, c) => { const g = x.geo, cs = list(c); let s = ''; for (let k = 0; k < x.o.lights; k++) { const q = g.T[Math.floor(x.r() * g.T.length)], fy = 0.3 + 0.62 * x.r(), y = q.apex + (q.base - q.apex) * fy, xx = 100 + (x.r() * 2 - 1) * q.hw * fy * 0.8, cc = cs[k % cs.length];
        s += (x.mode === 'colour' ? `<circle cx="${r2(xx)}" cy="${r2(y)}" r="4.2" fill="${cc}" fill-opacity=".3"/>` : '') + x.D(xx, y, 1.9, cc); } return s; } },
      { id: 'balls', l: 'Baubles', tip: 'Baubles on the branches', draw: (x, c) => { const g = x.geo, cs = list(c); let s = ''; for (let k = 0; k < x.o.balls; k++) { const q = g.T[Math.floor(x.r() * g.T.length)], fy = 0.4 + 0.52 * x.r(), y = q.apex + (q.base - q.apex) * fy, xx = 100 + (x.r() * 2 - 1) * q.hw * fy * 0.75, rr = 4.6 * (1 + x.j(0.3));
        s += x.D(xx, y, rr, cs[k % cs.length]) + x.shine(circ(xx - rr * 0.3, y - rr * 0.3, rr * 0.28)); } return s; } },
      { id: 'top', l: 'Topper', tip: 'The star or bow on top', draw: (x, c) => { const yt = x.geo.yt, t = x.o.top; return t === 1 ? x.F(poly(starPts(100, yt - 5, 16, 7, 5), true), c) : t === 2 ? x.F(poly(starPts(100, yt - 5, 18, 4.5, 8), true), c) : t === 3 ? bow(x, 100, yt - 2, 11, c) : ''; } },
    ] });

  // ================================================================ SNOWFLAKE (drawn): crystal → arms → branches → plates → tips → sparkles
  ABD_geo.addShape('snow', { l: 'Snowflake', tip: 'Arms with side branches, plates and tips round a crystal; Style, Randomness and Mix make each one different', mainPart: 'arms',
    pal: { crystal: '#d6ecfb', arms: '#2f7fc1', branches: null, plates: '#9fd0f5', tips: null, sparkle: '#7fb8e6' },
    s: [['n', 'Arms', 4, 6, 12, 'Arms', 1], ['style', 'Style', 0, 0, 4, 'Fern (twigs on the branches), plates, stellar, needle (plain arms), mixed', 1], ['len', 'Arm length', 40, 82, 92, 'How long the arms are'],
      ['br', 'Branches', 0, 3, 7, 'Side branches on each arm', 1], ['ang', 'Branch angle', 25, 58, 80, 'Angle of the branches, in degrees'], ['blen', 'Branch length', 20, 55, 95, 'How long the branches are, in % of the room left'],
      ['crys', 'Crystal', 0, 16, 42, 'The crystal plate in the middle (0 none)'], ['plate', 'Plates', 0, 40, 100, 'Size of the little plates on the arms'], ['tips', 'Tips', 0, 1, 3, 'Arm ends: plain, dots, diamonds, forks', 1],
      ['spark', 'Sparkles', 0, 1, 2, 'Dots or little stars between the arms (0 none)', 1], ['thick', 'Arm weight', 0, 30, 100, 'How heavy the arms are']],
    base(o, x) { const Lr = o.len, st = o.style, pick = () => (st === 4 ? Math.floor(x.r() * 4) : st), br = st === 3 ? 0 : o.br, items = [], plates = [];
      for (let i = 0; i < br; i++) { const a0 = Lr * (0.2 + 0.68 * (i + 1) / (br + 1)) * (1 + x.j(0.08)); items.push({ at: a0, len: (Lr - a0) * o.blen / 100 * (0.75 + 0.5 * x.r()) * (1 + x.j(0.3)), ang: o.ang + x.j(18), kind: pick() }); }
      if (st === 1 || st === 4) [0.38, 0.68].forEach((f) => { if (st === 1 || x.r() < 0.5) plates.push({ at: Lr * f * (1 + x.j(0.08)), size: 4 + o.plate / 100 * 12 * (1 + x.j(0.2)) }); });
      items.forEach((b) => { if (b.kind === 2) plates.push({ at: b.at, size: 3 + o.plate / 100 * 8 }); });
      return { Lr, items, plates, rot: Array.from({ length: o.n }, (_, i) => -90 + i * 360 / o.n + x.j(5)), sc: Array.from({ length: o.n }, () => 1 + x.j(0.06)) }; },
    parts: (() => { const arm = (x, body) => x.geo.rot.map((a, i) => `<g transform="translate(100 100) rotate(${r2(a)}) scale(${r2(x.geo.sc[i])})">${body(i)}</g>`).join('');
      return [
        { id: 'crystal', l: 'Crystal', tip: 'The plate in the middle', draw: (x, c) => (x.o.crys > 1 ? x.F(ngon(100, 100, x.o.crys, x.o.n), c) + x.L2(ngon(100, 100, x.o.crys * 0.55, x.o.n), dk(c), x.w * 0.6) : '') },
        { id: 'arms', l: 'Arms', tip: 'The main arms', draw: (x, c) => arm(x, () => x.L(`M0 0L${r2(x.geo.Lr)} 0`, c, x.w * (1 + x.o.thick / 35))) },
        { id: 'branches', l: 'Branches', tip: 'Side branches (and twigs on the fern style)', draw: (x, c) => arm(x, () => x.geo.items.map((b) => { const dx = b.len * Math.cos(b.ang * RAD), dy = b.len * Math.sin(b.ang * RAD);
          let d = `M${r2(b.at)} 0l${r2(dx)} ${r2(-dy)}M${r2(b.at)} 0l${r2(dx)} ${r2(dy)}`; if (b.kind === 0 && b.len > 10) [-1, 1].forEach((sg) => { d += `M${r2(b.at + dx * 0.55)} ${r2(sg * dy * 0.55)}l${r2(b.len * 0.32)} 0`; }); return x.L(d, c, x.w * 0.85); }).join('')) },
        { id: 'plates', l: 'Plates', tip: 'Little hexagon plates on the arms', draw: (x, c) => arm(x, () => x.geo.plates.map((p) => x.F(ngon(p.at, 0, p.size, 6, 0), c) + x.L2(`M${r2(p.at - p.size * 0.6)} 0L${r2(p.at + p.size * 0.6)} 0`, dk(c), x.w * 0.4)).join('')) },
        { id: 'tips', l: 'Tips', tip: 'The arm ends', draw: (x, c) => { const t = x.o.tips, L = x.geo.Lr; return t ? arm(x, () => (t === 1 ? x.D(L, 0, x.w * 1.7, c) : t === 2 ? x.F(poly([[L - 8, 0], [L - 2, -4.5], [L + 4, 0], [L - 2, 4.5]], true), c) : x.L(`M${r2(L - 10)} 0l8 -6M${r2(L - 10)} 0l8 6`, c, x.w * 0.8))) : ''; } },
        { id: 'sparkle', l: 'Sparkles', tip: 'Between the arms', draw: (x, c) => { const g = x.geo, o = x.o; if (!o.spark) return ''; return g.rot.map((a) => { const t = (a + 180 / o.n) * RAD, rr = g.Lr * 0.66 * (1 + x.j(0.1)), px = 100 + rr * Math.cos(t), py = 100 + rr * Math.sin(t);
          return o.spark === 1 ? x.D(px, py, 1.8 + x.w * 0.4, c) : x.F(poly(starPts(px, py, 6, 1.8, 4), true), c); }).join(''); } },
      ]; })() });

  // ================================================================ SNOW CRYSTAL (grown): a hex-grid growth rule, seeded. One cell grows by rules that only look at
  // the layout of each cell's six neighbours (the same under turning and mirroring), so whatever grows is six-fold symmetric.
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const LOOK = (() => { const norm = (v) => { let s = v.toString(2).padStart(6, '0'); const all = []; for (let i = 0; i < 6; i++) { all.push(parseInt(s, 2), parseInt([...s].reverse().join(''), 2)); s = s.slice(1) + s[0]; } return Math.min(...all); };
    const l = Array.from({ length: 64 }, (_, v) => norm(v)), d = [...new Set(l)].sort((a, b) => a - b); return l.map((v) => d.indexOf(v)); })();
  const grownMemo = new Map();
  function linksOf(x, c, lw) { const g = x.geo, idx = new Map(g.cells.map((cc, i) => [cc.join(','), i])); let d = '';
    g.cells.forEach(([q, s], i) => [[1, 0], [0, 1], [-1, 1]].forEach(([a, b]) => { const j = idx.get((q + a) + ',' + (s + b)); if (j != null) d += `M${P(g.pts[i][0], g.pts[i][1])}L${P(g.pts[j][0], g.pts[j][1])}`; }));
    return d ? x.L(d, c, lw) : x.D(100, 100, lw, c); }
  function grow(steps, seedR) { const key = steps + ':' + seedR.k; if (grownMemo.has(key)) return grownMemo.get(key); const r = seedR.r; let best = null;
    for (let tryN = 0; tryN < 60; tryN++) { const on = LOOK.map(() => r()), off = LOOK.map(() => r()); let cells = new Set(['0,0']);
      for (let i = 0; i < steps; i++) { const onB = on.map((p) => r() < p), offB = off.map((p) => r() < p), near = new Set(cells), next = new Set();
        cells.forEach((k) => { const [q, s] = k.split(',').map(Number); DIRS.forEach(([a, b]) => near.add((q + a) + ',' + (s + b))); });
        near.forEach((k) => { const [q, s] = k.split(',').map(Number); let m = 0; DIRS.forEach(([a, b], n) => { if (cells.has((q + a) + ',' + (s + b))) m |= 1 << n; }); const cls = LOOK[m];
          if (cells.has(k) ? !offB[cls] : onB[cls]) next.add(k); });
        cells = next; if (cells.size < 2 || cells.size > 4000) break; }
      const n = cells.size; if (n > 6 && n <= 4000 && (!best || n > best.size)) best = cells; if (best && best.size > steps * 4) break; }
    const out = [...(best || new Set(['0,0']))].map((k) => k.split(',').map(Number)); if (grownMemo.size > 200) grownMemo.clear(); grownMemo.set(key, out); return out; }
  ABD_geo.addShape('crystal', { l: 'Snow crystal (grown)', tip: 'Grown cell by cell on a hexagon grid from one seed by random rules (a cellular automaton): every Mix grows a different crystal', mainPart: 'cells',
    pal: { glow: '#d6ecfb', cells: '#2f7fc1', links: '#1b4f80' },
    s: [['grow', 'Growth', 6, 16, 30, 'Growth steps (bigger crystals)', 1], ['look', 'Look', 0, 0, 2, 'Hexagon cells, dots, or links (lines between cells)', 1], ['cell', 'Cell size', 50, 100, 115, 'Cell size, in % (gaps or touching)'],
      ['glow', 'Glow', 0, 0, 1, 'A soft hexagon behind', 1], ['seed', 'Mix', 1, 7, 999, 'Another crystal (each number grows its own)', 1]],
    base(o, x) { const seedR = { k: o.seed, r: ABD_geo.lib.rnd(o.seed * 104729 + 17) }, cells = grow(o.grow, seedR), S3 = Math.sqrt(3);
      const pts = cells.map(([q, s]) => [S3 * (q + s / 2), 1.5 * s]), far = Math.max(1, ...pts.map((p) => Math.hypot(p[0], p[1]))), u = 86 / (far + 1);
      return { u, cells, pts: pts.map((p) => [100 + p[0] * u, 100 + p[1] * u]), set: new Set(cells.map((c) => c.join(','))) }; },
    parts: [
      { id: 'glow', l: 'Glow', tip: 'A soft hexagon behind', draw: (x, c) => (x.o.glow ? x.F(ngon(100, 100, 94, 6, 0), c) : '') },
      { id: 'cells', l: 'Cells', tip: 'The grown cells', draw: (x, c) => { const g = x.geo, rr = g.u * x.o.cell / 100;
        if (x.o.look === 2) return linksOf(x, c, x.w * 1.4);
        return x.o.look === 1 ? x.F(g.pts.map((p) => circ(p[0], p[1], rr * 0.55)).join(''), c) : x.F(g.pts.map((p) => ngon(p[0], p[1], rr, 6, -Math.PI / 2)).join(''), c); } },
      { id: 'links', l: 'Links', tip: 'Lines between touching cells, over the cells (the Look “links” draws only these)', off: true, draw: (x, c) => linksOf(x, c, x.w * 0.7) },
    ] });

  // ================================================================ WREATH: ring → back leaves → front leaves → ribbon wrap → pine cones → berries → bow
  function wreathItem(x, p, c) { const o = x.o, Ll = o.thick * o.leaf / 100 * 1.5 * p.s, rot = p.a / RAD + 90 + p.tw;
    if (o.style === 1) { let s = ''; for (let q = -4; q <= 4; q++) s += at(p.x, p.y, rot + q * 13, x.L(`M0 0L${r2(Ll * (0.7 + 0.3 * Math.cos(q / 3)))} 0`, c, x.w * 0.6)); return s; }
    if (o.style === 2) return at(p.x, p.y, rot, x.F(hollyLeaf(Ll, Ll * 0.3, 4), c));
    if (o.style === 3) return x.F(circ(p.x, p.y, o.thick * 0.28 * p.s), c);
    return at(p.x, p.y, rot, x.F(leafD(Ll, Ll * 0.32), c)); }
  ABD_geo.addShape('wreath', { l: 'Wreath', tip: 'Stacked: ring, back leaves, front leaves, ribbon, pine cones, berries and a bow', mainPart: 'front',
    pal: { ring: '#5b3a1e', back: '#1b5530', front: '#2d7d46', wrap: '#c1121f', cones: '#8a5a2b', berries: '#c1121f', bow: '#c1121f' },
    s: [['style', 'Style', 0, 0, 3, 'Leaves, pine needles, holly, round puffs', 1], ['n', 'Bunches', 8, 22, 44, 'Leaves or bunches round each row', 1], ['rad', 'Size', 40, 62, 80, 'How big the ring is'],
      ['thick', 'Thickness', 10, 24, 36, 'How thick the ring is'], ['leaf', 'Leaf length', 40, 75, 110, 'How long the leaves are, in % of the thickness'], ['berries', 'Berries', 0, 8, 20, 'Berry clusters (0 none)', 1],
      ['cones', 'Pine cones', 0, 0, 8, 'Pine cones (0 none)', 1], ['wrap', 'Ribbon wrap', 0, 0, 10, 'Ribbon turns round the ring (0 none)', 1], ['bow', 'Bow', 0, 1, 2, 'None, at the bottom, at the top', 1]],
    base(o, x) { const R = o.rad, T = o.thick, rows = [-1, 1, 0].map((k) => Array.from({ length: o.n }, (_, i) => { const a = (i + (k === 0 ? 0.5 : 0)) * 2 * Math.PI / o.n + x.j(0.12), rr = R + k * T * 0.32 + x.j(T * 0.15);
      return { a, x: 100 + rr * Math.cos(a), y: 100 + rr * Math.sin(a), s: 1 + x.j(0.25), tw: k * 28 + x.j(25) }; })); return { R, T, back: [...rows[0], ...rows[1]], front: rows[2] }; },
    parts: [
      { id: 'ring', l: 'Ring', tip: 'The twig ring underneath', draw: (x, c) => x.F(circ(100, 100, x.geo.R + x.geo.T * 0.3) + circ(100, 100, x.geo.R - x.geo.T * 0.3), c, ' fill-rule="evenodd"') },
      { id: 'back', l: 'Back leaves', tip: 'The shaded outer and inner rows', draw: (x, c) => x.geo.back.map((p) => wreathItem(x, p, c)).join('') },
      { id: 'front', l: 'Front leaves', tip: 'The middle row on top', draw: (x, c) => x.geo.front.map((p) => wreathItem(x, p, c)).join('') },
      { id: 'wrap', l: 'Ribbon wrap', tip: 'A ribbon wound round the ring', draw: (x, c) => { const g = x.geo, n = x.o.wrap; let s = ''; for (let k = 0; k < n; k++) { const a = (k + 0.25) * 2 * Math.PI / n, ri = g.R - g.T * 0.5, ro = g.R + g.T * 0.5, bw = 0.09;
        s += x.F(poly([pol(100, 100, ri, a), pol(100, 100, ro, a + 0.22), pol(100, 100, ro, a + 0.22 + bw), pol(100, 100, ri, a + bw)], true), c); } return s; } },
      { id: 'cones', l: 'Pine cones', tip: 'Pine cones', draw: (x, c) => { const g = x.geo, n = x.o.cones; let s = ''; for (let k = 0; k < n; k++) { const a = (k + 0.6) * 2 * Math.PI / n + x.j(0.15), p = pol(100, 100, g.R + x.j(g.T * 0.2), a), rx = g.T * 0.36, ry = g.T * 0.22;
        let sc = ''; for (let q = -1; q <= 1; q++) { const xq = q * rx * 0.45; sc += `M${r2(xq - 3)} ${r2(-ry * 0.6)}L${r2(xq + 2)} 0L${r2(xq - 3)} ${r2(ry * 0.6)}`; } s += at(p[0], p[1], a / RAD + 90 + x.j(30), x.F(ell(0, 0, rx, ry), c) + x.L2(sc, dk(c), x.w * 0.45)); } return s; } },
      { id: 'berries', l: 'Berries', tip: 'Berry clusters', draw: (x, c) => { const g = x.geo, n = x.o.berries; let s = ''; for (let j = 0; j < n; j++) { const a = (j + 0.25) * 2 * Math.PI / n + x.j(0.2);
        [[0, 0], [5, -3], [4, 4]].forEach(([dx, dy]) => { const px = 100 + g.R * Math.cos(a) + dx, py = 100 + g.R * Math.sin(a) + dy, rr = 3.4 * (1 + x.j(0.2)); s += x.D(px, py, rr, c) + x.shine(circ(px - 1, py - 1, 1)); }); } return s; } },
      { id: 'bow', l: 'Bow', tip: 'A bow at the bottom or the top', draw: (x, c) => (x.o.bow ? bow(x, 100, x.o.bow === 2 ? 100 - x.geo.R : 100 + x.geo.R, 15, c) : '') },
    ] });
})();
