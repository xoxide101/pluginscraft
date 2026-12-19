/* ABDCraft: the outline's points, as their own editable geometry (separate from the pictures on them).
   Edit points (ribbon Points › Edit points, or P): every point of the outline shows as a handle.
   · drag a point: the border follows. Symmetric (on by default) moves its mirror points too; Alt+drag moves only that one
   · right-click the outline: Add a point here (four, mirrored, when symmetric); right-click a point: reset, delete…
   · arrows nudge the picked point (Shift: ×10), Delete removes an added point, Esc lets go
   Kept in the design: S.nodes = { mv: { j: [dx, dy] }, add: [{ id, gid, a, t, fx, fy, mx, my }] } (parts of the frame),
   so moved points follow page size and margin changes. With nothing moved or added the border is exactly as before. */
(function () {
  'use strict';
  if (!window.ABD || typeof path !== 'function') return;
  const KEY = 'abdcraft-points';
  const O = Object.assign({ on: false, sym: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const keepO = () => localStorage.setItem(KEY, JSON.stringify(O));
  const nodes = () => { if (!S.nodes || typeof S.nodes !== 'object') S.nodes = {}; S.nodes.mv = S.nodes.mv || {}; S.nodes.add = S.nodes.add || []; return S.nodes; };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const COL = { c: '#e5345a', m: '#2453c7', o: '#2e9e48', p: '#d9480f' };
  const KIND = { c: 'Corner', m: 'Centre', o: 'Off-centre', p: 'Added point' };
  let picked = null;   // { j } for one of the 16, { id } for an added point
  // mirror partners round the frame: left↔right is j → 4−j, top↔bottom is j → 12−j (mod 16)
  const mV = (j) => (4 - j + 16) % 16, mH = (j) => (12 - j + 16) % 16;

  // where everything is, as drawn (inside fitted, like the engine)
  const geo = (W, H) => fitted(() => { const r = frame(W, H, 0); return { r, w: r.x1 - r.x0, h: r.y1 - r.y0, Q: path(r) }; });
  function nameOf(q, Q) {
    if (q.k === 'p') return 'Added point ' + (Q.filter((x) => x.k === 'p').indexOf(q) + 1);
    let n = 0; for (const x of Q) { if (x.k === q.k) n++; if (x === q) break; }
    return (q.k === 'c' ? 'C' : q.k === 'm' ? 'M' : 'O') + n;
  }
  const same = (a, q) => a && (a.id ? q.id === a.id : q.j === a.j && q.k !== 'p');
  function pickedPos(W, H) { if (!picked) return null; const g = geo(W, H), q = g.Q.find((x) => same(picked, x)); return q ? { x: q.x, y: q.y, name: nameOf(q, g.Q), k: q.k } : null; }

  // ---------------------------------------------------------------- changing points (moves stored as parts of the frame)
  function setMove(j, dx, dy, alone) {
    const N = nodes(), put = (k, x, y) => { if (Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6) delete N.mv[k]; else N.mv[k] = [x, y]; };
    if (alone || !O.sym) { put(j, dx, dy); return; }
    const v = mV(j), h = mH(j), vh = mV(h);
    // a point on a centre line has itself as its mirror: it can only move along that line
    if (v === j) dx = 0; if (h === j) dy = 0;
    put(j, dx, dy); put(v, -dx, dy); put(h, dx, -dy); put(vh, -dx, -dy);
  }
  function setAdded(id, fx, fy, alone) {
    const N = nodes(), a = N.add.find((x) => x.id === id); if (!a) return;
    if (alone || !O.sym || !a.gid) { a.fx = fx; a.fy = fy; return; }
    N.add.filter((x) => x.gid === a.gid).forEach((x) => { x.fx = fx * a.mx * x.mx; x.fy = fy * a.my * x.my; });
  }
  function addAt(W, H, x, y) {
    const g = geo(W, H), P = fitted(() => points(g.r));
    // the nearest stretch between two of the 16 points
    let best = null;
    for (let a = 0; a < 16; a++) { const p = P[a], q = P[(a + 1) % 16], dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0.02, Math.min(0.98, ((x - p.x) * dx + (y - p.y) * dy) / l2)), px = p.x + dx * t, py = p.y + dy * t, d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) best = { a, t, d, px, py }; }
    if (!best) return null;
    snap(); const N = nodes(), fx = (x - best.px) / g.w, fy = (y - best.py) / g.h, gid = O.sym ? uid() : null, id = uid();
    N.add.push({ id, gid, a: best.a, t: best.t, fx, fy, mx: 1, my: 1 });
    if (O.sym) {   // the mirrors: the stretch a→a+1 mirrors to (3−a)→(4−a) left↔right and (11−a)→(12−a) top↔bottom, run backwards
      const av = (3 - best.a + 16) % 16, ah = (11 - best.a + 16) % 16, avh = (3 - ah + 16) % 16;
      N.add.push({ id: uid(), gid, a: av, t: 1 - best.t, fx: -fx, fy, mx: -1, my: 1 });
      N.add.push({ id: uid(), gid, a: ah, t: 1 - best.t, fx, fy: -fy, mx: 1, my: -1 });
      N.add.push({ id: uid(), gid, a: avh, t: best.t, fx: -fx, fy: -fy, mx: -1, my: -1 });
    }
    picked = { id }; refresh(); return id;
  }
  function delAdded(id, alone) { const N = nodes(), a = N.add.find((x) => x.id === id); if (!a) return; snap(); N.add = N.add.filter((x) => (alone || !O.sym || !a.gid ? x.id !== id : x.gid !== a.gid)); if (picked && picked.id) picked = null; refresh(); }
  function resetOne(sel, alone) { snap(); if (sel.id) setAdded(sel.id, 0, 0, alone); else setMove(sel.j, 0, 0, alone); refresh(); }
  function resetAll() { snap(); delete S.nodes; picked = null; refresh(); }
  const changed = () => { const N = S.nodes; return !!(N && ((N.mv && Object.keys(N.mv).length) || (N.add && N.add.length))); };

  // ---------------------------------------------------------------- on the page
  function hitPoint(p) {
    const g = geo(p.W, p.H), r = 9 / p.k; let best = null;
    g.Q.forEach((q) => { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < r && (!best || d < best.d)) best = { q, d }; });
    return best && best.q;
  }
  function nearOutline(p) {   // how far the pointer is from the outline (straight stretches between points)
    const Q = geo(p.W, p.H).Q; let d = Infinity;
    Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)); d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)); });
    return d;
  }
  let drag = null;
  window.ABD_pointsDown = (e) => {
    if (!O.on) return false;
    const p = toPage(e), q = hitPoint(p);
    if (!q) { if (picked) { picked = null; draw(); ABD.update(); } return false; }
    e.preventDefault(); picked = q.k === 'p' ? { id: q.id } : { j: q.j };
    if (typeof cur === 'number') cur = -1; if (window.ABD_text && ABD_text.picked >= 0) ABD_text.pick(-1);
    const g = geo(p.W, p.H), N = nodes(), a = q.k === 'p' ? N.add.find((x) => x.id === q.id) : null, m0 = a ? [a.fx || 0, a.fy || 0] : (N.mv[q.j] || [0, 0]).slice();
    drag = { x0: p.x, y0: p.y, m0, w: g.w, h: g.h, alone: e.altKey, moved: false };
    const mv = (ev) => { const pp = toPage(ev); let dx = (pp.x - drag.x0) / drag.w, dy = (pp.y - drag.y0) / drag.h;
      if (ev.shiftKey) { if (Math.abs(dx * drag.w) > Math.abs(dy * drag.h)) dy = 0; else dx = 0; }   // Shift: straight across or down
      if (!drag.moved) { snap(); drag.moved = true; }
      if (picked.id) setAdded(picked.id, drag.m0[0] + dx, drag.m0[1] + dy, drag.alone); else setMove(picked.j, drag.m0[0] + dx, drag.m0[1] + dy, drag.alone);
      draw(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (drag && drag.moved) refresh(); else { draw(); ABD.update(); } drag = null; };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    draw(); ABD.update(); return true;
  };
  window.ABD_pointsMenu = (e) => {
    const p = toPage(e), q = hitPoint(p), near = nearOutline(p) < 14 / p.k;
    if (q) {
      const sel = q.k === 'p' ? { id: q.id } : { j: q.j }; picked = sel; draw();
      const g = geo(p.W, p.H), moved = q.k === 'p' ? true : !!(S.nodes && S.nodes.mv && S.nodes.mv[q.j]);
      return [{ head: `${nameOf(q, g.Q)} · ${KIND[q.k]}` },
        { label: 'Reset this point', dis: !moved, act: () => resetOne(sel, false) },
        { label: 'Reset only this one (not its mirrors)', dis: !moved || !O.sym, act: () => resetOne(sel, true) },
        ...(q.k === 'p' ? [{ label: O.sym ? 'Delete this point (and its mirrors)' : 'Delete this point', act: () => delAdded(q.id, false) }, { label: 'Delete only this one', dis: !O.sym, act: () => delAdded(q.id, true) }] : []),
        { label: (O.sym ? '✓ ' : '') + 'Symmetric (mirror moves)', act: () => { O.sym = !O.sym; keepO(); ABD.update(); } },
        { label: 'Reset all points', dis: !changed(), act: resetAll },
        { label: O.on ? 'Stop editing points' : 'Edit points', act: () => toggle() }];
    }
    if (O.on || near) {
      const own = [{ head: 'Outline' }, { label: O.sym ? 'Add a point here (and its mirrors)' : 'Add a point here', act: () => { if (!O.on) { O.on = true; keepO(); } addAt(p.W, p.H, p.x, p.y); } },
        { label: O.on ? 'Stop editing points' : 'Edit points', act: () => toggle() }, { label: 'Reset all points', dis: !changed(), act: resetAll }];
      return typeof pageItems === 'function' ? [...own, ...pageItems()] : own;
    }
    return null;
  };
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); toggle(); return; }
    if (!O.on || !picked) return;
    const st = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (st) { e.preventDefault(); e.stopPropagation(); const [W, H] = size(), g = geo(W, H), n = e.shiftKey ? 10 : 1, N = nodes(), a = picked.id ? N.add.find((x) => x.id === picked.id) : null, m = a ? [a.fx || 0, a.fy || 0] : (N.mv[picked.j] || [0, 0]);
      snap(); if (a) setAdded(a.id, m[0] + st[0] * n / g.w, m[1] + st[1] * n / g.h, e.altKey); else setMove(picked.j, m[0] + st[0] * n / g.w, m[1] + st[1] * n / g.h, e.altKey); refresh(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && picked.id) { e.preventDefault(); delAdded(picked.id, e.altKey); return; }
    if (e.key === 'Escape') { picked = null; draw(); ABD.update(); }
  }, true);

  // ---------------------------------------------------------------- drawn over the page (screen only)
  const prevOverlay = window.ABD_overlay;
  window.ABD_overlay = (W, H) => {
    let o = prevOverlay ? prevOverlay(W, H) : '';
    if (!O.on) return o;
    const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k, g = geo(W, H);
    o += `<path d="M${g.Q.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z" fill="none" stroke="#d9480f" stroke-opacity=".55" stroke-width="${u}" stroke-dasharray="${3 * u} ${3 * u}"/>`;
    g.Q.forEach((q) => {
      const on = same(picked, q), s = (on ? 6 : q.k === 'p' ? 3.6 : 4.6) * u, c = COL[q.k], fill = on ? c : '#fff', sw = (on ? 1.6 : 1.2) * u;
      if (q.k === 'c') o += `<rect x="${q.x - s}" y="${q.y - s}" width="${2 * s}" height="${2 * s}" fill="${fill}" stroke="${c}" stroke-width="${sw}"/>`;
      else if (q.k === 'm') o += `<path d="M${q.x} ${q.y - s * 1.25}L${q.x + s * 1.25} ${q.y}L${q.x} ${q.y + s * 1.25}L${q.x - s * 1.25} ${q.y}Z" fill="${fill}" stroke="${c}" stroke-width="${sw}"/>`;
      else o += `<circle cx="${q.x}" cy="${q.y}" r="${s}" fill="${q.k === 'p' && !on ? c : fill}" stroke="${c}" stroke-width="${sw}"/>`;
      if (on) o += `<text x="${q.x + 9 * u}" y="${q.y - 8 * u}" font-size="${10.5 * u}" font-family="system-ui" font-weight="700" fill="${c}" stroke="#fff" stroke-width="${3 * u}" paint-order="stroke">${nameOf(q, g.Q)}</text>`;
    });
    return o;
  };

  // ---------------------------------------------------------------- commands, ribbon
  function toggle() { O.on = !O.on; keepO(); if (!O.on) picked = null; draw(); ABD.update(); }
  if (ABD.icons && !ABD.icons.nodes) ABD.icons.nodes = 'M4 6h3v3H4zM17 6h3v3h-3zM10.5 15.5h3v3h-3zM7 7.5l3.5 8.5M17 7.5l-3.5 8.5';
  ABD.addCmd('pt.edit', { l: 'Edit points', i: 'nodes', key: 'P', tip: 'Show the outline’s points: drag them to reshape the border, right-click the outline to add one', run: toggle, on: () => O.on });
  ABD.addCmd('pt.sym', { l: 'Symmetric', i: 'flow', tip: 'Moving or adding a point does the same to its mirror points (Alt: only this one)', run: () => { O.sym = !O.sym; keepO(); ABD.update(); }, on: () => O.sym });
  ABD.addCmd('pt.reset', { l: 'Reset points', i: 'reset', tip: 'Every point back to where the settings put it; added points taken out', run: resetAll, dis: () => !changed() });
  ABD.addTab('points', 'Points', [['Points', ['pt.edit:big', 'pt.sym', 'pt.reset']]], 'border');
  ABD.addMenuItem('Format', 'pt.edit');
  window.ABD_points = { get picked() { return picked; }, pickedPos, get on() { return O.on; }, toggle, addAt };
})();
