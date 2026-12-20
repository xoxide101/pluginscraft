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
  const O = Object.assign({ on: false, sym: true, home: true, snap: true, mir: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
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
  // HOME (start) positions: where the settings put every point — the 16 with nothing moved, added points on their straight line
  function homeQ(W, H) {
    const N = S.nodes; if (!N) return geo(W, H).Q;
    try { S.nodes = { add: (N.add || []).map((a) => ({ ...a, fx: 0, fy: 0 })) }; return geo(W, H).Q; } finally { S.nodes = N; }
  }
  const keyOf = (q) => (q.k === 'p' ? 'p:' + q.id : 'j:' + q.j);
  let snapAt = null;   // where the drag snapped, for the marker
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
    if (!isFinite(x) || !isFinite(y)) return null;   // never store a point with no place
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
  function resetAll() { snap(); delete S.nodes; delete S.ptOff; picked = null; pic = -1; refresh(); }
  const changed = () => { const N = S.nodes; if (S.ptOff && Object.keys(S.ptOff).length) return true; return !!(N && ((N.mv && Object.keys(N.mv).length) || (N.add && N.add.length))); };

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
  // ---- any object dragged onto anchor points: HOME points, the points as they are now, spot picture centres (Ctrl: free)
  window.ABD_snapPt = (x, y, p, ev) => {
    snapAt = null; if (!O.snap || (ev && ev.ctrlKey)) return { x, y };
    const r = 9 / p.k, cand = [...homeQ(p.W, p.H), ...geo(p.W, p.H).Q];
    try { for (let j = 0; j < 16; j++) { const q = ptSpot(p.W, p.H, j); if (ICONS[ptId(j, q.p)]) cand.push(q); } } catch (er) { /* busy */ }
    let best = null; cand.forEach((c) => { const d = Math.hypot(c.x - x, c.y - y); if (d < r && (!best || d < best.d)) best = { d, c }; });
    if (best) { snapAt = { x: best.c.x, y: best.c.y, kind: 'pt', ext: 1 }; return { x: best.c.x, y: best.c.y }; }
    let ax = null, ay = null; cand.forEach((c) => { if (Math.abs(c.x - x) < r && (ax == null || Math.abs(c.x - x) < Math.abs(ax - x))) ax = c.x; if (Math.abs(c.y - y) < r && (ay == null || Math.abs(c.y - y) < Math.abs(ay - y))) ay = c.y; });
    if (ax != null) x = ax; if (ay != null) y = ay; if (ax != null || ay != null) snapAt = { x, y, kind: ax != null && ay != null ? 'pt' : ax != null ? 'v' : 'h', ext: 1 };
    return { x, y };
  };
  addEventListener('pointerup', () => { if (snapAt && snapAt.ext) { snapAt = null; setTimeout(draw); } });
  // ---- Mirror changes (Object ribbon): a spot picture's move, size and turn go to its mirror pictures too
  const mirrors = (j) => [[mV(j), -1, 1], [mH(j), 1, -1], [mV(mH(j)), -1, -1]].filter(([m], n, a) => m !== j && a.findIndex((x) => x[0] === m) === n);
  // ---- one picked picture, either kind: code 0–15 a spot picture, 1000+i the i-th flowing picture (S.flo[i])
  const FL = 1000, isF = (c) => c >= FL;
  const fkey = (c) => { const f = FLOWPOS[c - FL]; return f ? f.key : null; };   // where it belongs in the pattern
  const flo = (c) => (S.flo && S.flo[fkey(c)]) || {};
  function floSet(c, patch) { const k0 = fkey(c); if (!k0) return; S.flo = S.flo || {}; const f = { ...flo(c), ...patch }; for (const k in f) if (f[k] == null) delete f[k]; if (Object.keys(f).length) S.flo[k0] = f; else delete S.flo[k0]; }
  // designs saved before keys: changes kept by number are moved onto the picture at that number (the layout they were made on)
  function migrateFlo(W, H) { if (!S.flo || !Object.keys(S.flo).some((k) => /^\d+$/.test(k))) return; drawSvgOnce(W, H); const n = {};
    for (const k in S.flo) { if (/^\d+$/.test(k)) { const f = FLOWPOS[+k]; if (f) n[f.key] = S.flo[k]; } else n[k] = S.flo[k]; } S.flo = n; memoK = ''; FLOWPOS.__w = 0; }
  function objPos(W, H, c, home) {
    if (!isF(c)) return ptSpot(W, H, c, home);
    drawSvgOnce(W, H); const f = FLOWPOS[c - FL]; if (!f) return null; const g = flo(c);
    if (home) return { x: f.hx, y: f.hy, sz: f.hsz, rot: 0 };
    const o = g.o || [0, 0]; return { x: f.hx + o[0], y: f.hy + o[1], sz: f.hsz * (g.s || 1), rot: g.r || 0, hide: !!g.hide };
  }
  let busyF = false;   // working out where the flowing pictures are draws the border once; never inside itself
  function drawSvgOnce(W, H) { if (busyF || (FLOWPOS.length && FLOWPOS.__w === W)) return; busyF = true; try { drawSvg(W, H, false); } catch (er) { /* busy */ } finally { busyF = false; } FLOWPOS.__w = W; }
  const getOff = (c) => (isF(c) ? (flo(c).o || [0, 0]).slice() : ((S.ptOff && S.ptOff[c]) || [0, 0]).slice());
  const scaleOf = (c) => (isF(c) ? flo(c).s || 1 : ptScale(c));
  const nameOfObj = (c) => (isF(c) ? 'Flowing picture ' + (c - FL + 1) : 'Spot picture ' + (typeof LBL !== 'undefined' ? LBL[c] : c));
  function objAt(p) {
    const j = typeof pointPicAt === 'function' ? pointPicAt(p) : -1; if (j >= 0) return j;
    if (window.ABD_layers && !ABD_layers.can('flow')) return -1;
    drawSvgOnce(p.W, p.H); let best = -1, bd = Infinity;
    FLOWPOS.forEach((f, i) => { const q = objPos(p.W, p.H, FL + i); if (!q || (q.hide && !O.home)) return; const d = Math.hypot(p.x - q.x, p.y - q.y); if (d <= Math.max(q.sz / 2, 10 / p.k) && d < bd) { bd = d; best = FL + i; } });
    return best;
  }
  function putOff(j, dx, dy) { if (isF(j)) { floSet(j, { o: Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 ? null : [dx, dy] }); return; } S.ptOff = S.ptOff || {}; const w = (k, x, y) => { if (Math.abs(x) < 0.01 && Math.abs(y) < 0.01) delete S.ptOff[k]; else S.ptOff[k] = [x, y]; };
    if (O.mir) mirrors(j).forEach(([m, sx, sy]) => w(m, dx * sx, dy * sy)); w(j, dx, dy); }
  function setRot(j, a) { if (isF(j)) { a = ((a % 360) + 540) % 360 - 180; floSet(j, { r: Math.abs(a) < 0.01 ? null : +a.toFixed(2) }); return; } S.ptRot = S.ptRot || {}; const w = (k, v) => { v = ((v % 360) + 540) % 360 - 180; if (Math.abs(v) < 0.01) delete S.ptRot[k]; else S.ptRot[k] = +v.toFixed(2); };
    if (O.mir) mirrors(j).forEach(([m, sx, sy]) => w(m, sx * sy < 0 ? -a : a)); w(j, a); }
  // ---- groups: pictures that belong together (a flower and its leaf). S.grp = [{ m: [refs], solo: [refs] }]
  // ref: 's<j>' a spot picture, 'f<key>' a flowing picture (its place in the pattern). solo = in the group but moves on its own
  const refOf = (c) => (isF(c) ? 'f' + fkey(c) : 's' + c);
  const codeOf = (r) => { if (r[0] === 's') return +r.slice(1); const i = FLOWPOS.findIndex((f) => f.key === r.slice(1)); return i < 0 ? -1 : FL + i; };
  const grpOf = (c) => { const r = refOf(c); return (S.grp || []).findIndex((g) => g.m.includes(r)); };
  const follows = (g, r) => !(g.solo || []).includes(r);
  function grpTidy() { if (!S.grp) return; S.grp.forEach((g) => { g.solo = (g.solo || []).filter((r) => g.m.includes(r)); if (!g.solo.length) delete g.solo; }); S.grp = S.grp.filter((g) => g.m.length > 1); if (!S.grp.length) delete S.grp; }
  // the others that move along when c is dragged (c itself must follow, or it moves alone)
  function mates(c) { const gi = grpOf(c); if (gi < 0) return []; const g = S.grp[gi], r = refOf(c); if (!follows(g, r)) return [];
    return g.m.filter((x) => x !== r && follows(g, x)).map(codeOf).filter((x) => x >= 0); }
  function grpToggle(gi, c) { const r = refOf(c); S.grp = S.grp || []; let g = S.grp[gi];
    if (!g) { g = { m: [] }; S.grp.push(g); gi = S.grp.length - 1; }
    const oth = grpOf(c); if (oth >= 0 && oth !== gi) S.grp[oth].m = S.grp[oth].m.filter((x) => x !== r);
    g.m = g.m.includes(r) ? g.m.filter((x) => x !== r) : g.m.concat(r); return gi; }
  function touching(W, H, c) { const q = objPos(W, H, c), out = []; drawSvgOnce(W, H);
    const all = []; for (let j = 0; j < 16; j++) if (j !== c && ICONS[ptId(j, ptSpot(W, H, j).p)]) all.push(j); FLOWPOS.forEach((f, i) => { if (FL + i !== c) all.push(FL + i); });
    all.forEach((d) => { const b = objPos(W, H, d); if (b && !b.hide && Math.hypot(b.x - q.x, b.y - q.y) < (b.sz + q.sz) / 2 * 0.92) out.push(d); }); return out; }
  // ---- "Delete this?" — asked before anything is taken off (Enter: delete, Esc: keep). Undo still brings it back.
  const askOn = () => localStorage.getItem('abdcraft-askdel') !== 'no';   // the setting: Edit › Ask before deleting (on unless turned off)
  window.ABD_ask = (what, fn) => {
    if (!askOn()) { fn(); return; }
    document.querySelectorAll('.abd-ask').forEach((x) => x.__done && x.__done(false));
    const box = document.createElement('div'); box.className = 'abd-ask'; box.setAttribute('role', 'dialog');
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.18);font:13px Segoe UI,sans-serif';
    box.innerHTML = `<div style="background:#fff;border:1px solid #c9c9d6;border-radius:8px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:14px 16px;min-width:280px;max-width:420px;color:#222">
      <div style="font-weight:600;margin-bottom:6px">Are you sure? Delete ${what}</div><div style="color:#555;margin-bottom:10px">Undo (Ctrl+Z) brings it back.</div><label style="display:flex;gap:6px;align-items:center;color:#555;margin-bottom:12px" title="The same switch as Edit › Ask before deleting and Home › Deleting"><input type="checkbox" checked> Ask before deleting (untick: delete straight away from now on)</label>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-k="no" style="padding:5px 14px;border:1px solid #bbb;background:#f6f6f8;border-radius:5px;cursor:pointer">Keep it</button>
      <button type="button" data-k="yes" style="padding:5px 14px;border:1px solid #b42318;background:#d92d20;color:#fff;border-radius:5px;cursor:pointer">Delete</button></div></div>`;
    const done = (yes) => { if (yes && !box.querySelector('input').checked) { localStorage.setItem('abdcraft-askdel', 'no'); ABD.update(); } box.remove(); removeEventListener('keydown', key, true); if (yes) fn(); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.stopImmediatePropagation(); done(true); } else if (e.key !== 'Tab' && e.key !== ' ' && e.key !== 'Enter') { e.stopImmediatePropagation(); } };
    box.__done = done;
    box.addEventListener('click', (e) => { const k = e.target.dataset && e.target.dataset.k; if (k) done(k === 'yes'); else if (e.target === box) done(false); });
    addEventListener('keydown', key, true); document.body.append(box); box.querySelector('[data-k=yes]').focus();
  };
  let grpAdd = -1;   // adding to a group by clicking pictures: the group's number, -1 when not
  // the turn handle: above the picked spot picture; snaps to 0° (home) and every 15°
  function rotHandle(W, H, k) { const q = objPos(W, H, pic), a = (q.rot || 0) * Math.PI / 180, L = q.sz / 2 + 22 / k; return { q, x: q.x + Math.sin(a) * L, y: q.y - Math.cos(a) * L }; }
  function rotDrag(e, p) {
    e.preventDefault(); const j = pic, q = objPos(p.W, p.H, j), a0 = q.rot || 0, R0 = selList().filter((c) => c !== j).map((c) => [c, (objPos(p.W, p.H, c) || {}).rot || 0]); let moved = false;
    const mv = (ev) => { const pp = toPage(ev); let a = Math.atan2(pp.x - q.x, -(pp.y - q.y)) * 180 / Math.PI;
      snapAt = null; if (!ev.ctrlKey) { const st = Math.round(a / 15) * 15; if (Math.abs(a - st) < 4) { a = st; if (st % 360 === 0) snapAt = { x: q.x, y: q.y - q.sz / 2, kind: 'rot' }; } }
      if (!moved) { snap(); moved = true; } setRot(j, a); R0.forEach(([c, r0]) => setRot(c, r0 + a - a0)); draw(); ABD.update(); };
    const up = () => { snapAt = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) refresh(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  // the picked spot picture's corner handles: drag to make it bigger or smaller (from its centre; snaps to its home size)
  function sizeHandleAt(p) {
    if (pic < 0) return false; const q = objPos(p.W, p.H, pic); if (!q) return false; const h = q.sz / 2, r = 7 / p.k;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([sx, sy]) => Math.abs(p.x - (q.x + sx * h)) < r && Math.abs(p.y - (q.y + sy * h)) < r);
  }
  function setScale(j, k) { k = Math.max(0.05, Math.min(20, k)); if (isF(j)) { floSet(j, { s: Math.abs(k - 1) < 1e-4 ? null : k }); return; } S.ptScale = S.ptScale || {}; const w = (m) => { if (Math.abs(k - 1) < 1e-4) delete S.ptScale[m]; else S.ptScale[m] = k; }; if (O.mir) mirrors(j).forEach(([m]) => w(m)); w(j); }
  function sizeDrag(e, p) {
    e.preventDefault(); const j = pic, q = objPos(p.W, p.H, j), base = q.sz / scaleOf(j), k0 = scaleOf(j), S0 = selList().filter((c) => c !== j).map((c) => [c, scaleOf(c)]); let moved = false;
    const mv = (ev) => { const pp = toPage(ev); let k = 2 * Math.max(Math.abs(pp.x - q.x), Math.abs(pp.y - q.y)) / base;
      snapAt = null; if (O.snap && !ev.ctrlKey && Math.abs(k - 1) < 0.05) { k = 1; snapAt = { x: q.x, y: q.y - base / 2, kind: 'size' }; }
      if (!moved) { snap(); moved = true; } setScale(j, k); S0.forEach(([c, s0]) => setScale(c, s0 * k / k0)); draw(); ABD.update(); };
    const up = () => { snapAt = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) refresh(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  window.ABD_pointsDown = (e) => {
    if (grpAdd >= 0) { const p0 = toPage(e), j0 = objAt(p0); e.preventDefault();
      if (j0 >= 0) { snap(); grpAdd = grpToggle(grpAdd, j0); refresh(); } else { grpAdd = -1; grpTidy(); refresh(); } return true; }   // a click off the pictures ends it
    { const p0 = toPage(e); if (pic >= 0 && objPos(p0.W, p0.H, pic)) { const h = rotHandle(p0.W, p0.H, p0.k); if (Math.hypot(p0.x - h.x, p0.y - h.y) < 8 / p0.k) { rotDrag(e, p0); return true; } } if (sizeHandleAt(p0)) { sizeDrag(e, p0); return true; } }
    // a spot picture: a plain drag moves it off its HOME anchor (always); Alt+drag carries it to another spot as before
    if (!O.on) { if (e.altKey) return false; const p0 = toPage(e), j0 = objAt(p0);
      if (j0 >= 0) { picDrag(e, p0, j0); return true; } if (pic >= 0 && !e.shiftKey && !e.ctrlKey) { pic = -1; msel = []; draw(); ABD.update(); } return false; }
    const p = toPage(e); let q = hitPoint(p);
    { const j = !e.altKey ? objAt(p) : -1;   // a picture and a point both under the pointer: the nearer centre wins
      if (j >= 0) { const c = objPos(p.W, p.H, j); if (!q || Math.hypot(p.x - c.x, p.y - c.y) < Math.hypot(p.x - q.x, p.y - q.y)) { picDrag(e, p, j); return true; } } }
    if (!q) { if (picked || pic >= 0) { picked = null; pic = -1; draw(); ABD.update(); } return false; }
    pic = -1;
    e.preventDefault(); picked = q.k === 'p' ? { id: q.id } : { j: q.j };
    if (typeof cur === 'number') cur = -1; if (window.ABD_text && ABD_text.picked >= 0) ABD_text.pick(-1);
    const g = geo(p.W, p.H), N = nodes(), a = q.k === 'p' ? N.add.find((x) => x.id === q.id) : null, m0 = a ? [a.fx || 0, a.fy || 0] : (N.mv[q.j] || [0, 0]).slice();
    // base: where the point sits with no move of its own (its move is base + m × frame size)
    const HQ = homeQ(p.W, p.H), own = HQ.find((h) => keyOf(h) === keyOf(q));
    drag = { x0: p.x, y0: p.y, m0, w: g.w, h: g.h, alone: e.altKey, moved: false, bx: q.x - m0[0] * g.w, by: q.y - m0[1] * g.h, HQ, own, r: 9 / p.k };
    const mv = (ev) => { const pp = toPage(ev); let dx = (pp.x - drag.x0) / drag.w, dy = (pp.y - drag.y0) / drag.h;
      if (ev.shiftKey) { if (Math.abs(dx * drag.w) > Math.abs(dy * drag.h)) dy = 0; else dx = 0; }   // Shift: straight across or down
      // snap to HOME positions (Ctrl held: no snapping): a home point, else in line with this point's own home across or down
      snapAt = null;
      if (O.snap && !ev.ctrlKey) {
        let x = drag.bx + (drag.m0[0] + dx) * drag.w, y = drag.by + (drag.m0[1] + dy) * drag.h, best = null;
        drag.HQ.forEach((h) => { const d = Math.hypot(h.x - x, h.y - y); if (d < drag.r && (!best || d < best.d)) best = { d, h }; });
        if (best) { x = best.h.x; y = best.h.y; snapAt = { x, y, kind: 'pt' }; }
        else if (drag.own) { if (Math.abs(x - drag.own.x) < drag.r) { x = drag.own.x; snapAt = { x, y, kind: 'v' }; } if (Math.abs(y - drag.own.y) < drag.r) { y = drag.own.y; snapAt = { x, y, kind: snapAt ? 'pt' : 'h' }; } }
        if (snapAt) { dx = (x - drag.bx) / drag.w - drag.m0[0]; dy = (y - drag.by) / drag.h - drag.m0[1]; }
      }
      if (!drag.moved) { snap(); drag.moved = true; }
      if (picked.id) setAdded(picked.id, drag.m0[0] + dx, drag.m0[1] + dy, drag.alone); else setMove(picked.j, drag.m0[0] + dx, drag.m0[1] + dy, drag.alone);
      draw(); };
    const up = () => { snapAt = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (drag && drag.moved) refresh(); else { draw(); ABD.update(); } drag = null; };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    draw(); ABD.update(); return true;
  };
  // a spot picture moved off its HOME anchor by hand: S.ptOff = { j: [dx, dy] } (design units); snaps back near home
  let pic = -1;
  function picDrag(e, p, j) {
    if (e.shiftKey && !e.ctrlKey) { e.preventDefault(); selToggle(j); return; }   // Shift+click: add it to the picked ones, or take it out
    if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.__go) {   // Ctrl+click: the same; Ctrl+drag still moves it (free of snapping)
      e.preventDefault(); const sx = e.clientX, sy = e.clientY, off = () => { removeEventListener('pointermove', mv0); removeEventListener('pointerup', up0); };
      const mv0 = (ev) => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return; off(); picDrag({ __go: 1, shiftKey: false, ctrlKey: true, altKey: false, preventDefault() {}, clientX: sx, clientY: sy }, p, j); };
      const up0 = () => { off(); selToggle(j); };
      addEventListener('pointermove', mv0); addEventListener('pointerup', up0); return; }
    if (msel.length && !msel.includes(j)) msel = [];   // a plain click on one not picked: just that one
    e.preventDefault(); pic = j; picked = null; if (typeof cur === 'number') cur = -1; if (window.ABD_text && ABD_text.picked >= 0) ABD_text.pick(-1);
    const hm = objPos(p.W, p.H, j, true), o0 = getOff(j), r = 9 / p.k; let moved = false;
    const alone = e.shiftKey && e.ctrlKey, set = new Set(alone ? [] : mates(j));   // its group comes along, and every picked one (with theirs)
    if (msel.includes(j)) msel.forEach((c) => { set.add(c); if (!alone) mates(c).forEach((m) => set.add(m)); });
    set.delete(j); const M = [...set].map((c) => [c, getOff(c)]);
    const mv = (ev) => { const pp = toPage(ev); let x = hm.x + o0[0] + pp.x - p.x, y = hm.y + o0[1] + pp.y - p.y;
      if (ev.shiftKey) { if (Math.abs(pp.x - p.x) > Math.abs(pp.y - p.y)) y = hm.y + o0[1]; else x = hm.x + o0[0]; }
      snapAt = null;
      if (O.snap && !ev.ctrlKey) { if (Math.hypot(x - hm.x, y - hm.y) < r) { x = hm.x; y = hm.y; snapAt = { x, y, kind: 'pt' }; }
        else { if (Math.abs(x - hm.x) < r) { x = hm.x; snapAt = { x, y, kind: 'v' }; } if (Math.abs(y - hm.y) < r) { y = hm.y; snapAt = { x, y, kind: snapAt ? 'pt' : 'h' }; } } }
      if (!moved) { snap(); moved = true; }
      putOff(j, x - hm.x, y - hm.y);
      const ddx = x - hm.x - o0[0], ddy = y - hm.y - o0[1]; M.forEach(([c, o]) => putOff(c, o[0] + ddx, o[1] + ddy));
      draw(); };
    const up = () => { snapAt = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) refresh(); else { draw(); ABD.update(); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); draw(); ABD.update();
  }
  // ---- several picked at once: Shift+click or Ctrl+click adds or takes out, a box dragged on the empty page picks all inside;
  // they move, size (in proportion, each from its own centre) and turn together; the Transform box types the values for all
  let msel = [], mq = null;
  const selList = () => (msel.length ? msel.slice() : pic >= 0 ? [pic] : []);
  function selToggle(c) {
    let L = selList(); L = L.includes(c) ? L.filter((x) => x !== c) : L.concat(c);
    msel = L.length > 1 ? L : []; pic = L.includes(c) ? c : (L.length ? L[L.length - 1] : -1); picked = null; draw(); ABD.update();
  }
  function allObjs(W, H) { drawSvgOnce(W, H); const a = []; for (let j = 0; j < 16; j++) if (ICONS[ptId(j, ptSpot(W, H, j).p)]) a.push(j);
    FLOWPOS.forEach((f, i) => { const q = objPos(W, H, FL + i); if (q && !q.hide) a.push(FL + i); }); return a; }
  window.ABD_marquee = (e, p) => {   // called by the page for a press on nothing
    const add = e.shiftKey || e.ctrlKey, x0 = p.x, y0 = p.y; let moved = false;
    const mv = (ev) => { const pp = toPage(ev); if (!moved && Math.hypot(pp.x - x0, pp.y - y0) * p.k < 4) return; moved = true;
      mq = { x: Math.min(x0, pp.x), y: Math.min(y0, pp.y), w: Math.abs(pp.x - x0), h: Math.abs(pp.y - y0) }; draw(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (moved && mq) { const [W, H] = size(), got = allObjs(W, H).filter((c) => { const q = objPos(W, H, c); return q && q.x >= mq.x && q.x <= mq.x + mq.w && q.y >= mq.y && q.y <= mq.y + mq.h; });
        const L = add ? selList() : []; got.forEach((c) => { if (!L.includes(c)) L.push(c); });
        msel = L.length > 1 ? L : []; pic = L.length ? L[0] : -1; picked = null; }
      else if (!add) msel = [];
      mq = null; draw(); ABD.update(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  // the Transform box: size, turn and place from the home anchor, for the picked picture(s)
  let tf = null, tfPos = null;
  const U2 = () => window.ABD_units, IN2 = typeof IN !== 'undefined' ? IN : 96;
  function tfBuild() {
    tf = document.createElement('div'); tf.className = 'abd-tf';
    tf.innerHTML = `<div class="tf-hd" title="Drag to move this box"><b></b><span class="tf-x" title="Nothing picked (Esc)">✕</span></div>
      <label title="Size against its home size: 0 = as at home, −50 = half, +100 = twice (with several picked: all get this size)">Size <input data-f="s" type="number" step="5" min="-95" max="1900">±%</label>
      <label title="Turn, degrees (0 = as at home)">Turn <input data-f="r" type="number" step="15" min="-180" max="180">°</label>
      <label title="Across from its home anchor (with several picked: each from its own anchor)">X <input data-f="x" type="number" step="any"><i class="tf-u"></i></label>
      <label title="Down from its home anchor (with several picked: each from its own anchor)">Y <input data-f="y" type="number" step="any"><i class="tf-u"></i></label>
      <div class="tf-b"><button type="button" data-b="home" title="Back to its home anchor (place only)">⌂ To anchor</button><button type="button" data-b="reset" title="Size 100% and no turn">↺ Size &amp; turn</button><button type="button" data-b="edit" title="Edit this picture in the editor (Ctrl+E, or right-click it)">✎ Edit</button></div>`;
    const st = document.createElement('style');
    st.textContent = `.abd-tf { position: fixed; z-index: 70; background: #fff; border: 1px solid #c9b3e6; border-top: 3px solid #8e4ec6; border-radius: 7px; box-shadow: 0 6px 18px rgba(20,30,50,.18);
        padding: 0 8px 7px; font: 12px system-ui, "Segoe UI", sans-serif; color: #2b2f3a; display: grid; grid-template-columns: auto auto; gap: 4px 10px; width: max-content; }
      .abd-tf .tf-hd { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; margin: 0 -8px 2px; padding: 3px 8px; cursor: move; background: #f6f0fc; border-radius: 4px 4px 0 0; user-select: none; }
      .abd-tf .tf-hd b { flex: 1; color: #6b3fa0; font-size: 11.5px; }
      .abd-tf .tf-x { cursor: pointer; color: #6b3fa0; padding: 0 2px; } .abd-tf .tf-x:hover { color: #b42318; }
      .abd-tf label { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
      .abd-tf input { width: 58px; padding: 2px 4px; border: 1px solid #c8cfdc; border-radius: 4px; font: inherit; }
      .abd-tf i { font-style: normal; color: #6b7385; font-size: 11px; }
      .abd-tf .tf-b { grid-column: 1 / -1; display: flex; gap: 6px; } .abd-tf .tf-b button { flex: 1; padding: 3px 6px; border: 1px solid #c8cfdc; background: #f7f8fb; border-radius: 5px; cursor: pointer; font: inherit; }
      .abd-tf .tf-b button:hover { background: #f0e8fa; border-color: #8e4ec6; }
      body.abd-preview .abd-tf { display: none !important; }`;
    document.head.appendChild(st); document.body.appendChild(tf);
    tf.querySelector('.tf-x').onclick = () => { pic = -1; msel = []; draw(); ABD.update(); };
    tf.addEventListener('change', (e) => { const f = e.target.dataset.f; if (!f) return; const v = parseFloat(e.target.value); if (!isFinite(v)) return;
      snap(); selList().forEach((c) => { if (f === 's') setScale(c, (100 + v) / 100); else if (f === 'r') setRot(c, v);
        else { const o = getOff(c), d = U2() ? U2().from(v) * IN2 : v; if (f === 'x') putOff(c, d, o[1]); else putOff(c, o[0], d); } }); refresh(); });
    tf.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13) { e.preventDefault(); e.target.blur(); } else if (e.key === 'Escape') e.target.blur(); e.stopPropagation(); });   // Enter: leave the box (the browser applies the change once) and give the keys back to the page, so Ctrl+Z undoes it
    tf.addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'edit') { if (window.ABD_picEdit) ABD_picEdit.editSel(); return; } snap();
      selList().forEach((c) => { if (b.dataset.b === 'home') putOff(c, 0, 0); else { setScale(c, 1); setRot(c, 0); } }); refresh(); });
    const hd = tf.querySelector('.tf-hd');   // drag the box by its heading (it stays where you put it)
    hd.addEventListener('pointerdown', (e) => { if (e.target.closest('.tf-x')) return; e.preventDefault(); const r = tf.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => { tfPos = { x: Math.max(0, Math.min(innerWidth - 60, ev.clientX - dx)), y: Math.max(0, Math.min(innerHeight - 30, ev.clientY - dy)) }; tf.style.left = tfPos.x + 'px'; tf.style.top = tfPos.y + 'px'; };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
  }
  function tfSync(W, H) {
    const L = selList().filter((c) => objPos(W, H, c));
    if (!L.length) { if (tf) tf.style.display = 'none'; return; }
    if (!tf) tfBuild(); tf.style.display = '';
    if (!tfPos) { const v = $('#view') && $('#view').getBoundingClientRect(); if (v) { tf.style.left = (v.left + 30) + 'px'; tf.style.top = (v.top + 30) + 'px'; } }
    tf.querySelector('.tf-hd b').textContent = L.length > 1 ? `${L.length} pictures picked · typed values go to all` : (typeof nameOfObj === 'function' ? nameOfObj(L[0]) : 'Picked picture');
    const u = U2(), dec = u ? u.dec : 0; tf.querySelectorAll('.tf-u').forEach((i) => { i.textContent = u ? u.short : 'px'; });
    const val = (c, f) => { if (f === 's') return Math.round(scaleOf(c) * 100) - 100; if (f === 'r') return Math.round(((objPos(W, H, c) || {}).rot || 0) * 10) / 10;
      const o = getOff(c)[f === 'x' ? 0 : 1]; return u ? +u.to(o / IN2).toFixed(dec) : Math.round(o); };
    tf.querySelectorAll('input').forEach((inp) => { if (document.activeElement === inp) return; const f = inp.dataset.f, vs = L.map((c) => val(c, f)), same = vs.every((x) => x === vs[0]);
      inp.value = same ? vs[0] : ''; inp.placeholder = same ? '' : 'mixed'; });
  }
  // ---- Morph (Info › Object): the picked picture(s) nearer to or farther from their anchor, and bigger or smaller, all at once;
  // with a ramp, from the first to the last in border order (spots C/M/O first, then the flowing ones in pattern order).
  // A spot's anchor is its HOME spot; a flowing picture's anchor is its place on the line (0 % = on the line).
  let mb = null;
  const anchorOf = (W, H, c) => { if (!isF(c)) { const h = objPos(W, H, c, true); return [h.x, h.y]; } const f = FLOWPOS[c - FL]; return [f.lx == null ? f.hx : f.lx, f.ly == null ? f.hy : f.ly]; };
  const mState = (L) => L.map((c) => getOff(c).map((v) => v.toFixed(2)).join(',') + ':' + scaleOf(c).toFixed(4)).join('|');
  function morphBase() {
    const [W, H] = size(), L = selList().filter((c) => objPos(W, H, c)).sort((a, b) => a - b), sig = L.join(',');
    if (mb && mb.sig === sig && mState(L) === mb.wrote) return mb;   // still ours: keep the values shown
    drawSvgOnce(W, H);
    mb = { sig, L, v: { o0: 100, o1: 100, s0: 100, s1: 100 }, it: L.map((c) => { const h = objPos(W, H, c, true), a = anchorOf(W, H, c), o = getOff(c); return { c, hx: h.x, hy: h.y, ax: a[0], ay: a[1], px: h.x + o[0], py: h.y + o[1], s: scaleOf(c) }; }) };
    mb.wrote = mState(L); return mb;
  }
  function morphSet(v, final) {
    const b = morphBase(); if (!b.it.length) return; if (!b.busy) { snap(); b.busy = true; }
    Object.assign(b.v, v); const n = b.it.length;
    b.it.forEach((q, i) => { const t = n > 1 ? i / (n - 1) : 0, ko = (b.v.o0 + (b.v.o1 - b.v.o0) * t) / 100, ks = (b.v.s0 + (b.v.s1 - b.v.s0) * t) / 100;
      putOff(q.c, q.ax + (q.px - q.ax) * ko - q.hx, q.ay + (q.py - q.ay) * ko - q.hy); setScale(q.c, q.s * ks); });
    b.wrote = mState(b.L);
    if (final) { b.busy = false; refresh(); } else draw();
  }
  // a flowing picture's own menu
  function flowItems(c) {
    const g = flo(c), any = !!(S.flo && Object.keys(S.flo).length), ch = (f) => () => { snap(); f(); refresh(); };
    const F = FLOWPOS[c - FL] || {};
    return [{ head: nameOfObj(c) + ' · from the Flowing along strip (not a spot); its home is where the pattern puts it' },
      { label: 'Change its picture: drag one from Pictures or Clip art onto it', dis: true },
      ...(window.ABD_picEdit && ICONS[g.id || F.pid] ? ABD_picEdit.items(g.id || F.pid) : []),
      { label: 'Back to the pattern’s picture' + (ICONS[F.pid] ? ' (' + ICONS[F.pid][0] + ')' : ''), dis: !g.id, act: ch(() => floSet(c, { id: null })) },
      { label: 'Snap back to its home', dis: !g.o, act: ch(() => floSet(c, { o: null })) },
      { label: 'Size back to normal (100%)', dis: !g.s, act: ch(() => floSet(c, { s: null })) },
      { label: 'Turn back to straight (0°)', dis: !g.r, act: ch(() => floSet(c, { r: null })) },
      g.hide ? { label: 'Bring it back (show it again)', act: ch(() => floSet(c, { hide: null })) } : { label: 'Delete this one', act: () => ABD_ask('this flowing picture (its place in the pattern stays: right-click its ghost › Bring it back)', ch(() => floSet(c, { hide: true }))) },
      ...(window.ABD_wrapItems ? ABD_wrapItems({ kind: 'flow', c }) : []),
      { sep: 1 }, { label: 'All flowing pictures back to the pattern', dis: !any, act: ch(() => { delete S.flo; }) }];
  }
  // ---- stacking: front / back inside its layer, and behind the lines (never faded there) ----
  const zOf = (t) => (t.kind === 'flow' ? flo(t.c) : (S.ptZ && S.ptZ[t.j]) || {});
  function zSet(t, patch) {
    if (t.kind === 'flow') return floSet(t.c, patch);
    S.ptZ = S.ptZ || {}; const f = { ...(S.ptZ[t.j] || {}), ...patch }; for (const k in f) if (f[k] == null || f[k] === 0 || f[k] === false) delete f[k];
    if (Object.keys(f).length) S.ptZ[t.j] = f; else delete S.ptZ[t.j]; if (!Object.keys(S.ptZ).length) delete S.ptZ;
  }
  function zAll(t) { const a = []; if (t.kind === 'flow') { for (const k in S.flo || {}) a.push(+S.flo[k].z || 0); } else for (const k in S.ptZ || {}) a.push(+S.ptZ[k].z || 0); return a.concat(0); }
  window.ABD_orderItems = (t) => {
    const ch = (f) => () => { snap(); f(); refresh(); };
    if (t.kind === 'stk') { const n = S.stk.length, i = t.i, mv = (to) => ch(() => { const [x] = S.stk.splice(i, 1); S.stk.splice(to, 0, x); cur = to; });
      return [{ head: 'Arrange' }, { label: 'Bring to front', dis: i >= n - 1, act: mv(n - 1) }, { label: 'Bring forward', dis: i >= n - 1, act: mv(i + 1) },
        { label: 'Send backward', dis: i <= 0, act: mv(i - 1) }, { label: 'Send to back', dis: i <= 0, act: mv(0) }]; }
    if (t.kind !== 'spot' && t.kind !== 'flow') return [];
    const g = zOf(t), z = +g.z || 0, all = zAll(t);
    return [{ head: 'Arrange (among the ' + (t.kind === 'flow' ? 'flowing' : 'spot') + ' pictures)' },
      { label: 'Bring to front', act: ch(() => zSet(t, { z: Math.max(...all) + 1 })) }, { label: 'Bring forward', act: ch(() => zSet(t, { z: z + 1 })) },
      { label: 'Send backward', act: ch(() => zSet(t, { z: z - 1 })) }, { label: 'Send to back', act: ch(() => zSet(t, { z: Math.min(...all) - 1 })) },
      { label: (g.back ? '✓ ' : '') + 'Behind the border lines (the fade never touches it)', act: ch(() => zSet(t, { back: g.back ? null : true })) },
      { label: 'Order back to normal', dis: !z && !g.back, act: ch(() => zSet(t, { z: null, back: null })) }, ...grpItems(t)];
  };
  function grpItems(t) {
    const c = t.kind === 'flow' ? t.c : t.j, gi = grpOf(c), ch = (f) => () => { snap(); f(); grpTidy(); refresh(); }, [W, H] = size();
    if (gi < 0) { const tch = touching(W, H, c);
      return [{ head: 'Group' }, { label: `Group with the pictures it touches (${tch.length})`, dis: !tch.length, act: ch(() => { let k = grpToggle(-1, c); tch.forEach((d) => { if (grpOf(d) !== k) k = grpToggle(k, d); }); }) },
        { label: 'Group with…: click the pictures to add (Esc when done)', act: () => { snap(); grpAdd = grpToggle(-1, c); pic = c; draw(); } }]; }
    const g = S.grp[gi], r = refOf(c), M = g.m.map(codeOf).filter((x) => x >= 0);
    return [{ head: `Group (${g.m.length} pictures)` },
      { label: (follows(g, r) ? '✓ ' : '') + 'Moves with its group (off: moves on its own, stays in the group)', act: ch(() => { g.solo = follows(g, r) ? (g.solo || []).concat(r) : g.solo.filter((x) => x !== r); }) },
      { label: 'Add or take out pictures: click them (Esc when done)', act: () => { grpAdd = gi; pic = c; draw(); } },
      { label: 'Take it out of the group', act: ch(() => { g.m = g.m.filter((x) => x !== r); }) },
      { label: 'Whole group back to its home anchors', act: ch(() => M.forEach((d) => putOff(d, 0, 0))) },
      { label: 'Ungroup', act: ch(() => { S.grp.splice(gi, 1); }) }];
  }
  window.ABD_pointsMenu = (e) => {
    const p = toPage(e); let q = hitPoint(p);
    { const j = objAt(p);
      if (j >= 0) { const c = objPos(p.W, p.H, j); if (!q || !O.on || Math.hypot(p.x - c.x, p.y - c.y) <= Math.hypot(p.x - q.x, p.y - q.y)) { pic = j; setTimeout(draw); return isF(j) ? flowItems(j) : null; } } }   // a spot picture (redraw later: the clicked element must stay for the page menu): its own menu (with Snap back)   // a spot picture: its own menu (with Snap back)
    const near = nearOutline(p) < 14 / p.k;
    if (q) {
      const sel = q.k === 'p' ? { id: q.id } : { j: q.j }; picked = sel; setTimeout(draw);
      const g = geo(p.W, p.H), moved = q.k === 'p' ? true : !!(S.nodes && S.nodes.mv && S.nodes.mv[q.j]);
      return [{ head: `${nameOf(q, g.Q)} · ${KIND[q.k]}` },
        { label: 'Reset this point', dis: !moved, act: () => resetOne(sel, false) },
        { label: 'Reset only this one (not its mirrors)', dis: !moved || !O.sym, act: () => resetOne(sel, true) },
        ...(q.k === 'p' ? [{ label: O.sym ? 'Delete this point (and its mirrors)' : 'Delete this point', act: () => ABD_ask(O.sym ? 'this added point and its mirrors' : 'this added point', () => delAdded(q.id, false)) }, { label: 'Delete only this one', dis: !O.sym, act: () => ABD_ask('this added point (not its mirrors)', () => delAdded(q.id, true)) }] : []),
        { label: (O.sym ? '✓ ' : '') + 'Symmetric (mirror moves)', act: () => { O.sym = !O.sym; keepO(); ABD.update(); } },
        { label: (O.home ? '✓ ' : '') + 'Show home points', act: () => { O.home = !O.home; keepO(); draw(); } },
        { label: (O.snap ? '✓ ' : '') + 'Snap to home', act: () => { O.snap = !O.snap; keepO(); } },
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
    if (document.querySelector('.abd-ask')) return;   // the “Are you sure?” box has the keys
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (grpAdd >= 0 && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); grpAdd = -1; grpTidy(); refresh(); return; }   // done adding to a group
    if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); toggle(); return; }
    if (pic >= 0 && !picked && (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault(); e.stopPropagation(); const f = e.shiftKey ? 1.25 : 1.05, m = e.key === '-' || e.key === '_' ? 1 / f : f; snap(); selList().forEach((c) => setScale(c, scaleOf(c) * m)); refresh(); return; }
    if (pic >= 0 && !picked) { const st2 = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (st2) { e.preventDefault(); e.stopPropagation(); const n = (e.shiftKey ? 10 : 1) / (($('#paper').getBoundingClientRect().width / size()[0]) || 1); snap(); selList().forEach((c) => { const o = getOff(c); putOff(c, o[0] + st2[0] * n, o[1] + st2[1] * n); }); refresh(); return; }
      if (e.key === 'Escape') { pic = -1; msel = []; draw(); ABD.update(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && msel.length > 1) { e.preventDefault(); e.stopImmediatePropagation(); const L = msel.slice();
        ABD_ask(`these ${L.length} pictures (flowing ones keep their place in the pattern)`, () => { snap(); L.forEach((c) => { if (isF(c)) floSet(c, { hide: true }); else S.pt[c] = ''; }); pic = -1; msel = []; refresh(); }); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); const c = pic;
        ABD_ask(isF(c) ? 'this flowing picture (its place in the pattern stays: right-click its ghost › Show it again)' : 'the picture on spot ' + (typeof LBL !== 'undefined' ? LBL[c] : c),
          () => { snap(); if (isF(c)) floSet(c, { hide: true }); else S.pt[c] = ''; pic = -1; refresh(); }); return; } }
    if (!O.on || !picked) return;
    const st = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (st) { e.preventDefault(); e.stopPropagation(); const [W, H] = size(), g = geo(W, H), n = e.shiftKey ? 10 : 1, N = nodes(), a = picked.id ? N.add.find((x) => x.id === picked.id) : null, m = a ? [a.fx || 0, a.fy || 0] : (N.mv[picked.j] || [0, 0]);
      snap(); if (a) setAdded(a.id, m[0] + st[0] * n / g.w, m[1] + st[1] * n / g.h, e.altKey); else setMove(picked.j, m[0] + st[0] * n / g.w, m[1] + st[1] * n / g.h, e.altKey); refresh(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && picked.id) { e.preventDefault(); const id = picked.id, al = e.altKey; ABD_ask(al ? 'this added point' : 'this added point and its mirrors', () => delAdded(id, al)); return; }
    if (e.key === 'Escape') { picked = null; draw(); ABD.update(); }
  }, true);

  // ---------------------------------------------------------------- drawn over the page (screen only)
  const prevOverlay = window.ABD_overlay;
  window.ABD_overlay = (W, H) => {
    let o = prevOverlay ? prevOverlay(W, H) : '';
    tfSync(W, H);
    { const k6 = $('#paper').getBoundingClientRect().width / W || 1, u6 = 1 / k6, c6 = '#8e4ec6';
      msel.forEach((c) => { if (c === pic) return; const q = objPos(W, H, c); if (!q) return; const s6 = q.sz / 2 + 2 * u6;
        o += `<rect x="${q.x - s6}" y="${q.y - s6}" width="${2 * s6}" height="${2 * s6}" fill="${c6}" fill-opacity=".05" stroke="${c6}" stroke-width="${1.4 * u6}" stroke-dasharray="${5 * u6} ${3 * u6}"/>`; });
      if (mq) o += `<rect x="${mq.x}" y="${mq.y}" width="${mq.w}" height="${mq.h}" fill="${c6}" fill-opacity=".07" stroke="${c6}" stroke-width="${u6}" stroke-dasharray="${4 * u6} ${3 * u6}"/>`; }
    { const gi = grpAdd >= 0 ? grpAdd : pic >= 0 ? grpOf(pic) : -1, g = S.grp && S.grp[gi];   // the picked picture's group: green boxes (dashed = moves on its own)
      const k5 = $('#paper').getBoundingClientRect().width / W || 1, u5 = 1 / k5, c5 = '#15803d';
      if (g) g.m.forEach((r) => { const d = codeOf(r); if (d < 0) return; const q = objPos(W, H, d); if (!q) return; const s5 = q.sz / 2 + 3 * u5;
        o += `<rect x="${q.x - s5}" y="${q.y - s5}" width="${2 * s5}" height="${2 * s5}" rx="${3 * u5}" fill="${c5}" fill-opacity=".06" stroke="${c5}" stroke-width="${1.4 * u5}" ${follows(g, r) ? '' : `stroke-dasharray="${4 * u5} ${3 * u5}"`}/>`; });
      if (grpAdd >= 0) { const q = pic >= 0 ? objPos(W, H, pic) : null; if (q) o += `<text x="${q.x}" y="${q.y - q.sz / 2 - 10 * u5}" text-anchor="middle" font-size="${12 * u5}" font-family="Segoe UI, sans-serif" fill="${c5}" stroke="#fff" stroke-width="${3 * u5}" paint-order="stroke">Click pictures to add or take out · Esc when done</text>`; } }
    const offs = S.ptOff ? Object.keys(S.ptOff) : [];
    if (O.home && offs.length) {   // pictures moved off their HOME anchor: ghost box at home, line to where it is now
      const k0 = $('#paper').getBoundingClientRect().width / W || 1, u0 = 1 / k0;
      offs.forEach((j) => { try { const h = ptSpot(W, H, +j, true), q = ptSpot(W, H, +j), s = h.sz / 2, c = '#8e4ec6';
        o += `<rect x="${h.x - s}" y="${h.y - s}" width="${2 * s}" height="${2 * s}" fill="none" stroke="${c}" stroke-opacity=".6" stroke-width="${u0}" stroke-dasharray="${3 * u0} ${2 * u0}"/><path d="M${h.x - 5 * u0} ${h.y}H${h.x + 5 * u0}M${h.x} ${h.y - 5 * u0}V${h.y + 5 * u0}" stroke="${c}" stroke-width="${u0}"/><line x1="${h.x}" y1="${h.y}" x2="${q.x}" y2="${q.y}" stroke="${c}" stroke-opacity=".6" stroke-width="${u0}" stroke-dasharray="${2 * u0} ${2 * u0}"/>`; } catch (er) { /* busy */ } });
    }
    if (snapAt && snapAt.ext) { const k3 = $('#paper').getBoundingClientRect().width / W || 1, u3 = 1 / k3, c = '#0e7490';
      o += snapAt.kind === 'pt' ? `<circle cx="${snapAt.x}" cy="${snapAt.y}" r="${9 * u3}" fill="none" stroke="${c}" stroke-width="${1.5 * u3}"/>` : snapAt.kind === 'v' ? `<line x1="${snapAt.x}" y1="0" x2="${snapAt.x}" y2="${H}" stroke="${c}" stroke-width="${u3}" stroke-dasharray="${4 * u3} ${3 * u3}"/>` : `<line x1="0" y1="${snapAt.y}" x2="${W}" y2="${snapAt.y}" stroke="${c}" stroke-width="${u3}" stroke-dasharray="${4 * u3} ${3 * u3}"/>`; }
    if (O.home && S.flo) {   // flowing pictures changed by hand: their home (where the pattern puts them) as a dashed box
      const k4 = $('#paper').getBoundingClientRect().width / W || 1, u4 = 1 / k4; drawSvgOnce(W, H);
      FLOWPOS.forEach((f) => { const g = S.flo[f.key]; if (!g) return; const q = objPos(W, H, FL + f.i), s4 = f.hsz / 2, c = '#d9480f';
        o += `<rect x="${f.hx - s4}" y="${f.hy - s4}" width="${2 * s4}" height="${2 * s4}" fill="none" stroke="${c}" stroke-opacity="${g.hide ? 0.9 : 0.6}" stroke-width="${u4}" stroke-dasharray="${3 * u4} ${2 * u4}"/>`;
        if (g.hide) o += `<path d="M${f.hx - s4 * 0.5} ${f.hy - s4 * 0.5}L${f.hx + s4 * 0.5} ${f.hy + s4 * 0.5}M${f.hx + s4 * 0.5} ${f.hy - s4 * 0.5}L${f.hx - s4 * 0.5} ${f.hy + s4 * 0.5}" stroke="${c}" stroke-opacity=".6" stroke-width="${u4}"/>`;
        else if (g.o) o += `<line x1="${f.hx}" y1="${f.hy}" x2="${q.x}" y2="${q.y}" stroke="${c}" stroke-opacity=".6" stroke-width="${u4}" stroke-dasharray="${2 * u4} ${2 * u4}"/>`; });
    }
    if (pic >= 0 && snapAt && !snapAt.ext && snapAt.kind !== 'rot' && snapAt.kind !== 'size') { const k1 = $('#paper').getBoundingClientRect().width / W || 1, u1 = 1 / k1, c = '#0e7490';
      o += snapAt.kind === 'pt' ? `<circle cx="${snapAt.x}" cy="${snapAt.y}" r="${9 * u1}" fill="none" stroke="${c}" stroke-width="${1.5 * u1}"/>` : snapAt.kind === 'v' ? `<line x1="${snapAt.x}" y1="0" x2="${snapAt.x}" y2="${H}" stroke="${c}" stroke-width="${u1}" stroke-dasharray="${4 * u1} ${3 * u1}"/>` : `<line x1="0" y1="${snapAt.y}" x2="${W}" y2="${snapAt.y}" stroke="${c}" stroke-width="${u1}" stroke-dasharray="${4 * u1} ${3 * u1}"/>`; }
    if (pic >= 0) { try { const k2 = $('#paper').getBoundingClientRect().width / W || 1, u2 = 1 / k2, q = objPos(W, H, pic), h = q.sz / 2, s2 = 4.5 * u2, c = '#8e4ec6';
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { o += `<rect x="${q.x + sx * h - s2}" y="${q.y + sy * h - s2}" width="${2 * s2}" height="${2 * s2}" fill="#fff" stroke="${c}" stroke-width="${1.4 * u2}" style="cursor:${sx === sy ? 'nwse' : 'nesw'}-resize"/>`; });
      const rh = rotHandle(W, H, k2), a0 = (q.rot || 0) * Math.PI / 180, tx = q.x + Math.sin(a0) * h, ty = q.y - Math.cos(a0) * h;
      o += `<line x1="${tx}" y1="${ty}" x2="${rh.x}" y2="${rh.y}" stroke="${c}" stroke-width="${u2}"/><circle cx="${rh.x}" cy="${rh.y}" r="${5 * u2}" fill="#fff" stroke="${c}" stroke-width="${1.4 * u2}" style="cursor:grab"><title>Drag to turn (snaps to 0° and every 15°; Ctrl: free)</title></circle>`;
      if (q.rot) o += `<text x="${rh.x + 8 * u2}" y="${rh.y + 4 * u2}" font-size="${10.5 * u2}" font-family="system-ui" font-weight="700" fill="${c}" stroke="#fff" stroke-width="${3 * u2}" paint-order="stroke">${Math.round(q.rot)}°</text>`;
      if (snapAt && snapAt.kind === 'rot') o += `<text x="${rh.x + 8 * u2}" y="${rh.y + 4 * u2}" font-size="${10.5 * u2}" font-family="system-ui" font-weight="700" fill="#0e7490" stroke="#fff" stroke-width="${3 * u2}" paint-order="stroke">0° · home</text>`;
      const pc = Math.round(scaleOf(pic) * 100);
      o += `<text x="${q.x + h + 8 * u2}" y="${q.y - h - 4 * u2}" font-size="${10.5 * u2}" font-family="system-ui" font-weight="700" fill="${c}" stroke="#fff" stroke-width="${3 * u2}" paint-order="stroke">${pc}%${snapAt && snapAt.kind === 'size' ? ' · home size' : ''}</text>`; } catch (er) { /* busy */ } }
    if (!O.on && !(O.home && changed())) return o;
    const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k, g = geo(W, H);
    if (O.home) {   // HOME positions: hollow dashed ghosts; a thin line to where a moved point is now
      const HQ = homeQ(W, H), now = new Map(g.Q.map((q) => [keyOf(q), q]));
      HQ.forEach((h) => { const c = COL[h.k], s = 5.5 * u, q = now.get(keyOf(h)), moved = q && Math.hypot(q.x - h.x, q.y - h.y) > 0.5 * u;
        if (moved) o += `<line x1="${h.x}" y1="${h.y}" x2="${q.x}" y2="${q.y}" stroke="${c}" stroke-opacity=".5" stroke-width="${u}" stroke-dasharray="${2 * u} ${2 * u}"/>`;
        if (moved || O.on) o += `<circle cx="${h.x}" cy="${h.y}" r="${s}" fill="none" stroke="${c}" stroke-opacity="${moved ? 0.8 : 0.35}" stroke-width="${u}" stroke-dasharray="${1.6 * u} ${1.4 * u}"/><path d="M${h.x - s * 0.5} ${h.y}H${h.x + s * 0.5}M${h.x} ${h.y - s * 0.5}V${h.y + s * 0.5}" stroke="${c}" stroke-opacity=".5" stroke-width="${u}"/>`; });
      if (!O.on) return o;
    }
    if (snapAt) { const s = 9 * u, c = '#0e7490';
      o += snapAt.kind === 'pt' ? `<circle cx="${snapAt.x}" cy="${snapAt.y}" r="${s}" fill="none" stroke="${c}" stroke-width="${1.5 * u}"/>` : snapAt.kind === 'v' ? `<line x1="${snapAt.x}" y1="0" x2="${snapAt.x}" y2="${H}" stroke="${c}" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>` : `<line x1="0" y1="${snapAt.y}" x2="${W}" y2="${snapAt.y}" stroke="${c}" stroke-width="${u}" stroke-dasharray="${4 * u} ${3 * u}"/>`;
      o += `<text x="${snapAt.x + 11 * u}" y="${snapAt.y + 14 * u}" font-size="${10 * u}" font-family="system-ui" font-weight="700" fill="${c}" stroke="#fff" stroke-width="${3 * u}" paint-order="stroke">home</text>`; }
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
  if (ABD.icons && !ABD.icons.target) ABD.icons.target = 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 9v6M9 12h6';
  if (ABD.icons && !ABD.icons.magnet) ABD.icons.magnet = 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4';
  if (ABD.icons && !ABD.icons.nodes) ABD.icons.nodes = 'M4 6h3v3H4zM17 6h3v3h-3zM10.5 15.5h3v3h-3zM7 7.5l3.5 8.5M17 7.5l-3.5 8.5';
  ABD.addCmd('pt.edit', { l: 'Edit points', i: 'nodes', key: 'P', tip: 'Show the outline’s points: drag them to reshape the border, right-click the outline to add one', run: toggle, on: () => O.on });
  ABD.addCmd('pt.sym', { l: 'Symmetric', i: 'flow', tip: 'Moving or adding a point does the same to its mirror points (Alt: only this one)', run: () => { O.sym = !O.sym; keepO(); ABD.update(); }, on: () => O.sym });
  ABD.addCmd('pt.home', { l: 'Home points', i: 'target', tip: 'Show each point’s HOME (start) position — where the settings put it — as a dashed ghost, with a line to where a moved point is now', run: () => { O.home = !O.home; keepO(); draw(); ABD.update(); }, on: () => O.home });
  ABD.addCmd('pt.snap', { l: 'Snap to home', i: 'magnet', tip: 'While dragging, a point snaps onto HOME positions and lines up with its own home across or down (hold Ctrl to drag freely)', run: () => { O.snap = !O.snap; keepO(); ABD.update(); }, on: () => O.snap });
  ABD.addCmd('pt.reset', { l: 'Reset points', i: 'reset', tip: 'Every point back to where the settings put it; added points taken out', run: resetAll, dis: () => !changed() });
  ABD.addTab('points', 'Points', [['Points', ['pt.edit:big', 'pt.sym', 'pt.reset']], ['Home', ['pt.home', 'pt.snap']]], 'border');
  ABD.addMenuItem('Format', 'pt.edit');
  ABD.addCmd('ask.del', { l: 'Ask before deleting', i: 'del', tip: 'Ask “Are you sure?” before anything is deleted (pictures, points, text, layers). On by default; Undo always brings a deleted thing back',
    run: () => { if (askOn()) localStorage.setItem('abdcraft-askdel', 'no'); else localStorage.removeItem('abdcraft-askdel'); ABD.update(); }, on: () => askOn() });
  ABD.addMenuItem('Edit', 'ask.del'); if (ABD.addGroup) ABD.addGroup('home', 'Deleting', ['ask.del']);
  setTimeout(() => { try { const [W, H] = size(); migrateFlo(W, H); draw(); } catch (er) { /* later */ } }, 0);
  window.ABD_points = { FL, fkey, flowId: (c) => { const F = FLOWPOS[c - FL]; return F ? F.pid : null; }, floSet, flowAt: (p) => { const c = objAt(p); return c >= FL ? c : -1; }, objPos, refOf, grpOf, mates, get grpAdd() { return grpAdd; }, scaleOf, nameOfObj,
    picBox: (W, H) => { if (pic < 0) return null; const q = objPos(W, H, pic); return q ? { kind: isF(pic) ? 'flow' : 'spot', j: pic, name: nameOfObj(pic), x: q.x - q.sz / 2, y: q.y - q.sz / 2, w: q.sz, h: q.sz } : null; },
    setScale, setRot, get mir() { return O.mir; }, setMir: (v) => { O.mir = !!v; keepO(); ABD.update(); }, get pic() { return pic; }, get sel() { return selList(); }, morph: { base: () => morphBase(), set: morphSet }, select: (L) => { msel = L.length > 1 ? L.slice() : []; pic = L.length ? L[0] : -1; picked = null; draw(); ABD.update(); }, pick: (c) => { pic = c; msel = []; picked = null; draw(); ABD.update(); if (typeof fillMap === 'function') fillMap(); }, get picked() { return picked; }, pickedPos, get on() { return O.on; }, toggle, addAt };
})();
