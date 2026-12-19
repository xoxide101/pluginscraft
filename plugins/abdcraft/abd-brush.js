/* ABDCraft · abd-brush: brushes, after Photoshop's Brushes and Brush Settings panels.
   Every brush tip is a GREYSCALE map, as in Photoshop: white = full paint, grey = part, black = none. So a tip carries its own
   texture (chalk grain, charcoal streaks, bristles, spatter, sponge) and soft edges, and the dabs it leaves are not flat.
   A stroke is stamped as dabs along where you drew; each dab is the colour, masked by the tip's greyscale.
   Brush Settings (as in Photoshop): Brush Tip Shape (tip, size, flip X/Y, angle, roundness, hardness, spacing),
   Shape Dynamics (size jitter + control: off, pen pressure, fade; minimum; angle and roundness jitter), Scattering,
   Texture (a greyscale paper pattern over the stroke: scale, depth, invert), Colour Dynamics, Transfer (opacity and flow,
   jitter + control), Noise, Wet Edges, Build-up (airbrush: paint keeps coming while you hold still), Smoothing.
   Pictures can be tips too: made greyscale like Photoshop's "Define Brush" (darker = more paint), or kept in their own colours.
   Kept in the design as strokes of the Drawing layer: { id, k: 'brush', c, w, b: {settings}, seed, p: [x, y, pressure, …] };
   the same seed draws the same dabs every time (undo, saving and printing show exactly what you drew). Vector: sharp at any DPI. */
