/* ABDCraft shape plugins, set 3: Christmas things with real variety. Bauble, candy cane, Christmas star, bell, holly
   and gift box, rebuilt as layered shapes. Every “0 = by the seed” setting lets the seed choose (the form, the colours,
   the finish, the pattern…), so a batch of 20 gives 20 different ones; set it to pick one yourself.
   Finishes: gloss, metallic, two-colour blend, ombré, glitter, frosted. Metal things can wear: patina, dull spots,
   scratches and cracks. Colours: a part left at its default colour is picked by the seed; one you set stays. */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, starPts, hollyLeaf, dk } = ABD_geo.lib;
  const RAD = Math.PI / 180;
  const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); return m ? parseInt(m[1], 16) : 0x888888; };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, '0')).join(''); };
  const lt = (c, k = 0.5) => mix(c, '#ffffff', k);
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const auto = (v, n, r) => (v >= 1 ? Math.min(n, Math.round(v)) : 1 + Math.floor(r() * n));   // 0: the seed picks one of n
  const at = (x, y, a, s, sy = 1) => `<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(a)})${sy !== 1 ? ` scale(1 ${sy})` : ''}">${s}</g>`;
  const ell = (cx, cy, rx, ry) => `M${P(cx - rx, cy)}a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(2 * rx)} 0a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(-2 * rx)} 0Z`;
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
  const leafD = (Lg, W) => `M0 0Q${r2(Lg * 0.45)} ${r2(-W)} ${r2(Lg)} 0Q${r2(Lg * 0.45)} ${r2(W)} 0 0Z`;
  const quad = (a, c, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  function ribbon(pts, w0, w1) { const A = [], B = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, hw = (w0 + (w1 - w0) * i / Math.max(1, pts.length - 1)) / 2;
      A.push([p[0] - dy / n * hw, p[1] + dx / n * hw]); B.push([p[0] + dy / n * hw, p[1] - dx / n * hw]); }); return poly([...A, ...B.reverse()], true); }
  // a polygon with its corners rounded by f (0..0.5 of each edge)
  function rounded(pts, f) { if (f < 0.02) return poly(pts, true); const n = pts.length, cut = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; let d = '';
    pts.forEach((v, i) => { const a = cut(v, pts[(i - 1 + n) % n]), b = cut(v, pts[(i + 1) % n]); d += `${i ? 'L' : 'M'}${P(a[0], a[1])}Q${P(v[0], v[1])} ${P(b[0], b[1])}`; }); return d + 'Z'; }

  const METALS = [['Silver', '#c3c8d0'], ['Gold', '#d4a72c'], ['Copper', '#c46a3a'], ['Bronze', '#a8742f'], ['Rose gold', '#d9927e'], ['Champagne', '#e0cc98'], ['Gunmetal', '#5b6270'], ['Brass', '#c9a227']];
  const WARM = new Set(['#d4a72c', '#c46a3a', '#a8742f', '#c9a227', '#d9927e']);
  const GLOSS = ['#c8102e', '#1e7b3c', '#1f4fa8', '#6b2fa0', '#138a8a', '#e0457b', '#efece2', '#7a1830', '#1d2a55', '#e06a1b', '#2f9e8f', '#b0185c', '#d4a72c', '#c3c8d0'];
  const FINS = ['gloss', 'metal', 'blend', 'ombre', 'glitter', 'frost'];
  const FIN_TIP = '0 = by the seed; 1 gloss, 2 metallic, 3 two-colour blend, 4 ombré (light to dark), 5 glitter, 6 frosted';

  // a shape with its finish: in colour, a gradient fill (metal bands, a blend of two colours, ombré, frost)
  function finish(x, d, c, fin, c2, key) { const s = x.F(d, c); if (x.mode !== 'colour' || fin === 'gloss' || fin === 'glitter') return s;
    const gid = x.uid + 'f' + key, st = fin === 'metal' ? [[0, lt(c, 0.62)], [0.25, c], [0.48, dk(c, 0.6)], [0.66, lt(c, 0.42)], [0.84, c], [1, dk(c, 0.68)]]
      : fin === 'blend' ? [[0, c], [0.5, mix(c, c2, 0.5)], [1, c2]] : fin === 'ombre' ? [[0, lt(c, 0.55)], [1, dk(c, 0.55)]] : fin === 'frost' ? [[0, lt(c, 0.6)], [1, lt(c, 0.22)]] : [[0, c], [1, c]];
    const v = fin === 'metal' ? 'x1="0" y1="0" x2="1" y2=".55"' : 'x1="0" y1="0" x2="0" y2="1"';
    return `<defs><linearGradient id="${gid}" ${v}>${st.map(([o, k]) => `<stop offset="${o}" stop-color="${k}"/>`).join('')}</linearGradient></defs>` + s.replace(`fill="${c}"`, `fill="url(#${gid})"`); }
  const clipTo = (x, d, key, s) => (s ? `<clipPath id="${x.uid}k${key}"><path d="${d}"/></clipPath><g clip-path="url(#${x.uid}k${key})">${s}</g>` : '');
  // sparkles inside a shape (glitter, frost, sugar): colour only
  function specks(x, box, n, c, sz, op = 0.9) { if (x.mode !== 'colour') return ''; const [a, b, e, f] = box; let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${r2(a + (e - a) * x.r())}" cy="${r2(b + (f - b) * x.r())}" r="${r2(sz * (0.4 + x.r()))}" fill="${c}" opacity="${r2(op * (0.4 + 0.6 * x.r()))}"/>`; return s; }
  // age on metal or glass: patina, dull spots and scratches (colour), and cracks (every look)
  function wear(x, box, age, cracks, c, warm) { const r = x.r, [x0, y0, x1, y1] = box, W = x1 - x0, H = y1 - y0; let s = '';
    if (age > 0 && x.mode === 'colour') { const pat = warm ? '#5f9e85' : '#5a4a32';
      for (let i = 0, n = Math.round(age / 7); i < n; i++) s += `<ellipse cx="${r2(x0 + W * r())}" cy="${r2(y0 + H * r())}" rx="${r2(W * (0.03 + 0.09 * r()))}" ry="${r2(H * (0.02 + 0.06 * r()))}" transform="rotate(${r2(r() * 180)} ${r2(x0 + W / 2)} ${r2(y0 + H / 2)})" fill="${r() < 0.6 ? pat : dk(c, 0.45)}" opacity="${r2(0.1 + 0.3 * r() * age / 100)}"/>`;
      for (let i = 0, n = Math.round(age / 12); i < n; i++) s += `<ellipse cx="${r2(x0 + W * r())}" cy="${r2(y0 + H * r())}" rx="${r2(W * (0.04 + 0.08 * r()))}" ry="${r2(H * 0.03)}" fill="${lt(c, 0.5)}" opacity="${r2(0.12 + 0.2 * r())}"/>`;
      for (let i = 0, n = Math.round(age / 5); i < n; i++) { const px = x0 + W * r(), py = y0 + H * r(), a = r() * Math.PI, L = W * (0.04 + 0.14 * r());
        s += `<path d="M${P(px, py)}l${r2(Math.cos(a) * L)} ${r2(Math.sin(a) * L)}" stroke="${lt(c, 0.75)}" stroke-width="${r2(x.w * 0.28)}" opacity="${r2(0.35 + 0.4 * r())}" stroke-linecap="round"/>`; } }
    for (let k = 0, n = cracks > 0 ? 1 + Math.floor(cracks / 30) : 0; k < n; k++) { let px = x0 + W * (0.2 + 0.6 * r()), py = y1 - 1, a = -90 + (r() - 0.5) * 50, d = `M${P(px, py)}`, br = '';
      const steps = 3 + Math.round(cracks / 100 * 7 * (0.6 + 0.6 * r()));
      for (let i = 0; i < steps; i++) { a += (r() - 0.5) * 70; const L = H * (0.04 + 0.05 * r()); px += Math.cos(a * RAD) * L; py += Math.sin(a * RAD) * L; d += `L${P(px, py)}`;
        if (r() < 0.3) { const b = a + (r() < 0.5 ? -1 : 1) * (35 + 30 * r()), bl = H * (0.04 + 0.06 * r()); br += `M${P(px, py)}l${r2(Math.cos(b * RAD) * bl)} ${r2(Math.sin(b * RAD) * bl)}`; } }
      if (x.mode === 'colour') s += `<path d="${d}${br}" transform="translate(.7 .7)" fill="none" stroke="${lt(c, 0.6)}" stroke-width="${r2(x.w * 0.35)}" stroke-linejoin="round"/>`;
      s += x.L2(d + br, '#141414', Math.max(0.5, x.w * 0.5)); }
    return s; }
  // a ribbon bow: two loops, a knot and two tails
  const bowLoops = (x, cx, cy, s, c) => x.F(`M${P(cx, cy)}C${P(cx - s * 1.1, cy - s * 0.9)} ${P(cx - s * 1.6, cy + s * 0.1)} ${P(cx - s * 1.1, cy + s * 0.45)}C${P(cx - s * 0.7, cy + s * 0.75)} ${P(cx - s * 0.25, cy + s * 0.25)} ${P(cx, cy)}Z`, c)
    + x.F(`M${P(cx, cy)}C${P(cx + s * 1.1, cy - s * 0.9)} ${P(cx + s * 1.6, cy + s * 0.1)} ${P(cx + s * 1.1, cy + s * 0.45)}C${P(cx + s * 0.7, cy + s * 0.75)} ${P(cx + s * 0.25, cy + s * 0.25)} ${P(cx, cy)}Z`, c)
    + x.F(poly([[cx - s * 0.1, cy], [cx - s * 0.6, cy + s * 1.5], [cx - s * 0.3, cy + s * 1.35], [cx - s * 0.15, cy + s * 1.6]], true), c) + x.F(poly([[cx + s * 0.1, cy], [cx + s * 0.6, cy + s * 1.5], [cx + s * 0.3, cy + s * 1.35], [cx + s * 0.15, cy + s * 1.6]], true), c)
    + x.F(circ(cx, cy, s * 0.28), c);
  const RIBBONS = ['#c8102e', '#1e7b3c', '#d4a72c', '#c3c8d0', '#1f4fa8', '#e0457b', '#7a1830', '#efece2', '#6b2fa0'];

  // ================================================================ BAUBLE: hanger → cap → glass → pattern → glitter → wear → shine
  const BF = { 1: [1, (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))], 2: [1.22, (t) => { const u = Math.pow(t, 0.82); return Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); }],
    3: [1.35, (t) => { const u = Math.pow(t, 1.7); return Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); }], 4: [1.42, (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.2)), 1.8)],
    5: [1.95, (t) => Math.pow(Math.sin(Math.PI * Math.sqrt(t)), 1.25)], 6: [0.78, (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))], 7: [0.96, (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))] };
  const BPAL = { hanger: '#9aa0a8', cap: '#b9a36a', body: '#c1121f', pattern: '#f2c14e', glitter: '#ffffff', wear: '#5a4a32' };
  ABD_geo.addShape('bauble', { l: 'Bauble (ornament)', tip: 'Glass ornaments in many shapes (round, egg, teardrop, onion, drop, squat, ribbed), finishes, patterns and caps; the seed picks each unless you set it', mainPart: 'body', pal: BPAL,
    s: [['form', 'Shape', 0, 0, 7, '0 = by the seed; 1 round, 2 egg, 3 teardrop, 4 onion, 5 long drop, 6 squat, 7 ribbed', 1], ['finish', 'Finish', 0, 0, 6, FIN_TIP, 1],
      ['pat', 'Pattern', 0, 0, 7, '0 = by the seed; 1 none, 2 bands, 3 zigzag, 4 dots, 5 stars, 6 stripes down, 7 swirls', 1], ['rows', 'Pattern rows', 1, 2, 5, 'Rows of the pattern', 1],
      ['cap', 'Cap', 0, 0, 4, '0 = by the seed; 1 plain, 2 crown, 3 fluted, 4 tall with a ball', 1], ['size', 'Size', 40, 62, 80, 'How big it is'], ['age', 'Wear', 0, 0, 100, 'Old glass: worn spots, dull patches and scratches'], ['cracks', 'Cracks', 0, 0, 100, 'Cracks in the glass']],
    base(o, x) { const r = x.r, form = auto(o.form, 7, r), fin = FINS[auto(o.finish, 6, r) - 1], pat = auto(o.pat, 7, r), cap = auto(o.cap, 4, r), [asp, pf] = BF[form];
      const R = Math.min(o.size * 0.92, 126 / (2 * asp)) * (1 + x.j(0.04)), H = 2 * R * asp, capH = cap === 4 ? 15 : 10, top = 100 - (H + capH + 16) / 2 + capH + 16, cx = 100;
      const pts = Array.from({ length: 49 }, (_, i) => { const t = i / 48; return [pf(t) * R, top + t * H]; }), body = poly([...pts.map(([w, y]) => [cx + w, y]), ...pts.map(([w, y]) => [cx - w, y]).reverse()], true);
      const bc = x.colOf('body'), col = bc === BPAL.body ? (fin === 'metal' ? pick(r, METALS)[1] : pick(r, GLOSS)) : bc, c2 = pick(r, GLOSS.filter((k) => k !== col));
      const pc = x.colOf('pattern'), patC = pc === BPAL.pattern ? pick(r, ['#f2c14e', '#ffffff', '#e8e2d0', '#c9a227', lt(col, 0.6), dk(col, 0.55), '#c3c8d0']) : pc;
      const cc = x.colOf('cap'), capC = cc === BPAL.cap ? pick(r, METALS)[1] : cc, wTop = pf(0.05) * R;
      return { form, fin, pat, cap, R, H, top, cx, capH, body, pf, col, c2, patC, capC, capW: Math.max(R * 0.2, Math.min(R * 0.34, wTop + R * 0.1)), box: [cx - R, top, cx + R, top + H], ribs: form === 7 ? 6 + Math.floor(r() * 5) : 0, stripes: 6 + 2 * Math.floor(r() * 4) }; },
    parts: [
      { id: 'hanger', l: 'Hanger', tip: 'The wire loop', draw: (x, c) => { const g = x.geo, y = g.top - g.capH - 6; return x.L(ell(g.cx, y, 4.5, 6.5), c, x.w * 0.9) + x.L(`M${P(g.cx, y + 6)}L${P(g.cx, g.top - g.capH + 1)}`, c, x.w * 0.9); } },
      { id: 'cap', l: 'Cap', tip: 'The metal cap: plain, crown, fluted or tall', draw: (x) => { const g = x.geo, w = g.capW, yb = g.top + 2, yt = yb - g.capH, c = g.capC; let d;
        if (g.cap === 2) { const k = 6, pts = [[g.cx - w, yt], [g.cx + w, yt]]; for (let i = 0; i <= k; i++) pts.push([g.cx + w - 2 * w * i / k, i % 2 ? yb - 3 : yb + 1]); d = poly(pts, true); }
        else d = rounded([[g.cx - w, yt], [g.cx + w, yt], [g.cx + w, yb], [g.cx - w, yb]], 0.18);
        let s = finish(x, d, c, 'metal', null, 'c');
        if (g.cap === 3) for (let i = 1; i < 6; i++) s += x.L2(`M${P(g.cx - w + 2 * w * i / 6, yt + 1)}V${r2(yb - 1)}`, dk(c, 0.6), x.w * 0.35);
        if (g.cap === 4) s += finish(x, circ(g.cx, yt - 2, w * 0.35), c, 'metal', null, 'k');
        return s + x.L2(`M${P(g.cx - w, yb - 2)}H${r2(g.cx + w)}`, dk(c, 0.6), x.w * 0.4); } },
      { id: 'body', l: 'Glass', tip: 'The ornament itself, in its finish', draw: (x) => finish(x, x.geo.body, x.geo.col, x.geo.fin, x.geo.c2, 'b') },
      { id: 'pattern', l: 'Pattern', tip: 'Bands, zigzags, dots, stars, stripes or swirls on it', draw: (x) => { const g = x.geo, R = g.R, c = g.patC; let s = '';
        const rowsY = Array.from({ length: x.o.rows }, (_, i) => g.top + g.H * (i + 1) / (x.o.rows + 1)), h = R * 0.13;
        if (g.pat === 2) rowsY.forEach((y) => { s += x.F2(`M${P(g.cx - R - 2, y)}Q${P(g.cx, y + R * 0.12)} ${P(g.cx + R + 2, y)}L${P(g.cx + R + 2, y + h)}Q${P(g.cx, y + h + R * 0.12)} ${P(g.cx - R - 2, y + h)}Z`, c); });
        if (g.pat === 3) rowsY.forEach((y) => { const pts = []; for (let i = 0, X = g.cx - R; X <= g.cx + R + 1; X += R / 5, i++) pts.push([X, y + (i % 2 ? h : -h) * 0.6 + R * 0.06]); s += x.L2(poly(pts), c, h * 0.42); });
        if (g.pat === 4) rowsY.forEach((y) => { for (let X = g.cx - R + R / 6; X < g.cx + R; X += R / 3.2) s += x.F2(circ(X, y + R * 0.05, h * 0.42), c); });
        if (g.pat === 5) rowsY.forEach((y) => { for (let X = g.cx - R + R / 5; X < g.cx + R; X += R / 2.4) s += x.F2(poly(starPts(X, y, h * 0.95, h * 0.42, 5), true), c); });
        if (g.pat === 6) { const n = g.stripes; for (let k = 0; k < n; k += 2) { const f1 = -1 + 2 * k / n, f2 = -1 + 2 * (k + 1) / n, L = [], Rr = [];
          for (let i = 0; i <= 32; i++) { const t = i / 32, w = g.pf(t) * R, y = g.top + t * g.H; L.push([g.cx + f1 * w, y]); Rr.push([g.cx + f2 * w, y]); } s += x.F2(poly([...L, ...Rr.reverse()], true), c); } }
        if (g.pat === 7) rowsY.forEach((y) => { s += x.L2(`M${P(g.cx - R * 1.2, y + R * 0.35)}C${P(g.cx - R * 0.35, y - R * 0.55)} ${P(g.cx + R * 0.35, y + R * 0.55)} ${P(g.cx + R * 1.2, y - R * 0.35)}`, c, R * 0.1); });
        for (let k = 1; k < g.ribs; k++) { const f = -1 + 2 * k / g.ribs, pts = []; for (let i = 0; i <= 32; i++) { const t = i / 32; pts.push([g.cx + f * g.pf(t) * R, g.top + t * g.H]); } s += x.L2(poly(pts), dk(g.col, 0.6), x.w * 0.5); }
        return clipTo(x, g.body, 'p', s); } },
      { id: 'glitter', l: 'Glitter', tip: 'Glitter or frost sparkles (glitter and frosted finishes)', colourOnly: true, draw: (x, c) => { const g = x.geo; if (g.fin !== 'glitter' && g.fin !== 'frost') return '';
        return clipTo(x, g.body, 'g', specks(x, g.box, g.fin === 'frost' ? 140 : 110, g.fin === 'frost' ? '#ffffff' : c === BPAL.glitter ? lt(g.col, 0.75) : c, g.R * 0.022)); } },
      { id: 'wear', l: 'Wear and cracks', tip: 'Worn spots, scratches and cracks (Wear and Cracks)', draw: (x) => { const g = x.geo; return clipTo(x, g.body, 'w', wear(x, g.box, x.o.age, x.o.cracks, g.col, false)); } },
      { id: 'shine', l: 'Shine', tip: 'The light on the glass', colourOnly: true, draw: (x) => { const g = x.geo, R = g.R, y = g.top + g.H * 0.32;
        return at(g.cx - R * 0.42, y, -30, x.shine(ell(0, 0, R * 0.13, R * 0.34))) + x.shine(circ(g.cx - R * 0.2, g.top + g.H * 0.16, R * 0.05)); } },
    ] });

  // ================================================================ CANDY CANE: base → stripes → thin stripes → sugar → bow → shine
  const SCHEMES = { 1: ['#f7f4ee', '#d0102c', '#d0102c'], 2: ['#f7f4ee', '#1e8a3e', '#1e8a3e'], 3: ['#f7f4ee', '#d0102c', '#1e8a3e'], 4: ['#fbeff3', '#e36d97', '#c43c6f'], 5: ['#eef2f8', '#2a5bd7', '#b9c0cc'], 6: ['#f7f4ee', 'rainbow', '#ffffff'], 7: ['#fbf6ea', '#c9a227', '#d0102c'] };
  const RAINBOW = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
  const CPAL = { base: '#f7f4ee', stripes: '#d0102c', pins: '#d0102c', sugar: '#ffffff', bow: '#1e7b3c' };
  ABD_geo.addShape('cane', { l: 'Candy cane', tip: 'Candy canes in many colourings, stripe counts, slants, hooks and finishes; the seed picks each unless you set it', mainPart: 'stripes', pal: CPAL,
    s: [['len', 'Length', 90, 130, 160, 'How long it is'], ['thick', 'Thickness', 10, 18, 28, 'How thick it is'], ['hook', 'Hook size', 16, 28, 44, 'How big the hook is'], ['curl', 'Curl', 90, 180, 260, 'How far the hook turns (180 = a classic cane)'],
      ['stripes', 'Stripes', 4, 10, 22, 'Main stripes along it', 1], ['sw', 'Stripe width', 15, 42, 75, 'How wide each stripe is (% of its step)'], ['slant', 'Slant', -60, 38, 60, 'How slanted the stripes are'],
      ['pin', 'Thin stripes', 0, 0, 3, '0 = by the seed; 1 none, 2 one beside each, 3 two', 1], ['scheme', 'Colours', 0, 0, 7, '0 = by the seed; 1 red and white, 2 green and white, 3 red, green and white, 4 peppermint pink, 5 blue and silver, 6 rainbow, 7 gold and red', 1],
      ['finish', 'Finish', 0, 0, 4, '0 = by the seed; 1 gloss, 2 sugar frosted, 3 glitter, 4 extra shine', 1], ['bow', 'Bow', 0, 0, 2, '0 = by the seed; 1 none, 2 a bow', 1], ['side', 'Hook side', 0, 0, 2, '0 = by the seed; 1 left, 2 right', 1], ['tilt', 'Tilt', -35, 0, 35, 'Lean it']],
    base(o, x) { const r = x.r, T = o.thick, Rh = o.hook, Ls = Math.max(20, o.len - Rh), curl = o.curl * RAD, side = auto(o.side, 2, r) === 1 ? -1 : 1, scheme = auto(o.scheme, 7, r), fin = auto(o.finish, 4, r);
      let pts = []; for (let s = 0; s <= Ls; s += 1.5) pts.push([0, -s]); for (let a = 1.5 / Rh; a <= curl; a += 1.5 / Rh) pts.push([side * Rh - side * Rh * Math.cos(a), -Ls - Rh * Math.sin(a)]);
      const tl = (o.tilt + x.j(6)) * RAD, ca = Math.cos(tl), sa = Math.sin(tl); pts = pts.map(([a, b]) => [a * ca - b * sa, a * sa + b * ca]);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), bw = Math.max(...xs) - Math.min(...xs) + T, bh = Math.max(...ys) - Math.min(...ys) + T, k = Math.min(1, 160 / bw, 165 / bh), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
      pts = pts.map(([a, b]) => [100 + (a - mx) * k, 100 + (b - my) * k]); const Tk = T * k, S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const nrm = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; return [-dy / n, dx / n]; });
      const total = S[S.length - 1], at2 = (s) => { if (s <= 0) { const t = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]], n = Math.hypot(...t) || 1; return [[pts[0][0] + t[0] / n * s, pts[0][1] + t[1] / n * s], nrm[0]]; }
        if (s >= total) { const m = pts.length - 1, t = [pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1]], n = Math.hypot(...t) || 1; return [[pts[m][0] + t[0] / n * (s - total), pts[m][1] + t[1] / n * (s - total)], nrm[m]]; }
        let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const md = (lo + hi) >> 1; if (S[md] < s) lo = md; else hi = md; } const f = (s - S[lo]) / ((S[hi] - S[lo]) || 1); return [[pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f], nrm[lo]]; };
      const sc = SCHEMES[scheme], bc = x.colOf('base'), stc = x.colOf('stripes'), pnc = x.colOf('pins'), bwc = x.colOf('bow');
      return { pts, Tk, total, at2, sh: Math.tan(o.slant * RAD) * Tk / 2, tube: ribbon(pts, Tk, Tk), ends: [circ(pts[0][0], pts[0][1], Tk / 2), circ(pts[pts.length - 1][0], pts[pts.length - 1][1], Tk / 2)],
        baseC: bc === CPAL.base ? sc[0] : bc, stripeC: stc === CPAL.stripes ? sc[1] : stc, pinC: pnc === CPAL.pins ? sc[2] : pnc, rainbow: stc === CPAL.stripes && sc[1] === 'rainbow',
        pin: auto(o.pin, 3, r) - 1, fin, bow: auto(o.bow, 2, r) === 2, bowC: bwc === CPAL.bow ? pick(r, RIBBONS) : bwc, bowAt: Ls * k * (0.55 + 0.25 * r()), off: r() * 10 }; },
    parts: [
      { id: 'base', l: 'Candy', tip: 'The candy under the stripes', draw: (x) => { const g = x.geo; return x.F(g.tube, g.baseC) + g.ends.map((d) => x.F(d, g.baseC)).join(''); } },
      { id: 'stripes', l: 'Stripes', tip: 'The main stripes, slanted round it', draw: (x) => { const g = x.geo, n = x.o.stripes, step = g.total / n, w = step * x.o.sw / 100; let s = '';
        const band = (a, b) => { const E = (s0, s1, off, sh) => Array.from({ length: 7 }, (_, i) => { const [p, nn] = g.at2(s0 + (s1 - s0) * i / 6 + sh); return [p[0] + nn[0] * off, p[1] + nn[1] * off]; });
          return poly([...E(a, b, g.Tk * 0.62, g.sh), ...E(a, b, -g.Tk * 0.62, -g.sh).reverse()], true); };
        for (let i = -1; i <= n + 1; i++) { const a = i * step + g.off; s += x.F2(band(a, a + w), g.rainbow ? RAINBOW[(i + 6) % 6] : g.stripeC); }
        return clipTo(x, g.tube + g.ends.join(''), 's', s); } },
      { id: 'pins', l: 'Thin stripes', tip: 'Thin stripes beside the main ones', draw: (x, c) => { const g = x.geo; if (!g.pin) return ''; const n = x.o.stripes, step = g.total / n, w = step * x.o.sw / 100; let s = '';
        const band = (a, b) => { const E = (s0, s1, off, sh) => Array.from({ length: 5 }, (_, i) => { const [p, nn] = g.at2(s0 + (s1 - s0) * i / 4 + sh); return [p[0] + nn[0] * off, p[1] + nn[1] * off]; }); return poly([...E(a, b, g.Tk * 0.62, g.sh), ...E(a, b, -g.Tk * 0.62, -g.sh).reverse()], true); };
        for (let i = -1; i <= n + 1; i++) { const a = i * step + g.off + w + (step - w) * 0.3; s += x.F2(band(a, a + step * 0.07), g.pinC); if (g.pin === 2) s += x.F2(band(a + step * 0.2, a + step * 0.27), g.pinC); }
        return clipTo(x, g.tube + g.ends.join(''), 'n', s); } },
      { id: 'sugar', l: 'Sugar or glitter', tip: 'Frosted sugar or glitter (by the finish)', colourOnly: true, draw: (x) => { const g = x.geo; if (g.fin !== 2 && g.fin !== 3) return ''; const xs = g.pts.map((p) => p[0]), ys = g.pts.map((p) => p[1]);
        return clipTo(x, g.tube + g.ends.join(''), 'u', specks(x, [Math.min(...xs) - g.Tk, Math.min(...ys) - g.Tk, Math.max(...xs) + g.Tk, Math.max(...ys) + g.Tk], g.fin === 2 ? 260 : 160, g.fin === 2 ? '#ffffff' : '#f2d27a', g.Tk * 0.03)); } },
      { id: 'bow', l: 'Bow', tip: 'A ribbon bow', draw: (x) => { const g = x.geo; if (!g.bow) return ''; const [p] = g.at2(g.bowAt); return bowLoops(x, p[0], p[1], g.Tk * 0.9, g.bowC); } },
      { id: 'shine', l: 'Shine', tip: 'The light along it', colourOnly: true, draw: (x) => { const g = x.geo, off = g.pts.map((p, i) => { const [, n] = g.at2(0); const nn = g.at2(Math.min(g.total, i * 1.5))[1]; return [p[0] - nn[0] * g.Tk * 0.24, p[1] - nn[1] * g.Tk * 0.24]; });
        return x.shine(ribbon(off.slice(2, -2), g.Tk * (g.fin === 4 ? 0.2 : 0.12), g.Tk * (g.fin === 4 ? 0.2 : 0.12))); } },
    ] });

  // ================================================================ CHRISTMAS STAR: glow → rays → tail → back star → star → facets → trim → sparkles → wear
  const SPAL = { glow: '#ffe9a6', rays: '#f6d36b', tail: '#f2c14e', back: '#c3c8d0', body: '#f2c14e', facets: '#b8860b', trim: '#ffffff', sparkle: '#ffffff' };
  const STARC = ['#f2c14e', '#e8b923', '#d4a72c', '#c3c8d0', '#f7f4ee', '#c8102e', '#2a6fdb', '#e0457b', '#1e7b3c'];
  ABD_geo.addShape('star', { l: 'Christmas star', tip: 'Stars of many kinds (flat, faceted, puffy, outlined, double, Moravian, shooting) and finishes; the seed picks each unless you set it', mainPart: 'body', pal: SPAL,
    s: [['type', 'Kind', 0, 0, 7, '0 = by the seed; 1 flat, 2 faceted (3D), 3 puffy, 4 outlined, 5 double, 6 Moravian (many spikes), 7 shooting star', 1], ['n', 'Points', 0, 0, 12, '0 = by the seed (mostly 5; sometimes 4, 6, 7 or 8); or how many points', 1],
      ['inner', 'Inner size', 25, 42, 70, 'Inner corners, in % of the points'], ['round', 'Rounded tips', 0, 0, 100, 'How rounded the tips are'], ['finish', 'Finish', 0, 0, 6, FIN_TIP, 1],
      ['rays', 'Rays', 0, 0, 100, 'Light rays behind it'], ['glow', 'Glow', 0, 40, 100, 'A soft glow (colour)'], ['turn', 'Turn', -36, 0, 36, 'Turn it'], ['age', 'Wear', 0, 0, 100, 'Worn metal: patina, dull spots, scratches'], ['cracks', 'Cracks', 0, 0, 100, 'Cracks']],
    base(o, x) { const r = x.r, type = auto(o.type, 7, r), fin = FINS[auto(o.finish, 6, r) - 1], n0 = o.n >= 3 ? o.n : r() < 0.5 ? 5 : pick(r, [4, 6, 6, 7, 8, 8]), n = type === 6 ? Math.min(24, n0 * 2) : n0, shoot = type === 7;
      const R = shoot ? 50 : type === 5 ? 64 : 72, cx = shoot ? 128 : 100, cy = shoot ? 72 : 100, ri = R * (type === 6 ? 0.3 : type === 3 ? Math.max(0.5, o.inner / 100) : o.inner / 100), t0 = -Math.PI / 2 + o.turn * RAD;
      const pts = Array.from({ length: 2 * n }, (_, i) => { const rr = i % 2 ? ri * (1 + x.j(0.05)) : R * (1 + x.j(0.08)), a = t0 + i * Math.PI / n; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
      const f = type === 3 ? Math.max(0.4, o.round / 100 * 0.45) : o.round / 100 * 0.45, bc = x.colOf('body'), col = bc === SPAL.body ? (fin === 'metal' ? pick(r, METALS)[1] : pick(r, STARC)) : bc;
      const bk = x.colOf('back'), back = type === 5 || type === 6 ? { pts: Array.from({ length: 2 * n }, (_, i) => { const a = t0 + (i + 1) * Math.PI / n, rr = i % 2 ? R * 0.3 : R * (type === 5 ? 1.12 : 0.86); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; }), c: bk === SPAL.back ? (type === 5 ? pick(r, STARC.filter((k) => k !== col)) : dk(col, 0.8)) : bk } : null;
      return { type, fin, n, R, cx, cy, ri, pts, d: rounded(pts, f), f, col, c2: pick(r, STARC.filter((k) => k !== col)), back, shoot, facet: type === 2 || type === 6, sparks: Math.floor(r() * 5), box: [cx - R, cy - R, cx + R, cy + R] }; },
    parts: [
      { id: 'glow', l: 'Glow', tip: 'A soft glow behind it', colourOnly: true, draw: (x, c) => { const g = x.geo; if (!x.o.glow) return ''; const id = x.uid + 'gl';
        return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${r2(x.o.glow / 100 * 0.85)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><circle cx="${r2(g.cx)}" cy="${r2(g.cy)}" r="${r2(g.R * 1.45)}" fill="url(#${id})"/>`; } },
      { id: 'rays', l: 'Rays', tip: 'Thin rays between the points', draw: (x, c) => { const g = x.geo; if (!x.o.rays) return ''; let s = ''; const L = g.R * (1.05 + x.o.rays / 100 * 0.5);
        for (let i = 0; i < g.n; i++) { const a = -Math.PI / 2 + x.o.turn * RAD + (i + 0.5) * 2 * Math.PI / g.n, w = 0.05; s += x.F(poly([[g.cx + Math.cos(a - w) * g.ri * 0.6, g.cy + Math.sin(a - w) * g.ri * 0.6], [g.cx + Math.cos(a) * L, g.cy + Math.sin(a) * L], [g.cx + Math.cos(a + w) * g.ri * 0.6, g.cy + Math.sin(a + w) * g.ri * 0.6]], true), c); } return s; } },
      { id: 'tail', l: 'Tail', tip: 'The streaks of a shooting star', draw: (x, c) => { const g = x.geo; if (!g.shoot) return ''; const cs = [c === SPAL.tail ? g.col : c, lt(g.col, 0.45), g.c2]; let s = '';
        [[-0.25, 1], [0.15, 0.82], [0.55, 0.64]].forEach(([o, k], i) => { const a = [g.cx - g.R * 0.25 + o * 10, g.cy + g.R * 0.25 - o * 10], b = [a[0] - 105 * k, a[1] + 100 * k], m = [(a[0] + b[0]) / 2 + 14, (a[1] + b[1]) / 2 + 10];
          s += x.F(ribbon(quad(a, m, b), g.R * 0.36 * (1 - i * 0.22), 0.5), cs[i]); }); return s; } },
      { id: 'back', l: 'Back star', tip: 'The star behind (double and Moravian stars)', draw: (x) => { const g = x.geo; if (!g.back) return ''; let s = finish(x, rounded(g.back.pts, g.f * 0.6), g.back.c, g.fin === 'metal' ? 'metal' : 'gloss', null, 'k');
        if (g.type === 6) for (let i = 0; i < g.n; i++) s += x.F(poly([[g.cx, g.cy], g.back.pts[(2 * i - 1 + 2 * g.n) % (2 * g.n)], g.back.pts[2 * i]], true), dk(g.back.c, 0.75)); return s; } },
      { id: 'body', l: 'Star', tip: 'The star in its finish', draw: (x) => finish(x, x.geo.d, x.geo.col, x.geo.fin, x.geo.c2, 'b') },
      { id: 'facets', l: 'Facets', tip: 'The dark half of each point (faceted and Moravian stars)', draw: (x) => { const g = x.geo; if (!g.facet) return ''; let s = '', m = 2 * g.n;
        for (let i = 0; i < g.n; i++) s += x.F(poly([[g.cx, g.cy], g.pts[2 * i], g.pts[(2 * i + 1) % m]], true), dk(g.col, 0.7)); return s; } },
      { id: 'trim', l: 'Trim', tip: 'An inner line and a gem (outlined stars), or the facet lines', draw: (x, c) => { const g = x.geo; let s = '';
        if (g.type === 4) { const k = 0.7; s += x.L2(rounded(g.pts.map(([a, b]) => [g.cx + (a - g.cx) * k, g.cy + (b - g.cy) * k]), g.f), c === SPAL.trim ? lt(g.col, 0.6) : c, x.w * 0.9) + x.F2(circ(g.cx, g.cy, g.R * 0.12), c === SPAL.trim ? g.c2 : c); }
        if (g.facet) for (let i = 0; i < g.n; i++) s += x.L2(`M${P(g.cx, g.cy)}L${P(g.pts[2 * i][0], g.pts[2 * i][1])}`, lt(g.col, 0.5), x.w * 0.35); return s; } },
      { id: 'sparkle', l: 'Sparkles', tip: 'Little four-point sparkles round it', draw: (x, c) => { const g = x.geo; let s = '';
        for (let i = 0; i < g.sparks; i++) { const a = x.r() * 2 * Math.PI, d = g.R * (1.05 + 0.3 * x.r()), px = g.cx + Math.cos(a) * d, py = g.cy + Math.sin(a) * d, z = 4 + 5 * x.r();
          if (px > 8 && px < 192 && py > 8 && py < 192) s += x.F2(poly(starPts(px, py, z, z * 0.22, 4), true), c === SPAL.sparkle ? lt(g.col, 0.6) : c); } return s; } },
      { id: 'wear', l: 'Wear and cracks', tip: 'Patina, dull spots, scratches and cracks', draw: (x) => { const g = x.geo; return clipTo(x, g.d, 'w', wear(x, g.box, x.o.age, x.o.cracks, g.col, WARM.has(g.col))); } },
    ] });

  // ================================================================ BELL: hanger or handle → body → bands → engraving → mouth → clapper → wear → holly → bow → shine
  const LPAL = { hanger: '#8c939c', body: '#c3c8d0', bands: '#c3c8d0', engrave: '#5b6270', inside: '#2b2f36', clapper: '#4a4f57', holly: '#1f7a3a', berries: '#c1121f', bow: '#c8102e' };
  ABD_geo.addShape('bell', { l: 'Bell', tip: 'Church bells, hand bells, jingle bells, tall bells and cow bells in metal colours (silver most often), with bands, engraving, wear and cracks', mainPart: 'body', pal: LPAL,
    s: [['form', 'Kind', 0, 0, 5, '0 = by the seed; 1 church bell, 2 hand bell, 3 jingle (sleigh) bell, 4 tall flared bell, 5 cow bell', 1], ['metal', 'Metal', 0, 0, 8, '0 = by the seed (silver most often); 1 silver, 2 gold, 3 copper, 4 bronze, 5 rose gold, 6 champagne, 7 gunmetal, 8 brass', 1],
      ['size', 'Size', 45, 60, 76, 'How big it is'], ['flare', 'Flare', 10, 50, 90, 'How wide the mouth opens'], ['bands', 'Bands', 0, 1, 3, 'Raised bands round it', 1], ['engrave', 'Engraving', 0, 0, 100, 'Fine lines, dots and scrolls'],
      ['age', 'Wear', 0, 0, 100, 'Patina (green on copper, bronze and brass; dark on silver), dull spots and scratches'], ['cracks', 'Cracks', 0, 0, 100, 'Cracks up from the rim'],
      ['bow', 'Bow', 0, 0, 2, '0 = by the seed; 1 none, 2 a bow', 1], ['holly', 'Holly', 0, 0, 2, '0 = by the seed; 1 none, 2 a holly sprig', 1], ['swing', 'Swing', -25, 0, 25, 'Swing it']],
    base(o, x) { const r = x.r, form = auto(o.form, 5, r), mi = o.metal >= 1 ? Math.round(o.metal) - 1 : r() < 0.38 ? 0 : Math.floor(r() * 8), bc = x.colOf('body'), col = bc === LPAL.body ? METALS[mi][1] : bc;
      const B = o.size * 0.82 * (1 + x.j(0.04)), fl = o.flare / 100, cx = 100; let H, w, jingle = false, cow = false, Wt = B * 0.5;
      if (form === 3) { jingle = true; H = B * 1.9; } else if (form === 5) { cow = true; H = B * 1.75; }
      else { H = B * (form === 4 ? 2.4 : form === 2 ? 1.6 : 2.05); Wt = B * (form === 4 ? 0.38 : 0.5); const ex = form === 4 ? 3 : 2.2 - fl * 0.8, Bw = B * (0.78 + 0.3 * fl);
        w = (t) => (t < 0.14 ? Wt * Math.pow(Math.sin(t / 0.14 * Math.PI / 2), 0.55) : Wt + (Bw - Wt) * Math.pow((t - 0.14) / 0.86, ex) + (t > 0.86 ? B * 0.17 * fl * ((t - 0.86) / 0.14) ** 2 : 0)); }
      if (cow) { const a = B * 0.55, b = B * 0.82; w = (t) => (t < 0.1 ? a * Math.sqrt(t / 0.1) : a + (b - a) * (t - 0.1) / 0.9); }
      const extra = form === 2 ? 40 : 22, top = 100 - (H + extra) / 2 + extra + (jingle ? 0 : 0), yb = top + H; let body, wb = 0, ry = 0;
      if (jingle) body = circ(cx, top + H / 2, H / 2);
      else { const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [w(t), top + t * H]; }); wb = w(1); ry = wb * 0.2;
        body = poly([...pts.map(([a, y]) => [cx + a, y])], false) + `Q${P(cx, yb + 2 * ry)} ${P(cx - wb, yb)}` + poly([...pts.map(([a, y]) => [cx - a, y]).reverse()], false).replace(/^M/, 'L') + 'Z'; }
      const bw = x.colOf('bow');
      return { form, jingle, cow, col, warm: WARM.has(col), B, H, top, yb, cx, w, wb, ry, Wt, body, box: jingle ? [cx - H / 2, top, cx + H / 2, yb] : [cx - wb - 2, top, cx + wb + 2, yb + ry],
        bow: auto(o.bow, 2, r) === 2, holly: auto(o.holly, 2, r) === 2, bowC: bw === LPAL.bow ? pick(r, ['#c8102e', '#1e7b3c', '#7a1830', '#1f4fa8', '#d4a72c', '#efece2']) : bw, sw: `rotate(${r2(o.swing + x.j(4))} ${r2(cx)} ${r2(top - 14)})` }; },
    parts: [
      { id: 'hanger', l: 'Hanger or handle', tip: 'The ring on top, or a hand bell’s wooden handle', draw: (x, c) => { const g = x.geo, s = g.form === 2
        ? x.F(rounded([[g.cx - 6, g.top - 34], [g.cx + 6, g.top - 34], [g.cx + 5, g.top + 2], [g.cx - 5, g.top + 2]], 0.3), c === LPAL.hanger ? '#7a4a24' : c) + x.F(circ(g.cx, g.top - 36, 8), c === LPAL.hanger ? '#8a5a30' : c)
        : x.L(ell(g.cx, g.top - 8, 6, 7), c === LPAL.hanger ? dk(g.col, 0.75) : c, x.w * 1.4); return `<g transform="${g.sw}">${s}</g>`; } },
      { id: 'body', l: 'Bell', tip: 'The bell in its metal', draw: (x) => `<g transform="${x.geo.sw}">${finish(x, x.geo.body, x.geo.col, 'metal', null, 'b')}</g>` },
      { id: 'bands', l: 'Bands', tip: 'Raised bands round it', draw: (x, c) => { const g = x.geo, n = x.o.bands, bc = c === LPAL.bands ? lt(g.col, 0.18) : c; let s = '';
        for (let i = 0; i < n; i++) { if (g.jingle) { const y = g.top + g.H * (0.45 + i * 0.1), R = g.H / 2; s += x.F(`M${P(g.cx - R, y)}Q${P(g.cx, y + R * 0.2)} ${P(g.cx + R, y)}L${P(g.cx + R, y + 4)}Q${P(g.cx, y + 4 + R * 0.2)} ${P(g.cx - R, y + 4)}Z`, bc); continue; }
          const t = [0.88, 0.7, 0.3][i], y = g.top + g.H * t, ww = g.w(t) + 1, h = g.H * 0.04; s += x.F(`M${P(g.cx - ww, y)}Q${P(g.cx, y + ww * 0.3)} ${P(g.cx + ww, y)}L${P(g.cx + ww, y + h)}Q${P(g.cx, y + h + ww * 0.3)} ${P(g.cx - ww, y + h)}Z`, bc); }
        return `<g transform="${g.sw}">${clipTo(x, g.body, 'n', s)}</g>`; } },
      { id: 'engrave', l: 'Engraving', tip: 'Fine lines, dots and scrolls', draw: (x, c) => { const g = x.geo, e = x.o.engrave; if (!e) return ''; let s = ''; const ec = c === LPAL.engrave ? dk(g.col, 0.55) : c;
        const rowsT = g.jingle ? [0.35, 0.62] : [0.52, 0.62, 0.8].slice(0, 1 + Math.floor(e / 40));
        rowsT.forEach((t) => { const y = g.top + g.H * t, ww = g.jingle ? Math.sqrt(Math.max(0, (g.H / 2) ** 2 - (y - g.top - g.H / 2) ** 2)) : g.w(t); s += x.L2(`M${P(g.cx - ww, y)}Q${P(g.cx, y + ww * 0.3)} ${P(g.cx + ww, y)}`, ec, x.w * 0.35);
          for (let k = -4; k <= 4; k++) { const px = g.cx + ww * k / 5; s += x.F2(circ(px, y + ww * 0.15 * (1 - (k / 5) ** 2) + 3, Math.max(0.5, x.w * 0.35)), ec); } });
        for (let i = 0, n = Math.round(e / 25); i < n; i++) { const px = g.cx + (x.r() - 0.5) * g.B * 0.9, py = g.top + g.H * (0.3 + 0.35 * x.r()), z = 4 + 3 * x.r(); s += x.L2(`M${P(px - z, py)}C${P(px - z, py - z)} ${P(px, py - z)} ${P(px, py)}C${P(px, py + z * 0.6)} ${P(px + z * 0.6, py + z * 0.6)} ${P(px + z * 0.6, py)}`, ec, x.w * 0.3); }
        return `<g transform="${g.sw}">${clipTo(x, g.body, 'e', s)}</g>`; } },
      { id: 'inside', l: 'Mouth or slot', tip: 'The dark inside of the mouth, or a jingle bell’s slot', draw: (x, c) => { const g = x.geo; let s;
        if (g.jingle) { const R = g.H / 2, y = g.top + R * 1.35; s = x.L2(`M${P(g.cx - R * 0.62, y)}L${P(g.cx + R * 0.62, y)}M${P(g.cx, y)}L${P(g.cx, g.top + R * 1.92)}`, c, R * 0.09) + x.F2(circ(g.cx - R * 0.62, y, R * 0.12), c) + x.F2(circ(g.cx + R * 0.62, y, R * 0.12), c); }
        else s = x.F2(ell(g.cx, g.yb, g.wb * 0.96, g.ry * 0.9), c); return `<g transform="${g.sw}">${s}</g>`; } },
      { id: 'clapper', l: 'Clapper', tip: 'The clapper hanging in the mouth', draw: (x, c) => { const g = x.geo; if (g.jingle) return ''; return `<g transform="${g.sw}">${x.F(circ(g.cx + g.wb * 0.08, g.yb + g.ry * 0.55, g.B * 0.13), c)}</g>`; } },
      { id: 'wear', l: 'Wear and cracks', tip: 'Patina, dull spots, scratches and cracks', draw: (x) => { const g = x.geo; return `<g transform="${g.sw}">${clipTo(x, g.body, 'w', wear(x, g.box, x.o.age, x.o.cracks, g.col, g.warm))}</g>`; } },
      { id: 'holly', l: 'Holly', tip: 'A holly sprig on the shoulder', draw: (x, c) => { const g = x.geo; if (!g.holly) return ''; const px = g.cx - (g.jingle ? g.H * 0.22 : g.Wt * 0.7), py = g.top + (g.jingle ? g.H * 0.2 : g.H * 0.12), L = g.B * 0.5; let s = '';
        [-160, -110, -60].forEach((a, i) => { s += at(px, py, a + x.j(15), x.F(hollyLeaf(L * (0.85 + 0.15 * i), L * 0.32, 3), i === 1 ? dk(c, 0.85) : c)); });
        const bc = x.colOf('berries'); [[0, 0], [5, 3], [-2, 6]].forEach(([a, b]) => { s += x.F(circ(px + a, py + b, g.B * 0.07), bc); }); return `<g transform="${g.sw}">${s}</g>`; } },
      { id: 'bow', l: 'Bow', tip: 'A ribbon bow at the top', draw: (x) => { const g = x.geo; if (!g.bow) return ''; return `<g transform="${g.sw}">${bowLoops(x, g.cx, g.form === 2 ? g.top - 6 : g.top - 2, g.B * 0.3, g.bowC)}</g>`; } },
      { id: 'shine', l: 'Shine', tip: 'The light on the metal', colourOnly: true, draw: (x) => { const g = x.geo; return `<g transform="${g.sw}">${g.jingle ? at(g.cx - g.H * 0.2, g.top + g.H * 0.3, -30, x.shine(ell(0, 0, g.H * 0.06, g.H * 0.16))) : x.shine(ell(g.cx - g.B * 0.35, g.top + g.H * 0.55, g.B * 0.07, g.H * 0.28))}</g>`; } },
    ] });

  // ================================================================ HOLLY: twig → leaves → cream edges → veins → berries → berry eyes → snow
  const HPAL = { twig: '#6b4a2b', leaves: '#2e8b4a', edge: '#efe6b8', veins: '#9fd3a8', berries: '#c1121f', eyes: '#2b1a12', snow: '#ffffff' };
  const BERRY = ['#c1121f', '#e0242b', '#e8641b', '#e8c21b'];
  ABD_geo.addShape('holly', { l: 'Holly', tip: 'Holly with any number of leaves and berries, arranged as a fan, a ring, a spray or a pair; plain or cream-edged leaves; red, scarlet, orange or yellow berries; a dusting of snow', mainPart: 'leaves', pal: HPAL,
    s: [['n', 'Leaves', 0, 0, 9, '0 = by the seed (2 to 7); or how many leaves', 1], ['berries', 'Berries', 0, 0, 12, '0 = by the seed (1 to 9); or how many berries (turn the Berries part off for none)', 1], ['spikes', 'Spikes', 2, 4, 7, 'Spikes on each side of a leaf (each leaf varies a little)', 1],
      ['len', 'Leaf length', 30, 52, 75, 'How long the leaves are'], ['wide', 'Leaf width', 30, 50, 80, 'How wide the leaves are (% of the length × 0.6)'], ['arr', 'Arrangement', 0, 0, 4, '0 = by the seed; 1 fan, 2 ring, 3 spray on a twig, 4 pairs', 1],
      ['vary', 'Leaves', 0, 0, 2, '0 = by the seed; 1 all green, 2 cream edges (variegated)', 1], ['berry', 'Berry colour', 0, 0, 4, '0 = by the seed; 1 red, 2 scarlet, 3 orange, 4 yellow', 1], ['snow', 'Snow', 0, 0, 100, 'A dusting of snow on top']],
    base(o, x) { const r = x.r, arr = auto(o.arr, 4, r), n = o.n || 2 + Math.floor(r() * 6), nb = o.berries || 1 + Math.floor(r() * r() * 9), L = o.len * (1 + x.j(0.05)), cx = 100, cy = 104; const leaves = [], spikes = (k) => Math.max(2, o.spikes + (r() < 0.35 ? (r() < 0.5 ? -1 : 1) : 0));
      let twig = null, bc = [cx, cy];
      if (arr === 3) { twig = quad([52, 160], [86, 122 + x.j(16)], [146, 66]); const m = twig[Math.round(0.55 * (twig.length - 1))]; bc = [m[0] - 4, m[1] - 6]; for (let i = 0; i < n; i++) { const t = 0.12 + 0.82 * (i + 0.5) / n, p = twig[Math.round(t * (twig.length - 1))], a = -45 + (i % 2 ? 60 : -130) + x.j(20); leaves.push([p[0], p[1], a, L * (0.95 + 0.3 * r()), spikes(), r() < 0.5 ? 1 : -1]); } }
      else for (let i = 0; i < n; i++) { const a = arr === 2 ? -90 + i * 360 / n : arr === 4 ? [-160, -20, -120, -60, 160, 20, 120, 60, -90][i % 9] : (n === 1 ? -90 : -165 + 150 * i / (n - 1)); leaves.push([cx, cy, a + x.j(14), L * (0.82 + 0.3 * r()), spikes(), r() < 0.5 ? 1 : -1]); }
      const bk = x.colOf('berries'), lc = x.colOf('leaves');
      return { arr, leaves, twig, bc, L, Wd: L * o.wide / 100 * 0.6, vary: auto(o.vary, 2, r) === 2, berryC: bk === HPAL.berries ? BERRY[auto(o.berry, 4, r) - 1] : bk, leafC: lc, shades: leaves.map(() => (r() - 0.5) * 0.3),
        berries: Array.from({ length: nb }, (_, k) => { const rr = 7.5 * (o.len / 52) * 0.95 * Math.sqrt(k), a = k * 2.39996 + r() * 0.3; return [bc[0] + rr * Math.cos(a), bc[1] + rr * Math.sin(a), 7.5 * (o.len / 52) * (0.85 + 0.25 * r())]; }) }; },
    parts: [
      { id: 'twig', l: 'Twig', tip: 'The twig (spray) or the little stems', draw: (x, c) => { const g = x.geo; let s = g.twig ? x.F(ribbon(g.twig, 6, 3), c) : '';
        g.berries.forEach(([a, b]) => { s += x.L(`M${P(g.bc[0], g.bc[1])}L${P(a, b)}`, c, x.w * 0.6); }); return s; } },
      { id: 'leaves', l: 'Leaves', tip: 'The holly leaves', draw: (x, c) => x.geo.leaves.map(([px, py, a, Lg, sp, fl], i) => { const g = x.geo, base = g.vary ? x.colOf('edge') : (x.geo.shades[i] > 0 ? lt(c, x.geo.shades[i]) : dk(c, 1 + x.geo.shades[i]));
        return at(px, py, a, x.F(hollyLeaf(Lg, g.Wd * Lg / g.L, sp), base), fl); }).join('') },
      { id: 'edge', l: 'Leaf centres', tip: 'The green middle of cream-edged (variegated) leaves', draw: (x) => { const g = x.geo; if (!g.vary) return ''; const c = g.leafC;
        return g.leaves.map(([px, py, a, Lg, sp, fl]) => at(px, py, a, `<g transform="translate(${r2(Lg * 0.1)} 0) scale(.78 .62)">${x.F(hollyLeaf(Lg, g.Wd * Lg / g.L, sp), c)}</g>`, fl)).join(''); } },
      { id: 'veins', l: 'Veins', tip: 'The middle vein of each leaf', draw: (x, c) => x.geo.leaves.map(([px, py, a, Lg]) => at(px, py, a, x.L2(`M${r2(Lg * 0.06)} 0Q${r2(Lg * 0.5)} ${r2(-Lg * 0.03)} ${r2(Lg * 0.9)} 0`, c, x.w * 0.45))).join('') },
      { id: 'berries', l: 'Berries', tip: 'The berries', draw: (x) => x.geo.berries.map(([a, b, rr]) => x.F(circ(a, b, rr), x.geo.berryC) + x.shine(circ(a - rr * 0.35, b - rr * 0.35, rr * 0.25))).join('') },
      { id: 'eyes', l: 'Berry tips', tip: 'The little dark tip of each berry', draw: (x, c) => x.geo.berries.map(([a, b, rr]) => x.F2(circ(a + rr * 0.3, b + rr * 0.3, rr * 0.14), c)).join('') },
      { id: 'snow', l: 'Snow', tip: 'Snow on the upper edges', draw: (x, c) => { const g = x.geo, k = x.o.snow; if (!k) return ''; let s = '';
        g.leaves.forEach(([px, py, a, Lg], i) => { const ux = Math.cos(a * RAD), uy = Math.sin(a * RAD); for (let j = 0, m = Math.round(k / 25) + 1; j < m; j++) { const t = 0.3 + 0.6 * x.r(), sx = px + ux * Lg * t, sy = py + uy * Lg * t - g.Wd * 0.4; s += x.F2(ell(sx, sy, g.Wd * (0.25 + 0.3 * x.r()) * k / 100 + 2, 2 + g.Wd * 0.12 * k / 100), c); } });
        g.berries.slice(0, Math.round(g.berries.length * k / 100)).forEach(([a, b, rr]) => { s += x.F2(ell(a, b - rr * 0.8, rr * 0.7, rr * 0.3), c); }); return s; } },
    ] });

  // ================================================================ GIFT BOX: boxes (side, front, top, lid) → paper pattern → ribbon → bow → tag
  const GPAL = { paper: '#c8102e', pattern: '#ffffff', ribbon: '#d4a72c', bow: '#d4a72c', tag: '#efe2c4' };
  const PAPER = ['#c8102e', '#1e7b3c', '#1f4fa8', '#6b2fa0', '#138a8a', '#e0457b', '#efece2', '#7a1830', '#1d2a55', '#e06a1b', '#f2c14e', '#9bc4e2', '#f4b6c2', '#b5d99c', '#2b2b2b'];
  function boxOf(x0, y0, W, H, D, dv) { const dx = D * dv * 0.85, dy = -D * dv * 0.6; return { x0, y0, W, H, D, dx, dy,
    front: rect(x0, y0, W, H), top: poly([[x0, y0], [x0 + W, y0], [x0 + W + dx, y0 + dy], [x0 + dx, y0 + dy]], true), side: poly([[x0 + W, y0], [x0 + W + dx, y0 + dy], [x0 + W + dx, y0 + H + dy], [x0 + W, y0 + H]], true),
    topM: `matrix(1 0 ${r2(dx / D)} ${r2(dy / D)} ${r2(x0)} ${r2(y0)})`, sideM: `matrix(${r2(dx / D)} ${r2(dy / D)} 0 1 ${r2(x0 + W)} ${r2(y0)})`, bowAt: [x0 + W / 2 + dx / 2, y0 + dy / 2] }; }
  function paperPat(x, kind, w, h, u, c) { let s = ''; if (kind === 2) for (let X = u * 0.25; X < w; X += u) s += x.F2(rect(X, -1, u * 0.45, h + 2), c);
    if (kind === 3) for (let Y = u * 0.5, j = 0; Y < h + u; Y += u * 0.8, j++) for (let X = (j % 2) * u * 0.5 + u * 0.3; X < w + u; X += u) s += x.F2(circ(X, Y, u * 0.16), c);
    if (kind === 4) for (let Y = u * 0.5, j = 0; Y < h + u; Y += u * 0.9, j++) for (let X = (j % 2) * u * 0.5 + u * 0.3; X < w + u; X += u) s += x.F2(poly(starPts(X, Y, u * 0.24, u * 0.1, 5), true), c);
    if (kind === 5) for (let Y = 0, j = 0; Y < h; Y += u * 0.5, j++) for (let X = (j % 2) * u * 0.5; X < w; X += u) s += x.F2(rect(X, Y, u * 0.5, u * 0.5), c);
    if (kind === 6) for (let Y = u * 0.5, j = 0; Y < h + u; Y += u, j++) for (let X = (j % 2) * u * 0.5 + u * 0.3; X < w + u; X += u) { const z = u * 0.22; let d = ''; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; d += `M${P(X - Math.cos(a) * z, Y - Math.sin(a) * z)}L${P(X + Math.cos(a) * z, Y + Math.sin(a) * z)}`; } s += x.L2(d, c, Math.max(0.6, u * 0.05)); }
    if (kind === 7) for (let X = -h; X < w + h; X += u) s += x.L2(`M${P(X, h + 1)}L${P(X + h + 2, -1)}`, c, u * 0.28);
    return s; }
  ABD_geo.addShape('gift', { l: 'Gift box', tip: 'Gift boxes in many shapes (cube, wide, tall, round hatbox, flat, a stack), papers, ribbons, bows and tags; the seed picks each unless you set it', mainPart: 'paper', pal: GPAL,
    s: [['form', 'Shape', 0, 0, 6, '0 = by the seed; 1 cube, 2 wide box, 3 tall box, 4 round hatbox, 5 flat (seen from above), 6 a stack of two', 1], ['bw', 'Width', 40, 70, 100, 'How wide'], ['h', 'Height', 30, 60, 100, 'How tall'],
      ['view', 'Angle', 0, 30, 60, 'How much of the top shows'], ['paper', 'Paper', 0, 0, 7, '0 = by the seed; 1 plain, 2 stripes, 3 dots, 4 stars, 5 checks, 6 snowflakes, 7 diagonal stripes', 1], ['finish', 'Paper finish', 0, 0, 4, '0 = by the seed; 1 gloss, 2 metallic, 3 kraft (brown paper), 4 glitter', 1],
      ['lid', 'Lid', 0, 0, 2, '0 = by the seed; 1 no lid, 2 a lid', 1], ['ribbon', 'Ribbon', 0, 0, 5, '0 = by the seed; 1 none, 2 round both ways, 3 one band, 4 two bands, 5 corner to corner', 1], ['rw', 'Ribbon width', 4, 10, 20, 'How wide the ribbon is'],
      ['bow', 'Bow', 0, 0, 6, '0 = by the seed; 1 none, 2 classic bow, 3 pom-pom, 4 flat bow, 5 curly ribbons, 6 a tag only', 1], ['tag', 'Gift tag', 0, 0, 2, '0 = by the seed; 1 none, 2 a tag', 1]],
    base(o, x) { const r = x.r, form = auto(o.form, 6, r), dv = o.view / 60, fin = auto(o.finish, 4, r), pc = x.colOf('paper');
      let W = o.bw * [1, 1, 1.35, 0.78, 1, 1.15, 1.2][form], H = o.h * [1, 0.95, 0.6, 1.45, 0.9, 1, 0.75][form], D = W * 0.8;
      const kind = auto(o.bow, 6, r), bowH = kind === 1 || kind === 6 ? 4 : W * 0.32, stack = form === 6;
      const totW = W + D * dv * 0.85, totH = (form === 5 ? W : H + D * dv * 0.6) + bowH + (stack ? H * 0.6 : 0), k = Math.min(1.25, 168 / totW, 170 / totH); W *= k; H *= k; D *= k;
      const dx = D * dv * 0.85, dy = -D * dv * 0.6, col = fin === 3 ? '#b98b5e' : pc === GPAL.paper ? (fin === 2 ? pick(r, METALS)[1] : pick(r, PAPER)) : pc;
      const pat = auto(o.paper, 7, r), pt = x.colOf('pattern'), patC = pt === GPAL.pattern ? (fin === 3 ? pick(r, ['#ffffff', '#5a3a20', '#c8102e']) : pick(r, ['#ffffff', '#f2c14e', lt(col, 0.55), dk(col, 0.6), '#c3c8d0'])) : pt;
      const rb = x.colOf('ribbon'), ribC = rb === GPAL.ribbon ? (fin === 3 ? pick(r, ['#d9c9a3', '#c8102e', '#efece2']) : pick(r, RIBBONS.filter((q) => q !== col))) : rb, bwc = x.colOf('bow');
      const boxes = []; let cx = 100;
      if (form === 4) { const rx = W / 2, ryy = Math.max(3, W * dv * 0.28), y0 = 100 - (H + bowH + ryy) / 2 + bowH + ryy; boxes.push({ round: true, cx, rx, ry: ryy, y0, H, bowAt: [cx, y0] }); }
      else if (form === 5) { const y0 = 100 - W / 2 + bowH * 0.2; boxes.push({ flat: true, x0: cx - W / 2, y0, W, H: W, bowAt: [cx, y0 + W / 2] }); }
      else { const y0 = 100 - (H - dy + bowH + (stack ? H * 0.62 : 0)) / 2 + bowH - dy + (stack ? H * 0.62 : 0), x0 = cx - (W + dx) / 2; boxes.push(boxOf(x0, y0, W, H, D, dv));
        if (stack) { const W2 = W * 0.64, H2 = H * 0.62, b = boxes[0]; boxes.push(boxOf(x0 + (W - W2) / 2 + dx * 0.2, y0 + dy * 0.3 - H2, W2, H2, D * 0.64, dv)); boxes[1].col = pick(r, PAPER.filter((q) => q !== col)); } }
      return { form, boxes, col, fin, pat, patC, ribC, ribbon: auto(o.ribbon, 5, r), rw: o.rw * k, kind, lid: auto(o.lid, 2, r) === 2, tag: kind === 6 || auto(o.tag, 2, r) === 2, bowC: bwc === GPAL.bow ? (r() < 0.6 ? ribC : pick(r, RIBBONS)) : bwc,
        u: W * (0.18 + 0.1 * r()), top: boxes[boxes.length - 1] }; },
    parts: [
      { id: 'paper', l: 'Box', tip: 'The box faces in the paper colour and finish', draw: (x) => { const g = x.geo, fin = g.fin === 2 ? 'metal' : g.fin === 4 ? 'glitter' : 'gloss'; let s = '';
        g.boxes.forEach((b, i) => { const c = b.col || g.col;
          if (b.round) { const L = b.cx - b.rx, R = b.cx + b.rx, yB = b.y0 + b.H; s += finish(x, `M${P(L, b.y0)}L${P(L, yB)}A${r2(b.rx)} ${r2(b.ry)} 0 0 0 ${P(R, yB)}L${P(R, b.y0)}A${r2(b.rx)} ${r2(b.ry)} 0 0 1 ${P(L, b.y0)}Z`, c, fin, null, 'r' + i) + x.F(ell(b.cx, b.y0, b.rx, b.ry), lt(c, 0.22)); return; }
          if (b.flat) { s += finish(x, rect(b.x0, b.y0, b.W, b.H), c, fin, null, 'f' + i); return; }
          s += x.F(b.side, dk(c, 0.78)) + finish(x, b.front, c, fin, null, 'b' + i) + x.F(b.top, lt(c, 0.22)); }); return s; } },
      { id: 'pattern', l: 'Paper pattern', tip: 'Stripes, dots, stars, checks, snowflakes or diagonal stripes on the paper', draw: (x) => { const g = x.geo; if (g.pat === 1) return ''; let s = '';
        g.boxes.forEach((b, i) => { const c = g.patC, u = g.u * (b.W ? b.W / g.boxes[0].W || 1 : 1);
          if (b.round) { const L = b.cx - b.rx, yB = b.y0 + b.H; s += clipTo(x, `M${P(L, b.y0)}L${P(L, yB)}A${r2(b.rx)} ${r2(b.ry)} 0 0 0 ${P(b.cx + b.rx, yB)}L${P(b.cx + b.rx, b.y0)}A${r2(b.rx)} ${r2(b.ry)} 0 0 1 ${P(L, b.y0)}Z`, 'r' + i, `<g transform="translate(${r2(L)} ${r2(b.y0 - b.ry)})">${paperPat(x, g.pat, 2 * b.rx, b.H + 2 * b.ry, u, c)}</g>`); return; }
          if (b.flat) { s += clipTo(x, rect(b.x0, b.y0, b.W, b.H), 'f' + i, `<g transform="translate(${r2(b.x0)} ${r2(b.y0)})">${paperPat(x, g.pat, b.W, b.H, u, c)}</g>`); return; }
          s += clipTo(x, b.front, 'b' + i, `<g transform="translate(${r2(b.x0)} ${r2(b.y0)})">${paperPat(x, g.pat, b.W, b.H, u, c)}</g>`);
          s += `<g transform="${b.topM}"><clipPath id="${x.uid}t${i}"><rect x="0" y="0" width="${r2(b.W)}" height="${r2(b.D)}"/></clipPath><g clip-path="url(#${x.uid}t${i})">${paperPat(x, g.pat, b.W, b.D, u, c)}</g></g>`;
          s += `<g transform="${b.sideM}"><clipPath id="${x.uid}s${i}"><rect x="0" y="0" width="${r2(b.D)}" height="${r2(b.H)}"/></clipPath><g clip-path="url(#${x.uid}s${i})" opacity=".85">${paperPat(x, g.pat, b.D, b.H, u, c)}</g></g>`; }); return s; } },
      { id: 'lid', l: 'Lid', tip: 'The lid’s edge', draw: (x) => { const g = x.geo; if (!g.lid) return ''; let s = '';
        g.boxes.forEach((b, i) => { const c = b.col || g.col, h = (b.H || 20) * 0.18;
          if (b.round) { const L = b.cx - b.rx - 2, R = b.cx + b.rx + 2; s += x.F(`M${P(L, b.y0)}L${P(L, b.y0 + h)}A${r2(b.rx + 2)} ${r2(b.ry)} 0 0 0 ${P(R, b.y0 + h)}L${P(R, b.y0)}A${r2(b.rx + 2)} ${r2(b.ry)} 0 0 1 ${P(L, b.y0)}Z`, dk(c, 0.92)) + x.F(ell(b.cx, b.y0, b.rx + 2, b.ry), lt(c, 0.25)); return; }
          if (b.flat) return; s += x.F(poly([[b.x0 + b.W + 1.5, b.y0 - 1], [b.x0 + b.W + b.dx + 1.5, b.y0 + b.dy - 1], [b.x0 + b.W + b.dx + 1.5, b.y0 + b.dy + h], [b.x0 + b.W + 1.5, b.y0 + h]], true), dk(c, 0.7))
            + x.F(rect(b.x0 - 1.5, b.y0 - 1, b.W + 3, h + 1), dk(c, 0.92)); }); return s; } },
      { id: 'ribbon', l: 'Ribbon', tip: 'The ribbon round the box', draw: (x, c0) => { const g = x.geo, c = g.ribC, w = g.rw; if (g.ribbon === 1) return ''; let s = '';
        g.boxes.slice(-1).concat(g.boxes.length > 1 ? [g.boxes[0]] : []).forEach((b) => {
          if (b.round) { s += x.F(rect(b.cx - w / 2, b.y0, w, b.H + b.ry * 0.9), c) + x.F(rect(b.cx - w / 2, b.y0 - b.ry, w, b.ry * 2), lt(c, 0.15)); if (g.ribbon === 2) s += x.F(rect(b.cx - b.rx, b.y0 - w * 0.3, b.rx * 2, w * 0.6), lt(c, 0.15)); return; }
          if (b.flat) { const xs = g.ribbon === 4 ? [b.W * 0.33, b.W * 0.67] : [b.W / 2]; xs.forEach((X) => { s += x.F(rect(b.x0 + X - w / 2, b.y0, w, b.H), c); }); if (g.ribbon === 2 || g.ribbon === 5) s += x.F(rect(b.x0, b.y0 + b.H / 2 - w / 2, b.W, w), c); return; }
          const xs = g.ribbon === 4 ? [b.W * 0.3, b.W * 0.7] : [b.W / 2];
          if (g.ribbon === 5) { s += clipTo(x, b.front, 'd', x.F(poly([[b.x0 - w, b.y0 + b.H], [b.x0, b.y0 + b.H + w], [b.x0 + b.W + w, b.y0], [b.x0 + b.W, b.y0 - w]], true), c)); }
          else xs.forEach((X) => { s += x.F(rect(b.x0 + X - w / 2, b.y0, w, b.H), c); });
          s += `<g transform="${b.topM}">${xs.map((X) => x.F(rect(X - w / 2, 0, w, b.D), lt(c, 0.15))).join('')}${g.ribbon === 2 ? x.F(rect(0, b.D / 2 - w / 2, b.W, w), lt(c, 0.15)) : ''}</g>`;
          if (g.ribbon === 2) s += `<g transform="${b.sideM}">${x.F(rect(b.D / 2 - w / 2, 0, w, b.H), dk(c, 0.8))}</g>`; }); return s; } },
      { id: 'bow', l: 'Bow', tip: 'The bow: classic, pom-pom, flat or curly ribbons', draw: (x) => { const g = x.geo, b = g.top, [bx, by] = b.bowAt, c = g.bowC, s0 = (b.W || b.rx * 2) * 0.2; let s = '';
        if (g.kind === 2) s = bowLoops(x, bx, by - s0 * 0.3, s0, c);
        if (g.kind === 3) { let q = ''; [[12, 1, 0], [8, 0.68, 15]].forEach(([n, k, off]) => { for (let i = 0; i < n; i++) q += at(bx, by, i * 360 / n + off - 90, x.F(leafD(s0 * 1.25 * k, s0 * 0.38 * k), i % 2 ? dk(c, 0.85) : c)); }); s = `<g transform="translate(${r2(bx)} ${r2(by)}) scale(1 .7) translate(${r2(-bx)} ${r2(-by)})">${q}</g>` + x.F(circ(bx, by - 2, s0 * 0.28), lt(c, 0.2)); }
        if (g.kind === 4) s = x.F(ell(bx - s0 * 0.75, by - 2, s0 * 0.8, s0 * 0.32), c) + x.F(ell(bx + s0 * 0.75, by - 2, s0 * 0.8, s0 * 0.32), c) + x.F(rounded([[bx - s0 * 0.25, by - s0 * 0.3], [bx + s0 * 0.25, by - s0 * 0.3], [bx + s0 * 0.25, by + s0 * 0.2], [bx - s0 * 0.25, by + s0 * 0.2]], 0.3), dk(c, 0.85));
        if (g.kind === 5) { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + x.r(), L = s0 * (1.2 + x.r()), e = [bx + Math.cos(a) * L, by + Math.abs(Math.sin(a)) * L * 0.8 + 4]; let d = `M${P(bx, by)}`; for (let k = 1; k <= 10; k++) { const t = k / 10, rr = 3 + t * 3; d += `L${P(bx + (e[0] - bx) * t + Math.cos(t * 14) * rr, by + (e[1] - by) * t + Math.sin(t * 14) * rr)}`; } s += x.L(d, i % 2 ? dk(c, 0.8) : c, Math.max(1, g.rw * 0.3)); } s += x.F(circ(bx, by, s0 * 0.22), c); }
        return s; } },
      { id: 'tag', l: 'Tag', tip: 'A gift tag on a string', draw: (x, c) => { const g = x.geo; if (!g.tag) return ''; const b = g.boxes[0], [bx, by] = g.top.bowAt, tx = b.round ? b.cx - b.rx * 0.7 : b.flat ? b.x0 + b.W * 0.15 : b.x0 + b.W * 0.12, ty = b.round ? b.y0 + b.H * 0.35 : b.flat ? b.y0 + b.H * 0.7 : b.y0 + b.H * 0.3, z = (b.W || b.rx * 2) * 0.16;
        return x.L(`M${P(bx, by)}Q${P((bx + tx) / 2, ty - z)} ${P(tx + z * 0.25, ty)}`, '#8a6a4a', x.w * 0.5) + at(tx, ty, -18 + x.j(8), x.F(poly([[0, -z * 0.35], [z * 0.25, -z * 0.55], [z * 1.4, -z * 0.55], [z * 1.4, z * 0.55], [z * 0.25, z * 0.55], [0, z * 0.35]], true), c) + x.F2(circ(z * 0.3, 0, z * 0.09), '#8a6a4a') + x.L2(`M${r2(z * 0.55)} ${r2(-z * 0.12)}H${r2(z * 1.2)}M${r2(z * 0.55)} ${r2(z * 0.14)}H${r2(z * 1.05)}`, '#9a8a7a', x.w * 0.35)); } },
    ] });
})();
