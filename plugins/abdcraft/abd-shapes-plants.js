/* ABDCraft shape plugins, set 2: plants for general use, with more detail.
   · Flowers seen from above (rose, peony, daisy, sunflower, water lily, dahlia, poppy, hibiscus): one generator, rings of
     petals from the outside in (shaded towards the centre, cupped tips, ruffled edges, veins) over leaves or a lily pad,
     with a centre of a disc, seeds, stamens, a rose bud spiral or a poppy pod. Each kind is the same maths with its own
     starting settings: every slider works on every kind.
   · Tree from above (bonsai in its pot, park or map trees), shrub, conifer (spruce, fir, cypress, pine), palm tree, and
     single leaves (plain, maple, oak, monstera, fern, ginkgo, heart).
   Same plugin form as abd-shapes-nature.js: base(o, x) = hidden construction geometry, parts = layers bottom → top. */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, dk, smoothLoop } = ABD_geo.lib;
  const RAD = Math.PI / 180, TAU = Math.PI * 2;
  const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const at = (x, y, a, s) => `<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(a)})">${s}</g>`;
  const hx = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0x888888; return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const one = (c) => [].concat(c)[0];
  const ellR = (cx, cy, rx, ry, deg) => { const a = deg * RAD, dx = rx * Math.cos(a), dy = rx * Math.sin(a); return `M${P(cx - dx, cy - dy)}A${r2(rx)} ${r2(ry)} ${r2(deg)} 1 0 ${P(cx + dx, cy + dy)}A${r2(rx)} ${r2(ry)} ${r2(deg)} 1 0 ${P(cx - dx, cy - dy)}Z`; };
  // a thin pointed leaf from p along angle a, in page coordinates (so many can share one path)
  const blade = (p, a, len, wd) => { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => P(p[0] + c * u - s * v, p[1] + s * u + c * v); return `M${q(0, 0)}Q${q(len * 0.45, -wd)} ${q(len, 0)}Q${q(len * 0.45, wd)} ${q(0, 0)}Z`; };
  const quad = (a, c, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  function ribbon(pts, w0, w1) { const A = [], B = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, hw = (w0 + (w1 - w0) * i / (pts.length - 1)) / 2;
      A.push([p[0] - dy / n * hw, p[1] + dx / n * hw]); B.push([p[0] + dy / n * hw, p[1] - dx / n * hw]); }); return poly([...A, ...B.reverse()], true); }
  function clump(cx, cy, R, n, jag, r) { const tips = Array.from({ length: n }, (_, k) => pol(cx, cy, R * (0.85 + 0.3 * r()), (k + r() * 0.4) * TAU / n));
    let d = `M${P(tips[0][0], tips[0][1])}`; for (let k = 0; k < n; k++) { const a = tips[k], b = tips[(k + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; d += `Q${P(cx + (m[0] - cx) * (1 - jag), cy + (m[1] - cy) * (1 - jag))} ${P(b[0], b[1])}`; } return d + 'Z'; }
  // one clump of foliage: 0 leafy (jagged), 1 small leaves (bonsai), 2 round puffs, 3 needle tuft
  function bunch(style, cx, cy, R, r, jag) {
    if (style === 1) { let d = ''; for (let k = 0; k < 9; k++) { const a = r() * TAU, rr = R * 0.62 * Math.sqrt(r()); d += ellR(cx + rr * Math.cos(a), cy + rr * Math.sin(a), R * 0.3, R * 0.15, a / RAD + (r() - 0.5) * 60); } return d; }
    if (style === 2) { let d = circ(cx, cy, R * 0.62); for (let k = 0; k < 5; k++) { const p = pol(cx, cy, R * 0.45, k * TAU / 5 + r()); d += circ(p[0], p[1], R * 0.42); } return d; }
    if (style === 3) return clump(cx, cy, R, 18, 0.6, r);
    return clump(cx, cy, R, 9 + Math.floor(r() * 3), jag, r);
  }
  // black and white: overlapping clumps as one clean silhouette (a thick black outline, then the same shapes in white over it)
  const sil = (x, d, c) => (x.mode === 'bw' ? `<path d="${d}" fill="#fff" stroke="#111" stroke-width="${r2(x.w * 2)}" stroke-linejoin="round"/><path d="${d}" fill="#fff"/>` : x.F(d, c));
  // colour-only shading overlays (bounding-box gradients, so they follow each petal or leaf however it is turned)
  const gradPetal = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient></defs>`;
  const gradLeaf = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  const gradSide = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  const tone = (x, c, k) => (x.mode === 'colour' ? mix(one(c), k > 0 ? '#ffffff' : '#000000', Math.abs(k)) : one(c));   // a lighter or darker line colour (colour mode)

  // ================================================================ FLOWERS FROM ABOVE
  function petalPts(shape, L, W, ru, ph, s0) {
    const N = ru > 0.15 ? 16 : 9, notch = shape === 2 || shape === 3;
    const f = [(t) => Math.pow(Math.sin(Math.PI * Math.min(t, 0.995)), 0.55), (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 1.05), (t) => Math.pow(Math.sin(Math.PI * (0.08 + t * 0.8)), 0.5),
      (t) => Math.min(1, t * 6 + 0.15) * Math.sqrt(Math.max(0, 1 - Math.pow(t * 0.97, 10))), (t) => Math.pow(Math.sin(Math.PI * Math.min(t, 0.995)), 0.5), (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.5)][shape] || ((t) => Math.sin(Math.PI * t));
    const side = (sg, p) => Array.from({ length: N }, (_, i) => { const t = (i + 1) / N; return [s0 + (L - s0) * t, sg * W * f(t) * (1 + ru * 0.22 * Math.sin(t * Math.PI * 7 + p) * t)]; });
    const top = side(-1, ph), bot = side(1, ph + 1.7).reverse(); if (!notch) bot.shift();
    return [[s0, 0], ...top, ...(notch ? [[L - (L - s0) * 0.13, 0]] : []), ...bot];
  }
  function petal(x, p, col, gid, s0) { const o = x.o, sh = Math.max(0, Math.min(5, o.shape)), d = smoothLoop(petalPts(sh, p.len, p.wd, (o.ruffle + (sh === 4 ? 45 : 0)) / 100, p.ph, s0)); let s = x.F(d, col);
    if (x.mode === 'colour' && o.shade > 0) s += `<path d="${d}" fill="url(#${gid})" opacity="${r2(o.shade / 100)}"/>`;
    if (o.veins > 0) { const nv = 1 + Math.round(o.veins / 30); let v = ''; for (let k = -nv; k <= nv; k++) { const e = k / (nv + 0.5); v += `M${r2(s0 + 2)} 0Q${r2(p.len * 0.5)} ${r2(e * p.wd * 0.45)} ${r2(p.len * 0.86)} ${r2(e * p.wd * 0.75)}`; } s += x.L2(v, tone(x, col, -0.28), x.w * 0.3); }
    if (sh === 5) s += x.L2(`M${r2(s0 + 2)} 0L${r2(p.len * 0.9)} 0`, tone(x, col, -0.3), x.w * 0.45);
    if (o.cup > 0) { const xa = s0 + (p.len - s0) * 0.74, hw = p.wd * 0.72; s += x.L2(`M${r2(xa)} ${r2(-hw)}Q${r2(xa + (p.len - xa) * 1.1 * o.cup / 100)} 0 ${r2(xa)} ${r2(hw)}`, tone(x, col, 0.5), x.w * 0.55); }
    return at(100, 100, p.a, s); }
  const BS = (d) => [['rings', 'Petal rings', 1, d.rings, 10, 'Rings of petals, from the outside in', 1], ['petals', 'Petals', 3, d.petals, 40, 'Petals in the outer ring', 1],
    ['grow', 'More inside', -40, d.grow || 0, 40, 'How the petal count changes ring by ring (− fewer inside, + more)'], ['size', 'Size', 40, d.size, 96, 'How big the flower is'],
    ['shrink', 'Ring step', 40, d.shrink, 95, 'Each ring’s size, in % of the ring outside it'], ['wide', 'Petal width', 10, d.wide, 130, 'How wide the petals are'],
    ['shape', 'Petal shape', 0, d.shape, 5, 'Round, pointed, heart (notched), strap (daisy), frilled, rolled', 1], ['ruffle', 'Ruffle', 0, d.ruffle || 0, 100, 'Wavy petal edges'],
    ['cup', 'Cupped', 0, d.cup || 0, 100, 'Petal tips curl up (a light lip line)'], ['shade', 'Shading', 0, d.shade == null ? 60 : d.shade, 100, 'Darker towards the centre (colour)'],
    ['veins', 'Veins', 0, d.veins || 0, 100, 'Lines on the petals'], ['twist', 'Stagger', 0, d.twist == null ? 50 : d.twist, 100, 'How each ring turns against the one outside it'],
    ['centre', 'Centre', 0, d.centre, 6, 'None, disc, seeds (sunflower), stamens, rose bud spiral, poppy pod, domed florets (daisy)', 1], ['crad', 'Centre size', 0, d.crad, 45, 'The centre’s size'],
    ['leaves', 'Leaves', 0, d.leaves || 0, 8, 'Leaves showing behind', 1], ['leaf', 'Leaf size', 20, d.leaf || 45, 70, 'How far the leaves reach'], ['pad', 'Lily pad', 0, d.pad || 0, 1, 'A lily pad behind', 1]];
  function bloomBase(o, x) { const g = { R: o.size, rings: [], cr: o.crad * o.size / 90, spin: x.r() * TAU }; let r = o.size;
    for (let i = 0; i < o.rings; i++) { const n = Math.max(3, Math.round(o.petals * Math.pow(1 + o.grow / 100, i))), off = i * (o.twist / 100) * (360 / n) + x.j(10);
      g.rings.push({ r, ps: Array.from({ length: n }, (_, k) => { const len = r * (1 + x.j(0.12)); return { a: off + k * 360 / n + x.j(360 / n * 0.2) - 90, len, wd: Math.min(len * o.wide / 100 * 0.5, len * 1.1) * (1 + x.j(0.12)), ph: x.r() * 6 }; }) });
      r *= o.shrink / 100; if (r < 4 || (i && r < g.cr * 0.8)) break; }
    return g; }
  const ringsDraw = (which) => (x) => { const g = x.geo, n = g.rings.length, half = Math.ceil(n / 2), cO = one(x.colOf('outer')), cI = one(x.colOf('inner')), gid = x.uid + 'g'; let s = '';
    g.rings.forEach((rg, i) => { if (which === 'outer' ? i >= half : i < half) return; const col = mix(cO, cI, n > 1 ? i / (n - 1) : 0), s0 = Math.min(rg.r * 0.25, g.cr * 0.5); rg.ps.forEach((p) => { s += petal(x, p, col, gid, s0); }); });
    return s ? (x.mode === 'colour' ? gradPetal(gid) : '') + s : ''; };
  const BLOOM_PARTS = [
    { id: 'pad', l: 'Lily pad', tip: 'A lily pad behind (the Lily pad slider)', draw: (x, c) => { if (!x.o.pad) return ''; const rp = Math.min(97, x.geo.R * 1.12), a = 70 * RAD, wv = 0.2; let v = '';
      for (let k = 1; k < 14; k++) { const t = a + wv + k * (TAU - 2 * wv) / 14; v += `M100 100L${P(...pol(100, 100, rp * 0.93, t))}`; }
      return x.F(`M100 100L${P(...pol(100, 100, rp, a + wv))}A${r2(rp)} ${r2(rp)} 0 1 1 ${P(...pol(100, 100, rp, a - wv))}Z`, c) + x.L2(v, tone(x, c, -0.25), x.w * 0.45); } },
    { id: 'leaves', l: 'Leaves', tip: 'Leaves behind the flower', draw: (x, c) => { const o = x.o, g = x.geo, n = o.leaves; if (!n) return ''; const r0 = g.R * 0.4, len = Math.min(g.R * o.leaf / 100 * 1.5, 98 - r0), gid = x.uid + 'g'; let s = '';
      for (let k = 0; k < n; k++) { const a = -90 + 360 / n * (k + 0.5) + x.j(25) + (x.r() - 0.5) * 14, L = len * (0.85 + 0.3 * x.r()), W = L * 0.3, d = `M0 0C${P(L * 0.3, -W)} ${P(L * 0.72, -W * 0.62)} ${P(L, 0)}C${P(L * 0.72, W * 0.62)} ${P(L * 0.3, W)} 0 0Z`;
        let v = `M2 0L${r2(L * 0.92)} 0`; for (let q = 1; q <= 4; q++) { const xv = L * q / 5.5; v += `M${r2(xv)} 0l${r2(L * 0.12)} ${r2(-W * 0.55)}M${r2(xv)} 0l${r2(L * 0.12)} ${r2(W * 0.55)}`; }
        s += at(100, 100, a, `<g transform="translate(${r2(r0)} 0)">${x.F(d, c)}${x.mode === 'colour' ? `<path d="${d}" fill="url(#${gid})"/>` : ''}${x.L2(v, tone(x, c, -0.3), x.w * 0.4)}</g>`); }
      return (x.mode === 'colour' ? gradLeaf(gid) : '') + s; } },
    { id: 'outer', l: 'Outer petals', tip: 'The outer rings of petals (their colour blends into the inner petals’ colour)', draw: ringsDraw('outer') },
    { id: 'inner', l: 'Inner petals', tip: 'The inner rings of petals', draw: ringsDraw('inner') },
    { id: 'centre', l: 'Centre', tip: 'The centre: disc, seed head, rose bud or poppy blotch', draw: (x, c) => { const g = x.geo, k = x.o.centre, cr = g.cr; if (!k || cr < 1) return '';
      if (k === 4) { let s = ''; for (let i = 0; i < 7; i++) { const rk = cr * (1 - i * 0.12), a0 = i * 2.4 + g.spin, a1 = a0 + 3.5, p0 = pol(100, 100, rk, a0), p1 = pol(100, 100, rk, a1), col = tone(x, c, -i * 0.06);
          s += x.F(`M${P(...p0)}A${r2(rk)} ${r2(rk)} 0 1 1 ${P(...p1)}A${r2(rk * 1.6)} ${r2(rk * 1.6)} 0 0 0 ${P(...p0)}Z`, col) + x.L2(`M${P(...pol(100, 100, rk * 0.9, a0 + 0.35))}A${r2(rk * 0.9)} ${r2(rk * 0.9)} 0 0 1 ${P(...pol(100, 100, rk * 0.9, a1 - 0.35))}`, tone(x, col, 0.45), x.w * 0.5); }
        return s + x.D(100, 100, cr * 0.12, tone(x, c, -0.4)); }
      if (k === 1) return x.D(100, 100, cr, c) + x.L2(circ(100, 100, cr * 0.72), tone(x, c, -0.3), x.w * 0.5);
      if (k === 6) { const id = x.uid + 'd'; return x.D(100, 100, cr, c) + (x.mode === 'colour' ? `<defs><radialGradient id="${id}" cx=".4" cy=".38" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs><circle cx="100" cy="100" r="${r2(cr)}" fill="url(#${id})"/>` : ''); }
      if (k === 2) return x.D(100, 100, cr, c) + (x.mode === 'colour' ? `<circle cx="100" cy="100" r="${r2(cr * 0.88)}" fill="none" stroke="${tone(x, c, 0.22)}" stroke-width="${r2(cr * 0.2)}"/><circle cx="100" cy="100" r="${r2(cr * 0.42)}" fill="${tone(x, c, -0.25)}"/>` : '');
      return x.D(100, 100, k === 3 ? cr * 0.55 : k === 5 ? cr * 1.25 : cr, c); } },
    { id: 'detail', l: 'Seeds and stamens', tip: 'Seeds in a spiral, stamens, or the poppy’s pod', draw: (x, c) => { const g = x.geo, k = x.o.centre, cr = g.cr; if (!k || cr < 2) return ''; let d = '';
      if (k === 1) { const n = Math.round(cr * 1.2); for (let i = 0; i < n; i++) { const p = pol(100, 100, cr * 0.86, i * TAU / n); d += circ(p[0], p[1], cr * 0.06); } return x.F2(d, c); }
      if (k === 6) { const n = Math.min(500, Math.round(cr * cr * 0.7)); for (let i = 0; i < n; i++) { const rr = cr * 0.9 * Math.sqrt((i + 0.5) / n), p = pol(100, 100, rr, i * 2.39996); d += circ(p[0], p[1], cr * 0.045); }
        return x.mode === 'colour' ? `<path d="${d}" fill="${tone(x, c, 0)}" fill-opacity=".8"/>` : x.F2(d, c); }
      if (k === 2) { const n = Math.min(700, Math.round(cr * cr * 0.45)); for (let i = 0; i < n; i++) { const rr = cr * 0.93 * Math.sqrt((i + 0.5) / n), p = pol(100, 100, rr, i * 2.39996); d += circ(p[0], p[1], (0.55 + 0.6 * rr / cr) * cr * 0.045); } return x.F2(d, c); }
      if (k === 3 || k === 5) { const N = k === 5 ? 48 : 36; let f = ''; for (let i = 0; i < N; i++) { const a = i * 2.39996, e = k === 5 ? cr * (0.95 + 0.2 * x.r()) : cr * (0.55 + 0.9 * Math.sqrt((i + 1) / N)), p0 = pol(100, 100, cr * (k === 5 ? 0.5 : 0.3), a), p1 = pol(100, 100, e, a);
          f += `M${P(...p0)}L${P(...p1)}`; d += circ(p1[0], p1[1], k === 5 ? 1.1 : 1.4); }
        let s = x.L2(f, tone(x, c, 0.15), x.w * 0.35) + x.F2(d, c);
        if (k === 5) { let ry = ''; for (let i = 0; i < 9; i++) ry += `M100 100L${P(...pol(100, 100, cr * 0.4, i * TAU / 9))}`; s += x.F(circ(100, 100, cr * 0.45), x.mode === 'colour' ? '#9aa86a' : c) + x.L2(ry, tone(x, '#9aa86a', -0.45), x.w * 0.45); }
        return s; }
      return ''; } },
  ];
  // ---- variety: real colourways for each kind [name, outer, inner, centre?, stamens/seeds?] and the other petal shapes it may take
  const BCOL = {
    rose: [['red', '#d11a3a', '#8c0a22'], ['pink', '#f6a5c0', '#d23f7a', '#c2185b'], ['white', '#fbf8f3', '#eadfcd', '#dccbb0'], ['yellow', '#ffe07a', '#f4b400', '#e09a00'],
      ['peach', '#ffc8a8', '#f08a5d', '#e0784e'], ['coral', '#ff8a78', '#d9463b', '#b83a30'], ['deep purple', '#a0559f', '#561a5a', '#45124a'], ['orange', '#ffa040', '#e0561b', '#c24a12'],
      ['lavender', '#d7c2ec', '#9575cd', '#7e57c2'], ['two-tone', '#fff3c4', '#e8314f', '#c2183a']],
    peony: [['coral', '#f08a7e', '#f9c4b4'], ['pink', '#f7a8c8', '#fde0ec'], ['white', '#fbf7f0', '#f3e7cf'], ['magenta', '#c2185b', '#f06292'], ['cream', '#fff3d6', '#ffe0a3'], ['blush', '#fde3e3', '#f4a3b0']],
    daisy: [['white', '#ffffff', '#f4f4f4'], ['cream', '#fffbea', '#fff3cc'], ['pink-tipped', '#fde4ec', '#ffffff'], ['blush', '#f8c8d8', '#fde4ec'], ['golden marguerite', '#ffe45c', '#ffd21f', '#f29d00', '#b86b00']],
    sunflower: [['golden', '#f7c600', '#e9a800'], ['lemon', '#fff06a', '#ffe14d'], ['orange', '#ff9d2e', '#f07800'], ['red bronze', '#b5401d', '#e0782a'], ['two-tone', '#f7c600', '#c0392b'], ['cream', '#fff5cc', '#ffe08a']],
    lily: [['pink', '#f7d9e8', '#ec7fae'], ['white', '#ffffff', '#f3eef7'], ['yellow', '#fff3a8', '#ffd54f'], ['purple', '#e1bee7', '#9c27b0'], ['red', '#ffb3b3', '#d32f2f'], ['blue', '#d6e4ff', '#5c7cfa']],
    dahlia: [['fire', '#d9412b', '#f6a33a'], ['purple', '#7b1fa2', '#ce93d8'], ['pink', '#f06292', '#f8bbd0'], ['yellow', '#fbc02d', '#fff59d'], ['white', '#f5f5f5', '#fffde7', '#e8c35a', '#a07a10'],
      ['wine', '#7a0f2e', '#c2185b'], ['bicolour', '#ffffff', '#c2185b']],
    poppy: [['red', '#e3261b', '#c81e14'], ['orange', '#ff7a1a', '#f05a00'], ['white', '#f7f4ef', '#e9e2d6'], ['pink', '#f48fb1', '#e05a8a'], ['purple', '#8e3a9c', '#6a1b7a'], ['yellow', '#ffd23f', '#f5b400', '#3b3b3b']],
    hibiscus: [['red', '#e0283f', '#b0122a'], ['pink', '#f48fb1', '#d81b60', '#8c0f3a'], ['yellow', '#ffd740', '#ffab00', '#c62828'], ['orange', '#ff8a50', '#e64a19', '#8c1d0a'], ['white', '#fbfbf7', '#f0e6e6', '#b71c3c'], ['coral', '#ff7b6b', '#e8473a', '#7a0f1c']],
  };
  const BALT = { rose: [4], peony: [0], daisy: [0, 5], sunflower: [0], lily: [0, 2], dahlia: [1, 5], poppy: [4], hibiscus: [4, 2] };
  const SHAPE_N = ['round', 'pointed', 'heart', 'strap', 'frilled', 'rolled'];
  // the seed varies only what you left at 0: a slider you moved is never touched (x.pos = the slider positions)
  function vary(o, x, V, list) { const o2 = { ...o }, p = x.pos || {};
    list.forEach(([k, mul, add, int, lo, hi]) => { if (p[k] || !V) return; const r = x.rs(), v0 = o[k], v = Math.max(lo, Math.min(hi, (int ? Math.round : (q) => Math.round(q * 10) / 10)(v0 * (1 + (2 * r - 1) * mul * V) + (2 * r - 1) * add * V)));
      o2[k] = v; x.note(k, v, `${v0} × (1 + (2r − 1) × ${mul} × ${V})${add ? ` + (2r − 1) × ${add} × ${V}` : ''}, r = ${r.toFixed(4)}`); });
    return o2; }
  function pickCol(o, x, cols) { let ci = o.hue; if (!ci) { const r = x.rs(); ci = 1 + Math.floor(r * cols.length); x.note('colours', `${ci} (${cols[ci - 1][0]})`, `slider 0 → by the seed: 1 + ⌊r × ${cols.length}⌋, r = ${r.toFixed(4)}`); }
    else x.note('colours', `${ci} (${cols[Math.min(ci, cols.length) - 1][0]})`, 'slider'); return cols[Math.min(ci, cols.length) - 1]; }
  const bloomVary = (id) => (o, x) => { const V = (o.vary || 0) / 100, cw = pickCol(o, x, BCOL[id]), pal = { outer: cw[1], inner: cw[2] }; if (cw[3]) pal.centre = cw[3]; if (cw[4]) pal.detail = cw[4];
    const o2 = vary(o, x, V, [['petals', 0.35, 0, 1, 3, 40], ['rings', 0.3, 0, 1, 1, 10], ['wide', 0.25, 0, 0, 10, 160], ['ruffle', 0, 30, 0, 0, 100], ['cup', 0, 30, 0, 0, 100],
      ['twist', 0, 30, 0, 0, 100], ['crad', 0.25, 0, 0, 0, 45], ['leaves', 0, 3, 1, 0, 8], ['size', 0.06, 0, 0, 40, 100]]);
    if (!(x.pos || {}).shape && V) { const r = x.rs(); if (r < V * 0.35) { const alt = BALT[id], k = alt[Math.floor(r / (V * 0.35) * alt.length)]; o2.shape = k; x.note('shape', `${k} (${SHAPE_N[k]})`, `r = ${r.toFixed(4)} < ${(V * 0.35).toFixed(2)} → another petal shape`); }
      else x.note('shape', `${o2.shape} (${SHAPE_N[o2.shape]})`, `r = ${r.toFixed(4)} ≥ ${(V * 0.35).toFixed(2)} → its own shape`); }
    x.o = o2; const g = bloomBase(o2, x); g.pal = pal; return g; };
  const addBloom = (id, l, tip, pal, d) => ABD_geo.addShape(id, { l, tip, mainPart: 'outer', pal, base: bloomVary(id), parts: BLOOM_PARTS,
    s: [...BS(d), ['hue', 'Colours', 0, 0, BCOL[id].length, `0 = by the seed; 1–${BCOL[id].length}: ${BCOL[id].map((c) => c[0]).join(', ')}`, 1],
      ['vary', 'Variety', 0, 60, 100, 'How far the seed may change the petals, rings, ruffle, cup, centre, leaves and petal shape (only the sliders you left at 0)']] });
  const LEAFG = '#2e7d32';
  addBloom('rose', 'Rose (from above)', 'Rings of round cupped petals round a tight spiral bud', { pad: '#3f8f3a', leaves: LEAFG, outer: '#d11a3a', inner: '#8c0a22', centre: '#9e0f2b', detail: '#f2c14e' },
    { rings: 6, petals: 5, size: 88, shrink: 80, wide: 105, shape: 0, ruffle: 8, cup: 75, shade: 70, twist: 62, centre: 4, crad: 22, leaves: 5, leaf: 40 });
  addBloom('peony', 'Peony (from above)', 'Many rings of ruffled petals with golden stamens in the middle', { pad: '#3f8f3a', leaves: '#2f7d32', outer: '#f08a7e', inner: '#f9c4b4', centre: '#f2c14e', detail: '#e8a317' },
    { rings: 7, petals: 9, grow: -8, size: 92, shrink: 84, wide: 95, shape: 4, ruffle: 55, cup: 60, shade: 55, twist: 50, centre: 3, crad: 14, leaves: 7, leaf: 48 });
  addBloom('daisy', 'Daisy (from above)', 'Thin white petals with small gaps round a domed yellow centre', { pad: '#3f8f3a', leaves: LEAFG, outer: '#ffffff', inner: '#f4f4f4', centre: '#ffc61a', detail: '#e09a00' },
    { rings: 2, petals: 24, grow: 0, size: 90, shrink: 93, wide: 16, shape: 3, cup: 0, shade: 22, twist: 50, centre: 6, crad: 19 });
  addBloom('sunflower', 'Sunflower (from above)', 'Two rings of pointed petals round a seed head in golden-angle spirals', { pad: '#3f8f3a', leaves: LEAFG, outer: '#f7c600', inner: '#e9a800', centre: '#6b4316', detail: '#2e1806' },
    { rings: 2, petals: 26, size: 94, shrink: 96, wide: 24, shape: 1, ruffle: 0, cup: 0, shade: 35, veins: 20, twist: 50, centre: 2, crad: 44, leaves: 12, leaf: 36 });
  addBloom('lily', 'Water lily (from above)', 'Pointed petals in rings on a lily pad', { pad: '#3f8f3a', leaves: LEAFG, outer: '#f7d9e8', inner: '#ec7fae', centre: '#f2c14e', detail: '#e8a317' },
    { rings: 4, petals: 8, size: 78, shrink: 80, wide: 42, shape: 1, cup: 55, shade: 45, twist: 50, centre: 3, crad: 12, pad: 1 });
  addBloom('dahlia', 'Dahlia (from above)', 'A ball of many tight rings of broad cupped petals (another petal shape by the seed: pointed or rolled cactus)', { pad: '#3f8f3a', leaves: LEAFG, outer: '#d9412b', inner: '#f6a33a', centre: '#c25a14', detail: '#7a2e05' },
    { rings: 8, petals: 12, grow: 4, size: 92, shrink: 86, wide: 72, shape: 0, cup: 65, shade: 55, twist: 50, centre: 1, crad: 6 });
  addBloom('poppy', 'Poppy (from above)', 'Four crinkled petals, a dark blotch, a ring of stamens and the seed pod', { pad: '#3f8f3a', leaves: LEAFG, outer: '#e3261b', inner: '#c81e14', centre: '#1c1c1c', detail: '#2b2b2b' },
    { rings: 2, petals: 4, size: 90, shrink: 70, wide: 125, shape: 0, ruffle: 55, cup: 25, shade: 45, veins: 30, twist: 50, centre: 5, crad: 20 });
  addBloom('hibiscus', 'Hibiscus (from above)', 'Five wide veined petals, dark in the throat, with stamens', { pad: '#3f8f3a', leaves: LEAFG, outer: '#e0283f', inner: '#b0122a', centre: '#6d0716', detail: '#f7d046' },
    { rings: 1, petals: 5, size: 94, shrink: 80, wide: 118, shape: 0, ruffle: 28, cup: 20, shade: 75, veins: 70, centre: 3, crad: 9 });

  // more kinds (2026-12-21): each a preset of the same engine + its own colourways (BCOL) and other petal shapes (BALT)
  Object.assign(BCOL, {
    gerbera: [['orange', '#ff8a3d', '#ff6d00', '#5d3a12', '#2e1806'], ['red', '#e53935', '#c62828', '#3e2410', '#1d0f05'], ['pink', '#f06292', '#f8bbd0', '#5d3a12', '#2e1806'],
      ['yellow', '#ffd54f', '#ffecb3', '#6d4c00', '#3a2800'], ['white', '#fafafa', '#eeeeee', '#7a6a20', '#3a3000'], ['hot pink', '#e91e63', '#ff80ab', '#3e1a25', '#1d0a10']],
    cosmos: [['pink', '#f48fb1', '#f8bbd0'], ['magenta', '#d81b60', '#f06292'], ['white', '#fdfdfd', '#f6eef2'], ['sulphur orange', '#ff9e2c', '#ffc46b'], ['chocolate', '#5d1a1a', '#7b2a2a', '#3a0c0c', '#ffb74d']],
    anemone: [['red', '#d50000', '#ff1744'], ['purple', '#6a1b9a', '#8e24aa'], ['blue violet', '#3d5afe', '#536dfe'], ['white', '#fafafa', '#f0f0f0'], ['pink', '#ec407a', '#f48fb1']],
    sakura: [['pale pink', '#fde4ec', '#f8bbd0'], ['white', '#ffffff', '#fdeef3'], ['deep pink', '#f48fb1', '#f06292']],
    marigold: [['orange', '#ff8f00', '#ffb300'], ['yellow', '#ffd600', '#ffea00'], ['french red-gold', '#b71c1c', '#ffb300'], ['lemon', '#fff176', '#fff59d'], ['gold', '#ffa000', '#ffd54f']],
    zinnia: [['red', '#e53935', '#c62828'], ['pink', '#f06292', '#ec407a'], ['orange', '#ff7043', '#f4511e'], ['lime', '#c6e377', '#aed581', '#5d2a0a'], ['purple', '#8e24aa', '#6a1b9a'], ['white', '#fafafa', '#eeeeee'], ['yellow', '#ffd54f', '#ffca28']],
    aster: [['lilac', '#b39ddb', '#d1c4e9'], ['purple', '#7e57c2', '#9575cd'], ['pink', '#f48fb1', '#f8bbd0'], ['white', '#fafafa', '#f0f0f0'], ['blue', '#7986cb', '#9fa8da']],
    mum: [['yellow', '#ffd54f', '#ffe082'], ['bronze', '#c66a2b', '#e9a05c'], ['white', '#fafafa', '#fff8e1'], ['burgundy', '#7b1f3a', '#a83a5a'], ['pink', '#f48fb1', '#f8bbd0'], ['lavender', '#b39ddb', '#d1c4e9']],
    lotus: [['pink', '#f8bbd0', '#ec407a'], ['white', '#fffdf8', '#fde4ec'], ['deep pink', '#ec407a', '#ad1457'], ['yellow', '#fff3a8', '#ffd54f']],
    camellia: [['red', '#d32f2f', '#b71c1c'], ['pink', '#f48fb1', '#ec407a'], ['white', '#fffdf8', '#f6efe4'], ['two-tone', '#fde4ec', '#d81b60'], ['coral', '#ff8a80', '#ff5252']],
    clematis: [['purple', '#7b3fa0', '#9c5cc4'], ['blue', '#4f6bd8', '#7189e6'], ['white', '#fafafa', '#f0f0f0'], ['pink', '#e68ab8', '#f3b6d4'], ['wine', '#8e1b3a', '#b0304f']],
    tulip: [['red', '#e53935', '#b71c1c'], ['yellow', '#ffd54f', '#ffb300'], ['pink', '#f48fb1', '#e91e63'], ['purple', '#7e57c2', '#4a148c'], ['white', '#fafafa', '#eeeeee'], ['orange', '#ff7043', '#e64a19'], ['flame', '#ffd54f', '#d32f2f']],
  });
  BCOL.poinsettia = [['red', '#c8102e', '#a50d26', '#e8c41a', '#3f8f3a'], ['white', '#f7f3e8', '#ece4cf', '#e8c41a', '#3f8f3a'], ['pink', '#f48fb1', '#ec6f9a', '#e8c41a', '#3f8f3a'],
    ['marble', '#fbe3e8', '#e57396', '#e8c41a', '#3f8f3a'], ['burgundy', '#7a0f2e', '#5c0a22', '#e8c41a', '#3f8f3a']];
  BALT.poinsettia = [1];
  addBloom('poinsettia', 'Poinsettia (from above)', 'Two rings of pointed veined bracts round a cluster of small yellow buds', { pad: '#3f8f3a', leaves: LEAFG, outer: '#c8102e', inner: '#a50d26', centre: '#e8c41a', detail: '#3f8f3a' },
    { rings: 2, petals: 6, size: 92, shrink: 70, wide: 46, shape: 1, cup: 10, shade: 45, veins: 55, twist: 50, centre: 1, crad: 9, leaves: 5, leaf: 45 });
  ABD_geo.flowerCols = BCOL;   // the colourways, for shapes that place flowers (the occasion wreaths)
  Object.assign(BALT, { gerbera: [0], cosmos: [0], anemone: [2], sakura: [0], marigold: [0], zinnia: [4], aster: [5], mum: [5], lotus: [0], camellia: [4], clematis: [3], tulip: [2] });
  addBloom('gerbera', 'Gerbera (from above)', 'Two rings of long strap petals, a short inner fringe and a dark eye', { pad: '#3f8f3a', leaves: LEAFG, outer: '#ff8a3d', inner: '#ff6d00', centre: '#5d3a12', detail: '#2e1806' },
    { rings: 2, petals: 22, size: 92, shrink: 76, wide: 19, shape: 3, shade: 35, twist: 50, centre: 2, crad: 24 });
  addBloom('cosmos', 'Cosmos (from above)', 'Eight broad petals with toothed tips round a small yellow dome', { pad: '#3f8f3a', leaves: LEAFG, outer: '#f48fb1', inner: '#f8bbd0', centre: '#ffc61a', detail: '#e09a00' },
    { rings: 1, petals: 8, size: 90, wide: 72, shape: 4, ruffle: 15, shade: 45, veins: 45, centre: 6, crad: 15 });
  addBloom('anemone', 'Anemone (from above)', 'Six round petals round a dark button ringed with dark stamens', { pad: '#3f8f3a', leaves: LEAFG, outer: '#d50000', inner: '#ff1744', centre: '#1a1a2e', detail: '#24243e' },
    { rings: 1, petals: 6, size: 90, wide: 100, shape: 0, ruffle: 10, cup: 20, shade: 55, veins: 20, centre: 3, crad: 22 });
  addBloom('sakura', 'Cherry blossom (from above)', 'Five notched petals with pink stamens', { pad: '#3f8f3a', leaves: LEAFG, outer: '#fde4ec', inner: '#f8bbd0', centre: '#e05a8a', detail: '#c2185b' },
    { rings: 1, petals: 5, size: 88, wide: 112, shape: 2, cup: 15, shade: 55, veins: 30, centre: 3, crad: 20 });
  addBloom('marigold', 'Marigold (from above)', 'A ball of many rings of frilled petals', { pad: '#3f8f3a', leaves: LEAFG, outer: '#ff8f00', inner: '#ffb300', centre: '#e65100', detail: '#bf360c' },
    { rings: 7, petals: 12, grow: 6, size: 90, shrink: 85, wide: 78, shape: 4, ruffle: 70, cup: 30, shade: 55, twist: 50, centre: 1, crad: 5 });
  addBloom('zinnia', 'Zinnia (from above)', 'Neat rings of rounded petals round a dark eye with yellow star florets', { pad: '#3f8f3a', leaves: LEAFG, outer: '#e53935', inner: '#c62828', centre: '#5d2a0a', detail: '#ffd54f' },
    { rings: 5, petals: 13, size: 90, shrink: 82, wide: 58, shape: 0, cup: 35, shade: 50, twist: 50, centre: 3, crad: 13 });
  addBloom('aster', 'Aster (from above)', 'Many thin petals in three rings round a yellow dome', { pad: '#3f8f3a', leaves: LEAFG, outer: '#b39ddb', inner: '#d1c4e9', centre: '#ffc61a', detail: '#e09a00' },
    { rings: 3, petals: 30, size: 90, shrink: 86, wide: 14, shape: 3, shade: 35, twist: 50, centre: 6, crad: 17 });
  addBloom('mum', 'Chrysanthemum (from above)', 'A dome of many rings of incurved petals (by the seed sometimes rolled spider petals)', { pad: '#3f8f3a', leaves: LEAFG, outer: '#ffd54f', inner: '#ffe082', centre: '#f9a825', detail: '#e65100' },
    { rings: 9, petals: 16, grow: 3, size: 92, shrink: 87, wide: 48, shape: 0, cup: 75, shade: 50, twist: 50, centre: 1, crad: 4 });
  addBloom('lotus', 'Lotus (from above)', 'Three rings of pointed cupped petals round a flat seed pod', { pad: '#3f8f3a', leaves: LEAFG, outer: '#f8bbd0', inner: '#ec407a', centre: '#c5d86d', detail: '#7a8a2a' },
    { rings: 3, petals: 8, size: 92, shrink: 74, wide: 58, shape: 1, cup: 65, shade: 50, veins: 35, twist: 50, centre: 1, crad: 16, pad: 1 });
  addBloom('camellia', 'Camellia (from above)', 'Rings of broad rounded petals round a tuft of yellow stamens', { pad: '#3f8f3a', leaves: LEAFG, outer: '#d32f2f', inner: '#b71c1c', centre: '#f2c14e', detail: '#e8a317' },
    { rings: 5, petals: 6, grow: 10, size: 92, shrink: 78, wide: 110, shape: 0, cup: 45, shade: 55, twist: 55, centre: 3, crad: 12, leaves: 4, leaf: 42 });
  addBloom('clematis', 'Clematis (from above)', 'Six pointed veined petals round a crown of pale stamens', { pad: '#3f8f3a', leaves: LEAFG, outer: '#7b3fa0', inner: '#9c5cc4', centre: '#f5f0d0', detail: '#efe2a0' },
    { rings: 1, petals: 6, size: 92, wide: 55, shape: 1, ruffle: 8, shade: 50, veins: 60, centre: 3, crad: 17 });
  addBloom('tulip', 'Tulip (from above)', 'Two rings of three deep cupped petals, a dark eye', { pad: '#3f8f3a', leaves: LEAFG, outer: '#e53935', inner: '#b71c1c', centre: '#1a1a1a', detail: '#3b3b3b' },
    { rings: 2, petals: 3, size: 86, shrink: 86, wide: 140, shape: 0, cup: 90, shade: 60, twist: 50, centre: 3, crad: 9, leaves: 2, leaf: 55 });

  // ================================================================ TREE FROM ABOVE: pot → soil → shadow → branches → back leaves → leaves → sunlit → leaf marks
  ABD_geo.addShape('canopy', { l: 'Tree from above (bonsai, park)', tip: 'Seen from straight above: branches spreading from the trunk under clumps of leaves, in a pot or on the ground', mainPart: 'leaves',
    pal: { pot: '#9a8f80', soil: '#4a3a2a', shadow: '#1b2a12', branches: '#6d4c32', back: '#2f6b2a', leaves: '#4f9a3c', light: '#8cc65a', marks: '#2c5e24' },
    s: [['style', 'Foliage', 0, 1, 3, 'Leafy clumps, small leaves (bonsai), round puffs, needle tufts', 1], ['spread', 'Spread', 40, 80, 96, 'How far the branches reach'], ['arms', 'Main branches', 2, 5, 9, 'Branches from the trunk', 1],
      ['depth', 'Splits', 1, 3, 4, 'How often the branches split', 1], ['clump', 'Clump size', 8, 18, 40, 'Size of each leaf clump'], ['gaps', 'Openness', 0, 40, 100, '0: a full crown · 100: open, the branches show'],
      ['pot', 'Pot', 0, 1, 1, 'A round pot (bonsai)', 1], ['potr', 'Pot size', 30, 62, 90, 'Pot size'], ['jag', 'Jagged', 0, 40, 80, 'Spiky clump edges']],
    base(o, x) { const segs = [], ends = [], L0 = o.spread * 0.42;
      const br = (p, a, len, wd, d) => { const e = pol(p[0], p[1], len, a), c = [(p[0] + e[0]) / 2 + (x.r() - 0.5) * len * 0.3 + x.j(len * 0.2), (p[1] + e[1]) / 2 + (x.r() - 0.5) * len * 0.3 + x.j(len * 0.2)];
        segs.push({ p, c, e, w0: wd, w1: wd * 0.62 }); ends.push({ e, d }); if (d >= o.depth) return; [-1, 1].forEach((sg) => br(e, a + sg * (0.35 + 0.3 * x.r()), len * (0.6 + 0.2 * x.r()), wd * 0.62, d + 1)); };
      const a0 = x.r() * TAU; for (let k = 0; k < o.arms; k++) br([100, 100], a0 + k * TAU / o.arms + x.j(0.5), L0 * (0.8 + 0.4 * x.r()), 8, 1);
      const R = o.clump, cl = [], lim = (v, r) => Math.max(2 + r, Math.min(198 - r, v));
      ends.forEach((t) => { if (t.d >= o.depth || x.r() * 100 > o.gaps) cl.push({ x: t.e[0], y: t.e[1], R: R * (0.8 + 0.4 * x.r()) }); });
      for (let k = Math.round((100 - o.gaps) / 100 * ends.length * 0.8); k > 0; k--) { const a = x.r() * TAU, rr = o.spread * 0.75 * Math.sqrt(x.r()); cl.push({ x: 100 + rr * Math.cos(a), y: 100 + rr * Math.sin(a), R: R * (0.8 + 0.4 * x.r()) }); }
      cl.forEach((c) => { c.x = lim(c.x, c.R); c.y = lim(c.y, c.R); });
      return { segs, cl, potR: o.potr }; },
    parts: [
      { id: 'pot', l: 'Pot', tip: 'The pot’s rim', draw: (x, c) => (x.o.pot ? x.F(circ(100, 100, x.geo.potR), c) + x.L2(circ(100, 100, x.geo.potR * 0.93), tone(x, c, 0.35), x.w * 0.6) : '') },
      { id: 'soil', l: 'Soil', tip: 'The soil in the pot', draw: (x, c) => { if (!x.o.pot) return ''; const R = x.geo.potR * 0.86; let sp = ''; if (x.mode === 'colour') for (let k = 0; k < 60; k++) { const p = pol(100, 100, R * Math.sqrt(x.r()), x.r() * TAU); sp += circ(p[0], p[1], 0.6 + x.r()); }
        return x.F(circ(100, 100, R), c) + (sp ? `<path d="${sp}" fill="${tone(x, c, 0.25)}"/>` : ''); } },
      { id: 'shadow', l: 'Shadow', tip: 'The crown’s shadow (colour)', colourOnly: true, draw: (x, c) => `<path d="${x.geo.cl.map((q) => circ(q.x + 5, q.y + 6, q.R)).join('')}" fill="${one(c)}" fill-opacity=".22"/>` },
      { id: 'branches', l: 'Branches', tip: 'The trunk and branches spreading out', draw: (x, c) => x.F(x.geo.segs.map((s) => ribbon(quad(s.p, s.c, s.e, 8), s.w0, s.w1)).join(''), c) + x.D(100, 100, 6, c) },
      { id: 'back', l: 'Back leaves', tip: 'The shaded under-layer of leaves (colour)', colourOnly: true, draw: (x, c) => x.F(x.geo.cl.map((q) => bunch(x.o.style, q.x + 2, q.y + 3, q.R * 1.1, x.r, x.o.jag / 100)).join(''), c) },
      { id: 'leaves', l: 'Leaves', tip: 'The leaf clumps', draw: (x, c) => sil(x, x.geo.cl.map((q) => bunch(x.mode === 'colour' || x.o.style !== 1 ? x.o.style : 0, q.x, q.y, q.R, x.r, x.o.jag / 100)).join(''), c) + (x.mode === 'bw' ? x.L2(x.geo.cl.filter(() => x.r() < 0.3).map((q) => `M${P(q.x - q.R * 0.5, q.y)}Q${P(q.x, q.y - q.R * 0.6)} ${P(q.x + q.R * 0.5, q.y)}`).join(''), c, x.w * 0.6) : '') },
      { id: 'light', l: 'Sunlit leaves', tip: 'Light on the top of each clump (colour)', colourOnly: true, draw: (x, c) => x.F(x.geo.cl.map((q) => bunch(x.o.style, q.x - q.R * 0.25, q.y - q.R * 0.28, q.R * 0.5, x.r, x.o.jag / 100)).join(''), c) },
      { id: 'marks', l: 'Leaf marks', tip: 'Little leaf marks for texture (colour)', colourOnly: true, draw: (x, c) => { let d = ''; x.geo.cl.forEach((q) => { for (let k = 0; k < 4; k++) { const p = pol(q.x, q.y, q.R * 0.7 * Math.sqrt(x.r()), x.r() * TAU); d += ellR(p[0], p[1], q.R * 0.16, q.R * 0.07, x.r() * 180); } }); return `<path d="${d}" fill="${one(c)}" fill-opacity=".55"/>`; } },
    ] });

  // ================================================================ SHRUB (side view): shadow → stems → back → leaves → sunlit → flowers
  const SHRUB_PROF = [(v) => 0.5 * Math.sqrt(Math.max(0, 1 - v * v)), (v) => 0.5 * Math.pow(Math.max(0, 1 - v * v), 0.3), (v) => 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.9)), 0.6), (v) => (v < 0.85 ? 0.5 : 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.85) / 0.15, 2))))];
  ABD_geo.addShape('shrub', { l: 'Shrub or bush', tip: 'A bush made of leaf clumps: dome, mound, column or clipped hedge, with flowers or berries', mainPart: 'leaves',
    pal: { shadow: '#3b4a2a', stems: '#6d4c32', back: '#2f6b2a', leaves: '#4f9a3c', light: '#8cc65a', flowers: ['#f06292', '#ffffff', '#ffd54f'] },
    s: [['form', 'Form', 0, 0, 3, 'Dome, wide mound, tall column, clipped hedge', 1], ['wide', 'Width', 30, 80, 96, 'How wide'], ['tall', 'Height', 20, 50, 90, 'How tall'],
      ['style', 'Foliage', 0, 0, 3, 'Leafy clumps, small leaves, round puffs, needle tufts', 1], ['clump', 'Clump size', 8, 16, 30, 'Size of each clump'], ['jag', 'Jagged', 0, 40, 80, 'Spiky edges'],
      ['flowers', 'Flowers', 0, 0, 60, 'Flowers or berries (0 none)', 1], ['fkind', 'Flower kind', 0, 1, 2, 'Berries, little flowers, blossoms', 1]],
    base(o, x) { const W = o.wide * 1.9, H = o.tall * 1.9, gy = 184 - o.clump * 0.5, hw = SHRUB_PROF[o.form] || SHRUB_PROF[0], cl = [], R = o.clump;
      for (let v = 0.04; v <= 1.001; v += R / H * 0.9) { const half = hw(v) * W; if (half < R * 0.3) continue; const y = gy - v * H + R * 0.4;
        for (let u = -half; u <= half + 0.1; u += R * 1.1) cl.push({ x: 100 + u + x.j(R * 0.4) + (x.r() - 0.5) * R * 0.3, y: y + x.j(R * 0.3), R: R * (0.8 + 0.4 * x.r()), edge: Math.abs(u) > half - R * 1.2 || v > 0.85 }); }
      cl.forEach((c) => { c.x = Math.max(c.R + 2, Math.min(198 - c.R, c.x)); c.y = Math.max(c.R + 2, Math.min(gy + 2, c.y)); }); cl.sort((a, b) => a.y - b.y); return { W, H, gy, cl }; },
    parts: [
      { id: 'shadow', l: 'Ground shadow', tip: 'The shadow on the ground (colour)', colourOnly: true, draw: (x, c) => `<path d="${ellR(100, x.geo.gy + 4, x.geo.W * 0.55, 6, 0)}" fill="${one(c)}" fill-opacity=".35"/>` },
      { id: 'stems', l: 'Stems', tip: 'Stems at the base', draw: (x, c) => { const g = x.geo; let d = ''; for (let k = 0; k < 5; k++) { const bx = 100 + (k - 2) * 5, tx = 100 + (k - 2) * g.W * 0.12; d += ribbon(quad([bx, g.gy + 2], [bx + (tx - bx) * 0.3, g.gy - g.H * 0.2], [tx, g.gy - g.H * 0.4], 8), 4, 1.6); } return x.F(d, c); } },
      { id: 'back', l: 'Back leaves', tip: 'The shaded under-layer (colour)', colourOnly: true, draw: (x, c) => x.F(x.geo.cl.map((q) => bunch(x.o.style, q.x + 2, q.y + 3, q.R * 1.12, x.r, x.o.jag / 100)).join(''), c) },
      { id: 'leaves', l: 'Leaves', tip: 'The leaf clumps', draw: (x, c) => sil(x, x.geo.cl.map((q) => bunch(x.mode === 'colour' || x.o.style !== 1 ? x.o.style : 0, q.x, q.y, q.R, x.r, x.o.jag / 100)).join(''), c) + (x.mode === 'bw' ? x.L2(x.geo.cl.filter(() => x.r() < 0.3).map((q) => `M${P(q.x - q.R * 0.5, q.y)}Q${P(q.x, q.y - q.R * 0.6)} ${P(q.x + q.R * 0.5, q.y)}`).join(''), c, x.w * 0.6) : '') },
      { id: 'light', l: 'Sunlit leaves', tip: 'Light on the top of the clumps (colour)', colourOnly: true, draw: (x, c) => x.F(x.geo.cl.filter((q) => q.edge || x.r() < 0.4).map((q) => bunch(x.o.style, q.x - q.R * 0.25, q.y - q.R * 0.3, q.R * 0.5, x.r, x.o.jag / 100)).join(''), c) },
      { id: 'flowers', l: 'Flowers', tip: 'Flowers or berries on the bush', draw: (x, c) => { const g = x.geo, n = x.o.flowers, cs = [].concat(c), k = x.o.fkind; let s = ''; if (!n || !g.cl.length) return '';
        for (let i = 0; i < n; i++) { const q = g.cl[Math.floor(x.r() * g.cl.length)], p = pol(q.x, q.y, q.R * 0.7 * x.r(), x.r() * TAU), col = cs[i % cs.length];
          if (k === 0) s += x.D(p[0], p[1], 2.4, col) + x.shine(circ(p[0] - 0.8, p[1] - 0.8, 0.7));
          else { const pr = k === 2 ? 3.4 : 2.2; let d = ''; for (let j = 0; j < 5; j++) { const pp = pol(p[0], p[1], pr, j * TAU / 5 + i); d += circ(pp[0], pp[1], pr * 0.62); } s += x.F(d, col) + x.D(p[0], p[1], pr * 0.45, '#f2b705'); } }
        return s; } },
    ] });

  // ================================================================ CONIFER (side view): trunk → back → boughs → sunlit → snow → cones
  function bough(L, o) { const fd = 1.5 + o.fringe * 0.06, m = Math.max(3, Math.round(L.hw / 4)), top = [L.cx, L.y - L.lh]; let d = `M${P(top[0], top[1])}Q${P(L.cx + L.hw * 0.55, L.y - L.lh * 0.35)} ${P(L.cx + L.hw, L.y + L.dr)}`;
    for (let k = 1; k <= 2 * m; k++) { const u = 1 - k / m, yb = L.y + L.dr * Math.pow(Math.abs(u), 1.5); d += `L${P(L.cx + L.hw * u, yb - (o.fringe > 0 && k % 2 ? fd : 0))}`; }
    return d + `Q${P(L.cx - L.hw * 0.55, L.y - L.lh * 0.35)} ${P(top[0], top[1])}Z`; }
  function pad(L, o, r) { const pts = [], N = 30, fd = 1.5 + o.fringe * 0.05; for (let i = 0; i < N; i++) { const a = i * TAU / N, s = Math.sin(a), rr = 1 - (s > 0 && i % 2 ? fd / (L.lh * 0.6) : 0) + (r() - 0.5) * 0.1; pts.push([L.cx + L.hw * Math.cos(a) * rr, L.y + L.lh * 0.45 * s * rr]); } return smoothLoop(pts); }
  ABD_geo.addShape('conifer', { l: 'Conifer (spruce, fir, cypress, pine)', tip: 'Layers of needled boughs, the lower ones wider; or cloud-like pads on a pine', mainPart: 'boughs',
    pal: { trunk: '#6d4c32', back: '#1d4a2b', boughs: '#2f6e3e', light: '#5e9e5a', snow: '#ffffff', cones: '#8a5a2b' },
    s: [['kind', 'Kind', 0, 0, 3, 'Spruce, fir (flat tiers), cypress (flame), pine (cloud pads)', 1], ['tall', 'Height', 50, 92, 96, 'How tall'], ['wide', 'Width', 25, 62, 95, 'How wide'],
      ['layers', 'Layers', 3, 9, 16, 'Layers of boughs', 1], ['droop', 'Droop', 0, 45, 100, 'How much the boughs hang'], ['fringe', 'Needles', 0, 55, 100, 'Needle points along each bough'],
      ['cones', 'Cones', 0, 0, 20, 'Cones hanging under the boughs', 1]],
    base(o, x) { const gy = 194, H = o.tall * 1.95, top = gy - H, W = o.wide * 1.95, L = [], k = o.kind;
      const prof = [(t) => Math.pow(t, 0.9), (t) => 0.15 + 0.85 * t, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)), 0.9) * 0.5, (t) => 0.5 + 0.3 * t][k] || ((t) => t);
      for (let i = 0; i < o.layers; i++) { const t = (i + 1) / o.layers, lh = H * 0.86 / o.layers * (k === 1 ? 1.2 : 1.7);
        if (k === 3) { const side = i % 2 ? -1 : 1, hw = W * 0.26 * prof(t) * (0.75 + 0.5 * x.r()); L.push({ y: top + H * 0.75 * t, hw, lh: lh * 0.9, dr: 0, cx: 100 + side * W * 0.2 * t + x.j(8) }); }
        else L.push({ y: top + H * 0.86 * t, hw: W / 2 * prof(t) * (1 + x.j(0.12)), lh, dr: o.droop / 100 * lh * 0.7 * (1 + x.j(0.3)), cx: 100 + x.j(3) }); }
      return { gy, top, H, W, L }; },
    parts: [
      { id: 'trunk', l: 'Trunk', tip: 'The trunk (and the pine’s branches out to its pads)', draw: (x, c) => { const g = x.geo, tw = Math.max(4, g.W * 0.05), yt = x.o.kind === 3 ? g.top + g.H * 0.2 : g.top + g.H * 0.6; let s = x.F(poly([[100 - tw * 0.6, yt], [100 + tw * 0.6, yt], [100 + tw, g.gy], [100 - tw, g.gy]], true), c);
        if (x.o.kind === 3) s += x.F(g.L.map((L) => ribbon(quad([100, L.y + L.lh * 0.6], [(100 + L.cx) / 2, L.y + L.lh * 0.5], [L.cx, L.y], 8), tw * 0.7, tw * 0.3)).join(''), c); return s; } },
      { id: 'back', l: 'Back boughs', tip: 'The shaded boughs behind', draw: (x, c) => { const o = x.o; return x.F(x.geo.L.slice().reverse().map((L) => (o.kind === 3 ? pad({ ...L, cx: L.cx + 2, y: L.y + 3, hw: L.hw * 1.06 }, o, x.r) : bough({ ...L, cx: L.cx + 2, y: L.y + 3, hw: L.hw * 1.05 }, o))).join(''), c); } },
      { id: 'boughs', l: 'Boughs', tip: 'The layers of boughs, lower ones first', draw: (x, c) => { const o = x.o; return x.geo.L.map((L, i) => ({ L, i })).reverse().map(({ L, i }) => x.F(o.kind === 3 ? pad(L, o, x.r) : bough(L, o), i % 2 && x.mode === 'colour' ? mix(one(c), '#000000', 0.12) : c)).join(''); } },
      { id: 'light', l: 'Sunlit edges', tip: 'Light along the top of each bough (colour)', colourOnly: true, draw: (x, c) => x.geo.L.map((L) => (x.o.kind === 3 ? `<path d="${ellR(L.cx - L.hw * 0.2, L.y - L.lh * 0.18, L.hw * 0.6, L.lh * 0.16, 0)}" fill="${one(c)}" fill-opacity=".7"/>`
        : `<path d="M${P(L.cx, L.y - L.lh)}Q${P(L.cx - L.hw * 0.5, L.y - L.lh * 0.3)} ${P(L.cx - L.hw * 0.85, L.y + L.dr * 0.7)}Q${P(L.cx - L.hw * 0.42, L.y - L.lh * 0.12)} ${P(L.cx, L.y - L.lh)}Z" fill="${one(c)}" fill-opacity=".7"/>`)).join('') },
      { id: 'snow', l: 'Snow', tip: 'Snow along the top of each bough (off at first: tick it)', off: true, draw: (x, c) => x.F(x.geo.L.map((L) => (x.o.kind === 3 ? ellR(L.cx, L.y - L.lh * 0.3, L.hw * 0.8, L.lh * 0.14, 0)
        : `M${P(L.cx, L.y - L.lh)}Q${P(L.cx + L.hw * 0.5, L.y - L.lh * 0.32)} ${P(L.cx + L.hw * 0.8, L.y + L.dr * 0.5)}Q${P(L.cx + L.hw * 0.45, L.y - L.lh * 0.08)} ${P(L.cx, L.y - L.lh * 0.6)}Q${P(L.cx - L.hw * 0.45, L.y - L.lh * 0.08)} ${P(L.cx - L.hw * 0.8, L.y + L.dr * 0.5)}Q${P(L.cx - L.hw * 0.5, L.y - L.lh * 0.32)} ${P(L.cx, L.y - L.lh)}Z`)).join(''), c) },
      { id: 'cones', l: 'Cones', tip: 'Cones hanging under the boughs', draw: (x, c) => { const g = x.geo, n = x.o.cones; let d = ''; for (let k = 0; k < n; k++) { const L = g.L[Math.floor(x.r() * g.L.length)], px = L.cx + (x.r() * 2 - 1) * L.hw * 0.7, py = L.y + L.dr * 0.4 + 5; d += ellR(px, py, 2.6, 5, 90); } return n ? x.F(d, c) : ''; } },
    ] });

  // ================================================================ PALM TREE: trunk → rings → back fronds → coconuts → fronds
  function frondPath(f, o) { let d = ''; const pts = f.pts, n = o.leaflets;
    for (let i = 1; i <= n; i++) { const t = i / (n + 1), j = Math.round(t * (pts.length - 1)), p = pts[j], q = pts[Math.min(pts.length - 1, j + 1)], th = Math.atan2(q[1] - p[1], q[0] - p[0]) || f.a, len = f.len * 0.34 * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (1 - 0.35 * t);
      [-1, 1].forEach((s) => { let a = th + s * 0.95; a += (Math.PI / 2 - a) * o.droop / 100 * 0.3; d += blade(p, a, len, len * 0.13); }); }
    return d; }
  ABD_geo.addShape('palm', { l: 'Palm tree', tip: 'A curved ringed trunk, coconuts and feathery fronds of many leaflets', mainPart: 'fronds',
    pal: { trunk: '#a27b52', rings: '#6e4f30', back: '#2e7d32', nuts: '#6b4a26', fronds: '#43a047' },
    s: [['tall', 'Height', 40, 80, 96, 'How tall'], ['lean', 'Lean', -30, 12, 30, 'Lean and curve of the trunk'], ['fronds', 'Fronds', 4, 9, 14, 'Fronds', 1], ['flen', 'Frond length', 30, 58, 75, 'How long the fronds are'],
      ['droop', 'Droop', 0, 55, 100, 'How much the fronds hang'], ['leaflets', 'Leaflets', 6, 18, 32, 'Leaflets on each side of a frond', 1], ['nuts', 'Coconuts', 0, 3, 7, 'Coconuts', 1], ['rings', 'Trunk rings', 4, 16, 30, 'Rings on the trunk', 1]],
    base(o, x) { const gy = 196, H = o.tall * 1.5, b = [100 - o.lean * 0.6, gy], tp = [100 + o.lean * 1.1, gy - H], ctl = [100 + o.lean * 1.4 + x.j(10), gy - H * 0.5], trunk = quad(b, ctl, tp, 28), fr = [];
      for (let k = 0; k < o.fronds; k++) { const a = (-90 + (k + 0.5) * 360 / o.fronds + x.j(15)) * RAD, len = o.flen * (0.85 + 0.3 * x.r()), dir = [Math.cos(a), Math.sin(a)], sag = o.droop / 100 * len * 0.65 * (1 - 0.4 * Math.max(0, -dir[1]));
        const end = [tp[0] + dir[0] * len, tp[1] + dir[1] * len * 0.8 + sag], c = [tp[0] + dir[0] * len * 0.55, tp[1] + dir[1] * len * 0.55 - len * 0.12];
        fr.push({ a, len, pts: quad(tp, c, [Math.max(3, Math.min(197, end[0])), Math.min(196, end[1])], 16), back: k % 2 === 1 }); }
      return { trunk, tp, fr }; },
    parts: [
      { id: 'trunk', l: 'Trunk', tip: 'The trunk', draw: (x, c) => x.F(ribbon(x.geo.trunk, 14, 7), c) },
      { id: 'rings', l: 'Trunk rings', tip: 'Rings round the trunk', draw: (x, c) => { const g = x.geo, n = x.o.rings; let d = ''; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, j = Math.round(t * (g.trunk.length - 1)), p = g.trunk[j], q = g.trunk[Math.min(g.trunk.length - 1, j + 1)], a = g.trunk[Math.max(0, j - 1)], dx = q[0] - a[0], dy = q[1] - a[1], m = Math.hypot(dx, dy) || 1, hw = (14 - 7 * t) / 2 * 0.9;
        d += `M${P(p[0] - dy / m * hw, p[1] + dx / m * hw)}Q${P(p[0] + dx / m * 2.5, p[1] + dy / m * 2.5)} ${P(p[0] + dy / m * hw, p[1] - dx / m * hw)}`; } return x.L2(d, c, x.w * 0.5); } },
      { id: 'back', l: 'Back fronds', tip: 'The fronds behind (darker)', draw: (x, c) => x.geo.fr.filter((f) => f.back).map((f) => x.L(poly(f.pts), c, x.w * 0.8) + x.F(frondPath(f, x.o), c)).join('') },
      { id: 'nuts', l: 'Coconuts', tip: 'Coconuts under the fronds', draw: (x, c) => { const g = x.geo; let s = ''; for (let k = 0; k < x.o.nuts; k++) { const a = (k / Math.max(1, x.o.nuts)) * Math.PI + 0.3 + x.j(0.3), p = pol(g.tp[0], g.tp[1] + 6, 6 + x.r() * 3, a); s += x.D(p[0], p[1], 5, c) + x.shine(circ(p[0] - 1.6, p[1] - 1.6, 1.4)); } return s; } },
      { id: 'fronds', l: 'Fronds', tip: 'The front fronds', draw: (x, c) => x.geo.fr.filter((f) => !f.back).map((f) => x.L(poly(f.pts), tone(x, c, -0.2), x.w * 0.8) + x.F(frondPath(f, x.o), c)).join('') },
    ] });

  // ================================================================ LEAF: stem → blade (holes cut in a monstera) → shading → veins
  function leafGeo(o, r) { const Lf = o.len * 1.75, W = Lf * o.wide / 100 * 0.5, k = o.type, teeth = o.teeth / 100, lobes = o.lobes, out = { Lf, holes: '', stemTo: 0, veins: '' };
    const sides = (hw, yOf, N) => { const L = [], R = []; for (let i = 0; i <= N; i++) { const t = i / N, cut = teeth > 0 && i % 2 ? 1 - teeth * 0.14 : 1, h = hw(t) * cut, y = yOf(t); L.push([-h, y]); R.push([h, y]); } return [...L, ...R.reverse().slice(1)]; };
    const sideVeins = (hw, n, yOf) => { let v = `M0 ${r2(yOf(0))}L0 ${r2(yOf(0.95))}`; for (let i = 1; i <= n; i++) { const t = 0.08 + 0.82 * i / (n + 1), y = yOf(t), y2 = yOf(Math.min(1, t + 0.1)), h = hw(Math.min(1, t + 0.1)) * 0.85; v += `M0 ${r2(y)}Q${r2(-h * 0.5)} ${r2((y + y2) / 2)} ${r2(-h)} ${r2(y2)}M0 ${r2(y)}Q${r2(h * 0.5)} ${r2((y + y2) / 2)} ${r2(h)} ${r2(y2)}`; } return v; };
    if (k === 1) {   // maple: 3 big pointed lobes + 2 small lower ones, each with a few teeth; U-shaped notches between (the seed varies each)
      const C = -Lf * 0.42, Rm = Lf * 0.5, nl = Math.max(3, Math.min(7, lobes)), side = (nl - 1) / 2, J = (a) => (r() * 2 - 1) * a, pts = [], vein = [];
      // lobe angles: the top one straight up, the others fanning down to about 100° each side; the lower ones shorter
      const lob = Array.from({ length: nl }, (_, q) => { const f = (q - side) / side, ang = -90 + f * (side >= 2 ? 112 : 70) + J(6), len = Rm * (1 - 0.42 * Math.pow(Math.abs(f), 1.6)) * (0.92 + J(0.08)); return { ang: ang * RAD, len, half: (Math.PI / nl) * (0.55 + J(0.06)) }; });
      const sinus = Rm * (0.3 + 0.1 * r()), nt = 1 + (teeth > 0.4 ? 2 : 1) + (r() < 0.5 ? 1 : 0), pol = (rr, a) => [rr * Math.cos(a), C + rr * Math.sin(a)];
      pts.push([0, C + sinus * 0.55]);   // the stem notch at the bottom
      lob.forEach((L, q) => { const a0 = L.ang - L.half, a1 = L.ang + L.half, prev = q ? lob[q - 1] : null;
        if (prev) { const am = (prev.ang + L.ang) / 2; pts.push(pol(sinus * 0.92, am - 0.05), pol(sinus, am), pol(sinus * 0.92, am + 0.05)); }   // the round bottom of the notch
        // a broad lobe: its width swells from the notch, then narrows to a sharp tip; teeth stick out along both sides
        const u = [Math.cos(L.ang), Math.sin(L.ang)], nv = [-u[1], u[0]], hw = (f) => L.len * 0.25 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * f)), at = (f, w) => [u[0] * (sinus + (L.len - sinus) * f) + nv[0] * w, C + u[1] * (sinus + (L.len - sinus) * f) + nv[1] * w];
        for (let t = 0; t < nt; t++) { const f0 = (t + 0.35) / (nt + 1), f1 = (t + 0.9) / (nt + 1); pts.push(at(f0, -hw(f0) * 0.84), at(f1, -hw(f1) * 1.12)); }
        pts.push(at(1, 0));
        for (let t = nt - 1; t >= 0; t--) { const f0 = (t + 0.35) / (nt + 1), f1 = (t + 0.9) / (nt + 1); pts.push(at(f1, hw(f1) * 1.12), at(f0, hw(f0) * 0.84)); }
        vein.push(`M0 ${r2(C + sinus * 0.55)}L${P(...pol(L.len * 0.9, L.ang))}`); });
      return { ...out, d: poly(pts, true), stemTo: C + sinus * 0.55, veins: vein.join('') }; }
    if (k === 2) {   // oak: long, widest past the middle, rounded lobes with deep narrow notches; the two sides offset; a round tip
      const n = Math.max(3, Math.min(9, lobes + (r() < 0.45 ? (r() < 0.5 ? -1 : 1) : 0))), depth = 0.42 + 0.2 * r(), sc = [0, 1].map(() => Array.from({ length: n + 1 }, () => 0.82 + 0.3 * r())), off = 0.25 + 0.25 * r();
      const env = (t) => W * 1.15 * Math.pow(Math.sin(Math.PI * Math.min(t, 0.985)), 0.5) * (0.55 + 0.6 * t) * (t > 0.85 ? 1 - Math.pow((t - 0.85) / 0.15, 2) * 0.55 : 1);
      const edge = (side, t) => { const u = t * n + (side ? off : 0), i = Math.floor(u), bump = Math.pow(Math.abs(Math.sin(Math.PI * u)), 0.45), lift = t < 0.12 ? t / 0.12 : 1; return env(t) * (1 - depth + depth * bump) * sc[side][Math.min(n, i)] * lift; };
      const N = 160, Lp = [], Rp = []; for (let q = 0; q <= N; q++) { const t = q / N, y = -Lf * t; Lp.push([-edge(0, t), y]); Rp.push([edge(1, t), y]); }
      let v = `M0 0L0 ${r2(-Lf * 0.97)}`; [0, 1].forEach((side) => { for (let i = 0; i < n; i++) { const t = (i + 0.5 - (side ? off : 0)) / n; if (t < 0.12 || t > 0.93) continue; const w = edge(side, t) * 0.85, sg = side ? 1 : -1; v += `M0 ${r2(-Lf * (t - 0.06))}Q${r2(sg * w * 0.45)} ${r2(-Lf * (t - 0.02))} ${r2(sg * w)} ${r2(-Lf * t)}`; } });
      return { ...out, d: smoothLoop([...Lp, ...Rp.reverse().slice(1, -1)]), veins: v }; }
    if (k === 4) {   // fern frond: pinnae along the rachis, each made of little leaflets (two levels: a fractal)
      let d = ''; const n = 10 + lobes * 2; for (let i = 0; i < n; i++) { const t = 0.06 + 0.92 * i / n, y = -Lf * t, len = W * 1.6 * Math.sin(Math.PI * (0.1 + 0.9 * t)) * (1 - 0.35 * t);
        [-1, 1].forEach((s) => { const a = (s < 0 ? Math.PI : 0) - s * 0.55, m = Math.max(3, Math.round(len / 4)); for (let q = 0; q < m; q++) { const f = q / m, p = [s * len * f * Math.cos(0.55) * 1, y - len * f * Math.sin(0.55)], sz = (len / m) * 0.95 * (1 - f * 0.6); d += ellR(p[0], p[1], sz * 0.7, sz * 0.42, a / RAD); } }); }
      return { ...out, d, veins: `M0 0L0 ${r2(-Lf * 0.98)}`, fern: true }; }
    if (k === 5) {   // ginkgo: a fan with a notch
      const B = -Lf * 0.42, Rg = Lf * 0.5, pts = [[0, B]]; for (let i = 0; i <= 40; i++) { const ph = (-90 - 75 + 150 * i / 40) * RAD, dd = (ph / RAD + 90) / 7, rr = Rg * (1 - 0.22 * Math.exp(-dd * dd)) * (1 + 0.025 * Math.sin(i * 1.7)); pts.push([rr * Math.cos(ph), B + rr * Math.sin(ph)]); }
      let v = ''; for (let i = 0; i <= 16; i++) { const ph = (-90 - 70 + 140 * i / 16) * RAD; v += `M0 ${r2(B)}L${P(Rg * 0.9 * Math.cos(ph), B + Rg * 0.9 * Math.sin(ph))}`; }
      return { ...out, d: smoothLoop(pts), stemTo: B, veins: v }; }
    if (k === 6 || k === 3) {   // heart (and monstera, a big heart with holes and slits)
      const Wk = k === 3 ? W * 1.1 : W, hw = (t) => Wk * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.7) * (1 - 0.2 * t), yOf = (t) => -Lf * t + Lf * 0.12 * Math.max(0, 1 - t / 0.2);
      const pts = [[0, -Lf * 0.03], ...sides(hw, yOf, 40).slice(0)], res = { ...out, d: teeth > 0 ? poly(pts, true) : smoothLoop(pts), stemTo: -Lf * 0.03, veins: sideVeins(hw, 6, yOf) };
      if (k === 3) { let h = ''; for (let i = 1; i <= lobes; i++) { const t = 0.16 + 0.68 * i / (lobes + 1), y = yOf(t), w = hw(t);
          [-1, 1].forEach((s) => { h += ellR(s * w * 0.32, y, Math.max(2, w * 0.1), Math.max(1.5, Lf * 0.022), s * 25); const y0 = y - Lf * 0.04; h += poly([[s * w * 0.55, y0], [s * w * 0.93, y0 - Lf * 0.05], [s * w * 0.93, y0 - Lf * 0.05 - 2.6], [s * w * 0.55, y0 - 2.4]], true); }); }
        res.holes = h; }
      return res; }
    const hw = k === 2 ? (t) => W * Math.pow(Math.sin(Math.PI * t), 0.75) * (1 - 0.25 * t) * (0.58 + 0.42 * Math.abs(Math.sin(t * Math.PI * lobes))) : (t) => W * Math.pow(Math.sin(Math.PI * t), 0.75) * (1 - 0.25 * t), yOf = (t) => -Lf * t;
    const pts = sides(hw, yOf, teeth > 0 || k === 2 ? 60 : 30);
    return { ...out, d: teeth > 0 ? poly(pts, true) : smoothLoop(pts), veins: sideVeins(hw, k === 2 ? lobes : 7, yOf) }; }
  ABD_geo.addShape('leaf1', { l: 'Leaf (maple, oak, monstera, fern…)', tip: 'One leaf: plain, maple, oak, monstera, fern frond, ginkgo or heart; stem, shading and veins as layers', mainPart: 'blade',
    pal: { stem: '#5d7f2d', blade: '#4caf50', shade: '#000000', veins: '#2e7d32' },
    s: [['type', 'Kind', 0, 0, 6, 'Plain, maple, oak, monstera, fern frond, ginkgo, heart', 1], ['len', 'Length', 50, 88, 98, 'How long'], ['wide', 'Width', 25, 55, 110, 'How wide'],
      ['tilt', 'Tilt', -50, -15, 50, 'Turn the leaf'], ['teeth', 'Teeth', 0, 0, 100, 'A saw-tooth edge'], ['lobes', 'Lobes', 3, 5, 9, 'Lobes (maple, oak), holes (monstera) or pinnae (fern)', 1],
      ['veins', 'Veins', 0, 60, 100, 'How strong the veins are'], ['shade', 'Shading', 0, 60, 100, 'Light and dark halves (colour)'], ['stem', 'Stem', 0, 1, 1, 'A stem', 1]],
    base(o, x) { const big = o.type === 3 || o.type === 6, g = leafGeo({ ...o, len: o.len * (big ? 0.85 : 1) }, x.r); g.bx = 100 - o.tilt * (o.type === 5 ? 0.9 : 0.5); g.by = 186 - (big ? g.Lf * 0.13 : 0); return g; },
    parts: (() => { const put = (x, s) => at(x.geo.bx, x.geo.by, x.o.tilt, s);
      return [
        { id: 'stem', l: 'Stem', tip: 'The leaf stalk', draw: (x, c) => (x.o.stem ? put(x, x.L(`M0 ${r2(Math.min(12, 196 - x.geo.by))}L0 ${r2(x.geo.stemTo)}`, c, x.w * 1.4 + 1)) : '') },
        { id: 'blade', l: 'Leaf', tip: 'The leaf blade (a monstera’s holes are cut out of it)', draw: (x, c) => put(x, x.F(x.geo.d + x.geo.holes, c, x.geo.holes ? ' fill-rule="evenodd"' : '')) },
        { id: 'shade', l: 'Shading', tip: 'A darker and a lighter half (colour)', colourOnly: true, draw: (x) => (x.o.shade > 0 && !x.geo.fern ? gradSide(x.uid + 'g') + put(x, `<path d="${x.geo.d + x.geo.holes}" fill="url(#${x.uid}g)" fill-rule="evenodd" opacity="${r2(x.o.shade / 100 * 1.6)}"/>`) : '') },
        { id: 'veins', l: 'Veins', tip: 'The midrib and veins', draw: (x, c) => (x.o.veins > 0 ? put(x, x.L2(x.geo.veins, c, x.w * (0.25 + 0.5 * x.o.veins / 100))) : '') },
      ]; })() });
})();
