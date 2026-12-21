/* ABDCraft shape plugins: office and computer objects, the things documents, FlowCraft diagrams and Word-style apps use.
   Document (file types PDF, DOC, XLS…, contents, corners, stacks), Folder, Calendar, Computer (monitor, laptop, tower,
   all-in-one, tablet, phone, retro) and Computer parts (keyboard, mouse, chip, memory, drives, cards, printer, router,
   server, database, cloud). Letters are drawn with a small line font of our own (no font needed, the SVG looks the same everywhere).
   Every choice is a slider with 0 = by the seed, so Generate gives variety and the Shape maker can pin any of it. */
(function () {
  'use strict';
  if (!window.ABD_geo || !ABD_geo.addShape) return;
  const { r2, P, poly, circ, dk } = ABD_geo.lib;
  const hx = (c) => { const h = String(c).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.length === 3 ? h[i / 2] + h[i / 2] : h.slice(i, i + 2), 16) || 0); };
  const mixC = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lt = (c, t) => mixC(c, '#ffffff', t);
  const rr = (x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); return `M${P(x + r, y)}L${P(x + w - r, y)}Q${P(x + w, y)} ${P(x + w, y + r)}L${P(x + w, y + h - r)}Q${P(x + w, y + h)} ${P(x + w - r, y + h)}L${P(x + r, y + h)}Q${P(x, y + h)} ${P(x, y + h - r)}L${P(x, y + r)}Q${P(x, y)} ${P(x + r, y)}Z`; };
  const ell = (cx, cy, rx, ry) => `M${P(cx - rx, cy)}A${r2(rx)} ${r2(ry)} 0 1 0 ${P(cx + rx, cy)}A${r2(rx)} ${r2(ry)} 0 1 0 ${P(cx - rx, cy)}Z`;
  const pick = (v, n, rs) => v || 1 + Math.floor(rs() * n);
  const by = (o, k) => (o[k] ? 'slider' : 'by the seed');
  const T0 = (cx, cy, s, a) => `translate(${r2(cx)} ${r2(cy)}) rotate(${r2(a || 0)})`;

  // ---------------------------------------------------------------- the line font: each letter on a 4 × 6 grid, strokes split by |
  const GL = { A: '0 6 0 2 2 0 4 2 4 6|0 4 4 4', B: '0 0 0 6 3 6 4 5 4 4 3 3 0 3|0 0 3 0 4 1 4 2 3 3', C: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5', D: '0 0 0 6 2 6 4 4 4 2 2 0 0 0',
    E: '4 0 0 0 0 6 4 6|0 3 3 3', F: '4 0 0 0 0 6|0 3 3 3', G: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5 4 3 2 3', H: '0 0 0 6|4 0 4 6|0 3 4 3', I: '1 0 3 0|2 0 2 6|1 6 3 6',
    J: '4 0 4 5 3 6 1 6 0 5', K: '0 0 0 6|4 0 0 4|1 3 4 6', L: '0 0 0 6 4 6', M: '0 6 0 0 2 3 4 0 4 6', N: '0 6 0 0 4 6 4 0', O: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0',
    P: '0 6 0 0 3 0 4 1 4 2 3 3 0 3', Q: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0|2 4 4 6', R: '0 6 0 0 3 0 4 1 4 2 3 3 0 3|2 3 4 6', S: '4 1 3 0 1 0 0 1 0 2 1 3 3 3 4 4 4 5 3 6 1 6 0 5',
    T: '0 0 4 0|2 0 2 6', U: '0 0 0 5 1 6 3 6 4 5 4 0', V: '0 0 2 6 4 0', W: '0 0 1 6 2 3 3 6 4 0', X: '0 0 4 6|4 0 0 6', Y: '0 0 2 3 4 0|2 3 2 6', Z: '0 0 4 0 0 6 4 6',
    0: '1 0 3 0 4 1 4 5 3 6 1 6 0 5 0 1 1 0', 1: '1 1 2 0 2 6|1 6 3 6', 2: '0 1 1 0 3 0 4 1 4 2 0 6 4 6', 3: '0 1 1 0 3 0 4 1 4 2 3 3 1 3|3 3 4 4 4 5 3 6 1 6 0 5', 4: '3 6 3 0 0 4 4 4',
    5: '4 0 0 0 0 3 3 3 4 4 4 5 3 6 1 6 0 5', 6: '4 1 3 0 1 0 0 1 0 5 1 6 3 6 4 5 4 4 3 3 0 3', 7: '0 0 4 0 1 6', 8: '1 3 0 2 0 1 1 0 3 0 4 1 4 2 3 3 1 3 0 4 0 5 1 6 3 6 4 5 4 4 3 3',
    9: '4 3 1 3 0 2 0 1 1 0 3 0 4 1 4 5 3 6 1 6', '-': '0 3 4 3', '/': '0 6 4 0', '<': '4 0 0 3 4 6', '>': '0 0 4 3 0 6', '.': '2 6 2 6' };
  function txt(str, cx, cy, h) { const sc = h / 6, adv = 5.5 * sc, W = String(str).length * adv - 1.5 * sc; let x0 = cx - W / 2, d = ''; const y0 = cy - h / 2;
    for (const ch of String(str).toUpperCase()) { const g = GL[ch]; if (g) g.split('|').forEach((st) => { const n = st.trim().split(/\s+/).map(Number); for (let i = 0; i < n.length; i += 2) d += (i ? 'L' : 'M') + P(x0 + n[i] * sc, y0 + n[i + 1] * sc); }); x0 += adv; }
    return d; }
  const write = (x, str, cx, cy, h, c, onFill) => { const d = txt(str, cx, cy, h); return d ? (onFill ? x.L2 : x.L)(d, c, Math.max(0.8, h * 0.17)) : ''; };

  // ---------------------------------------------------------------- small symbols (folder emblems, file contents, screens): { f: filled, l: lines }
  const heartD = (cx, cy, s) => { const q = (a, b) => P(cx + a * s, cy + b * s); return `M${q(0, -0.45)}C${q(-0.15, -0.88)} ${q(-1, -0.95)} ${q(-1, -0.25)}C${q(-1, 0.25)} ${q(-0.45, 0.55)} ${q(0, 0.95)}C${q(0.45, 0.55)} ${q(1, 0.25)} ${q(1, -0.25)}C${q(1, -0.95)} ${q(0.15, -0.88)} ${q(0, -0.45)}Z`; };
  const starD = (cx, cy, s) => poly(Array.from({ length: 10 }, (_, i) => [cx + Math.cos(-Math.PI / 2 + i * Math.PI / 5) * (i % 2 ? s * 0.45 : s), cy + 0.08 * s + Math.sin(-Math.PI / 2 + i * Math.PI / 5) * (i % 2 ? s * 0.45 : s)]), true);
  const SYM = {
    star: (cx, cy, s) => ({ f: starD(cx, cy, s) }),
    heart: (cx, cy, s) => ({ f: heartD(cx, cy, s * 0.9) }),
    lock: (cx, cy, s) => ({ f: rr(cx - s * 0.7, cy - s * 0.1, s * 1.4, s * 1.05, s * 0.18), l: `M${P(cx - s * 0.42, cy - s * 0.1)}L${P(cx - s * 0.42, cy - s * 0.45)}A${r2(s * 0.42)} ${r2(s * 0.42)} 0 0 1 ${P(cx + s * 0.42, cy - s * 0.45)}L${P(cx + s * 0.42, cy - s * 0.1)}`, lw: s * 0.22 }),
    cloud: (cx, cy, s) => ({ f: `M${P(cx - s * 0.62, cy + s * 0.52)}A${r2(s * 0.34)} ${r2(s * 0.34)} 0 0 1 ${P(cx - s * 0.5, cy - s * 0.12)}A${r2(s * 0.55)} ${r2(s * 0.55)} 0 0 1 ${P(cx + s * 0.45, cy - s * 0.22)}A${r2(s * 0.38)} ${r2(s * 0.38)} 0 0 1 ${P(cx + s * 0.62, cy + s * 0.52)}Z` }),   // one outline (it strokes cleanly in black and white)
    check: (cx, cy, s) => ({ l: `M${P(cx - s * 0.75, cy)}L${P(cx - s * 0.2, cy + s * 0.55)}L${P(cx + s * 0.8, cy - s * 0.55)}`, lw: s * 0.32 }),
    picture: (cx, cy, s) => ({ l: rr(cx - s, cy - s * 0.75, s * 2, s * 1.5, s * 0.15), lw: s * 0.15, f: `M${P(cx - s * 0.85, cy + s * 0.6)}L${P(cx - s * 0.3, cy - s * 0.1)}L${P(cx + s * 0.05, cy + s * 0.3)}L${P(cx + s * 0.35, cy)}L${P(cx + s * 0.85, cy + s * 0.6)}Z` + circ(cx + s * 0.45, cy - s * 0.38, s * 0.17) }),
    music: (cx, cy, s) => ({ f: ell(cx - s * 0.55, cy + s * 0.55, s * 0.32, s * 0.24) + ell(cx + s * 0.55, cy + s * 0.4, s * 0.32, s * 0.24) + `M${P(cx - s * 0.3, cy + s * 0.55)}L${P(cx - s * 0.3, cy - s * 0.6)}L${P(cx + s * 0.8, cy - s * 0.85)}L${P(cx + s * 0.8, cy + s * 0.4)}L${P(cx + s * 0.66, cy + s * 0.4)}L${P(cx + s * 0.66, cy - s * 0.45)}L${P(cx - s * 0.16, cy - s * 0.28)}L${P(cx - s * 0.16, cy + s * 0.55)}Z` }),
    doc: (cx, cy, s) => ({ f: `M${P(cx - s * 0.65, cy - s)}L${P(cx + s * 0.25, cy - s)}L${P(cx + s * 0.65, cy - s * 0.6)}L${P(cx + s * 0.65, cy + s)}L${P(cx - s * 0.65, cy + s)}Z` }),
    gear: (cx, cy, s) => { const n = 8, pts = []; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, R = (i % 4 < 2) ? s : s * 0.76; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } return { f: poly(pts, true) + circ(cx, cy, s * 0.34), eo: 1 }; },
    play: (cx, cy, s) => ({ f: circ(cx, cy, s), w: `M${P(cx - s * 0.32, cy - s * 0.48)}L${P(cx + s * 0.55, cy)}L${P(cx - s * 0.32, cy + s * 0.48)}Z` }),
    arrowUp: (cx, cy, s) => ({ f: poly([[cx, cy - s], [cx + s * 0.7, cy - s * 0.2], [cx + s * 0.28, cy - s * 0.2], [cx + s * 0.28, cy + s * 0.8], [cx - s * 0.28, cy + s * 0.8], [cx - s * 0.28, cy - s * 0.2], [cx - s * 0.7, cy - s * 0.2]], true) }),
    people: (cx, cy, s) => ({ f: circ(cx, cy - s * 0.45, s * 0.38) + `M${P(cx - s * 0.8, cy + s * 0.85)}Q${P(cx - s * 0.8, cy + s * 0.05)} ${P(cx, cy + s * 0.05)}Q${P(cx + s * 0.8, cy + s * 0.05)} ${P(cx + s * 0.8, cy + s * 0.85)}Z` }),
  };
  const sym = (x, name, cx, cy, s, c, onFill) => { const S = SYM[name] && SYM[name](cx, cy, s); if (!S) return ''; let b = '';
    if (S.f) b += onFill && x.mode === 'one' ? `<path d="${S.f}" fill="#fff"${S.eo ? ' fill-rule="evenodd"' : ''}/>` : x.F(S.f, c, S.eo ? ' fill-rule="evenodd"' : '');
    if (S.w) b += x.mode === 'colour' ? `<path d="${S.w}" fill="#fff"/>` : x.L2(S.w, '#fff', Math.max(0.8, s * 0.08));
    if (S.l) b += (onFill ? x.L2 : x.L)(S.l, c, S.lw || s * 0.2); return b; };

  // ================================================================ DOCUMENT
  const TYPES = [['plain page', '', '#78909c', 1], ['PDF', 'PDF', '#e53935', 1], ['Word document', 'DOC', '#2b579a', 1], ['spreadsheet', 'XLS', '#217346', 2], ['slides', 'PPT', '#d24726', 3],
    ['text file', 'TXT', '#607d8b', 1], ['CSV table', 'CSV', '#43a047', 2], ['ZIP archive', 'ZIP', '#f2a900', 7], ['picture', 'JPG|PNG|SVG', '#8e24aa', 4], ['music', 'MP3', '#ff7043', 8],
    ['video', 'MP4', '#5e35b1', 9], ['web page', 'HTML', '#e44d26', 6], ['code', 'JS|CSS|PHP', '#c79b00', 6], ['form', 'FORM', '#00897b', 5]];
  const CONTENT = ['text lines', 'table', 'chart', 'picture', 'form', 'code', 'zipper', 'music note', 'play button', 'blank'];
  function docContent(x, kind, a, acc, g, r) {   // a = { x0, y0, x1, y1 } the area for it; acc = the type colour; g = grey of lines
    const W = a.x1 - a.x0, H = a.y1 - a.y0, lw = Math.max(0.8, H * 0.05); let b = '';
    if (kind === 1) { b += x.L(`M${P(a.x0, a.y0)}L${P(a.x0 + W * 0.55, a.y0)}`, acc, lw * 1.6); const n = Math.max(2, Math.floor(H / (lw * 3.2)));
      for (let i = 1; i < n; i++) { const y = a.y0 + i * H / (n - 0.5), L = i === n - 1 ? 0.45 + r() * 0.2 : 0.75 + r() * 0.25; b += x.L(`M${P(a.x0, y)}L${P(a.x0 + W * L, y)}`, g, lw); } }
    else if (kind === 2) { const rows = Math.max(3, Math.floor(H / 9)), cols = W > 50 ? 4 : 3, rh = H / rows; b += x.F(rr(a.x0, a.y0, W, rh, 1.5), lt(acc, 0.35));
      let d = rr(a.x0, a.y0, W, H, 1.5); for (let i = 1; i < rows; i++) d += `M${P(a.x0, a.y0 + i * rh)}L${P(a.x1, a.y0 + i * rh)}`; for (let j = 1; j < cols; j++) d += `M${P(a.x0 + j * W / cols, a.y0)}L${P(a.x0 + j * W / cols, a.y1)}`; b += x.L(d, acc, lw * 0.7); }
    else if (kind === 3) { const n = 4 + Math.floor(r() * 2), bw = W / (n * 1.6); b += x.L(`M${P(a.x0, a.y0)}L${P(a.x0, a.y1)}L${P(a.x1, a.y1)}`, g, lw);
      for (let i = 0; i < n; i++) { const h = H * (0.25 + r() * 0.7), bx = a.x0 + bw * 0.7 + i * bw * 1.6; b += x.F(rr(bx, a.y1 - h, bw, h - lw * 0.5, 1), mixC(acc, '#ffffff', (i % 3) * 0.22)); } }
    else if (kind === 4) { b += x.F(rr(a.x0, a.y0, W, H, 3), '#cfe8fc'); b += x.F(`M${P(a.x0, a.y1)}L${P(a.x0 + W * 0.35, a.y0 + H * 0.4)}L${P(a.x0 + W * 0.55, a.y0 + H * 0.65)}L${P(a.x0 + W * 0.72, a.y0 + H * 0.5)}L${P(a.x1, a.y1)}Z`, '#6aa84f');
      b += x.F(circ(a.x0 + W * 0.75, a.y0 + H * 0.25, Math.min(W, H) * 0.12), '#fbc02d'); b += x.L(rr(a.x0, a.y0, W, H, 3), acc, lw * 0.8); }
    else if (kind === 5) { const n = Math.max(3, Math.floor(H / 12)); for (let i = 0; i < n; i++) { const y = a.y0 + (i + 0.5) * H / n, bs = Math.min(8, H / n * 0.6);
      if (i % 2) { b += x.F(rr(a.x0, y - bs / 2, bs, bs, 1), '#ffffff') + x.L(rr(a.x0, y - bs / 2, bs, bs, 1), acc, lw * 0.7); if (r() < 0.6) b += x.L(`M${P(a.x0 + bs * 0.2, y)}L${P(a.x0 + bs * 0.45, y + bs * 0.3)}L${P(a.x0 + bs * 0.9, y - bs * 0.35)}`, acc, lw * 0.8); b += x.L(`M${P(a.x0 + bs * 1.6, y)}L${P(a.x0 + W * 0.7, y)}`, g, lw); }
      else { b += x.L(`M${P(a.x0, y)}L${P(a.x0 + W * 0.3, y)}`, g, lw); b += x.L(rr(a.x0 + W * 0.38, y - bs / 2, W * 0.62, bs, 1.5), acc, lw * 0.7); } } }
    else if (kind === 6) { if (x.mode === 'colour') b += `<path d="${rr(a.x0 - 3, a.y0 - 3, W + 6, H + 6, 3)}" fill="#263238"/>`; const C = ['#c678dd', '#61afef', '#98c379', '#e5c07b', '#e06c75'], n = Math.max(3, Math.floor(H / (lw * 3)));
      let ind = 0; for (let i = 0; i < n; i++) { const y = a.y0 + (i + 0.4) * H / n; ind = Math.max(0, Math.min(3, ind + (r() < 0.35 ? 1 : r() < 0.4 ? -1 : 0))); let xx = a.x0 + ind * W * 0.1; const segs = 1 + Math.floor(r() * 3);
        for (let s = 0; s < segs && xx < a.x1 - 4; s++) { const L = Math.min(a.x1 - xx, W * (0.12 + r() * 0.25)); b += x.L(`M${P(xx, y)}L${P(xx + L, y)}`, C[Math.floor(r() * C.length)], lw); xx += L + lw * 2.2; } } }
    else if (kind === 7) { const cx = (a.x0 + a.x1) / 2, t = Math.min(W, H) * 0.08; let d = ''; for (let y = a.y0 - 8, i = 0; y < a.y0 + H * 0.6; y += t * 1.1, i++) d += rr(cx + (i % 2 ? 0 : -t * 1.4), y, t * 1.4, t * 0.75, t * 0.2);
      b += x.F(d, g); b += x.F(rr(cx - t * 1.1, a.y0 + H * 0.6, t * 2.2, t * 3.4, t * 0.6), acc) + x.L(`M${P(cx, a.y0 + H * 0.6 + t * 0.9)}L${P(cx, a.y0 + H * 0.6 + t * 2.4)}`, '#fff', t * 0.5); }
    else if (kind === 8) b += sym(x, 'music', (a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, Math.min(W, H) * 0.42, acc);
    else if (kind === 9) b += sym(x, 'play', (a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2, Math.min(W, H) * 0.4, acc);
    return b; }
  function pagePath(x0, y0, w, h, corner, f, r) { const x1 = x0 + w, y1 = y0 + h;
    if (corner === 1) return `M${P(x0 + r, y0)}L${P(x1 - f, y0)}L${P(x1, y0 + f)}L${P(x1, y1 - r)}Q${P(x1, y1)} ${P(x1 - r, y1)}L${P(x0 + r, y1)}Q${P(x0, y1)} ${P(x0, y1 - r)}L${P(x0, y0 + r)}Q${P(x0, y0)} ${P(x0 + r, y0)}Z`;
    if (corner === 4) return `M${P(x0 + r, y0)}L${P(x1 - r, y0)}Q${P(x1, y0)} ${P(x1, y0 + r)}L${P(x1, y1 - f)}Q${P(x1 - f * 0.25, y1 - f * 0.25)} ${P(x1 - f, y1)}L${P(x0 + r, y1)}Q${P(x0, y1)} ${P(x0, y1 - r)}L${P(x0, y0 + r)}Q${P(x0, y0)} ${P(x0 + r, y0)}Z`;
    return rr(x0, y0, w, h, r); }
  ABD_geo.addShape('doc', { l: 'Document', grp: 'Office & computers', tip: 'A document or file icon: plain page, PDF, Word, spreadsheet, slides, text, CSV, ZIP, picture, music, video, web page, code or form; with a type label, its contents, the corner and a stack',
    mainPart: 'badge', pal: { page: '#ffffff', content: '#a3adb8', badge: '#e53935', fold: '#dfe4ea' },
    s: [['type', 'File type', 0, 0, TYPES.length, '0 = by the seed; ' + TYPES.map((t, i) => `${i + 1} ${t[0]}`).join(', '), 1], ['content', 'Contents', 0, 0, CONTENT.length, '0 = what suits the type; ' + CONTENT.map((t, i) => `${i + 1} ${t}`).join(', '), 1],
      ['corner', 'Corner', 0, 0, 4, '0 = by the seed; 1 folded, 2 square, 3 round, 4 curled', 1], ['label', 'Label', 0, 0, 4, '0 = by the seed; 1 band across, 2 tag on the edge, 3 small corner label, 4 no label', 1],
      ['stack', 'Pages', 0, 0, 3, '0 = by the seed; how many pages in the stack (1–3)', 1], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, t = pick(o.type, TYPES.length, rs), T = TYPES[t - 1], labs = T[1].split('|'), lab = labs[Math.floor(rs() * labs.length)];
      const content = o.content || T[3], corner = o.corner || (rs() < 0.55 ? 1 : 2 + Math.floor(rs() * 3)), label = !lab ? 4 : o.label || (rs() < 0.5 ? 1 : 2 + Math.floor(rs() * 2)), stack = o.stack || (rs() < 0.7 ? 1 : 2 + Math.floor(rs() * 2));
      x.note('file type', T[0] + (lab ? ` (${lab})` : ''), by(o, 'type')); x.note('contents', CONTENT[content - 1], o.content ? 'slider' : 'what suits the type'); x.note('corner', ['folded', 'square', 'round', 'curled'][corner - 1], by(o, 'corner')); x.note('pages', stack, by(o, 'stack'));
      const k = o.size / 78, w = 92 * k, h = 120 * k, off = (stack - 1) * 3.5 * k, x0 = 100 - w / 2 - off, y0 = 100 - h / 2 + off, f = 26 * k, r = corner === 3 ? 10 * k : corner === 2 ? 1.5 * k : 5 * k;
      return { pal: { badge: T[2] }, k, w, h, x0, y0, f, r, corner, label, stack, content, lab, cr: 0 }; },
    parts: [
      { id: 'page', l: 'Page', tip: 'The page (and the pages behind it)', draw: (x, c) => { const g = x.geo; let b = '';
        for (let i = g.stack - 1; i >= 0; i--) { const d = pagePath(g.x0 + i * 7 * g.k, g.y0 - i * 6 * g.k, g.w, g.h, g.corner, g.f, g.r); b += x.F(d, i ? mixC(c, '#b0bec5', 0.18 * i) : c); }
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'content', l: 'Contents', tip: 'What is on the page: lines of text, a table, a chart, a picture, a form, code…', draw: (x, c) => { const g = x.geo, k = g.k, acc = x.colOf('badge');
        const top = g.y0 + (g.corner === 1 ? g.f + 6 * k : 14 * k), bot = g.label === 1 ? g.y0 + g.h - 46 * k : g.label === 2 ? g.y0 + g.h - 42 * k : g.label === 3 ? g.y0 + g.h - 30 * k : g.y0 + g.h - 14 * k;
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${docContent(x.mode === 'one' ? { ...x, L: x.L2 } : x, g.content, { x0: g.x0 + 13 * k, y0: top, x1: g.x0 + g.w - 13 * k, y1: Math.max(top + 10 * k, bot) }, acc, c, x.r)}</g>`; } },
      { id: 'fold', l: 'Folded corner', tip: 'The folded or curled corner', draw: (x, c) => { const g = x.geo, x1 = g.x0 + g.w, y1 = g.y0 + g.h, f = g.f; let d = '';
        if (g.corner === 1) d = `M${P(x1 - f, g.y0)}L${P(x1 - f, g.y0 + f - 4 * g.k)}Q${P(x1 - f, g.y0 + f)} ${P(x1 - f + 4 * g.k, g.y0 + f)}L${P(x1, g.y0 + f)}Z`;
        else if (g.corner === 4) d = `M${P(x1, y1 - f)}Q${P(x1 - f * 0.25, y1 - f * 0.25)} ${P(x1 - f, y1)}Q${P(x1 - f * 0.55, y1 - f * 0.6)} ${P(x1 - f * 0.3, y1 - f * 1.05)}Z`;
        return d ? `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${x.F(d, c)}</g>` : ''; } },
      { id: 'badge', l: 'Type label', tip: 'The coloured label with the file type (PDF, DOC, XLS…)', draw: (x, c) => { const g = x.geo, k = g.k; if (g.label === 4 || !g.lab) return ''; let d, tx, ty, th;
        if (g.label === 1) { d = rr(g.x0 - 9 * k, g.y0 + g.h - 40 * k, g.w * 0.8, 24 * k, 3.5 * k); tx = g.x0 - 9 * k + g.w * 0.4; ty = g.y0 + g.h - 28 * k; th = 12 * k; }
        else if (g.label === 2) { d = rr(g.x0 - 12 * k, g.y0 + g.h - 36 * k, 54 * k, 20 * k, 4 * k); tx = g.x0 + 15 * k; ty = g.y0 + g.h - 26 * k; th = 10 * k; }
        else { d = rr(g.x0 + g.w - 50 * k, g.y0 + g.h - 24 * k, 42 * k, 16 * k, 4 * k); tx = g.x0 + g.w - 29 * k; ty = g.y0 + g.h - 16 * k; th = 8 * k; }
        th = Math.min(th, (g.label === 1 ? g.w * 0.62 : g.label === 2 ? 46 * k : 36 * k) / (g.lab.length * 0.92));
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${x.F(d, c)}${write(x, g.lab, tx, ty, th, '#ffffff', true)}</g>`; } },
    ] });

  // ================================================================ FOLDER
  const FCOLS = [['yellow', '#f9c74f'], ['manila', '#e6c58a'], ['blue', '#4f8edc'], ['green', '#4caf50'], ['red', '#e5534b'], ['purple', '#8e6bd1'], ['grey', '#90a4ae'], ['orange', '#f39c3d'], ['teal', '#26a69a'], ['pink', '#f48fb1']];
  const EMB = ['none', 'star', 'heart', 'lock', 'cloud', 'check', 'picture', 'music', 'doc', 'gear', 'people'];
  ABD_geo.addShape('folder', { l: 'Folder', grp: 'Office & computers', tip: 'A folder: classic, open with papers, manila or modern; colours, an emblem on the front (star, heart, lock, cloud, check, picture, music, document, gear, people) and a stack',
    mainPart: 'front', pal: { back: '#d9a92f', papers: '#ffffff', front: '#f9c74f', emblem: '#b88a1c' },
    s: [['style', 'Style', 0, 0, 4, '0 = by the seed; 1 classic, 2 open with papers, 3 manila (tab in the middle), 4 modern', 1], ['hue', 'Colours', 0, 0, FCOLS.length, '0 = by the seed; ' + FCOLS.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
      ['emblem', 'Emblem', 0, 0, EMB.length, '0 = by the seed; ' + EMB.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['papers', 'Papers', 0, 0, 4, '0 = by the seed; 1 none, 2 one, 3 two, 4 three papers showing', 1],
      ['stack', 'Folders', 0, 0, 3, '0 = by the seed; how many folders in the stack (1–3)', 1], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, style = pick(o.style, 4, rs), hue = o.hue || (style === 3 ? 2 : 1 + Math.floor(rs() * FCOLS.length)), emb = o.emblem || (rs() < 0.45 ? 1 : 2 + Math.floor(rs() * (EMB.length - 1)));
      const papers = (o.papers || (style === 2 ? 3 : rs() < 0.6 ? 1 : 2)) - 1, stack = o.stack || (rs() < 0.75 ? 1 : 2 + Math.floor(rs() * 2)), col = FCOLS[hue - 1][1];
      x.note('style', ['classic', 'open', 'manila', 'modern'][style - 1], by(o, 'style')); x.note('colour', FCOLS[hue - 1][0], by(o, 'hue')); x.note('emblem', EMB[emb - 1], by(o, 'emblem'));
      const k = o.size / 78, w = 134 * k, h = 100 * k, off = (stack - 1) * 4 * k;
      return { pal: { front: col, back: dk(col), emblem: dk(dk(col)) }, k, w, h, x0: 100 - w / 2 - off, y0: 100 - h / 2 + 4 * k + off, style, emb, papers, stack, tabH: 12 * k, r: (style === 4 ? 9 : 5) * k }; },
    parts: [
      { id: 'back', l: 'Back', tip: 'The back of the folder with its tab', draw: (x, c) => { const g = x.geo, k = g.k, col = x.userCol('back') ? c : dk(x.colOf('front')); let b = '';
        for (let i = g.stack - 1; i >= 0; i--) { const x0 = g.x0 + i * 8 * k, y0 = g.y0 - i * 7 * k, x1 = x0 + g.w, y1 = y0 + g.h, r = g.r, tH = g.tabH, t0 = g.style === 3 ? x0 + g.w * 0.36 : x0, tW = 46 * k;
          const d = `M${P(t0 + r, y0)}L${P(t0 + tW - 6 * k, y0)}Q${P(t0 + tW - 2 * k, y0)} ${P(t0 + tW + 2 * k, y0 + tH * 0.5)}L${P(t0 + tW + 6 * k, y0 + tH)}L${P(x1 - r, y0 + tH)}Q${P(x1, y0 + tH)} ${P(x1, y0 + tH + r)}L${P(x1, y1 - r)}Q${P(x1, y1)} ${P(x1 - r, y1)}L${P(x0 + r, y1)}Q${P(x0, y1)} ${P(x0, y1 - r)}L${P(x0, y0 + tH + r)}Q${P(x0, y0 + tH)} ${P(x0 + r, y0 + tH)}L${P(t0, y0 + tH)}L${P(t0, y0 + r)}Q${P(t0, y0)} ${P(t0 + r, y0)}Z`;
          b += x.F(d, i ? mixC(col, '#90a4ae', 0.25 * i) : col); if (i) b += x.F(rr(x0, y0 + tH + 10 * k, g.w, g.h - tH - 10 * k, r), mixC(x.colOf('front'), '#90a4ae', 0.25 * i)); }
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'papers', l: 'Papers', tip: 'Papers showing out of the folder', draw: (x, c) => { const g = x.geo, k = g.k; let b = '';
        for (let i = 0; i < g.papers; i++) { const px = g.x0 + 12 * k + i * 10 * k, pw = g.w - 30 * k - i * 6 * k, py = g.y0 + g.tabH + (g.style === 2 ? -6 : 2) * k + i * 5 * k, a = (i - 1) * 2.5;
          b += `<g transform="rotate(${r2(a)} ${r2(px + pw / 2)} ${r2(py)})">${x.F(rr(px, py, pw, g.h * 0.7, 2 * k), c)}${x.L(`M${P(px + 8 * k, py + 7 * k)}L${P(px + pw * 0.6, py + 7 * k)}M${P(px + 8 * k, py + 13 * k)}L${P(px + pw * 0.8, py + 13 * k)}`, '#b0bac4', Math.max(0.7, 2 * k))}</g>`; }
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'front', l: 'Front', tip: 'The front of the folder', draw: (x, c) => { const g = x.geo, k = g.k, x0 = g.x0, x1 = x0 + g.w, y1 = g.y0 + g.h, top = g.y0 + g.tabH + (g.style === 2 ? 24 : 10) * k, r = g.r; let d;
        if (g.style === 2) d = `M${P(x0 + 16 * k, top)}L${P(x1 + 8 * k - r, top)}Q${P(x1 + 8 * k, top)} ${P(x1 + 7 * k, top + r)}L${P(x1, y1 - r)}Q${P(x1 - 1 * k, y1)} ${P(x1 - r, y1)}L${P(x0 + r, y1)}Q${P(x0, y1)} ${P(x0 + 1 * k, y1 - r)}L${P(x0 + 10 * k, top + r)}Q${P(x0 + 11 * k, top)} ${P(x0 + 16 * k, top)}Z`;
        else d = rr(x0, top, g.w, y1 - top, r);
        g.ftop = top; return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${x.F(d, c)}${g.style === 4 ? x.shine(rr(x0 + 6 * k, top + 4 * k, g.w - 12 * k, 4 * k, 2 * k)) : ''}</g>`; } },
      { id: 'emblem', l: 'Emblem', tip: 'The sign on the front', draw: (x, c) => { const g = x.geo, k = g.k; if (g.emb === 1) return ''; const top = g.y0 + g.tabH + (g.style === 2 ? 24 : 10) * k, col = x.userCol('emblem') ? c : dk(dk(x.colOf('front')));
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${sym(x, EMB[g.emb - 1], 100 + (g.style === 2 ? 5 : 0) * k - (g.stack - 1) * 4 * k, (top + g.y0 + g.h) / 2, 17 * k, col, true)}</g>`; } },
    ] });

  // ================================================================ CALENDAR
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const CCOLS = [['red', '#e53935'], ['blue', '#1e88e5'], ['green', '#43a047'], ['orange', '#fb8c00'], ['purple', '#8e24aa'], ['teal', '#00897b'], ['charcoal', '#37474f'], ['pink', '#ec407a']];
  const MARKS = ['none', 'circle', 'cross', 'heart', 'star'];
  ABD_geo.addShape('calendar', { l: 'Calendar', grp: 'Office & computers', tip: 'A calendar: tear-off day page with rings, month grid, desk flip or wall calendar with a picture; month, day, colours and a mark on a day',
    mainPart: 'header', pal: { page: '#ffffff', header: '#e53935', rings: '#78909c', text: '#37474f', grid: '#e3e8ee', mark: '#e53935' },
    s: [['style', 'Style', 0, 0, 4, '0 = by the seed; 1 tear-off day page, 2 month grid, 3 desk flip, 4 wall calendar with a picture', 1], ['month', 'Month', 0, 0, 12, '0 = by the seed; 1 January … 12 December', 1],
      ['day', 'Day', 0, 0, 31, '0 = by the seed; the day shown or marked', 1], ['hue', 'Colours', 0, 0, CCOLS.length, '0 = by the seed; ' + CCOLS.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1],
      ['mark', 'Mark', 0, 0, MARKS.length, '0 = by the seed; ' + MARKS.map((c, i) => `${i + 1} ${c}`).join(', ') + ' (quiet, hand-drawn)', 1], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, style = pick(o.style, 4, rs), month = pick(o.month, 12, rs), day = pick(o.day, 28, rs), hue = pick(o.hue, CCOLS.length, rs), mark = o.mark || (rs() < 0.5 ? 1 : 2 + Math.floor(rs() * 4)), wd = Math.floor(rs() * 7), first = Math.floor(rs() * 7);
      x.note('style', ['tear-off', 'month grid', 'desk flip', 'wall'][style - 1], by(o, 'style')); x.note('date', `${MON[month - 1]} ${day}`, o.month || o.day ? 'slider' : 'by the seed'); x.note('mark', MARKS[mark - 1], by(o, 'mark'));
      const k = o.size / 78, w = 112 * k, h = (style === 4 ? 132 : 120) * k, x0 = 100 - w / 2, y0 = 100 - h / 2 + (style === 3 ? -4 : 4) * k;
      return { pal: { header: CCOLS[hue - 1][1] }, k, w, h, x0, y0, style, month, day, mark, wd, first, hh: (style === 4 ? 56 : 32) * k }; },
    parts: [
      { id: 'page', l: 'Page', tip: 'The calendar page (and the stand or hanger)', draw: (x, c) => { const g = x.geo, k = g.k; let b = '';
        if (g.style === 3) b += x.F(`M${P(g.x0 + 8 * k, g.y0 + g.h + 8 * k)}L${P(g.x0 + 18 * k, g.y0 + 10 * k)}L${P(g.x0 + g.w - 18 * k, g.y0 + 10 * k)}L${P(g.x0 + g.w - 8 * k, g.y0 + g.h + 8 * k)}Z`, '#5f6b76');
        if (g.style === 4) b += x.L(`M${P(g.x0 + 20 * k, g.y0)}L${P(100, g.y0 - 20 * k)}L${P(g.x0 + g.w - 20 * k, g.y0)}`, '#8d6e63', Math.max(0.8, 2 * k)) + x.F(circ(100, g.y0 - 20 * k, 3.5 * k), '#8d6e63');
        if (g.style === 1) b += x.F(rr(g.x0 + 5 * k, g.y0 + 6 * k, g.w, g.h, 6 * k), '#dfe4ea');
        b += x.F(rr(g.x0, g.y0, g.w, g.h, 6 * k), c); return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'header', l: 'Header', tip: 'The coloured top with the month (the picture on a wall calendar)', draw: (x, c) => { const g = x.geo, k = g.k, r = 6 * k, x1 = g.x0 + g.w, yb = g.y0 + g.hh; let b;
        const d = `M${P(g.x0, yb)}L${P(g.x0, g.y0 + r)}Q${P(g.x0, g.y0)} ${P(g.x0 + r, g.y0)}L${P(x1 - r, g.y0)}Q${P(x1, g.y0)} ${P(x1, g.y0 + r)}L${P(x1, yb)}Z`;
        if (g.style === 4) { b = x.F(d, x.mode === 'colour' ? lt(c, 0.6) : c) + x.F(`M${P(g.x0, yb)}L${P(g.x0, yb - 18 * k)}L${P(g.x0 + g.w * 0.3, yb - 36 * k)}L${P(g.x0 + g.w * 0.55, yb - 16 * k)}L${P(g.x0 + g.w * 0.75, yb - 28 * k)}L${P(x1, yb - 12 * k)}L${P(x1, yb)}Z`, x.mode === 'colour' ? '#6aa84f' : c) + x.F(circ(g.x0 + g.w * 0.78, g.y0 + 16 * k, 7 * k), '#fbc02d');
          b += x.F(rr(g.x0, yb, g.w, 16 * k, 0), c) + write(x, MON[g.month - 1], 100, yb + 8 * k, 9 * k, '#ffffff', true); }
        else b = x.F(d, c) + write(x, MON[g.month - 1], 100, g.y0 + g.hh / 2 + (g.style === 3 ? 3 * k : 0), 13 * k, '#ffffff', true);
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'grid', l: 'Days grid', tip: 'The days of the month as a grid (month grid and wall calendar)', draw: (x, c) => { const g = x.geo, k = g.k; if (g.style === 1 || g.style === 3) return '';
        const top = g.y0 + g.hh + (g.style === 4 ? 22 : 10) * k, cw = (g.w - 16 * k) / 7, ch = Math.min(cw, (g.y0 + g.h - 8 * k - top) / 5); let b = '';
        for (let i = 0; i < 35; i++) { const col = i % 7, row = Math.floor(i / 7), n = i - g.first + 1; if (n < 1 || n > 31) continue; b += x.F(rr(g.x0 + 8 * k + col * cw + cw * 0.12, top + row * ch + ch * 0.12, cw * 0.76, ch * 0.76, 1.5 * k), col > 4 ? mixC(c, x.colOf('header'), 0.18) : c); }
        g.cell = (n) => { const i = n - 1 + g.first, col = i % 7, row = Math.min(4, Math.floor(i / 7)); return [g.x0 + 8 * k + col * cw + cw / 2, top + row * ch + ch / 2, Math.min(cw, ch) * 0.62]; };
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'text', l: 'Day and weekday', tip: 'The big day number and the weekday (tear-off and desk flip)', draw: (x, c) => { const g = x.geo, k = g.k; if (g.style === 2 || g.style === 4) return '';
        const cy = g.y0 + g.hh + (g.h - g.hh) * 0.45; g.big = [100, cy, 30 * k];
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${write(x, String(g.day), 100, cy, 40 * k, c)}${write(x, WEEK[g.wd], 100, g.y0 + g.h - 13 * k, 8 * k, mixC(c, '#ffffff', 0.35))}</g>`; } },
      { id: 'rings', l: 'Rings', tip: 'The rings or the spiral at the top', draw: (x, c) => { const g = x.geo, k = g.k; if (g.style === 4) return ''; const n = g.style === 3 ? 9 : 2; let d = '';
        for (let i = 0; i < n; i++) { const rx = n === 2 ? g.x0 + (i ? g.w - 28 * k : 28 * k) : g.x0 + 12 * k + i * (g.w - 24 * k) / (n - 1); d += rr(rx - 3 * k, g.y0 - 9 * k, 6 * k, 18 * k, 3 * k); }
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${x.L(d, c, Math.max(0.8, 2.4 * k))}</g>`; } },
      { id: 'mark', l: 'Mark', tip: 'A quiet hand-drawn mark on the day: circle, cross, heart or star', draw: (x, c) => { const g = x.geo; if (g.mark === 1) return ''; const at = g.cell ? g.cell(g.day) : g.big; if (!at) return ''; const [cx, cy, s] = at; let b;
        if (g.mark === 2) b = x.L(`M${P(cx + s * 0.9, cy - s * 0.2)}C${P(cx + s * 0.95, cy + s * 0.9)} ${P(cx - s * 0.95, cy + s)} ${P(cx - s, cy)}C${P(cx - s, cy - s * 0.9)} ${P(cx + s * 0.6, cy - s * 1.05)} ${P(cx + s * 1.05, cy - s * 0.45)}`, c, Math.max(0.8, s * 0.13));
        else if (g.mark === 3) b = `<g opacity=".7">${x.L(`M${P(cx - s * 0.55, cy - s * 0.5)}L${P(cx + s * 0.5, cy + s * 0.55)}M${P(cx + s * 0.55, cy - s * 0.5)}L${P(cx - s * 0.5, cy + s * 0.5)}`, c, Math.max(0.8, s * 0.14))}</g>`;
        else b = `<g opacity=".85">${x.L(g.mark === 4 ? heartD(cx, cy, s) : starD(cx, cy, s * 1.1), c, Math.max(0.8, s * 0.12))}</g>`;
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
    ] });

  // ================================================================ COMPUTER
  const KINDS = ['monitor', 'laptop', 'tower and monitor', 'all-in-one', 'tablet', 'phone', 'retro computer'], SCREENS = ['glow', 'windows', 'chart', 'code', 'wallpaper', 'off', 'logo'];
  const BCOLS = [['silver', '#c9ced6'], ['black', '#2f3237'], ['white', '#eef0f3'], ['space grey', '#6f757e'], ['retro beige', '#e3d6b8'], ['blue', '#3f6fb5'], ['rose gold', '#e4b3a3']];
  function compGeo(kind, k) {   // the screen rectangle S and what the body is made of
    const C = (w, h, dy) => ({ x: 100 - w / 2, y: 100 - h / 2 + (dy || 0), w, h });
    if (kind === 1) { const F = C(128 * k, 86 * k, -12 * k); return { F, rF: 6 * k, S: { x: F.x + 6 * k, y: F.y + 6 * k, w: F.w - 12 * k, h: F.h - 16 * k, r: 2 * k }, neck: [100, F.y + F.h, 14 * k, 16 * k], foot: [100, F.y + F.h + 16 * k, 62 * k, 7 * k] }; }
    if (kind === 2) { const F = C(112 * k, 74 * k, -16 * k); return { F, rF: 6 * k, S: { x: F.x + 5 * k, y: F.y + 5 * k, w: F.w - 10 * k, h: F.h - 10 * k, r: 2 * k }, deck: [F.x, F.y + F.h, F.w, 14 * k] }; }
    if (kind === 3) { const F = { x: 100 - 74 * k, y: 100 - 46 * k, w: 100 * k, h: 70 * k }; return { F, rF: 5 * k, S: { x: F.x + 5 * k, y: F.y + 5 * k, w: F.w - 10 * k, h: F.h - 14 * k, r: 2 * k }, neck: [F.x + F.w / 2, F.y + F.h, 10 * k, 12 * k], foot: [F.x + F.w / 2, F.y + F.h + 12 * k, 48 * k, 6 * k], tower: { x: 100 + 34 * k, y: 100 - 52 * k, w: 38 * k, h: 112 * k } }; }
    if (kind === 4) { const F = C(130 * k, 96 * k, -10 * k); return { F, rF: 7 * k, S: { x: F.x + 5 * k, y: F.y + 5 * k, w: F.w - 10 * k, h: F.h - 22 * k, r: 2 * k }, chin: 1, leg: [100, F.y + F.h, 24 * k, 18 * k], foot: [100, F.y + F.h + 18 * k, 50 * k, 5 * k] }; }
    if (kind === 5) { const F = C(96 * k, 128 * k); return { F, rF: 11 * k, S: { x: F.x + 7 * k, y: F.y + 7 * k, w: F.w - 14 * k, h: F.h - 14 * k, r: 4 * k }, cam: 1 }; }
    if (kind === 6) { const F = C(66 * k, 132 * k); return { F, rF: 13 * k, S: { x: F.x + 4 * k, y: F.y + 4 * k, w: F.w - 8 * k, h: F.h - 8 * k, r: 10 * k }, notch: 1 }; }
    const F = C(112 * k, 90 * k, -16 * k); return { F, rF: 9 * k, S: { x: F.x + 14 * k, y: F.y + 12 * k, w: F.w - 28 * k, h: F.h - 32 * k, r: 10 * k }, box: { x: 100 - 70 * k, y: F.y + F.h + 2 * k, w: 140 * k, h: 28 * k }, retro: 1 };
  }
  function screenArt(x, kind, S, k, r, acc) { const colour = x.mode === 'colour', lw = Math.max(0.8, 1.8 * k), cx = S.x + S.w / 2, cy = S.y + S.h / 2; let b = '';
    const bgs = ['#9fdcff', '#3d7fd1', '#ffffff', '#1e1e2e', '#8ccbf2', '#22262c', '#2d3540']; if (colour) b += `<path d="${rr(S.x, S.y, S.w, S.h, S.r)}" fill="${bgs[kind - 1]}"/>`;
    if (kind === 1) b += colour ? `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(S.w * 0.4)}" ry="${r2(S.h * 0.35)}" fill="#fff" opacity=".45"/>` : '';
    if (kind === 2) { for (let i = 0; i < 2; i++) { const wx = S.x + S.w * (0.12 + i * 0.28), wy = S.y + S.h * (0.14 + i * 0.22), ww = S.w * 0.55, wh = S.h * 0.5; b += x.F(rr(wx, wy, ww, wh, 2 * k), '#ffffff') + x.F(rr(wx, wy, ww, 6 * k, 2 * k), i ? acc : '#90a4ae') + x.L(`M${P(wx + 5 * k, wy + 13 * k)}L${P(wx + ww * 0.7, wy + 13 * k)}M${P(wx + 5 * k, wy + 19 * k)}L${P(wx + ww * 0.5, wy + 19 * k)}`, '#b0bac4', lw); }
      for (let i = 0; i < 3; i++) b += x.F(rr(S.x + S.w * 0.88, S.y + S.h * (0.12 + i * 0.22), S.w * 0.07, S.w * 0.07, 1), '#ffffff'); }
    if (kind === 3) b += docContent(x, 3, { x0: S.x + S.w * 0.12, y0: S.y + S.h * 0.15, x1: S.x + S.w * 0.88, y1: S.y + S.h * 0.82 }, acc, '#90a4ae', r);
    if (kind === 4) b += docContent(x, 6, { x0: S.x + S.w * 0.1, y0: S.y + S.h * 0.15, x1: S.x + S.w * 0.9, y1: S.y + S.h * 0.85 }, acc, '#90a4ae', r).replace(/<path d="[^"]*" fill="#263238"\/>/, '');
    if (kind === 5) b += x.F(`M${P(S.x, S.y + S.h)}L${P(S.x, S.y + S.h * 0.6)}Q${P(S.x + S.w * 0.3, S.y + S.h * 0.35)} ${P(S.x + S.w * 0.55, S.y + S.h * 0.62)}Q${P(S.x + S.w * 0.75, S.y + S.h * 0.45)} ${P(S.x + S.w, S.y + S.h * 0.55)}L${P(S.x + S.w, S.y + S.h)}Z`, '#5aa04a') + x.F(circ(S.x + S.w * 0.25, S.y + S.h * 0.28, Math.min(S.w, S.h) * 0.09), '#ffd54f');
    if (kind === 6 && colour) b += `<path d="M${P(S.x + S.w * 0.55, S.y)}L${P(S.x + S.w * 0.75, S.y)}L${P(S.x + S.w * 0.35, S.y + S.h)}L${P(S.x + S.w * 0.15, S.y + S.h)}Z" fill="#fff" opacity=".08"/>`;
    if (kind === 7) b += sym(x, 'cloud', cx, cy, Math.min(S.w, S.h) * 0.22, acc);
    return `<clipPath id="${x.uid}scr"><path d="${rr(S.x, S.y, S.w, S.h, S.r)}"/></clipPath><g clip-path="url(#${x.uid}scr)">${b}</g>`; }
  ABD_geo.addShape('computer', { l: 'Computer', grp: 'Office & computers', tip: 'A computer: monitor, laptop, tower and monitor, all-in-one, tablet, phone or retro computer, with something on the screen',
    mainPart: 'body', pal: { body: '#c9ced6', screen: '#22262c', content: '#1e88e5', details: '#8a929c' },
    s: [['kind', 'Kind', 0, 0, KINDS.length, '0 = by the seed; ' + KINDS.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['scr', 'On the screen', 0, 0, SCREENS.length, '0 = by the seed; ' + SCREENS.map((c, i) => `${i + 1} ${c}`).join(', '), 1],
      ['hue', 'Colour', 0, 0, BCOLS.length, '0 = by the seed; ' + BCOLS.map((c, i) => `${i + 1} ${c[0]}`).join(', '), 1], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -20, 0, 20, 'Tilt']],
    base(o, x) { const rs = x.rs, kind = pick(o.kind, KINDS.length, rs), scr = pick(o.scr, SCREENS.length, rs), hue = o.hue || (kind === 7 ? 5 : 1 + Math.floor(rs() * 4) + (rs() < 0.2 ? 4 : 0));
      x.note('kind', KINDS[kind - 1], by(o, 'kind')); x.note('screen', SCREENS[scr - 1], by(o, 'scr')); x.note('colour', BCOLS[Math.min(hue, BCOLS.length) - 1][0], by(o, 'hue'));
      const k = o.size / 78; return { pal: { body: BCOLS[Math.min(hue, BCOLS.length) - 1][1] }, k, kind, scr, G: compGeo(kind, k) }; },
    parts: [
      { id: 'body', l: 'Body', tip: 'The case, stand, keyboard deck or tower', draw: (x, c) => { const g = x.geo, G = g.G, k = g.k, F = G.F; let b = '';
        if (G.neck) b += x.F(rr(G.neck[0] - G.neck[2] / 2, G.neck[1] - 2 * k, G.neck[2], G.neck[3] + 3 * k, 1.5 * k), dk(c));
        if (G.leg) b += x.F(`M${P(G.leg[0] - 6 * k, G.leg[1] - 2 * k)}L${P(G.leg[0] + 6 * k, G.leg[1] - 2 * k)}L${P(G.leg[0] + 12 * k, G.leg[1] + G.leg[3])}L${P(G.leg[0], G.leg[1] + G.leg[3])}Z`, dk(c));
        if (G.foot) b += x.F(rr(G.foot[0] - G.foot[2] / 2, G.foot[1], G.foot[2], G.foot[3], G.foot[3] / 2), c);
        if (G.tower) b += x.F(rr(G.tower.x, G.tower.y, G.tower.w, G.tower.h, 4 * k), c);
        if (G.box) b += x.F(rr(G.box.x, G.box.y, G.box.w, G.box.h, 4 * k), c);
        b += x.F(rr(F.x, F.y, F.w, F.h, G.rF), G.retro ? c : kind2frame(c, g.kind));
        if (G.deck) { const [dx, dy, dw, dh] = G.deck; b += x.F(`M${P(dx - 4 * k, dy)}L${P(dx + dw + 4 * k, dy)}L${P(dx + dw + 18 * k, dy + dh - 3 * k)}Q${P(dx + dw + 18 * k, dy + dh)} ${P(dx + dw + 14 * k, dy + dh)}L${P(dx - 14 * k, dy + dh)}Q${P(dx - 18 * k, dy + dh)} ${P(dx - 18 * k, dy + dh - 3 * k)}Z`, c); }
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
      { id: 'screen', l: 'Screen', tip: 'The glass of the screen', draw: (x, c) => { const S = x.geo.G.S; return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${x.F(rr(S.x, S.y, S.w, S.h, S.r), c)}</g>`; } },
      { id: 'content', l: 'On the screen', tip: 'What the screen shows: glow, windows, a chart, code, a wallpaper, off or a logo', draw: (x, c) => `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${screenArt(x.mode === 'one' ? { ...x, L: x.L2 } : x, x.geo.scr, x.geo.G.S, x.geo.k, x.r, c)}</g>` },
      { id: 'details', l: 'Details', tip: 'Buttons, slots, the camera, the touchpad and the lights', draw: (x, c) => { const g = x.geo, G = g.G, k = g.k, F = G.F, lw = Math.max(0.7, 1.6 * k); let b = '';
        if (G.deck) { const [dx, dy, dw] = G.deck; b += x.L(`M${P(100 - 14 * k, dy + 1.5 * k)}L${P(100 + 14 * k, dy + 1.5 * k)}`, c, lw); }
        if (G.tower) { const T = G.tower; b += x.L(`M${P(T.x + 6 * k, T.y + 14 * k)}L${P(T.x + T.w - 6 * k, T.y + 14 * k)}M${P(T.x + 6 * k, T.y + 24 * k)}L${P(T.x + T.w - 6 * k, T.y + 24 * k)}`, c, lw) + x.L(circ(T.x + T.w / 2, T.y + T.h - 20 * k, 5 * k), c, lw) + x.F(circ(T.x + T.w / 2, T.y + T.h - 9 * k, 1.8 * k), x.mode === 'colour' ? '#4caf50' : c); }
        if (G.chin) b += x.F(circ(100, F.y + F.h - 8 * k, 2.6 * k), c);
        if (G.cam) b += x.F(circ(100, F.y + 3.5 * k, 1.6 * k), c);
        if (G.notch) b += x.F(rr(100 - 12 * k, G.S.y + 3 * k, 24 * k, 6 * k, 3 * k), '#111');
        if (G.retro) { const B = G.box; b += x.F(rr(B.x + B.w * 0.55, B.y + B.h * 0.4, B.w * 0.3, 4 * k, 1.5 * k), dk(c)) + x.F(circ(B.x + 12 * k, B.y + B.h / 2, 2.4 * k), x.mode === 'colour' ? '#e53935' : c);
          for (let i = 0; i < 4; i++) b += x.L(`M${P(F.x + F.w - 30 * k + i * 6 * k, F.y + F.h - 8 * k)}L${P(F.x + F.w - 30 * k + i * 6 * k, F.y + F.h - 4 * k)}`, c, lw); }
        if (g.kind === 1) b += x.F(circ(F.x + F.w - 9 * k, F.y + F.h - 5 * k, 1.6 * k), x.mode === 'colour' ? '#4caf50' : c);
        return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${b}</g>`; } },
    ] });
  const kind2frame = (c, kind) => (kind === 2 || kind === 4 || kind === 1 || kind === 3 ? mixC(c, '#2a2d33', 0.55) : c);   // dark bezels round the screen

  // ================================================================ COMPUTER PARTS
  const PARTS = ['keyboard', 'mouse', 'processor chip', 'memory stick', 'hard drive', 'solid-state drive', 'USB stick', 'memory card', 'graphics card', 'printer', 'router', 'server', 'database', 'cloud storage'];
  const PCOL = [['#e9ecf0', '#2f3237', '#ffffff'], ['#eef0f3', '#2f3237', '#c62828'], ['#4a5560', '#37474f'], ['#2e7d32', '#1565c0', '#263238'], ['#b0b8c1'], ['#37474f', '#1e88e5'], ['#1e88e5', '#e53935', '#43a047', '#7e57c2', '#212121'],
    ['#455a64', '#1565c0'], ['#263238', '#37474f'], ['#eceff1', '#37474f'], ['#37474f', '#eceff1'], ['#2f3640', '#455a64'], ['#4f8edc', '#43a047', '#8e24aa', '#f39c3d', '#607d8b'], ['#8fc7ff', '#b39ddb', '#80cbc4']];
  function partArt(x, kind, k, cB, cD, cA) {   // → { body, det, acc }
    const B = (d) => x.F(d, cB), lw = Math.max(0.7, 1.6 * k), gold = x.mode === 'colour' ? '#d4a537' : cA, R = { body: '', det: '', acc: '' };
    const dkB = mixC(cB, '#000000', 0.25), ltB = mixC(cB, '#ffffff', 0.35), led = x.mode === 'colour' ? '#4caf50' : cA;
    if (kind === 1) { const X = 100 - 70 * k, Y = 100 - 30 * k, W = 140 * k, H = 60 * k; R.body = B(rr(X, Y, W, H, 6 * k)); const kw = (W - 14 * k) / 12;
      for (let row = 0; row < 4; row++) for (let i = 0; i < 12; i++) { if (row === 3 && i > 2 && i < 9) continue; R.det += x.F(rr(X + 7 * k + i * kw + 0.8 * k, Y + 7 * k + row * 12 * k, kw - 1.6 * k, 10 * k, 1.5 * k), cD); }
      R.det += x.F(rr(X + 7 * k + 3 * kw + 0.8 * k, Y + 43 * k, kw * 6 - 1.6 * k, 10 * k, 1.5 * k), cD); R.acc = x.F(rr(X + 7 * k + 11 * kw + 0.8 * k, Y + 19 * k, kw - 1.6 * k, 22 * k, 1.5 * k), cA); }
    else if (kind === 2) { const d = `M${P(100, 100 - 58 * k)}C${P(100 + 42 * k, 100 - 58 * k)} ${P(100 + 44 * k, 100 + 8 * k)} ${P(100 + 38 * k, 100 + 34 * k)}C${P(100 + 30 * k, 100 + 66 * k)} ${P(100 - 30 * k, 100 + 66 * k)} ${P(100 - 38 * k, 100 + 34 * k)}C${P(100 - 44 * k, 100 + 8 * k)} ${P(100 - 42 * k, 100 - 58 * k)} ${P(100, 100 - 58 * k)}Z`;
      R.det = x.L(`M${P(100, 100 - 82 * k)}Q${P(100 + 20 * k, 100 - 70 * k)} ${P(100, 100 - 58 * k)}`, cD, lw * 1.3); R.body = B(d) + x.L(`M${P(100, 100 - 58 * k)}L${P(100, 100 - 14 * k)}M${P(100 - 40 * k, 100 - 14 * k)}Q${P(100, 100 - 8 * k)} ${P(100 + 40 * k, 100 - 14 * k)}`, cD, lw); R.acc = x.F(rr(100 - 4 * k, 100 - 46 * k, 8 * k, 18 * k, 4 * k), cA) + x.shine(`M${P(100 - 26 * k, 100 - 40 * k)}Q${P(100 - 20 * k, 100 - 52 * k)} ${P(100 - 8 * k, 100 - 52 * k)}L${P(100 - 8 * k, 100 - 46 * k)}Q${P(100 - 18 * k, 100 - 44 * k)} ${P(100 - 26 * k, 100 - 32 * k)}Z`); }
    else if (kind === 3) { const s = 46 * k; let pins = ''; for (let i = 0; i < 8; i++) { const t = -s + 8 * k + i * (2 * s - 16 * k) / 7; pins += rr(100 + t - 2.5 * k, 100 - s - 12 * k, 5 * k, 14 * k, 1.5 * k) + rr(100 + t - 2.5 * k, 100 + s - 2 * k, 5 * k, 14 * k, 1.5 * k) + rr(100 - s - 12 * k, 100 + t - 2.5 * k, 14 * k, 5 * k, 1.5 * k) + rr(100 + s - 2 * k, 100 + t - 2.5 * k, 14 * k, 5 * k, 1.5 * k); }
      R.acc = x.F(pins, gold); R.body = B(rr(100 - s, 100 - s, 2 * s, 2 * s, 6 * k)); R.det = x.F(rr(100 - s * 0.62, 100 - s * 0.62, s * 1.24, s * 1.24, 4 * k), ltB) + write(x, 'CPU', 100, 100, 14 * k, cD, true); }
    else if (kind === 4) { const X = 100 - 76 * k, Y = 100 - 22 * k, W = 152 * k, H = 44 * k; R.body = B(`M${P(X, Y)}L${P(X + W, Y)}L${P(X + W, Y + H)}L${P(100 + 6 * k, Y + H)}L${P(100 + 6 * k, Y + H - 6 * k)}L${P(100 - 2 * k, Y + H - 6 * k)}L${P(100 - 2 * k, Y + H)}L${P(X, Y + H)}Z`);
      for (let i = 0; i < 6; i++) R.det += x.F(rr(X + 8 * k + i * 23.5 * k, Y + 6 * k, 18 * k, 22 * k, 1.5 * k), x.mode === 'colour' ? '#222831' : cD); for (let i = 0; i < 26; i++) { const px = X + 4 * k + i * 5.6 * k; if (Math.abs(px - 100) < 7 * k) continue; R.acc += x.F(rr(px, Y + H - 9 * k, 3.4 * k, 8 * k, 0.8 * k), gold); } }
    else if (kind === 5) { const X = 100 - 50 * k, Y = 100 - 66 * k, W = 100 * k, H = 132 * k; R.body = B(rr(X, Y, W, H, 6 * k)); R.det = x.F(circ(100, Y + 52 * k, 38 * k), ltB) + x.F(circ(100, Y + 52 * k, 8 * k), dkB);
      R.acc = x.L(`M${P(X + W - 14 * k, Y + H - 16 * k)}L${P(100 + 12 * k, Y + 70 * k)}`, cA, lw * 3) + x.F(circ(X + W - 14 * k, Y + H - 16 * k, 6 * k), cA); [[X + 7 * k, Y + 7 * k], [X + W - 7 * k, Y + 7 * k], [X + 7 * k, Y + H - 7 * k], [X + W - 7 * k, Y + H - 7 * k]].forEach(([a, c2]) => { R.det += x.F(circ(a, c2, 2.4 * k), dkB); }); }
    else if (kind === 6) { const X = 100 - 66 * k, Y = 100 - 44 * k, W = 132 * k, H = 88 * k; R.body = B(rr(X, Y, W, H, 6 * k)); R.det = x.F(rr(X + 12 * k, Y + 14 * k, W - 24 * k, H - 28 * k, 4 * k), ltB) + write(x, 'SSD', 100, 100, 20 * k, cB); R.acc = x.F(rr(X + 12 * k, Y + H - 20 * k, W - 24 * k, 6 * k, 2 * k), cA); }
    else if (kind === 7) { const X = 100 - 30 * k, W = 76 * k, Y = 100 - 16 * k, H = 32 * k; R.det = x.F(rr(X - 30 * k, Y + 4 * k, 34 * k, H - 8 * k, 2 * k), x.mode === 'colour' ? '#cfd8dc' : cD) + x.F(rr(X - 22 * k, Y + 9 * k, 6 * k, 5 * k, 1) + rr(X - 22 * k, Y + H - 14 * k, 6 * k, 5 * k, 1), dkB);
      R.body = B(rr(X, Y, W, H, 8 * k)); R.acc = x.L(circ(X + W - 9 * k, 100, 4.5 * k), cA, lw * 1.4) + x.F(circ(X + 10 * k, 100, 2 * k), led); }
    else if (kind === 8) { const X = 100 - 40 * k, Y = 100 - 54 * k, W = 80 * k, H = 108 * k, c0 = 18 * k; R.body = B(`M${P(X + c0, Y)}L${P(X + W - 4 * k, Y)}Q${P(X + W, Y)} ${P(X + W, Y + 4 * k)}L${P(X + W, Y + H - 4 * k)}Q${P(X + W, Y + H)} ${P(X + W - 4 * k, Y + H)}L${P(X + 4 * k, Y + H)}Q${P(X, Y + H)} ${P(X, Y + H - 4 * k)}L${P(X, Y + c0)}Z`);
      for (let i = 0; i < 6; i++) R.det += x.F(rr(X + c0 + 2 * k + i * 9.5 * k, Y + 6 * k, 5.5 * k, 16 * k, 1), gold); R.acc = x.F(rr(X + 10 * k, Y + 40 * k, W - 20 * k, 50 * k, 4 * k), ltB) + write(x, 'SD', 100, Y + 65 * k, 20 * k, cA); }
    else if (kind === 9) { const X = 100 - 78 * k, Y = 100 - 36 * k, W = 150 * k, H = 64 * k; R.acc = x.F(rr(X + W - 2 * k, Y - 6 * k, 8 * k, H + 18 * k, 2 * k), x.mode === 'colour' ? '#b0bec5' : cA);
      for (let i = 0; i < 14; i++) R.acc += x.F(rr(X + 20 * k + i * 6.4 * k, Y + H - 1 * k, 4 * k, 8 * k, 0.8 * k), gold); R.body = B(rr(X, Y, W, H, 5 * k));
      [X + W * 0.3, X + W * 0.7].forEach((cx) => { R.det += x.F(circ(cx, Y + H / 2, 24 * k), dkB); let bl = ''; for (let j = 0; j < 7; j++) { const a = j * Math.PI * 2 / 7; bl += `M${P(cx, Y + H / 2)}Q${P(cx + Math.cos(a + 0.6) * 16 * k, Y + H / 2 + Math.sin(a + 0.6) * 16 * k)} ${P(cx + Math.cos(a) * 22 * k, Y + H / 2 + Math.sin(a) * 22 * k)}`; } R.det += x.L(bl, cD, lw * 1.3) + x.F(circ(cx, Y + H / 2, 6 * k), cD); }); }
    else if (kind === 10) { const X = 100 - 64 * k, Y = 100 - 20 * k, W = 128 * k, H = 58 * k; R.det = x.F(rr(100 - 40 * k, Y - 38 * k, 80 * k, 46 * k, 2 * k), '#ffffff') + x.L(`M${P(100 - 30 * k, Y - 28 * k)}L${P(100 + 24 * k, Y - 28 * k)}M${P(100 - 30 * k, Y - 20 * k)}L${P(100 + 30 * k, Y - 20 * k)}`, '#b0bac4', lw);
      R.body = B(rr(X, Y, W, H, 8 * k)) + x.F(rr(X + 16 * k, Y + H - 14 * k, W - 32 * k, 6 * k, 2 * k), dkB); R.det += x.F(rr(100 - 36 * k, Y + H - 11 * k, 72 * k, 30 * k, 1.5 * k), '#ffffff') + x.L(`M${P(100 - 28 * k, Y + H + 4 * k)}L${P(100 + 20 * k, Y + H + 4 * k)}M${P(100 - 28 * k, Y + H + 11 * k)}L${P(100 + 28 * k, Y + H + 11 * k)}`, '#b0bac4', lw);
      R.acc = x.F(circ(X + W - 14 * k, Y + 14 * k, 3 * k), led) + x.F(rr(X + W - 44 * k, Y + 10 * k, 20 * k, 8 * k, 2 * k), cA); }
    else if (kind === 11) { const X = 100 - 66 * k, Y = 100, W = 132 * k, H = 34 * k; [-0.6, 0, 0.6].forEach((t, i) => { const ax = 100 + t * W * 0.62; R.det += x.F(rr(ax - 3.5 * k, Y - 62 * k + (i === 1 ? 10 * k : 0), 7 * k, 64 * k - (i === 1 ? 10 * k : 0), 3.5 * k), cD); });
      R.body = B(rr(X, Y, W, H, 8 * k)); for (let i = 0; i < 5; i++) R.acc += x.F(circ(X + 18 * k + i * 12 * k, Y + H / 2, 2.6 * k), i === 4 ? (x.mode === 'colour' ? '#ff9800' : cA) : led); R.acc += x.L(`M${P(X + W - 40 * k, Y + H / 2)}L${P(X + W - 14 * k, Y + H / 2)}`, ltB, lw * 1.6); }
    else if (kind === 12) { const X = 100 - 46 * k, Y = 100 - 68 * k, W = 92 * k, H = 136 * k; R.body = B(rr(X, Y, W, H, 6 * k)); for (let i = 0; i < 5; i++) { const uy = Y + 8 * k + i * 25 * k; R.det += x.F(rr(X + 7 * k, uy, W - 14 * k, 20 * k, 3 * k), ltB) + x.L(`M${P(X + 14 * k, uy + 10 * k)}L${P(X + 50 * k, uy + 10 * k)}`, dkB, lw * 1.4);
      R.acc += x.F(circ(X + W - 22 * k, uy + 10 * k, 2.6 * k), i === 2 ? (x.mode === 'colour' ? '#29b6f6' : cA) : led) + x.F(circ(X + W - 14 * k, uy + 10 * k, 2.6 * k), led); } }
    else if (kind === 13) { const rx = 52 * k, ry = 16 * k, top = 100 - 52 * k, bot = 100 + 52 * k; R.body = B(`M${P(100 - rx, top)}L${P(100 - rx, bot)}A${r2(rx)} ${r2(ry)} 0 0 0 ${P(100 + rx, bot)}L${P(100 + rx, top)}Z`);
      R.det = x.L(`M${P(100 - rx, 100 - 17 * k)}A${r2(rx)} ${r2(ry)} 0 0 0 ${P(100 + rx, 100 - 17 * k)}M${P(100 - rx, 100 + 18 * k)}A${r2(rx)} ${r2(ry)} 0 0 0 ${P(100 + rx, 100 + 18 * k)}`, ltB, lw * 1.6); R.acc = x.F(ell(100, top, rx, ry), ltB); }
    else { R.body = sym(x, 'cloud', 100, 100 - 6 * k, 58 * k, cB); R.acc = sym(x, 'arrowUp', 100, 100 + 4 * k, 26 * k, x.mode === 'colour' ? '#ffffff' : cA, true); R.det = ''; }
    return R; }
  ABD_geo.addShape('device', { l: 'Computer parts', grp: 'Office & computers', tip: 'Computer parts and network things: keyboard, mouse, processor chip, memory stick, hard drive, solid-state drive, USB stick, memory card, graphics card, printer, router, server, database, cloud storage',
    mainPart: 'body', pal: { body: '#4f8edc', details: '#37474f', accent: '#ffb300' },
    s: [['kind', 'Kind', 0, 0, PARTS.length, '0 = by the seed; ' + PARTS.map((c, i) => `${i + 1} ${c}`).join(', '), 1], ['hue', 'Colour', 0, 0, 5, '0 = by the seed; 1–5 the colours that suit the kind', 1], ['size', 'Size', 55, 78, 92, 'How big'], ['tilt', 'Tilt', -25, 0, 25, 'Tilt']],
    base(o, x) { const rs = x.rs, kind = pick(o.kind, PARTS.length, rs), L = PCOL[kind - 1], hi = o.hue ? (o.hue - 1) % L.length : Math.floor(rs() * L.length), body = L[hi];
      x.note('kind', PARTS[kind - 1], by(o, 'kind')); x.note('colour', body, by(o, 'hue'));
      const det = kind === 1 ? (hi === 1 ? '#4a4f57' : '#ffffff') : kind === 2 ? '#9aa3ad' : kind === 3 ? '#cfd8dc' : kind === 9 ? '#90a4ae' : kind === 10 || kind === 11 ? '#455a64' : '#37474f';
      return { pal: { body, details: det, accent: kind === 1 ? '#1e88e5' : kind === 2 ? '#9aa3ad' : kind === 5 ? '#455a64' : kind === 6 ? '#1e88e5' : '#ffb300' }, k: o.size / 78, kind }; },
    parts: ['body', 'details', 'accent'].map((id, i) => ({ id, l: ['Body', 'Details', 'Accent'][i], tip: ['The main part', 'Keys, chips, fans, papers, antennas, the platter…', 'Lights, contacts, labels, the arm, the arrow…'][i],
      draw: (x, c) => { const g = x.geo; g.R = g.R || partArt(x, g.kind, g.k, x.colOf('body'), x.colOf('details'), x.colOf('accent')); return `<g transform="rotate(${r2(x.o.tilt)} 100 100)">${g.R[['body', 'det', 'acc'][i]]}</g>`; } })) });
  // (Computer parts draws the device once with all three colours, then each layer takes its share; the order of the layers suits each kind: the body is under the details and the accents.)

  ABD_geo.office = { txt, SYM: Object.keys(SYM), TYPES: TYPES.map((t) => t[0]) };
})();
