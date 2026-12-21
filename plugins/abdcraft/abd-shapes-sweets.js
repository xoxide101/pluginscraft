/* ABDCraft shape plugins, set 4: sweets. Ribbon candy (a striped ribbon folded back and forth: a looped trochoid) and
   wrapped sweets (twist-wrapped ball, toffee bar, peppermint swirl, lollipop). Every “0 = by the seed” setting lets the
   seed choose; set it to pick one yourself. A part left at its default colour gets the seed’s colours.

   The ribbon’s middle line folds over at the top and at the bottom:
       x(t) = a·t − (c/2)·sin 2t,   y(t) = b·cos t,   t from 0 to π × folds
   b = height ÷ 2; a = 2.6·b ÷ (π × folds) × spacing ÷ 100 (so the whole candy is about 1.3 times as wide as tall);
   c = curl·a (Curl slider, normal 3). dx/dt = a − c·cos 2t is below 0 near the top and bottom (t = 0, π, 2π…): there the ribbon runs back
   over itself — that is the fold, drawn darker (the back of the ribbon). */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ } = ABD_geo.lib;
  const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); return m ? parseInt(m[1], 16) : 0x888888; };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + [16, 8, 0].map((s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, '0')).join(''); };
  const lt = (c, k = 0.5) => mix(c, '#ffffff', k), dk = (c, k = 0.35) => mix(c, '#000000', k);
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const auto = (v, n, r) => (v >= 1 ? Math.min(n, Math.round(v)) : 1 + Math.floor(r() * n));   // 0: the seed picks one of n
  // colour sets: [ribbon/candy main, stripe 1, stripe 2, stripe 3]
  const SETS = [['#ffffff', '#d7263d', '#2a9d4b', '#d7263d'], ['#ffd6e7', '#e0457b', '#ffffff', '#a3195b'], ['#fff3c4', '#e06a1b', '#d7263d', '#ffb703'], ['#d8f3ff', '#1f6fd1', '#ffffff', '#3a0ca3'],
    ['#ffffff', '#7b2cbf', '#2a9d8f', '#e9c46a'], ['#e9f5db', '#2a9d4b', '#d7263d', '#ffffff'], ['#ffe5ec', '#ff4d6d', '#ffb3c1', '#c9184a'], ['#fefae0', '#bc6c25', '#606c38', '#dda15e']];
  const RAINBOW = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#7b2cbf'];
  const WRAPS = ['#d7263d', '#2a9d4b', '#1f6fd1', '#ffb703', '#7b2cbf', '#e0457b', '#c0c6cf', '#d4a72c', '#2a9d8f'];

  // ---------------------------------------------------------------- ribbon candy
  const RPAL = { ribbon: '#ffffff', stripes: '#d7263d', back: null, sugar: '#ffffff' };
  ABD_geo.addShape('ribbon', { l: 'Ribbon candy', tip: 'Ribbon candy: a striped ribbon folded back and forth (folds, height, stripes, colours and sugar by the seed unless you set them)', mainPart: 'stripes', pal: RPAL,
    s: [['folds', 'Folds', 0, 0, 10, '0 = by the seed (3–8); how many times the ribbon folds back', 1], ['h', 'Height', 50, 92, 130, 'How tall each fold is'], ['wid', 'Ribbon width', 8, 22, 40, 'How wide the ribbon is'],
      ['loose', 'Spacing', 50, 100, 170, 'How far apart the folds are (% of normal)'], ['curl', 'Curl', 1, 3, 5, 'How round and full each fold is: c ÷ a in the formula (1 = a zig-zag, 3 = normal, 5 = very full)'], ['bands', 'Stripes', 0, 0, 7, '0 = by the seed; how many stripes along the ribbon (1–7)', 1],
      ['scheme', 'Colours', 0, 0, 9, '0 = by the seed; 1–8 colour sets, 9 rainbow', 1], ['finish', 'Finish', 0, 0, 3, '0 = by the seed; 1 gloss, 2 sugar, 3 glassy (see-through)', 1], ['tilt', 'Tilt', -30, 0, 30, 'Tilt it (degrees)']],
    base(o, x) { const r = x.r, n = o.folds || 3 + Math.floor(r() * 6), sch = auto(o.scheme, 9, r), set = sch === 9 ? ['#ffffff', ...RAINBOW] : SETS[sch - 1], nb = o.bands || 1 + Math.floor(r() * 3), fin = auto(o.finish, 3, r);
      x.note('folds', n, o.folds ? 'slider' : 'by the seed: 3 + ⌊r × 6⌋'); x.note('scheme', sch, o.scheme ? 'slider' : 'by the seed'); x.note('stripes', nb, o.bands ? 'slider' : 'by the seed: 1 + ⌊r × 3⌋'); x.note('finish', fin, ['', 'gloss', 'sugar', 'glassy'][fin]);
      const b = o.h / 2, a = 2.6 * b / (Math.PI * n) * o.loose / 100, c = o.curl * a, pts = [];
      for (let t = 0; t <= Math.PI * n + 1e-9; t += Math.PI / 36) pts.push([a * t - (c / 2) * Math.sin(2 * t), b * Math.cos(t), Math.sign(a - c * Math.cos(2 * t)) || 1]);
      const tl = (o.tilt + x.j(5)) * Math.PI / 180, ca = Math.cos(tl), sa = Math.sin(tl), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
      const W = o.wid, k = Math.min(1, 168 / (Math.max(...xs) - Math.min(...xs) + W * 2), 168 / (Math.max(...ys) - Math.min(...ys) + W * 2));
      const P2 = pts.map(([px, py, d]) => { const u = (px - mx) * k, v = (py - my) * k; return [100 + u * ca - v * sa, 100 + u * sa + v * ca, d]; });
      const nrm = P2.map((p, i) => { const q0 = P2[Math.max(0, i - 1)], q1 = P2[Math.min(P2.length - 1, i + 1)], dx = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
      const runs = []; let cur = [0]; for (let i = 1; i < P2.length; i++) { if (P2[i][2] !== P2[cur[0]][2]) { cur.push(i); runs.push(cur); cur = [i]; } else cur.push(i); } runs.push(cur);   // front and back stretches
      const band = (idx, f0, f1) => { const w = W * k; return poly([...idx.map((i) => [P2[i][0] + nrm[i][0] * w * (f0 - 0.5), P2[i][1] + nrm[i][1] * w * (f0 - 0.5)]), ...idx.slice().reverse().map((i) => [P2[i][0] + nrm[i][0] * w * (f1 - 0.5), P2[i][1] + nrm[i][1] * w * (f1 - 0.5)])], true); };
      const rc = x.colOf('ribbon'), sc = x.colOf('stripes');
      return { runs, band, nb, fin, set, main: rc === RPAL.ribbon ? set[0] : rc, stripe: (i) => (sc === RPAL.stripes ? set[1 + (i % (set.length - 1))] : sc), front: (run) => P2[run[0]][2] > 0, P2 }; },
    parts: [
      { id: 'ribbon', l: 'Ribbon', tip: 'The ribbon (its back, where it folds over, is darker)', draw: (x) => { const g = x.geo; return g.runs.map((run) => x.F(g.band(run, 0, 1), g.front(run) ? g.main : dk(g.main, 0.16))).join(''); } },
      { id: 'stripes', l: 'Stripes', tip: 'The stripes along the ribbon', draw: (x) => { const g = x.geo; let s = ''; const n = g.nb, gap = 1 / (2 * n + 1);
        g.runs.forEach((run) => { for (let i = 0; i < n; i++) { const f0 = gap * (2 * i + 1), c = g.stripe(i); s += x.F2(g.band(run, f0, f0 + gap), g.front(run) ? c : dk(c, 0.18)); } }); return s; } },
      { id: 'sugar', l: 'Sugar or shine', tip: 'Sugar specks, or the shine of glassy candy (colour)', colourOnly: true, draw: (x) => { const g = x.geo; if (g.fin === 1) return '';
        if (g.fin === 3) return g.runs.filter((run) => g.front(run)).map((run) => `<path d="${g.band(run, 0.12, 0.3)}" fill="#fff" fill-opacity=".45"/>`).join('');
        let s = ''; g.P2.forEach((p, i) => { if (i % 2) return; for (let j = 0; j < 3; j++) s += `<circle cx="${r2(p[0] + (x.r() - 0.5) * 10)}" cy="${r2(p[1] + (x.r() - 0.5) * 10)}" r="${r2(0.4 + x.r() * 0.7)}" fill="#fff" opacity="${r2(0.5 + x.r() * 0.5)}"/>`; }); return s; } },
    ] });

  // ---------------------------------------------------------------- wrapped sweets
  const WPAL = { wrap: '#d7263d', candy: '#ffffff', pattern: '#d7263d', stick: '#ffffff', shine: '#ffffff' };
  const KINDS = [null, 'twist-wrapped ball', 'toffee bar', 'peppermint swirl', 'lollipop', 'starlight mint (no wrapper)'];
  ABD_geo.addShape('wrapped', { l: 'Wrapped sweet', tip: 'Wrapped sweets: twist-wrapped ball, toffee bar, peppermint swirl, lollipop, starlight mint; wrapper, swirl and colours by the seed unless you set them', mainPart: 'candy', pal: WPAL,
    s: [['kind', 'Kind', 0, 0, 5, '0 = by the seed; 1 twist-wrapped ball, 2 toffee bar, 3 peppermint swirl (clear wrapper), 4 lollipop, 5 starlight mint (no wrapper)', 1],
      ['size', 'Size', 30, 44, 56, 'How big the sweet is'], ['ends', 'Wrapper ends', 50, 100, 160, 'How big the twisted ends are (% of normal)'], ['wedges', 'Swirl', 0, 0, 16, '0 = by the seed (6–16); how many swirl stripes, every other one coloured', 1],
      ['twist', 'Twist', -100, 45, 100, 'How much the swirl turns (degrees across the sweet)'], ['scheme', 'Colours', 0, 0, 9, '0 = by the seed; 1–8 colour sets, 9 rainbow', 1], ['tilt', 'Tilt', -40, 0, 40, 'Tilt it (degrees)']],
    base(o, x) { const r = x.r, kind = auto(o.kind, 5, r), sch = auto(o.scheme, 9, r), set = sch === 9 ? ['#ffffff', ...RAINBOW] : SETS[sch - 1], nw = o.wedges || 2 * (3 + Math.floor(r() * 6));
      x.note('kind', kind, `${o.kind ? 'slider' : 'by the seed'}: ${KINDS[kind]}`); x.note('scheme', sch, o.scheme ? 'slider' : 'by the seed'); x.note('wedges', nw, o.wedges ? 'slider' : 'by the seed: 2 × (3 + ⌊r × 6⌋), every other one coloured');
      const wc = x.colOf('wrap'), cc = x.colOf('candy'), pc = x.colOf('pattern');
      return { kind, R: o.size, nw, tw: o.twist * Math.PI / 180, rot: o.tilt + x.j(8), wrapC: wc === WPAL.wrap ? (kind === 3 ? '#e8f4ff' : pick(r, WRAPS)) : wc, candyC: cc === WPAL.candy ? (kind === 2 ? pick(r, ['#c68642', '#e9c46a', '#8d5524', '#ffb703']) : set[0]) : cc,
        patC: (i) => (pc === WPAL.pattern ? set[1 + (i % (set.length - 1))] : pc), clear: kind === 3, ends: o.ends / 100, bar: kind === 2 }; },
    parts: [
      { id: 'stick', l: 'Stick', tip: 'The lollipop stick', draw: (x, c) => { const g = x.geo; if (g.kind !== 4) return ''; return `<g transform="rotate(${r2(g.rot)} 100 100)">${x.F(poly([[96, 100], [104, 100], [104, 196], [96, 196]], true), c)}</g>`; } },
      { id: 'wrap', l: 'Wrapper', tip: 'The twisted wrapper ends (with pleats); see-through on the peppermint swirl', draw: (x) => { const g = x.geo; if (g.kind >= 4) return '';
        const R = g.R, hw = g.bar ? R * 1.25 : R * 0.85, L = R * 0.95 * g.ends, end = (sg) => { const x0 = 100 + sg * hw * 0.82, x1 = x0 + sg * L, h = R * 0.78 * g.ends;
            const d = `M${P(x0, 100 - R * 0.16)}C${P(x0 + sg * L * 0.35, 100 - R * 0.12)} ${P(x1 - sg * L * 0.3, 100 - h)} ${P(x1, 100 - h)}C${P(x1 + sg * L * 0.12, 100 - h * 0.3)} ${P(x1 + sg * L * 0.12, 100 + h * 0.3)} ${P(x1, 100 + h)}C${P(x1 - sg * L * 0.3, 100 + h)} ${P(x0 + sg * L * 0.35, 100 + R * 0.12)} ${P(x0, 100 + R * 0.16)}Z`;
            let pleats = ''; for (let i = -2; i <= 2; i++) pleats += `M${P(x0 + sg * L * 0.2, 100 + i * R * 0.05)}L${P(x1 - sg * L * 0.05, 100 + i * h * 0.38)}`;
            return (g.clear ? `<path d="${d}" fill="${g.wrapC}" fill-opacity=".55" stroke="${x.mode === 'colour' ? '#9fb6c9' : '#111'}" stroke-width="${r2(x.w * 0.5)}"/>` : x.F(d, g.wrapC)) + x.L2(pleats, x.mode === 'colour' ? dk(g.wrapC, 0.3) : '#111', x.w * 0.4); };
        return `<g transform="rotate(${r2(g.rot)} 100 100)">${end(-1)}${end(1)}${g.bar && !g.clear ? x.F(poly([[100 - hw, 100 - R * 0.62], [100 + hw, 100 - R * 0.62], [100 + hw, 100 + R * 0.62], [100 - hw, 100 + R * 0.62]], true), g.wrapC) : ''}</g>`; } },
      { id: 'candy', l: 'Sweet', tip: 'The sweet itself', draw: (x) => { const g = x.geo, R = g.R; if (g.bar) return ''; return `<g transform="rotate(${r2(g.rot)} 100 ${g.kind === 4 ? 100 : 100})">${x.F(circ(100, 100, g.kind === 4 ? R * 1.15 : R * 0.78), g.candyC)}</g>`; } },
      { id: 'pattern', l: 'Swirl or stripes', tip: 'The swirl (or stripes on the toffee bar\'s wrapper)', draw: (x) => { const g = x.geo, R = (g.kind === 4 ? g.R * 1.15 : g.R * 0.78) * 0.96; let s = '';
        if (g.bar) { const hw = g.R * 1.25; for (let i = 0; i < 4; i++) { const y0 = 100 - g.R * 0.62 + (i + 0.5) * g.R * 1.24 / 4; s += x.F2(poly([[100 - hw, y0 - 2.2], [100 + hw, y0 - 2.2], [100 + hw, y0 + 2.2], [100 - hw, y0 + 2.2]], true), g.patC(i)); } return `<g transform="rotate(${r2(g.rot)} 100 100)">${s}</g>`; }
        if (g.kind === 1) { for (let i = 0; i < 3; i++) s += x.L2(`M${P(100 - R * 0.9, 100 - R * 0.5 + i * R * 0.5)}Q${P(100, 100 - R * 0.8 + i * R * 0.5)} ${P(100 + R * 0.9, 100 - R * 0.5 + i * R * 0.5)}`, g.patC(i), R * 0.12); return `<g transform="rotate(${r2(g.rot)} 100 100)"><clipPath id="${x.uid}c"><path d="${circ(100, 100, R)}"/></clipPath><g clip-path="url(#${x.uid}c)">${s}</g></g>`; }
        // the swirl: wedge i between angles θ0 + 2πi/n and θ0 + 2π(i+½)/n, turning by twist × (radius ÷ R) as it goes out
        const n = g.nw; for (let i = 0; i < n; i += 2) { const A = [], B = []; for (let j = 0; j <= 12; j++) { const rr = R * j / 12, tw = g.tw * j / 12, a0 = 2 * Math.PI * i / n + tw, a1 = 2 * Math.PI * (i + 1) / n + tw; A.push([100 + rr * Math.cos(a0), 100 + rr * Math.sin(a0)]); B.push([100 + rr * Math.cos(a1), 100 + rr * Math.sin(a1)]); }
          s += x.F2(poly([...A, ...B.reverse()], true), g.patC(i / 2)); }
        return `<g transform="rotate(${r2(g.rot)} 100 100)">${s}</g>`; } },
      { id: 'shine', l: 'Shine', tip: 'A soft highlight (colour)', colourOnly: true, draw: (x) => { const g = x.geo, R = g.bar ? g.R * 0.62 : g.kind === 4 ? g.R * 1.15 : g.R * 0.78;
        return `<g transform="rotate(${r2(g.rot)} 100 100)"><ellipse cx="${r2(100 - R * 0.35)}" cy="${r2(100 - R * 0.42)}" rx="${r2(R * 0.32)}" ry="${r2(R * 0.16)}" transform="rotate(-30 ${r2(100 - R * 0.35)} ${r2(100 - R * 0.42)})" fill="#fff" opacity=".5"/></g>`; } },
    ] });
})();
