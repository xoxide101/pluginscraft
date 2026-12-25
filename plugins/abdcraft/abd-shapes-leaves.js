/* ABDCraft shape plugin: the Leaf maker, after the botany charts. Four choices make any leaf:
   SHAPE (needle … pedate), MARGIN (the edge: entire, serrate, crenate, spiny…), VEINS (pinnate, palmate, parallel…) and
   ARRANGEMENT (one leaf, trifoliate, palmately compound, pinnate, bipinnate, fern frond, feathery, sprigs, rosette),
   coloured by SEASON (spring, summer, evergreen, the autumn colours and blends, frost, variegated, copper, blue-grey, silver).
   PLANT presets (lime, ash, rowan, horse chestnut, birch, ginkgo…) set the four choices; any slider you move wins.
   ABD_geo.leafKit.sprig(kind, length) gives the flowers their small compound leaves (pinnate, fern, feathery, trifoliate). */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P } = ABD_geo.lib;
  const RAD = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const sinp = (t) => Math.sin(Math.PI * cl(t, 0, 1));
  const frac = (v) => v - Math.floor(v);
  const hash = (i) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
  function cr(pts, n) { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } }
    out.push(pts[pts.length - 1].slice()); return out; }

  // ---------------------------------------------------------------- SHAPES: the right half of the blade, base (0,0) to tip (0,−1); v = the veins it usually has
  const orb = (t) => 0.5 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
  const SH = [
    ['Acicular', 'needle-shaped', { hw: (t) => 0.03 * Math.pow(sinp(t), 0.4) * (1 - 0.5 * t), v: 4 }],
    ['Linear', 'long and narrow, parallel sides (grass)', { hw: (t) => 0.07 * Math.pow(sinp(t), 0.22), v: 4 }],
    ['Subulate', 'awl-shaped, tapering from the base', { hw: (t) => 0.085 * Math.pow(1 - t, 0.9) * Math.min(1, t / 0.05), v: 4 }],
    ['Lanceolate', 'lance: pointed at both ends, widest below the middle', { hw: (t) => 0.16 * Math.pow(sinp(Math.pow(t, 0.78)), 0.85), v: 1 }],
    ['Elliptic', 'oval, widest in the middle', { hw: (t) => 0.27 * Math.pow(sinp(t), 0.75), v: 1 }],
    ['Ovate', 'egg-shaped, wide at the base', { hw: (t) => 0.32 * Math.pow(sinp(Math.pow(t, 0.68)), 0.7), v: 1 }],
    ['Obovate', 'egg-shaped, wide near the tip', { hw: (t) => 0.31 * Math.pow(sinp(Math.pow(t, 1.5)), 0.6), v: 1 }],
    ['Oblong', 'long with near-parallel sides', { hw: (t) => 0.2 * Math.pow(sinp(t), 0.3), v: 1 }],
    ['Orbicular', 'round', { hw: orb, v: 3 }],
    ['Acuminate', 'tapering to a long drip tip', { hw: (t) => 0.29 * Math.pow(sinp(Math.pow(t, 0.55)), 1.5), v: 2 }],
    ['Cordate', 'heart-shaped, the stalk in a notch', { pts: [[0, -0.1], [0.16, 0.04], [0.38, -0.05], [0.44, -0.28], [0.35, -0.55], [0.17, -0.8], [0, -1]], v: 3 }],
    ['Obcordate', 'heart-shaped, the notch at the tip (clover)', { pts: [[0, 0], [0.1, -0.22], [0.27, -0.52], [0.37, -0.8], [0.3, -0.97], [0.13, -0.98], [0, -0.87]], v: 1 }],
    ['Reniform', 'kidney-shaped, wider than long', { pts: [[0, -0.16], [0.24, 0.02], [0.52, -0.08], [0.6, -0.34], [0.45, -0.6], [0.2, -0.71], [0, -0.72]], v: 3 }],
    ['Deltoid', 'triangular (poplar, birch)', { hw: (t) => 0.46 * Math.min(1, t / 0.07) * Math.pow(1 - t, 1.05), v: 1 }],
    ['Rhomboid', 'diamond-shaped', { hw: (t) => 0.33 * (t < 0.45 ? t / 0.45 : (1 - t) / 0.55), v: 1 }],
    ['Spatulate', 'spoon-shaped', { hw: (t) => 0.05 * Math.pow(sinp(t), 0.4) + 0.26 * Math.pow(sinp(Math.pow(t, 2.4)), 0.55), v: 1 }],
    ['Cuneate', 'wedge-shaped, narrow at the base', { hw: (t) => 0.36 * t * (t < 0.78 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2))), v: 1 }],
    ['Sagittate', 'arrowhead: the base lobes point down', { pts: [[0, -0.12], [0.07, -0.08], [0.27, 0.18], [0.25, -0.03], [0.25, -0.3], [0.17, -0.6], [0.08, -0.82], [0, -1]], v: 3 }],
    ['Hastate', 'spear-shaped: the base lobes point out', { pts: [[0, -0.08], [0.09, -0.05], [0.38, 0.03], [0.36, -0.06], [0.13, -0.2], [0.13, -0.5], [0.07, -0.8], [0, -1]], v: 3 }],
    ['Falcate', 'sickle-shaped, curved', { hw: (t) => 0.14 * Math.pow(sinp(Math.pow(t, 0.8)), 0.8), curve: 0.4, v: 1 }],
    ['Aristate', 'with a bristle at the tip', { hw: (t) => (t < 0.86 ? 0.26 * Math.pow(sinp(t / 0.86), 0.75) : 0.006), v: 1 }],
    ['Truncate', 'squared-off tip', { hw: (t) => 0.3 * Math.pow(Math.sin(Math.PI / 2 * Math.min(1, t / 0.55)), 0.8) * (t > 0.95 ? (1 - t) / 0.05 : 1), v: 1 }],
    ['Obtuse', 'blunt, rounded tip', { hw: (t) => 0.26 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 2))) * Math.min(1, Math.pow(t / 0.3, 0.7)), v: 1 }],
    ['Flabellate', 'fan-shaped (ginkgo)', { pts: [[0, 0], [0.07, -0.22], [0.3, -0.55], [0.46, -0.76], [0.38, -0.9], [0.2, -0.97], [0, -0.95]], v: 8 }],
    ['Peltate', 'round, the stalk in the middle (nasturtium)', { hw: orb, pelt: true, v: 9 }],
    ['Lobed', 'pinnately lobed, rounded lobes', { hw: (t) => 0.3 * Math.pow(sinp(t), 0.7) * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(t * Math.PI * 3.5)), 0.6)), v: 1 }],
    ['Pinnatisect', 'cut almost to the midrib (dandelion)', { hw: (t) => 0.32 * Math.pow(sinp(t), 0.6) * (0.12 + 0.88 * Math.pow(Math.abs(Math.cos(t * Math.PI * 4.5)), 1.4)), v: 1 }],
    ['Palmate', 'palmately lobed, like a hand (ivy, plane)', { palm: [5, 0.42, 0.7], v: 3 }],
    ['Pedate', 'palmate with deep, divided lobes', { palm: [7, 0.16, 0.9], v: 3 }],
  ];
  const MG = [['Entire', 'smooth, no teeth'], ['Serrate', 'saw teeth pointing to the tip'], ['Doubly serrate', 'saw teeth with smaller teeth on them (elm, birch)'], ['Serrulate', 'fine saw teeth'],
    ['Dentate', 'teeth pointing straight out'], ['Denticulate', 'fine teeth pointing out'], ['Crenate', 'rounded teeth (scalloped)'], ['Ciliate', 'fringed with fine hairs'],
    ['Spiny', 'sharp spines (holly)'], ['Sinuate', 'deep, wavy in and out'], ['Undulate', 'gently wavy'], ['Lobate', 'shallow round lobes (oak-like edge)']];
  const VN = [['Pinnate', 'side veins in pairs off the midrib'], ['Arcuate', 'side veins curving toward the tip (dogwood)'], ['Palmate', 'main veins spreading from one point'], ['Parallel', 'veins side by side, base to tip (grass)'],
    ['Longitudinal', 'veins along the leaf, meeting at both ends (hosta)'], ['Reticulate', 'a fine net'], ['Cross-venulate', 'parallel veins with small cross links'], ['Dichotomous', 'veins forking in two again and again (ginkgo)'],
    ['Rotate', 'veins radiating from the middle (peltate leaves)'], ['None', 'no veins drawn']];
  const AR = [['One leaf', 'a single leaf on its stalk'], ['Trifoliate', 'three leaflets (clover)'], ['Palmately compound', 'leaflets from one point, like fingers (horse chestnut)'], ['Odd pinnate', 'leaflets in pairs and one at the tip (ash, rose)'],
    ['Even pinnate', 'leaflets in pairs, none at the tip'], ['Bipinnate', 'pinnate leaflets on pinnate side stems (mimosa)'], ['Feathery (tripinnate)', 'cut three times: fine and lacy (carrot, cosmos)'], ['Fern frond', 'a frond of many small leaflets, longest in the middle'],
    ['Alternate sprig', 'leaves taking turns up a stem'], ['Opposite sprig', 'leaves in pairs up a stem (mint)'], ['Whorled sprig', 'rings of leaves round a stem (bedstraw)'], ['Rosette', 'leaves in a ring from the middle (seen from above)']];
  // seasons: [name, blade, stem, veins, extra]   extra: blend (base → middle → tip), mix (leaflets in mixed colours), frost, spots, vari (cream margin)
  const SE = [['Spring', '#8bc34a', '#6f9a35', '#5f8f2a'], ['Summer', '#3f8f3a', '#4d6b2a', '#2a6a28'], ['Evergreen', '#2f5d34', '#4a3b25', '#1d4423'], ['Lime gold', '#c5d832', '#8aa02a', '#97aa1e'],
    ['Autumn yellow', '#f2c230', '#a77a2a', '#c7951a'], ['Autumn orange', '#e8892c', '#8a5a2a', '#b25e18'], ['Autumn red', '#c8372d', '#7a2a1d', '#8a2018'], ['Crimson / burgundy', '#7e1f2e', '#4a1a20', '#5a1420'],
    ['Autumn blend (green → gold → red)', '#6a9a3a', '#6d5a2a', '#8a5a1a', { blend: ['#5f9a3a', '#e8b030', '#c8372d'] }], ['Autumn blend (gold → orange)', '#f2c230', '#9a6a2a', '#b8701a', { blend: ['#f5d548', '#f0a830', '#d9602a'] }],
    ['Autumn mix (leaflets differ)', '#e8892c', '#7a5a2a', '#9a5a1a', { mix: ['#f2c230', '#c8372d', '#8bae3a'] }], ['Late autumn brown', '#a26b3c', '#6d4a2a', '#7a4a22', { spots: '#6a3f1e' }],
    ['Winter frost', '#7a9a86', '#5d5a4a', '#5a7a66', { frost: 1 }], ['Variegated (cream edge)', '#4f9a3c', '#5d7f2d', '#2e6a28', { vari: '#f2ecc0' }], ['Copper / purple', '#6e2f3f', '#4a2530', '#4a1e2a'],
    ['Blue-grey', '#7fa3a0', '#5f7f6a', '#5a807d'], ['Silver', '#b8c4bc', '#7f8f80', '#8f9f93']];
  const ix = (L, name) => L.findIndex((r) => r[0] === name) + 1;
  // plants: [name, shape, margin, veins, arrangement, season, pairs, width]
  const PL = [['Lime / linden', 'Cordate', 'Serrate', 'Palmate', 'One leaf', 'Summer'], ['Birch', 'Deltoid', 'Doubly serrate', 'Pinnate', 'One leaf', 'Autumn yellow'], ['Elm', 'Ovate', 'Doubly serrate', 'Pinnate', 'One leaf', 'Summer', 0, 10],
    ['Beech', 'Elliptic', 'Undulate', 'Pinnate', 'One leaf', 'Autumn blend (gold → orange)'], ['Hazel', 'Orbicular', 'Doubly serrate', 'Pinnate', 'One leaf', 'Spring'], ['Cherry', 'Acuminate', 'Serrate', 'Pinnate', 'One leaf', 'Autumn red'],
    ['Willow', 'Lanceolate', 'Serrulate', 'Pinnate', 'One leaf', 'Lime gold', 0, -40], ['Poplar / aspen', 'Deltoid', 'Crenate', 'Palmate', 'One leaf', 'Autumn yellow', 0, 15], ['Blackthorn', 'Obovate', 'Serrulate', 'Pinnate', 'One leaf', 'Summer'],
    ['Dogwood', 'Elliptic', 'Entire', 'Arcuate', 'One leaf', 'Crimson / burgundy'], ['Ginkgo', 'Flabellate', 'Entire', 'Dichotomous', 'One leaf', 'Autumn yellow'], ['Holly', 'Elliptic', 'Spiny', 'Pinnate', 'One leaf', 'Evergreen'],
    ['Ivy', 'Palmate', 'Entire', 'Palmate', 'One leaf', 'Evergreen'], ['Plane / sycamore', 'Palmate', 'Dentate', 'Palmate', 'One leaf', 'Autumn blend (green → gold → red)'], ['Fig', 'Palmate', 'Undulate', 'Palmate', 'One leaf', 'Summer', 0, 25],
    ['Hawthorn', 'Lobed', 'Serrate', 'Pinnate', 'One leaf', 'Autumn red', 0, 25], ['Arrowhead', 'Sagittate', 'Entire', 'Palmate', 'One leaf', 'Spring'], ['Nasturtium', 'Peltate', 'Undulate', 'Rotate', 'One leaf', 'Blue-grey'],
    ['Hosta', 'Ovate', 'Entire', 'Longitudinal', 'One leaf', 'Variegated (cream edge)', 0, 15], ['Grass blade', 'Linear', 'Entire', 'Parallel', 'One leaf', 'Spring'], ['Dandelion', 'Lobed', 'Dentate', 'Pinnate', 'Rosette', 'Spring', 7, -35],
    ['Clover', 'Obcordate', 'Entire', 'Pinnate', 'Trifoliate', 'Summer'], ['Horse chestnut', 'Obovate', 'Doubly serrate', 'Pinnate', 'Palmately compound', 'Autumn blend (gold → orange)', 3, -35], ['Ash', 'Lanceolate', 'Serrulate', 'Pinnate', 'Odd pinnate', 'Lime gold', 5],
    ['Rowan', 'Oblong', 'Serrate', 'Pinnate', 'Odd pinnate', 'Autumn mix (leaflets differ)', 7], ['Walnut', 'Elliptic', 'Entire', 'Pinnate', 'Odd pinnate', 'Autumn yellow', 4], ['Elder', 'Acuminate', 'Serrate', 'Pinnate', 'Odd pinnate', 'Summer', 3],
    ['Rose', 'Ovate', 'Serrate', 'Pinnate', 'Odd pinnate', 'Summer', 2], ['Sumac', 'Lanceolate', 'Serrate', 'Pinnate', 'Odd pinnate', 'Autumn red', 7], ['Mimosa / silk tree', 'Oblong', 'Entire', 'None', 'Bipinnate', 'Summer', 5],
    ['Carrot / cosmos', 'Linear', 'Entire', 'None', 'Feathery (tripinnate)', 'Spring'], ['Bracken fern', 'Oblong', 'Entire', 'None', 'Fern frond', 'Summer', 9], ['Fern in autumn', 'Obtuse', 'Entire', 'None', 'Fern frond', 'Late autumn brown', 9],
    ['Yew', 'Linear', 'Entire', 'None', 'Alternate sprig', 'Evergreen', 9], ['Mint / basil', 'Ovate', 'Serrate', 'Pinnate', 'Opposite sprig', 'Spring', 3], ['Bedstraw', 'Lanceolate', 'Entire', 'None', 'Whorled sprig', 'Spring', 4],
    ['Eucalyptus', 'Orbicular', 'Entire', 'Pinnate', 'Opposite sprig', 'Silver', 4], ['Olive', 'Lanceolate', 'Entire', 'None', 'Opposite sprig', 'Blue-grey', 5], ['Bay laurel', 'Elliptic', 'Undulate', 'Pinnate', 'Alternate sprig', 'Evergreen', 5],
    ['Copper beech', 'Elliptic', 'Undulate', 'Pinnate', 'One leaf', 'Copper / purple'], ['Frosted leaf', 'Ovate', 'Serrate', 'Pinnate', 'One leaf', 'Winter frost']]
    .map((p) => [p[0], ix(SH, p[1]), ix(MG, p[2]), ix(VN, p[3]), ix(AR, p[4]), ix(SE, p[5]), p[6] || 0, p[7] || 0]);
  const LEAFLETS = [4, 5, 6, 7, 8, 10, 12, 20, 23];   // shapes that suit leaflets (by the seed)

  // ---------------------------------------------------------------- one leaf in unit size (base 0,0, tip near 0,−1)
  const CACHE = new Map();
  function unitLeaf(si, mi, vi, wide, tooth, q) {   // q: 2 fine, 1 middle, 0 tiny (no teeth, midrib only)
    const key = [si, mi, vi, r2(wide), r2(tooth), q].join('|'); if (CACHE.has(key)) return CACHE.get(key);
    const D = SH[si - 1][2]; let R, stemTo = 0;
    if (D.hw) { R = []; const N = 200; for (let i = 0; i <= N; i++) { const t = i / N; R.push([D.hw(t) * wide, -t]); } R[0] = [0, 0]; R[N] = [0, -1]; if (D.pelt) stemTo = -0.5; }
    else if (D.pts) { R = cr(D.pts.map(([x, y]) => [x * wide, y]), 14); stemTo = D.pts[0][1]; }
    else { const [nl, inner, pw] = D.palm, sp = 125 / ((nl - 1) / 2), c = -0.52, Rr = 0.5; R = [[0, -0.32]]; stemTo = -0.32;
      for (let dd = 165; dd >= 0; dd -= 1) { const u = dd / sp, f = u - Math.round(u), g = 1 - Math.abs(2 * f), r = Rr * (inner + (1 - inner) * Math.pow(g, pw)) * (1 - 0.38 * Math.pow(dd / 165, 2));
        R.push([r * Math.sin(dd * RAD) * wide, c - r * Math.cos(dd * RAD)]); } }
    // even steps along the edge, then the margin pushes each point out (or in) along its normal
    const step = q === 2 ? (mi === 8 ? 0.0035 : 0.006) : q === 1 ? 0.016 : 0.15, rs = [R[0]];
    { let acc = 0; for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += d; while (acc >= step) { acc -= step; const f = 1 - acc / (d || 1); rs.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } } rs.push(R[R.length - 1]); }
    let maxW = 0; rs.forEach((p) => { maxW = Math.max(maxW, p[0]); });
    if (q > 0 && mi > 1) { const S = rs.length * step, a = 0.02 * tooth * Math.min(1, maxW / 0.22) * (D.palm ? 0.7 : 1), p = 0.055 * tooth * (q === 1 ? 1.6 : 1), out = [];
      const saw = (s, pp) => { const f = frac(s / pp); return f < 0.85 ? f / 0.85 : (1 - f) / 0.15; }, tri = (s, pp) => 1 - Math.abs(2 * frac(s / pp) - 1);
      for (let i = 0; i < rs.length; i++) { const s = i * step, qq = s / S, a0 = rs[Math.max(0, i - 1)], b0 = rs[Math.min(rs.length - 1, i + 1)], dx = b0[0] - a0[0], dy = b0[1] - a0[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
        const fade = sm(0.03, 0.14, qq) * sm(1, 0.93, qq); let off = 0;
        switch (mi) { case 2: off = a * saw(s, p); break; case 3: off = a * saw(s, p) + 0.45 * a * saw(s, p / 3); break; case 4: off = 0.45 * a * saw(s, p * 0.45); break; case 5: off = a * tri(s, p); break;
          case 6: off = 0.45 * a * tri(s, p * 0.45); break; case 7: off = a * Math.sqrt(Math.abs(Math.sin(Math.PI * s / p))); break; case 8: { const f = frac(s / (p * 0.5)); off = f < 0.3 ? a * 1.3 * (1 - Math.abs(f / 0.15 - 1)) : 0; break; }
          case 9: { const g = Math.abs(2 * frac(s / (p * 2.6)) - 1); off = a * (4 * Math.pow(g, 8) - 1.5 * (1 - g * g)); break; } case 10: off = a * 2 * Math.sin(2 * Math.PI * s / (p * 3)); break;
          case 11: off = a * 0.8 * Math.sin(2 * Math.PI * s / (p * 4.5)); break; case 12: off = a * 3 * (Math.pow(Math.abs(Math.sin(Math.PI * s / (p * 4))), 0.35) - 1); break; default: }
        out.push([Math.max(0, rs[i][0] + nx * off * fade), rs[i][1] + ny * off * fade]); }
      rs.splice(0, rs.length, ...out); }
    if (D.curve) rs.forEach((p) => { p[0] += D.curve * p[1] * p[1]; });
    const left = rs.map(([x, y]) => [D.curve ? 2 * D.curve * y * y - x : -x, y]);
    const loop = [...rs, ...left.slice(0, -1).reverse()];
    let tipY = 0; rs.forEach((p) => { tipY = Math.min(tipY, p[1]); });
    // the width at each height (for the veins)
    const B = 50, wb = new Array(B + 1).fill(0); rs.forEach(([x, y]) => { const b = Math.round(cl(-y / -tipY, 0, 1) * B); wb[b] = Math.max(wb[b], Math.abs(D.curve ? x - D.curve * y * y : x)); });
    for (let i = 1; i <= B; i++) if (!wb[i]) wb[i] = wb[i - 1]; const wAt = (t) => wb[Math.round(cl(t, 0, 1) * B)], cx = (y) => (D.curve ? D.curve * y * y : 0);
    const by = stemTo, H = tipY - by, Y = (t) => by + H * t, V = [];
    const vk = vi || D.v;
    if (q > 0 && vk !== 10) {
      const mid = [[cx(by), by], [cx(Y(0.5)), Y(0.5)], [cx(Y(0.97)), Y(0.97)]];
      const pinn = (n, arc) => { for (let i = 1; i <= n; i++) { const t = 0.08 + 0.8 * i / (n + 1), y0 = Y(t), y1 = Y(Math.min(1, t + (arc ? 0.3 : 0.13))), w1 = wAt(-y1 / -tipY) * (arc ? 0.7 : 0.92);
          [-1, 1].forEach((sg) => { const c0 = cx(y0); V.push(arc ? cr([[c0, y0], [c0 + sg * w1 * 0.75, Y(t + 0.1)], [cx(y1) + sg * w1 * 0.6, y1]], 6) : [[c0, y0], [c0 + sg * w1 * 0.55, (y0 + y1) / 2 + H * 0.01], [cx(y1) + sg * w1, y1]]); }); } };
      const par = (cross, conv) => { const n = Math.max(3, Math.round(maxW / 0.035)), lines = []; for (let j = 0; j < n; j++) { const f = -0.8 + 1.6 * j / (n - 1), L = [];
          for (let k = 0; k <= 20; k++) { const t = 0.02 + 0.96 * k / 20, y = Y(t); L.push([cx(y) + f * (conv ? maxW * 0.85 * Math.pow(sinp(t), 0.8) : wAt(-y / -tipY) * 0.9), y]); } lines.push(L); V.push(L); }
        if (cross) for (let j = 0; j < lines.length - 1; j++) for (let k = 2 + (j % 2); k < 19; k += 3) V.push([lines[j][k], lines[j + 1][k + 1]]); };
      const rays = (o, n, a0, a1) => { for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * RAD; let best = null, bd = -1;
          loop.forEach((p) => { const dx = p[0] - o[0], dy = p[1] - o[1], d = Math.hypot(dx, dy), da = Math.abs(Math.atan2(dx, -dy) - a); if (da < 0.12 && d > bd) { bd = d; best = p; } });
          if (best) V.push([o, [o[0] + (best[0] - o[0]) * 0.92, o[1] + (best[1] - o[1]) * 0.92]]); } };
      if (vk === 1) { V.push(mid); pinn(Math.round(5 + 3 * Math.min(1, -tipY)), false); }
      else if (vk === 2) { V.push(mid); pinn(4, true); }
      else if (vk === 3) { const o = [0, by]; rays(o, D.palm ? D.palm[0] : 5, D.palm ? -125 : -110, D.palm ? 125 : 110); V.push(mid); pinn(3, false); }
      else if (vk === 4) par(false, false); else if (vk === 5) par(false, true); else if (vk === 7) par(true, false);
      else if (vk === 6) { V.push(mid); pinn(5, false); const pts = []; for (let i = 0; i < 70; i++) { const t = 0.05 + 0.9 * hash(i + si), y = Y(t), w = wAt(t) * 0.92, x = cx(y) + (hash(i * 3.1 + 7) * 2 - 1) * w; pts.push([x, y]); }
        pts.forEach((p, i) => { const near = pts.map((q2, j) => [Math.hypot(q2[0] - p[0], q2[1] - p[1]), j]).filter((d) => d[1] !== i).sort((a2, b2) => a2[0] - b2[0]).slice(0, 2); near.forEach((d) => V.push([p, pts[d[1]]])); }); }
      else if (vk === 8) { const fork = (x0, y0, a, len, d) => { const x1 = x0 + Math.sin(a) * len, y1 = y0 - Math.cos(a) * len; V.push([[x0, y0], [x1, y1]]); if (d < 5) { fork(x1, y1, a - 0.2, len * 0.85, d + 1); fork(x1, y1, a + 0.2, len * 0.85, d + 1); } };
        fork(0, by, -0.5, -tipY * 0.2, 1); fork(0, by, 0.5, -tipY * 0.2, 1); }
      else if (vk === 9) rays([0, D.pelt ? -0.5 : Y(0.5)], 9, -170, 150);
      else V.push(mid);
    } else if (q === 0 && vk !== 10) V.push([[0, by], [0, Y(0.9)]]);
    const g = { loop, half: [[cx(by), by], ...left, [cx(tipY), tipY]], veins: V, stemTo, tipY, maxW };
    if (CACHE.size > 400) CACHE.clear(); CACHE.set(key, g); return g; }

  // ---------------------------------------------------------------- arrangements: leaves {x,y,a,L,lv} and stems {pts,lv}; working units, the base at 0,0, up = −y
  function arrange(ai, n, bend, S, rnd, leafletShape) {
    const leaves = [], stems = [], b = bend / 100;
    const axis = (x0, y0, a0, len, bb, m = 24) => { const pts = []; for (let i = 0; i <= m; i++) { const t = i / m, aa = (a0 + bb * 60 * t) * RAD; if (!i) { pts.push([x0, y0]); continue; } const p = pts[i - 1]; pts.push([p[0] + Math.sin(aa) * len / m, p[1] - Math.cos(aa) * len / m]); } return pts; };
    const along = (pts, t) => { const f = cl(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, a = pts[i], c = pts[i + 1]; return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, Math.atan2(c[0] - a[0], -(c[1] - a[1])) / RAD]; };
    const pinnate = (pts, t0, t1, np, Lf, ang, term, lv, taper) => { for (let i = 0; i < np; i++) { const t = np === 1 ? (t0 + t1) / 2 : t0 + (t1 - t0) * i / (np - 1), p = along(pts, t), L = Lf * (taper ? taper(t) : 1), ag = ang * (1 - 0.15 * t);
        leaves.push({ x: p[0], y: p[1], a: p[2] - ag, L, lv }); leaves.push({ x: p[0], y: p[1], a: p[2] + ag, L, lv }); }
      if (term) { const p = along(pts, 1); leaves.push({ x: p[0], y: p[1], a: p[2], L: Lf * (taper ? taper(1) : 1) * 1.05, lv }); } };
    if (ai === 1) { const P0 = S * 0.16; stems.push({ pts: axis(0, 0, 0, P0, b), lv: 0 }); const p = along(stems[0].pts, 1); leaves.push({ x: p[0], y: p[1], a: p[2], L: S * 0.82, lv: 0 }); }
    else if (ai === 2) { const st = axis(0, 0, 0, S * 0.45, b); stems.push({ pts: st, lv: 0 }); const p = along(st, 1), La = S * 0.44, sa = 58 + rnd() * 10; [-sa, 0, sa].forEach((d) => leaves.push({ x: p[0], y: p[1], a: p[2] + d, L: d ? La * 0.92 : La, lv: 1 })); }
    else if (ai === 3) { const st = axis(0, 0, 0, S * 0.42, b); stems.push({ pts: st, lv: 0 }); const p = along(st, 1), k = cl(n || (rnd() < 0.5 ? 2 : 3), 2, 4) * 2 + 1, mid = (k - 1) / 2;
      for (let i = 0; i < k; i++) { const d = (i - mid) * (Math.min(200, 40 * (k - 1)) / (k - 1)), L = S * 0.5 * (1 - 0.32 * Math.pow(Math.abs(i - mid) / mid, 2)), q = [p[0] + Math.sin((p[2] + d) * RAD) * S * 0.04, p[1] - Math.cos((p[2] + d) * RAD) * S * 0.04];
        stems.push({ pts: [[p[0], p[1]], q], lv: 2 }); leaves.push({ x: q[0], y: q[1], a: p[2] + d, L, lv: 1 }); } }
    else if (ai === 4 || ai === 5) { const st = axis(0, 0, 0, S, b); stems.push({ pts: st, lv: 0 }); const np = cl(n || 3 + Math.floor(rnd() * 4), 1, 12), Lf = Math.min(S * 0.31, S * 0.7 / np * 1.9);
      pinnate(st, 0.24, ai === 4 ? 0.88 : 0.95, np, Lf, 62, ai === 4, 1); }
    else if (ai === 6) { const st = axis(0, 0, 0, S, b); stems.push({ pts: st, lv: 0 }); const np = cl(n || 4 + Math.floor(rnd() * 2), 2, 8);
      for (let i = 0; i < np; i++) { const t = 0.2 + 0.72 * i / (np - 1 || 1), p = along(st, t), Pl = S * 0.42 * (1 - 0.35 * t), m = 7;
        [-1, 1].forEach((sg) => { const pn = axis(p[0], p[1], p[2] + sg * 58, Pl, -sg * 0.15, 12); stems.push({ pts: pn, lv: 1 }); pinnate(pn, 0.12, 0.95, m, Pl / m * 1.25, 72, true, 2); }); }
      const tp = along(st, 1), pn = axis(tp[0], tp[1], tp[2], S * 0.22, 0, 8); stems.push({ pts: pn, lv: 1 }); pinnate(pn, 0.1, 0.95, 5, S * 0.22 / 5 * 1.25, 72, true, 2); }
    else if (ai === 7) { const st = axis(0, 0, 0, S, b); stems.push({ pts: st, lv: 0 }); const np = cl(n || 5, 3, 8);
      const sub = (p, a, len, lv) => { const pn = axis(p[0], p[1], a, len, 0, 8); stems.push({ pts: pn, lv }); return pn; };
      for (let i = 0; i < np; i++) { const t = 0.18 + 0.75 * i / (np - 1), p = along(st, t), Pl = S * 0.42 * (1 - 0.4 * t);
        [-1, 1].forEach((sg) => { const pn = sub(p, p[2] + sg * 55, Pl, 1); for (let j = 0; j < 4; j++) { const u = 0.15 + 0.75 * j / 3, q = along(pn, u), sl = Pl * 0.42 * (1 - 0.45 * u);
            [-1, 1].forEach((s2) => { const sp = sub(q, q[2] + s2 * 50, sl, 2); pinnate(sp, 0.2, 0.9, 3, sl / 3 * 1.3, 48, true, 3); }); } }); } }
    else if (ai === 8) { const st = axis(0, 0, 0, S, b); stems.push({ pts: st, lv: 0 }); const np = cl(n || 8 + Math.floor(rnd() * 3), 4, 16);
      for (let i = 0; i < np; i++) { const t = 0.12 + 0.86 * i / (np - 1), p = along(st, t), Pl = S * 0.5 * Math.pow(sinp(0.08 + 0.9 * t), 0.8) * (1 - 0.45 * t), m = Math.max(3, Math.round(Pl / (S * 0.04)));
        [-1, 1].forEach((sg) => { const pn = axis(p[0], p[1], p[2] + sg * (68 - 15 * t), Pl, -sg * 0.1, 10); stems.push({ pts: pn, lv: 1 }); pinnate(pn, 0.06, 0.94, m, Math.min(Pl / m * 1.15, S * 0.86 / np * 0.42), 78, true, 2, (u) => 1 - 0.4 * u); }); } }
    else if (ai >= 9 && ai <= 11) { const st = axis(0, 0, 0, S, b); stems.push({ pts: st, lv: 0 }); const nn = cl(n || (ai === 9 ? 6 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 2)), 2, 14);
      for (let i = 0; i < nn; i++) { const t = 0.14 + 0.8 * (i + 0.5) / nn, p = along(st, t), L = S * 0.34 * (1 - 0.35 * t);
        if (ai === 9) { const sg = i % 2 ? 1 : -1, q = [p[0] + Math.sin((p[2] + sg * 55) * RAD) * S * 0.03, p[1] - Math.cos((p[2] + sg * 55) * RAD) * S * 0.03]; stems.push({ pts: [[p[0], p[1]], q], lv: 2 }); leaves.push({ x: q[0], y: q[1], a: p[2] + sg * 55, L, lv: 1 }); }
        else if (ai === 10) [-1, 1].forEach((sg) => leaves.push({ x: p[0], y: p[1], a: p[2] + sg * 60, L, lv: 1 }));
        else [-80, -35, 35, 80].forEach((d) => leaves.push({ x: p[0], y: p[1], a: p[2] + d, L: L * (Math.abs(d) < 50 ? 0.85 : 1), lv: 1 })); }
      const tp = along(st, 1); leaves.push({ x: tp[0], y: tp[1], a: tp[2], L: S * 0.2, lv: 1 }); if (ai === 10) [-1, 1].forEach((sg) => leaves.push({ x: tp[0], y: tp[1], a: tp[2] + sg * 35, L: S * 0.16, lv: 1 })); }
    else { const nn = cl(n || 7 + Math.floor(rnd() * 5), 4, 16), c = [0, -S * 0.5]; for (let i = 0; i < nn; i++) leaves.push({ x: c[0], y: c[1], a: i * 360 / nn + (rnd() * 2 - 1) * 8, L: S * 0.48 * (0.9 + rnd() * 0.15), lv: 0 });
      for (let i = 0; i < Math.round(nn / 2); i++) leaves.push({ x: c[0], y: c[1], a: (i + 0.5) * 720 / nn + 10, L: S * 0.3, lv: 0 }); }
    return { leaves, stems }; }

  // ---------------------------------------------------------------- build: unit leaves placed, fitted into the 200 box, as path strings
  function build(c) {   // c: {si, mi, vi, ai, wide, tooth, n, bend, tilt, size, seed, lshape}
    const rnd = ABD_geo.rnd ? ABD_geo.rnd(c.seed || 1) : Math.random, S = 150, A = arrange(c.ai, c.n, c.bend, S, rnd);
    const tr = c.tilt * RAD, ct = Math.cos(tr), st = Math.sin(tr), T = (p) => [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct];
    const many = A.leaves.length, qMax = many > 250 ? 0 : many > 90 ? 1 : 2;   // the more leaflets, the less detail each needs (packs stay small)
    const placed = A.leaves.map((l) => { const L = l.L, q = Math.min(qMax, L > 38 ? 2 : L > 14 ? 1 : 0), si = c.ai > 1 && l.lv > 0 && c.lshape ? c.lshape : c.si, u = unitLeaf(si, c.mi, c.vi, c.wide, c.tooth, q), a = l.a * RAD, ca = Math.cos(a), sa = Math.sin(a), off = -u.stemTo;
      const f = (p) => { const x = p[0] * L, y = (p[1] + off) * L; return T([l.x + x * ca - y * sa, l.y + x * sa + y * ca]); }; return { l, u, f, q }; });
    const stems = A.stems.map((s) => ({ pts: s.pts.map(T), lv: s.lv }));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
    placed.forEach((pl) => pl.u.loop.forEach((p, i) => { if (i % 4 === 0) grow(pl.f(p)); })); stems.forEach((s) => s.pts.forEach(grow));
    const tgt = 182 * (c.size || 82) / 88, k = Math.min(tgt / Math.max(1, x1 - x0), tgt / Math.max(1, y1 - y0)), ox = 100 - (x0 + x1) / 2 * k, oy = 100 - (y0 + y1) / 2 * k, r1 = (v) => Math.round(v * 10) / 10, F = (p) => r1(p[0] * k + ox) + ' ' + r1(p[1] * k + oy);   // 0.1 is sharp at 2400 px and keeps packs small
    const pathOf = (pts, close) => 'M' + pts.map(F).join('L') + (close ? 'Z' : '');
    const out = { blade: [], half: [], inner: [], veins: '', stems: [[], [], [], []], k, Lmed: 0, leaves: placed.length };
    const Ls = placed.map((pl) => pl.l.L * k).sort((a2, b2) => a2 - b2); out.Lmed = Ls[Math.floor(Ls.length / 2)] || 20;
    placed.forEach((pl, i) => { const g = Math.floor(hash(i * 7.7 + (c.seed || 1)) * 3), d = pathOf(pl.u.loop.map(pl.f), true); (out.blade[g] = out.blade[g] || []).push(d);
      if (c.half && pl.q > 0) out.half.push(pathOf(pl.u.half.map(pl.f), true)); const my = (pl.u.stemTo + pl.u.tipY) / 2;   // only what this picture uses: the shaded half, the variegated middle
      if (c.inner) out.inner.push(pathOf(pl.u.loop.map((p) => pl.f([p[0] * 0.7, my + (p[1] - my) * 0.86])), true));
      pl.u.veins.forEach((v) => { out.veins += pathOf(v.map(pl.f)); }); });
    stems.forEach((s) => { out.stems[s.lv].push(pathOf(s.pts)); });
    out.all = out.blade.flat().join(''); return out; }

  ABD_geo.addShape('botleaf', { l: 'Leaf maker (shape, edge, veins, season)', grp: 'Plants & flowers', tip: 'Any leaf from the botany charts: Shape (needle to pedate), Margin (the edge), Veins and Arrangement (one leaf, trifoliate, pinnate, fern, sprigs…), in a Season’s colours; Plant presets (lime, ash, rowan, horse chestnut, ginkgo…) set them all',
    mainPart: 'blade', pal: { stem: '#4d6b2a', blade: '#3f8f3a', shade: '#000000', veins: '#2a6a28' },
    s: [['plant', 'Plant', 0, 0, PL.length, '0 = build it from the choices below (by the seed); ' + PL.map((p, i) => `${i + 1} ${p[0]}`).join(', '), 1],
      ['shape', 'Shape', 0, 0, SH.length, '0 = by the plant or the seed; ' + SH.map((s, i) => `${i + 1} ${s[0]} (${s[1]})`).join(', '), 1],
      ['margin', 'Margin (edge)', 0, 0, MG.length, '0 = by the plant or the seed; ' + MG.map((s, i) => `${i + 1} ${s[0]} (${s[1]})`).join(', '), 1],
      ['veins', 'Veins', 0, 0, VN.length, '0 = by the shape; ' + VN.map((s, i) => `${i + 1} ${s[0]} (${s[1]})`).join(', '), 1],
      ['arr', 'Arrangement', 0, 0, AR.length, '0 = by the plant or the seed; ' + AR.map((s, i) => `${i + 1} ${s[0]} (${s[1]})`).join(', '), 1],
      ['season', 'Season / colour', 0, 0, SE.length, '0 = by the plant or the seed; ' + SE.map((s, i) => `${i + 1} ${s[0]}`).join(', '), 1],
      ['pairs', 'Leaflets', 0, 0, 16, '0 = by the plant or the seed; pairs of leaflets (pinnate), fingers (palmate), pinnae (fern) or leaves on a sprig', 1],
      ['wide', 'Width', -60, 0, 60, 'Narrower (−) or wider (+) than the shape’s own'], ['tooth', 'Tooth size', -80, 0, 80, 'Smaller (−) or bigger (+) teeth on the edge'],
      ['bend', 'Bend', -50, 0, 50, 'Bend the stem (− left, + right)'], ['vstr', 'Vein strength', 0, 60, 100, 'How strong the veins are (0 = none)'], ['shade', 'Shading', 0, 45, 100, 'A darker half along the midrib (colour)'],
      ['size', 'Size', 55, 82, 92, 'How big'], ['tilt', 'Tilt', -60, 0, 60, 'Turn it']],
    base(o, x) { const rs = x.rs; let pl = o.plant;
      if (!pl && rs() < 0.6) { pl = 1 + Math.floor(rs() * PL.length); x.note('plant', PL[pl - 1][0], 'slider 0 → by the seed (6 in 10 pick a plant)'); } else if (o.plant) x.note('plant', PL[pl - 1][0], 'slider');
      const pre = pl ? PL[pl - 1] : null;
      const ai = o.arr || (pre ? pre[4] : (rs() < 0.5 ? 1 : 1 + Math.floor(rs() * AR.length)));
      const si = o.shape || (pre ? pre[1] : (ai > 1 && ai !== 12 ? LEAFLETS[Math.floor(rs() * LEAFLETS.length)] : 1 + Math.floor(rs() * SH.length)));
      const mi = o.margin || (pre ? pre[2] : (rs() < 0.35 ? 1 : 1 + Math.floor(rs() * MG.length)));
      const vi = o.veins || (pre ? pre[3] : 0);
      const r0 = rs(), se = o.season || (pre ? pre[5] : (r0 < 0.45 ? 1 + Math.floor(rs() * 3) : r0 < 0.85 ? 5 + Math.floor(rs() * 8) : 1 + Math.floor(rs() * SE.length)));
      const n = o.pairs || (pre ? pre[6] : 0), wide = 1 + ((o.wide || 0) + (pre && !o.wide ? pre[7] : 0)) / 100, tooth = 1 + (o.tooth || 0) / 100;
      x.note('shape', SH[si - 1][0], o.shape ? 'slider' : pre ? 'the plant' : 'by the seed'); x.note('margin', MG[mi - 1][0], o.margin ? 'slider' : pre ? 'the plant' : 'by the seed');
      x.note('veins', VN[(vi || SH[si - 1][2].v) - 1][0], o.veins ? 'slider' : pre ? 'the plant' : 'the shape’s own'); x.note('arrangement', AR[ai - 1][0], o.arr ? 'slider' : pre ? 'the plant' : 'by the seed'); x.note('season', SE[se - 1][0], o.season ? 'slider' : pre ? 'the plant' : 'by the seed');
      const seed = Math.floor(rs() * 1e6) + 1, lshape = ai === 8 && !o.shape && !pre ? 8 : 0;
      const S = SE[se - 1], B = build({ si, mi, vi, ai, wide, tooth, n, bend: o.bend || 0, tilt: o.tilt || 0, size: o.size, seed, lshape, half: x.mode === 'colour' && o.shade > 0, inner: x.mode === 'colour' && !!(S[4] && S[4].vari) });
      return { pal: { blade: S[1], stem: S[2], veins: S[3] }, B, S, ai }; },
    parts: [
      { id: 'stem', l: 'Stems', tip: 'The stalk, the rachis and the side stems', draw: (x, c) => { const B = x.geo.B, ws = [2.6, 1.5, 0.9, 0.6].map((w) => Math.max(0.35, w * Math.min(1.4, B.k * 1.1)));
        return B.stems.map((L, lv) => (L.length ? x.L(L.join(''), c, ws[lv]) : '')).join(''); } },
      { id: 'blade', l: 'Leaves', tip: 'The leaf blades', draw: (x, c) => { const B = x.geo.B, X = x.geo.S[4] || {}, own = x.userCol && x.userCol('blade'), col = x.mode === 'colour' && !own;
        let s = '';
        if (col && X.mix) s = B.blade.map((L, g) => (L && L.length ? x.F(L.join(''), g === 0 ? c : X.mix[g - 1]) : '')).join('');
        else s = x.F(B.all, col && X.vari ? X.vari : c);
        if (col && X.vari) s += x.F(B.inner.join(''), c);
        if (col && X.blend) s += `<linearGradient id="${x.uid}lb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${X.blend[0]}"/><stop offset=".55" stop-color="${X.blend[1]}"/><stop offset="1" stop-color="${X.blend[2]}"/></linearGradient><path d="${B.all}" fill="url(#${x.uid}lb)" opacity=".92"/>`;
        if (col && X.spots) { let d = ''; for (let i = 0; i < Math.min(60, B.leaves * 2); i++) { const h = hash(i * 9.3 + 1), v = hash(i * 4.7 + 2); d += `M${P(30 + h * 140, 30 + v * 140)}m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0`; }
          s += `<clipPath id="${x.uid}ls"><path d="${B.all}"/></clipPath><path d="${d}" fill="${X.spots}" opacity=".55" clip-path="url(#${x.uid}ls)"/>`; }
        if (col && X.frost) s += `<clipPath id="${x.uid}lf"><path d="${B.all}"/></clipPath><path d="${B.all}" fill="none" stroke="#ffffff" stroke-width="${r2(Math.max(1, B.Lmed * 0.05))}" opacity=".7" clip-path="url(#${x.uid}lf)"/>`;
        return s; } },
      { id: 'shade', l: 'Shading', tip: 'A darker half along the midrib (colour)', colourOnly: true, draw: (x, c) => (x.mode === 'colour' && x.o.shade > 0 ? `<path d="${x.geo.B.half.join('')}" fill="${c}" opacity="${r2(x.o.shade / 100 * 0.28)}"/>` : '') },
      { id: 'veins', l: 'Veins', tip: 'The midrib and veins, inside the leaves', draw: (x, c) => { const B = x.geo.B; if (!B.veins || !(x.o.vstr > 0)) return ''; const w = cl(B.Lmed * 0.012, 0.3, 1.5) * (0.4 + 0.8 * x.o.vstr / 100);
        return `<clipPath id="${x.uid}lv"><path d="${B.all}"/></clipPath><g clip-path="url(#${x.uid}lv)">${x.L2(B.veins, c, w)}</g>`; } },
    ] });

  // ---------------------------------------------------------------- for the flowers: a small compound leaf along +x, base at 0,0, as one filled path (leaflets + rachis)
  const ribbonD = (pts, w) => { const A = [], Bb = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d * w / 2, ny = dx / d * w / 2; A.push([p[0] + nx, p[1] + ny]); Bb.push([p[0] - nx, p[1] - ny]); });
    return 'M' + [...A, ...Bb.reverse()].map((p) => P(p[0], p[1])).join('L') + 'Z'; };
  ABD_geo.leafKit = { shapes: SH.map((s) => s[0]), margins: MG.map((s) => s[0]), veins: VN.map((s) => s[0]), arrangements: AR.map((s) => s[0]), seasons: SE.map((s) => s[0]), plants: PL.map((p) => p[0]), unitLeaf,
    sprig(kind, Lg) {   // 1 pinnate, 2 fern, 3 feathery, 4 trifoliate
      const cfg = [[4, ix(SH, 'Elliptic'), 3], [8, ix(SH, 'Oblong'), 9], [7, ix(SH, 'Linear'), 3], [2, ix(SH, 'Obovate'), 0]][cl(kind, 1, 4) - 1], S = 100;
      const A = arrange(cfg[0], cfg[2], 0, S, () => 0.5); let x1 = 1e-9, ys = 0; A.leaves.forEach((l) => { ys = Math.min(ys, l.y - l.L); }); A.stems.forEach((s) => s.pts.forEach((p) => { ys = Math.min(ys, p[1]); }));
      const k = Lg / Math.max(1, -ys), R = (p) => [-p[1] * k, p[0] * k]; let d = '';
      A.leaves.forEach((l) => { const u = unitLeaf(cfg[1], 1, 10, 1, 1, l.L * k > 11 ? 1 : 0), a = l.a * RAD, ca = Math.cos(a), sa = Math.sin(a);
        d += 'M' + u.loop.map((p) => { const xx = p[0] * l.L, yy = p[1] * l.L; return R([l.x + xx * ca - yy * sa, l.y + xx * sa + yy * ca]); }).map((p) => P(p[0], p[1])).join('L') + 'Z'; x1 = Math.max(x1, 1); });
      A.stems.forEach((s) => { d += ribbonD(s.pts.map(R), Math.max(0.6, (s.lv ? 0.8 : 1.6) * Math.min(1.2, Lg / 40))); });
      return d; } };
})();
