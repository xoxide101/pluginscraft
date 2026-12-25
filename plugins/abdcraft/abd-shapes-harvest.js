/* ABDCraft shape plugins: Halloween and harvest. Pumpkin (shapes, colours, ribs, stems and vines; carved or painted faces
   for Halloween, or painted designs for Thanksgiving and autumn), Gourds and squash (nine kinds drawn from a profile: the
   radius from top to bottom, bent for the crooked necks), and Ghost (bodies, moods, eyes, mouths, blush, a bow, a witch hat,
   a BOO). Every choice is a slider with 0 = by the seed. */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, dk, smoothLoop } = ABD_geo.lib;
  const hx = (c) => { const h = String(c).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.length === 3 ? h[i / 2] + h[i / 2] : h.slice(i, i + 2), 16) || 0); };
  const mixC = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lt = (c, t) => mixC(c, '#ffffff', t), dkn = (c, t) => mixC(c, '#000000', t);
  const ell = (cx, cy, rx, ry) => `M${P(cx - rx, cy)}A${r2(rx)} ${r2(ry)} 0 1 0 ${P(cx + rx, cy)}A${r2(rx)} ${r2(ry)} 0 1 0 ${P(cx - rx, cy)}Z`;
  const pick = (v, n, rs) => v || 1 + Math.floor(rs() * n);
  const by = (o, k) => (o[k] ? 'slider' : 'by the seed');
  const rot = (x) => `rotate(${r2(x.o.tilt || 0)} 100 100)`;
  const heartD = (cx, cy, s) => { const q = (a, b) => P(cx + a * s, cy + b * s); return `M${q(0, -0.45)}C${q(-0.15, -0.88)} ${q(-1, -0.95)} ${q(-1, -0.25)}C${q(-1, 0.25)} ${q(-0.45, 0.55)} ${q(0, 0.95)}C${q(0.45, 0.55)} ${q(1, 0.25)} ${q(1, -0.25)}C${q(1, -0.95)} ${q(0.15, -0.88)} ${q(0, -0.45)}Z`; };
  const starD = (cx, cy, s) => poly(Array.from({ length: 10 }, (_, i) => [cx + Math.cos(-Math.PI / 2 + i * Math.PI / 5) * (i % 2 ? s * 0.45 : s), cy + Math.sin(-Math.PI / 2 + i * Math.PI / 5) * (i % 2 ? s * 0.45 : s)]), true);
  const leafD = (x0, y0, L, a, w) => { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => P(x0 + u * c - v * s, y0 + u * s + v * c); return `M${q(0, 0)}Q${q(L * 0.45, -L * w)} ${q(L, 0)}Q${q(L * 0.45, L * w)} ${q(0, 0)}Z`; };
  const write = (x, str, cx, cy, h, c) => { const T = ABD_geo.office && ABD_geo.office.txt; if (!T) return ''; return x.L(T(str, cx, cy, h), c, Math.max(0.8, h * 0.17)); };

  // ================================================================ PUMPKIN
  const PSH = [['round', 1, 0.86, 5], ['tall', 0.84, 1.02, 5], ['squat (Cinderella)', 1.18, 0.66, 7], ['heirloom, deep ribs', 1.1, 0.78, 7], ['mini', 0.72, 0.64, 5]];
  const PCOL = [['orange', '#f28c28'], ['deep orange', '#e0641b'], ['white (ghost pumpkin)', '#efe7d6'], ['green', '#5f8f3a'], ['blue-grey (Jarrahdale)', '#9db0b4'], ['red (Cinderella)', '#d4502c'], ['yellow', '#f2c230'], ['peanut tan', '#e5c394']];
  const FACES = ['none', 'classic triangles', 'happy', 'scary', 'cute (painted)', 'cat', 'surprised', 'wink', 'vampire', 'sleepy'];
  const DECO = ['none', 'painted leaves', 'polka dots', 'stripes', 'plaid', 'flowers', 'THANKS'];
  function pumpkinFace(x, face, cx, cy, W, hole, glow) {   // a face: the holes (dark or glowing) or painted lines
    const s = W * 0.64, f = (d) => (glow && x.mode === 'colour' ? x.F(d, '#ffb52e') + `<path d="${d}" fill="#ffe680" transform="translate(${r2(cx * 0.12)} ${r2(cy * 0.12)}) scale(.88)"/>` : x.F(d, hole)), ex = s * 0.36, ey = cy - s * 0.14, my = cy + s * 0.3; let b = '';
    const tri = (x0, y0, r, up) => poly([[x0 - r, y0 + (up ? r * 0.6 : -r * 0.6)], [x0 + r, y0 + (up ? r * 0.6 : -r * 0.6)], [x0, y0 + (up ? -r * 0.8 : r * 0.8)]], true);
    if (face === 2) { b += f(tri(cx - ex, ey, s * 0.16, true)) + f(tri(cx + ex, ey, s * 0.16, true)) + f(tri(cx, cy + s * 0.06, s * 0.08, true));
      b += f(`M${P(cx - s * 0.48, my - s * 0.04)}Q${P(cx, my + s * 0.36)} ${P(cx + s * 0.48, my - s * 0.04)}L${P(cx + s * 0.3, my + s * 0.06)}L${P(cx + s * 0.2, my - s * 0.02)}L${P(cx + s * 0.08, my + s * 0.1)}L${P(cx - s * 0.06, my + s * 0.02)}L${P(cx - s * 0.18, my + s * 0.12)}L${P(cx - s * 0.3, my + s * 0.03)}Z`); }
    else if (face === 3) { b += f(ell(cx - ex, ey, s * 0.13, s * 0.15)) + f(ell(cx + ex, ey, s * 0.13, s * 0.15)) + f(`M${P(cx - s * 0.42, my - s * 0.06)}Q${P(cx, my + s * 0.42)} ${P(cx + s * 0.42, my - s * 0.06)}Q${P(cx, my + s * 0.12)} ${P(cx - s * 0.42, my - s * 0.06)}Z`); }
    else if (face === 4) { b += f(poly([[cx - ex - s * 0.17, ey - s * 0.12], [cx - ex + s * 0.15, ey + s * 0.02], [cx - ex - s * 0.12, ey + s * 0.12]], true)) + f(poly([[cx + ex + s * 0.17, ey - s * 0.12], [cx + ex - s * 0.15, ey + s * 0.02], [cx + ex + s * 0.12, ey + s * 0.12]], true));
      let m = `M${P(cx - s * 0.5, my - s * 0.08)}`; for (let i = 0; i <= 8; i++) m += `L${P(cx - s * 0.5 + i * s * 0.125, my + (i % 2 ? s * 0.08 : -s * 0.02) + Math.sin(i / 8 * Math.PI) * s * 0.12)}`; for (let i = 8; i >= 0; i--) m += `L${P(cx - s * 0.5 + i * s * 0.125, my + (i % 2 ? s * 0.16 : s * 0.26) + Math.sin(i / 8 * Math.PI) * s * 0.12)}`; b += f(m + 'Z'); }
    else if (face === 5) { const ink = '#2a1a10'; b += x.F(ell(cx - ex, ey, s * 0.12, s * 0.16), ink) + x.F(ell(cx + ex, ey, s * 0.12, s * 0.16), ink);
      if (x.mode === 'colour') b += `<circle cx="${r2(cx - ex + s * 0.04)}" cy="${r2(ey - s * 0.06)}" r="${r2(s * 0.045)}" fill="#fff"/><circle cx="${r2(cx + ex + s * 0.04)}" cy="${r2(ey - s * 0.06)}" r="${r2(s * 0.045)}" fill="#fff"/>` + `<ellipse cx="${r2(cx - ex - s * 0.08)}" cy="${r2(ey + s * 0.22)}" rx="${r2(s * 0.1)}" ry="${r2(s * 0.05)}" fill="#ff7a8a" opacity=".6"/><ellipse cx="${r2(cx + ex + s * 0.08)}" cy="${r2(ey + s * 0.22)}" rx="${r2(s * 0.1)}" ry="${r2(s * 0.05)}" fill="#ff7a8a" opacity=".6"/>`;
      b += x.L(`M${P(cx - s * 0.12, my - s * 0.06)}Q${P(cx, my + s * 0.08)} ${P(cx + s * 0.12, my - s * 0.06)}`, ink, Math.max(0.8, s * 0.04)); }
    else if (face === 6) { const eye = (ox) => `M${P(cx + ox - s * 0.16, ey)}Q${P(cx + ox, ey - s * 0.16)} ${P(cx + ox + s * 0.16, ey)}Q${P(cx + ox, ey + s * 0.16)} ${P(cx + ox - s * 0.16, ey)}Z`; b += f(eye(-ex)) + f(eye(ex)) + f(tri(cx, cy + s * 0.08, s * 0.07, false));
      b += x.L(`M${P(cx - s * 0.2, my - s * 0.02)}Q${P(cx - s * 0.1, my + s * 0.1)} ${P(cx, my)}Q${P(cx + s * 0.1, my + s * 0.1)} ${P(cx + s * 0.2, my - s * 0.02)}M${P(cx - s * 0.22, cy + s * 0.12)}L${P(cx - s * 0.62, cy + s * 0.04)}M${P(cx - s * 0.22, cy + s * 0.18)}L${P(cx - s * 0.62, cy + s * 0.22)}M${P(cx + s * 0.22, cy + s * 0.12)}L${P(cx + s * 0.62, cy + s * 0.04)}M${P(cx + s * 0.22, cy + s * 0.18)}L${P(cx + s * 0.62, cy + s * 0.22)}`, hole, Math.max(0.8, s * 0.03)); }
    else if (face === 7) { b += f(circ(cx - ex, ey, s * 0.13)) + f(circ(cx + ex, ey, s * 0.13)) + f(ell(cx, my + s * 0.04, s * 0.11, s * 0.15)); }
    else if (face === 8) { b += f(tri(cx - ex, ey, s * 0.15, true)) + x.L(`M${P(cx + ex - s * 0.15, ey)}Q${P(cx + ex, ey - s * 0.1)} ${P(cx + ex + s * 0.15, ey)}`, hole, Math.max(1, s * 0.07)) + f(`M${P(cx - s * 0.4, my - s * 0.05)}Q${P(cx, my + s * 0.38)} ${P(cx + s * 0.4, my - s * 0.05)}Q${P(cx, my + s * 0.1)} ${P(cx - s * 0.4, my - s * 0.05)}Z`); }
    else if (face === 9) { b += f(poly([[cx - ex - s * 0.15, ey - s * 0.08], [cx - ex + s * 0.14, ey + s * 0.02], [cx - ex - s * 0.1, ey + s * 0.12]], true)) + f(poly([[cx + ex + s * 0.15, ey - s * 0.08], [cx + ex - s * 0.14, ey + s * 0.02], [cx + ex + s * 0.1, ey + s * 0.12]], true));
      b += f(`M${P(cx - s * 0.42, my - s * 0.04)}Q${P(cx, my + s * 0.3)} ${P(cx + s * 0.42, my - s * 0.04)}L${P(cx + s * 0.24, my + s * 0.06)}L${P(cx + s * 0.2, my + s * 0.24)}L${P(cx + s * 0.14, my + s * 0.08)}L${P(cx - s * 0.14, my + s * 0.08)}L${P(cx - s * 0.2, my + s * 0.24)}L${P(cx - s * 0.24, my + s * 0.06)}Z`); }
    else if (face === 10) { b += x.L(`M${P(cx - ex - s * 0.14, ey)}Q${P(cx - ex, ey + s * 0.12)} ${P(cx - ex + s * 0.14, ey)}M${P(cx + ex - s * 0.14, ey)}Q${P(cx + ex, ey + s * 0.12)} ${P(cx + ex + s * 0.14, ey)}`, hole, Math.max(1, s * 0.07)) + f(ell(cx, my + s * 0.02, s * 0.08, s * 0.06));
      b += write(x, 'Z', cx + s * 0.62, cy - s * 0.62, s * 0.16, hole) + write(x, 'Z', cx + s * 0.8, cy - s * 0.82, s * 0.11, hole); }
    return b; }
  ABD_geo.addShape('pumpkin', { l: 'Pumpkin (faces, designs)', grp: 'Halloween & harvest', tip: 'A pumpkin: round, tall, squat, heirloom or mini, in orange, white, green, blue-grey, red, yellow or tan; a Halloween face (carved with candle glow, or painted cute) or a harvest design (leaves, dots, stripes, plaid, flowers, THANKS)',
    mainPart: 'body', pal: { vine: '#5b8a32', body: '#f28c28', ribs: '#b85b12', pattern: '#fff3d6', face: '#3a1d06', stem: '#6d5230' },
    s: [['use', 'For', 0, 0, 3, '0 = by the seed; 1 Halloween (a face), 2 harvest and Thanksgiving (a design or plain), 3 plain', 1], ['shape', 'Shape', 0, 0, PSH.length, '0 = by the seed; ' + PSH.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
      ['hue', 'Colour', 0, 0, PCOL.length, '0 = by the seed; ' + PCOL.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1], ['ribs', 'Ribs', 0, 0, 11, '0 = by the shape; how many lobes show (3–11)', 1],
      ['face', 'Face', 0, 0, FACES.length, '0 = by the seed (Halloween); ' + FACES.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['glow', 'Candle glow', 0, 0, 2, '0 = by the seed; 1 dark carved holes, 2 lit from inside', 1],
      ['deco', 'Design', 0, 0, DECO.length, '0 = by the seed (harvest); ' + DECO.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['vine', 'Stem and vine', 0, 0, 4, '0 = by the seed; 1 short stem, 2 curly stem, 3 stem with a curly vine, 4 stem with a leaf and a vine', 1],
      ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, use = pick(o.use, 3, rs), sh = pick(o.shape, PSH.length, rs), hue = o.hue || (rs() < 0.55 ? 1 + Math.floor(rs() * 2) : 1 + Math.floor(rs() * PCOL.length)), S = PSH[sh - 1];
      const face = use === 1 ? (o.face && o.face > 1 ? o.face : o.face === 1 ? 1 : 2 + Math.floor(rs() * (FACES.length - 1))) : (o.face || 1), glow = pick(o.glow, 2, rs), deco = use === 2 ? (o.deco || 1 + Math.floor(rs() * DECO.length)) : (o.deco || 1), vine = pick(o.vine, 4, rs);
      x.note('for', ['Halloween', 'harvest', 'plain'][use - 1], by(o, 'use')); x.note('shape', S[0], by(o, 'shape')); x.note('colour', PCOL[hue - 1][0], by(o, 'hue')); x.note('face', FACES[face - 1], o.face ? 'slider' : use === 1 ? 'by the seed' : 'not Halloween'); x.note('design', DECO[deco - 1], o.deco ? 'slider' : use === 2 ? 'by the seed' : 'not harvest');
      const k = o.size / 78, W = 128 * k * S[1], H = 128 * k * S[2], cy = 112 + (1 - S[2]) * 10 * k, m = Math.max(3, Math.min(11, o.ribs || S[3])), col = PCOL[hue - 1][1];
      const lobes = []; for (let j = 0; j < m; j++) { const t = m === 1 ? 0 : j / (m - 1) * 2 - 1; lobes.push({ t, cx: 100 + t * W * 0.36, rx: W * (0.3 - 0.07 * Math.abs(t)) * (sh === 4 ? 0.95 : 1), ry: H * 0.5 * (1 - 0.1 * t * t) }); }
      lobes.sort((a, b) => Math.abs(b.t) - Math.abs(a.t));
      const clip = lobes.map((l) => ell(l.cx, cy, l.rx, l.ry)).join('');
      return { pal: { body: col, ribs: dkn(col, 0.28), pattern: hue === 3 ? '#c96d2d' : '#fff3d6', face: glow === 2 ? '#7a3b00' : '#3a1d06' }, k, W, H, cy, lobes, clip, face, glow, deco, vine, sh, top: cy - H * 0.5 }; },
    parts: [
      { id: 'vine', l: 'Vine and leaf', tip: 'The curly vine and the leaf', draw: (x, c) => { const g = x.geo, k = g.k; if (g.vine < 3) return ''; const t = g.top + 2 * k; let b = '';
        if (g.vine === 4) b += x.F(leafD(100 + 4 * k, t - 4 * k, 40 * k, -0.35, 0.42), c) + x.L(`M${P(100 + 4 * k, t - 4 * k)}L${P(100 + 38 * k, t - 18 * k)}`, dkn(c, 0.3), Math.max(0.7, 1.4 * k));
        let d = `M${P(100 - 2 * k, t - 6 * k)}`; for (let i = 1; i <= 14; i++) { const a = i * 0.9, r = (20 - i) * 0.9 * k; d += `L${P(100 - 18 * k - i * 2.2 * k + Math.cos(a) * r * 0.5, t - 14 * k + Math.sin(a) * r * 0.5)}`; }
        return `<g transform="${rot(x)}">${b}${x.L(d, c, Math.max(0.8, 2.2 * k))}</g>`; } },
      { id: 'body', l: 'Pumpkin', tip: 'The pumpkin: its lobes, outer ones darker', draw: (x, c) => { const g = x.geo; let b = '';
        g.lobes.forEach((l) => { b += x.F(ell(l.cx, g.cy, l.rx, l.ry), x.mode === 'colour' ? mixC(c, '#000000', 0.06 + Math.abs(l.t) * 0.16) : c); });
        const front = g.lobes[g.lobes.length - 1]; b += x.shine(ell(front.cx - front.rx * 0.35, g.cy - g.H * 0.22, front.rx * 0.18, g.H * 0.14));
        return `<g transform="${rot(x)}">${b}</g>`; } },
      { id: 'ribs', l: 'Rib lines', tip: 'The grooves between the lobes', draw: (x, c) => { const g = x.geo; let d = ''; g.lobes.forEach((l) => { if (Math.abs(l.t) < 0.01) return; const sx = Math.sign(l.t), xe = l.cx - sx * l.rx * 0.82;
        d += `M${P(xe, g.cy - l.ry * 0.86)}Q${P(xe - sx * l.rx * 0.18, g.cy)} ${P(xe, g.cy + l.ry * 0.86)}`; }); return `<g transform="${rot(x)}" opacity=".55">${x.L(d, c, Math.max(0.6, 1.1 * g.k))}</g>`; } },
      { id: 'pattern', l: 'Design', tip: 'A painted design for harvest and Thanksgiving', draw: (x, c) => { const g = x.geo, k = g.k; if (g.face > 1 || g.deco === 1) return ''; const x0 = 100 - g.W / 2, x1 = 100 + g.W / 2, y0 = g.top, y1 = g.top + g.H; let b = '';
        if (g.deco === 2) { for (let i = 0; i < 7; i++) { const px = x0 + (i + 0.5) * g.W / 7, py = g.cy + Math.sin(i * 1.3) * 6 * k; b += x.F(leafD(px - 7 * k, py, 16 * k, -0.4 + (i % 2) * 0.8, 0.45), i % 3 === 0 ? '#c0392b' : i % 3 === 1 ? '#f1c40f' : c); } }
        else if (g.deco === 3) { for (let yy = y0 + 8 * k; yy < y1; yy += 15 * k) for (let xx = x0 + ((yy / (15 * k)) % 2 ? 7 : 0) * k; xx < x1; xx += 16 * k) b += x.F(circ(xx, yy, 3.4 * k), c); }
        else if (g.deco === 4) { let d = ''; g.lobes.forEach((l) => { d += `M${P(l.cx, g.cy - l.ry * 0.95)}Q${P(l.cx + l.t * 6 * k, g.cy)} ${P(l.cx, g.cy + l.ry * 0.95)}`; }); b += x.L(d, c, 4 * k); }
        else if (g.deco === 5) { let d = '', e = ''; for (let yy = y0 + 12 * k; yy < y1; yy += 18 * k) d += `M${P(x0, yy)}L${P(x1, yy)}`; for (let xx = x0 + 10 * k; xx < x1; xx += 18 * k) e += `M${P(xx, y0)}L${P(xx, y1)}`; b += `<g opacity=".7">${x.L(d, c, 5 * k)}${x.L(e, '#8e2b1d', 2.4 * k)}</g>`; }
        else if (g.deco === 6) { for (let i = 0; i < 9; i++) { const px = x0 + 12 * k + (i * 37 % 100) / 100 * (g.W - 24 * k), py = y0 + 14 * k + (i * 61 % 100) / 100 * (g.H - 28 * k); for (let p = 0; p < 5; p++) b += x.F(ell(px + Math.cos(p * 1.257) * 3.6 * k, py + Math.sin(p * 1.257) * 3.6 * k, 2.6 * k, 2.6 * k), c); b += x.F(circ(px, py, 2 * k), '#f1c40f'); } }
        else if (g.deco === 7) b += write(x, 'THANKS', 100, g.cy + 2 * k, Math.min(16 * k, g.W / 7.5), x.mode === 'colour' ? '#7a3412' : c);
        return `<clipPath id="${x.uid}pk"><path d="${g.clip}"/></clipPath><g transform="${rot(x)}"><g clip-path="url(#${x.uid}pk)">${b}</g></g>`; } },
      { id: 'face', l: 'Face', tip: 'A carved or painted Halloween face', draw: (x, c) => { const g = x.geo; if (g.face === 1) return ''; return `<g transform="${rot(x)}">${pumpkinFace(x, g.face, 100, g.cy, Math.min(g.W, g.H * 1.15), c, g.glow === 2 && g.face !== 5)}</g>`; } },
      { id: 'stem', l: 'Stem', tip: 'The stem', draw: (x, c) => { const g = x.geo, k = g.k, t = g.top + 4 * k; let d;
        if (g.vine === 2) d = `M${P(100 - 5 * k, t)}C${P(100 - 8 * k, t - 14 * k)} ${P(100 + 8 * k, t - 24 * k)} ${P(100 + 16 * k, t - 22 * k)}L${P(100 + 15 * k, t - 16 * k)}C${P(100 + 6 * k, t - 16 * k)} ${P(100 + 3 * k, t - 8 * k)} ${P(100 + 6 * k, t)}Z`;
        else d = `M${P(100 - 6 * k, t)}L${P(100 - 5 * k, t - 16 * k)}Q${P(100, t - 21 * k)} ${P(100 + 7 * k, t - 18 * k)}L${P(100 + 6 * k, t)}Z`;
        return `<g transform="${rot(x)}">${x.F(d, c)}</g>`; } },
    ] });

  // ================================================================ GOURDS AND SQUASH: a profile (the radius from top to bottom) and a bend
  const GK = [
    ['bottle gourd', [[0, 0.06], [0.08, 0.3], [0.22, 0.38], [0.38, 0.22], [0.5, 0.3], [0.7, 0.62], [0.88, 0.6], [0.97, 0.35], [1, 0]], 0, [['#c9b458', '#8a7a2a'], ['#b5c46a', '#6e7f2a'], ['#d9c38c', '#9a8450']], 'speckles'],
    ['crookneck', [[0, 0.05], [0.15, 0.13], [0.35, 0.17], [0.55, 0.32], [0.8, 0.5], [0.95, 0.36], [1, 0]], 0.55, [['#f2c230', '#c8901a'], ['#f0a830', '#b8701a']], 'warts'],
    ['swan gourd', [[0, 0.04], [0.1, 0.08], [0.5, 0.1], [0.65, 0.26], [0.82, 0.5], [0.96, 0.36], [1, 0]], 0.9, [['#6a9a3a', '#e8d870'], ['#4f7f2a', '#cfe08a']], 'stripes'],
    ['turban squash', [[0, 0.05], [0.05, 0.3], [0.2, 0.42], [0.3, 0.38], [0.36, 0.62], [0.6, 0.7], [0.85, 0.56], [1, 0]], 0, [['#d9532c', '#4f8a3a'], ['#e4742c', '#e9dca0']], 'turban'],
    ['acorn squash', [[0, 0.05], [0.1, 0.44], [0.35, 0.6], [0.65, 0.5], [0.9, 0.22], [1, 0]], 0, [['#2f5a2a', '#e48a2c'], ['#f0a830', '#c86a1a'], ['#efe7d6', '#c9b890']], 'ribs'],
    ['butternut', [[0, 0.05], [0.1, 0.22], [0.45, 0.25], [0.6, 0.4], [0.85, 0.47], [1, 0]], 0, [['#e8c08a', '#c8955a']], 'plain'],
    ['pear gourd', [[0, 0.05], [0.15, 0.2], [0.4, 0.28], [0.7, 0.48], [0.9, 0.42], [1, 0]], 0.1, [['#f2d640', '#4f8a3a'], ['#f2f0e0', '#5f9a3a'], ['#f08a30', '#f2d640']], 'twotone'],
    ['warty gourd', [[0, 0.05], [0.15, 0.42], [0.5, 0.56], [0.85, 0.44], [1, 0]], 0, [['#e8a030', '#b86a1a'], ['#7aa83a', '#4f7a2a'], ['#efe2b0', '#c0a868']], 'warts'],
    ['delicata', [[0, 0.1], [0.1, 0.3], [0.5, 0.34], [0.9, 0.3], [1, 0.08]], 0, [['#efe4c0', '#4f8a3a']], 'stripes']];
  const prof = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, ra] = pts[i - 1], [b, rb] = pts[i], u = (t - a) / (b - a || 1), e = (1 - Math.cos(u * Math.PI)) / 2; return ra + (rb - ra) * e; } return pts[pts.length - 1][1]; };
  ABD_geo.addShape('gourd', { l: 'Gourds and squash (9 kinds)', grp: 'Halloween & harvest', tip: 'Gourds and squash: bottle, crookneck, swan, turban, acorn, butternut, pear, warty and delicata, with stripes, speckles, warts or ribs',
    mainPart: 'body', pal: { body: '#f2c230', marks: '#c8901a', stem: '#6d5230' },
    s: [['kind', 'Kind', 0, 0, GK.length, '0 = by the seed; ' + GK.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1], ['hue', 'Colours', 0, 0, 3, '0 = by the seed; 1–3 the colourways of the kind', 1],
      ['bend', 'Bend', -100, 0, 100, 'Bend the neck more or less (0 = as the kind grows; − the other way)'], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -60, 0, 60, 'Tilt (lay it down)']],
    base(o, x) { const rs = x.rs, kind = pick(o.kind, GK.length, rs), K = GK[kind - 1], cw = K[3][o.hue ? (o.hue - 1) % K[3].length : Math.floor(rs() * K[3].length)];
      x.note('kind', K[0], by(o, 'kind')); x.note('colours', cw.join(' + '), by(o, 'hue'));
      const k = o.size / 78, L = 136 * k * (kind === 9 ? 0.8 : 1), R = 62 * k, top = 100 - L / 2 + 6 * k, bend = K[2] * (1 + (o.bend || 0) / 100) * (rs() < 0.5 ? 1 : -1) * 38 * k, N = 40, Rt = [], Lt = [], mid = [];
      for (let i = 0; i <= N; i++) { const t = i / N, r = prof(K[1], t) * R, y = top + t * L, bx = 100 + bend * Math.pow(Math.max(0, 0.55 - t) / 0.55, 2); Rt.push([bx + r, y]); Lt.push([bx - r, y]); mid.push([bx, y, r]); }
      const outline = smoothLoop([...Rt, ...Lt.reverse()]);
      return { pal: { body: cw[0], marks: cw[1] }, k, kind, K, top, L, R, mid, outline }; },
    parts: [
      { id: 'body', l: 'Gourd', tip: 'The gourd or squash', draw: (x, c) => { const g = x.geo; return `<g transform="${rot(x)}">${x.F(g.outline, c)}${x.shine(ell(g.mid[30][0] - g.mid[30][2] * 0.4, g.mid[30][1] - g.mid[30][2] * 0.25, g.mid[30][2] * 0.16, g.mid[30][2] * 0.32))}</g>`; } },
      { id: 'marks', l: 'Stripes and marks', tip: 'Stripes, speckles, warts, ribs, the turban cap or the second colour', draw: (x, c) => { const g = x.geo, k = g.k, M = g.mid, kind = g.K[4]; let b = '';
        const merid = (s0, w) => { let d = ''; s0.forEach((s) => { d += M.map((p, i) => (i ? 'L' : 'M') + P(p[0] + s * p[2], p[1])).join(''); }); return x.L(d, c, w); };
        if (kind === 'stripes') b += merid([-0.75, -0.45, -0.15, 0.15, 0.45, 0.75], 3.4 * k);
        else if (kind === 'ribs') b += merid([-0.7, -0.35, 0, 0.35, 0.7], 1.8 * k) + (x.mode === 'colour' ? `<path d="${ell(M[32][0] + M[32][2] * 0.3, M[32][1], M[32][2] * 0.35, M[32][2] * 0.25)}" fill="${c}" opacity=".85"/>` : '');
        else if (kind === 'speckles') { for (let i = 0; i < 40; i++) { const p = M[5 + (i * 7) % 34], u = ((i * 37) % 100) / 100 * 1.6 - 0.8; b += x.F(circ(p[0] + u * p[2], p[1] + ((i * 13) % 7 - 3) * k, 1.4 * k), c); } }
        else if (kind === 'warts') { for (let i = 0; i < 26; i++) { const p = M[8 + (i * 11) % 30], u = ((i * 41) % 100) / 100 * 1.7 - 0.85; b += x.F(circ(p[0] + u * p[2], p[1] + ((i * 17) % 9 - 4) * k, (2 + (i % 3)) * k), x.mode === 'colour' ? lt(x.colOf('body'), 0.18) : c); } }
        else if (kind === 'turban') { const cut = 14, cap = smoothLoop([...M.slice(0, cut).map((p) => [p[0] + p[2], p[1]]), ...M.slice(0, cut).reverse().map((p) => [p[0] - p[2], p[1]])]); b += x.F(cap, c) + merid([-0.6, -0.2, 0.2, 0.6], 2.4 * k).replace(/<path/, `<path clip-path="url(#${x.uid}tb)"`) + `<clipPath id="${x.uid}tb"><path d="${cap}"/></clipPath>`; }
        else if (kind === 'twotone') { const cut = 22, low = smoothLoop([...M.slice(cut).map((p) => [p[0] + p[2], p[1]]), ...M.slice(cut).reverse().map((p) => [p[0] - p[2], p[1]])]); b += x.F(low, c) + merid([-0.5, 0, 0.5], 2.2 * k); }
        return b ? `<g transform="${rot(x)}">${b}</g>` : ''; } },
      { id: 'stem', l: 'Stem', tip: 'The stem', draw: (x, c) => { const g = x.geo, k = g.k, p = g.mid[0]; return `<g transform="${rot(x)}">${x.F(`M${P(p[0] - 4 * k, p[1] + 3 * k)}L${P(p[0] - 3 * k, p[1] - 12 * k)}Q${P(p[0] + 2 * k, p[1] - 17 * k)} ${P(p[0] + 8 * k, p[1] - 13 * k)}L${P(p[0] + 4 * k, p[1] + 3 * k)}Z`, c)}</g>`; } },
    ] });

  // ================================================================ GHOST
  const GB = [['classic sheet', 96, 104, 8, 0, 4, 10, 0], ['round blob', 104, 108, 4, 0, 5, 9, 0], ['floaty, tail to the side', 86, 116, -12, 24, 3, 12, 0], ['droopy', 100, 96, 20, 0, 6, 7, 0], ['arms up (boo!)', 92, 100, 6, 0, 4, 9, 1]];
  const GCOL = [['white', '#ffffff'], ['pale blue', '#e4f0ff'], ['mint', '#dff7ec'], ['lavender', '#ece3ff'], ['glowing green', '#c9f7c1'], ['peach', '#ffe6d9']];
  const MOODS = ['cute', 'scary', 'silly', 'sleepy', 'surprised', 'in love'];
  const EYES = ['ovals', 'dots', 'big and shiny', 'sleepy', 'X X', 'hearts', 'spirals', 'angry', 'wink', 'hollow', 'one big eye', 'stars'];
  const MOUTHS = ['none', 'small o', 'big BOO', 'smile', 'grin with tongue', 'wavy (scared)', 'fangs', 'cat :3', 'laughing', 'frown'];
  const MOOD_SET = [[3, 4], [8, 7], [12, 5], [4, 2], [10, 3], [6, 4]];   // eyes, mouth for each mood
  const EXTRAS = ['none', 'bow', 'witch hat', 'BOO bubble', 'little ghost friend'];
  function ghostBody(B, k, cx, y0) { const [, w, h, flare, lean, n, depth] = B, W = w * k, H = Math.max(h, w * 1.02) * k,   /* never shorter than wide: the sheet below the dome always shows (no skull) */ y1 = y0 + H, R = W / 2, xR = cx + R + flare * k + lean * k, xL = cx - R - flare * k + lean * k;
    let d = `M${P(cx - R, y0 + R)}A${r2(R)} ${r2(R)} 0 0 1 ${P(cx + R, y0 + R)}C${P(cx + R, y0 + R + H * 0.35)} ${P(xR, y1 - H * 0.25)} ${P(xR, y1)}`;
    for (let i = 0; i < n; i++) { const a = xR - i * (xR - xL) / n, b = xR - (i + 1) * (xR - xL) / n; d += `Q${P((a + b) / 2, y1 + depth * 1.7 * k)} ${P(b, y1)}`; }
    return { d: d + `C${P(xL, y1 - H * 0.25)} ${P(cx - R, y0 + R + H * 0.35)} ${P(cx - R, y0 + R)}Z`, W, H, y1, R, lean: lean * k }; }
  function ghostEyes(x, e, cx, cy, s, c) { const ex = s * 0.36, shine = (px, py, r) => (x.mode === 'colour' ? `<circle cx="${r2(px)}" cy="${r2(py)}" r="${r2(r)}" fill="#fff"/>` : ''), lw = Math.max(1, s * 0.07); let b = '';
    const both = (f) => f(cx - ex, -1) + f(cx + ex, 1);
    if (e === 1) b = both((px) => x.F(ell(px, cy, s * 0.11, s * 0.17), c));
    else if (e === 2) b = both((px) => x.F(circ(px, cy, s * 0.08), c));
    else if (e === 3) b = both((px) => x.F(ell(px, cy, s * 0.15, s * 0.19), c) + shine(px + s * 0.05, cy - s * 0.07, s * 0.06) + shine(px - s * 0.05, cy + s * 0.06, s * 0.025));
    else if (e === 4) b = both((px) => x.L(`M${P(px - s * 0.13, cy)}Q${P(px, cy + s * 0.11)} ${P(px + s * 0.13, cy)}`, c, lw));
    else if (e === 5) b = both((px) => x.L(`M${P(px - s * 0.1, cy - s * 0.1)}L${P(px + s * 0.1, cy + s * 0.1)}M${P(px + s * 0.1, cy - s * 0.1)}L${P(px - s * 0.1, cy + s * 0.1)}`, c, lw));
    else if (e === 6) b = both((px) => x.F(heartD(px, cy, s * 0.14), x.mode === 'colour' ? '#e53950' : c));
    else if (e === 7) b = both((px, sg) => { let d = ''; for (let i = 0; i <= 26; i++) { const a = i * 0.5 * sg, r = i / 26 * s * 0.15; d += (i ? 'L' : 'M') + P(px + Math.cos(a) * r, cy + Math.sin(a) * r); } return x.L(d, c, lw * 0.7); });
    else if (e === 8) b = both((px, sg) => x.F(`M${P(px - s * 0.14, cy - s * 0.06 * sg * -1)}L${P(px + s * 0.14, cy + s * 0.06 * sg * -1)}L${P(px + s * 0.1, cy + s * 0.14)}L${P(px - s * 0.1, cy + s * 0.14)}Z`, c));
    else if (e === 9) b = x.F(ell(cx - ex, cy, s * 0.11, s * 0.17), c) + x.L(`M${P(cx + ex - s * 0.13, cy)}Q${P(cx + ex, cy - s * 0.1)} ${P(cx + ex + s * 0.13, cy)}`, c, lw);
    else if (e === 10) b = both((px) => x.F(ell(px, cy, s * 0.13, s * 0.18), c) + (x.mode === 'colour' ? `<path d="${ell(px, cy + s * 0.02, s * 0.07, s * 0.1)}" fill="#3b3f58"/>` : ''));
    else if (e === 11) b = x.F(circ(cx, cy, s * 0.22), '#ffffff') + x.L(circ(cx, cy, s * 0.22), c, lw * 0.8) + x.F(circ(cx + s * 0.03, cy + s * 0.02, s * 0.11), c) + shine(cx + s * 0.07, cy - s * 0.04, s * 0.04);
    else if (e === 12) b = both((px) => x.F(starD(px, cy, s * 0.15), x.mode === 'colour' ? '#f5b301' : c));
    return b; }
  function ghostMouth(x, m, cx, cy, s, c) { const lw = Math.max(1, s * 0.06);
    if (m === 2) return x.F(ell(cx, cy, s * 0.05, s * 0.06), c);
    if (m === 3) return x.F(ell(cx, cy + s * 0.04, s * 0.1, s * 0.16), c) + (x.mode === 'colour' ? `<path d="${ell(cx, cy + s * 0.12, s * 0.06, s * 0.05)}" fill="#ff7a8a"/>` : '');
    if (m === 4) return x.L(`M${P(cx - s * 0.14, cy - s * 0.02)}Q${P(cx, cy + s * 0.14)} ${P(cx + s * 0.14, cy - s * 0.02)}`, c, lw);
    if (m === 5) return x.F(`M${P(cx - s * 0.16, cy - s * 0.03)}Q${P(cx, cy + s * 0.2)} ${P(cx + s * 0.16, cy - s * 0.03)}Z`, c) + (x.mode === 'colour' ? `<path d="${ell(cx + s * 0.03, cy + s * 0.08, s * 0.06, s * 0.04)}" fill="#ff6f86"/>` : '');
    if (m === 6) { let d = `M${P(cx - s * 0.18, cy)}`; for (let i = 1; i <= 6; i++) d += `L${P(cx - s * 0.18 + i * s * 0.06, cy + (i % 2 ? -s * 0.04 : s * 0.04))}`; return x.L(d, c, lw); }
    if (m === 7) return x.L(`M${P(cx - s * 0.15, cy - s * 0.02)}Q${P(cx, cy + s * 0.1)} ${P(cx + s * 0.15, cy - s * 0.02)}`, c, lw) + x.F(poly([[cx - s * 0.1, cy + s * 0.02], [cx - s * 0.06, cy + s * 0.03], [cx - s * 0.08, cy + s * 0.11]], true) + poly([[cx + s * 0.1, cy + s * 0.02], [cx + s * 0.06, cy + s * 0.03], [cx + s * 0.08, cy + s * 0.11]], true), '#ffffff');
    if (m === 8) return x.L(`M${P(cx - s * 0.12, cy)}Q${P(cx - s * 0.06, cy + s * 0.08)} ${P(cx, cy)}Q${P(cx + s * 0.06, cy + s * 0.08)} ${P(cx + s * 0.12, cy)}`, c, lw);
    if (m === 9) return x.F(`M${P(cx - s * 0.17, cy - s * 0.04)}L${P(cx + s * 0.17, cy - s * 0.04)}Q${P(cx + s * 0.15, cy + s * 0.18)} ${P(cx, cy + s * 0.18)}Q${P(cx - s * 0.15, cy + s * 0.18)} ${P(cx - s * 0.17, cy - s * 0.04)}Z`, c);
    if (m === 10) return x.L(`M${P(cx - s * 0.13, cy + s * 0.06)}Q${P(cx, cy - s * 0.06)} ${P(cx + s * 0.13, cy + s * 0.06)}`, c, lw);
    return ''; }
  ABD_geo.addShape('ghost', { l: 'Ghost (moods, eyes)', grp: 'Halloween & harvest', tip: 'A ghost: classic sheet, round blob, floaty, droopy or arms up; moods (cute, scary, silly, sleepy, surprised, in love) or pick the eyes and mouth; blush, a bow, a witch hat, a BOO, a little friend',
    mainPart: 'body', pal: { shadow: '#9aa3b5', arms: '#ffffff', body: '#ffffff', face: '#1d2030', blush: '#ff9aa8', extra: '#7b3fb5' },
    s: [['body', 'Body', 0, 0, GB.length, '0 = by the seed; ' + GB.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1], ['mood', 'Mood', 0, 0, MOODS.length, '0 = by the seed; ' + MOODS.map((c, i) => `${i + 1} ${c}`).join(', ') + ' (sets the eyes and mouth unless you pick them)', 1],
      ['eyes', 'Eyes', 0, 0, EYES.length, '0 = by the mood; ' + EYES.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['mouth', 'Mouth', 0, 0, MOUTHS.length, '0 = by the mood; ' + MOUTHS.map((c, i) => `${i + 1} ${c}`).join(', '), 1],
      ['blush', 'Blush', 0, 0, 2, '0 = by the seed; 1 none, 2 pink cheeks', 1], ['hue', 'Colour', 0, 0, GCOL.length, '0 = by the seed; ' + GCOL.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
      ['extra', 'Extra', 0, 0, EXTRAS.length, '0 = by the seed; ' + EXTRAS.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['float', 'Shadow', 0, 0, 2, '0 = by the seed; 1 none, 2 a shadow below (floating)', 1],
      ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -25, 0, 25, 'Tilt']],
    base(o, x) { const rs = x.rs, body = pick(o.body, GB.length, rs), mood = pick(o.mood, MOODS.length, rs), eyes = o.eyes || MOOD_SET[mood - 1][0], mouth = o.mouth || MOOD_SET[mood - 1][1], blush = o.blush || (mood === 1 || mood === 6 || rs() < 0.3 ? 2 : 1);
      const hue = o.hue || (rs() < 0.6 ? 1 : 1 + Math.floor(rs() * GCOL.length)), extra = o.extra || (rs() < 0.5 ? 1 : 2 + Math.floor(rs() * (EXTRAS.length - 1))), flt = pick(o.float, 2, rs);
      x.note('body', GB[body - 1][0], by(o, 'body')); x.note('mood', MOODS[mood - 1], by(o, 'mood')); x.note('eyes', EYES[eyes - 1], o.eyes ? 'slider' : 'the mood'); x.note('mouth', MOUTHS[mouth - 1], o.mouth ? 'slider' : 'the mood'); x.note('extra', EXTRAS[extra - 1], by(o, 'extra'));
      const k = o.size / 78 * (extra >= 4 ? 0.86 : 1), B = GB[body - 1], y0 = 100 - (B[2] * k) / 2 - 10 * k + (extra === 4 ? 10 * k : 0), sx = extra >= 4 ? -24 * k : 0, G = ghostBody(B, k, 100 - B[4] * k * 0.4 + sx, y0);
      return { pal: { body: GCOL[hue - 1][1], arms: GCOL[hue - 1][1] }, k, B, G, y0, cx: 100 - B[4] * k * 0.4 + sx, eyes, mouth, blush, extra, flt, mood }; },
    parts: [
      { id: 'shadow', l: 'Shadow', tip: 'A soft shadow below (it floats)', draw: (x, c) => { const g = x.geo; if (g.flt === 1 || x.mode !== 'colour') return ''; return `<ellipse cx="${r2(g.cx + g.G.lean)}" cy="${r2(Math.min(192, g.G.y1 + 22 * g.k))}" rx="${r2(g.G.W * 0.36)}" ry="${r2(5 * g.k)}" fill="${c}" opacity=".35"/>`; } },
      { id: 'arms', l: 'Arms', tip: 'The little arms (arms up)', draw: (x, c) => { const g = x.geo, k = g.k; if (!g.B[7]) return ''; const y = g.y0 + g.G.R * 1.15, a = (sx) => `<g transform="translate(${r2(g.cx + sx * (g.G.R + 4 * k))} ${r2(y)}) rotate(${sx * -40})">${x.F(ell(0, 0, 15 * k, 8 * k), c)}</g>`; return `<g transform="${rot(x)}">${a(-1)}${a(1)}</g>`; } },
      { id: 'body', l: 'Ghost', tip: 'The ghost', draw: (x, c) => { const g = x.geo; let b = x.F(g.G.d, c);
        if (x.mode === 'colour') b += `<path d="${g.G.d}" fill="none" stroke="#c9d3ea" stroke-width="${r2(5 * g.k)}" opacity=".45" transform="translate(${r2(-2 * g.k)} ${r2(-2 * g.k)})" clip-path="url(#${x.uid}gh)"/><clipPath id="${x.uid}gh"><path d="${g.G.d}"/></clipPath>` + x.shine(ell(g.cx - g.G.R * 0.45, g.y0 + g.G.R * 0.55, g.G.R * 0.12, g.G.R * 0.22));
        return `<g transform="${rot(x)}">${b}</g>`; } },
      { id: 'blush', l: 'Blush', tip: 'Pink cheeks', draw: (x, c) => { const g = x.geo; if (g.blush === 1 || x.mode !== 'colour') return ''; const s = g.G.W, cy = g.y0 + g.G.R * 1.08 + s * 0.14; return `<g transform="${rot(x)}"><ellipse cx="${r2(g.cx - s * 0.3)}" cy="${r2(cy)}" rx="${r2(s * 0.09)}" ry="${r2(s * 0.05)}" fill="${c}" opacity=".7"/><ellipse cx="${r2(g.cx + s * 0.3)}" cy="${r2(cy)}" rx="${r2(s * 0.09)}" ry="${r2(s * 0.05)}" fill="${c}" opacity=".7"/></g>`; } },
      { id: 'face', l: 'Face', tip: 'The eyes and mouth', draw: (x, c) => { const g = x.geo, s = g.G.W, cy = g.y0 + g.G.R * 1.0; return `<g transform="${rot(x)}">${ghostEyes(x, g.eyes, g.cx + g.G.lean * 0.1, cy, s, c)}${ghostMouth(x, g.mouth, g.cx + g.G.lean * 0.15, cy + s * 0.26, s, c)}</g>`; } },
      { id: 'extra', l: 'Extra', tip: 'A bow, a witch hat, a BOO bubble or a little friend', draw: (x, c) => { const g = x.geo, k = g.k, R = g.G.R, top = g.y0; let b = '';
        if (g.extra === 2) { const bx = g.cx - R * 0.55, by = top + R * 0.28; b = x.F(`M${P(bx, by)}L${P(bx - 14 * k, by - 10 * k)}L${P(bx - 14 * k, by + 10 * k)}Z`, x.mode === 'colour' ? '#ff5c8a' : c) + x.F(`M${P(bx, by)}L${P(bx + 14 * k, by - 10 * k)}L${P(bx + 14 * k, by + 10 * k)}Z`, x.mode === 'colour' ? '#ff5c8a' : c) + x.F(circ(bx, by, 4 * k), x.mode === 'colour' ? '#e0306a' : c); }
        else if (g.extra === 3) { const hx0 = g.cx + 4 * k, hy = top + 8 * k; b = `<g transform="rotate(-12 ${r2(hx0)} ${r2(hy)})">${x.F(ell(hx0, hy, R * 0.95, 7 * k), c)}${x.F(`M${P(hx0 - R * 0.5, hy - 2 * k)}Q${P(hx0 - R * 0.1, hy - R * 0.9)} ${P(hx0 + R * 0.25, hy - R * 1.25)}L${P(hx0 + R * 0.12, hy - R * 0.55)}Q${P(hx0 + R * 0.4, hy - R * 0.3)} ${P(hx0 + R * 0.5, hy - 2 * k)}Z`, c)}${x.F(`M${P(hx0 - R * 0.46, hy - 9 * k)}L${P(hx0 + R * 0.46, hy - 9 * k)}L${P(hx0 + R * 0.48, hy - 3 * k)}L${P(hx0 - R * 0.48, hy - 3 * k)}Z`, x.mode === 'colour' ? '#f5b301' : c)}</g>`; }
        else if (g.extra === 4) { const bx = g.cx + R * 0.95, by = top + 4 * k, d = `M${P(bx - 4 * k, by + 12 * k)}Q${P(bx - 4 * k, by - 10 * k)} ${P(bx + 26 * k, by - 10 * k)}Q${P(bx + 54 * k, by - 10 * k)} ${P(bx + 54 * k, by + 6 * k)}Q${P(bx + 54 * k, by + 22 * k)} ${P(bx + 26 * k, by + 22 * k)}L${P(bx + 8 * k, by + 22 * k)}L${P(bx - 6 * k, by + 30 * k)}L${P(bx, by + 19 * k)}Q${P(bx - 4 * k, by + 17 * k)} ${P(bx - 4 * k, by + 12 * k)}Z`;
          b = x.F(d, '#ffffff') + write(x, 'BOO', bx + 25 * k, by + 6 * k, 12 * k, x.mode === 'colour' ? '#7b3fb5' : c); }
        else if (g.extra === 5) { const sb = ghostBody(GB[1], k * 0.34, g.cx + R * 1.3, g.G.y1 - 30 * k); b = x.F(sb.d, x.colOf('body')) + x.F(circ(g.cx + R * 1.3 - 5 * k, g.G.y1 - 30 * k + sb.R, 2 * k), x.colOf('face')) + x.F(circ(g.cx + R * 1.3 + 5 * k, g.G.y1 - 30 * k + sb.R, 2 * k), x.colOf('face')); }
        return b ? `<g transform="${rot(x)}">${b}</g>` : ''; } },
    ] });
})();
