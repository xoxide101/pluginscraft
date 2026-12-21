/* ABDCraft shape plugins: the fill-style kit. One outline (heart, star, circle, cloud…) × a fill style × a layout × a colour scheme.
   Fill styles: glossy, scribble, patchwork, stripes, paint strokes, watercolour, sketch, polka dots, chevrons.
   Layouts: one, a pair, a cluster, a row, a garland on a string, a bunch of balloons tied to a gift.
   Every shape is drawn round (0, 0) at size s (it fits in −s … s), then moved into place, so clips and patterns
   stay with it however it is turned. window.ABD_fills lets other shapes use the same fills (paint(x, d, s, fill, cols, r, id)). */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, dk } = ABD_geo.lib;
  const TAU = Math.PI * 2;
  const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const hx = (c) => { const h = String(c).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.length === 3 ? h[i / 2] + h[i / 2] : h.slice(i, i + 2), 16) || 0); };
  const mixC = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lt = (c, t) => mixC(c, '#ffffff', t);

  // ---------------------------------------------------------------- outlines, centred on 0, 0
  const OUT = {
    heart: (s) => { const q = (a, b) => P(a * s, b * s); return `M${q(0, -0.45)}C${q(-0.15, -0.88)} ${q(-1, -0.95)} ${q(-1, -0.25)}C${q(-1, 0.25)} ${q(-0.45, 0.55)} ${q(0, 0.95)}C${q(0.45, 0.55)} ${q(1, 0.25)} ${q(1, -0.25)}C${q(1, -0.95)} ${q(0.15, -0.88)} ${q(0, -0.45)}Z`; },
    star: (s) => poly(Array.from({ length: 10 }, (_, i) => pol(0, 0.08 * s, i % 2 ? s * 0.46 : s, -Math.PI / 2 + i * Math.PI / 5)), true),
    round: (s) => circ(0, 0, s * 0.92),
    cloud: (s) => { const n = 9, pts = Array.from({ length: n }, (_, i) => pol(0, 0, 1, i * TAU / n - Math.PI / 2)).map(([a, b]) => [a * s * 0.86, b * s * 0.58]);
      let d = `M${P(...pts[0])}`; for (let i = 1; i <= n; i++) { const p = pts[i % n], q = pts[i - 1], ch = Math.hypot(p[0] - q[0], p[1] - q[1]); d += `A${r2(ch * 0.62)} ${r2(ch * 0.62)} 0 0 1 ${P(...p)}`; } return d + 'Z'; },
  };
  const FILL_N = ['glossy', 'scribble', 'patchwork', 'stripes', 'paint strokes', 'watercolour', 'sketch', 'polka dots', 'chevrons'];
  const SCHEMES = [['reds', ['#d62839', '#e63946', '#b5172e', '#ff6b6b']], ['pinks', ['#f06292', '#f8a5c2', '#ec407a', '#ffb3c6', '#ff8fab']], ['pastel rainbow', ['#f7a8c4', '#8e7cc3', '#8fd3f4', '#fff1a8', '#f9c6d3', '#b39ddb']],
    ['bright rainbow', ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa']], ['blues', ['#5b8bd9', '#8fb3ea', '#3d6cc0', '#c3d7f5', '#2f4f9a']], ['purples', ['#8e44ad', '#b388eb', '#6a1b9a', '#d1b3ff', '#7e57c2']],
    ['golds', ['#d4a017', '#f2c94c', '#b8860b', '#ffe08a']], ['love mix', ['#ff6b8b', '#ff9eb5', '#ffb36b', '#e0457b', '#ff8fa3']], ['greens', ['#43a047', '#81c784', '#2e7d32', '#c5e1a5', '#00897b']]];

  // ---------------------------------------------------------------- one shape in a fill style. d = its outline at size s, cols = the scheme’s colours, r = random, id = unique id
  function paint(x, d, s, fill, cols, r, id) {
    const c = cols[0], colour = x.mode === 'colour', ink = colour ? dk(dk(dk(c))) : '#111', clip = (body) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
    const outline = (k = 0.06) => x.L(d, ink, Math.max(x.w * 0.6, s * k));
    if (!colour && (fill === 5 || fill === 6)) fill = 7;   // paint and watercolour need colour: line art in black and white / one ink
    if (fill === 1) return x.F(d, colour ? dk(c) : c) + clip(`<path d="${d}" transform="translate(${r2(-s * 0.07)} ${r2(-s * 0.06)})" fill="${colour ? c : 'none'}"/>`) + outline(0.07)
      + (colour ? x.L(`M${P(-s * 0.62, -s * 0.05)}Q${P(-s * 0.62, -s * 0.55)} ${P(-s * 0.25, -s * 0.62)}`, '#ffffff', s * 0.1) + `<circle cx="${r2(-s * 0.63)}" cy="${r2(s * 0.14)}" r="${r2(s * 0.055)}" fill="#fff"/>` : '');
    if (fill === 2) { let a = `M${P(-s * 1.2, -s)}`, b = ''; const st = s * 0.13; for (let i = 1; i < 16; i++) a += `L${P(-s * 1.2 + i * st + (i % 2 ? s * 0.35 : 0), i % 2 ? s : -s)}`;
      for (let i = 0; i < 7; i++) { const x0 = s * (0.05 + i * 0.14); b += `M${P(x0 - s * 0.25, s)}L${P(x0 + s * 0.3, -s)}`; }
      const sc = `<g transform="scale(.86)">${clip(x.L(a, c, st * 0.55) + x.L(b, c, s * 0.035))}</g>`;
      return (colour ? `<path d="${d}" fill="#fff"/>` : x.F(d, '#fff')) + sc + [0, 1, 2].map((k) => `<g transform="rotate(${r2((r() - 0.5) * 3)}) scale(${(0.98 + r() * 0.05).toFixed(3)})">${x.L(d, c, s * (k ? 0.035 : 0.09))}</g>`).join(''); }
    if (fill === 3) { const cell = s * 0.4; let g = '', st = ''; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const cc = cols[Math.floor(r() * cols.length)], px = i * cell, py = j * cell, pat = Math.floor(r() * 4), l2 = lt(cc, 0.55);
        g += x.F(`M${P(px - cell / 2, py - cell / 2)}h${r2(cell)}v${r2(cell)}h${r2(-cell)}Z`, cc);
        if (colour && pat === 1) for (const [u, v] of [[-0.25, -0.25], [0.25, -0.25], [0, 0], [-0.25, 0.25], [0.25, 0.25]]) g += `<circle cx="${r2(px + u * cell)}" cy="${r2(py + v * cell)}" r="${r2(cell * 0.06)}" fill="${l2}"/>`;
        if (colour && pat === 2) { let f = ''; for (let q = 0; q < 5; q++) { const p = pol(px, py, cell * 0.13, q * TAU / 5); f += circ(p[0], p[1], cell * 0.08); } g += `<path d="${f}" fill="${l2}"/><circle cx="${r2(px)}" cy="${r2(py)}" r="${r2(cell * 0.06)}" fill="${dk(cc)}"/>`; }
        if (colour && pat === 3) g += `<path d="M${P(px - cell / 2, py - cell * 0.15)}h${r2(cell)}M${P(px - cell / 2, py + cell * 0.15)}h${r2(cell)}" stroke="${l2}" stroke-width="${r2(cell * 0.07)}"/>`; }
      for (let i = -3; i <= 3; i += 2) for (let t = -4; t <= 4; t++) st += `M${P(i * cell + cell / 2 - cell * 0.08, t * cell * 0.5)}l${r2(cell * 0.16)} ${r2(-cell * 0.1)}`;
      return clip(`<g transform="rotate(45)">${g}${x.L(st, ink, s * 0.02)}</g>`) + outline(0.05); }
    if (fill === 4) { const n = 6 + Math.floor(r() * 3), h = 2 * s / n; let g = '', ln = ''; for (let i = 0; i < n; i++) { g += x.F(`M${P(-s, -s + i * h)}h${r2(2 * s)}v${r2(h + 0.5)}h${r2(-2 * s)}Z`, cols[i % cols.length]); if (i) ln += `M${P(-s, -s + i * h)}h${r2(2 * s)}`; }
      return clip(g + x.L(ln, ink, s * 0.035) + (colour ? `<path d="${d}" transform="translate(${r2(-s * 0.08)} ${r2(-s * 0.09)})" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="${r2(s * 0.14)}"/>` : '')) + outline(0.06); }
    if (fill === 5) { let g = ''; [1, 0.88, 0.77, 0.66, 0.55, 0.44, 0.33, 0.22].forEach((k, i) => { const cc = cols[(i + Math.floor(r() * cols.length)) % cols.length];
        g += `<path d="${d}" transform="scale(${k}) rotate(${r2((r() - 0.5) * 10)})" fill="none" stroke="${cc}" stroke-width="${r2(s * (0.09 + r() * 0.06) / k)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${r2(s * (1.2 + r()) / k)} ${r2(s * 0.08 / k)}" opacity=".95"/>`
          + `<path d="${d}" transform="scale(${(k * 1.02).toFixed(3)})" fill="none" stroke="${lt(cc, 0.35)}" stroke-width="${r2(s * 0.03 / k)}" stroke-dasharray="${r2(s * 0.2)} ${r2(s * 0.12)}" opacity=".8"/>`; });
      g += `<path d="${d}" transform="scale(.14)" fill="${cols[0]}"/>`;
      for (let i = 0; i < 22; i++) { const p = pol(0, 0, s * (0.95 + r() * 0.4), r() * TAU); g += `<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="${r2(s * (0.012 + r() * 0.03))}" fill="${cols[Math.floor(r() * cols.length)]}"/>`; }
      for (let i = 0; i < 2; i++) { const px = s * (0.15 + i * 0.3), py = s * (0.4 - i * 0.2), L = s * (0.4 + r() * 0.5), cc = cols[Math.floor(r() * cols.length)];
        g += `<path d="M${P(px, py)}v${r2(L)}" stroke="${cc}" stroke-width="${r2(s * 0.035)}" stroke-linecap="round"/><circle cx="${r2(px)}" cy="${r2(py + L)}" r="${r2(s * 0.035)}" fill="${cc}"/>`; }
      return g; }
    if (fill === 6) { let g = ''; for (let i = 0; i < 4; i++) g += `<path d="${d}" transform="translate(${r2((r() - 0.5) * s * 0.07)} ${r2((r() - 0.5) * s * 0.07)}) scale(${(0.95 + r() * 0.07).toFixed(3)})" fill="${cols[i % 2 ? Math.min(1, cols.length - 1) : 0]}" fill-opacity=".38"/>`;
      return g + `<path d="${d}" fill="none" stroke="${dk(c)}" stroke-opacity=".4" stroke-width="${r2(s * 0.035)}"/>` + `<ellipse cx="${r2(-s * 0.45)}" cy="${r2(-s * 0.3)}" rx="${r2(s * 0.2)}" ry="${r2(s * 0.11)}" transform="rotate(-35 ${r2(-s * 0.45)} ${r2(-s * 0.3)})" fill="#fff" fill-opacity=".55"/>`; }
    if (fill === 7) { let g = ''; [0.78, 0.58, 0.38].forEach((k) => { g += `<g transform="scale(${k})">${x.L(d, ink, s * 0.02 / k)}</g>`; }); let h = ''; for (let i = 0; i < 9; i++) h += `M${P(s * (0.2 + i * 0.09), -s)}l${r2(-s * 0.5)} ${r2(2 * s)}`;
      return x.F(d, colour ? lt(c, 0.85) : '#fff') + g + clip(x.L(h, ink, s * 0.018)) + outline(0.05); }
    if (fill === 8) { let g = ''; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) g += circ(i * s * 0.3 + (j % 2 ? s * 0.15 : 0), j * s * 0.26, s * 0.07);
      return x.F(d, c) + clip(x.F2(g, colour ? lt(c, 0.7) : '#fff')) + outline(0.05); }
    let g = ''; for (let j = -4; j <= 4; j++) { let z = `M${P(-s * 1.1, j * s * 0.34)}`; for (let i = 1; i <= 12; i++) z += `L${P(-s * 1.1 + i * s * 0.2, j * s * 0.34 + (i % 2 ? -s * 0.1 : 0))}`; g += z; }
    return x.F(d, c) + clip(x.L(g, colour ? lt(c, 0.65) : '#fff', s * 0.06)) + outline(0.05);
  }

  const LAY_N = ['one', 'a pair', 'a cluster', 'a row', 'a garland on a string', 'balloons tied to a gift'];
  const bowAt = (x, cx, cy, s, c) => x.F(`M${P(cx, cy)}C${P(cx - s, cy - s * 0.8)} ${P(cx - s * 1.4, cy + s * 0.1)} ${P(cx, cy)}Z`, c) + x.F(`M${P(cx, cy)}C${P(cx + s, cy - s * 0.8)} ${P(cx + s * 1.4, cy + s * 0.1)} ${P(cx, cy)}Z`, c);
  function addStyled(id, outline, l, tip) {
    ABD_geo.addShape(id, { l, tip, mainPart: 'shapes', pal: { string: '#8a6a4a', shapes: '#e63946', gift: '#f48fb1' },
      s: [['fill', 'Fill style', 0, 0, 9, '0 = by the seed; ' + FILL_N.map((f, i) => `${i + 1} ${f}`).join(', '), 1], ['scheme', 'Colours', 0, 0, SCHEMES.length, '0 = by the seed; ' + SCHEMES.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
        ['lay', 'Layout', 0, 0, 6, '0 = by the seed; ' + LAY_N.map((f, i) => `${i + 1} ${f}`).join(', '), 1], ['count', 'How many', 0, 0, 9, '0 = by the seed; how many on a garland or in a bunch (3–9)', 1],
        ['mixed', 'Mixed fills', 0, 0, 1, 'Garlands, bunches and clusters: 0 = by the seed, 1 = each in another fill', 1], ['size', 'Size', 40, 80, 96, 'How big (one on its own)'], ['tilt', 'Tilt', -30, 0, 30, 'Tilt']],
      base(o, x) { const rs = x.rs, note = x.note, ch = (k, fn, why) => { if (o[k]) { note(k, o[k], 'slider'); return o[k]; } const rv = rs(), v = fn(rv); note(k, v, `slider 0 → by the seed: ${why}, r = ${rv.toFixed(4)}`); return v; };
        const fill = ch('fill', (v) => 1 + Math.floor(v * 9), '1 + ⌊r × 9⌋ (' + FILL_N.join(', ') + ')'), sc = ch('scheme', (v) => 1 + Math.floor(v * SCHEMES.length), '1 + ⌊r × ' + SCHEMES.length + '⌋');
        const lay = ch('lay', (v) => (v < 0.35 ? 1 : 2 + Math.floor((v - 0.35) / 0.65 * 5)), 'one below 0.35, else one of 5 layouts'), cols = SCHEMES[sc - 1][1];
        const cnt = o.count || 5 + Math.floor(rs() * 3), mixed = o.mixed || (lay >= 3 && rs() < 0.6 ? 1 : 0);
        note('how many', cnt, o.count ? 'slider' : '5 + ⌊r × 3⌋ (garland and balloons)'); note('fills', mixed ? 'mixed' : 'the same', o.mixed ? 'slider' : 'cluster, row, garland, balloons: mixed with chance 0.6');
        const items = [], fillOf = () => (mixed ? 1 + Math.floor(rs() * 9) : fill), colOf = (i) => [...cols.slice(i % cols.length), ...cols.slice(0, i % cols.length)];
        if (lay === 1) items.push({ x: 100, y: 100, s: o.size, a: o.tilt, f: fill, c: cols });
        else if (lay === 2) { items.push({ x: 124, y: 114, s: o.size * 0.6, a: o.tilt + 14, f: fillOf(), c: colOf(1) }); items.push({ x: 82, y: 92, s: o.size * 0.72, a: o.tilt - 10, f: fill, c: cols }); }
        else if (lay === 3) [[68, 114, 0.5, -16], [132, 114, 0.5, 16], [100, 86, 0.62, 0]].forEach(([px, py, k, a], i) => items.push({ x: px, y: py, s: o.size * k, a: o.tilt + a, f: i === 2 ? fill : fillOf(), c: colOf(i) }));
        else if (lay === 4) [-1, 0, 1].forEach((k, i) => items.push({ x: 100 + k * 62, y: 100, s: 30, a: o.tilt + k * 10, f: k ? fillOf() : fill, c: colOf(i) }));
        else if (lay === 5) { for (let i = 0; i < cnt; i++) { const t = (i + 0.5) / cnt, px = 10 + 180 * t, py = 34 + 4 * 44 * t * (1 - t), drop = rs() < 0.35 ? 18 + rs() * 46 : 0, sz = 16 + rs() * 10;
          items.push({ x: px, y: py + drop + sz * 0.9, s: sz, a: (rs() - 0.5) * 20, f: fillOf(), c: colOf(i), hang: [px, py, drop] }); } }
        else { const kx = 100, ky = 150; for (let i = 0; i < cnt; i++) { const a = -Math.PI / 2 + (i / Math.max(1, cnt - 1) - 0.5) * 1.9, rr = 90 + (i % 2) * 18, px = kx + Math.cos(a) * rr * 0.78, py = ky + Math.sin(a) * rr;
          items.push({ x: px, y: py, s: 17 + rs() * 5, a: (rs() - 0.5) * 16, f: mixed ? fillOf() : [1, 6][Math.floor(rs() * 2)], c: colOf(i), tie: [kx, ky] }); } }
        note('layout', LAY_N[lay - 1], items.length + ' placed');
        return { pal: { shapes: cols[0], gift: cols[Math.min(1, cols.length - 1)] }, items, lay, fill, cols, outline };
      },
      parts: [
        { id: 'string', l: 'String', tip: 'The garland string or the balloon strings', draw: (x, c) => { const g = x.geo; let d = '';
          if (g.lay === 5) { d += 'M10 34Q100 122 190 34'; g.items.forEach((p) => { if (p.hang[2]) d += `M${P(p.hang[0], p.hang[1])}V${r2(p.hang[1] + p.hang[2] + 2)}`; }); }
          if (g.lay === 6) g.items.forEach((p) => { d += `M${P(p.x, p.y + p.s * 0.9)}Q${P((p.x + p.tie[0]) / 2 + (p.x < 100 ? 8 : -8), (p.y + p.tie[1]) / 2)} ${P(p.tie[0], p.tie[1])}`; });
          return d ? x.L(d, c, Math.max(0.6, x.w * 0.35)) : ''; } },
        { id: 'shapes', l: 'Shapes', tip: 'The shapes, in their fill style and colour scheme (a colour you pick here sets the main colour)', draw: (x, c) => { const g = x.geo, own = x.userCol('shapes');
          return g.items.map((p, i) => `<g transform="translate(${r2(p.x)} ${r2(p.y)}) rotate(${r2(p.a)})">${paint(x, g.outline(p.s), p.s, p.f, own ? [c, ...p.c.slice(1)] : p.c, x.r, x.uid + 'k' + i)}</g>`).join(''); } },
        { id: 'gift', l: 'Gift', tip: 'The heart-shaped gift the balloons are tied to', draw: (x, c) => { const g = x.geo; if (g.lay !== 6) return ''; const s = 20;
          return `<g transform="translate(100 ${r2(150 + s * 0.8)})">${paint(x, OUT.heart(s), s, 1, [c, dk(c)], x.r, x.uid + 'gb')}${x.L(`M0 ${r2(-s * 0.45)}V${r2(s * 0.95)}`, dk(c), s * 0.12)}${bowAt(x, 0, -s * 0.45, s * 0.55, dk(c))}</g>`; } },
      ] });
  }
  addStyled('heart-st', OUT.heart, 'Heart (styles)', 'A heart in a fill style (glossy, scribble, patchwork, stripes, paint, watercolour, sketch, dots, chevrons): alone, a pair, a cluster, a row, a garland or balloons');
  addStyled('star-st', OUT.star, 'Star (styles)', 'A star in a fill style: alone, a pair, a cluster, a row, a garland or balloons');
  addStyled('round-st', OUT.round, 'Circle (styles)', 'A circle in a fill style: alone, a pair, a cluster, a row, a garland or balloons');
  addStyled('cloud-st', OUT.cloud, 'Cloud (styles)', 'A cloud in a fill style: alone, a pair, a cluster, a row, a garland or balloons');
  // ================================================================ HANDS MAKING A HEART: wrist and palm → finger lines → (a heart in the middle)
  // each hand is a band along half of a heart curve: fingers over the top lobe, the palm on the side, the thumb down to the tip
  const SKIN = [['light', '#f6d5c3'], ['peach', '#f3a98f'], ['medium', '#d9a07a'], ['tan', '#b9705a'], ['brown', '#8d5a3b'], ['dark', '#5a3526']];
  const hp = (u, k) => [16 * Math.pow(Math.sin(u), 3) * k, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * k];
  function handPts(k, s) { const N = 60, inner = [], outer = [], ins = [];
    for (let i = 0; i <= N; i++) { const t = i / N, u = 2 * Math.PI - t * Math.PI * 0.999, p = hp(u, k), q = hp(u - 0.01, k), a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = Math.sin(a), ny = -Math.cos(a);
      const th = s * (t < 0.4 ? 0.3 + t * 0.12 : t < 0.72 ? 0.35 + (t - 0.4) * 0.9 : Math.max(0.1, 0.64 - (t - 0.72) * 2));
      inner.push(p); outer.push([p[0] - nx * th, p[1] - ny * th]); ins.push({ p, nx: -nx, ny: -ny, th }); }
    const i0 = Math.round(N * 0.42), i1 = Math.round(N * 0.74), dir = [-0.95 * s, 0.8 * s];
    const out2 = [...outer.slice(0, i0 + 1), [outer[i0][0] + dir[0], outer[i0][1] + dir[1]], [outer[i1][0] + dir[0] * 0.9, outer[i1][1] + dir[1] * 0.9], ...outer.slice(i1)];
    return { poly: [...inner, ...out2.reverse()], ins }; }
  ABD_geo.addShape('hands', { l: 'Hands making a heart', tip: 'Two hands shaping a heart with fingers and thumbs, in skin tones or line art, with or without a heart inside', mainPart: 'hands',
    pal: { hands: '#d9a07a', lines: '#5a3526', heart: '#e53950' },
    s: [['skin', 'Skin tone', 0, 0, SKIN.length, '0 = by the seed; ' + SKIN.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1], ['two', 'Two tones', 0, 0, 1, '0 = both hands the same; 1 = the right hand another tone', 1],
      ['inside', 'Heart inside', 0, 0, 2, '0 = by the seed; 1 none, 2 a glossy heart in the middle', 1], ['size', 'Size', 55, 72, 85, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, sk = o.skin || 1 + Math.floor(rs() * SKIN.length), sk2 = o.two ? 1 + (sk + 1 + Math.floor(rs() * (SKIN.length - 1))) % SKIN.length : sk, ins = o.inside || (rs() < 0.5 ? 1 : 2);
      x.note('skin tone', SKIN[sk - 1][0], o.skin ? 'slider' : 'by the seed'); x.note('heart inside', ins === 2 ? 'yes' : 'no', o.inside ? 'slider' : 'chance 0.5');
      const s = o.size * 0.5, k = o.size / 17.5, H = handPts(k, s); return { pal: { hands: SKIN[sk - 1][1] }, c2: SKIN[sk2 - 1][1], H, s, k, ins }; },
    parts: [
      { id: 'hands', l: 'Hands', tip: 'Both hands (the right hand is the left one mirrored)', draw: (x, c) => { const g = x.geo, d = ABD_geo.lib.smoothLoop ? ABD_geo.lib.smoothLoop(g.H.poly) : poly(g.H.poly, true), c2 = x.userCol('hands') ? c : g.c2;
        return `<g transform="translate(100 98) rotate(${r2(x.o.tilt)})">${x.F(d, c)}<g transform="scale(-1 1)">${x.F(d, c2)}</g></g>`; } },
      { id: 'lines', l: 'Finger lines', tip: 'The lines between the fingers, the knuckles and the thumb', draw: (x, c) => { const g = x.geo, I = g.H.ins, N = I.length - 1; let d = '';
        [0.3, 0.55, 0.8].forEach((f, j) => { const a = 1, b = Math.round(N * (0.36 + j * 0.03)); let z = ''; for (let i = a; i <= b; i++) { const q = I[i]; z += (i === a ? 'M' : 'L') + P(q.p[0] + q.nx * q.th * f, q.p[1] + q.ny * q.th * f); } d += z; });
        for (let j = 0; j < 3; j++) { const q = I[Math.round(N * (0.4 + j * 0.03))]; d += `M${P(q.p[0] + q.nx * q.th * 0.15, q.p[1] + q.ny * q.th * 0.15)}q${r2(q.nx * q.th * 0.25 + 1.5)} ${r2(q.ny * q.th * 0.25 - 1)} ${r2(q.nx * q.th * 0.5)} ${r2(q.ny * q.th * 0.5)}`; }
        let z = ''; for (let i = Math.round(N * 0.8); i <= N - 2; i++) { const q = I[i]; z += (z ? 'L' : 'M') + P(q.p[0] + q.nx * q.th * 0.55, q.p[1] + q.ny * q.th * 0.55); } d += z;
        const L = x.L(d, x.mode === 'colour' ? c : '#111', Math.max(0.7, x.w * 0.4)); return `<g transform="translate(100 98) rotate(${r2(x.o.tilt)})">${L}<g transform="scale(-1 1)">${L}</g></g>`; } },
      { id: 'heart', l: 'Heart inside', tip: 'A glossy heart in the middle (the Heart inside slider)', draw: (x, c) => (x.geo.ins === 2 ? `<g transform="translate(100 ${r2(98 + x.geo.k * 1.5)}) rotate(${r2(x.o.tilt)})">${paint(x, OUT.heart(x.geo.k * 6.5), x.geo.k * 6.5, 1, [c], x.r, x.uid + 'h')}</g>` : '') },
    ] });

  window.ABD_fills = { paint, outlines: OUT, fills: FILL_N, schemes: SCHEMES, layouts: LAY_N, addStyled };
})();
