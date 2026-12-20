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
    if (it.t === 'text') { const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); const L = String(it.txt || '').split('\n');
      return `<g${dt}${a('opacity', it.op)} transform="matrix(${(it.m || [1, 0, 0, 1, 0, 0]).map(f).join(' ')})"><text font-size="${f(it.fs || 24)}" font-family="${(it.ff || 'serif').replace(/"/g, "'")}"${it.fw ? ' font-weight="bold"' : ''}${it.fi ? ' font-style="italic"' : ''} fill="${it.fill || '#1d2330'}"${it.stroke && it.stroke !== 'none' ? ` stroke="${it.stroke}" stroke-width="${f(it.sw || 1)}"` : ''}${a('text-anchor', it.ta)}>${L.map((l, i) => `<tspan x="0" dy="${i ? '1.2em' : 0}">${esc(l) || ' '}</tspan>`).join('')}</text></g>`; }
    if (it.t === 'path' && it.grad) { const g = it.grad, c1 = /^#/.test(it.fill) ? it.fill : g.c1 || '#1d2330', st = `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${g.c2 || '#ffffff'}"/>`;
      const gd = g.t === 'r' ? `<radialGradient id="${g.id}">${st}</radialGradient>` : `<linearGradient id="${g.id}" gradientTransform="rotate(${g.a || 0} .5 .5)">${st}</linearGradient>`;
      return `<g><defs>${gd}</defs>` + itemSvg({ ...it, grad: null, fill: `url(#${g.id})` }, tag) + '</g>'; }
    if (it.t === 'path') return `<path${dt} d="${pathD(it)}"${a('fill', it.fill || 'none')}${a('stroke', it.stroke && it.stroke !== 'none' ? it.stroke : null)}${a('stroke-width', it.stroke && it.stroke !== 'none' ? f(it.sw || 1) : null)}${a('opacity', it.op)}${a('fill-opacity', it.fo)}${a('stroke-opacity', it.so)}${a('fill-rule', it.fr)}${a('stroke-linecap', it.cap)}${a('stroke-linejoin', it.join)}/>`;
    if (it.t === 'g') return `<g${dt}${a('opacity', it.op)}>${it.kids.map((k) => itemSvg(k, tag)).join('')}</g>`;
    return `<g${dt} transform="matrix(${(it.m || [1, 0, 0, 1, 0, 0]).map(f).join(' ')})">${it.svg}</g>`;
  }
  const docSvg = (doc, tag) => (doc.defs ? `<defs>${doc.defs}</defs>` : '') + doc.items.map((it) => itemSvg(it, tag)).join('');
  // ------------------------------------------------------------------ geometry: Bézier points, flattening, Pathfinder
  const bez = (a, b, t) => { const u = 1 - t; return [u * u * u * a.x + 3 * u * u * t * a.ox + 3 * u * t * t * b.ix + t * t * t * b.x, u * u * u * a.y + 3 * u * u * t * a.oy + 3 * u * t * t * b.iy + t * t * t * b.y]; };
  // split the curve a→b at t: returns the new middle node (a's out handle and b's in handle are changed)
  function splitAt(a, b, t) {
    const L = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const p0 = [a.x, a.y], p1 = [a.ox, a.oy], p2 = [b.ix, b.iy], p3 = [b.x, b.y], p01 = L(p0, p1), p12 = L(p1, p2), p23 = L(p2, p3), p012 = L(p01, p12), p123 = L(p12, p23), m = L(p012, p123);
    a.ox = p01[0]; a.oy = p01[1]; b.ix = p23[0]; b.iy = p23[1]; return { x: m[0], y: m[1], ix: p012[0], iy: p012[1], ox: p123[0], oy: p123[1] };
  }
  const revSub = (sp) => { sp.s = sp.s.reverse().map((n) => ({ x: n.x, y: n.y, ix: n.ox, iy: n.oy, ox: n.ix, oy: n.iy })); };
  // a path (or group) as closed polygons; tol = the longest straight piece allowed
  function rings(it, tol) { const out = []; const one = (P) => P.sub.forEach((sp) => { const s = sp.s; if (s.length < 2) return; const r = [[s[0].x, s[0].y]], n = s.length, m = n;   // always closed for filling
      for (let i = 0; i < m; i++) { const a = s[i], b = s[(i + 1) % n]; if (i === n - 1 && Math.hypot(a.x - b.x, a.y - b.y) < 1e-9) break;
        const curvy = !(a.ox === a.x && a.oy === a.y && b.ix === b.x && b.iy === b.y), len = Math.hypot(a.ox - a.x, a.oy - a.y) + Math.hypot(b.ix - a.ox, b.iy - a.oy) + Math.hypot(b.x - b.ix, b.y - b.iy), k = curvy ? Math.max(2, Math.min(64, Math.ceil(len / tol))) : 1;
        for (let j = 1; j <= k; j++) r.push(bez(a, b, j / k)); }
      r.pop(); if (r.length > 2) out.push(r); });
    (it.t === 'path' ? [it] : []).concat(it.t === 'g' ? (function f(g, o = []) { g.kids.forEach((k) => (k.t === 'path' ? o.push(k) : k.t === 'g' && f(k, o))); return o; })(it) : []).forEach(one); return out; }
  function wind(R, x, y) { let w = 0; R.forEach((r) => { for (let i = 0, n = r.length; i < n; i++) { const [ax, ay] = r[i], [bx, by] = r[(i + 1) % n]; if (ay <= y) { if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) w++; } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) w--; } }); return w; }
  // Pathfinder on polygons: split every edge where edges cross, keep the edges whose two sides differ for the operation, chain them
  function boolean(op, ops) {
    const E = []; ops.forEach((o, oi) => o.R.forEach((r) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (p[0] !== q[0] || p[1] !== q[1]) E.push({ a: p, b: q, oi, cut: [] }); })));
    if (E.length > 60000) throw new Error('Too many edges for Pathfinder (' + E.length + ')');
    let bb = [1e18, 1e18, -1e18, -1e18]; E.forEach((e) => { bb = [Math.min(bb[0], e.a[0], e.b[0]), Math.min(bb[1], e.a[1], e.b[1]), Math.max(bb[2], e.a[0], e.b[0]), Math.max(bb[3], e.a[1], e.b[1])]; });
    const size = Math.max(bb[2] - bb[0], bb[3] - bb[1]) || 1, cell = size / Math.max(8, Math.sqrt(E.length)), G = new Map(), key = (i, j) => i * 100003 + j;
    E.forEach((e, k) => { const i0 = Math.floor((Math.min(e.a[0], e.b[0]) - bb[0]) / cell), i1 = Math.floor((Math.max(e.a[0], e.b[0]) - bb[0]) / cell), j0 = Math.floor((Math.min(e.a[1], e.b[1]) - bb[1]) / cell), j1 = Math.floor((Math.max(e.a[1], e.b[1]) - bb[1]) / cell);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = key(i, j); if (!G.has(c)) G.set(c, []); G.get(c).push(k); } });
    const seen = new Set();
    G.forEach((L) => { for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) { const i = L[x], j = L[y], pk = i < j ? i * 1e6 + j : j * 1e6 + i; if (seen.has(pk)) continue; seen.add(pk);
      const e = E[i], f = E[j], d1x = e.b[0] - e.a[0], d1y = e.b[1] - e.a[1], d2x = f.b[0] - f.a[0], d2y = f.b[1] - f.a[1], den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-18) continue;
      const t = ((f.a[0] - e.a[0]) * d2y - (f.a[1] - e.a[1]) * d2x) / den, u = ((f.a[0] - e.a[0]) * d1y - (f.a[1] - e.a[1]) * d1x) / den;
      if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) e.cut.push(t); if (u > 1e-9 && u < 1 - 1e-9 && t >= -1e-9 && t <= 1 + 1e-9) f.cut.push(u); } });
    const q = size * 1e-7, K = (p) => Math.round(p[0] / q) + ',' + Math.round(p[1] / q), pieces = [];
    E.forEach((e) => { const ts = [0, ...e.cut.sort((a, b) => a - b), 1]; for (let k = 0; k + 1 < ts.length; k++) { if (ts[k + 1] - ts[k] < 1e-12) continue; const P = (t) => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t]; pieces.push([P(ts[k]), P(ts[k + 1])]); } });
    const IN = (x, y) => { const c = ops.map((o) => (o.fr === 'evenodd' ? wind(o.R, x, y) % 2 !== 0 : wind(o.R, x, y) !== 0)); const n = c.filter(Boolean).length;
      return op === 'unite' ? n > 0 : op === 'intersect' ? n === ops.length : op === 'exclude' ? n % 2 === 1 : c[0] && n === 1; };
    const eps = size * 2e-6, keep = new Map();
    pieces.forEach(([a, b]) => { const ka = K(a), kb = K(b); if (ka === kb) return; const uk = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (keep.has(uk)) return;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * eps, ny = (b[0] - a[0]) / L * eps;
      const l = IN(mx + nx, my + ny), r = IN(mx - nx, my - ny); keep.set(uk, l === r ? null : l ? [a, b] : [b, a]); });
    const out = new Map(); [...keep.values()].filter(Boolean).forEach((e) => { const k = K(e[0]); if (!out.has(k)) out.set(k, []); out.get(k).push(e); });
    const res = []; out.forEach((L) => { while (L.length) { let e = L.pop(); const r = [e[0]]; let guard = 0; while (guard++ < 1e6) { r.push(e[1]); const nx = out.get(K(e[1])); if (!nx || !nx.length) break; e = nx.pop(); } if (r.length > 3) { r.pop(); res.push(r); } } });
    // drop points on straight runs
    return res.map((r) => r.filter((p, i) => { const a = r[(i - 1 + r.length) % r.length], b = r[(i + 1) % r.length]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > size * size * 1e-12; })).filter((r) => r.length > 2);
  }
  const ringPath = (R) => R.map((r) => ({ s: r.map(([x, y]) => ({ x, y, ix: x, iy: y, ox: x, oy: y })), c: true }));
  // ------------------------------------------------------------------ merge zones: both ends of an art bend its lines to meet the neighbour
  // A zone is w % of the art at one end. Across it a weight runs 0 (inner edge) → 1 (the end), shaped by a curve. Each point's
  // offset across the band = weight × (the effects added up), so lines bend and shapes stay whole. Curves cut through a zone are
  // split first, so a long line bends smoothly. The drawing itself never changes: the merge is worked out from it every time.
  function ptsCurve(pts, t) {
    const K = [[0, 0], ...(pts || [[0.33, 0.1], [0.66, 0.9]]).map(([a, b]) => [Math.max(0.001, Math.min(0.999, a)), b]).sort((a, b) => a[0] - b[0]), [1, 1]], n = K.length;
    const d = K.slice(0, -1).map((k, i) => (K[i + 1][1] - k[1]) / (K[i + 1][0] - k[0])), m = K.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
    for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b; if (h > 9) { const t3 = 3 / Math.sqrt(h); m[i] = t3 * a * d[i]; m[i + 1] = t3 * b * d[i]; } }
    let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const x0 = K[i][0], x1 = K[i + 1][0], hh = x1 - x0, u = (t - x0) / hh, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * hh * m[i] + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * hh * m[i + 1]; }
  const CURVES = {
    pts: ['Your own (2–3 points)', (t, k, cfg) => ptsCurve(cfg && cfg.pts, t)],
    smooth: ['Smooth (S-curve)', (t) => t * t * (3 - 2 * t)], smoother: ['Smoother', (t) => t * t * t * (t * (6 * t - 15) + 10)], linear: ['Straight (linear)', (t) => t],
    cosine: ['Cosine', (t) => (1 - Math.cos(Math.PI * t)) / 2], in: ['Late (power k)', (t, k) => Math.pow(t, k)], out: ['Early (power k)', (t, k) => 1 - Math.pow(1 - t, k)],
    expo: ['Exponential (k)', (t, k) => (Math.abs(k) < 1e-6 ? t : (Math.exp(k * t) - 1) / (Math.exp(k) - 1))], bell: ['Bell (middle of the zone)', (t) => Math.sin(Math.PI * t)], step: ['Step (hard, half way)', (t) => (t >= 0.5 ? 1 : 0)] };
  const MZ0 = () => ({ on: false, link: true, edgeOnly: true, inside: true, lv: 'ports', s: { a: { w: 15, curve: 'smooth', k: 2 }, b: { w: 15, curve: 'smooth', k: 2 } }, fx: { pull: 0, match: 0, pinch: 0, lift: 0 } });
  const mzLevels = (c0, c1, lv) => (window.ABD_styles && ABD_styles.CAN ? ABD_styles.CAN : [[1], [0.75], [0.375], [0], [-0.375], [-0.75], [-1]]).filter(([v]) => lv === 'all' || Math.abs(Math.abs(v) - 0.375) < 1e-6 || v === 0).map(([v]) => c0 + (1 - v) / 2 * (c1 - c0));
  const nearestOf = (L, v) => { let b = null, d = Infinity; L.forEach((x) => { const e = Math.abs(x - v); if (e < d) { d = e; b = x; } }); return b; };
  function mzSides(kind, R, MZ) {
    const [x, y, w, h] = R, sa = MZ.s.a, sb = MZ.link ? MZ.s.a : MZ.s.b;
    if (kind === 'corner') return { a: { axis: 'x', edge: x + w, inward: -1, len: sa.w / 100 * w, cfg: sa, ref: w }, b: { axis: 'y', edge: y + h, inward: -1, len: sb.w / 100 * h, cfg: sb, ref: h } };   // drawn for the top-left: the top leg ends right, the left leg ends at the bottom
    return { a: { axis: 'x', edge: x, inward: 1, len: sa.w / 100 * w, cfg: sa, c0: y, c1: y + h, ref: w }, b: { axis: 'x', edge: x + w, inward: -1, len: sb.w / 100 * w, cfg: sb, c0: y, c1: y + h, ref: w } };
  }
  const alongOf = (S, x, y) => (S.axis === 'x' ? x : y), crossOf = (S, x, y) => (S.axis === 'x' ? y : x);
  const weightOf = (S, x, y) => { if (!(S.len > 0)) return 0; const d = (alongOf(S, x, y) - S.edge) * S.inward; if (d > S.len) return 0; if (d <= 0) return 1; const c = CURVES[S.cfg.curve] || CURVES.smooth; return Math.max(-1, Math.min(2, c[1](1 - d / S.len, S.cfg.k ?? 2, S.cfg))); };
  function mzSplit(sp, sides) {
    const s = sp.s, n = s.length, m = sp.c ? n : n - 1, out = [];
    for (let i = 0; i < n; i++) { out.push(s[i]); if (i >= m) continue; const a = s[i], b = s[(i + 1) % n]; let cnt = 1;
      Object.values(sides).forEach((S) => { if (!(S.len > 0)) return; const v = [[a.x, a.y], [a.ox, a.oy], [b.ix, b.iy], [b.x, b.y]].map(([x, y]) => (alongOf(S, x, y) - S.edge) * S.inward), lo = Math.min(...v), hi = Math.max(...v);
        if (lo > S.len) return; const ov = Math.min(hi, S.len) - Math.max(lo, -S.len); cnt = Math.max(cnt, Math.min(24, Math.ceil(ov / (S.len / 8)))); });
      let A = a; for (let j = cnt; j > 1; j--) { const N = splitAt(A, b, 1 / j); out.push(N); A = N; } }
    sp.s = out; }
  // the merged copy of a drawing, with how well the ends meet (seam) and how much it bent (bend), both in % of the band
  function mzWarp(doc0, MZ, kind, R, opt = {}) {
    const doc = clone(doc0), sides = mzSides(kind, R, MZ), fx = MZ.fx, P = []; let kept = 0;
    const dig = (it) => { if (it.t === 'path') P.push(it); else if (it.t === 'g') it.kids.forEach(dig); else kept++; }; doc.items.forEach(dig);
    P.forEach((p) => p.sub.forEach((sp) => mzSplit(sp, sides)));
    const nodes = P.flatMap((p) => p.sub.flatMap((sp) => sp.s)), keys = Object.keys(sides);
    keys.forEach((k) => { const S = sides[k]; S.tol = Math.max(S.len * 0.15, S.ref * 0.01);
      if (opt.band && opt.band[k]) [S.c0, S.c1] = opt.band[k];
      if (S.c0 == null) { const cs = nodes.filter((n) => (alongOf(S, n.x, n.y) - S.edge) * S.inward <= S.len).map((n) => crossOf(S, n.x, n.y)); S.c0 = cs.length ? Math.min(...cs) : 0; S.c1 = cs.length ? Math.max(...cs) : 0; }
      S.ends = nodes.filter((n) => Math.abs(alongOf(S, n.x, n.y) - S.edge) <= S.tol).map((n) => crossOf(S, n.x, n.y)); S.lev = mzLevels(S.c0, S.c1, MZ.lv); S.ports = mzLevels(S.c0, S.c1, 'ports'); });
    // who each end meets: a strip meets its own other end (it repeats); a corner or design meets the band's levels
    keys.forEach((k) => { const S = sides[k], N = opt.nbr && opt.nbr[k]; if (N) { S.nbr = N.v.map((v) => S.c0 + v * (S.c1 - S.c0)); S.half = !!N.half; S.given = true; return; } S.nbr = kind === 'seg' && sides[k === 'a' ? 'b' : 'a'].ends.length ? sides[k === 'a' ? 'b' : 'a'].ends : S.ports; });
    let bend = 0, nb = 0;
    P.forEach((p) => p.sub.forEach((sp) => {
      const info = {}; keys.forEach((k) => { const S = sides[k]; let best = null, bd = Infinity; sp.s.forEach((n) => { const d = Math.abs(alongOf(S, n.x, n.y) - S.edge); if (d < bd) { bd = d; best = n; } });
        const reach = best && bd <= S.tol; if (MZ.edgeOnly && !reach) return; const a = best ? crossOf(S, best.x, best.y) : 0, b = nearestOf(S.nbr, a); info[k] = { shift: b == null ? 0 : (S.given ? (S.half ? (a + b) / 2 : b) : kind === 'seg' ? (a + b) / 2 : b) - a }; });
      const off = (x, y) => { let dx = 0, dy = 0; keys.forEach((k) => { const S = sides[k], I = info[k]; if (!I) return; const w = weightOf(S, x, y); if (!w) return; const c = crossOf(S, x, y); let d = 0;
        if (fx.pull) d += fx.pull / 100 * (nearestOf(S.lev, c) - c); if (fx.match) d += fx.match / 100 * I.shift; if (fx.pinch) d += fx.pinch / 100 * (c - (S.c0 + S.c1) / 2); if (fx.lift) d -= fx.lift / 100 * (S.c1 - S.c0) * 0.5;
        if (S.axis === 'x') dy += w * d; else dx += w * d; }); return [dx, dy]; };
      const keep = (x, y, d) => { if (MZ.inside === false) return d; keys.forEach((k) => { const S = sides[k]; if (!info[k] || !weightOf(S, x, y)) return; const c = crossOf(S, x, y), i = S.axis === 'x' ? 1 : 0, lo = Math.min(S.c0, c), hi = Math.max(S.c1, c);
          d[i] = Math.max(lo - c, Math.min(hi - c, d[i])); }); return d; };   // a point already outside as drawn stays where it was drawn, never further out
      const moves = sp.s.map((n) => [keep(n.x, n.y, off(n.x, n.y)), keep(n.ix, n.iy, off(n.ix, n.iy)), keep(n.ox, n.oy, off(n.ox, n.oy))]);
      sp.s.forEach((n, i) => { const [a, b, c] = moves[i]; if (a[0] || a[1]) { bend += Math.hypot(a[0], a[1]); nb++; } n.x += a[0]; n.y += a[1]; n.ix += b[0]; n.iy += b[1]; n.ox += c[0]; n.oy += c[1]; }); }));
    // how well it meets, measured on the result
    const ends = (S) => P.flatMap((p) => p.sub.flatMap((sp) => sp.s)).filter((n) => Math.abs(alongOf(S, n.x, n.y) - S.edge) <= S.tol).map((n) => crossOf(S, n.x, n.y));
    const gap = (A, B) => (A.length && B.length ? A.reduce((t, v) => t + Math.abs(nearestOf(B, v) - v), 0) / A.length : null);
    const band = Math.max(1e-9, ...keys.map((k) => sides[k].c1 - sides[k].c0)); let seam = null;
    if (kind === 'seg') { const A = ends(sides.a), B = ends(sides.b), g1 = gap(A, B), g2 = gap(B, A); if (g1 != null) seam = (g1 + g2) / 2 / band * 100; }
    else { const g = keys.map((k) => gap(ends(sides[k]), sides[k].ports)).filter((v) => v != null); if (g.length) seam = g.reduce((a, b) => a + b, 0) / g.length / band * 100; }
    return { doc, seam, bend: nb ? bend / nb / band * 100 : 0, kept, sides }; }
  // ---- live merging in the border: each art's ends (where its lines cross them, 0 = outer edge … 1 = inner edge), and the art merged toward its real neighbours
  const LIVE = new Map(), VAR = new Map();
  function liveSrc(def) { const a = def.art, kind = def.kind === 'seg' ? 'seg' : 'corner', R = kind === 'seg' ? a.u : a.box; if (!R || (kind === 'corner' && (a.for || 'tl') !== 'tl')) return null;
    const key = (a.src || a.body).length + ':' + R.join(','); let c = LIVE.get(def.id); if (c && c.key === key) return c;
    try { c = { key, doc: readArt(a.src ? { ...a, body: a.src } : a), kind, R }; } catch (e) { return null; } LIVE.set(def.id, c); return c; }
  function liveEnds(def, band) { const c = liveSrc(def); if (!c) return null; const sides = mzSides(c.kind, c.R, { ...MZ0(), ...(def.art.mz || {}) }), out = {};
    const nodes = []; const dig = (it) => { if (it.t === 'path') it.sub.forEach((sp) => sp.s.forEach((n) => nodes.push(n))); else if (it.t === 'g') it.kids.forEach(dig); }; c.doc.items.forEach(dig);
    Object.entries(sides).forEach(([k, S]) => { const [c0, c1] = band && band[k] ? band[k] : [S.c0, S.c1]; if (c0 == null || c1 === c0) return; const tol = S.ref * 0.012;
      out[k] = [...new Set(nodes.filter((n) => Math.abs(alongOf(S, n.x, n.y) - S.edge) <= tol).map((n) => Math.round((crossOf(S, n.x, n.y) - c0) / (c1 - c0) * 1000) / 1000))].filter((v) => v > -0.2 && v < 1.2); });
    return out; }
  // the art's body merged toward the given neighbours: { a: { v: [...], half }, b: … }, cached
  function liveBody(def, nbr, band) { const c = liveSrc(def), mz = def.art.mz; if (!c || !mz || !mz.on) return null; const key = def.id + JSON.stringify([nbr, band, mz, c.key]); if (VAR.has(key)) return VAR.get(key);
    let body = null; try { body = docSvg({ defs: c.doc.defs, items: mzWarp(c.doc, { ...MZ0(), ...mz }, c.kind, c.R, { nbr, band }).doc.items }); } catch (e) { console.warn('live merge', e); }
    if (VAR.size > 400) VAR.clear(); VAR.set(key, body); return body; }
  const MZ_TRY = [
    ['Soft seam', 'smooth', 15, { match: 100 }], ['Long soft seam', 'smoother', 28, { match: 100 }], ['Snap to the ports', 'cosine', 12, { pull: 100 }], ['Ports and seam', 'smooth', 18, { pull: 50, match: 60 }],
    ['Gentle pull', 'out', 22, { pull: 60 }, 2], ['Late, firm seam', 'in', 12, { match: 100 }, 3], ['Pinched join', 'smooth', 16, { pinch: -40, match: 60 }], ['Flared join', 'smooth', 16, { pinch: 30, match: 60 }],
    ['Exponential seam', 'expo', 22, { match: 100 }, 3], ['Bell (ends stay put)', 'bell', 20, { pull: 50 }], ['Straight blend', 'linear', 20, { match: 100, pull: 30 }], ['Hard step', 'step', 10, { match: 100 }]];
  // ------------------------------------------------------------------ the editor
  let W = null;
  function close() { if (W) { W.root.remove(); removeEventListener('keydown', W.key, true); removeEventListener('keyup', W.keyup); W = null; } }
  const TOOLS = [['v', 'Selection', 'V', 'Pick, move, size and turn whole objects (drag the box’s handles; just outside a corner turns it). Shift adds'],
    ['a', 'Direct Selection', 'A', 'Pick and drag single anchor points and their Bézier handles. Alt drags one handle on its own'],
    ['p', 'Pen', 'P', 'Click for corner points, drag for smooth ones; click the first point to close. Enter or Esc ends the path'],
    ['n', 'Pencil', 'N', 'Draw freehand; it becomes a smooth path'],
    ['m', 'Rectangle', 'M', 'Drag a rectangle (Shift: square)'], ['l', 'Ellipse', 'L', 'Drag an ellipse (Shift: circle)'],
    ['g', 'Polygon', '', 'Drag a polygon (6 sides)'], ['s', 'Star', '', 'Drag a star (5 points)'], ['\\', 'Line', '\\', 'Drag a straight line (Shift: 45° steps)'],
    ['t', 'Type', 'T', 'Click to place text; type it in the panel on the right'],
    ['i', 'Eyedropper', 'I', 'Click an object to give its fill and stroke to the picked ones'], ['h', 'Hand', 'H', 'Drag to move the view (or hold Space)'], ['z', 'Zoom', 'Z', 'Click to zoom in, Alt+click to zoom out (or the mouse wheel)']];
  const ICO = { v: 'M5 3l12 8-5 1 3 6-2 1-3-6-4 4z', a: 'M5 3l12 8-5 1 3 6-2 1-3-6-4 4z', p: 'M12 3l5 10-5 8-5-8zM12 3v8', n: 'M4 20l3-1 11-11-2-2L5 17zM14 6l2 2', m: 'M4 6h16v12H4z', l: 'M12 5a8 7 0 1 0 .01 0z', g: 'M12 3l8 5v8l-8 5-8-5V8z', s: 'M12 3l2.6 6 6.4.5-5 4.2 1.6 6.3L12 16.6 6.4 20l1.6-6.3-5-4.2 6.4-.5z', '\\': 'M5 19L19 5', i: 'M18 3l3 3-9 9-3 1 1-3zM4 20l5-5', t: 'M5 5h14M12 5v14M9 19h6', h: 'M8 11V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8c0 4-3 7-6 7s-5-1-7-4l-2-4a1.4 1.4 0 0 1 2.4-1.4L8 14', z: 'M10 4a6 6 0 1 0 .01 0zM14.5 14.5L20 20M7 10h6M10 7v6' };
  function open(def, after, opt = {}) {
    close(); if (!def || !def.art) return;
    const base = def.art, kind = def.kind;
    let doc = readArt(base.src ? { ...base, body: base.src } : base); const undoS = [], redoS = [];
    let MZ = base.mz ? { ...MZ0(), ...clone(base.mz) } : MZ0(), mzView = true, mzGal = null;
    let VB = base.vb.slice(), UB = base.u && base.u.slice(), BB = base.box && base.box.slice(), cropped = false, parts = 0, snapOn = true, levelsOn = true, snapMark = '';
    let setMode = null, gapPct = 0.5;   // the import-set review: [{it, kind, for, name}]
    let tool = 'v', V = null, sel = new Set(), selP = new Set(), selN = new Set(), PID = [], drag = null, pen = null, clip = null, space = false, dirty = false;
    let paint = { fill: '#1d2330', stroke: 'none', sw: 2 };
    const push = () => { undoS.push(JSON.stringify(doc)); if (undoS.length > 120) undoS.shift(); redoS.length = 0; dirty = true; };
    // a picture part (pixels in the SVG) → vector shapes in its place: traced by the importer (ABD_import.trace), fitted to the picture's box and transform
    async function tracePics(pics, btn) { if (btn) { btn.disabled = true; btn.textContent = 'Tracing… (big pictures take a while)'; }
      try { let done = 0; for (const it of pics) { const d = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${it.svg}</svg>`, 'image/svg+xml').querySelector('image'); if (!d) continue;
          const r = await ABD_import.trace({ body: it.svg }, true, (k, n) => { if (btn) btn.textContent = `Tracing in high definition… (${k} of ${n})`; }, true); if (!r || !r.art) continue;
          const x = +d.getAttribute('x') || 0, y = +d.getAttribute('y') || 0, w = +d.getAttribute('width') || 0, h = +d.getAttribute('height') || 0, [vx, vy, vw, vh] = r.art.vb, s = Math.min(w / vw, h / vh), ox = x + (w - vw * s) / 2, oy = y + (h - vh * s) / 2;
          const got = readArt({ vb: VB, css: r.art.css || '', body: `<g transform="matrix(${it.m.join(' ')})"><g transform="translate(${ox} ${oy}) scale(${s}) translate(${-vx} ${-vy})">${r.art.body}</g></g>` });
          if (!got.items.length) continue; if (!done) push(); const i = doc.items.indexOf(it); if (i < 0) continue;
          doc.items.splice(i, 1, { t: 'g', kids: got.items, name: 'Traced picture' }); doc.defs = (doc.defs || '') + got.defs; doc.kept = Math.max(0, (doc.kept || 0) - 1 + (got.kept || 0)); done++;
          if (btn) btn.title = `Traced: ${r.profile || 'best match'}, colour difference ${r.match ? r.match.mean : '?'}`; }
        sel.clear(); selP.clear(); selN.clear(); draw(); if (!done && btn) { btn.disabled = false; btn.textContent = 'Trace into vector shapes (it didn’t work: try again)'; } }
      catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Trace failed: ' + (e.message || e); } } }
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
      E('span', { style: 'flex:1' }),
      (() => { const b = btn('Snap ✓', 'Snap to the band levels, the ports, the repeat unit / margin box and other points (hold Ctrl while dragging to stop it)', () => { snapOn = !snapOn; b.textContent = snapOn ? 'Snap ✓' : 'Snap'; }); return b; })(),
      kind === 'seg' ? (() => { const b = btn('Levels ✓', 'Show the band’s 7 levels and the ports at both ends (where joins meet)', () => { levelsOn = !levelsOn; b.textContent = levelsOn ? 'Levels ✓' : 'Levels'; draw(); }); return b; })() : null,
      btn('⟷ Merge zones', 'Merge zones: both ends of the art bend its lines to meet the neighbour (set in the panel on the right)', () => { MZ.on = true; sel.clear(); selN.clear(); setTool('v'); panelKey = ''; draw(); right.scrollTop = 0; }),
      btn('↶', 'Undo (Ctrl+Z)', undo), btn('↷', 'Redo (Ctrl+Y)', redo), zoomL, btn('Fit', 'Fit the art in the view (Ctrl+0)', () => fitView()),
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
    const ink = () => { const g = sv.querySelector('#vdoc'); try { const b = g.getBBox(); return b.width ? [b.x, b.y, b.width, b.height] : VB; } catch (e) { return VB; } };
    function fitView() { const b = ink(), w = sv.clientWidth || 800, h = sv.clientHeight || 600, pad = Math.max(b[2], b[3]) * (kind === 'seg' ? 0.25 : 0.12) + 1;
      let vw = b[2] + 2 * pad, vh = b[3] + 2 * pad; if (kind === 'seg') vw = b[2] * 3 + 2 * pad; if (vw / vh > w / h) vh = vw * h / w; else vw = vh * w / h; V = [b[0] + b[2] / 2 - vw / 2, b[1] + b[3] / 2 - vh / 2, vw, vh]; draw(); }
    const U = () => (V ? V[2] / (sv.clientWidth || 800) : 1);   // one screen pixel in art units
    const pt = (e) => { const r = sv.getBoundingClientRect(); return { x: V[0] + (e.clientX - r.left) * V[2] / r.width, y: V[1] + (e.clientY - r.top) * V[3] / r.height }; };
    function zoomAt(k, p) { V = [p.x - (p.x - V[0]) * k, p.y - (p.y - V[1]) * k, V[2] * k, V[3] * k]; draw(); }
    // ---- drawing
    function bbOf(list) { let a = [1e9, 1e9, -1e9, -1e9]; list.forEach((it) => { const el = sv.querySelector(`[data-i="${doc.items.indexOf(it)}"]`); if (!el) return; let b; try { b = el.getBBox(); } catch (e) { return; } const M = it.m || [1, 0, 0, 1, 0, 0];
      [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(([x, y]) => { const q = it.m ? ap(M, x, y) : [x, y]; a = [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])]; }); });
      return a[0] > a[2] ? null : { x: a[0], y: a[1], w: a[2] - a[0], h: a[3] - a[1] }; }
    const pathsIn = (it, out = []) => { if (it.t === 'path') out.push(it); else if (it.t === 'g') it.kids.forEach((k) => pathsIn(k, out)); return out; };
    const editPaths = () => { const s = new Set(selP); sel.forEach((it) => pathsIn(it).forEach((p) => s.add(p))); return [...s]; };
    function guides() {
      const u = U(); let o = `<rect x="${VB[0]}" y="${VB[1]}" width="${VB[2]}" height="${VB[3]}" fill="#fff" stroke="#c3c9d6" stroke-width="${u}"/>`;
      if (kind === 'seg' && UB && levelsOn && window.ABD_styles && ABD_styles.CAN) { const [x, y, w, h] = UB, col = { mo: '#9aa3b5', mi: '#9aa3b5', o: '#c2410c', i: '#c2410c', oc: '#0d9488', ic: '#0d9488', c: '#7c3aed' }, NM = { mo: 'max out', o: 'outer', oc: 'outer conn.', c: 'centre', ic: 'inner conn.', i: 'inner', mi: 'max in' };
        ABD_styles.CAN.forEach(([v, k]) => { const ly = y + (1 - v) / 2 * h; o += `<line x1="${V[0]}" x2="${V[0] + V[2]}" y1="${ly}" y2="${ly}" stroke="${col[k]}" stroke-width="${0.6 * u}" stroke-opacity=".7"/><text x="${V[0] + 4 * u}" y="${ly - 2 * u}" font-size="${8 * u}" fill="${col[k]}">${NM[k]}</text>`;
          if (k === 'oc' || k === 'c' || k === 'ic') [x, x + w].forEach((px) => { o += `<circle cx="${px}" cy="${ly}" r="${3.5 * u}" fill="#fff" stroke="${col[k]}" stroke-width="${1.2 * u}"><title>Port: ${NM[k]}</title></circle>`; }); }); }
      if (kind === 'seg' && UB) { const [x, y, w, h] = UB; o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7c3aed" stroke-width="${u}" stroke-dasharray="${5 * u} ${3 * u}"/><text x="${x}" y="${y - 4 * u}" font-size="${10 * u}" fill="#7c3aed">repeat unit</text>`; }
      o += mzGuides(u);
      if (kind !== 'seg' && BB) { const [x, y, w, h] = BB; o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7c3aed" stroke-width="${u}" stroke-dasharray="${5 * u} ${3 * u}"/><text x="${x}" y="${y - 4 * u}" font-size="${10 * u}" fill="#7c3aed">margin box</text>`; }
      return o;
    }
    let ovl = '';
    function draw() {
      if (!V) { V = VB.slice(); }
      sv.setAttribute('viewBox', V.join(' ')); zoomL.textContent = Math.round(100 / U()) / 100 >= 10 ? Math.round(1 / U() * 100) + '%' : Math.round(1 / U() * 100) + '%';
      PID = []; let tag = (it) => { if (it.t === 'path') { PID.push(it); return ` data-p="${PID.length - 1}"`; } return ''; };
      const top = (it) => ` data-i="${doc.items.indexOf(it)}"`;
      let src = doc.items; if (MZ.on && mzView) { try { const r = mzR(); if (r) { const wd = mzWarp(doc, MZ, kind, r).doc.items, SP = []; doc.items.forEach((it) => pathsIn(it, SP)); src = wd; const tg = tag; tag = (it) => (it.t === 'path' ? (PID.push(SP[PID.length]), ` data-p="${PID.length - 1}"`) : tg(it)); } } catch (er) { console.warn('merge', er); } }
      const body = src.map((it, i) => { const s = itemSvg(it, tag); return s.replace(/^<(\w+)/, (m) => m + top(doc.items[i])); }).join('');
      const ghosts = kind === 'seg' && UB ? `<g opacity=".35" pointer-events="none"><use href="#vdoc" x="${-UB[2]}"/><use href="#vdoc" x="${UB[2]}"/></g>` : '';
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
      g.innerHTML = o + setLabels() + ovl + snapMark;
    }
    const handles = (b) => [[b.x, b.y], [b.x + b.w / 2, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h / 2], [b.x + b.w, b.y + b.h], [b.x + b.w / 2, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y + b.h / 2]];
    // ---- snapping: band levels, ports, the repeat unit / margin box, other anchor points
    function guideLines() { const X = [VB[0], VB[0] + VB[2]], Y = [VB[1], VB[1] + VB[3]];
      if (kind === 'seg' && UB) { const [x, y, w, h] = UB; X.push(x, x + w / 2, x + w); (window.ABD_styles && ABD_styles.CAN || [[1], [0], [-1]]).forEach(([v]) => Y.push(y + (1 - v) / 2 * h)); }
      else if (BB) { const [x, y, w, h] = BB; X.push(x, x + w / 2, x + w); Y.push(y, y + h / 2, y + h); } return { X, Y }; }
    function anchorsExcept(skipIt, skipN) { const P = []; doc.items.forEach((it) => { if (it.hide || skipIt.has(it)) return; pathsIn(it).forEach((p) => { if (skipIt.has(p)) return; p.sub.forEach((sp) => sp.s.forEach((n) => { if (!skipN || !skipN.has(n)) P.push([n.x, n.y]); })); }); }); return P; }
    const mk = (x, y) => { const u = U(); return `<circle cx="${x}" cy="${y}" r="${5 * u}" fill="none" stroke="#db2777" stroke-width="${1.5 * u}"/>`; };
    function snapXY(x, y, e, skipIt = new Set(), skipN = null) {
      snapMark = ''; if (!snapOn || (e && e.ctrlKey)) return [x, y];
      const r = 7 * U(), pts = anchorsExcept(skipIt, skipN); let best = null, bd = r;
      for (const [px, py] of pts) { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } }
      if (best) { snapMark = mk(best[0], best[1]); return best; }
      const G = guideLines(); let sx = x, sy = y, dx = r, dy = r; G.X.forEach((g) => { const d = Math.abs(g - x); if (d < dx) { dx = d; sx = g; } }); G.Y.forEach((g) => { const d = Math.abs(g - y); if (d < dy) { dy = d; sy = g; } });
      const u = U(); if (sx !== x) snapMark += `<line x1="${sx}" x2="${sx}" y1="${V[1]}" y2="${V[1] + V[3]}" stroke="#db2777" stroke-width="${u}"/>`; if (sy !== y) snapMark += `<line y1="${sy}" y2="${sy}" x1="${V[0]}" x2="${V[0] + V[2]}" stroke="#db2777" stroke-width="${u}"/>`;
      return [sx, sy]; }
    // a whole selection moving: its edges and centre snap to the guides and other points
    function snapMove(b, dx, dy, e) {
      snapMark = ''; if (!snapOn || (e && e.ctrlKey) || !b) return [dx, dy];
      const r = 7 * U(), G = guideLines(), pts = anchorsExcept(new Set([...sel, ...[...sel].flatMap((it) => pathsIn(it))]));
      const XS = G.X.concat(pts.map((p) => p[0])), YS = G.Y.concat(pts.map((p) => p[1]));
      let ax = 0, ay = 0, bx = r, by = r, gx = null, gy = null;
      [b.x, b.x + b.w / 2, b.x + b.w].forEach((c) => XS.forEach((g) => { const d = g - (c + dx); if (Math.abs(d) < bx) { bx = Math.abs(d); ax = d; gx = g; } }));
      [b.y, b.y + b.h / 2, b.y + b.h].forEach((c) => YS.forEach((g) => { const d = g - (c + dy); if (Math.abs(d) < by) { by = Math.abs(d); ay = d; gy = g; } }));
      const u = U(); if (gx != null) snapMark += `<line x1="${gx}" x2="${gx}" y1="${V[1]}" y2="${V[1] + V[3]}" stroke="#db2777" stroke-width="${u}"/>`; if (gy != null) snapMark += `<line y1="${gy}" y2="${gy}" x1="${V[0]}" x2="${V[0] + V[2]}" stroke="#db2777" stroke-width="${u}"/>`;
      return [dx + ax, dy + ay]; }
    // ---- points: add, delete, corner / smooth, cut, join, close
    function prune() { const empty = (it) => (it.t === 'path' ? (it.sub = it.sub.filter((sp) => sp.s.length > 1), !it.sub.length) : it.t === 'g' ? (it.kids = it.kids.filter((k) => !empty(k)), !it.kids.length) : false); doc.items = doc.items.filter((it) => !empty(it)); }
    function nodeRefs() { const L = []; editPaths().forEach((P) => P.sub.forEach((sp) => sp.s.forEach((n, ni) => { if (selN.has(n)) L.push({ P, sp, n, ni }); }))); return L; }
    function nearestOnPaths(p) { const u = U(); let best = null; editPaths().forEach((P) => P.sub.forEach((sp) => { const s = sp.s, n = s.length, m = sp.c ? n : n - 1;
      for (let i = 0; i < m; i++) { const a = s[i], b = s[(i + 1) % n]; for (let k = 1; k < 48; k++) { const t = k / 48, q = bez(a, b, t), d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < 6 * u && (!best || d < best.d)) best = { d, sp, i, t }; } } })); return best; }
    function addPointAt(h) { const s = h.sp.s, a = s[h.i], b = s[(h.i + 1) % s.length]; const N = splitAt(a, b, h.t); s.splice(h.i + 1, 0, N); return N; }
    function removeNode(n) { editPaths().forEach((P) => P.sub.forEach((sp) => { const i = sp.s.indexOf(n); if (i >= 0) sp.s.splice(i, 1); })); prune(); }
    function ptCorner() { const L = nodeRefs(); if (!L.length) return; push(); L.forEach(({ n }) => { n.ix = n.ox = n.x; n.iy = n.oy = n.y; }); draw(); }
    function ptSmooth() { const L = nodeRefs(); if (!L.length) return; push(); L.forEach(({ sp, n, ni }) => { const s = sp.s, k = s.length, pv = ni > 0 ? s[ni - 1] : sp.c ? s[k - 1] : n, nx = ni < k - 1 ? s[ni + 1] : sp.c ? s[0] : n;
      const tx = (nx.x - pv.x) / 6, ty = (nx.y - pv.y) / 6; n.ix = n.x - tx; n.iy = n.y - ty; n.ox = n.x + tx; n.oy = n.y + ty; }); draw(); }
    function ptCut() { const L = nodeRefs(); if (!L.length) return; push(); L.forEach(({ n }) => { for (const P of editPaths()) for (let si = 0; si < P.sub.length; si++) { const sp = P.sub[si], ni = sp.s.indexOf(n); if (ni < 0) continue;
        const cp = { ...n, ix: n.x, iy: n.y }, end = { ...n, ox: n.x, oy: n.y };
        if (sp.c) { sp.s = [cp, ...sp.s.slice(ni + 1), ...sp.s.slice(0, ni), end]; sp.c = false; }
        else if (ni > 0 && ni < sp.s.length - 1) P.sub.splice(si, 1, { s: [...sp.s.slice(0, ni), end], c: false }, { s: [cp, ...sp.s.slice(ni + 1)], c: false });
        return; } }); selN.clear(); prune(); draw(); }
    function ptJoin() { const L = nodeRefs().filter((r) => !r.sp.c && (r.ni === 0 || r.ni === r.sp.s.length - 1)); if (L.length !== 2) { status.textContent = 'Join: pick exactly two end points of open paths (A tool, Shift+click)'; return; } push();
      const [r1, r2] = L; if (r1.sp === r2.sp) { r1.sp.c = true; draw(); return; }
      if (r1.ni === 0) revSub(r1.sp); if (r2.ni !== 0) revSub(r2.sp);
      const a = r1.sp.s[r1.sp.s.length - 1], b = r2.sp.s[0]; if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-6) { a.ox = b.ox; a.oy = b.oy; r2.sp.s.shift(); }
      r1.sp.s.push(...r2.sp.s); r2.P.sub = r2.P.sub.filter((x) => x !== r2.sp); prune(); selN.clear(); draw(); }
    function ptClose() { const L = nodeRefs(); if (!L.length) return; push(); L.forEach(({ sp }) => { sp.c = true; }); draw(); }
    // ---- Pathfinder: unite, minus front, intersect, exclude
    function pathfind(op) {
      const picked = doc.items.filter((x) => sel.has(x) && (x.t === 'path' || (x.t === 'g' && pathsIn(x).length)));
      if (picked.length < 2) { status.textContent = 'Pathfinder: pick two or more shapes (V tool, Shift+click)'; return; }
      const b = bbOf(picked), tol = Math.max(b.w, b.h) / 600 || 0.1; let R;
      try { R = boolean(op, picked.map((it) => ({ R: rings(it, tol), fr: (it.t === 'path' ? it : pathsIn(it)[0]).fr }))); } catch (er) { status.textContent = 'Pathfinder: ' + er.message; return; }
      push(); const style = op === 'minus' ? picked[0] : picked[picked.length - 1], s0 = style.t === 'path' ? style : pathsIn(style)[0];
      const it = { t: 'path', sub: ringPath(R), fill: s0.fill, stroke: s0.stroke, sw: s0.sw, op: style.op, grad: s0.grad ? { ...s0.grad } : undefined };
      const at = doc.items.indexOf(picked[picked.length - 1]); doc.items.splice(at + 1, 0, it); doc.items = doc.items.filter((x) => !picked.includes(x)); sel.clear(); if (it.sub.length) sel.add(it); else doc.items = doc.items.filter((x) => x !== it);
      status.textContent = `${{ unite: 'Unite', minus: 'Minus front', intersect: 'Intersect', exclude: 'Exclude' }[op]}: ${it.sub.length} outline${it.sub.length === 1 ? '' : 's'}`; draw(); }
    // ---- pieces of a sheet: crop to the picked, or save the picked as new art
    function pickedArt() { const picked = doc.items.filter((x) => sel.has(x)); const b = bbOf(picked); if (!b) return null; const pad = Math.max(b.w, b.h) * 0.02;
      return { vb: [b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad], css: base.css || '', body: docSvg({ defs: doc.defs, items: picked.map(clone) }), u: [b.x, b.y, b.w, b.h], box: [b.x, b.y, b.w, b.h] }; }
    function crop() { const pa = pickedArt(); if (!pa) return; push(); doc.items = doc.items.filter((x) => sel.has(x)); VB = pa.vb; UB = pa.u.slice(); BB = pa.box.slice(); cropped = true; fitView(); status.textContent = 'Cropped to the picked: the art box, repeat unit and margin box now fit them'; }
    function savePart() { const pa = pickedArt(); if (!pa || !opt.onPart) return; parts++; const nm = prompt('Name for the new art', (def.name || 'Art') + ' part ' + parts); if (nm == null) { parts--; return; } opt.onPart(pa, nm || (def.name || 'Art') + ' part ' + parts); status.textContent = `Saved “${nm}” as new art (in your library). Pick the next piece and save it too.`; }
    // ---- separate a sheet into its pieces: shapes whose boxes touch (within the gap) are one piece
    const ptsOf = (it) => { const P = []; pathsIn(it).forEach((p) => p.sub.forEach((sp) => sp.s.forEach((n) => { P.push([n.x, n.y], [n.ix, n.iy], [n.ox, n.oy]); }))); return P; };
    const boxPts = (P) => { let a = [1e18, 1e18, -1e18, -1e18]; P.forEach(([x, y]) => { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; }); return a[0] > a[2] ? null : a; };
    function separate() {
      push(); const leaves = []; const dig = (it) => { if (it.t === 'g' && it.op == null) it.kids.forEach(dig); else leaves.push(it); }; doc.items.forEach(dig);
      const bx = leaves.map((it) => { if (it.t === 'path') { const b = boxPts(ptsOf(it)); return b; } const el = sv.querySelector(`[data-i="${doc.items.indexOf(it)}"]`), b = el && bbOf([it]); return b ? [b.x, b.y, b.x + b.w, b.y + b.h] : null; });
      const all = boxPts(bx.filter(Boolean).flatMap((b) => [[b[0], b[1]], [b[2], b[3]]])); if (!all) return; const g = Math.max(all[2] - all[0], all[3] - all[1]) * gapPct / 100;
      const par = leaves.map((_, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      const ord = leaves.map((_, i) => i).filter((i) => bx[i]).sort((a, b) => bx[a][0] - bx[b][0]);
      for (let x = 0; x < ord.length; x++) { const A = bx[ord[x]]; for (let y = x + 1; y < ord.length; y++) { const B = bx[ord[y]]; if (B[0] > A[2] + g) break; if (B[1] <= A[3] + g && B[3] >= A[1] - g) par[find(ord[x])] = find(ord[y]); } }
      const groups = new Map(); leaves.forEach((it, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
      let pieces = [...groups.values()].map((L) => ({ L, b: boxPts(L.filter((i) => bx[i]).flatMap((i) => [[bx[i][0], bx[i][1]], [bx[i][2], bx[i][3]]])) || [0, 0, 0, 0] }));
      // reading order: rows (by the middle of each piece), left to right
      const hs = pieces.map((p) => p.b[3] - p.b[1]).sort((a, b) => a - b), rowH = (hs[hs.length >> 1] || 1) * 0.6;
      pieces.sort((a, b) => { const ay = (a.b[1] + a.b[3]) / 2, by = (b.b[1] + b.b[3]) / 2; return Math.abs(ay - by) > rowH ? ay - by : a.b[0] - b.b[0]; });
      doc.items = pieces.map((p, n) => (p.L.length === 1 ? Object.assign(leaves[p.L[0]], { name: leaves[p.L[0]].name || 'Piece ' + (n + 1) }) : { t: 'g', name: 'Piece ' + (n + 1), kids: p.L.map((i) => leaves[i]) }));
      sel.clear(); selN.clear(); panelKey = ''; status.textContent = `Separated into ${doc.items.length} piece${doc.items.length === 1 ? '' : 's'} (gap ${gapPct}% of the sheet). Wrong? Shift+click and Group / Ungroup by hand, or change the gap and separate again.`; draw(); }
    // what a piece most likely is: a strip (segment), an L along two edges (corner, and which), or anything else (design)
    function guess(it) {
      const P = ptsOf(it), b = boxPts(P); if (!b || P.length < 6) return { kind: 'design' }; const w = b[2] - b[0], h = b[3] - b[1];
      if (w / h >= 3) return { kind: 'seg' }; if (h / w >= 3) return { kind: 'seg', turn: true };
      const near = (v, lo, hi, f) => v <= lo + (hi - lo) * f, far = (v, lo, hi, f) => v >= hi - (hi - lo) * f; let best = null;
      [['tl', near, near], ['tr', far, near], ['br', far, far], ['bl', near, far]].forEach(([c, fx, fy]) => {
        const edge = P.filter(([x, y]) => fx(x, b[0], b[2], 0.3) || fy(y, b[1], b[3], 0.3)).length / P.length;
        const ox = fx === near ? far : near, oy = fy === near ? far : near, opp = P.filter(([x, y]) => ox(x, b[0], b[2], 0.4) && oy(y, b[1], b[3], 0.4)).length / P.length;
        if (edge >= 0.85 && opp < 0.04 && (!best || edge > best.e)) best = { c, e: edge }; });
      return best ? { kind: 'corner', for: best.c } : { kind: 'design' }; }
    function startSet() {
      if (doc.items.length < 2) separate(); if (!doc.items.length) return;
      setMode = doc.items.map((it, n) => ({ it, ...guess(it), name: it.name && !/^Piece \d+$/.test(it.name) ? it.name : (def.name || 'Art') + ' ' + (n + 1) }));
      setMode.title = (def.name || 'Import').replace(/\.[a-z0-9]+$/i, ''); sel.clear(); panelKey = ''; draw(); }
    // one piece as pack art; a standing strip is turned to lie along the band
    function pieceArt(m) {
      let it = clone(m.it); if (m.kind === 'seg' && m.turn) { xform(it, rot(-Math.PI / 2, 0, 0)); }
      const b0 = bbOf([m.it]); if (!b0) return null; let b = { ...b0 }; if (m.kind === 'seg' && m.turn) b = { x: b0.y, y: -(b0.x + b0.w), w: b0.h, h: b0.w };
      const pad = Math.max(b.w, b.h) * 0.02, body = docSvg({ defs: doc.defs, items: [it] });
      return { vb: [r3(b.x - pad), r3(b.y - pad), r3(b.w + 2 * pad), r3(b.h + 2 * pad)], box: [r3(b.x), r3(b.y), r3(b.w), r3(b.h)], css: base.css || '', body, unit: m.kind === 'seg' ? [r3(b.x), r3(b.y), r3(b.w), r3(b.h)] : undefined, for: m.kind === 'corner' ? m.for || 'tl' : undefined }; }
    function thumb(m) { const a = pieceArt(m); if (!a) return ''; const [x, y, w, h] = a.vb, n = m.kind === 'seg' ? 3 : 1;   // a strip shows three repeats: the tiling preview
      return `<svg viewBox="${x} ${y} ${w * n} ${h}" width="${m.kind === 'seg' ? 150 : 50}" height="${m.kind === 'seg' ? Math.max(12, Math.min(40, 150 * h / (w * n))) : 50}" style="background:#fff;border:1px solid #e3e7ee;border-radius:4px">${Array.from({ length: n }, (_, i) => `<g transform="translate(${i * a.unit?.[2] || 0} 0)">${a.body}</g>`).join('')}</svg>`; }
    async function saveSet() {
      const keep = setMode.filter((m) => m.kind !== 'skip'); if (!keep.length) { status.textContent = 'Every piece is left out: nothing to save'; return; }
      if (!window.ABD_packs || !ABD_packs.saveSet) { status.textContent = 'Sets need the packs part (abd-packs.js)'; return; }
      const items = keep.map((m, i) => { const a = pieceArt(m); return a && { id: 'p' + (i + 1), n: String(m.name).slice(0, 40), cat: m.kind, vb: a.vb, box: a.box, css: a.css, body: a.body, unit: a.unit, for: a.for }; }).filter(Boolean);
      try { const p = await ABD_packs.saveSet({ id: 'set' + Date.now().toString(36), name: setMode.title || 'Import set', src: def.name || '', made: new Date().toISOString().slice(0, 10), items });
        const c = { seg: 0, corner: 0, design: 0 }; items.forEach((x) => c[x.cat]++);
        status.textContent = `Saved the set “${p.name}”: ${c.seg} segments, ${c.corner} corners, ${c.design} designs. Pick it (★) in the Segments or Corners library.`; setMode = null; panelKey = ''; draw();
      } catch (er) { status.textContent = 'The set could not be saved: ' + er.message; } }
    function setPanel(H, row, sb) {
      const t = E('input', { value: setMode.title, title: 'The set’s name (shown in the library with ★)', style: 'width:100%' }); t.oninput = () => { setMode.title = t.value; };
      const c = { seg: 0, corner: 0, design: 0, skip: 0 }; setMode.forEach((m) => c[m.kind]++);
      right.append(H('Import set'), t, E('div', { style: 'color:#6b7385;line-height:1.4' }, `${setMode.length} pieces: ${c.seg} segments, ${c.corner} corners, ${c.design} designs${c.skip ? ', ' + c.skip + ' left out' : ''}. Guessed from their shape: change any that are wrong. Strips show three repeats.`),
        row(btn('Save set', 'Save these pieces as one set of your own (in this browser), listed with the packs', saveSet, 'background:#7c3aed;color:#fff;border-color:#7c3aed'), sb('Back', 'Leave the set (the pieces stay separated)', () => { setMode = null; panelKey = ''; draw(); })));
      const L = E('div', { style: 'display:flex;flex-direction:column;gap:6px' });
      setMode.forEach((m, n) => {
        const k = E('select', { title: 'What this piece is: a segment strip (repeats along the edges), a corner (an L, mirrored to each corner), a design (corners and spots), or left out' }, ...[['seg', 'Segment'], ['corner', 'Corner'], ['design', 'Design'], ['skip', 'Leave out']].map(([v, l]) => E('option', { value: v, selected: m.kind === v }, l)));
        k.onchange = () => { m.kind = k.value; if (m.kind === 'corner' && !m.for) m.for = 'tl'; panelKey = ''; draw(); };
        const fc = m.kind === 'corner' ? E('select', { title: 'Which corner it was drawn for (it is mirrored to the others)' }, ...[['tl', '↖ TL'], ['tr', '↗ TR'], ['br', '↘ BR'], ['bl', '↙ BL']].map(([v, l]) => E('option', { value: v, selected: m.for === v }, l))) : '';
        if (fc) fc.onchange = () => { m.for = fc.value; };
        const tn = m.kind === 'seg' ? E('label', { title: 'A standing strip: turn it to lie along the band' }, E('input', { type: 'checkbox', checked: !!m.turn, onchange: (e) => { m.turn = e.target.checked; panelKey = ''; draw(); } }), ' turn') : '';
        const nm = E('input', { value: m.name, title: 'The piece’s name', style: 'flex:1;min-width:60px' }); nm.oninput = () => { m.name = nm.value; };
        const th = E('div', { style: 'cursor:pointer;opacity:' + (m.kind === 'skip' ? 0.3 : 1), title: 'Pick it on the sheet' }); th.innerHTML = thumb(m); th.onclick = () => { sel.clear(); sel.add(m.it); draw(); };
        L.append(E('div', { style: 'border-bottom:1px solid #eef0f4;padding-bottom:4px' }, row(E('b', { style: 'color:#7c3aed;min-width:18px' }, String(n + 1)), nm), row(th, k, fc, tn))); });
      right.append(L); }
    function setLabels() { if (!setMode) return ''; const u = U(), col = { seg: '#0d9488', corner: '#c2410c', design: '#7c3aed', skip: '#9aa3b5' }; let o = '';
      setMode.forEach((m, n) => { if (!doc.items.includes(m.it)) return; const b = bbOf([m.it]); if (!b) return; o += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="${col[m.kind]}" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/><text x="${b.x + 2 * u}" y="${b.y + 11 * u}" font-size="${11 * u}" font-weight="700" fill="${col[m.kind]}">${n + 1}</text>`; }); return o; }
    // ---- merge zones in the editor
    const mzR = () => (kind === 'seg' ? UB : BB) || VB;
    function mzGuides(u) {
      if (!MZ.on) return ''; const R0 = mzR(), sides = mzSides(kind, R0, MZ); let o = '';
      Object.entries(sides).forEach(([k, S]) => { if (!(S.len > 0)) S.len = 0; const inner = S.edge + S.inward * S.len, gid = 'mzg' + k, c = CURVES[S.cfg.curve] || CURVES.smooth;
        const stops = Array.from({ length: 9 }, (_, i) => { const t = i / 8, w = Math.max(0, Math.min(1, c[1](t, S.cfg.k ?? 2, S.cfg))); return `<stop offset="${t}" stop-color="#db2777" stop-opacity="${(0.05 + 0.3 * w).toFixed(3)}"/>`; }).join('');
        const [gx1, gx2] = S.axis === 'x' ? [inner, S.edge] : [0, 0], [gy1, gy2] = S.axis === 'y' ? [inner, S.edge] : [0, 0];
        o += `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${S.axis === 'x' ? gx1 : 0}" x2="${S.axis === 'x' ? gx2 : 0}" y1="${S.axis === 'y' ? gy1 : 0}" y2="${S.axis === 'y' ? gy2 : 0}">${stops}</linearGradient></defs>`;
        const [x, y, w, h] = R0, lo = Math.min(inner, S.edge), L = Math.abs(S.len);
        if (S.axis === 'x') { const yy = kind === 'seg' ? V[1] : y, hh = kind === 'seg' ? V[3] : (kind === 'corner' ? h * 0.5 : h);
          o += `<rect x="${lo}" y="${yy}" width="${L}" height="${hh}" fill="url(#${gid})"/><line x1="${inner}" x2="${inner}" y1="${yy}" y2="${yy + hh}" stroke="#db2777" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`;
          o += `<rect data-mz="${k}" x="${inner - 5 * u}" y="${y - 22 * u}" width="${10 * u}" height="${14 * u}" rx="${2 * u}" fill="#db2777" style="cursor:ew-resize"><title>Drag: how deep this merge zone goes (${r3(S.cfg.w)} %)</title></rect><text x="${inner + 7 * u}" y="${y - 11 * u}" font-size="${9 * u}" fill="#db2777">${r3(S.cfg.w)}%</text>`; }
        else { const xx = x, ww = w * 0.5;
          o += `<rect x="${xx}" y="${lo}" width="${ww}" height="${L}" fill="url(#${gid})"/><line y1="${inner}" y2="${inner}" x1="${xx}" x2="${xx + ww}" stroke="#db2777" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`;
          o += `<rect data-mz="${k}" y="${inner - 5 * u}" x="${x - 22 * u}" height="${10 * u}" width="${14 * u}" rx="${2 * u}" fill="#db2777" style="cursor:ns-resize"><title>Drag: how deep this merge zone goes (${r3(S.cfg.w)} %)</title></rect><text y="${inner - 7 * u}" x="${x - 22 * u}" font-size="${9 * u}" fill="#db2777">${r3(S.cfg.w)}%</text>`; } });
      Object.entries(sides).forEach(([k, S]) => { if (S.cfg.curve !== 'pts' || !(S.len > 0)) return; const P = mzPtsXY(k, S); const pl = mzPtsXY(k, S, true);
        o += `<polyline points="${pl.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#db2777" stroke-width="${1.2 * u}" stroke-opacity=".8"/>`;
        P.forEach(([x, y], i) => { o += `<circle data-mzp="${k}:${i}" cx="${x}" cy="${y}" r="${5 * u}" fill="#fff" stroke="#db2777" stroke-width="${2 * u}" style="cursor:move"><title>Point ${i + 1}: ${Math.round(S.cfg.pts[i][0] * 100)} % into the zone, weight ${Math.round(S.cfg.pts[i][1] * 100)} %. Drag it.</title></circle>`; }); });
      return o; }
    // where the zone's curve sits on the canvas: the band across the zone, 0 at its bottom (inner side), 1 at the top
    function mzBand(k, S) { const r = mzR(); if (S.axis === 'x') { const [x, y, w, h] = r; return kind === 'corner' ? [y + h * 0.5, y] : [y + h, y]; } const [x, y, w, h] = r; return [x + w * 0.5, x]; }
    function mzPtsXY(k, S, line) { const inner = S.edge + S.inward * S.len, [lo, hi] = mzBand(k, S), at = (t, w) => { const a = inner + (S.edge - inner) * t, c = lo + (hi - lo) * w; return S.axis === 'x' ? [a, c] : [c, a]; };
      if (line) return Array.from({ length: 33 }, (_, i) => { const t = i / 32; return at(t, ptsCurve(S.cfg.pts, t)); }); return S.cfg.pts.map(([t, w]) => at(t, w)); }
    const mzScore = () => { const r = mzR(); if (!r) return null; try { return mzWarp(doc, MZ, kind, r); } catch (e) { return null; } };
    const mzText = (w) => (w ? `Seam ${w.seam == null ? '–' : r3(Math.round(w.seam * 10) / 10) + ' %'} · bend ${r3(Math.round(w.bend * 10) / 10)} %` : '');
    // how two ends meet: two copies side by side (strips), or the end on its own
    function mzThumb(W2) { const r = mzR(), S = W2.sides, body = docSvg({ defs: doc.defs, items: W2.doc.items });
      if (kind === 'seg') { const [x, y, w, h] = r, L = Math.max(S.b.len, S.a.len, w * 0.08) * 1.6;
        return `<svg viewBox="${x + w - L} ${y - h * 0.15} ${2 * L} ${h * 1.3}" width="120" height="${Math.round(Math.min(60, Math.max(24, 120 * h * 1.3 / (2 * L))))}" style="background:#fff;border:1px solid #e3e7ee;border-radius:4px"><style>${base.css || ''}</style>${body}<g transform="translate(${w} 0)">${body}</g><line x1="${x + w}" x2="${x + w}" y1="${y - h}" y2="${y + 2 * h}" stroke="#db2777" stroke-width="${h * 0.01}" stroke-dasharray="${h * 0.04}"/></svg>`; }
      const [x, y, w, h] = r; return `<svg viewBox="${x} ${y} ${w} ${h}" width="60" height="60" style="background:#fff;border:1px solid #e3e7ee;border-radius:4px"><style>${base.css || ''}</style>${body}</svg>`; }
    function mzFind() { const r = mzR(); if (!r) return; const keep = clone(MZ), res = [];
      const now = mzScore(); if (now) res.push({ name: 'As set now', mz: clone(MZ), w: now });
      const own = (() => { try { return JSON.parse(localStorage.getItem('abdcraft-merge') || '[]'); } catch (e) { return []; } })();
      own.map((o) => [o.name + ' (yours)', o]).concat(MZ_TRY.map(([n, c, w, fx, k]) => [n, { s: { a: { w, curve: c, k: k ?? 2 }, b: { w, curve: c, k: k ?? 2 } }, fx: { pull: 0, match: 0, pinch: 0, lift: 0, ...fx }, link: true }])).forEach(([name, o]) => {
        const m = { ...keep, ...clone(o), on: true }; try { res.push({ name, mz: m, w: mzWarp(doc, m, kind, r) }); } catch (e) { /* skip */ } });
      res.forEach((x) => { x.score = (x.w.seam ?? 50) + 0.25 * x.w.bend; }); res.sort((a, b) => (a.name === 'As set now' ? -1 : b.name === 'As set now' ? 1 : a.score - b.score)); mzGal = res; panelKey = ''; draw(); }
    function mzPanel(H, row, sb) {
      const ck = (label, tip, val, on) => E('label', { title: tip, style: 'display:flex;gap:3px;align-items:center' }, E('input', { type: 'checkbox', checked: !!val, onchange: (e) => { on(e.target.checked); panelKey = ''; draw(); } }), label);
      right.append(H('Merge zones'), row(ck('On', 'Both ends of the art get a zone where its lines bend to meet the neighbour', MZ.on, (v) => { MZ.on = v; }),
        MZ.on ? ck('Show merged', 'Show the merged result (off: your drawing as it is)', mzView, (v) => { mzView = v; }) : '', MZ.on ? ck('Same both ends', 'Both ends use one zone', MZ.link, (v) => { MZ.link = v; }) : ''));
      if (!MZ.on) { right.append(E('div', { style: 'color:#6b7385;line-height:1.4' }, 'Each end of the art gets a zone (a % of its length). Inside it the lines bend, by a curve you pick, to meet the neighbour: lines, not whole shapes. Your drawing stays as it is; the merge is worked out from it.')); return; }
      const score = E('div', { style: 'color:#4a5266;font-weight:600' }, mzText(mzScore()));
      const live = () => { draw(); score.textContent = mzText(mzScore()); };
      const NMS = kind === 'corner' ? { a: 'Top leg end', b: 'Left leg end' } : { a: 'Left end', b: 'Right end' };
      (MZ.link ? ['a'] : ['a', 'b']).forEach((k) => { const C = MZ.s[k];
        const wR = E('input', { type: 'range', min: 0, max: 50, step: 0.5, value: C.w, title: 'How deep the zone goes, in % of the art (0 = no zone)', style: 'flex:1' }), wN = E('input', { type: 'number', min: 0, max: 50, step: 0.5, value: C.w, style: 'width:56px;flex:none', title: 'Zone depth %' });
        const setW = (v) => { v = Math.max(0, Math.min(50, +v || 0)); C.w = v; if (MZ.link) MZ.s.b.w = v; wR.value = v; wN.value = v; live(); }; wR.oninput = () => setW(wR.value); wN.onchange = () => setW(wN.value);
        const cv = E('select', { title: 'The curve the bending follows across the zone (inner edge → end)' }, ...Object.entries(CURVES).map(([v, [l]]) => E('option', { value: v, selected: C.curve === v }, l)));
        const kk = E('input', { type: 'number', step: 0.5, value: C.k ?? 2, title: 'k: how strong the power or exponential curve is', style: 'width:46px' });
        const plot = E('span'); const drawPlot = () => { const f = CURVES[C.curve] || CURVES.smooth, pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40; return `${(t * 100).toFixed(1)},${(42 - Math.max(-0.2, Math.min(1.2, f[1](t, C.k ?? 2, C))) * 36).toFixed(1)}`; }).join(' ');
          plot.innerHTML = `<svg width="104" height="48" viewBox="-2 0 104 48" style="background:#fff;border:1px solid #e3e7ee;border-radius:4px"><title>The weight across the zone: inner edge (left) to the end (right)</title><line x1="0" x2="100" y1="42" y2="42" stroke="#d5dae4"/><line x1="0" x2="100" y1="6" y2="6" stroke="#eef0f4"/><polyline points="${pts}" fill="none" stroke="#db2777" stroke-width="2"/></svg>`; };
        const setC = () => { C.curve = cv.value; C.k = +kk.value; if (C.curve === 'pts' && !C.pts) C.pts = [[0.33, 0.1], [0.66, 0.9]]; if (MZ.link) Object.assign(MZ.s.b, { curve: C.curve, k: C.k, pts: clone(C.pts || null) }); panelKey = ''; draw(); }; cv.onchange = setC; kk.onchange = setC; drawPlot();
        let ptsUI = '';
        if (C.curve === 'pts' && C.pts) { const upd = () => { if (MZ.link) MZ.s.b.pts = clone(C.pts); drawPlot(); live(); };
          ptsUI = E('div', { style: 'display:flex;flex-direction:column;gap:2px' }, ...C.pts.map((q, i) => { const tI = E('input', { type: 'number', min: 1, max: 99, value: Math.round(q[0] * 100), style: 'width:46px', title: 'Where: % of the way from the zone’s inner edge to the end' }), wI = E('input', { type: 'number', min: -50, max: 150, value: Math.round(q[1] * 100), style: 'width:46px', title: 'How strong the merge is here: 0 = none, 100 = full' });
              const ch = () => { q[0] = Math.max(0.01, Math.min(0.99, (+tI.value || 0) / 100)); q[1] = Math.max(-0.5, Math.min(1.5, (+wI.value || 0) / 100)); C.pts.sort((a, b) => a[0] - b[0]); upd(); }; tI.onchange = ch; wI.onchange = ch;
              return row(E('b', { style: 'color:#db2777;min-width:14px' }, String(i + 1)), 'at', tI, '%  weight', wI, '%'); }),
            row(sb(C.pts.length === 2 ? '3 points' : '2 points', C.pts.length === 2 ? 'Add a third point for finer contouring' : 'Back to two points', () => { C.pts = C.pts.length === 2 ? [[0.25, 0.08], [0.5, 0.5], [0.75, 0.92]] : [[0.33, 0.1], [0.66, 0.9]]; upd(); panelKey = ''; draw(); }),
              sb('Straight', 'Put the points on a straight line (even blend)', () => { C.pts = C.pts.map(([t]) => [t, t]); upd(); panelKey = ''; draw(); })),
            E('div', { style: 'color:#6b7385' }, 'Drag the pink points inside the zone on the canvas too: across = where, up = how strong.')); }
        right.append(E('div', { style: 'color:#6b7385;margin-top:2px' }, MZ.link ? 'Both ends' : NMS[k]), row('Depth', wR, wN, '%'), row(cv, /in|out|expo/.test(C.curve) ? kk : ''), row(plot), ptsUI); });
      // the effects: every slider 0 in the middle (none), − one way, + the other
      const zc = (key, label, tip) => { const r = E('input', { type: 'range', min: -100, max: 100, step: 1, value: MZ.fx[key] || 0, title: tip + ' (0 = none; double-click: back to 0)', style: 'flex:1' }), n = E('input', { type: 'number', min: -100, max: 100, value: MZ.fx[key] || 0, style: 'width:52px', title: label + ' %' });
        const set = (v) => { v = Math.max(-100, Math.min(100, Math.round(+v || 0))); MZ.fx[key] = v; r.value = v; n.value = v; live(); }; r.oninput = () => set(r.value); n.onchange = () => set(n.value); r.ondblclick = () => set(0);
        return E('div', {}, E('div', { style: 'color:#4a5266' }, label), row(r, n, '%')); };
      const lv = E('select', { title: 'Which levels the lines are pulled to' }, E('option', { value: 'ports', selected: MZ.lv !== 'all' }, 'The 3 ports (connectors, centre)'), E('option', { value: 'all', selected: MZ.lv === 'all' }, 'All 7 levels')); lv.onchange = () => { MZ.lv = lv.value; live(); };
      right.append(zc('match', 'Meet the neighbour', kind === 'seg' ? 'Lines at one end move to meet the lines at the other end (the strip repeats): + meets, − spreads apart' : 'Lines at the ends move onto the band’s ports, where the next piece joins: + meets, − away'),
        zc('pull', 'Pull to the levels', 'Lines in the zone are pulled onto the nearest level: + pulls, − pushes off'), row(lv),
        zc('pinch', 'Pinch / flare', 'Towards the band’s centre (−) or out from it (+) at the ends'), zc('lift', 'Lift', 'Shift the ends out (+) or in (−) across the band'),
        ck('Stay inside the band', 'No line is ever pushed past the band’s max out / max in, so nothing bends into the other frame assets (a curve stays inside its points, so it stays inside too)', MZ.inside !== false, (v) => { MZ.inside = v; }),
        ck('Only lines that reach the end', 'Bend only the lines that run into the end (the ones that join); lines that stop before it stay as drawn', MZ.edgeOnly, (v) => { MZ.edgeOnly = v; }), score,
        row(sb('Find ones that work', 'Try many curves and effects on this art and list them by how well the ends meet (seam) and how little they bend', mzFind),
          sb('Save as preset…', 'Keep these settings to try on other art (in this browser)', () => { const nm = prompt('Name for this merge', 'My merge'); if (!nm) return; let L = []; try { L = JSON.parse(localStorage.getItem('abdcraft-merge') || '[]'); } catch (e) { /* none */ } L = L.filter((x) => x.name !== nm); L.push({ name: nm, s: clone(MZ.s), fx: clone(MZ.fx), lv: MZ.lv, edgeOnly: MZ.edgeOnly, link: MZ.link }); localStorage.setItem('abdcraft-merge', JSON.stringify(L)); status.textContent = `Saved the merge “${nm}”: it is in Find ones that work`; }),
          sb('All to 0', 'Every effect back to 0 (none)', () => { MZ.fx = { pull: 0, match: 0, pinch: 0, lift: 0 }; panelKey = ''; draw(); })));
      if (mzGal) { const G = E('div', { style: 'display:flex;flex-direction:column;gap:4px' });
        mzGal.forEach((x) => { const b = E('button', { title: 'Use this merge', style: 'display:flex;gap:6px;align-items:center;text-align:left;border:1px solid #e3e7ee;border-radius:6px;background:#fff;padding:3px;cursor:pointer;font:11.5px system-ui' }); b.innerHTML = mzThumb(x.w) + `<span><b>${x.name}</b><br><span style="color:#6b7385">${mzText(x.w)}</span></span>`;
          b.onclick = () => { MZ = { ...MZ, ...clone(x.mz), on: true }; mzGal = null; panelKey = ''; draw(); status.textContent = `Merge: ${x.name}. Change anything; the sliders show it.`; }; G.append(b); });
        right.append(H('Merges that work (best first)'), E('div', { style: 'color:#6b7385' }, 'Seam: how far the lines miss each other where the ends meet. Bend: how much the lines moved. Lower is better for both.'), G, sb('Close the list', 'Hide the list', () => { mzGal = null; panelKey = ''; draw(); })); } }
    // ---- right panel: Properties, Align, Layers
    let panelKey = '';
    function panel() {
      const picked = [...sel], one = picked[0], p0 = one && (one.t === 'path' ? one : pathsIn(one)[0]);
      const k = JSON.stringify([picked.map((it) => doc.items.indexOf(it)), doc.items.length, doc.items.map((i) => [i.hide, i.lock, i.name]), p0 && [p0.fill, p0.stroke, p0.sw, one.op, !!p0.grad], tool, selN.size, one && one.t === 'text' && [one.fw, one.fi]]);
      const fv = p0 ? p0.fill : paint.fill, svv = p0 ? p0.stroke : paint.stroke; fI.value = /^#[0-9a-f]{6}$/i.test(fv) ? fv : '#000000'; sI.value = /^#[0-9a-f]{6}$/i.test(svv) ? svv : '#000000';
      fI.style.opacity = fv === 'none' ? 0.35 : 1; sI.style.opacity = svv === 'none' ? 0.35 : 1;
      if (k === panelKey) { const b = picked.length ? bbOf(picked) : null; if (b) ['x', 'y', 'w', 'h'].forEach((q) => { const i = right.querySelector(`[data-bb="${q}"]`); if (i && document.activeElement !== i) i.value = r3(b[q]); }); return; }
      panelKey = k; right.innerHTML = '';
      if (setMode) { setPanel((t) => E('div', { style: 'font-weight:600;color:#4a5266;border-bottom:1px solid #eef0f4;padding-bottom:2px' }, t), (...c) => E('div', { style: 'display:flex;gap:4px;align-items:center;flex-wrap:wrap' }, ...c), (label, title, on) => btn(label, title, on, 'padding:2px 6px')); return; }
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
        const ref = () => { if (picked.length > 1) return bbOf(picked); const r = kind === 'seg' ? UB : BB; return r ? { x: r[0], y: r[1], w: r[2], h: r[3] } : { x: VB[0], y: VB[1], w: VB[2], h: VB[3] }; };
        const al = (how) => { const R = ref(); push(); picked.forEach((it) => { const b2 = bbOf([it]); if (!b2) return; const dx = how === 'l' ? R.x - b2.x : how === 'c' ? R.x + R.w / 2 - (b2.x + b2.w / 2) : how === 'r' ? R.x + R.w - (b2.x + b2.w) : 0,
          dy = how === 't' ? R.y - b2.y : how === 'm' ? R.y + R.h / 2 - (b2.y + b2.h / 2) : how === 'b' ? R.y + R.h - (b2.y + b2.h) : 0; xform(it, tr(dx, dy)); }); draw(); };
        const to = picked.length > 1 ? 'each other' : kind === 'seg' ? 'the repeat unit' : 'the margin box';
        right.append(H('Align (to ' + to + ')'), row(sb('⇤', 'Align left edges', () => al('l')), sb('↔', 'Align centres across', () => al('c')), sb('⇥', 'Align right edges', () => al('r')), sb('⤒', 'Align top edges', () => al('t')), sb('↕', 'Align middles', () => al('m')), sb('⤓', 'Align bottom edges', () => al('b'))));
        if (p0 && one.t !== 'text') { const g = p0.grad || null, typ = E('select', { title: 'Fill type: one colour, or a gradient from the fill colour to a second colour' }, ...[['', 'Solid'], ['l', 'Linear gradient'], ['r', 'Radial gradient']].map(([v, t]) => E('option', { value: v, selected: (g ? g.t : '') === v }, t)));
          const c2 = E('input', { type: 'color', value: g && g.c2 || '#ffffff', title: 'The gradient’s second colour (the first is the fill colour)', style: 'width:34px;height:22px;padding:0' });
          const an = E('input', { type: 'number', value: g && g.a || 0, step: 15, title: 'Gradient angle in degrees (0 = left to right)', style: 'width:48px' });
          const setG = () => { push(); picked.forEach((it) => pathsIn(it).forEach((p) => { if (!typ.value) delete p.grad; else p.grad = { t: typ.value, a: +an.value || 0, c2: c2.value, c1: /^#/.test(p.fill) ? p.fill : '#1d2330', id: (p.grad && p.grad.id) || 'vg' + Math.random().toString(36).slice(2, 9) }; if (p.fill === 'none' && typ.value) p.fill = '#1d2330'; })); panelKey = ''; draw(); };
          typ.onchange = setG; c2.onchange = setG; an.onchange = setG; right.append(H('Fill'), row(typ), g ? row('to', c2, 'angle', an) : ''); }
        if (one.t === 'text' && picked.length === 1) { const ta = E('textarea', { rows: 3, style: 'width:100%;font:13px system-ui', title: 'The text (Enter makes a new line)' }, one.txt || '');
          ta.oninput = () => { if (!ta.dataset.pushed) { push(); ta.dataset.pushed = 1; } one.txt = ta.value; draw(); };
          const fs = E('input', { type: 'number', min: 1, step: 'any', value: r3(one.fs || 24), title: 'Text size (art units)', style: 'width:60px' }); fs.onchange = () => { push(); one.fs = +fs.value || 24; draw(); };
          const ff = E('select', { title: 'Font' }, ...['serif', 'sans-serif', 'Georgia', 'Times New Roman', 'Garamond', 'Palatino Linotype', 'Book Antiqua', 'Arial', 'Verdana', 'Trebuchet MS', 'Copperplate', 'Papyrus', 'cursive', 'fantasy', 'monospace'].map((v) => E('option', { value: v, selected: (one.ff || 'serif') === v }, v)));
          ff.onchange = () => { push(); one.ff = ff.value; draw(); };
          const tg = (k, label, tip) => btn(label, tip, () => { push(); one[k] = !one[k] || undefined; panelKey = ''; draw(); }, one[k] ? 'background:#ede5ff' : '');
          const al2 = E('select', { title: 'Text alignment round its point' }, ...[['', 'Left'], ['middle', 'Centre'], ['end', 'Right']].map(([v, t]) => E('option', { value: v, selected: (one.ta || '') === v }, t))); al2.onchange = () => { push(); one.ta = al2.value || undefined; draw(); };
          right.append(H('Text'), ta, row('Size', fs, tg('fw', 'B', 'Bold'), tg('fi', 'I', 'Italic')), row(ff, al2), E('div', { style: 'color:#6b7385' }, 'Text stays live (kept as text); outlines need the font’s shapes, which come later.')); setTimeout(() => { if (W && W.focusText) { ta.focus(); ta.select(); W.focusText = false; } }, 0); }
        if (picked.filter((x) => x.t === 'path' || x.t === 'g').length >= 2) right.append(H('Pathfinder'), row(sb('Unite', 'Join the picked shapes into one outline', () => pathfind('unite')), sb('Minus front', 'Cut the shapes on top out of the one at the bottom', () => pathfind('minus')), sb('Intersect', 'Keep only where all the picked shapes overlap', () => pathfind('intersect')), sb('Exclude', 'Keep where an odd number overlap (the overlaps become holes)', () => pathfind('exclude'))));
        right.append(H('Pieces of a sheet'), row(sb('Separate into pieces', 'Split the whole sheet into its pieces (shapes that touch become one piece)', separate), sb('Make an import set…', 'Save every piece of the sheet as one set of your own', startSet)), row(sb('Crop to picked', 'Keep only the picked; the art box, repeat unit and margin box fit them', crop), opt.onPart ? sb('Save picked as new art…', 'Save the picked as a new art in your library (the editor stays open for the next piece)', savePart) : ''));
        right.append(H('Arrange'), row(sb('Front', 'Bring to front (Ctrl+Shift+])', () => order('front')), sb('Fwd', 'Bring forward (Ctrl+])', () => order('fwd')), sb('Back', 'Send backward (Ctrl+[)', () => order('bwd')), sb('Bottom', 'Send to back (Ctrl+Shift+[)', () => order('back'))),
          row(sb('Group', 'Group the picked ones (Ctrl+G)', group), sb('Ungroup', 'Ungroup (Ctrl+Shift+G)', ungroup), sb('Copy', 'Duplicate (Ctrl+D)', dup), sb('Delete', 'Delete (Del)', del)));
      } else if (tool === 'a' && selN.size) {
        right.append(H(`${selN.size} point${selN.size === 1 ? '' : 's'} picked`), row(sb('Corner', 'Make the picked points corners (no handles)', ptCorner), sb('Smooth', 'Make the picked points smooth (handles in line)', ptSmooth), sb('Delete', 'Delete the picked points (Del)', del)),
          row(sb('Cut', 'Cut the path at the picked points (scissors)', ptCut), sb('Join', 'Join two picked end points (of open paths), or close a path whose two ends are picked', ptJoin), sb('Close', 'Close the picked points’ paths', ptClose)),
          E('div', { style: 'color:#6b7385' }, 'Pen tool on a picked path: click the line to add a point, click a point to delete it.'));
      } else { if (kind) mzPanel(H, row, sb); right.append(H('Nothing picked'), E('div', { style: 'color:#6b7385;line-height:1.4' }, 'V picks whole objects, A picks points. Draw with P (pen), N (pencil), M, L and the shape tools. The fill and stroke chips on the left set the colours. Ctrl+A picks everything.'));
        const gp = E('input', { type: 'number', min: 0, max: 10, step: 0.1, value: gapPct, title: 'Shapes closer than this (in % of the sheet) count as one piece', style: 'width:52px' }); gp.onchange = () => { gapPct = Math.max(0, +gp.value || 0); };
        right.append(H('A sheet of many pieces'), row(sb('Separate into pieces', 'Split the sheet into its pieces: shapes that touch (within the gap) become one piece, in reading order', separate), 'gap %', gp),
          row(sb('Make an import set…', 'Separate (if not yet), guess what each piece is (segment, corner, design), check them, and save them all as one set of your own', startSet))); }
      if (doc.kept) { const pics = doc.items.filter((it) => it.t === 'raw' && /^<image\b/.test(it.svg));
        const note = E('div', { style: 'color:#92400e;background:#fffbeb;border-radius:5px;padding:4px 6px' }, `${doc.kept} part${doc.kept === 1 ? '' : 's'} (text, pictures, clipped groups) kept whole: they move, size and turn, but their points can’t be edited.` + (pics.length ? ' A picture is pixels inside the SVG: trace it into vector shapes to edit it with the pen, points, fill and stroke.' : ''));
        if (pics.length && window.ABD_import && ABD_import.trace) { const tb = sb('Trace into vector shapes', 'Turn the picture into real vector shapes (paths with fills) where it sits, so every vector tool works on it. Undo brings the picture back.', () => tracePics(pics, tb)); note.append(E('div', { style: 'margin-top:4px' }, tb)); }
        right.append(note); }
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
    function setPaint(which, v) { paint[which] = v; const ps = [...sel].flatMap((it) => (it.t === 'text' ? [it] : pathsIn(it))); selP.forEach((p) => ps.push(p)); if (ps.length) { push(); ps.forEach((p) => { p[which] = v; if (which === 'stroke' && v !== 'none' && !p.sw) p.sw = paint.sw * U(); }); } panelKey = ''; draw(); }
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
      { const mt = e.target.closest && e.target.closest('[data-mz]'); if (mt) { drag = { kind: 'mz', side: mt.dataset.mz }; return; } }
      { const mp = e.target.closest && e.target.closest('[data-mzp]'); if (mp) { const [sd, i] = mp.dataset.mzp.split(':'); drag = { kind: 'mzp', side: sd, i: +i }; return; } }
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
      if (tool === 't') { const t0 = topOf(e.target); if (t0 && t0.t === 'text') { sel.clear(); sel.add(t0); W.focusText = true; panelKey = ''; draw(); return; }
        push(); const [x, y] = snapXY(p.x, p.y, e); const it = { t: 'text', txt: 'Text', fs: r3(Math.max(4, 28 * U())), ff: 'serif', fill: paint.fill === 'none' ? '#1d2330' : paint.fill, m: [1, 0, 0, 1, x, y] }; doc.items.push(it); sel.clear(); sel.add(it); W.focusText = true; panelKey = ''; draw(); return; }
      if (tool === 'p' && !pen) { const h = hitNode(p); if (h && !h.h) { push(); removeNode(h.n); selN.delete(h.n); status.textContent = 'Point deleted'; draw(); return; }
        const near = nearestOnPaths(p); if (near) { push(); const N = addPointAt(near); selN.clear(); selN.add(N); status.textContent = 'Point added'; draw(); return; } }
      if (tool === 'p') {
        { const q = snapXY(p.x, p.y, e, new Set(pen ? [pen.it] : [])); p.x = q[0]; p.y = q[1]; }
        if (pen && pen.sp.s.length > 1) { const f0 = pen.sp.s[0]; if (Math.hypot(p.x - f0.x, p.y - f0.y) < 6 * U()) { pen.sp.c = true; drag = { kind: 'penh', n: f0, closing: true }; endPen(true); draw(); return; } }
        if (!pen) { push(); const it = { t: 'path', sub: [{ s: [], c: false }], fill: paint.fill === 'none' || true ? 'none' : paint.fill, stroke: paint.stroke !== 'none' ? paint.stroke : '#1d2330', sw: paint.sw * U() }; doc.items.push(it); pen = { it, sp: it.sub[0] }; sel.clear(); selP.clear(); selP.add(it); }
        const n = { x: p.x, y: p.y, ix: p.x, iy: p.y, ox: p.x, oy: p.y }; pen.sp.s.push(n); drag = { kind: 'penh', n }; draw(); return;
      }
      if (tool === 'n') { push(); drag = { kind: 'pencil', pts: [p] }; return; }
      if ('mlgs\\'.includes(tool)) { { const q = snapXY(p.x, p.y, e); p.x = q[0]; p.y = q[1]; } push(); const it = { t: 'path', sub: [], fill: tool === '\\' ? 'none' : paint.fill, stroke: tool === '\\' ? (paint.stroke !== 'none' ? paint.stroke : '#1d2330') : paint.stroke, sw: (tool === '\\' || paint.stroke !== 'none') ? paint.sw * U() : undefined }; doc.items.push(it); drag = { kind: 'shape', it, p0: p }; sel.clear(); sel.add(it); return; }
    }
    function move(e) {
      if (!drag) { if (tool === 'p' && pen && pen.sp.s.length) { const p = pt(e), L = pen.sp.s[pen.sp.s.length - 1], u = U(); ovl = `<path d="M${L.x} ${L.y}C${L.ox} ${L.oy} ${p.x} ${p.y} ${p.x} ${p.y}" fill="none" stroke="#2f6bff" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`; overlay(); }
        else if (tool === 'v' && sel.size) { const h = hitHandle(pt(e)); sv.style.cursor = h ? (h.kind === 'rotate' ? 'alias' : ['nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize'][h.i % 4]) : 'default'; } return; }
      const p = pt(e);
      if (drag.kind === 'mzp') { const S = mzSides(kind, mzR(), MZ)[drag.side], C = MZ.s[MZ.link ? 'a' : drag.side], inner = S.edge + S.inward * S.len, [lo, hi] = mzBand(drag.side, S);
        const a = S.axis === 'x' ? p.x : p.y, c = S.axis === 'x' ? p.y : p.x, P = C.pts, i = drag.i, tMin = i ? P[i - 1][0] + 0.02 : 0.02, tMax = i < P.length - 1 ? P[i + 1][0] - 0.02 : 0.98;
        P[i] = [Math.round(Math.max(tMin, Math.min(tMax, (a - inner) / (S.edge - inner))) * 100) / 100, Math.round(Math.max(-0.5, Math.min(1.5, (c - lo) / (hi - lo))) * 100) / 100];
        if (MZ.link) MZ.s.b.pts = clone(P); panelKey = ''; draw(); return; }
      if (drag.kind === 'mz') { const r = mzR(), S = mzSides(kind, r, MZ)[drag.side], v = Math.max(0, Math.min(50, Math.round(((S.axis === 'x' ? p.x : p.y) - S.edge) * S.inward / S.ref * 200) / 2));
        MZ.s[MZ.link ? 'a' : drag.side].w = v; if (MZ.link) MZ.s.b.w = v; panelKey = ''; draw(); return; }
      if (drag.kind === 'pan') { const r = sv.getBoundingClientRect(); V = [drag.V[0] - (e.clientX - drag.sx) * V[2] / r.width, drag.V[1] - (e.clientY - drag.sy) * V[3] / r.height, V[2], V[3]]; draw(); return; }
      let dx = p.x - drag.p0?.x, dy = p.y - drag.p0?.y;
      if (drag.kind === 'move' || drag.kind === 'pmove') { if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        if (drag.kind === 'move') { if (!drag.b0) { applyM(drag.st, tr(0, 0)); drag.b0 = bbOf([...sel]); } [dx, dy] = snapMove(drag.b0, dx, dy, e); }
        applyM(drag.st, tr(dx, dy)); drag.moved = true; draw(); return; }
      if (drag.kind === 'scale') { const b = drag.b, H = handles(b), i = drag.i, o = e.altKey ? [b.x + b.w / 2, b.y + b.h / 2] : H[(i + 4) % 8], hx = H[i];
        let sx = [1, 5].includes(i) ? 1 : (p.x - o[0]) / ((hx[0] - o[0]) || 1e-9), sy = [3, 7].includes(i) ? 1 : (p.y - o[1]) / ((hx[1] - o[1]) || 1e-9);
        if (e.shiftKey && i % 2 === 0) { const s = Math.max(Math.abs(sx), Math.abs(sy)); sx = Math.sign(sx || 1) * s; sy = Math.sign(sy || 1) * s; }
        applyM(drag.st, sc(sx, sy, o[0], o[1])); draw(); return; }
      if (drag.kind === 'rotate') { const b = drag.b, cx = b.x + b.w / 2, cy = b.y + b.h / 2; let a = Math.atan2(p.y - cy, p.x - cx) - Math.atan2(drag.p0.y - cy, drag.p0.x - cx); if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); applyM(drag.st, rot(a, cx, cy)); status.textContent = 'Turn ' + Math.round(a * 180 / Math.PI) + '°'; draw(); return; }
      if (drag.kind === 'nodes') { const lead = drag.h.n, q = snapXY(lead.x + dx, lead.y + dy, e, new Set(), selN); dx = q[0] - lead.x; dy = q[1] - lead.y;
        selN.forEach((n) => { n.x += dx; n.y += dy; n.ix += dx; n.iy += dy; n.ox += dx; n.oy += dy; }); drag.p0 = { x: drag.p0.x + dx, y: drag.p0.y + dy }; draw(); return; }
      if (drag.kind === 'handle') { const n = drag.h.n, w = drag.h.h, o = w === 'i' ? 'o' : 'i';
        const smooth = !drag.alt && !e.altKey && (n[o + 'x'] !== n.x || n[o + 'y'] !== n.y); n[w + 'x'] = p.x; n[w + 'y'] = p.y;
        if (smooth) { const L = Math.hypot(n[o + 'x'] - n.x, n[o + 'y'] - n.y), a = Math.atan2(n.y - p.y, n.x - p.x); n[o + 'x'] = n.x + L * Math.cos(a); n[o + 'y'] = n.y + L * Math.sin(a); } draw(); return; }
      if (drag.kind === 'penh') { const n = drag.n; if (drag.closing) return; n.ox = p.x; n.oy = p.y; n.ix = 2 * n.x - p.x; n.iy = 2 * n.y - p.y; draw(); return; }
      if (drag.kind === 'pencil') { const L = drag.pts[drag.pts.length - 1]; if (Math.hypot(p.x - L.x, p.y - L.y) > 2 * U()) drag.pts.push(p); const u = U(); ovl = `<polyline points="${drag.pts.map((q) => q.x + ',' + q.y).join(' ')}" fill="none" stroke="${paint.stroke !== 'none' ? paint.stroke : '#1d2330'}" stroke-width="${paint.sw * u}"/>`; overlay(); return; }
      if (drag.kind === 'shape') { const q = snapXY(p.x, p.y, e, new Set([drag.it])); shape(drag.it, drag.p0, { x: q[0], y: q[1] }, e.shiftKey, e.altKey); draw(); return; }
      if (drag.kind === 'marq') { const x = Math.min(drag.p0.x, p.x), y = Math.min(drag.p0.y, p.y), w = Math.abs(dx), h = Math.abs(dy), u = U(); drag.r = { x, y, w, h }; ovl = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2f6bff" fill-opacity=".06" stroke="#2f6bff" stroke-width="${u}" stroke-dasharray="${3 * u} ${2 * u}"/>`; overlay(); }
    }
    function up() {
      if (!drag) return; const d = drag; drag = null; ovl = ''; snapMark = '';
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
    const KEYS = { v: 'v', a: 'a', p: 'p', n: 'n', m: 'm', l: 'l', '\\': '\\', i: 'i', h: 'h', z: 'z', t: 't' };
    let escOnce = 0;
    W = { root, get doc() { return doc; }, get set() { return setMode; }, get mz() { return MZ; }, set mz(v) { MZ = { ...MZ0(), ...v }; panelKey = ''; draw(); }, mzFind: () => mzFind(), get mzGal() { return mzGal; }, sel, selN, api: { separate, startSet, saveSet, pathfind, crop, savePart, ptCorner, ptSmooth, ptCut, ptJoin, ptClose, setTool, draw, save, pick: (items) => { sel.clear(); items.forEach((x) => sel.add(x)); panelKey = ''; draw(); } }, key: (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') { if (e.key === 'Escape') e.target.blur(); return; }
      e.stopPropagation(); const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.key === ' ') { space = true; sv.style.cursor = 'grab'; e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (cmenu) { cclose(); return; } if (pen) { endPen(); return; } if (sel.size || selN.size || selP.size) { sel.clear(); selN.clear(); selP.clear(); draw(); return; } if (Date.now() - escOnce < 800 && (!dirty || confirm('Close without saving the changes?'))) close(); else { escOnce = Date.now(); status.textContent = 'Esc again closes without saving'; } return; }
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
    // the right-click menu: Edit (points) and the usual tools for what is under the pointer, never greyed while something is picked
    let cmenu = null; const cclose = () => { if (cmenu) { cmenu.remove(); cmenu = null; } };
    sv.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation(); cclose(); if (pen) endPen(); const p = pt(e), L = [];
      const go = (label, f, dis, tip) => L.push({ label, f, dis, tip }), sep = () => L.push(null);
      const hn = (tool === 'a' || selP.size || sel.size) ? hitNode(p) : null, t = topOf(e.target);
      if (hn && !hn.h) { if (!selN.has(hn.n)) { selN.clear(); selN.add(hn.n); } draw();
        go('Corner point', ptCorner, 0, 'Sharp: the handles fold back onto the point'); go('Smooth point', ptSmooth, 0, 'Round: the handles in line');
        go('Cut the line here', ptCut); go('Join the two ends', ptJoin, 0, 'Pick two open ends (Shift+click) first'); go('Close the path', ptClose);
        go('Delete this point', () => { push(); removeNode(hn.n); selN.delete(hn.n); draw(); }); sep(); }
      else if (tool === 'a' && t && !t.lock) { const h = nearestOnPaths(p); if (h) go('Add a point here', () => { push(); addPointAt(h); draw(); }); }
      if (t && !t.lock && !hn) { if (!sel.has(t)) { sel.clear(); selN.clear(); sel.add(t); } draw(); }
      if (sel.size) {
        const one = [...sel][0];
        go(one.t === 'text' ? '✎ Edit the text' : '✎ Edit points (shape)', () => { if (one.t === 'text') { setTool('v'); W.focusText = true; panelKey = ''; draw(); } else { setTool('a'); sel.add(one); draw(); } }, 0, 'Show its points and handles to reshape it (double-click does the same)');
        go('Select (move, size, turn)', () => { setTool('v'); draw(); }); sep();
        go('Duplicate', dup, 0, 'Ctrl+D'); go('Delete', del, 0, 'Delete key'); sep();
        go('Bring to front', () => order('front')); go('Send to back', () => order('back'));
        go('Group', group, sel.size < 2, 'Pick two or more (Shift+click)'); go('Ungroup', ungroup, ![...sel].some((x) => x.t === 'g')); sep();
        go('Crop to this (keep only it)', crop); if (opt.onPart) go('Save it as new art…', savePart, 0, 'Keeps the picked part as an art of its own');
      } else if (!hn) { go('Select all', () => { sel.clear(); doc.items.forEach((x) => { if (!x.lock && !x.hide) sel.add(x); }); setTool('v'); draw(); }); go('Fit the view', () => fitView()); }
      sep(); go('Undo', undo, !undoS.length, 'Ctrl+Z'); go('Redo', redo, !redoS.length, 'Ctrl+Y');
      while (L.length && L[L.length - 1] === null) L.pop();
      cmenu = E('div', { role: 'menu', style: `position:fixed;left:${e.clientX}px;top:${e.clientY}px;z-index:9700;background:#fff;border:1px solid #cfd5e1;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.25);padding:3px 0;min-width:190px;font:12px system-ui` });
      L.forEach((it) => { if (!it) { cmenu.append(E('div', { style: 'height:1px;background:#eef0f4;margin:3px 0' })); return; }
        const b = E('div', { role: 'menuitem', title: it.tip || '', style: `padding:4px 14px;cursor:${it.dis ? 'default' : 'pointer'};color:${it.dis ? '#a0a6b4' : '#1d2330'}` }, it.label);
        if (!it.dis) { b.onmouseenter = () => (b.style.background = '#ede9fe'); b.onmouseleave = () => (b.style.background = ''); b.onclick = () => { cclose(); it.f(); }; }
        cmenu.append(b); });
      root.append(cmenu); const r = cmenu.getBoundingClientRect(); if (r.right > innerWidth) cmenu.style.left = Math.max(0, innerWidth - r.width - 4) + 'px'; if (r.bottom > innerHeight) cmenu.style.top = Math.max(0, innerHeight - r.height - 4) + 'px';
    });
    root.addEventListener('pointerdown', (e) => { if (cmenu && !cmenu.contains(e.target)) cclose(); }, true);
    sv.addEventListener('dblclick', (e) => { if (tool === 'v') { const t = topOf(e.target); if (t && t.t === 'text') { W.focusText = true; panelKey = ''; draw(); return; } if (t) { setTool('a'); sel.add(t); draw(); } } });
    // ---- save
    function save(margins) {
      if (pen) endPen();
      const art = { vb: VB.slice(), css: base.css || '', body: docSvg(doc), src: null, mz: clone(MZ) };
      if (MZ.on && mzR()) { const fxOn = Object.values(MZ.fx).some((v) => v); if (fxOn) { art.src = art.body; art.body = docSvg({ defs: doc.defs, items: mzWarp(doc, MZ, kind, mzR()).doc.items }); } }
      if (cropped) { if (UB) art.u = UB.slice(); if (BB) art.box = BB.slice(); if (window.ABD_fit && ABD_fit.forget) ABD_fit.forget(def.id); }
      close(); if (after) after(art, margins);
    }
    draw(); requestAnimationFrame(() => { fitView(); setTool('v'); status.textContent = `${doc.items.length} object${doc.items.length === 1 ? '' : 's'} read from the art. ` + TOOLS[0][3]; });
    return { get doc() { return doc; } };
  }
  window.ABD_vector = { open, close, readArt, parseD, pathD, docSvg, mzWarp, CURVES, MZ0, liveEnds, liveBody, get state() { return W; } };
})();
