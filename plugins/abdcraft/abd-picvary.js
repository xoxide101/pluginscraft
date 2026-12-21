// ABDCraft — every built-in picture as a shape family of its own: colour schemes, blends and finishes, lines,
// backings, and mixes (on its own, a pair, a row, a cluster, a ring, a stack: itself in other colours or other
// pictures of its group). One engine for all of them; the seed picks whatever is left at 0.
// Each one is an ABD_geo shape (family "p" + its id), so the Shape maker sliders, Ideas, Kept, recipe codes,
// sheets and packs all work for it. The pictures themselves are not changed.
(function () {
  'use strict';
  if (!window.ABD_geo || typeof ICONS === 'undefined') return;
  const { r2, P, poly, circ, starPts } = ABD_geo.lib;

  // ---------------------------------------------------------------- colour
  const hex2 = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function hsl(h) { const [r, g, b] = hex2(h).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let H = 0, S = 0;
    if (mx !== mn) { const d = mx - mn; S = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; } return [H, S, l]; }
  function fromHsl(H, S, L) { H = ((H % 360) + 360) % 360; S = Math.max(0, Math.min(1, S)); L = Math.max(0, Math.min(1, L));
    const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = L - c / 2, [a, b, d] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x] : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x];
    return toHex([(a + m) * 255, (b + m) * 255, (d + m) * 255]); }
  const lt = (c, k) => { const [H, S, L] = hsl(c); return fromHsl(H, S, L + (1 - L) * k); }, dk = (c, k) => { const [H, S, L] = hsl(c); return fromHsl(H, S, L * k); };
  const turn = (c, d) => { const [H, S, L] = hsl(c); return fromHsl(H + d, S, L); };
  const isInk = (c) => { const [, S, L] = hsl(c); return L < 0.2 && S < 0.5; }, isWhite = (c) => hsl(c)[2] > 0.94;

  // the schemes: what each colour of a picture becomes. pal: [hue, sat, light] anchors, given out by the colours' order round the wheel
  const SCHEMES = [null,
    { l: 'Its own colours' }, { l: 'Turned hues', turn: true },
    { l: 'Pastel', fn: ([H, S, L]) => [H, S * 0.55, 0.72 + 0.18 * L] },
    { l: 'Jewel', pal: [[345, 0.75, 0.38], [280, 0.6, 0.4], [215, 0.75, 0.38], [165, 0.7, 0.33], [45, 0.85, 0.5]] },
    { l: 'Autumn', pal: [[20, 0.75, 0.45], [35, 0.8, 0.5], [8, 0.65, 0.38], [48, 0.75, 0.5], [90, 0.4, 0.38]] },
    { l: 'Winter', pal: [[200, 0.55, 0.62], [215, 0.5, 0.45], [190, 0.45, 0.75], [250, 0.3, 0.6], [205, 0.2, 0.85]] },
    { l: 'Neon', pal: [[320, 1, 0.55], [180, 1, 0.45], [95, 0.95, 0.5], [55, 1, 0.5], [275, 0.95, 0.6]] },
    { l: 'Vintage', pal: [[12, 0.4, 0.52], [40, 0.45, 0.62], [175, 0.25, 0.45], [350, 0.3, 0.6], [90, 0.2, 0.5]] },
    { l: 'Earth', pal: [[25, 0.45, 0.38], [35, 0.4, 0.55], [85, 0.3, 0.38], [15, 0.35, 0.3], [45, 0.35, 0.65]] },
    { l: 'One hue', tint: true }, { l: 'Gold and silver', metal: true }, { l: 'Rainbow', rainbow: true }];
  const METALS = [['#f5d77a', '#c9a227', '#8a6a12'], ['#eef1f5', '#aab2bf', '#5f6773'], ['#f3b98e', '#c46a3a', '#7d3b1c'], ['#f7d2c4', '#d49a8a', '#8d5b4e']];
  // a colour map for one picture: every colour in it (not its ink or white) → the scheme's colour
  function colourMap(svg, sch, ctx) {
    const cols = [...new Set((svg.match(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,6})"/g) || []).map((m) => m.match(/#[0-9a-fA-F]{3,6}/)[0].toLowerCase()))].filter((c) => !isInk(c) && !isWhite(c));
    const S = SCHEMES[sch] || SCHEMES[1], byHue = cols.slice().sort((a, b) => hsl(a)[0] - hsl(b)[0]), map = {};
    cols.forEach((c) => { const h = hsl(c), rank = byHue.indexOf(c); let out = c;
      if (S.turn) out = fromHsl(h[0] + ctx.turn, h[1], h[2]);
      else if (S.fn) out = fromHsl(...S.fn(h));
      else if (S.tint) out = fromHsl(ctx.hue0, h[1] < 0.12 ? 0.25 : 0.62, h[2]);
      else if (S.rainbow) out = h[1] < 0.12 ? c : fromHsl(ctx.hue0 + rank * 360 / Math.max(3, byHue.length), 0.85, 0.42 + 0.3 * h[2]);
      else if (S.metal) out = METALS[(rank + ctx.mOff) % (h[1] < 0.12 ? 2 : 3)][1];
      else if (S.pal) { const p = S.pal[(rank + ctx.pOff) % S.pal.length]; out = h[1] < 0.12 ? fromHsl(p[0], 0.12, h[2]) : fromHsl(p[0], p[1], (p[2] + h[2]) / 2); }
      if (ctx.hue) out = turn(out, ctx.hue);
      map[c] = out; });
    return map; }

  // ---------------------------------------------------------------- one picture, painted: recoloured, finished, its lines set; ids made its own
  // o: { sch, ctx, fin, line, lw, mode, ink, u (unique id), ombre }
  function paint(id, o) {
    const src = ICONS[id] ? ICONS[id][1] : '', u = o.u, defs = [], grad = {};
    if (o.mode === 'bw' || o.mode === 'one') {
      let s = lineArt(src);
      if (o.mode === 'one') s = s.replace(/(<[a-z]+)([^>]*?)(\/?>)/g, (m, a, at, z) => a + at.replace(/fill="#fff"/g, `fill="${o.ink}"`).replace(/fill="#000"/g, 'fill="#fff"').replace(/stroke="#000"/g, 'stroke="#fff"') + z);
      return { defs: '', body: scaleLines(s, o.lw) };
    }
    const map = colourMap(src, o.sch, o.ctx), softInk = o.soft, detail = dk(Object.values(map)[0] || '#666666', 0.55);   // no lines: details drawn only as lines stay, in a darker shade
    const g = (c) => {   // the fill for colour c in this finish
      if (o.fin === 1 || !c) return c; if (grad[c]) return `url(#${grad[c]})`; const gid = `${u}f${Object.keys(grad).length}`; grad[c] = gid;
      if (o.fin === 2 || o.fin === 6) defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lt(c, 0.38)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${dk(c, 0.72)}"/></linearGradient>`);
      else if (o.fin === 3) defs.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="21" y2="21"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${turn(c, o.ombre)}"/></linearGradient>`);
      else if (o.fin === 4) defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${lt(c, 0.62)}"/><stop offset=".38" stop-color="${lt(c, 0.12)}"/><stop offset=".42" stop-color="${c}"/><stop offset="1" stop-color="${dk(c, 0.68)}"/></linearGradient>`);
      else if (o.fin === 5) { const m = METALS.find((q) => q[1] === c) || [lt(c, 0.55), c, dk(c, 0.55)]; defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".35" stop-color="${m[1]}"/><stop offset=".5" stop-color="${m[2]}"/><stop offset=".68" stop-color="${m[0]}"/><stop offset="1" stop-color="${m[1]}"/></linearGradient>`); }
      return `url(#${gid})`; };
    let s = src.replace(/(<[a-z]+)([^>]*?)(\/?>)/gi, (m, a, at, z) => {
      const k = /class="k"/.test(at);
      at = at.replace(/ id="([^"]+)"/g, ` id="${u}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${u}-$1)`);
      at = at.replace(/fill="(#[0-9a-fA-F]{3,6})"/g, (q, c) => { c = c.toLowerCase(); if (isInk(c)) return `fill="${o.line === 2 ? '#111111' : softInk || c}"`; const to = map[c] || c; return `fill="${isWhite(c) ? c : g(to)}"`; });
      at = at.replace(/stroke="(#[0-9a-fA-F]{3,6})"/g, (q, c) => { c = c.toLowerCase(); if (!isInk(c)) return `stroke="${map[c] || c}"`;
        if (o.line === 2) return 'stroke="#111111"'; if (o.line === 4 && !k) return /fill="none"/.test(at) ? `stroke="${detail}"` : 'stroke="none"'; if (o.line === 5) return `stroke="${softInk}"`;
        if (o.line === 3) { const f = (at.match(/fill="(#[0-9a-fA-F]{3,6})"/) || [])[1]; return `stroke="${f && !isInk(f) ? dk(map[f.toLowerCase()] || f, 0.5) : c}"`; } return `stroke="${c}"`; });
      return a + at + z; });
    return { defs: defs.join(''), body: scaleLines(s, o.lw) }; }
  const scaleLines = (s, lw) => (Math.abs(lw - 1) < 0.01 ? s : s.replace(/stroke-width="([\d.]+)"/g, (m, v) => `stroke-width="${r2(+v * lw)}"`));
  // where a 24×24 picture goes in the 200 box
  const put = (inner, p) => `<g transform="translate(${r2(p.cx)} ${r2(p.cy)}) rotate(${r2(p.rot)}) scale(${r2(p.s * (p.flip ? -1 : 1))} ${r2(p.s)}) translate(-12 -12)">${inner}</g>`;

  // ---------------------------------------------------------------- the backings
  const BADGES = [null, 'none', 'circle', 'rounded square', 'die-cut sticker', 'starburst', 'scalloped seal', 'tag'];
  function badgePath(k, R) { const c = 100;
    if (k === 2) return circ(c, c, R);
    if (k === 3) { const a = R * 0.92, rr = R * 0.28; return `M${P(c - a + rr, c - a)}H${r2(c + a - rr)}Q${P(c + a, c - a)} ${P(c + a, c - a + rr)}V${r2(c + a - rr)}Q${P(c + a, c + a)} ${P(c + a - rr, c + a)}H${r2(c - a + rr)}Q${P(c - a, c + a)} ${P(c - a, c + a - rr)}V${r2(c - a + rr)}Q${P(c - a, c - a)} ${P(c - a + rr, c - a)}Z`; }
    if (k === 5) return poly(starPts(c, c, R * 1.05, R * 0.84, 16), true);
    if (k === 6) { const pts = []; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; pts.push([c + R * (0.93 + 0.07 * Math.cos(a * 24)) * Math.cos(a), c + R * (0.93 + 0.07 * Math.cos(a * 24)) * Math.sin(a)]); } return poly(pts, true); }
    if (k === 7) { const a = R * 0.95, b = R * 0.72; return `M${P(c - a + 22, c - b)}H${r2(c + a)}V${r2(c + b)}H${r2(c - a + 22)}L${P(c - a - 6, c)}Z` + circ(c - a + 10, c, 5); }
    return ''; }

  // ---------------------------------------------------------------- the groups of pictures (only the built-in ones)
  const SKIP = /^(Test objects|Designs|My )/i, OWN = (id) => /^my-/.test(id) || /<image|<style/.test((ICONS[id] || [])[1] || '');
  const ids = Object.keys(ICONS).filter((id) => CAT[id] && !SKIP.test(CAT[id]) && !OWN(id));
  const byCat = {}; ids.forEach((id) => (byCat[CAT[id]] = byCat[CAT[id]] || []).push(id));
  const famOf = {}, used = new Set(); ids.forEach((id) => { let f = 'p' + id.toLowerCase().replace(/[^a-z0-9]/g, ''); while (used.has(f) || ABD_geo.shapes[f]) f += 'x'; used.add(f); famOf[id] = f; });

  const pickW = (r, w) => { const t = r() * w.reduce((a, b) => a + b, 0); let s = 0; for (let i = 0; i < w.length; i++) { s += w[i]; if (t < s) return i + 1; } return w.length; };
  const PAL = { art: '#808080', badge: '#fff7e0', edge: '#ffffff', mates: '#808080', sparkle: '#ffffff' };
  const S = [['scheme', 'Colours', 0, 0, 12, '0 = by the seed; 1 its own colours, 2 turned hues, 3 pastel, 4 jewel, 5 autumn, 6 winter, 7 neon, 8 vintage, 9 earth, 10 one hue, 11 gold and silver, 12 rainbow', 1],
    ['hue', 'Hue turn', -180, 0, 180, 'Turn every colour round the colour wheel (degrees)'],
    ['finish', 'Finish', 0, 0, 6, '0 = by the seed; 1 flat, 2 two-tone blend, 3 ombre (each colour fades into a second one), 4 gloss, 5 metallic, 6 glitter', 1],
    ['line', 'Lines', 0, 0, 5, '0 = by the seed; 1 its own ink, 2 black, 3 a darker shade of each colour, 4 none, 5 one soft colour', 1],
    ['badge', 'Backing', 0, 0, 7, '0 = by the rules (shipped: none); 1 none, 2 circle (coin), 3 rounded square, 4 die-cut sticker (white edge), 5 starburst, 6 scalloped seal, 7 tag', 1],
    ['mix', 'Layout', 0, 0, 6, '0 = by the rules (shipped: on its own); 1 on its own, 2 a pair, 3 a row of three, 4 a cluster, 5 a wheel (others round it), 6 a stack', 1],
    ['mates', 'Mixed with', 0, 0, 2, '0 = by the seed; 1 itself in other colours (one kind), 2 other pictures from its group (many kinds)', 1],
    ['size', 'Size', 50, 88, 100, 'How big'], ['turn', 'Turn', -30, 0, 30, 'Turn it (degrees)'], ['flip', 'Mirror', 0, 0, 1, 'Mirror it left to right', 1]];

  // the rules: how the seed picks what a slider left at 0. Weights are “out of the total” (e.g. [50, 25, 25]: half, a quarter,
  // a quarter). Change them in 🔬 Maths › Rules (kept in this browser) or here; RULES0 is the shipped set.
  const RULES0 = { original: 0.25, finish: [30, 20, 15, 15, 10, 10], line: [50, 15, 15, 10, 10], badgeNone: 1, layoutAlone: 1, matesSame: 0.5, size: 7.5, roomInBacking: 0.74, mateHueStep: [60, 120], ombre: [50, 160], tilt: 12 };
  const RULES = Object.assign(JSON.parse(JSON.stringify(RULES0)), (() => { try { return JSON.parse(localStorage.getItem('abdcraft-rules-pictures')) || {}; } catch (e) { return {}; } })());
  const NAMES = { scheme: SCHEMES.map((q) => q && q.l), finish: [null, 'flat', 'blend', 'ombre', 'gloss', 'metallic', 'glitter'], line: [null, 'own ink', 'black', 'darker shade', 'none', 'soft colour'], badge: BADGES, mix: [null, 'on its own', 'pair', 'row of three', 'cluster', 'wheel', 'stack'], mates: [null, 'itself in other colours', 'others from its group'] };
  function base(o, x, pic) {
    const r = x.r, R = RULES, mode = x.mode, user = x.colOf('art'), set = user && user.toLowerCase() !== PAL.art;
    // one choice: the slider when it is set (not 0), else the seed by the rule; written into the Maths trace
    const choose = (key, fn, rule) => { if (o[key]) { x.note(key, o[key], `slider ${key} = ${o[key]} (${NAMES[key][o[key]]})`); return o[key]; } const rv = r(), v = fn(rv); x.note(key, v, `slider 0 → by the seed: r = ${rv.toFixed(4)} → ${rule} → ${v} (${NAMES[key][v]})`); return v; };
    const weighted = (w) => (rv) => { const t = rv * w.reduce((a2, b2) => a2 + b2, 0); let s2 = 0; for (let i = 0; i < w.length; i++) { s2 += w[i]; if (t < s2) return i + 1; } return w.length; };
    const sch = set ? (x.note('scheme', 10, `a colour was picked (${user}) → one hue`), 10) : choose('scheme', (rv) => (rv < R.original ? 1 : 2 + Math.floor(((rv - R.original) / (1 - R.original)) * 11)), `r < ${R.original} → its own colours, else one of the other 11 evenly`);
    const fin = choose('finish', weighted(R.finish), `weights ${R.finish.join(' : ')}`), line = choose('line', weighted(R.line), `weights ${R.line.join(' : ')}`);
    const badge = choose('badge', (rv) => (rv < R.badgeNone ? 1 : 2 + Math.floor(((rv - R.badgeNone) / (1 - R.badgeNone)) * 6)), `r < ${R.badgeNone} → none, else one of 6 evenly`);
    const mix = choose('mix', (rv) => (rv < R.layoutAlone ? 1 : 2 + Math.floor(((rv - R.layoutAlone) / (1 - R.layoutAlone)) * 5)), `r < ${R.layoutAlone} → on its own, else one of 5 evenly`);
    const mates = choose('mates', (rv) => (rv < R.matesSame ? 1 : 2), `r < ${R.matesSame} → itself, else others from its group`);
    const ctx = { turn: 40 + r() * 280, hue0: set ? hsl(user)[0] : r() * 360, pOff: Math.floor(r() * 5), mOff: Math.floor(r() * 4), hue: o.hue || 0 };
    const ink = (x.F('M0 0Z', '#000').match(/fill="([^"]+)"/) || [])[1] || '#1d2330', main = Object.values(colourMap(ICONS[pic][1], sch, ctx))[0] || '#c0392b';
    const look = { sch, ctx, fin: sch === 11 && fin === 1 ? 5 : fin, line, lw: (o.w || 2.5) / 2.5, mode, ink, soft: line === 5 ? dk(main, 0.42) : '', ombre: R.ombre[0] + r() * (R.ombre[1] - R.ombre[0]) };
    // the places: the main picture and its mates (in the 200 box); a backing leaves room round them
    const room = badge === 1 || badge === 4 ? 1 : R.roomInBacking, S0 = R.size * o.size / 100 * room, rot = o.turn, flip = !!o.flip, pool = (byCat[CAT[pic]] || ids).filter((q) => q !== pic);
    const mate = (k) => (mates === 1 ? { id: pic, hue: (k + 1) * (R.mateHueStep[0] + r() * (R.mateHueStep[1] - R.mateHueStep[0])) } : { id: pool.length ? pool[Math.floor(r() * pool.length)] : pic, hue: 0 });
    const at = (cx, cy, s, k) => ({ cx: 100 + (cx - 100) * room, cy: 100 + (cy - 100) * room, s: S0 * s, rot: rot + (k == null ? 0 : (r() * 2 - 1) * R.tilt), flip: k == null ? flip : r() < 0.5 });
    const L = [];
    if (mix === 1) L.push({ ...at(100, 100, 1), id: pic, main: true });
    else if (mix === 2) { L.push({ ...at(126, 112, 0.62, 0), ...mate(0) }); L.push({ ...at(78, 92, 0.7), id: pic, main: true }); }
    else if (mix === 3) { L.push({ ...at(40, 104, 0.42, 0), ...mate(0) }, { ...at(160, 104, 0.42, 1), ...mate(1) }); L.push({ ...at(100, 98, 0.54), id: pic, main: true }); }
    else if (mix === 4) { L.push({ ...at(148, 58, 0.36, 0), ...mate(0) }, { ...at(152, 146, 0.4, 1), ...mate(1) }); L.push({ ...at(84, 100, 0.66), id: pic, main: true }); }
    else if (mix === 5) { const n = 6 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / n; L.push({ ...at(100 + 74 * Math.cos(a), 100 + 74 * Math.sin(a), 0.22, k), ...mate(k % 3) }); } L.push({ ...at(100, 100, 0.5), id: pic, main: true }); }
    else { L.push({ ...at(132, 72, 0.52, 0), ...mate(0) }, { ...at(116, 86, 0.56, 1), ...mate(1) }); L.push({ ...at(86, 116, 0.62), id: pic, main: true }); }
    return { look, L, badge, mix, R: 88 * Math.min(1, o.size / 88 + 0.1), sch, fin: look.fin, line, ink, main }; }

  const draw1 = (x, p, j) => { const g = x.geo, o = { ...g.look, u: `${x.uid}${j}`, ctx: { ...g.look.ctx, hue: (g.look.ctx.hue || 0) + (p.hue || 0) } }, a = paint(p.id, o); return (a.defs ? `<defs>${a.defs}</defs>` : '') + put(a.body, p); };
  const silhouette = (x, p, c, w) => put(ICONS[p.id][1].replace(/(<[a-z]+)([^>]*?)(\/?>)/gi, (m, a, at, z) => { if (a === '<g' || a === '<defs' || /^<(linear|radial|stop)/i.test(a)) return m; const none = /fill="none"/.test(at);   // the picture's outline only, in one colour (sticker edge, glitter mask)
    return a + at.replace(/\s(fill|stroke|stroke-width|stroke-linejoin|stroke-linecap|class|opacity|fill-opacity|stroke-opacity)="[^"]*"/g, '') + ` fill="${none ? 'none' : c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` + z; }), p);
  const parts = [
    { id: 'badge', l: 'Backing', tip: 'The circle, square, burst, seal or tag behind it', draw: (x, c) => { const g = x.geo; if (g.badge === 1 || g.badge === 4) return ''; const col = c.toLowerCase() === PAL.badge ? (x.mode === 'colour' ? lt(g.main, 0.78) : '#fff') : c;
      return x.F(badgePath(g.badge, g.R), col) + (g.badge === 6 || g.badge === 2 ? x.L2(circ(100, 100, g.R * 0.84), x.mode === 'colour' ? dk(col, 0.75) : '#111', Math.max(0.8, x.w * 0.5)) : ''); } },
    { id: 'edge', l: 'Sticker edge', tip: 'A white die-cut edge round every picture (with the die-cut sticker backing)', draw: (x, c) => { const g = x.geo; if (g.badge !== 4) return ''; return g.L.map((p) => silhouette(x, p, x.mode === 'bw' ? '#111' : c, r2(3.2 / (p.s / 7.5) + 1.4))).join('') + (x.mode === 'bw' ? g.L.map((p) => silhouette(x, p, '#fff', r2(3.2 / (p.s / 7.5)))).join('') : ''); } },
    { id: 'mates', l: 'Mixed with', tip: 'The other pictures in a mix (itself in other colours, or others from its group)', draw: (x) => x.geo.L.filter((p) => !p.main).map((p, j) => draw1(x, p, 'm' + j)).join('') },
    { id: 'art', l: 'Picture', tip: 'The picture, in its colours, finish and lines', draw: (x) => x.geo.L.filter((p) => p.main).map((p) => draw1(x, p, 'a')).join('') },
    { id: 'sparkle', l: 'Shine and glitter', tip: 'Gloss shine or glitter specks on the pictures (colour)', colourOnly: true, draw: (x) => { const g = x.geo; if (g.fin !== 4 && g.fin !== 6) return '';
      const mid = `${x.uid}mk`, mk = `<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">${g.L.map((p) => silhouette(x, p, '#fff', 0.2)).join('')}</mask>`;
      let s = ''; if (g.fin === 4) g.L.forEach((p) => { s += `<ellipse cx="${r2(p.cx - p.s * 3.5)}" cy="${r2(p.cy - p.s * 4.5)}" rx="${r2(p.s * 4.6)}" ry="${r2(p.s * 2.4)}" transform="rotate(-28 ${r2(p.cx - p.s * 3.5)} ${r2(p.cy - p.s * 4.5)})" fill="#fff" opacity=".38"/>`; });
      else for (let i = 0; i < 260; i++) { const X = 10 + x.r() * 180, Y = 10 + x.r() * 180; s += `<circle cx="${r2(X)}" cy="${r2(Y)}" r="${r2(0.5 + x.r() * 1.3)}" fill="${x.r() < 0.7 ? '#ffffff' : '#fff3b0'}" opacity="${r2(0.45 + x.r() * 0.5)}"/>`; }
      return `<defs>${mk}</defs><g mask="url(#${mid})">${s}</g>`; } },
  ];
  ids.forEach((id) => { const nm = ICONS[id][0], cat = CAT[id];
    ABD_geo.addShape(famOf[id], { l: nm, tip: `${nm} (${cat}): colour schemes, blends and finishes, lines, backings and mixes; the seed picks each unless you set it`, grp: 'Pictures: ' + cat, pic: id, rangesKey: 'pictures', rulesKey: 'pictures', rules: RULES, rules0: RULES0, mainPart: 'art', pal: PAL, s: S,
      base: (o, x) => base(o, x, id), parts }); });

  window.ABD_picvary = { famOf, ids, byCat, cats: Object.keys(byCat), paint, SCHEMES, BADGES, picOf: (fam) => (ABD_geo.shapes[fam] || {}).pic };
})();