(function () {
  'use strict';
  if (!window.ABD || !window.ABD_ink) return;
  const KEY = 'abdcraft-brush', TS = 128;
  const D = { tip: 'round', pic: 'star', own: false, size: 12, flipX: false, flipY: false, hard: 100, angle: 0, round: 100, spacing: 25,
    dyn: false, sizeJit: 0, sizeCtl: 'off', fade: 25, sizeMin: 0, angleJit: 0, roundJit: 0,
    scat: false, scatter: 0, both: false, count: 1, countJit: 0,
    tex: false, texId: 'paper', texScale: 100, texDepth: 60, texInv: false,
    col: false, hueJit: 0, satJit: 0, briJit: 0,
    tr: false, opacity: 100, flow: 100, opJit: 0, opCtl: 'off', flowJit: 0, flowCtl: 'off',
    noise: false, wet: false, build: false, sm: true, smooth: 30 };
  // the tips: generated greyscale maps (TIPS) or a picture ('pic')
  const TIPS = [['round', 'Round'], ['square', 'Square'], ['chalk', 'Chalk'], ['charcoal', 'Charcoal'], ['bristle', 'Dry bristle'], ['spatter', 'Spatter'],
    ['sponge', 'Sponge'], ['pencil', 'Pencil grain'], ['star', 'Star'], ['leafy', 'Leafy'], ['pic', 'A picture']];
  const PRE = [
    { name: 'Hard round', size: 12 }, { name: 'Soft round', hard: 0, size: 24 }, { name: 'Airbrush', hard: 0, size: 40, spacing: 5, tr: true, flow: 8, build: true },
    { name: 'Pencil', tip: 'pencil', size: 4, spacing: 12, tr: true, opCtl: 'pen' },
    { name: 'Ink pen', size: 5, hard: 95, spacing: 6, dyn: true, sizeCtl: 'pen', sizeMin: 20 },
    { name: 'Marker', tip: 'square', size: 10, hard: 85, round: 55, angle: 30, spacing: 8, tr: true, opacity: 85, flow: 70, wet: true },
    { name: 'Calligraphy', size: 16, round: 18, angle: 45, spacing: 4, dyn: true, sizeCtl: 'pen', sizeMin: 40 },
    { name: 'Chalk', tip: 'chalk', size: 22, spacing: 18, dyn: true, angleJit: 100, sizeJit: 15, tex: true, texId: 'paper', texDepth: 55 },
    { name: 'Charcoal', tip: 'charcoal', size: 26, spacing: 15, dyn: true, angleJit: 8, tex: true, texId: 'grain', texDepth: 45, tr: true, opJit: 20 },
    { name: 'Dry brush', tip: 'bristle', size: 30, spacing: 6, dyn: true, angleJit: 4, tr: true, flowJit: 30 },
    { name: 'Crayon', tip: 'chalk', size: 9, spacing: 15, tex: true, texId: 'canvas', texDepth: 70, tr: true, flow: 85 },
    { name: 'Watercolour', hard: 0, size: 38, spacing: 7, dyn: true, sizeJit: 30, col: true, hueJit: 4, briJit: 8, tr: true, flow: 14, opJit: 25, wet: true, tex: true, texId: 'paper', texDepth: 30, smooth: 50 },
    { name: 'Sponge', tip: 'sponge', size: 34, spacing: 35, dyn: true, angleJit: 100, sizeJit: 20, tr: true, flow: 70 },
    { name: 'Spatter', tip: 'spatter', size: 30, spacing: 40, dyn: true, angleJit: 100, sizeJit: 40, scat: true, scatter: 60, both: true },
    { name: 'Spray', size: 2, spacing: 10, dyn: true, sizeJit: 60, scat: true, scatter: 800, both: true, count: 7, countJit: 60, noise: true },
    { name: 'Leafy', tip: 'leafy', size: 26, spacing: 60, dyn: true, sizeJit: 40, angleJit: 30, scat: true, scatter: 70, col: true, hueJit: 6, briJit: 15 },
    { name: 'Stars', tip: 'star', size: 16, spacing: 95, dyn: true, sizeJit: 60, sizeMin: 25, angleJit: 100, scat: true, scatter: 130, both: true },
    { name: 'Confetti', tip: 'square', size: 6, round: 50, spacing: 90, dyn: true, angleJit: 100, sizeJit: 40, scat: true, scatter: 350, both: true, count: 2, col: true, hueJit: 100, briJit: 10 },
    { name: 'Daisies', tip: 'pic', pic: 'daisy', own: true, size: 16, spacing: 115, dyn: true, sizeJit: 40, angleJit: 100 },
    { name: 'Leaves', tip: 'pic', pic: 'leaf', own: true, size: 16, spacing: 105, dyn: true, sizeJit: 30, angleJit: 30, scat: true, scatter: 60 },
    { name: 'Snow', tip: 'pic', pic: 'snowflake', size: 12, spacing: 120, dyn: true, sizeJit: 60, sizeMin: 20, angleJit: 100, scat: true, scatter: 220, both: true },
  ];
  const TEX = [['paper', 'Paper'], ['grain', 'Fine grain'], ['canvas', 'Canvas'], ['linen', 'Linen'], ['rough', 'Rough stone']];
  let O = { cur: { ...D }, name: 'Hard round', c: '#2453c7', sec: 'tip', mine: [], tab: 'grid' };
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(O, v); O.cur = { ...D, ...(v.cur || {}) }; } catch { /* defaults */ }
  if (!Array.isArray(O.mine)) O.mine = [];
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch { /* full */ } };
  const all = () => [...PRE.map((p) => ({ ...p, mine: false })), ...O.mine.map((p) => ({ ...p, mine: true }))];
  const setOf = (p) => { const o = { ...D, ...p }; delete o.name; delete o.mine; return o; };
  const f1 = (v) => Math.round(v * 10) / 10, f3 = (v) => Math.round(v * 1000) / 1000;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- greyscale maps (canvas → PNG), kept once each
  const URL_ = new Map(), waiting = new Set();
  function gmap(size, fn, wrap) {   // fn(x, y) → 0…1 (how much paint); the map is white = paint on black
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = Math.max(0, Math.min(1, fn(x, y))) * 255, i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(im, 0, 0); if (wrap) wrap(g, c); return c.toDataURL('image/png');
  }
  function vnoise(size, cells, seed) {   // value noise that tiles (wraps at the edges)
    const R = rng(seed), G = []; for (let i = 0; i < cells * cells; i++) G.push(R()); const at = (i, j) => G[((j % cells + cells) % cells) * cells + ((i % cells + cells) % cells)];
    const sm = (t) => t * t * (3 - 2 * t);
    return (x, y) => { const fx = x / size * cells, fy = y / size * cells, i = Math.floor(fx), j = Math.floor(fy), tx = sm(fx - i), ty = sm(fy - j);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * tx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx; return a + (b - a) * ty; };
  }
  const edge = (d, h) => (d <= h ? 1 : d >= 1 ? 0 : 1 - (d - h) / Math.max(0.0001, 1 - h));
  function tipFn(key) {   // key: kind|hardness|noise|wet
    const [kind, hs, nz, wt] = key.split('|'), h = Math.min(0.985, (+hs || 0) / 100), H = TS / 2, R = rng(kind.length * 977 + 13);
    const n1 = vnoise(TS, 16, 7), n2 = vnoise(TS, 48, 11), n3 = vnoise(TS, 6, 3);
    let base;
    if (kind === 'square') base = (x, y) => edge(Math.max(Math.abs(x - H + 0.5), Math.abs(y - H + 0.5)) / (H - 1), h);
    else if (kind === 'chalk') base = (x, y) => { const d = Math.hypot(x - H, y - H) / (H - 1) + (n3(x, y) - 0.5) * 0.35; const g = n2(x, y) * 0.65 + n1(x, y) * 0.35; return edge(d, 0.55) * (g > 0.5 ? 1 : Math.max(0, (g - 0.28) * 4.5)); };
    else if (kind === 'charcoal') base = (x, y) => { const d = Math.hypot((x - H) * 0.75, (y - H) * 1.25) / (H - 1); const s = vnoise(TS, 64, 5)(x * 0.15, y * 3); return edge(d, 0.4) * (0.35 + 0.65 * s) * (n1(x, y) > 0.3 ? 1 : 0.4); };
    else if (kind === 'bristle') { const B = []; for (let i = 0; i < 22; i++) B.push([R() * 2 - 1, 0.012 + R() * 0.035, 0.45 + R() * 0.55]);
      base = (x, y) => { const u = (y - H) / H, v = (x - H) / H; if (Math.abs(v) > 0.95) return 0; let a = 0; for (const [p, w, s] of B) { const t = Math.abs(u - p * 0.9); if (t < w) a = Math.max(a, s * (1 - t / w)); } return a * edge(Math.abs(v), 0.7) * (0.6 + 0.4 * n2(x, y)); }; }
    else if (kind === 'spatter') { const S = []; for (let i = 0; i < 60; i++) { const a = R() * Math.PI * 2, r = Math.pow(R(), 0.7) * 0.9; S.push([H + Math.cos(a) * r * H, H + Math.sin(a) * r * H, 1 + R() * R() * 9]); }
      base = (x, y) => { let a = 0; for (const [cx, cy, r] of S) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) a = Math.max(a, d < 0.7 ? 1 : (1 - d) / 0.3); } return a; }; }
    else if (kind === 'sponge') base = (x, y) => { const d = Math.hypot(x - H, y - H) / (H - 1); const g = vnoise(TS, 20, 19)(x, y); return edge(d, 0.6) * (g > 0.55 ? 1 : g > 0.42 ? (g - 0.42) / 0.13 : 0); };
    else if (kind === 'pencil') base = (x, y) => { const d = Math.hypot(x - H, y - H) / (H - 1); return edge(d, 0.5) * (0.35 + 0.65 * n2(x, y)) * (vnoise(TS, 90, 23)(x, y) > 0.35 ? 1 : 0.3); };
    else if (kind === 'star') base = (x, y) => { const a = Math.atan2(y - H, x - H), r = Math.hypot(x - H, y - H) / (H - 1), k = (Math.cos(5 * (a + Math.PI / 2)) + 1) / 2, lim = 0.45 + 0.55 * k; return edge(r / lim, Math.max(0.75, h)); };
    else if (kind === 'leafy') base = (x, y) => { const u = (x - H) / H, v = (y - H) / H, w = 0.42 * Math.sqrt(Math.max(0, 1 - u * u)); const t = Math.abs(v) / (w || 1e-3); return (t < 1 ? edge(t, 0.8) : 0) * (Math.abs(v) < 0.025 ? 0.55 : 1) * (0.8 + 0.2 * n2(x, y)); };
    else base = (x, y) => edge(Math.hypot(x - H, y - H) / (H - 1), h);
    let fn = base;
    if (nz === '1') { const nn = vnoise(TS, 100, 29); const b0 = fn; fn = (x, y) => { const a = b0(x, y); return a > 0 && a < 0.98 ? a * (0.25 + 0.75 * nn(x, y)) : a; }; }
    if (wt === '1') { const b1 = fn; fn = (x, y) => { const a = b1(x, y); return a * (0.45 + 0.55 * Math.pow(1 - a, 0.6) * 1.6); }; }
    return fn;
  }
  function picMap(key, id) {   // a picture made greyscale (darker = more paint), as Photoshop's Define Brush
    if (waiting.has(key)) return; waiting.add(key);
    const ic = ICONS[id]; if (!ic) return;
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, TS, TS); g.drawImage(img, 0, 0, TS, TS);
      const im = g.getImageData(0, 0, TS, TS), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255, v = (1 - l) * 255; d[i] = d[i + 1] = d[i + 2] = Math.min(255, v * 1.25); d[i + 3] = 255; }
      g.putImageData(im, 0, 0); URL_.set(key, c.toDataURL('image/png')); waiting.delete(key); draw(); if (window.ABD_brushPanel) ABD_brushPanel(); };
    img.onerror = () => waiting.delete(key);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${TS}" height="${TS}">${ic[1]}</svg>`);
  }
  function tipKey(b) { if (b.tip === 'pic') return 'pic:' + b.pic + (b.noise ? '|n' : '') + (b.wet ? '|w' : ''); const h = ['round', 'square', 'star'].includes(b.tip) ? Math.round(b.hard / 5) * 5 : 0; return `${b.tip}|${h}|${b.noise ? 1 : 0}|${b.wet ? 1 : 0}`; }
  function tipURL(key) {
    if (URL_.has(key)) return URL_.get(key);
    if (key.startsWith('pic:')) { const [, rest] = key.split('pic:'), id = rest.split('|')[0]; picMap(key, id); return null; }
    const u = gmap(TS, tipFn(key)); URL_.set(key, u); return u;
  }
  function texURL(id) {
    const k = 'tex:' + id; if (URL_.has(k)) return URL_.get(k); const S2 = 128, a = vnoise(S2, 32, 41), b = vnoise(S2, 64, 43), c = vnoise(S2, 8, 47);
    const fn = id === 'grain' ? (x, y) => 0.25 + 0.75 * b(x, y) * (vnoise(S2, 128, 53)(x, y) * 0.6 + 0.4)
      : id === 'canvas' ? (() => { const w = vnoise(S2, 16, 67); return (x, y) => { const u = x / S2 * 24 + w(x, y) * 1.6, v = y / S2 * 24 + w(y, x) * 1.6, t = (Math.floor(u) + Math.floor(v)) % 2;   // a woven canvas, not quite even
          const f = t ? Math.sin((u % 1) * Math.PI) : Math.sin((v % 1) * Math.PI); return 0.3 + 0.45 * f + 0.3 * b(x, y); }; })()
        : id === 'linen' ? (x, y) => 0.4 + 0.3 * vnoise(S2, 64, 59)(x * 0.12, y) + 0.3 * vnoise(S2, 64, 61)(x, y * 0.12)
          : id === 'rough' ? (x, y) => Math.pow(a(x, y) * 0.5 + c(x, y) * 0.5, 1.6) * 1.5
            : (x, y) => 0.3 + 0.45 * a(x, y) + 0.25 * b(x, y);   // paper
    const u = gmap(S2, fn); URL_.set(k, u); return u;
  }
  const sid = (k) => 'abt-' + k.replace(/[^a-z0-9]/gi, '_');
  // the masks a set of strokes needs (one each, shared by every dab)
  function defs(list) {
    const keys = new Set(), tex = new Set(); let o = '';
    list.forEach((s) => { if (s.k !== 'brush') return; const b = { ...D, ...s.b }; if (!(b.tip === 'pic' && b.own)) keys.add(tipKey(b)); if (b.tex) tex.add(b.texId); });
    keys.forEach((k) => { const u = tipURL(k); if (u) o += `<mask id="${sid(k)}" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1" style="mask-type:luminance"><image href="${u}" width="1" height="1" preserveAspectRatio="none"/></mask>`; });
    tex.forEach((t) => { o += `<pattern id="abx-${t}" patternUnits="userSpaceOnUse" width="32" height="32"><image href="${texURL(t)}" width="32" height="32"/></pattern>`; });
    return o ? `<defs>${o}</defs>` : '';
  }
  // what a control gives at this dab: off = 1, pen pressure, fade (over N dabs, from full to nothing)
  const ctl = (how, pr, i, steps) => (how === 'pen' ? (pr == null ? 1 : Math.max(0.02, pr)) : how === 'fade' ? Math.max(0, 1 - i / Math.max(1, steps)) : 1);

  // ---------------------------------------------------------------- a stroke's dabs, as SVG
  function render(s) {
    const b = { ...D, ...(s.b || {}) }, R = rng(s.seed || 1), q = s.p, P = []; for (let i = 0; i < q.length; i += 3) P.push([q[i], q[i + 1], q[i + 2]]);
    if (!P.length) return '';
    const own = b.tip === 'pic' && b.own, key = tipKey(b), mk = own ? '' : sid(key);
    if (!own && !tipURL(key)) return '';   // a picture tip still being made: drawn when it is ready
    const hsl0 = rgb2hsl(h2r(s.c || '#000'));
    let o = '', idx = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const colour = () => { if (!b.col || !(b.hueJit + b.satJit + b.briJit)) return s.c; const h = (hsl0[0] + (R() - 0.5) * b.hueJit / 100 + 1) % 1, sa = Math.max(0, Math.min(1, hsl0[1] * (1 - R() * b.satJit / 100))),
      l = Math.max(0, Math.min(1, hsl0[2] + (R() - 0.5) * b.briJit / 100)); return r2h(hsl2r([h, sa, l])); };
    function dab(x, y, pr, tx, ty) {
      const n = b.scat ? Math.max(1, Math.round(b.count * (1 - (b.countJit / 100) * R()))) : 1;
      for (let k = 0; k < n; k++) {
        let sz = b.size; if (b.dyn) { sz *= ctl(b.sizeCtl, pr, idx, b.fade); if (b.sizeJit) sz *= 1 - (b.sizeJit / 100) * R(); sz = Math.max(sz, b.size * b.sizeMin / 100 * (b.sizeCtl === 'fade' ? 0 : 1)); }
        const ang = b.angle + (b.dyn ? (R() - 0.5) * 360 * b.angleJit / 100 : 0);
        const rn = Math.max(0.03, (b.round / 100) * (b.dyn ? 1 - (b.roundJit / 100) * R() * 0.9 : 1));
        let X = x, Y = y;
        if (b.scat && b.scatter) { const d = (R() - 0.5) * 2 * b.scatter / 100 * b.size; X += -ty * d; Y += tx * d; if (b.both) { const e = (R() - 0.5) * 2 * b.scatter / 100 * b.size; X += tx * e; Y += ty * e; } }
        const c = colour();
        let op = 1; if (b.tr) { op = (b.flow / 100) * (1 - (b.flowJit / 100) * R()) * ctl(b.flowCtl, pr, idx, b.fade) * (1 - (b.opJit / 100) * R()) * ctl(b.opCtl, pr, idx, b.fade); }
        op = Math.max(0, Math.min(1, op)); if (op <= 0.003 || sz <= 0.02) continue;
        const ops = op < 1 ? ` opacity="${op.toFixed(3)}"` : '', fx = b.flipX ? -1 : 1, fy = b.flipY ? -1 : 1, w = sz, h = sz * (b.tip === 'pic' ? 1 : rn);
        minX = Math.min(minX, X - sz); minY = Math.min(minY, Y - sz); maxX = Math.max(maxX, X + sz); maxY = Math.max(maxY, Y + sz);
        if (own) { if (typeof iconAt === 'function' && ICONS[b.pic]) o += `<g${ops}${fx < 0 || fy < 0 ? ` transform="translate(${f1(X)} ${f1(Y)}) scale(${fx} ${fy}) translate(${f1(-X)} ${f1(-Y)})"` : ''}>${iconAt(b.pic, X, Y, sz, f1(ang))}</g>`; continue; }
        o += `<rect x="-0.5" y="-0.5" width="1" height="1" fill="${c}" mask="url(#${mk})"${ops} transform="translate(${f1(X)} ${f1(Y)}) rotate(${f1(ang)}) scale(${f3(w * fx)} ${f3(h * fy)})"/>`;
      }
      idx++;
    }
    const step = Math.max(0.25, b.size * b.spacing / 100);
    if (P.length === 1) dab(P[0][0], P[0][1], P[0][2], 1, 0);
    else { let need = 0;
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
        if (!L) { if (b.build) dab(a[0], a[1], a[2], 1, 0); continue; }   // Build-up: held still, the paint keeps coming
        const tx = dx / L, ty = dy / L;
        while (need <= L) { const t = need / L, pr = a[2] == null ? null : a[2] + ((c[2] == null ? a[2] : c[2]) - a[2]) * t; dab(a[0] + dx * t, a[1] + dy * t, pr, tx, ty); need += step; }
        need -= L; } }
    if (!o) return '';
    const gop = b.tr && b.opacity < 100 ? ` opacity="${(b.opacity / 100).toFixed(2)}"` : '';
    if (b.tex && isFinite(minX)) {   // Texture: the paper's greyscale over the whole stroke (depth = how much it shows)
      const id = 'abm-' + String(s.id).replace(/[^a-z0-9]/gi, '_'), k = b.texScale / 100, inv = b.texInv ? ' style="filter:invert(1)"' : '';
      const m = `<mask id="${id}" maskUnits="userSpaceOnUse" x="${f1(minX)}" y="${f1(minY)}" width="${f1(maxX - minX)}" height="${f1(maxY - minY)}" style="mask-type:luminance">` +
        `<rect x="${f1(minX)}" y="${f1(minY)}" width="${f1(maxX - minX)}" height="${f1(maxY - minY)}" fill="#fff"/>` +
        `<g transform="scale(${k})"${inv}><rect x="${f1(minX / k)}" y="${f1(minY / k)}" width="${f1((maxX - minX) / k)}" height="${f1((maxY - minY) / k)}" fill="url(#abx-${b.texId})" opacity="${(b.texDepth / 100).toFixed(2)}"/></g></mask>`;
      return `<g${gop}><defs>${m}</defs><g mask="url(#${id})">${o}</g></g>`;
    }
    return `<g${gop}>${o}</g>`;
  }
  const reach = (b) => b.size * (1 + (b.scat ? b.scatter / 100 * (b.both ? 2 : 1) : 0));
  const h2r = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const r2h = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hsl2r([h, s, l]) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }

  // ---------------------------------------------------------------- painting with the brush
  function down(e, p, L) {
    const g = ABD_ink.liveEl('g'); if (!g) return;
    const b = { ...O.cur }, s = { id: Math.random().toString(36).slice(2, 9), k: 'brush', c: O.c, w: reach(b), b, seed: (Math.random() * 2 ** 31) | 0, L: L || '', p: [] };
    const press = (ev) => (ev.pointerType === 'pen' ? +ev.pressure.toFixed(2) : null);
    let cx = p.x, cy = p.y, lastPr = press(e); s.p.push(f1(cx), f1(cy), lastPr);
    const lag = b.sm ? 1 - Math.min(0.92, (b.smooth / 100) * 0.92) : 1;
    let rq = 0; const paint = () => { rq = 0; g.innerHTML = defs([s]) + render(s); };
    paint();
    const mv = (ev) => { (ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev]).forEach((ce) => { const q = toPage(ce); cx += (q.x - cx) * lag; cy += (q.y - cy) * lag; lastPr = press(ce);
      const n = s.p.length; if (Math.hypot(cx - s.p[n - 3], cy - s.p[n - 2]) * q.k < 1) return; s.p.push(f1(cx), f1(cy), lastPr); }); if (!rq) rq = requestAnimationFrame(paint); };
    const bt = b.build ? setInterval(() => { const n = s.p.length; s.p.push(s.p[n - 3], s.p[n - 2], lastPr); if (!rq) rq = requestAnimationFrame(paint); }, 60) : 0;
    const up = (ev) => { clearInterval(bt); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cancelAnimationFrame(rq);
      const q = toPage(ev); if (lag < 1 && Math.hypot(q.x - cx, q.y - cy) * q.k > 1) s.p.push(f1(q.x), f1(q.y), press(ev));
      ABD_ink.add(s); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------------------------------------------------------------- the panels: Brushes (the presets) and Brush Settings
  const pBr = document.getElementById('p-brushes'), pSet = document.getElementById('p-bset');
  if (!pBr || !pSet) { window.ABD_brush = { render, defs, down }; return; }
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat(9).forEach((c) => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  document.head.append(E('style', {}, `#p-brushes,#p-bset{font:12px system-ui;padding:0;display:flex;flex-direction:column;gap:6px;min-height:100%;height:100%;box-sizing:border-box}
    .abr-top{display:flex;gap:6px;align-items:center}.abr-chip{width:26px;height:26px;border-radius:5px;border:1px solid #9aa3b5;cursor:pointer;flex:none;box-shadow:inset 0 0 0 2px #fff}
    .abr-nm{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.abr-nm i{font-style:normal;color:#c026d3}
    .abr-sb{font:11px system-ui;padding:2px 7px;border:1px solid #c8cfdc;border-radius:5px;background:#fff;cursor:pointer}.abr-sb:hover{border-color:#c026d3;background:#fdf4ff}.abr-sb.on{border-color:#c026d3;background:#fae8ff}
    .abr-size{display:grid;grid-template-columns:34px 1fr 46px;gap:5px;align-items:center}.abr-size input[type=range]{accent-color:#c026d3}.abr-size input[type=number]{width:46px;font:11px system-ui;padding:1px 3px;border:1px solid #c8cfdc;border-radius:4px}
    .abr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:3px;overflow:auto;min-height:150px;flex:1 0 150px;border:1px solid #d7dbe4;border-radius:5px;padding:4px;background:#fff;align-content:start}
    .abr-grid button{border:1px solid transparent;border-radius:4px;background:#fff;cursor:pointer;padding:2px;display:flex;flex-direction:column;align-items:center;gap:1px;font:9.5px system-ui;color:#5b6478;min-width:0}
    .abr-grid button:hover{border-color:#e9b8f2}.abr-grid button.on{border-color:#c026d3;background:#fdf4ff;color:#86198f}
    .abr-grid .tp{width:42px;height:42px;display:flex;align-items:center;justify-content:center}.abr-grid .tp img,.abr-grid .tp svg{max-width:40px;max-height:40px;display:block}
    .abr-grid .sz{font-variant-numeric:tabular-nums}.abr-grid .lb{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .abr-grid.strokes{grid-template-columns:1fr}.abr-grid.strokes button{flex-direction:row;justify-content:flex-start;gap:6px}.abr-grid.strokes .sv{flex:1;height:30px;min-width:0}.abr-grid.strokes .sv svg{width:100%;height:100%;display:block}
    .abr-body{display:grid;grid-template-columns:118px 1fr;gap:6px;min-height:250px;flex:1 0 auto}
    .abr-secs{display:flex;flex-direction:column;align-self:start;border:1px solid #d7dbe4;border-radius:5px;background:#fff;padding:2px;overflow:auto}
    .abr-sec{display:flex;align-items:center;gap:4px;padding:3px 4px;border-radius:3px;cursor:pointer;font-size:11.5px;user-select:none;color:#3b4150;white-space:nowrap}
    .abr-sec:hover{background:#f6f0fc}.abr-sec.on{background:#c026d3;color:#fff}.abr-sec input{margin:0;accent-color:#c026d3}.abr-sec .sp{width:13px;flex:none}.abr-sec.hd{font-weight:700}
    .abr-ctl{display:flex;flex-direction:column;gap:5px;min-width:0;overflow-x:hidden;overflow-y:auto}
    .abr-rw{display:grid;grid-template-columns:1fr 42px;gap:0 4px;align-items:center}.abr-rw>span{grid-column:1/3;color:#5b6478;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .abr-rw input[type=range]{width:100%;min-width:0;accent-color:#c026d3}.abr-rw input[type=number]{width:42px;padding:1px 2px;border:1px solid #c8cfdc;border-radius:4px;font:11px system-ui}
    .abr-ck{display:flex;gap:5px;align-items:center;font-size:11px;color:#3b4150;flex-wrap:wrap}.abr-ck input{margin:0;accent-color:#c026d3}.abr-ck select{font:11px system-ui}
    .abr-tips{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:2px;border:1px solid #d7dbe4;border-radius:5px;background:#fff;padding:3px;max-height:86px;overflow:auto}
    .abr-tips button{border:1px solid transparent;border-radius:3px;background:#fff;cursor:pointer;padding:1px;aspect-ratio:1;display:flex;align-items:center;justify-content:center}.abr-tips button.on{border-color:#c026d3;background:#fdf4ff}
    .abr-tips img{width:100%;height:100%;display:block}.abr-off{opacity:.45;pointer-events:none}
    .abr-ar{display:flex;gap:8px;align-items:center}.abr-ar svg{flex:none;cursor:grab;touch-action:none}
    .abr-pv{border:1px solid #d7dbe4;border-radius:5px;background:#fff;height:70px;flex:none}.abr-pv svg{width:100%;height:100%;display:block}
    .abr-save{display:flex;gap:4px;flex:1}.abr-save input{flex:1;min-width:0;font:12px system-ui;padding:2px 5px;border:1px solid #c8cfdc;border-radius:4px}`));
  // a tip as Photoshop shows it: dark paint on white (the map turned round)
  const tipImg = (set) => { if (set.tip === 'pic' && set.own) { const d = E('span'); d.innerHTML = `<svg viewBox="0 0 24 24" width="38" height="38">${ICONS[set.pic] ? ICONS[set.pic][1] : ''}</svg>`; return d.firstChild; }
    const u = tipURL(tipKey(set)); const im = E('img', { alt: '', style: 'filter:invert(1)' }); if (u) im.src = u; else im.style.opacity = '.2';
    if (set.round < 100 || set.angle) im.style.transform = `rotate(${set.angle}deg) scaleY(${set.tip === 'pic' ? 1 : set.round / 100})`; return im; };
  const curve = (W, H, n = 48) => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n; a.push(f1(8 + t * (W - 16)), f1(H / 2 + Math.sin(t * Math.PI * 2) * H * 0.26), +(0.25 + 0.75 * Math.sin(t * Math.PI)).toFixed(2)); } return a; };
  const sample = (set, W, H, k) => { const s = { id: 'pv' + k, k: 'brush', c: O.c, b: { ...set, size: Math.min(set.size, H * 0.42), build: false }, seed: 7, p: curve(W, H) };
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${defs([s])}${render(s)}</svg>`; };
  const isMod = () => { const p = all().find((x) => x.name === O.name); return !p || JSON.stringify(setOf(p)) !== JSON.stringify({ ...D, ...O.cur }); };
  let saving = false, rqP = 0;
  const later = () => { if (!rqP) rqP = requestAnimationFrame(() => { rqP = 0; paintTop(); paintPv(); paintGridOn(); }); };
  function setK(k, v, full) { O.cur[k] = v; keep(); if (full) paintAll(); else later(); }
  function rowR(label, k, min, max, step, tip, unit) {
    const r = E('input', { type: 'range', min, max, step, value: O.cur[k], title: tip }), n = E('input', { type: 'number', min, max, step, value: O.cur[k], title: tip + (unit ? ` (${unit})` : '') });
    r.oninput = () => { n.value = r.value; setK(k, +r.value); }; n.onchange = () => { const v = Math.max(+min, Math.min(+max, +n.value || 0)); n.value = r.value = v; setK(k, v); };
    n.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); };
    return E('label', { class: 'abr-rw', title: tip }, E('span', {}, label), r, n);
  }
  const chk = (label, k, tip, full) => E('label', { class: 'abr-ck', title: tip }, E('input', { type: 'checkbox', checked: !!O.cur[k], onchange: (e) => setK(k, e.target.checked, full !== false) }), label);
  const ctlSel = (label, k, tip) => E('label', { class: 'abr-ck', title: tip }, label, E('select', { onchange: (e) => setK(k, e.target.value, true) },
    ...[['off', 'Off'], ['pen', 'Pen pressure'], ['fade', 'Fade']].map(([v, l]) => E('option', { value: v, selected: O.cur[k] === v }, l))));
  const chip = () => { const c = E('button', { type: 'button', class: 'abr-chip', title: 'The brush colour (the Craft colour tool)', style: `background:${O.c}`, onclick: async () => {
    if (!window.CraftColorTool) return; const r = await CraftColorTool.open({ anchor: c, value: O.c, alpha: false, remember: true }); if (r && r.hex) { O.c = r.hex; keep(); paintAll(); } } }); return c; };
  // --- Brushes: the presets (tips with their sizes, or brush strokes), the size, save / delete
  const bTop = E('div'), bSize = E('div'), bGrid = E('div'), sTop = E('div'), sSecs = E('div', { class: 'abr-secs' }), sCtl = E('div', { class: 'abr-ctl' }), sPv = E('div', { class: 'abr-pv', title: 'How the brush paints (pen pressure from light to heavy and back)' });
  function paintTop() {
    const own = all().find((x) => x.name === O.name && x.mine);
    const nm = E('div', { class: 'abr-nm', title: 'The brush in use' }, O.name, isMod() ? E('i', { title: 'Changed from the preset' }, ' •') : null);
    let row;
    if (saving) { const inp = E('input', { type: 'text', value: isMod() ? O.name + ' 2' : O.name + ' copy', title: 'A name for your brush', onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') ok.click(); if (e.key === 'Escape') { saving = false; paintTop(); } } });
      const ok = E('button', { type: 'button', class: 'abr-sb', onclick: () => { const n2 = inp.value.trim(); if (!n2) return; O.mine = O.mine.filter((x) => x.name !== n2); O.mine.push({ name: n2, ...setOf(O.cur) }); O.name = n2; saving = false; keep(); paintAll(); } }, 'Save');
      row = [chip(), E('div', { class: 'abr-save' }, inp, ok)]; setTimeout(() => { inp.focus(); inp.select(); }); }
    else { row = [chip(), nm, E('button', { type: 'button', class: 'abr-sb', title: 'New brush preset from these settings', onclick: () => { saving = true; paintTop(); } }, '＋')];
      if (own) row.push(E('button', { type: 'button', class: 'abr-sb', title: 'Delete this brush of yours', onclick: () => { const go = () => { O.mine = O.mine.filter((x) => x.name !== O.name); O.name = PRE[0].name; O.cur = setOf(PRE[0]); keep(); paintAll(); }; if (window.ABD_ask) ABD_ask(`the brush “${O.name}”`, go); else go(); } }, '🗑'));
      else if (isMod()) row.push(E('button', { type: 'button', class: 'abr-sb', title: 'Back to the preset’s own settings', onclick: () => { const p = all().find((x) => x.name === O.name); if (p) { O.cur = setOf(p); keep(); paintAll(); } } }, '↺')); }
    bTop.replaceChildren(E('div', { class: 'abr-top' }, ...row));
    sTop.replaceChildren(E('div', { class: 'abr-top' }, chip(), E('div', { class: 'abr-nm', title: 'The brush in use (presets: the Brushes tab)' }, O.name, isMod() ? E('i', { title: 'Changed from the preset' }, ' •') : null)));
  }
  function paintSize() {
    const r = E('input', { type: 'range', min: '0.5', max: '300', step: '0.5', value: O.cur.size, title: 'The brush size' }), n = E('input', { type: 'number', min: '0.5', max: '300', step: '0.5', value: O.cur.size, title: 'The brush size (page units: 96 = an inch)' });
    r.oninput = () => { n.value = r.value; setK('size', +r.value); }; n.onchange = () => { r.value = n.value; setK('size', +n.value); }; n.onkeydown = (e) => e.stopPropagation();
    const v1 = E('button', { type: 'button', class: 'abr-sb' + (O.tab === 'grid' ? ' on' : ''), title: 'Show the tips with their sizes', onclick: () => { O.tab = 'grid'; keep(); paintSize(); paintGrid(); } }, '▦');
    const v2 = E('button', { type: 'button', class: 'abr-sb' + (O.tab === 'strokes' ? ' on' : ''), title: 'Show brush strokes', onclick: () => { O.tab = 'strokes'; keep(); paintSize(); paintGrid(); } }, '〰');
    bSize.replaceChildren(E('div', { class: 'abr-size' }, E('span', {}, 'Size'), r, n), E('div', { style: 'display:flex;gap:4px;justify-content:flex-end' }, v1, v2));
  }
  function paintGrid() {
    bGrid.className = 'abr-grid' + (O.tab === 'strokes' ? ' strokes' : '');
    bGrid.replaceChildren(...all().map((p, i) => { const set = setOf(p), b = E('button', { type: 'button', 'data-n': p.name, class: p.name === O.name ? 'on' : null, title: p.name + (p.mine ? ' (yours)' : '') + ` · size ${set.size}`,
      onclick: () => { O.name = p.name; O.cur = setOf(p); keep(); paintAll(); ABD_ink.setTool('brush'); } });
      if (O.tab === 'strokes') { const sv = E('span', { class: 'sv' }); sv.innerHTML = sample(set, 200, 30, 'g' + i); b.append(E('span', { class: 'tp', style: 'width:30px;height:30px' }, tipImg(set)), sv, E('span', { class: 'lb', style: 'width:70px;text-align:left' }, p.name)); }
      else b.append(E('span', { class: 'tp' }, tipImg(set)), E('span', { class: 'sz' }, String(set.size)), E('span', { class: 'lb' }, p.name));
      return b; }));
  }
  const paintGridOn = () => bGrid.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.n === O.name));
  // --- Brush Settings: the sections on the left (ticks turn them on), their settings on the right, the preview at the bottom
  const SECS = [['tip', 'Brush Tip Shape', null], ['dyn', 'Shape Dynamics', 'dyn'], ['scat', 'Scattering', 'scat'], ['tex', 'Texture', 'tex'], ['col', 'Colour Dynamics', 'col'],
    ['tr', 'Transfer', 'tr'], ['noise', 'Noise', 'noise'], ['wet', 'Wet Edges', 'wet'], ['build', 'Build-up', 'build'], ['sm', 'Smoothing', 'sm']];
  const TIPS_ON = { noise: 'Adds grain to the soft parts of the tip', wet: 'More paint at the edge of each dab, like watercolour', build: 'Airbrush: paint keeps coming while you hold still', sm: 'The line follows your hand more slowly and smoothly' };
  function paintSecs() {
    sSecs.replaceChildren(...SECS.map(([k, l, flag]) => E('div', { class: 'abr-sec' + (O.sec === k ? ' on' : '') + (flag ? '' : ' hd'), title: TIPS_ON[k] || l, onclick: (e) => { if (e.target.tagName === 'INPUT') return; O.sec = k; keep(); paintSecs(); paintCtl(); } },
      flag ? E('input', { type: 'checkbox', checked: !!O.cur[flag], title: 'On or off', onchange: (e) => { O.sec = k; setK(flag, e.target.checked, true); } }) : E('span', { class: 'sp' }), l)));
  }
  function angleRound() {   // Photoshop's little circle: drag the arrow to turn the tip; the ellipse shows the roundness
    const C = O.cur, sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('width', 58); sv.setAttribute('height', 58); sv.setAttribute('viewBox', '-30 -30 60 60');
    const paintA = () => { const a = -C.angle * Math.PI / 180; sv.innerHTML = `<circle r="27" fill="#fff" stroke="#9aa3b5"/><ellipse rx="26" ry="${Math.max(1, 26 * C.round / 100)}" transform="rotate(${-C.angle})" fill="#e9d5ff" stroke="#86198f"/>` +
      `<line x1="0" y1="0" x2="${27 * Math.cos(a)}" y2="${27 * Math.sin(a)}" stroke="#86198f" stroke-width="1.5"/><circle cx="${27 * Math.cos(a)}" cy="${27 * Math.sin(a)}" r="3" fill="#86198f"/>`; };
    paintA();
    sv.addEventListener('pointerdown', (e) => { e.preventDefault(); const go = (ev) => { const r = sv.getBoundingClientRect(), a = Math.atan2(ev.clientY - r.top - r.height / 2, ev.clientX - r.left - r.width / 2);
      C.angle = Math.round(-a * 180 / Math.PI); keep(); paintA(); const n = sCtl.querySelector('[data-k=angle]'); if (n) n.value = C.angle; sCtl.querySelectorAll('.abr-rw input').forEach((i) => { if (i.closest('label').title.startsWith('The tip turned')) i.value = C.angle; }); later(); };
      go(e); const up = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', up); }; addEventListener('pointermove', go); addEventListener('pointerup', up); });
    sv.title = 'Drag to turn the tip'; return sv;
  }
  function paintCtl() {
    const C = O.cur, k = O.sec, wrap = (flag, ...rows) => E('div', { class: 'abr-ctl' + (flag && !C[flag] ? ' abr-off' : '') }, ...rows);
    let el;
    if (k === 'tip') {
      const tips = E('div', { class: 'abr-tips', title: 'The tip: white paints, grey paints part, black none (shown here turned round: dark = paint)' },
        ...TIPS.filter(([t]) => t !== 'pic').map(([t, l]) => { const b = E('button', { type: 'button', class: C.tip === t ? 'on' : null, title: l, onclick: () => setK('tip', t, true) }); b.append(tipImg({ ...C, tip: t, angle: 0, round: 100 })); return b; }),
        (() => { const b = E('button', { type: 'button', class: C.tip === 'pic' ? 'on' : null, title: 'A picture as the tip', onclick: () => setK('tip', 'pic', true) }); b.append(tipImg({ ...C, tip: 'pic', angle: 0, round: 100 })); return b; })());
      const names = Object.keys(ICONS).sort((a, b) => ICONS[a][0].localeCompare(ICONS[b][0]));
      const pic = C.tip === 'pic' ? E('div', { class: 'abr-ck' }, E('select', { title: 'Which picture is the tip', style: 'max-width:130px', onchange: (e) => setK('pic', e.target.value, true) }, ...names.map((n) => E('option', { value: n, selected: C.pic === n }, ICONS[n][0]))),
        E('label', { class: 'abr-ck', title: 'Keep the picture’s own colours (off: greyscale, painted in the brush colour, like Photoshop)' }, E('input', { type: 'checkbox', checked: !!C.own, onchange: (e) => setK('own', e.target.checked, true) }), 'Own colours')) : null;
      el = wrap(null, tips, pic, rowR('Size', 'size', 0.5, 300, 0.5, 'How big the tip is', 'page units: 96 = an inch'),
        E('div', { class: 'abr-ck' }, chk('Flip X', 'flipX', 'Mirror the tip across'), chk('Flip Y', 'flipY', 'Mirror the tip up and down')),
        E('div', { class: 'abr-ar' }, angleRound(), E('div', { style: 'flex:1;display:flex;flex-direction:column;gap:4px' }, rowR('Angle', 'angle', -180, 180, 1, 'The tip turned: 0 = straight', '°'), C.tip === 'pic' ? null : rowR('Roundness', 'round', 3, 100, 1, '100 = round, lower = flatter', '%'))),
        ['round', 'square', 'star'].includes(C.tip) ? rowR('Hardness', 'hard', 0, 100, 1, 'How sharp its edge is: 100 = hard, 0 = soft all the way', '%') : null,
        rowR('Spacing', 'spacing', 1, 1000, 1, 'The gap between dabs, % of the size (low = a smooth line, high = separate dabs)', '%'));
    } else if (k === 'dyn') el = wrap('dyn', rowR('Size jitter', 'sizeJit', 0, 100, 1, 'Each dab a random size smaller, up to this %'), ctlSel('Control', 'sizeCtl', 'What else sets the size: pen pressure, or fade (smaller to nothing over the steps below)'),
      C.sizeCtl === 'fade' ? rowR('Fade steps', 'fade', 1, 400, 1, 'Fade: how many dabs from full size to nothing') : null,
      rowR('Minimum', 'sizeMin', 0, 100, 1, 'No dab smaller than this % of the size'), rowR('Angle jitter', 'angleJit', 0, 100, 1, 'Each dab turned at random: 100 = all the way round'),
      rowR('Round jitter', 'roundJit', 0, 100, 1, 'Each dab a random amount flatter'));
    else if (k === 'scat') el = wrap('scat', rowR('Scatter', 'scatter', 0, 1000, 5, 'How far dabs land off the line, % of the size'), chk('Both axes', 'both', 'Scattered along the line as well as across it'),
      rowR('Count', 'count', 1, 16, 1, 'Dabs at each step'), rowR('Count jitter', 'countJit', 0, 100, 1, 'Fewer dabs at random, up to this %'));
    else if (k === 'tex') { const tx = E('div', { class: 'abr-tips', title: 'The paper pattern (greyscale) over the stroke' }, ...TEX.map(([t, l]) => { const b = E('button', { type: 'button', class: C.texId === t ? 'on' : null, title: l, onclick: () => setK('texId', t, true) }); b.append(E('img', { src: texURL(t), alt: l })); return b; }));
      el = wrap('tex', tx, rowR('Scale', 'texScale', 10, 400, 5, 'How big the pattern is', '%'), rowR('Depth', 'texDepth', 0, 100, 1, 'How much the pattern shows in the paint', '%'), chk('Invert', 'texInv', 'The pattern’s light and dark the other way round')); }
    else if (k === 'col') el = wrap('col', rowR('Hue', 'hueJit', 0, 100, 1, 'Each dab’s hue changed at random (100 = any colour)'), rowR('Saturation', 'satJit', 0, 100, 1, 'Each dab a little greyer at random'),
      rowR('Brightness', 'briJit', 0, 100, 1, 'Each dab a little lighter or darker at random'));
    else if (k === 'tr') el = wrap('tr', rowR('Opacity', 'opacity', 0, 100, 1, 'The whole stroke: how much shows (dabs never build up past it)', '%'), rowR('Op. jitter', 'opJit', 0, 100, 1, 'Each dab a random amount fainter'), ctlSel('Control', 'opCtl', 'What else sets the opacity'),
      rowR('Flow', 'flow', 1, 100, 1, 'Each dab: how much paint (low = builds up slowly where dabs overlap)', '%'), rowR('Flow jitter', 'flowJit', 0, 100, 1, 'Each dab a random amount less paint'), ctlSel('Control', 'flowCtl', 'What else sets the flow'),
      C.opCtl === 'fade' || C.flowCtl === 'fade' ? rowR('Fade steps', 'fade', 1, 400, 1, 'Fade: how many dabs from full to nothing') : null);
    else if (k === 'sm') el = wrap('sm', rowR('Smoothing', 'smooth', 0, 100, 1, 'The line follows your hand more slowly and smoothly: 0 = exactly where you move', '%'));
    else el = wrap(k, E('div', { class: 'abr-ck', style: 'color:#5b6478' }, TIPS_ON[k] + '. Tick it on the left.'));
    sCtl.replaceChildren(el);
  }
  function paintPv() { sPv.innerHTML = sample({ ...D, ...O.cur }, 300, 70, 'main'); }
  function paintAll() { paintTop(); paintSize(); paintGrid(); paintSecs(); paintCtl(); paintPv(); }
  pBr.replaceChildren(bTop, bSize, bGrid);
  pSet.replaceChildren(sTop, E('div', { class: 'abr-body' }, sSecs, sCtl), sPv);
  window.ABD_brushPanel = () => { paintGrid(); paintCtl(); paintPv(); };
  paintAll();

  // ---------------------------------------------------------------- commands
  ABD.icons.brush = 'M14 4l6 6-7 7-6-6zM7 11l-2 2c-2 2-2 5-1 7 2 1 5 1 7-1l2-2';
  const bp = () => window.ABD_panels && ABD_panels.list().find((x) => x.id === 'brush');
  ABD.addCmd('ink.brush', { l: 'Brush', i: 'brush', key: 'B', tip: 'Paint with the brush from the Brushes panel (greyscale tips: chalk, charcoal, bristles, watercolour, pictures…)', run: () => { ABD_ink.setTool('brush'); if (window.ABD_panels) ABD_panels.open('brush', true); }, on: () => ABD_ink.tool === 'brush' });
  ABD.addCmd('pn.brush', { l: 'Brushes', i: 'brush', tip: 'Show or hide the Brushes panel (Brushes and Brush Settings, like Photoshop)', run: () => { const p = bp(); if (p) ABD_panels.open('brush', !p.open); }, on: () => { const p = bp(); return !!(p && p.open); } });
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === 'b' || e.key === 'B') { e.preventDefault(); ABD.run('ink.brush'); }
    else if (ABD_ink.tool === 'brush' && (e.key === '[' || e.key === ']')) { e.preventDefault(); const s = O.cur.size, d = s < 10 ? 1 : s < 50 ? 5 : 10; setK('size', Math.max(0.5, Math.min(300, e.key === ']' ? s + d : s - d)), true); } });   // [ ] smaller, bigger (as in Photoshop)
  // the command layer (the same as the panel, for scripts and Claude): ABD_brush.use('Chalk'), .change({ size: 30 }), .colour = '#aa0000'
  window.ABD_brush = { render, defs, down, get set() { return { ...O.cur }; }, get colour() { return O.c; }, set colour(v) { O.c = v; keep(); paintAll(); },
    presets: () => all().map((p) => p.name), preset: (n) => { const p = all().find((x) => x.name === n); return p ? setOf(p) : null; },
    use: (n) => { const p = all().find((x) => x.name === n); if (!p) return false; O.name = p.name; O.cur = setOf(p); keep(); paintAll(); ABD_ink.setTool('brush'); return true; },
    change: (o) => { Object.assign(O.cur, o); keep(); paintAll(); return { ...O.cur }; } };
  ABD.repaint(); draw();
})();
