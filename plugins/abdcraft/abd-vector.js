/* ABDCraft · abd-vector: the mini vector editor (modelled on VectorCraft / Illustrator: same tools, same keys).
   Opens from ✎ Edit on any art and from Import art. The art is read into editable paths (every shape becomes Bézier
   anchors with handles; transforms are baked in; colours come from the art's own styles), edited, and written back.
   Things it can't edit yet (text, pictures, clipped or masked groups) come along whole: they move, scale and turn.
   Model:  doc = { defs: '<…>' (gradients, clips… kept as they are), items: [item] (bottom first) }
     path  { t:'path', sub:[{ s:[{x,y,ix,iy,ox,oy}], c:closed }], fill, stroke, sw, op, fr, cap, join, name, hide, lock }
     group { t:'g', kids:[item], op, name, hide, lock }
     raw   { t:'raw', svg, m:[a,b,c,d,e,f], name, hide, lock }
   Tools: V Selection · A Direct Selection · P Pen · N Pencil · M Rectangle · L Ellipse · Polygon · Star · \ Line · I Eyedropper · H Hand · Z Zoom */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // ------------------------------------------------------------------ matrices [a b c d e f]
  const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  const ap = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const tr = (x, y) => [1, 0, 0, 1, x, y], sc = (sx, sy, cx, cy) => [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy];
  const rot = (a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]; };
  function xform(it, M) {
    if (it.t === 'path') { it.sub.forEach((sp) => sp.s.forEach((n) => { [n.x, n.y] = ap(M, n.x, n.y); [n.ix, n.iy] = ap(M, n.ix, n.iy); [n.ox, n.oy] = ap(M, n.ox, n.oy); })); if (it.sw) it.sw *= Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1; }
    else if (it.t === 'g') it.kids.forEach((k) => xform(k, M));
    else it.m = mul(M, it.m || [1, 0, 0, 1, 0, 0]);
  }
  // ------------------------------------------------------------------ path data in: every command to absolute cubic nodes
  function a2c(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
    if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
    const s = Math.sin(phi), c = Math.cos(phi), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = c * dx + s * dy, y1p = -s * dx + c * dy;
    rx = Math.abs(rx); ry = Math.abs(ry); const l = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const sg = fa === fs ? -1 : 1, num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, co = sg * Math.sqrt(Math.max(0, num / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
    const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx, cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
    let t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry), dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
    const n = Math.ceil(Math.abs(dt) / (Math.PI / 2)), d = dt / n, k = 4 / 3 * Math.tan(d / 4), out = [];
    const P = (t) => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c];
    const D = (t) => [-rx * Math.sin(t) * c - ry * Math.cos(t) * s, -rx * Math.sin(t) * s + ry * Math.cos(t) * c];
    for (let i = 0; i < n; i++) { const a = t1 + i * d, b = a + d, p0 = P(a), p1 = P(b), d0 = D(a), d1 = D(b); out.push([p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], p1[0], p1[1]]); }
    return out;
  }
  function parseD(d) {
    const tk = (d || '').match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const subs = []; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cur = null, lc = null, lq = null;
    const num = () => +tk[i++], isNum = () => i < tk.length && !/[a-zA-Z]/.test(tk[i]);
    const node = (nx, ny) => ({ x: nx, y: ny, ix: nx, iy: ny, ox: nx, oy: ny });
    const curve = (c1x, c1y, c2x, c2y, nx, ny) => { const L = cur.s[cur.s.length - 1]; L.ox = c1x; L.oy = c1y; const n = node(nx, ny); n.ix = c2x; n.iy = c2y; cur.s.push(n); x = nx; y = ny; };
    while (i < tk.length) {
      if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++]; const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), bx = rel ? x : 0, by = rel ? y : 0;
      if (C === 'Z') { if (cur) { const f = cur.s[0], L = cur.s[cur.s.length - 1]; if (cur.s.length > 1 && Math.hypot(f.x - L.x, f.y - L.y) < 1e-6) { f.ix = L.ix; f.iy = L.iy; cur.s.pop(); } cur.c = true; x = sx; y = sy; cur = null; } lc = lq = null; continue; }
      if (!isNum()) { i++; continue; }
      if (C === 'M') { x = bx + num(); y = by + num(); sx = x; sy = y; cur = { s: [node(x, y)], c: false }; subs.push(cur); cmd = rel ? 'l' : 'L'; lc = lq = null; continue; }
      if (!cur) { cur = { s: [node(x, y)], c: false }; subs.push(cur); sx = x; sy = y; }
      if (C === 'L') { const nx = bx + num(), ny = by + num(); curve(x, y, nx, ny, nx, ny); lc = lq = null; }
      else if (C === 'H') { const nx = bx + num(); curve(x, y, nx, y, nx, y); lc = lq = null; }
      else if (C === 'V') { const ny = (rel ? y : 0) + num(); curve(x, y, x, ny, x, ny); lc = lq = null; }
      else if (C === 'C') { const a = bx + num(), b = by + num(), c = bx + num(), e = by + num(), f = bx + num(), g = by + num(); curve(a, b, c, e, f, g); lc = [c, e]; lq = null; }
      else if (C === 'S') { const a = lc ? 2 * x - lc[0] : x, b = lc ? 2 * y - lc[1] : y, c = bx + num(), e = by + num(), f = bx + num(), g = by + num(); curve(a, b, c, e, f, g); lc = [c, e]; lq = null; }
      else if (C === 'Q' || C === 'T') { let qx, qy; if (C === 'Q') { qx = bx + num(); qy = by + num(); } else { qx = lq ? 2 * x - lq[0] : x; qy = lq ? 2 * y - lq[1] : y; } const f = bx + num(), g = by + num(); curve(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), f + 2 / 3 * (qx - f), g + 2 / 3 * (qy - g), f, g); lq = [qx, qy]; lc = null; }
      else if (C === 'A') { const rx = num(), ry = num(), ph = num() * Math.PI / 180, fa = num(), fs = num(), nx = bx + num(), ny = by + num(); a2c(x, y, rx, ry, ph, fa, fs, nx, ny).forEach((q) => curve(...q)); lc = lq = null; }
      else i++;
    }
    return subs.filter((sp) => sp.s.length);
  }
  const shapeD = (el) => { const n = (a) => parseFloat(el.getAttribute(a)) || 0, t = el.localName;
    if (t === 'rect') { const x = n('x'), y = n('y'), w = n('width'), h = n('height'); let rx = n('rx') || n('ry'), ry = n('ry') || rx; rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      return rx ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`; }
    if (t === 'circle' || t === 'ellipse') { const cx = n('cx'), cy = n('cy'), rx = t === 'circle' ? n('r') : n('rx'), ry = t === 'circle' ? n('r') : n('ry'); return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`; }
    if (t === 'line') return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
    if (t === 'polyline' || t === 'polygon') { const p = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1]; return d + (t === 'polygon' ? 'Z' : ''); }
    return el.getAttribute('d') || ''; };
  // ------------------------------------------------------------------ art in: walk the drawn art, keep what can be edited as paths
  const DEFS = new Set(['defs', 'lineargradient', 'radialgradient', 'clippath', 'mask', 'pattern', 'symbol', 'marker', 'filter', 'style', 'title', 'desc', 'metadata']);
  const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
  const col = (v) => { if (!v || v === 'none') return 'none'; const u = v.match(/url\(["']?(#[^"')]+)["']?\)/); if (u) return `url(${u[1]})`; const m = v.match(/rgba?\(([^)]+)\)/); if (!m) return v; const p = m[1].split(',').map((s) => parseFloat(s)); if (p.length > 3 && p[3] === 0) return 'none'; return '#' + p.slice(0, 3).map((c) => Math.round(c).toString(16).padStart(2, '0')).join(''); };
  function readArt(art) {
    const host = document.createElementNS(NS, 'svg'); host.setAttribute('viewBox', art.vb.join(' ')); host.setAttribute('width', 1000); host.setAttribute('height', 1000);
    host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none';
    host.innerHTML = `<style>${art.css || ''}</style><g>${art.body}</g>`; document.body.append(host);
    const R = host.getScreenCTM().inverse(), toM = (m) => [m.a, m.b, m.c, m.d, m.e, m.f], RM = toM(R), defs = []; let kept = 0;
    const local = (el) => mul(RM, toM(el.getScreenCTM()));
    function walk(el) {
      const t = el.localName.toLowerCase();
      if (DEFS.has(t)) { if (t !== 'style' && t !== 'title' && t !== 'desc' && t !== 'metadata') defs.push(new XMLSerializer().serializeToString(el).replace(/ xmlns(:\w+)?="[^"]*"/g, '')); return null; }
      const cs = getComputedStyle(el); if (cs.display === 'none') return null;
      const op = parseFloat(cs.opacity); const opv = isFinite(op) && op < 1 ? op : undefined;
      if (t === 'g' || t === 'a' || t === 'svg') {
        if (el.getAttribute('clip-path') || el.getAttribute('mask') || el.getAttribute('filter') || (cs.clipPath && cs.clipPath !== 'none') || (cs.mask && cs.mask !== 'none' && !/^none/.test(cs.mask)) || (cs.filter && cs.filter !== 'none')) return raw(el);
        const kids = [...el.children].map(walk).filter(Boolean); if (!kids.length) return null; return { t: 'g', kids, op: opv };
      }
      if (SHAPES.has(t)) {
        const sub = parseD(shapeD(el)); if (!sub.length) return null; const M = local(el), det = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
        const it = { t: 'path', sub, fill: col(cs.fill), stroke: col(cs.stroke), sw: parseFloat(cs.strokeWidth) || 0, op: opv, fr: cs.fillRule === 'evenodd' ? 'evenodd' : undefined, cap: cs.strokeLinecap !== 'butt' ? cs.strokeLinecap : undefined, join: cs.strokeLinejoin !== 'miter' ? cs.strokeLinejoin : undefined };
        const fo = parseFloat(cs.fillOpacity), so = parseFloat(cs.strokeOpacity); if (fo < 1) it.fo = fo; if (so < 1) it.so = so;
        if (it.stroke === 'none') delete it.sw; xform(it, M); if (it.sw) it.sw = r3(it.sw); return it;
      }
      return raw(el);
    }
    function raw(el) { kept++; const M = local(el), c = el.cloneNode(true); c.removeAttribute('transform'); return { t: 'raw', svg: new XMLSerializer().serializeToString(c).replace(/ xmlns(:\w+)?="[^"]*"/g, ''), m: M, name: el.localName === 'image' ? 'Picture' : el.localName === 'text' ? 'Text' : 'Kept whole' }; }
    const items = [...host.lastChild.children].map(walk).filter(Boolean);
    host.remove();
    return { defs: defs.join(''), items, kept };
  }
  // ------------------------------------------------------------------ art out
  const f = (v) => r3(v);
  function pathD(it) { let d = ''; it.sub.forEach((sp) => { const s = sp.s; if (!s.length) return; d += `M${f(s[0].x)} ${f(s[0].y)}`; const seg = (a, b) => (a.ox === a.x && a.oy === a.y && b.ix === b.x && b.iy === b.y ? `L${f(b.x)} ${f(b.y)}` : `C${f(a.ox)} ${f(a.oy)} ${f(b.ix)} ${f(b.iy)} ${f(b.x)} ${f(b.y)}`);
    for (let i = 1; i < s.length; i++) d += seg(s[i - 1], s[i]); if (sp.c) { if (s.length > 1) d += seg(s[s.length - 1], s[0]); d += 'Z'; } }); return d; }
  function itemSvg(it, tag) {
    if (it.hide) return '';
    const a = (n, v) => (v == null || v === '' ? '' : ` ${n}="${v}"`), dt = tag ? tag(it) : '';
    if (it.t === 'path') return `<path${dt} d="${pathD(it)}"${a('fill', it.fill || 'none')}${a('stroke', it.stroke && it.stroke !== 'none' ? it.stroke : null)}${a('stroke-width', it.stroke && it.stroke !== 'none' ? f(it.sw || 1) : null)}${a('opacity', it.op)}${a('fill-opacity', it.fo)}${a('stroke-opacity', it.so)}${a('fill-rule', it.fr)}${a('stroke-linecap', it.cap)}${a('stroke-linejoin', it.join)}/>`;
    if (it.t === 'g') return `<g${dt}${a('opacity', it.op)}>${it.kids.map((k) => itemSvg(k, tag)).join('')}</g>`;
    return `<g${dt} transform="matrix(${(it.m || [1, 0, 0, 1, 0, 0]).map(f).join(' ')})">${it.svg}</g>`;
  }
  const docSvg = (doc, tag) => (doc.defs ? `<defs>${doc.defs}</defs>` : '') + doc.items.map((it) => itemSvg(it, tag)).join('');
  // ------------------------------------------------------------------ the editor
  let W = null;
  function close() { if (W) { W.root.remove(); removeEventListener('keydown', W.key, true); removeEventListener('keyup', W.keyup); W = null; } }
  const TOOLS = [['v', 'Selection', 'V', 'Pick, move, size and turn whole objects (drag the box’s handles; just outside a corner turns it). Shift adds'],
    ['a', 'Direct Selection', 'A', 'Pick and drag single anchor points and their Bézier handles. Alt drags one handle on its own'],
    ['p', 'Pen', 'P', 'Click for corner points, drag for smooth ones; click the first point to close. Enter or Esc ends the path'],
    ['n', 'Pencil', 'N', 'Draw freehand; it becomes a smooth path'],
    ['m', 'Rectangle', 'M', 'Drag a rectangle (Shift: square)'], ['l', 'Ellipse', 'L', 'Drag an ellipse (Shift: circle)'],
    ['g', 'Polygon', '', 'Drag a polygon (6 sides)'], ['s', 'Star', '', 'Drag a star (5 points)'], ['\\', 'Line', '\\', 'Drag a straight line (Shift: 45° steps)'],
    ['i', 'Eyedropper', 'I', 'Click an object to give its fill and stroke to the picked ones'], ['h', 'Hand', 'H', 'Drag to move the view (or hold Space)'], ['z', 'Zoom', 'Z', 'Click to zoom in, Alt+click to zoom out (or the mouse wheel)']];
  const ICO = { v: 'M5 3l12 8-5 1 3 6-2 1-3-6-4 4z', a: 'M5 3l12 8-5 1 3 6-2 1-3-6-4 4z', p: 'M12 3l5 10-5 8-5-8zM12 3v8', n: 'M4 20l3-1 11-11-2-2L5 17zM14 6l2 2', m: 'M4 6h16v12H4z', l: 'M12 5a8 7 0 1 0 .01 0z', g: 'M12 3l8 5v8l-8 5-8-5V8z', s: 'M12 3l2.6 6 6.4.5-5 4.2 1.6 6.3L12 16.6 6.4 20l1.6-6.3-5-4.2 6.4-.5z', '\\': 'M5 19L19 5', i: 'M18 3l3 3-9 9-3 1 1-3zM4 20l5-5', h: 'M8 11V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-6 7s-5-1-7-4l-2-4a1.4 1.4 0 0 1 2.4-1.4L8 14', z: 'M10 4a6 6 0 1 0 .01 0zM14.5 14.5L20 20M7 10h6M10 7v6' };
  function open(def, after, opt = {}) {
    close(); if (!def || !def.art) return;
    const base = def.art, kind = def.kind;
    let doc = readArt(base); const undoS = [], redoS = [];
    let tool = 'v', V = null, sel = new Set(), selP = new Set(), selN = new Set(), PID = [], drag = null, pen = null, clip = null, space = false, dirty = false;
    let paint = { fill: '#1d2330', stroke: 'none', sw: 2 };
    const push = () => { undoS.push(JSON.stringify(doc)); if (undoS.length > 120) undoS.shift(); redoS.length = 0; dirty = true; };
    const restore = (s) => { doc = JSON.parse(s); sel.clear(); selP.clear(); selN.clear(); draw(); };
    const undo = () => { if (!undoS.length) return; redoS.push(JSON.stringify(doc)); restore(undoS.pop()); };
    const redo = () => { if (!redoS.length) return; undoS.push(JSON.stringify(doc)); restore(redoS.pop()); };
    // ---- window
    const root = E('div', { style: 'position:fixed;inset:0;z-index:9600;background:rgba(20,24,33,.5);display:flex;align-items:center;justify-content:center;font:12px system-ui;color:#1d2330' });
    const win = E('div', { style: 'background:#f4f5f8;border-radius:10px;box-shadow:0 12px 44px rgba(0,0,0,.4);width:96vw;height:92vh;display:flex;flex-direction:column;overflow:hidden' });
    const btn = (label, title, on, st = '') => E('button', { title, onclick: on, style: 'border:1px solid #cfd5e1;background:#fff;border-radius:5px;padding:3px 8px;cursor:pointer;font:12px system-ui;' + st }, label);
    const zoomL = E('span', { style: 'min-width:44px;text-align:right;color:#4a5266', title: 'Zoom: how big the art shows (the mouse wheel zooms; Ctrl+0 fits it)' });
    const head = E('div', { style: 'display:flex;gap:6px;align-items:center;padding:6px 10px;background:#fff;border-bottom:1px solid #dde2ea' },
      E('b', { style: 'margin-right:6px' }, 'Edit art: ' + (def.name || 'art')), E('span', { style: 'color:#7c3aed' }, kind === 'seg' ? 'segment (repeat unit shown, ghosts left and right)' : kind === 'corner' ? 'corner' : 'design'),
      E('span', { style: 'flex:1' }), btn('↶', 'Undo (Ctrl+Z)', undo), btn('↷', 'Redo (Ctrl+Y)', redo), zoomL, btn('Fit', 'Fit the art in the view (Ctrl+0)', () => fitView()),
      btn('Cancel', 'Close without saving (Esc twice)', () => { if (!dirty || confirm('Close without saving the changes?')) close(); }),
      btn('Save', 'Save the art and close', () => save(false), 'background:#7c3aed;color:#fff;border-color:#7c3aed'),
      btn('Save + margins…', 'Save, then set the art’s margins and repeat unit (the fitter)', () => save(true), 'background:#ede5ff;border-color:#c9b5f5'));
    const strip = E('div', { style: 'width:40px;background:#fff;border-right:1px solid #dde2ea;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0' });
    const TB = {}; TOOLS.forEach(([k, n, key, tip]) => { const b = E('button', { title: `${n}${key ? ' (' + key + ')' : ''}: ${tip}`, onclick: () => setTool(k), style: 'width:32px;height:30px;border:0;border-radius:5px;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center' });
      b.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="${k === 'a' ? '#fff' : 'none'}" stroke="#1d2330" stroke-width="1.6" stroke-linejoin="round"><path d="${ICO[k]}"/></svg>`; TB[k] = b; strip.append(b); });
    // fill / stroke chips (like VectorCraft’s): click to pick the colour, ⌀ = none
    const chip = (which) => { const inp = E('input', { type: 'color', style: 'width:30px;height:22px;border:1px solid #cfd5e1;padding:0;cursor:pointer', title: which === 'fill' ? 'Fill colour for new shapes and the picked ones' : 'Stroke colour for new shapes and the picked ones' });
      inp.oninput = () => setPaint(which, inp.value); const no = E('button', { title: which === 'fill' ? 'No fill' : 'No stroke', onclick: () => setPaint(which, 'none'), style: 'width:30px;border:0;background:none;cursor:pointer;font-size:11px;color:#b91c1c' }, '⌀'); return [inp, no]; };
    const [fI, fN] = chip('fill'), [sI, sN] = chip('stroke');
    strip.append(E('div', { style: 'height:8px' }), E('div', { style: 'font-size:9px;color:#6b7385', title: 'Fill' }, 'Fill'), fI, fN, E('div', { style: 'font-size:9px;color:#6b7385', title: 'Stroke' }, 'Stroke'), sI, sN);
    const sv = document.createElementNS(NS, 'svg'); sv.style.cssText = 'flex:1;min-width:0;height:100%;background:#e9ecf2;touch-action:none;display:block';
    const right = E('div', { style: 'width:250px;background:#fff;border-left:1px solid #dde2ea;overflow:auto;padding:8px;display:flex;flex-direction:column;gap:10px' });
    const status = E('div', { style: 'padding:4px 10px;background:#fff;border-top:1px solid #dde2ea;color:#4a5266;min-height:18px' });
    win.append(head, E('div', { style: 'flex:1;min-height:0;display:flex' }, strip, E('div', { style: 'flex:1;min-width:0;position:relative;display:flex' }, sv), right), status);
    root.append(win); document.body.append(root);
    // ---- view
    const ink = () => { const g = sv.querySelector('#vdoc'); try { const b = g.getBBox(); return b.width ? [b.x, b.y, b.width, b.height] : base.vb; } catch (e) { return base.vb; } };
    function fitView() { const b = ink(), w = sv.clientWidth || 800, h = sv.clientHeight || 600, pad = Math.max(b[2], b[3]) * (kind === 'seg' ? 0.25 : 0.12) + 1;
      let vw = b[2] + 2 * pad, vh = b[3] + 2 * pad; if (kind === 'seg') vw = b[2] * 3 + 2 * pad; if (vw / vh > w / h) vh = vw * h / w; else vw = vh * w / h; V = [b[0] + b[2] / 2 - vw / 2, b[1] + b[3] / 2 - vh / 2, vw, vh]; draw(); }
    const U = () => (V ? V[2] / (sv.clientWidth || 800) : 1);   // one screen pixel in art units
    const pt = (e) => { const r = sv.getBoundingClientRect(); return { x: V[0] + (e.clientX - r.left) * V[2] / r.width, y: V[1] + (e.clientY - r.top) * V[3] / r.height }; };
    function zoomAt(k, p) { V = [p.x - (p.x - V[0]) * k, p.y - (p.y - V[1]) * k, V[2] * k, V[3] * k]; draw(); }
    // ---- drawing
    function bbOf(list) { let a = [1e9, 1e9, -1e9, -1e9]; list.forEach((it) => { const el = sv.querySelector(`[data-i="${doc.items.indexOf(it)}"]`); if (!el) return; let b; try { b = el.getBBox(); } catch (e) { return; } const M = it.t === 'raw' ? it.m : [1, 0, 0, 1, 0, 0];
      [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(([x, y]) => { const q = it.t === 'raw' ? ap(M, x, y) : [x, y]; a = [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])]; }); });
      return a[0] > a[2] ? null : { x: a[0], y: a[1], w: a[2] - a[0], h: a[3] - a[1] }; }
    const pathsIn = (it, out = []) => { if (it.t === 'path') out.push(it); else if (it.t === 'g') it.kids.forEach((k) => pathsIn(k, out)); return out; };
    const editPaths = () => { const s = new Set(selP); sel.forEach((it) => pathsIn(it).forEach((p) => s.add(p))); return [...s]; };
    function guides() {
      const u = U(); let o = `<rect x="${base.vb[0]}" y="${base.vb[1]}" width="${base.vb[2]}" height="${base.vb[3]}" fill="#fff" stroke="#c3c9d6" stroke-width="${u}"/>`;
      if (kind === 'seg' && base.u) { const [x, y, w, h] = base.u; o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7c3aed" stroke-width="${u}" stroke-dasharray="${5 * u} ${3 * u}"/><text x="${x}" y="${y - 4 * u}" font-size="${10 * u}" fill="#7c3aed">repeat unit</text>`; }
      if (kind !== 'seg' && base.box) { const [x, y, w, h] = base.box; o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7c3aed" stroke-width="${u}" stroke-dasharray="${5 * u} ${3 * u}"/><text x="${x}" y="${y - 4 * u}" font-size="${10 * u}" fill="#7c3aed">margin box</text>`; }
      return o;
    }
    let ovl = '';
    function draw() {
      if (!V) { V = base.vb.slice(); }
      sv.setAttribute('viewBox', V.join(' ')); zoomL.textContent = Math.round(100 / U()) / 100 >= 10 ? Math.round(1 / U() * 100) + '%' : Math.round(1 / U() * 100) + '%';
      PID = []; const tag = (it) => { if (it.t === 'path') { PID.push(it); return ` data-p="${PID.length - 1}"`; } return ''; };
      const top = (it) => ` data-i="${doc.items.indexOf(it)}"`;
      const body = doc.items.map((it) => { const s = itemSvg(it, tag); return s.replace(/^<(\w+)/, (m) => m + top(it)); }).join('');
      const ghosts = kind === 'seg' && base.u ? `<g opacity=".35" pointer-events="none"><use href="#vdoc" x="${-base.u[2]}"/><use href="#vdoc" x="${base.u[2]}"/></g>` : '';
      sv.innerHTML = `<style>${base.css || ''}</style>${guides()}${doc.defs ? `<defs>${doc.defs}</defs>` : ''}<g id="vdoc">${body}</g>${ghosts}<g id="vov" pointer-events="none"></g>`;
      overlay(); panel(); TB && Object.entries(TB).forEach(([k, b]) => { b.style.background = k === tool ? '#ede5ff' : 'none'; });
    }
    function overlay() {
      const u = U(), g = sv.querySelector('#vov'); let o = '';
      if (tool === 'v' && sel.size) { const b = bbOf([...sel]); if (b) { o += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#2f6bff" stroke-width="${u}"/>`; handles(b).forEach(([x, y]) => { o += `<rect x="${x - 4 * u}" y="${y - 4 * u}" width="${8 * u}" height="${8 * u}" fill="#fff" stroke="#2f6bff" stroke-width="${u}"/>`; }); } }
      if (tool === 'a' || tool === 'p') editPaths().forEach((p) => p.sub.forEach((sp) => sp.s.forEach((n) => {
        const on = selN.has(n); if (on || tool === 'p') { [[n.ix, n.iy], [n.ox, n.oy]].forEach(([hx, hy]) => { if (hx !== n.x || hy !== n.y) o += `<line x1="${n.x}" y1="${n.y}" x2="${hx}" y2="${hy}" stroke="#2f6bff" stroke-width="${u}"/><circle cx="${hx}" cy="${hy}" r="${3 * u}" fill="#2f6bff"/>`; }); }
        o += `<rect x="${n.x - 3.5 * u}" y="${n.y - 3.5 * u}" width="${7 * u}" height="${7 * u}" fill="${on ? '#2f6bff' : '#fff'}" stroke="#2f6bff" stroke-width="${u}"/>`; })));
      if (tool === 'v' || tool === 'a') sel.size === 0 && selP.size === 0 ? 0 : 0;
      g.innerHTML = o + ovl;
    }
    const handles = (b) => [[b.x, b.y], [b.x + b.w / 2, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h / 2], [b.x + b.w, b.y + b.h], [b.x + b.w / 2, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y + b.h / 2]];
    // ---- right panel: Properties, Align, Layers
    let panelKey = '';
    function panel() {
      const picked = [...sel], one = picked[0], p0 = one && (one.t === 'path' ? one : pathsIn(one)[0]);
      const k = JSON.stringify([picked.map((it) => doc.items.indexOf(it)), doc.items.length, doc.items.map((i) => [i.hide, i.lock, i.name]), p0 && [p0.fill, p0.stroke, p0.sw, one.op], tool]);
      const fv = p0 ? p0.fill : paint.fill, svv = p0 ? p0.stroke : paint.stroke; fI.value = /^#[0-9a-f]{6}$/i.test(fv) ? fv : '#000000'; sI.value = /^#[0-9a-f]{6}$/i.test(svv) ? svv : '#000000';
      fI.style.opacity = fv === 'none' ? 0.35 : 1; sI.style.opacity = svv === 'none' ? 0.35 : 1;
      if (k === panelKey) { const b = picked.length ? bbOf(picked) : null; if (b) ['x', 'y', 'w', 'h'].forEach((q) => { const i = right.querySelector(`[data-bb="${q}"]`); if (i && document.activeElement !== i) i.value = r3(b[q]); }); return; }
      panelKey = k; right.innerHTML = '';
      const H = (t) => E('div', { style: 'font-weight:600;color:#4a5266;border-bottom:1px solid #eef0f4;padding-bottom:2px' }, t);
      const row = (...c) => E('div', { style: 'display:flex;gap:4px;align-items:center;flex-wrap:wrap' }, ...c);
      const sb = (label, title, on) => btn(label, title, on, 'padding:2px 6px');
      if (picked.length) {
        const b = bbOf(picked) || { x: 0, y: 0, w: 0, h: 0 };
        const num = (q, tip) => { const i = E('input', { type: 'number', 'data-bb': q, value: r3(b[q]), step: 'any', title: tip, style: 'width:62px' }); i.onchange = () => { const nb = bbOf(picked); if (!nb) return; push(); const v = +i.value;
          if (q === 'x') picked.forEach((it) => xform(it, tr(v - nb.x, 0))); if (q === 'y') picked.forEach((it) => xform(it, tr(0, v - nb.y)));
          if (q === 'w' && nb.w) picked.forEach((it) => xform(it, sc(v / nb.w, 1, nb.x, nb.y))); if (q === 'h' && nb.h) picked.forEach((it) => xform(it, sc(1, v / nb.h, nb.x, nb.y))); draw(); }; return i; };
        right.append(H('Transform'), row('X', num('x', 'Left edge'), 'Y', num('y', 'Top edge')), row('W', num('w', 'Width'), 'H', num('h', 'Height')));
        const ang = E('input', { type: 'number', value: 0, step: 15, title: 'Turn the picked ones by this many degrees round their centre (Enter)', style: 'width:52px' });
        ang.onchange = () => { const nb = bbOf(picked); if (!nb || !+ang.value) return; push(); picked.forEach((it) => xform(it, rot(+ang.value * Math.PI / 180, nb.x + nb.w / 2, nb.y + nb.h / 2))); ang.value = 0; draw(); };
        const flip = (h) => { const nb = bbOf(picked); if (!nb) return; push(); picked.forEach((it) => xform(it, h ? sc(-1, 1, nb.x + nb.w / 2, 0) : sc(1, -1, 0, nb.y + nb.h / 2))); draw(); };
        right.append(row('Turn °', ang, sb('⇋', 'Flip across (mirror left–right)', () => flip(true)), sb('⇵', 'Flip up–down', () => flip(false))));
        if (p0) { const op = E('input', { type: 'range', min: 0, max: 100, value: Math.round((one.op == null ? 1 : one.op) * 100), title: 'Opacity of the picked ones (100 = solid)', style: 'flex:1' });
          op.onpointerdown = push; op.oninput = () => { picked.forEach((it) => { it.op = +op.value >= 100 ? undefined : +op.value / 100; }); draw(); };
          const sw = E('input', { type: 'number', min: 0, step: 'any', value: r3(p0.sw || 0), title: 'Stroke width (in the art’s units)', style: 'width:56px' });
          sw.onchange = () => { push(); picked.forEach((it) => pathsIn(it).forEach((p) => { p.sw = +sw.value; if (+sw.value && (!p.stroke || p.stroke === 'none')) p.stroke = paint.stroke !== 'none' ? paint.stroke : '#1d2330'; })); draw(); };
          right.append(H('Appearance'), row('Stroke', sw, E('span', { style: 'color:#6b7385' }, 'width')), row('Opacity', op)); }
        // align: to each other (2 or more) or to the margin box / repeat unit (one)
        const ref = () => { if (picked.length > 1) return bbOf(picked); const r = kind === 'seg' ? base.u : base.box; return r ? { x: r[0], y: r[1], w: r[2], h: r[3] } : { x: base.vb[0], y: base.vb[1], w: base.vb[2], h: base.vb[3] }; };
        const al = (how) => { const R = ref(); push(); picked.forEach((it) => { const b2 = bbOf([it]); if (!b2) return; const dx = how === 'l' ? R.x - b2.x : how === 'c' ? R.x + R.w / 2 - (b2.x + b2.w / 2) : how === 'r' ? R.x + R.w - (b2.x + b2.w) : 0,
          dy = how === 't' ? R.y - b2.y : how === 'm' ? R.y + R.h / 2 - (b2.y + b2.h / 2) : how === 'b' ? R.y + R.h - (b2.y + b2.h) : 0; xform(it, tr(dx, dy)); }); draw(); };
        const to = picked.length > 1 ? 'each other' : kind === 'seg' ? 'the repeat unit' : 'the margin box';
        right.append(H('Align (to ' + to + ')'), row(sb('⇤', 'Align left edges', () => al('l')), sb('↔', 'Align centres across', () => al('c')), sb('⇥', 'Align right edges', () => al('r')), sb('⤒', 'Align top edges', () => al('t')), sb('↕', 'Align middles', () => al('m')), sb('⤓', 'Align bottom edges', () => al('b'))));
        right.append(H('Arrange'), row(sb('Front', 'Bring to front (Ctrl+Shift+])', () => order('front')), sb('Fwd', 'Bring forward (Ctrl+])', () => order('fwd')), sb('Back', 'Send backward (Ctrl+[)', () => order('bwd')), sb('Bottom', 'Send to back (Ctrl+Shift+[)', () => order('back'))),
          row(sb('Group', 'Group the picked ones (Ctrl+G)', group), sb('Ungroup', 'Ungroup (Ctrl+Shift+G)', ungroup), sb('Copy', 'Duplicate (Ctrl+D)', dup), sb('Delete', 'Delete (Del)', del)));
      } else right.append(H('Nothing picked'), E('div', { style: 'color:#6b7385;line-height:1.4' }, 'V picks whole objects, A picks points. Draw with P (pen), N (pencil), M, L and the shape tools. The fill and stroke chips on the left set the colours. Ctrl+A picks everything.'));
      if (doc.kept) right.append(E('div', { style: 'color:#92400e;background:#fffbeb;border-radius:5px;padding:4px 6px' }, `${doc.kept} part${doc.kept === 1 ? '' : 's'} (text, pictures, clipped groups) kept whole: they move, size and turn, but their points can’t be edited yet.`));
      // layers: top first
      right.append(H(`Layers (${doc.items.length})`));
      const list = E('div', { style: 'display:flex;flex-direction:column;gap:1px' });
      [...doc.items].reverse().forEach((it) => { const i = doc.items.indexOf(it), on = sel.has(it);
        const nm = it.name || (it.t === 'g' ? `Group (${it.kids.length})` : it.t === 'path' ? (it.sub.length > 1 ? 'Compound path' : 'Path') : 'Kept whole');
        const sw = E('span', { style: `width:12px;height:12px;border-radius:2px;border:1px solid #cfd5e1;background:${it.t === 'path' && /^#/.test(it.fill) ? it.fill : '#fff'}` });
        list.append(E('div', { style: `display:flex;gap:4px;align-items:center;padding:2px 4px;border-radius:4px;cursor:pointer;background:${on ? '#e6eeff' : 'none'}`, onclick: (e) => { if (!e.shiftKey) sel.clear(); sel.has(it) ? sel.delete(it) : sel.add(it); selP.clear(); selN.clear(); draw(); } },
          E('button', { title: it.hide ? 'Show' : 'Hide', style: 'border:0;background:none;cursor:pointer;padding:0;opacity:' + (it.hide ? 0.35 : 1), onclick: (e) => { e.stopPropagation(); push(); it.hide = !it.hide || undefined; sel.delete(it); draw(); } }, '👁'),
          E('button', { title: it.lock ? 'Unlock' : 'Lock (can’t be picked on the art)', style: 'border:0;background:none;cursor:pointer;padding:0;opacity:' + (it.lock ? 1 : 0.3), onclick: (e) => { e.stopPropagation(); it.lock = !it.lock || undefined; sel.delete(it); draw(); } }, '🔒'),
          sw, E('span', { style: 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', title: 'Click to pick, Shift+click to add. Double-click to rename', ondblclick: () => { const n = prompt('Name', nm); if (n != null) { it.name = n || undefined; panelKey = ''; draw(); } } }, nm), E('span', { style: 'color:#9aa1b2' }, String(i + 1))));
      });
      right.append(list);
    }
    // ---- commands
    function order(how) { if (!sel.size) return; push(); const it = [...sel]; let a = doc.items.filter((x) => !sel.has(x));
      if (how === 'front') a = [...a, ...it]; else if (how === 'back') a = [...it, ...a];
      else { a = doc.items.slice(); const L = how === 'fwd' ? [...it].reverse() : it; L.forEach((x) => { const i = a.indexOf(x), j = how === 'fwd' ? i + 1 : i - 1; if (j >= 0 && j < a.length && !sel.has(a[j])) { a[i] = a[j]; a[j] = x; } }); }
      doc.items = a; draw(); }
    function group() { if (sel.size < 2) return; push(); const it = doc.items.filter((x) => sel.has(x)), at = doc.items.indexOf(it[it.length - 1]); const g = { t: 'g', kids: it }; doc.items.splice(at + 1, 0, g); doc.items = doc.items.filter((x) => !sel.has(x)); sel.clear(); sel.add(g); draw(); }
    function ungroup() { const gs = [...sel].filter((x) => x.t === 'g'); if (!gs.length) return; push(); gs.forEach((g) => { const i = doc.items.indexOf(g); if (g.op != null) g.kids.forEach((k) => { k.op = (k.op == null ? 1 : k.op) * g.op; }); doc.items.splice(i, 1, ...g.kids); sel.delete(g); g.kids.forEach((k) => sel.add(k)); }); draw(); }
    function dup() { if (!sel.size) return; push(); const u = U() * 10, n = [...sel].map((x) => { const c = clone(x); xform(c, tr(u, u)); return c; }); doc.items.push(...n); sel.clear(); n.forEach((x) => sel.add(x)); draw(); }
    function del() {
      if (selN.size) { push(); const kill = (it) => { if (it.t === 'path') { it.sub.forEach((sp) => { sp.s = sp.s.filter((n) => !selN.has(n)); if (sp.s.length < 2) sp.c = false; }); it.sub = it.sub.filter((sp) => sp.s.length > 1 || (sp.s.length === 1 && false)); } else if (it.t === 'g') it.kids.forEach(kill); };
        doc.items.forEach(kill); const empty = (it) => (it.t === 'path' ? !it.sub.length : it.t === 'g' ? (it.kids = it.kids.filter((k) => !empty(k)), !it.kids.length) : false); doc.items = doc.items.filter((it) => !empty(it)); selN.clear(); selP.clear(); sel.clear(); draw(); return; }
      if (!sel.size) return; push(); doc.items = doc.items.filter((x) => !sel.has(x)); sel.clear(); draw(); }
    function setPaint(which, v) { paint[which] = v; const ps = [...sel].flatMap((it) => pathsIn(it)); selP.forEach((p) => ps.push(p)); if (ps.length) { push(); ps.forEach((p) => { p[which] = v; if (which === 'stroke' && v !== 'none' && !p.sw) p.sw = paint.sw * U(); }); } panelKey = ''; draw(); }
    // ---- tools
    function setTool(k) { if (pen) endPen(); tool = k; selN.clear(); ovl = ''; sv.style.cursor = { h: 'grab', z: 'zoom-in', p: 'crosshair', n: 'crosshair', m: 'crosshair', l: 'crosshair', g: 'crosshair', s: 'crosshair', '\\': 'crosshair', i: 'copy' }[k] || 'default';
      status.textContent = TOOLS.find((t) => t[0] === k)[3]; draw(); }
    const topOf = (el) => { const t = el && el.closest && el.closest('#vdoc > [data-i]'); return t ? doc.items[+t.dataset.i] : null; };
    const pathOf = (el) => { const t = el && el.closest && el.closest('[data-p]'); return t ? PID[+t.dataset.p] : null; };
    function hitHandle(p) { const b = bbOf([...sel]); if (!b) return null; const u = U(), H = handles(b);
      for (let i = 0; i < 8; i++) if (Math.abs(p.x - H[i][0]) <= 6 * u && Math.abs(p.y - H[i][1]) <= 6 * u) return { kind: 'scale', i, b };
      for (const i of [0, 2, 4, 6]) { const d = Math.hypot(p.x - H[i][0], p.y - H[i][1]); if (d > 6 * u && d < 22 * u) return { kind: 'rotate', b }; } return null; }
    function hitNode(p) { const u = U(); for (const P of editPaths()) for (const sp of P.sub) for (const n of sp.s) {
      if (selN.has(n)) { if (Math.hypot(p.x - n.ix, p.y - n.iy) < 5 * u && (n.ix !== n.x || n.iy !== n.y)) return { n, h: 'i' }; if (Math.hypot(p.x - n.ox, p.y - n.oy) < 5 * u && (n.ox !== n.x || n.oy !== n.y)) return { n, h: 'o' }; }
      if (Math.abs(p.x - n.x) < 5 * u && Math.abs(p.y - n.y) < 5 * u) return { n, h: '' }; } return null; }
    function snapAll() { return { items: [...sel].map((it) => [it, clone(it)]) }; }
    function applyM(st, M) { st.items.forEach(([it, c]) => { const k = clone(c); xform(k, M); Object.keys(it).forEach((q) => delete it[q]); Object.assign(it, k); }); }
    function down(e) {
      if (e.button === 1 || tool === 'h' || space) { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, V: V.slice() }; sv.setPointerCapture(e.pointerId); sv.style.cursor = 'grabbing'; return; }
      if (e.button) return; const p = pt(e); sv.setPointerCapture(e.pointerId);
      if (tool === 'z') { zoomAt(e.altKey ? 1.5 : 1 / 1.5, p); return; }
      if (tool === 'i') { const t = topOf(e.target), P = t && (t.t === 'path' ? t : pathsIn(t)[0]); if (P) { const ps = [...sel].flatMap((x) => pathsIn(x)); push(); ps.forEach((q) => { q.fill = P.fill; q.stroke = P.stroke; q.sw = P.sw; }); paint.fill = P.fill; paint.stroke = P.stroke; panelKey = ''; draw(); } return; }
      if (tool === 'v') {
        const h = sel.size ? hitHandle(p) : null; if (h) { push(); drag = { kind: h.kind, i: h.i, b: h.b, p0: p, st: snapAll() }; return; }
        const t = topOf(e.target); if (t && !t.lock) { if (e.shiftKey) { sel.has(t) ? sel.delete(t) : sel.add(t); draw(); return; } if (!sel.has(t)) { sel.clear(); sel.add(t); }
          if (e.altKey) { dup(); } else push(); drag = { kind: 'move', p0: p, st: snapAll(), moved: false }; draw(); return; }
        if (!e.shiftKey) sel.clear(); drag = { kind: 'marq', p0: p }; draw(); return;
      }
      if (tool === 'a') {
        const h = hitNode(p); if (h) { if (!h.h) { if (e.shiftKey) { selN.has(h.n) ? selN.delete(h.n) : selN.add(h.n); } else if (!selN.has(h.n)) { selN.clear(); selN.add(h.n); } } push(); drag = { kind: h.h ? 'handle' : 'nodes', h, p0: p, alt: e.altKey }; draw(); return; }
        const P = pathOf(e.target), t = topOf(e.target); if (P && t && !t.lock) { if (!e.shiftKey) { selP.clear(); selN.clear(); sel.clear(); } selP.add(P); push(); drag = { kind: 'pmove', P, p0: p, st: { items: [[P, clone(P)]] } }; draw(); return; }
        if (!e.shiftKey) { selN.clear(); selP.clear(); sel.clear(); } drag = { kind: 'marq', p0: p }; draw(); return;
      }
      if (tool === 'p') {
        if (pen && pen.sp.s.length > 1) { const f0 = pen.sp.s[0]; if (Math.hypot(p.x - f0.x, p.y - f0.y) < 6 * U()) { pen.sp.c = true; drag = { kind: 'penh', n: f0, closing: true }; endPen(true); draw(); return; } }
        if (!pen) { push(); const it = { t: 'path', sub: [{ s: [], c: false }], fill: paint.fill === 'none' || true ? 'none' : paint.fill, stroke: paint.stroke !== 'none' ? paint.stroke : '#1d2330', sw: paint.sw * U() }; doc.items.push(it); pen = { it, sp: it.sub[0] }; sel.clear(); selP.clear(); selP.add(it); }
        const n = { x: p.x, y: p.y, ix: p.x, iy: p.y, ox: p.x, oy: p.y }; pen.sp.s.push(n); drag = { kind: 'penh', n }; draw(); return;
      }
      if (tool === 'n') { push(); drag = { kind: 'pencil', pts: [p] }; return; }
      if ('mlgs\\'.includes(tool)) { push(); const it = { t: 'path', sub: [], fill: tool === '\\' ? 'none' : paint.fill, stroke: tool === '\\' ? (paint.stroke !== 'none' ? paint.stroke : '#1d2330') : paint.stroke, sw: (tool === '\\' || paint.stroke !== 'none') ? paint.sw * U() : undefined }; doc.items.push(it); drag = { kind: 'shape', it, p0: p }; sel.clear(); sel.add(it); return; }
    }
    function move(e) {
      if (!drag) { if (tool === 'p' && pen && pen.sp.s.length) { const p = pt(e), L = pen.sp.s[pen.sp.s.length - 1], u = U(); ovl = `<path d="M${L.x} ${L.y}C${L.ox} ${L.oy} ${p.x} ${p.y} ${p.x} ${p.y}" fill="none" stroke="#2f6bff" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`; overlay(); }
        else if (tool === 'v' && sel.size) { const h = hitHandle(pt(e)); sv.style.cursor = h ? (h.kind === 'rotate' ? 'alias' : ['nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize'][h.i % 4]) : 'default'; } return; }
      const p = pt(e);
      if (drag.kind === 'pan') { const r = sv.getBoundingClientRect(); V = [drag.V[0] - (e.clientX - drag.sx) * V[2] / r.width, drag.V[1] - (e.clientY - drag.sy) * V[3] / r.height, V[2], V[3]]; draw(); return; }
      let dx = p.x - drag.p0?.x, dy = p.y - drag.p0?.y;
      if (drag.kind === 'move' || drag.kind === 'pmove') { if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } applyM(drag.st, tr(dx, dy)); drag.moved = true; draw(); return; }
      if (drag.kind === 'scale') { const b = drag.b, H = handles(b), i = drag.i, o = e.altKey ? [b.x + b.w / 2, b.y + b.h / 2] : H[(i + 4) % 8], hx = H[i];
        let sx = [1, 5].includes(i) ? 1 : (p.x - o[0]) / ((hx[0] - o[0]) || 1e-9), sy = [3, 7].includes(i) ? 1 : (p.y - o[1]) / ((hx[1] - o[1]) || 1e-9);
        if (e.shiftKey && i % 2 === 0) { const s = Math.max(Math.abs(sx), Math.abs(sy)); sx = Math.sign(sx || 1) * s; sy = Math.sign(sy || 1) * s; }
        applyM(drag.st, sc(sx, sy, o[0], o[1])); draw(); return; }
      if (drag.kind === 'rotate') { const b = drag.b, cx = b.x + b.w / 2, cy = b.y + b.h / 2; let a = Math.atan2(p.y - cy, p.x - cx) - Math.atan2(drag.p0.y - cy, drag.p0.x - cx); if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); applyM(drag.st, rot(a, cx, cy)); status.textContent = 'Turn ' + Math.round(a * 180 / Math.PI) + '°'; draw(); return; }
      if (drag.kind === 'nodes') { selN.forEach((n) => { n.x += dx; n.y += dy; n.ix += dx; n.iy += dy; n.ox += dx; n.oy += dy; }); drag.p0 = p; draw(); return; }
      if (drag.kind === 'handle') { const n = drag.h.n, w = drag.h.h, o = w === 'i' ? 'o' : 'i';
        const smooth = !drag.alt && !e.altKey && (n[o + 'x'] !== n.x || n[o + 'y'] !== n.y); n[w + 'x'] = p.x; n[w + 'y'] = p.y;
        if (smooth) { const L = Math.hypot(n[o + 'x'] - n.x, n[o + 'y'] - n.y), a = Math.atan2(n.y - p.y, n.x - p.x); n[o + 'x'] = n.x + L * Math.cos(a); n[o + 'y'] = n.y + L * Math.sin(a); } draw(); return; }
      if (drag.kind === 'penh') { const n = drag.n; if (drag.closing) return; n.ox = p.x; n.oy = p.y; n.ix = 2 * n.x - p.x; n.iy = 2 * n.y - p.y; draw(); return; }
      if (drag.kind === 'pencil') { const L = drag.pts[drag.pts.length - 1]; if (Math.hypot(p.x - L.x, p.y - L.y) > 2 * U()) drag.pts.push(p); const u = U(); ovl = `<polyline points="${drag.pts.map((q) => q.x + ',' + q.y).join(' ')}" fill="none" stroke="${paint.stroke !== 'none' ? paint.stroke : '#1d2330'}" stroke-width="${paint.sw * u}"/>`; overlay(); return; }
      if (drag.kind === 'shape') { shape(drag.it, drag.p0, p, e.shiftKey, e.altKey); draw(); return; }
      if (drag.kind === 'marq') { const x = Math.min(drag.p0.x, p.x), y = Math.min(drag.p0.y, p.y), w = Math.abs(dx), h = Math.abs(dy), u = U(); drag.r = { x, y, w, h }; ovl = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2f6bff" fill-opacity=".06" stroke="#2f6bff" stroke-width="${u}" stroke-dasharray="${3 * u} ${2 * u}"/>`; overlay(); }
    }
    function up() {
      if (!drag) return; const d = drag; drag = null; ovl = '';
      if (d.kind === 'pan') { sv.style.cursor = tool === 'h' ? 'grab' : 'default'; return; }
      if (d.kind === 'move' && !d.moved) undoS.pop();
      if (d.kind === 'marq' && d.r) { const R = d.r, inR = (x, y) => x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h;
        if (tool === 'v') doc.items.forEach((it) => { if (it.hide || it.lock) return; const b = bbOf([it]); if (b && b.x >= R.x && b.y >= R.y && b.x + b.w <= R.x + R.w && b.y + b.h <= R.y + R.h) sel.add(it); });
        else doc.items.forEach((it) => { if (it.hide || it.lock) return; pathsIn(it).forEach((P) => P.sub.forEach((sp) => sp.s.forEach((n) => { if (inR(n.x, n.y)) { selN.add(n); selP.add(P); } }))); }); }
      if (d.kind === 'pencil') { const pts = rdp(d.pts, 1.5 * U()); if (pts.length > 1) { const s = pts.map((q) => ({ x: q.x, y: q.y, ix: q.x, iy: q.y, ox: q.x, oy: q.y }));
          for (let i = 1; i < s.length - 1; i++) { const tx = (s[i + 1].x - s[i - 1].x) / 6, ty = (s[i + 1].y - s[i - 1].y) / 6; s[i].ix = s[i].x - tx; s[i].iy = s[i].y - ty; s[i].ox = s[i].x + tx; s[i].oy = s[i].y + ty; }
          const it = { t: 'path', sub: [{ s, c: false }], fill: 'none', stroke: paint.stroke !== 'none' ? paint.stroke : '#1d2330', sw: paint.sw * U(), cap: 'round', join: 'round' }; doc.items.push(it); sel.clear(); sel.add(it); } else undoS.pop(); }
      if (d.kind === 'shape' && !d.it.sub.length) { doc.items.pop(); sel.clear(); undoS.pop(); }
      draw();
    }
    function rdp(P, eps) { if (P.length < 3) return P; const a = P[0], b = P[P.length - 1]; let m = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const d = Math.abs((b.y - a.y) * P[i].x - (b.x - a.x) * P[i].y + b.x * a.y - b.y * a.x) / (Math.hypot(b.x - a.x, b.y - a.y) || 1); if (d > m) { m = d; k = i; } }
      return m > eps ? [...rdp(P.slice(0, k + 1), eps).slice(0, -1), ...rdp(P.slice(k), eps)] : [a, b]; }
    function shape(it, a, b, shift, alt) {
      let w = b.x - a.x, h = b.y - a.y; if (shift && tool !== '\\') { const s = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * s; h = Math.sign(h || 1) * s; }
      let x0 = alt ? a.x - w : a.x, y0 = alt ? a.y - h : a.y; if (alt) { w *= 2; h *= 2; }
      const x = Math.min(x0, x0 + w), y = Math.min(y0, y0 + h), W2 = Math.abs(w), H2 = Math.abs(h), cx = x + W2 / 2, cy = y + H2 / 2;
      let d = '';
      if (tool === 'm') d = `M${x} ${y}H${x + W2}V${y + H2}H${x}Z`;
      else if (tool === 'l') d = `M${x} ${cy}A${W2 / 2} ${H2 / 2} 0 1 0 ${x + W2} ${cy}A${W2 / 2} ${H2 / 2} 0 1 0 ${x} ${cy}Z`;
      else if (tool === 'g' || tool === 's') { const n = tool === 'g' ? 6 : 10; for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + i * 2 * Math.PI / n, r = tool === 's' && i % 2 ? 0.45 : 1; d += (i ? 'L' : 'M') + (cx + r * W2 / 2 * Math.cos(t)) + ' ' + (cy + r * H2 / 2 * Math.sin(t)); } d += 'Z'; }
      else { let ex = b.x, ey = b.y; if (shift) { const L = Math.hypot(ex - a.x, ey - a.y), t = Math.round(Math.atan2(ey - a.y, ex - a.x) / (Math.PI / 4)) * Math.PI / 4; ex = a.x + L * Math.cos(t); ey = a.y + L * Math.sin(t); } d = `M${a.x} ${a.y}L${ex} ${ey}`; }
      it.sub = W2 + H2 > 0 ? parseD(d) : [];
    }
    function endPen(closed) { if (!pen) return; if (pen.sp.s.length < 2) { doc.items = doc.items.filter((x) => x !== pen.it); selP.delete(pen.it); } else if (closed && paint.fill !== 'none') pen.it.fill = paint.fill; pen = null; ovl = ''; draw(); }
    // ---- keys (VectorCraft / Illustrator shortcuts)
    const KEYS = { v: 'v', a: 'a', p: 'p', n: 'n', m: 'm', l: 'l', '\\': '\\', i: 'i', h: 'h', z: 'z' };
    let escOnce = 0;
    W = { root, key: (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') { if (e.key === 'Escape') e.target.blur(); return; }
      e.stopPropagation(); const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.key === ' ') { space = true; sv.style.cursor = 'grab'; e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (pen) { endPen(); return; } if (sel.size || selN.size || selP.size) { sel.clear(); selN.clear(); selP.clear(); draw(); return; } if (Date.now() - escOnce < 800 && (!dirty || confirm('Close without saving the changes?'))) close(); else { escOnce = Date.now(); status.textContent = 'Esc again closes without saving'; } return; }
      if (e.key === 'Enter' && pen) { endPen(); e.preventDefault(); return; }
      if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; } if (c && k === 'y') { e.preventDefault(); redo(); return; }
      if (c && k === 'a') { e.preventDefault(); sel.clear(); doc.items.forEach((it) => { if (!it.hide && !it.lock) sel.add(it); }); if (tool !== 'v' && tool !== 'a') tool = 'v'; draw(); return; }
      if (c && k === 'c') { e.preventDefault(); clip = [...sel].map(clone); return; } if (c && k === 'x') { e.preventDefault(); clip = [...sel].map(clone); del(); return; }
      if (c && k === 'v') { e.preventDefault(); if (!clip) return; push(); const n = clip.map(clone); doc.items.push(...n); sel.clear(); n.forEach((x) => sel.add(x)); draw(); return; }
      if (c && k === 'd') { e.preventDefault(); dup(); return; } if (c && k === 'g') { e.preventDefault(); e.shiftKey ? ungroup() : group(); return; }
      if (c && k === '0') { e.preventDefault(); fitView(); return; } if (c && (k === '=' || k === '+')) { e.preventDefault(); zoomAt(1 / 1.25, { x: V[0] + V[2] / 2, y: V[1] + V[3] / 2 }); return; } if (c && k === '-') { e.preventDefault(); zoomAt(1.25, { x: V[0] + V[2] / 2, y: V[1] + V[3] / 2 }); return; }
      if (c && (e.key === ']' || e.key === '[')) { e.preventDefault(); order(e.key === ']' ? (e.shiftKey ? 'front' : 'fwd') : (e.shiftKey ? 'back' : 'bwd')); return; }
      if (c && k === 's') { e.preventDefault(); save(false); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); del(); return; }
      if (e.key.startsWith('Arrow')) { e.preventDefault(); const s = (e.shiftKey ? 10 : 1) * U(), dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0; push();
        if (selN.size) selN.forEach((n) => { n.x += dx; n.y += dy; n.ix += dx; n.iy += dy; n.ox += dx; n.oy += dy; }); else sel.forEach((it) => xform(it, tr(dx, dy))); draw(); return; }
      if (!c && !e.altKey && KEYS[k]) { e.preventDefault(); setTool(KEYS[k]); }
    } };
    addEventListener('keydown', W.key, true);
    W.keyup = (e) => { if (e.key === ' ') { space = false; sv.style.cursor = tool === 'h' ? 'grab' : 'default'; } }; addEventListener('keyup', W.keyup);
    sv.addEventListener('pointerdown', down); sv.addEventListener('pointermove', move); sv.addEventListener('pointerup', up);
    sv.addEventListener('wheel', (e) => { e.preventDefault(); const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY; zoomAt(Math.pow(1.0018, Math.max(-600, Math.min(600, d))), pt(e)); }, { passive: false });   // by how far the wheel turned
    sv.addEventListener('dblclick', (e) => { if (tool === 'v') { const t = topOf(e.target); if (t) { setTool('a'); sel.add(t); draw(); } } });
    // ---- save
    function save(margins) {
      if (pen) endPen();
      const art = { vb: base.vb.slice(), css: base.css || '', body: docSvg(doc) };
      close(); if (after) after(art, margins);
    }
    draw(); requestAnimationFrame(() => { fitView(); setTool('v'); status.textContent = `${doc.items.length} object${doc.items.length === 1 ? '' : 's'} read from the art. ` + TOOLS[0][3]; });
    return { get doc() { return doc; } };
  }
  window.ABD_vector = { open, close, readArt, parseD, pathD, docSvg, get state() { return W; } };
})();
