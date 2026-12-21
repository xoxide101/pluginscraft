/* ABDCraft shape plugins: occasions. Wreaths for Christmas, Easter, a wedding, sympathy (funeral, wake), autumn, spring
   and Valentine’s, and a decorated Easter egg.
   A wreath is a centre curve (round, heart or swag); bunches of greenery sit on it in three rows; flowers from the
   flower kinds (Plants & flowers) are placed on top in the occasion’s colours, all round or in clusters; then accents
   (berries, eggs, pearls, hearts, acorns…) and a bow. Every choice left at 0 is made by the scrambled seed stream
   (x.rs) and written into the maths (x.note). */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, dk } = ABD_geo.lib;
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const at = (x, y, a, s) => `<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(a)})">${s}</g>`;
  const leafD = (L, W) => `M0 0Q${r2(L * 0.45)} ${r2(-W)} ${r2(L)} 0Q${r2(L * 0.45)} ${r2(W)} 0 0Z`;
  const pick = (r, L) => L[Math.min(L.length - 1, Math.floor(r * L.length))];

  // ---------------------------------------------------------------- the centre curve: t from 0 to 1 → point and direction
  // 1 round (starts at the top, clockwise), 2 heart (starts at the dip), 3 swag (an open garland hanging from the top corners)
  function curve(shape, R) {
    if (shape === 2) { const k = R / 15.5; return (t) => { const u = t * TAU; return [100 + 16 * Math.pow(Math.sin(u), 3) * k, 104 - (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * k]; }; }
    if (shape === 3) return (t) => { const a = (200 - 220 * t) * RAD; return [100 - Math.cos(a) * R * 1.25, 50 + Math.sin(a) * R * 1.05]; };
    return (t) => pol(100, 100, R, t * TAU - Math.PI / 2);
  }
  const closedOf = (shape) => shape !== 3;
  // a point on the curve with its tangent angle and the normal (left of travel)
  function frame(C, t) { const p = C(t), q = C(t + 0.002), a = Math.atan2(q[1] - p[1], q[0] - p[0]); return { x: p[0], y: p[1], a, nx: -Math.sin(a), ny: Math.cos(a) }; }

  // ---------------------------------------------------------------- greenery: one bunch, drawn at the origin pointing along +x
  const GREEN_N = ['leaves', 'pine', 'eucalyptus', 'olive', 'ivy', 'oak'];
  function bunch(style, x, L, c) {
    if (style === 1) { let s = ''; for (let k = -3; k <= 3; k++) s += at(0, 0, k * 16 + x.j(6), x.F(leafD(L * (1 - Math.abs(k) * 0.07), L * 0.07), c)); return s; }   // pine: a fan of needles
    if (style === 2) { let s = x.L(`M0 0L${r2(L)} 0`, dk(c), x.w * 0.5); for (let k = 0; k < 4; k++) { const px = L * (0.2 + k * 0.22), side = k % 2 ? 1 : -1, rr = L * (0.2 - k * 0.025);   // eucalyptus: round coins on a twig
        s += x.F(circ(px, side * rr * 0.75, rr), c); } return s; }
    if (style === 3) { let s = ''; for (let k = -2; k <= 2; k++) s += at(0, 0, k * 18 + x.j(6), x.F(leafD(L * 1.05, L * 0.12), c)); return s; }   // olive: long thin leaves
    if (style === 4) { let s = ''; [[-30, 0.85], [0, 1], [30, 0.85]].forEach(([d, f]) => { const ivy = [], n = 50, r0 = L * 0.27 * f;   // ivy: three five-lobed leaves
      for (let i = 0; i < n; i++) { const th = i / n * TAU, rr = r0 * (0.72 + 0.28 * Math.pow(Math.abs(Math.cos(th * 2.5)), 0.6)); ivy.push([L * 0.62 * f + rr * Math.cos(th), rr * Math.sin(th)]); }
      s += at(0, 0, d + x.j(8), x.L(`M0 0L${r2(L * 0.4 * f)} 0`, dk(c), x.w * 0.4) + x.F(poly(ivy, true), c)); }); return s; }
    if (style === 5) { let s = ''; [-28, 0, 28].forEach((d) => { const A = [], B = [], n = 36;   // oak: lobed leaves
      for (let i = 0; i <= n; i++) { const t = i / n, hw = L * 0.2 * Math.pow(Math.sin(Math.PI * Math.min(t, 0.995)), 0.7) * (0.62 + 0.38 * Math.abs(Math.cos(t * Math.PI * 3.5))); A.push([L * t, -hw]); B.push([L * t, hw]); }
      s += at(0, 0, d + x.j(8), x.F(poly([...A, ...B.reverse()], true), c) + x.L2(`M2 0L${r2(L * 0.85)} 0`, dk(c), x.w * 0.35)); }); return s; }
    let s = ''; [-32, 0, 32].forEach((d) => { s += at(0, 0, d + x.j(8), x.F(leafD(L, L * 0.28), c) + x.L2(`M2 0L${r2(L * 0.85)} 0`, dk(c), x.w * 0.35)); }); return s;   // leaves
  }

  // ---------------------------------------------------------------- accents, drawn at (px, py)
  const ACC_N = ['berries', 'baubles', 'pine cones', 'eggs', 'pearls', 'hearts', 'acorns', 'butterflies'];
  const heartD = (s) => `M0 ${r2(s * 0.35)}C${P(-s * 1.1, -s * 0.35)} ${P(-s * 0.45, -s * 1.05)} 0 ${r2(-s * 0.4)}C${P(s * 0.45, -s * 1.05)} ${P(s * 1.1, -s * 0.35)} 0 ${r2(s * 0.35)}Z`;
  const eggD = (w, h) => { const pts = []; for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; pts.push([w * Math.cos(t) * (1 + 0.14 * Math.sin(t)), h * Math.sin(t)]); } return poly(pts, true); };
  function accent(kind, x, px, py, a, s, c) {
    if (kind === 0) { let o = ''; [[0, 0], [s * 0.9, -s * 0.5], [s * 0.7, s * 0.8]].forEach(([dx, dy]) => { o += x.D(px + dx, py + dy, s * 0.55, c) + x.shine(circ(px + dx - s * 0.18, py + dy - s * 0.18, s * 0.15)); }); return o; }
    if (kind === 1) return x.F(`M${P(px - s * 0.3, py - s * 1.25)}h${r2(s * 0.6)}v${r2(s * 0.4)}h${r2(-s * 0.6)}Z`, '#c9a227') + x.D(px, py, s, c) + x.shine(circ(px - s * 0.35, py - s * 0.35, s * 0.25));
    if (kind === 2) { let sc = ''; for (let q = -1; q <= 1; q++) sc += `M${r2(q * s * 0.5 - 2)} ${r2(-s * 0.4)}L${r2(q * s * 0.5 + 1.5)} 0L${r2(q * s * 0.5 - 2)} ${r2(s * 0.4)}`;
      return at(px, py, a / RAD + x.j(30), x.F(`M${P(-s * 1.2, 0)}A${r2(s * 1.2)} ${r2(s * 0.7)} 0 1 0 ${P(s * 1.2, 0)}A${r2(s * 1.2)} ${r2(s * 0.7)} 0 1 0 ${P(-s * 1.2, 0)}Z`, c) + x.L2(sc, dk(c), x.w * 0.4)); }
    if (kind === 3) { const pat = Math.floor(x.r() * 3), w = s * 0.8, h = s * 1.1; let d = '';
      if (pat === 0) d = x.L2(`M${P(-w, -h * 0.1)}L${P(w, -h * 0.1)}M${P(-w * 0.95, h * 0.3)}L${P(w * 0.95, h * 0.3)}`, '#ffffff', s * 0.18);
      else if (pat === 1) { let z = `M${P(-w, 0)}`; for (let i = 1; i <= 6; i++) z += `L${P(-w + i * w / 3, i % 2 ? -h * 0.18 : h * 0.1)}`; d = x.L2(z, '#ffffff', s * 0.14); }
      else for (const [dx, dy] of [[-0.4, -0.3], [0.35, -0.1], [-0.1, 0.35], [0.45, 0.45], [-0.5, 0.4]]) d += x.F2(circ(dx * w, dy * h, s * 0.13), '#ffffff');
      return at(px, py, a / RAD + 90 + x.j(25), x.F(eggD(w, h), c) + d + x.shine(circ(-w * 0.35, -h * 0.4, s * 0.18))); }
    if (kind === 4) { let o = ''; for (let i = 0; i < 4; i++) { const qx = px + Math.cos(a) * (i - 1.5) * s * 0.85, qy = py + Math.sin(a) * (i - 1.5) * s * 0.85; o += x.D(qx, qy, s * 0.38, c) + x.shine(circ(qx - s * 0.12, qy - s * 0.12, s * 0.12)); } return o; }
    if (kind === 5) return at(px, py, x.j(25), x.F(heartD(s * 1.15), c) + x.shine(circ(-s * 0.45, -s * 0.45, s * 0.18)));
    if (kind === 6) return at(px, py, a / RAD + 90 + x.j(30), x.F(`M${P(-s * 0.55, -s * 0.15)}Q${P(-s * 0.6, s * 1.05)} 0 ${r2(s * 1.15)}Q${P(s * 0.6, s * 1.05)} ${P(s * 0.55, -s * 0.15)}Z`, c)
      + x.F(`M${P(-s * 0.75, -s * 0.1)}Q${P(0, -s * 1.05)} ${P(s * 0.75, -s * 0.1)}Z`, dk(dk(c))) + x.L(`M0 ${r2(-s * 0.6)}l${r2(s * 0.12)} ${r2(-s * 0.4)}`, dk(dk(c)), x.w * 0.6));
    if (kind === 7) { const w = s * 0.9; return at(px, py, x.j(35), x.F(`M0 0C${P(-w * 1.4, -w * 1.6)} ${P(-w * 1.9, -w * 0.1)} 0 0C${P(-w * 1.6, w * 0.4)} ${P(-w * 0.9, w * 1.5)} 0 0Z`, c)
      + x.F(`M0 0C${P(w * 1.4, -w * 1.6)} ${P(w * 1.9, -w * 0.1)} 0 0C${P(w * 1.6, w * 0.4)} ${P(w * 0.9, w * 1.5)} 0 0Z`, c) + x.L(`M0 ${r2(-w * 0.55)}L0 ${r2(w * 0.6)}`, '#3a2a1a', x.w * 0.8)); }
    return '';
  }

  // ---------------------------------------------------------------- the bow: two loops, two notched tails and a knot, at (cx, cy)
  function bowSvg(x, cx, cy, s, c) {
    const loop = (sg) => x.F(`M${P(cx, cy)}C${P(cx + sg * s * 1.2, cy - s * 1.0)} ${P(cx + sg * s * 1.75, cy + s * 0.05)} ${P(cx + sg * s * 1.15, cy + s * 0.45)}C${P(cx + sg * s * 0.75, cy + s * 0.75)} ${P(cx + sg * s * 0.25, cy + s * 0.25)} ${P(cx, cy)}Z`, c);
    const tail = (sg) => x.F(poly([[cx + sg * s * 0.1, cy], [cx + sg * s * 0.85, cy + s * 1.75], [cx + sg * s * 0.5, cy + s * 1.55], [cx + sg * s * 0.35, cy + s * 1.85], [cx - sg * s * 0.15, cy + s * 0.1]], true), dk(c));
    return tail(-1) + tail(1) + loop(-1) + loop(1) + x.F(`M${P(cx - s * 0.28, cy - s * 0.3)}h${r2(s * 0.56)}v${r2(s * 0.6)}h${r2(-s * 0.56)}Z`, c) + x.shine(`M${P(cx - s * 1.3, cy - s * 0.1)}Q${P(cx - s * 1.0, cy - s * 0.7)} ${P(cx - s * 0.5, cy - s * 0.35)}Q${P(cx - s * 0.9, cy - s * 0.35)} ${P(cx - s * 1.3, cy - s * 0.1)}Z`);
  }

  // ---------------------------------------------------------------- the occasions
  // greens: [back style, front styles…], flowers: [kind, colourway names] (empty = any), shape: chances of round, heart, swag
  const OCC = {
    noel: { l: 'Christmas wreath (flowers)', tip: 'Pine and leaves with poinsettias and roses, berries, baubles and pine cones', greens: [1, 1, 0], ring: '#5b3a1e', back: '#1b5530', front: '#2d7d46', accent: '#c1121f',
      accents: [0, 1, 2], accCols: ['#c1121f', '#c9a227', '#1b4d89', '#c1121f'], flowers: [['poinsettia', ['red', 'white', 'marble']], ['rose', ['red', 'white']]], bows: ['#c1121f', '#c9a227', '#1b4d89', '#f5f5f5'], shape: [0.85, 0.05, 0.1] },
    easter: { l: 'Easter wreath', tip: 'Spring leaves with daisies, tulips and blossom, pastel eggs and a pastel bow', greens: [0, 0, 2], ring: '#a67c52', back: '#5f9e3f', front: '#8cc63f', accent: '#c5a3e0',
      accents: [3], accCols: ['#c5a3e0', '#ffe082', '#f8bbd0', '#a5d6f7', '#b9e4c9', '#ffcc99'], flowers: [['daisy', ['white', 'cream', 'blush']], ['tulip', ['pink', 'yellow', 'purple', 'white']], ['sakura', []], ['aster', ['lilac', 'pink']]],
      bows: ['#c5a3e0', '#ffe082', '#f8bbd0', '#a5d6f7', '#b9e4c9'], shape: [0.8, 0.1, 0.1] },
    wedding: { l: 'Wedding wreath', tip: 'Sage eucalyptus and olive with white and blush roses, peonies and camellias, pearls and a satin bow', greens: [2, 3, 2, 0], ring: '#cdb79e', back: '#7f9c8c', front: '#9db5a4', accent: '#fbf8f2',
      accents: [4], accCols: ['#fbf8f2', '#f4e6d4'], flowers: [['rose', ['white', 'peach', 'pink']], ['peony', ['white', 'blush', 'cream']], ['camellia', ['white', 'two-tone']]],
      bows: ['#fffaf0', '#f6e3d4', '#e8d5b0', '#f4c2c2'], shape: [0.6, 0.15, 0.25] },
    sympathy: { l: 'Sympathy wreath (funeral, wake)', tip: 'Dark leaves and olive with white roses, chrysanthemums and clematis; a quiet ribbon', greens: [0, 3, 0], ring: '#4a3a2a', back: '#1f4d36', front: '#2f5d45', accent: '#f5f5f5',
      accents: [4], accCols: ['#f5f5f5'], flowers: [['rose', ['white']], ['mum', ['white', 'lavender']], ['camellia', ['white']], ['clematis', ['white', 'purple']], ['anemone', ['white']]],
      bows: ['#4a2c6a', '#f5f5f5', '#1f2a44', '#6b6b6b'], shape: [0.85, 0.1, 0.05], fewer: true },
    autumn: { l: 'Autumn wreath', tip: 'Oak leaves with sunflowers, dahlias, chrysanthemums and marigolds, acorns and a rust bow', greens: [5, 5, 0], ring: '#5b3a1e', back: '#8a5a1c', front: '#c0621a', accent: '#a0703a',
      accents: [6, 0], accCols: ['#a0703a', '#c0392b'], flowers: [['sunflower', ['golden', 'red bronze', 'orange']], ['dahlia', ['fire', 'wine']], ['mum', ['bronze', 'burgundy', 'yellow']], ['marigold', ['orange', 'gold']]],
      bows: ['#7a1f2b', '#c0621a', '#d4a017', '#5b3a1e'], shape: [0.75, 0.05, 0.2] },
    spring: { l: 'Spring wreath', tip: 'Ivy and leaves with tulips, cosmos, anemones, daisies and blossom, and butterflies', greens: [0, 4, 0], ring: '#a67c52', back: '#3f9142', front: '#66bb6a', accent: '#64b5f6',
      accents: [7], accCols: ['#64b5f6', '#ffd54f', '#ff8a80', '#ba68c8'], flowers: [['tulip', []], ['cosmos', []], ['anemone', []], ['daisy', ['white', 'golden marguerite']], ['sakura', []]],
      bows: ['#ffd54f', '#81c784', '#ff8a80', '#64b5f6'], shape: [0.75, 0.1, 0.15] },
    love: { l: 'Valentine wreath', tip: 'A heart (often) of leaves and ivy with red and pink roses, camellias and peonies, and little hearts', greens: [0, 4, 0], ring: '#5b3a1e', back: '#1b5e20', front: '#2e7d32', accent: '#d81b60',
      accents: [5], accCols: ['#d81b60', '#e53935', '#f48fb1'], flowers: [['rose', ['red', 'pink', 'deep purple']], ['camellia', ['red', 'pink']], ['peony', ['pink', 'magenta']]],
      bows: ['#c2185b', '#d32f2f', '#f8bbd0'], shape: [0.3, 0.65, 0.05] },
  };
  const ARR_N = ['all round', 'a cluster at the bottom', 'a cluster at the top', 'two clusters', 'a crescent down one side'];
  const BOW_N = ['none', 'at the bottom', 'at the top', 'low on one side'];

  function wreathBase(occ) { const O = OCC[occ]; return (o0, x) => {
    const o = { ...o0 }, rs = x.rs, note = x.note, choose = (k, n, fn, why) => { if (o0[k]) { note(k, o0[k], 'slider'); return o0[k]; } const r = rs(), v = fn(r); note(k, v, `slider 0 → by the seed: ${why}, r = ${r.toFixed(4)}`); return v; };
    const sh = choose('shape', 3, (r) => (r < O.shape[0] ? 1 : r < O.shape[0] + O.shape[1] ? 2 : 3), `round below ${O.shape[0]}, heart below ${r2(O.shape[0] + O.shape[1])}, else swag`);
    const gr = choose('green', 6, (r) => 1 + pick(r, O.greens.slice(1)), `one of ${O.greens.slice(1).map((g) => GREEN_N[g]).join(', ')}`) - 1;
    const arr = choose('arr', 5, (r) => 1 + Math.floor(r * 5), '1 + ⌊r × 5⌋ (' + ARR_N.join(', ') + ')');
    const nf = choose('flowers', 14, (r) => (O.fewer ? 4 : 5) + Math.floor(r * (arr === 1 ? 6 : 4)), `${O.fewer ? 4 : 5} + ⌊r × ${arr === 1 ? 6 : 4}⌋`);
    const kinds = choose('kinds', 3, (r) => 1 + Math.floor(r * Math.min(3, O.flowers.length)), '1 + ⌊r × 3⌋ kinds of flower');
    const nacc = choose('accents', 12, (r) => (sh === 3 ? 3 : 4) + Math.floor(r * 6), '4 + ⌊r × 6⌋');
    const bowAt = choose('bow', 4, (r) => (r < 0.15 ? 1 : r < 0.75 ? (sh === 3 ? 3 : 2) : r < 0.85 ? 3 : 4), BOW_N.join(', '));
    const bc = o0.bowc ? O.bows[Math.min(O.bows.length, o0.bowc) - 1] : pick(rs(), O.bows); note('bow colour', bc, o0.bowc ? 'slider' : 'by the seed');
    // which flowers: shuffle the occasion’s kinds by the seed, keep the first few; each gets a colourway from its list
    const fl = O.flowers.map((f) => [f, rs()]).sort((a, b) => a[1] - b[1]).slice(0, kinds).map(([f]) => f);
    note('flower kinds', fl.map((f) => f[0]).join(', '), 'the occasion’s kinds in seed order, the first ' + kinds);
    const C = curve(sh, o.rad), closed = closedOf(sh), T = o.thick, n = o.n;
    const rows = [-1, 1, 0].map((k) => Array.from({ length: n }, (_, i) => { const t = closed ? (i + (k === 0 ? 0.5 : 0)) / n : (i + 0.5) / n, f = frame(C, t), off = k * T * 0.33 + x.j(T * 0.12);
      return { x: f.x + f.nx * off, y: f.y + f.ny * off, a: f.a / RAD + k * 22 + x.j(20), s: 1 + x.j(0.2) }; }));
    // where the flowers go (t along the curve), biggest in the middle of a cluster
    const centreT = arr === 3 ? (closed ? 0 : 0.5) : 0.5, ts = [];
    for (let i = 0; i < nf; i++) { const u = nf > 1 ? i / (nf - 1) - 0.5 : 0, r = rs();
      if (arr === 1) ts.push([closed ? (i + 0.5 * r) / nf : (i + 0.5) / nf, 1]);
      else if (arr === 4) ts.push([(i % 2 ? 0.27 : 0.73) + (Math.floor(i / 2) / Math.max(1, Math.ceil(nf / 2) - 1) - 0.5) * 0.12, 1 - Math.abs(u) * 0.3]);
      else if (arr === 5) ts.push([0.5 + (u + 0.5) * 0.42, 0.75 + 0.5 * (0.5 - Math.abs(u))]);
      else ts.push([centreT + u * Math.min(0.3, 0.04 * nf), 1.15 - Math.abs(u) * 0.6]); }
    const fsz = T * o.fsize / 100 * 3.6, flowers = ts.map(([t, big], i) => { const f = frame(C, ((t % 1) + 1) % 1), kind = fl[i % fl.length], cols = (ABD_geo.flowerCols || {})[kind[0]] || [], names = kind[1].length ? kind[1] : cols.map((c) => c[0]);
      const nm = pick(rs(), names), ci = Math.max(1, cols.findIndex((c) => c[0] === nm) + 1), off = (rs() - 0.5) * T * 0.35;
      return { fam: kind[0], hue: cols.length ? ci / cols.length * 100 : 0, seed: Math.floor(rs() * 1e6), x: f.x + f.nx * off, y: f.y + f.ny * off, s: fsz * big * (0.85 + 0.3 * rs()), rot: rs() * 360 }; });
    note('flowers', flowers.map((f) => f.fam).join(', '), `${nf} placed ${ARR_N[arr - 1]}`);
    const ak = O.accents, accs = Array.from({ length: nacc }, (_, i) => { const t = closed ? (i + 0.3 + rs() * 0.4) / nacc : (i + 0.5) / nacc, f = frame(C, t), off = (rs() - 0.5) * T * 0.7;
      return { kind: pick(rs(), ak), x: f.x + f.nx * off, y: f.y + f.ny * off, a: f.a, c: pick(rs(), O.accCols) }; });
    const bt = bowAt === 2 ? 0.5 : bowAt === 3 ? (closed ? 0 : 0.02) : bowAt === 4 ? 0.62 : -1, bf = bt >= 0 ? frame(C, bt) : null;
    x.o = o;
    return { pal: { ring: O.ring, back: O.back, front: O.front, accents: O.accent, bow: bc }, C, closed, T, sh, gr, back: [...rows[0], ...rows[1]], front: rows[2], flowers, accs,
      bow: bf ? { x: bf.x, y: bf.y + (bowAt === 3 && closed ? -T * 0.1 : T * 0.15), s: T * 0.75 } : null, backStyle: O.greens[0] };
  }; }
  const ringBand = (C, closed, w) => { const N = 120, A = [], B = []; for (let i = 0; i <= N; i++) { const t = closed ? i / N : i / N * 0.999, f = frame(C, t); A.push([f.x + f.nx * w, f.y + f.ny * w]); B.push([f.x - f.nx * w, f.y - f.ny * w]); }
    return closed ? poly(A, true) + poly(B, true) : poly([...A, ...B.reverse()], true); };
  // a flower kind drawn by its own family (same mode and look), scaled into place; no leaves or lily pad of its own
  function flowerSvg(x, f) { let a; try { a = ABD_geo.make({ kind: 'deco', fam: f.fam, seed: f.seed, v: { hue: f.hue, leaves: -100, pad: -100 }, mode: x.mode, look: x.look === 'real' ? 'shaded' : x.look }); } catch (e) { return ''; }
    const vb = [].concat(a.vb).map(Number), k = f.s / Math.max(vb[2], vb[3]);
    return `<g transform="translate(${r2(f.x)} ${r2(f.y)}) rotate(${r2(f.rot)}) scale(${(+k).toFixed(4)}) translate(${r2(-vb[0] - vb[2] / 2)} ${r2(-vb[1] - vb[3] / 2)})">${a.body}</g>`; }

  const S = [['shape', 'Ring shape', 0, 0, 3, '0 = by the seed; 1 round, 2 heart, 3 swag (an open garland)', 1], ['n', 'Bunches', 10, 22, 40, 'Bunches of greenery round each row', 1],
    ['rad', 'Size', 40, 60, 76, 'How big the ring is'], ['thick', 'Thickness', 10, 22, 34, 'How thick the ring is'], ['leaf', 'Leaf length', 40, 80, 120, 'How long the greenery is, in % of the thickness'],
    ['green', 'Greenery', 0, 0, 6, '0 = by the occasion and the seed; 1 leaves, 2 pine, 3 eucalyptus, 4 olive, 5 ivy, 6 oak', 1],
    ['flowers', 'Flowers', 0, 0, 14, '0 = by the seed; how many flowers (switch the Flowers layer off for none)', 1], ['kinds', 'Flower kinds', 0, 0, 3, '0 = by the seed; how many kinds of flower (1–3)', 1],
    ['fsize', 'Flower size', 30, 60, 100, 'How big the flowers are, against the thickness'], ['arr', 'Arrangement', 0, 0, 5, '0 = by the seed; 1 all round, 2 cluster at the bottom, 3 at the top, 4 two clusters, 5 a crescent down one side', 1],
    ['accents', 'Accents', 0, 0, 12, '0 = by the seed; berries, eggs, pearls, hearts… (switch the Accents layer off for none)', 1], ['bow', 'Bow', 0, 0, 4, '0 = by the seed; 1 none, 2 at the bottom, 3 at the top, 4 low on one side', 1],
    ['bowc', 'Bow colour', 0, 0, 5, '0 = by the seed; 1… the occasion’s ribbon colours', 1]];
  const PARTS = [
    { id: 'ring', l: 'Ring', tip: 'The vine or twig ring underneath', draw: (x, c) => x.F(ringBand(x.geo.C, x.geo.closed, x.geo.T * 0.28), c, x.geo.closed ? ' fill-rule="evenodd"' : '') },
    { id: 'back', l: 'Back greenery', tip: 'The outer and inner rows, a little darker', draw: (x, c) => { const g = x.geo, L = g.T * x.o.leaf / 100; return g.back.map((p) => at(p.x, p.y, p.a, bunch(g.backStyle === g.gr ? g.gr : g.backStyle, x, L * p.s, c))).join(''); } },
    { id: 'front', l: 'Front greenery', tip: 'The middle row on top', draw: (x, c) => { const g = x.geo, L = g.T * x.o.leaf / 100 * 0.9; return g.front.map((p) => at(p.x, p.y, p.a, bunch(g.gr, x, L * p.s, c))).join(''); } },
    { id: 'flowers', l: 'Flowers', tip: 'Flowers from the flower kinds, in the occasion’s colours (each one is a whole flower recipe)', draw: (x) => x.geo.flowers.map((f) => flowerSvg(x, f)).join('') },
    { id: 'accents', l: 'Accents', tip: 'Berries, baubles, pine cones, eggs, pearls, hearts, acorns or butterflies', draw: (x, c) => { const g = x.geo, own = x.userCol('accents'); return g.accs.map((p) => accent(p.kind, x, p.x, p.y, p.a, g.T * 0.17, own ? c : p.c)).join(''); } },
    { id: 'bow', l: 'Bow', tip: 'A ribbon bow', draw: (x, c) => (x.geo.bow ? bowSvg(x, x.geo.bow.x, x.geo.bow.y, x.geo.bow.s, c) : '') },
  ];
  Object.keys(OCC).forEach((k) => { const O = OCC[k]; ABD_geo.addShape('wreath-' + k, { l: O.l, tip: O.tip, mainPart: 'front', rangesKey: 'owreath',
    pal: { ring: O.ring, back: O.back, front: O.front, flowers: '#ffffff', accents: O.accent, bow: O.bows[0] }, s: S, base: wreathBase(k), parts: PARTS }); });

  // ================================================================ EASTER EGG: egg → pattern (clipped) → shine
  const EGG_SCH = [['pastel pink', '#f8bbd0', '#ffffff', '#c2185b'], ['lilac', '#d1c4e9', '#ffffff', '#7e57c2'], ['sky', '#b3e5fc', '#ffffff', '#0277bd'], ['mint', '#c8e6c9', '#ffffff', '#2e7d32'],
    ['butter', '#fff59d', '#ffffff', '#f9a825'], ['peach', '#ffccbc', '#ffffff', '#e64a19'], ['bright', '#e53935', '#ffd54f', '#1e88e5'], ['gold', '#d4a017', '#fff3c4', '#7a5a00'], ['chocolate', '#5d3a1a', '#f3e0c0', '#a0522d']];
  const PAT_N = ['bands', 'zigzags', 'dots', 'flowers', 'stripes and dots', 'dipped in two colours', 'speckles', 'hearts'];
  ABD_geo.addShape('egg', { l: 'Easter egg', tip: 'A decorated egg: bands, zigzags, dots, flowers, stripes, two-colour dip, speckles or hearts', mainPart: 'egg',
    pal: { egg: '#f8bbd0', pattern: '#ffffff', accent: '#c2185b' },
    s: [['pat', 'Pattern', 0, 0, 8, '0 = by the seed; 1 bands, 2 zigzags, 3 dots, 4 flowers, 5 stripes and dots, 6 two-colour dip, 7 speckles, 8 hearts', 1], ['scheme', 'Colours', 0, 0, EGG_SCH.length, '0 = by the seed; ' + EGG_SCH.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
      ['bands', 'Bands', 0, 0, 6, '0 = by the seed; how many bands of pattern (2–5)', 1], ['size', 'Size', 55, 75, 90, 'How big the egg is'], ['fat', 'Roundness', 60, 74, 90, 'How round the egg is (width against height)'], ['tilt', 'Tilt', -30, 0, 30, 'Tilt the egg']],
    base(o, x) { const rs = x.rs, pat = o.pat || 1 + Math.floor(rs() * 8), sc = EGG_SCH[(o.scheme || 1 + Math.floor(rs() * EGG_SCH.length)) - 1], nb = o.bands || 2 + Math.floor(rs() * 4);
      x.note('pattern', `${pat} (${PAT_N[pat - 1]})`, o.pat ? 'slider' : 'slider 0 → by the seed: 1 + ⌊r × 8⌋'); x.note('colours', sc[0], o.scheme ? 'slider' : 'by the seed'); x.note('bands', nb, o.bands ? 'slider' : '2 + ⌊r × 4⌋');
      const H = o.size, W = H * o.fat / 100, pts = []; for (let i = 0; i < 72; i++) { const t = i / 72 * TAU; pts.push([100 + W * Math.cos(t) * (1 + 0.13 * Math.sin(t)), 104 + H * Math.sin(t)]); }
      return { pal: { egg: sc[1], pattern: sc[2], accent: sc[3] }, pat, nb, H, W, d: poly(pts, true) }; },
    parts: [
      { id: 'egg', l: 'Egg', tip: 'The egg', draw: (x, c) => { const g = x.geo; let s = x.F(g.d, c); if (g.pat === 6) s += `<clipPath id="${x.uid}c"><path d="${g.d}"/></clipPath><g clip-path="url(#${x.uid}c)">${x.F(`M0 ${r2(104 + g.H * 0.05)}C60 ${r2(104 - g.H * 0.08)} 140 ${r2(104 + g.H * 0.18)} 200 ${r2(104 + g.H * 0.02)}L200 200L0 200Z`, x.colOf('accent'))}</g>`; return `<g transform="rotate(${r2(x.o.tilt)} 100 104)">${s}</g>`; } },
      { id: 'pattern', l: 'Pattern', tip: 'The pattern, kept inside the egg', draw: (x, c) => { const g = x.geo, ac = x.colOf('accent'), W = g.W, H = g.H, y0 = 104 - H, nb = g.nb; let s = '';
        const ys = Array.from({ length: nb }, (_, i) => y0 + 2 * H * (i + 1) / (nb + 1));
        if (g.pat === 1) ys.forEach((y, i) => { s += x.F(`M0 ${r2(y - H * 0.06)}H200V${r2(y + H * 0.06)}H0Z`, i % 2 ? ac : c); });
        else if (g.pat === 2) ys.forEach((y, i) => { let z = 'M0 ' + r2(y); for (let k = 1; k <= 16; k++) z += `L${r2(k * 12.5)} ${r2(y + (k % 2 ? -H * 0.09 : H * 0.09))}`; s += x.L2(z, i % 2 ? ac : c, H * 0.06); });
        else if (g.pat === 3) ys.forEach((y, i) => { for (let k = -6; k <= 6; k++) s += x.F2(circ(100 + k * W * 0.3 + (i % 2) * W * 0.15, y, H * 0.055), i % 2 ? ac : c); });
        else if (g.pat === 4) ys.forEach((y, i) => { for (let k = -3; k <= 3; k++) { const cx = 100 + k * W * 0.55 + (i % 2) * W * 0.27, rr = H * 0.07; let fl = ''; for (let q = 0; q < 5; q++) { const p = pol(cx, y, rr, q * TAU / 5); fl += circ(p[0], p[1], rr * 0.6); } s += x.F2(fl, c) + x.F2(circ(cx, y, rr * 0.5), ac); } });
        else if (g.pat === 5) ys.forEach((y, i) => { if (i % 2) for (let k = -6; k <= 6; k++) s += x.F2(circ(100 + k * W * 0.3, y, H * 0.045), ac); else s += x.F(`M0 ${r2(y - H * 0.035)}H200V${r2(y + H * 0.035)}H0Z`, c); });
        else if (g.pat === 6) s += x.L2(`M0 ${r2(104 + g.H * 0.05)}C60 ${r2(104 - g.H * 0.08)} 140 ${r2(104 + g.H * 0.18)} 200 ${r2(104 + g.H * 0.02)}`, c, H * 0.05);
        else if (g.pat === 7) { for (let k = 0; k < 70; k++) s += x.F2(circ(100 + (x.r() * 2 - 1) * W, y0 + x.r() * 2 * H, H * (0.012 + x.r() * 0.025)), x.r() < 0.5 ? ac : c); }
        else if (g.pat === 8) ys.forEach((y, i) => { for (let k = -3; k <= 3; k++) s += at(100 + k * W * 0.5 + (i % 2) * W * 0.25, y, 0, x.F2(heartD(H * 0.07), i % 2 ? ac : c)); });
        return `<clipPath id="${x.uid}p"><path d="${g.d}"/></clipPath><g transform="rotate(${r2(x.o.tilt)} 100 104)"><g clip-path="url(#${x.uid}p)">${s}</g></g>`; } },
      { id: 'accent', l: 'Second colour', tip: 'The second pattern colour (and the dipped half)', colourOnly: true, draw: () => '' },
      { id: 'shine', l: 'Shine', tip: 'A soft highlight', colourOnly: true, draw: (x) => { const g = x.geo; return `<g transform="rotate(${r2(x.o.tilt)} 100 104)">${x.shine(`M${P(100 - g.W * 0.55, 104 - g.H * 0.35)}Q${P(100 - g.W * 0.5, 104 - g.H * 0.8)} ${P(100 - g.W * 0.05, 104 - g.H * 0.88)}Q${P(100 - g.W * 0.4, 104 - g.H * 0.6)} ${P(100 - g.W * 0.55, 104 - g.H * 0.35)}Z`)}</g>`; } },
    ] });
})();
