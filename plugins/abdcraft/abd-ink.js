/* ABDCraft · abd-ink: drawing on the page, after OneNote's Draw ribbon.
   Tools: Select (as always; a click on a stroke picks it), Lasso select (strokes and pictures inside the loop), Type (a text where you click),
   pens: eraser, pencil, pens, highlighters (click the chosen pen again: its colour and thickness; ＋ Add a pen), pressure (a stylus),
   Panning hand, Ruler (straight lines; Shift: every 15°), Save picture (the drawing alone, as SVG).
   The strokes are kept in the design: S.ink = [{ id, k: 'pen' | 'pencil' | 'hl', c, w, p: [x, y, pressure, …] }] in design units,
   drawn as the "Drawing" layer (abd-layers.js), so undo, layers (hide, lock, fade) and every save follow them.
   The pens and the chosen tool are this browser's (not the design's). */
(function () {
  'use strict';
  if (!window.ABD) return;
  const KEY = 'abdcraft-ink';
  const DEFP = [{ k: 'eraser' }, { k: 'pencil', c: '#4b5060', w: 1.5 }, { k: 'pen', c: '#111111', w: 2.5 }, { k: 'pen', c: '#d92d20', w: 2.5 }, { k: 'pen', c: '#2453c7', w: 2.5 },
    { k: 'pen', c: '#15803d', w: 2.5 }, { k: 'hl', c: '#facc15', w: 14 }, { k: 'hl', c: '#4ade80', w: 14 }];
  let O = { tool: 'select', pen: 2, pens: DEFP, press: false, ruler: false };
  try { Object.assign(O, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* defaults */ }
  if (!Array.isArray(O.pens) || !O.pens.length) O.pens = DEFP.slice();
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch { /* full */ } };
  const ink = () => (Array.isArray(S.ink) ? S.ink : (S.ink = []));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const paper = $('#paper');
  const KN = { pen: 'Pen', pencil: 'Pencil', hl: 'Highlighter', eraser: 'Eraser' };
  const COLS = ['#111111', '#4b5060', '#9ca3af', '#ffffff', '#d92d20', '#f97316', '#facc15', '#a3e635', '#15803d', '#14b8a6', '#0ea5e9', '#2453c7', '#7c3aed', '#c026d3', '#ec4899', '#92400e',
    '#fde047', '#4ade80', '#67e8f9', '#f9a8d4'];
  const canInk = () => !window.ABD_layers || ABD_layers.can('ink');
  // layers, as in Photoshop: a stroke is on the Drawing layer ('ink') or on a paint layer of its own (s.L = that layer's id, S.pl)
  const keyOf = (s) => (s.L ? 'pnt:' + s.L : 'ink'), canS = (s) => !window.ABD_layers || ABD_layers.can(keyOf(s));
  function target() {   // where a new stroke goes: the chosen Drawing or paint layer; anything else chosen → a new paint layer ('NEW'); false = hidden/locked
    const k = window.ABD_layers ? ABD_layers.picked : null; if (!window.ABD_layers) return '';
    if (k === 'ink' || (k && k.startsWith('pnt:'))) return ABD_layers.can(k) ? (k === 'ink' ? '' : k.slice(4)) : false;
    return 'NEW';
  }
  function commit(s) {   // the stroke kept, on its layer (one undo step, the new layer with it)
    snap(); if (s.L === 'NEW') s.L = ABD_layers.newPaint(); if (!s.L) delete s.L;
    ink().push(s); selIds = new Set(); refresh();
  }
  const onlyHere = () => { const k = window.ABD_layers && ABD_layers.picked; return k === 'ink' || (k && k.startsWith('pnt:')) ? k : null; };
  let selIds = new Set(), live = null;

  // ---------------------------------------------------------------- drawing the strokes
  const f1 = (v) => Math.round(v * 10) / 10;
  function pts(s) { const a = []; for (let i = 0; i < s.p.length; i += 3) a.push([s.p[i], s.p[i + 1], s.p[i + 2]]); return a; }
  function smooth(P) {   // a curve through the points (each bend at a midpoint)
    if (!P.length) return ''; if (P.length < 3) return `M${f1(P[0][0])} ${f1(P[0][1])}` + P.slice(1).map((q) => `L${f1(q[0])} ${f1(q[1])}`).join('') + (P.length === 1 ? 'h0.01' : '');
    let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
    for (let i = 1; i < P.length - 1; i++) d += `Q${f1(P[i][0])} ${f1(P[i][1])} ${f1((P[i][0] + P[i + 1][0]) / 2)} ${f1((P[i][1] + P[i + 1][1]) / 2)}`;
    const L = P[P.length - 1]; return d + `L${f1(L[0])} ${f1(L[1])}`;
  }
  const varied = (P) => P.some((q) => q[2] != null && Math.abs(q[2] - P[0][2]) > 0.05);
  function outline(P, w) {   // pressure: a filled shape, wider where pressed harder
    const L = [], R = [];
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
      const h = w * (0.25 + 0.95 * (q[2] == null ? 0.5 : q[2])) / 2; L.push([q[0] + nx * h, q[1] + ny * h]); R.push([q[0] - nx * h, q[1] - ny * h]); });
    const s = P[0], e = P[P.length - 1], hs = w * (0.25 + 0.95 * (s[2] || 0.5)) / 2, he = w * (0.25 + 0.95 * (e[2] || 0.5)) / 2;
    return `M${L.map((q) => f1(q[0]) + ' ' + f1(q[1])).join('L')}L${R.reverse().map((q) => f1(q[0]) + ' ' + f1(q[1])).join('L')}Z` +
      `M${f1(s[0] - hs)} ${f1(s[1])}a${f1(hs)} ${f1(hs)} 0 1 0 ${f1(2 * hs)} 0a${f1(hs)} ${f1(hs)} 0 1 0 ${f1(-2 * hs)} 0` +
      `M${f1(e[0] - he)} ${f1(e[1])}a${f1(he)} ${f1(he)} 0 1 0 ${f1(2 * he)} 0a${f1(he)} ${f1(he)} 0 1 0 ${f1(-2 * he)} 0`;
  }
  function one(s) {
    if (s.k === 'brush') return window.ABD_brush ? ABD_brush.render(s) : '';   // brush strokes: abd-brush.js
    const P = pts(s); if (!P.length) return '';
    const look = s.k === 'hl' ? ' opacity=".5" style="mix-blend-mode:multiply"' : s.k === 'pencil' ? ' opacity=".82"' : '';
    if (s.k !== 'hl' && varied(P)) return `<path d="${outline(P, s.w)}" fill="${s.c}" fill-rule="nonzero"${look}/>`;
    return `<path d="${smooth(P)}" fill="none" stroke="${s.c}" stroke-width="${s.w}" stroke-linecap="${s.k === 'hl' ? 'square' : 'round'}" stroke-linejoin="round"${look}/>`;
  }
  function bbox(list) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    list.forEach((s) => { for (let i = 0; i < s.p.length; i += 3) { const x = s.p[i], y = s.p[i + 1], h = s.w / 2; a = Math.min(a, x - h); b = Math.min(b, y - h); c = Math.max(c, x + h); d = Math.max(d, y + h); } });
    return isFinite(a) ? { x: a, y: b, w: c - a, h: d - b } : null; }
  const picked = () => ink().filter((s) => selIds.has(s.id));
  // the Drawing layer (abd-layers.js asks for it); on screen the picked strokes get a dashed box
  function svg(screen, lid) {   // lid: a paint layer's strokes; none = the Drawing layer's
    const L = ink().filter((s) => (lid ? s.L === lid : !s.L)), mine = picked().filter((s) => L.includes(s));
    let o = (window.ABD_brush ? ABD_brush.defs(L) : '') + L.map(one).join('');
    if (screen && mine.length) { const b = bbox(mine); if (b) { const u = 1 / ((paper.getBoundingClientRect().width / size()[0]) || 1), m = 4 * u;
      o += `<rect x="${b.x - m}" y="${b.y - m}" width="${b.w + 2 * m}" height="${b.h + 2 * m}" fill="none" stroke="#7c3aed" stroke-width="${1.2 * u}" stroke-dasharray="${4 * u} ${3 * u}"/>`; } }
    return o;
  }

  // ---------------------------------------------------------------- on the page
  function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
  function hitStroke(p, r) {   // the top stroke under the pointer
    const L = ink(); for (let n = L.length - 1; n >= 0; n--) { const s = L[n], q = s.p, tol = s.w / 2 + r; if (!canS(s)) continue;
      if (q.length === 3 && Math.hypot(p.x - q[0], p.y - q[1]) <= tol) return s;
      for (let i = 3; i < q.length; i += 3) if (distSeg(p.x, p.y, q[i - 3], q[i - 2], q[i], q[i + 1]) <= tol) return s; }
    return null;
  }
  function inSel(p) { if (!selIds.size) return false; const b = bbox(picked()); const m = 6 / p.k; return b && p.x >= b.x - m && p.x <= b.x + b.w + m && p.y >= b.y - m && p.y <= b.y + b.h + m; }
  function liveEl(tag) { const sv = paper.querySelector('svg'); if (!sv) return null; const e = document.createElementNS('http://www.w3.org/2000/svg', tag || 'path'); sv.appendChild(e); return e; }
  let toastT = 0;
  function toast(t) { let d = $('#abd-ink-toast'); if (!d) { d = document.createElement('div'); d.id = 'abd-ink-toast'; document.body.append(d); }
    d.textContent = t; d.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => { d.style.opacity = '0'; }, 2600); }
  const pen = () => O.pens[O.pen] || O.pens[0];

  function draw1(e, p) {   // a stroke with the chosen pen
    const P0 = pen(), s = { id: uid(), k: P0.k, c: P0.c, w: P0.w, L: target(), p: [] }, path = liveEl(); if (!path) return;
    const add = (q, ev) => { const pr = O.press && ev.pointerType === 'pen' ? +ev.pressure.toFixed(2) : null; s.p.push(f1(q.x), f1(q.y), pr); };
    add(p, e); const x0 = p.x, y0 = p.y;
    let lbl = null; if (O.ruler) { lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text'); path.parentNode.appendChild(lbl); }
    const paint = () => { const tmp = document.createElement('div'); tmp.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${one(s)}</svg>`; const n = tmp.querySelector('path');
      if (n) for (const a of n.attributes) path.setAttribute(a.name, a.value); };
    paint();
    const mv = (ev) => { const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
      if (O.ruler) { let q = toPage(ev), dx = q.x - x0, dy = q.y - y0; if (ev.shiftKey) { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), L = Math.hypot(dx, dy); dx = Math.cos(a) * L; dy = Math.sin(a) * L; }
        s.p = [f1(x0), f1(y0), null, f1(x0 + dx), f1(y0 + dy), null];
        const u = 1 / q.k, len = Math.hypot(dx, dy) / IN; lbl.setAttribute('x', x0 + dx + 8 * u); lbl.setAttribute('y', y0 + dy - 8 * u); lbl.setAttribute('font-size', 11 * u); lbl.setAttribute('fill', '#7c3aed');
        lbl.setAttribute('font-family', 'system-ui'); lbl.textContent = window.ABD_units ? `${(+ABD_units.to(len).toFixed(ABD_units.dec)).toLocaleString()} ${ABD_units.short}` : `${len.toFixed(2)} in`; }
      else evs.forEach((ce) => { const q = toPage(ce), n = s.p.length; if (Math.hypot(q.x - s.p[n - 3], q.y - s.p[n - 2]) * q.k < 1.5) return; add(q, ce); });
      paint(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!s.p.some((v, i) => i % 3 === 2 && v != null)) s.p = s.p.map((v, i) => (i % 3 === 2 ? null : v));
      commit(s); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function erase(e, p) {   // the eraser takes away every stroke it touches
    let did = false; const r = 5 / p.k;
    const only = onlyHere(), go = (q) => { const s = hitStroke(q, r); if (!s || (only && keyOf(s) !== only)) return; if (!did) { snap(); did = true; } S.ink = ink().filter((x) => x !== s); selIds.delete(s.id); draw(); };
    go(p); const mv = (ev) => go(toPage(ev));
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (did) refresh(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  function moveSel(e, p) {   // drag the picked strokes
    const L = picked(), base = L.map((s) => s.p.slice()); let moved = false;
    const mv = (ev) => { const q = toPage(ev), dx = q.x - p.x, dy = q.y - p.y; if (!moved) { if (Math.hypot(dx, dy) * q.k < 3) return; snap(); moved = true; }
      L.forEach((s, n) => { s.p = base[n].map((v, i) => (i % 3 === 0 ? f1(v + dx) : i % 3 === 1 ? f1(v + dy) : v)); }); draw(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) refresh(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  function lasso(e, p) {   // a loop: the strokes (most of them inside) and the pictures (their centre inside) get picked
    const path = liveEl(); if (!path) return; const poly = [[p.x, p.y]];
    path.setAttribute('fill', 'rgba(124,58,237,.07)'); path.setAttribute('stroke', '#7c3aed'); path.setAttribute('stroke-width', 1.2 / p.k); path.setAttribute('stroke-dasharray', `${4 / p.k} ${3 / p.k}`);
    const mv = (ev) => { const q = toPage(ev); poly.push([q.x, q.y]); path.setAttribute('d', 'M' + poly.map((a) => f1(a[0]) + ' ' + f1(a[1])).join('L') + 'Z'); };
    const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      const add = e.shiftKey || e.ctrlKey; if (!add) selIds = new Set();
      if (poly.length > 2) {
        ink().forEach((s) => { if (!canS(s)) return; const P = pts(s), n = P.filter((q) => inside(q[0], q[1])).length; if (n && n >= P.length * 0.6) selIds.add(s.id); });
        if (window.ABD_points) { const [W, H] = size(), got = []; for (let j = 0; j < 16; j++) { const q = ptSpot(W, H, j); if (ICONS[ptId(j, q.p)] && inside(q.x, q.y)) got.push(j); }
          FLOWPOS.forEach((f, i) => { const q = ABD_points.objPos(W, H, ABD_points.FL + i); if (q && !q.hide && inside(q.x, q.y)) got.push(ABD_points.FL + i); });
          if (got.length || !add) ABD_points.select(add ? [...new Set([...ABD_points.sel, ...got])] : got); }
      }
      draw(); ABD.update(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  function hand(e) { const v = $('#view'), x0 = e.clientX, y0 = e.clientY, sl = v.scrollLeft, st = v.scrollTop; document.body.classList.add('abd-ink-grabbing');
    const mv = (ev) => { v.scrollLeft = sl - (ev.clientX - x0); v.scrollTop = st - (ev.clientY - y0); };
    const up = () => { document.body.classList.remove('abd-ink-grabbing'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); }

  paper.addEventListener('pointerdown', (e) => {
    if (e.button || window.ABD_preview && O.tool === 'select') return;
    const p = toPage(e), t = O.tool, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (t === 'hand') { stop(); hand(e); return; }
    if (t === 'type') { stop(); ABD.run('t.add'); const T = S.txt || [], n = T[T.length - 1]; if (n) { n.fx = p.x / p.W; n.fy = p.y / p.H; draw(); } setTool('select'); return; }
    if (t === 'pen') {
      if (pen().k !== 'eraser' && target() === false) { stop(); toast('The chosen layer is hidden or locked (Layers panel)'); return; }
      stop(); if (pen().k === 'eraser') erase(e, p); else draw1(e, p); return; }
    if (t === 'brush') { stop(); const tg = target(); if (tg === false) { toast('The chosen layer is hidden or locked (Layers panel)'); return; } if (window.ABD_brush) ABD_brush.down(e, p, tg); return; }
    if (t === 'lasso') { stop(); if (inSel(p)) { moveSel(e, p); return; } lasso(e, p); return; }
    // Select: a stroke under the pointer is picked (Ctrl/Shift+click: add or take out) and can be dragged; elsewhere as always
    if (inSel(p) && !e.ctrlKey && !e.shiftKey) { stop(); moveSel(e, p); return; }
    const s = hitStroke(p, 4 / p.k);
    if (s) { stop(); if (e.ctrlKey || e.shiftKey) { if (selIds.has(s.id)) selIds.delete(s.id); else selIds.add(s.id); } else selIds = new Set([s.id]);
      if (window.ABD_points && ABD_points.sel.length && !(e.ctrlKey || e.shiftKey)) ABD_points.select([]); draw(); ABD.update(); if (selIds.has(s.id)) moveSel(e, p); return; }
    if (selIds.size && !(e.ctrlKey || e.shiftKey)) { selIds = new Set(); draw(); }
  }, true);
  addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (!selIds.size) { if (e.key === 'Escape' && O.tool !== 'select') setTool('select'); return; }
    if (e.key === 'Escape') { selIds = new Set(); draw(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); const n = selIds.size;
      const go = () => { snap(); S.ink = ink().filter((s) => !selIds.has(s.id)); selIds = new Set(); refresh(); };
      if (window.ABD_ask) ABD_ask(n > 1 ? `these ${n} strokes` : 'this stroke', go); else go(); }
  }, true);

  // ---------------------------------------------------------------- the Draw ribbon
  const st = document.createElement('style');
  st.textContent = `body.abd-ink-pen .paper, body.abd-ink-pen .paper * { cursor: crosshair !important; } body.abd-ink-eraser .paper, body.abd-ink-eraser .paper * { cursor: cell !important; }
    body.abd-ink-hand .paper, body.abd-ink-hand .paper * { cursor: grab !important; } body.abd-ink-grabbing .paper, body.abd-ink-grabbing .paper * { cursor: grabbing !important; }
    body.abd-ink-type .paper, body.abd-ink-type .paper * { cursor: text !important; } body.abd-ink-lasso .paper, body.abd-ink-lasso .paper * { cursor: crosshair !important; }
    #abd-ink-toast { position: fixed; left: 50%; bottom: 46px; transform: translateX(-50%); background: #2b313b; color: #fff; font: 12px system-ui; padding: 6px 12px; border-radius: 6px; z-index: 90; opacity: 0; transition: opacity .3s; pointer-events: none; }
    .ink-pens { display: flex; align-items: center; gap: 2px; height: 72px; padding: 0 2px; }
    .ink-pen { width: 32px; height: 70px; border: 1px solid transparent; border-radius: 5px; background: none; padding: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .ink-pen:hover { background: #f3eefb; } .ink-pen.on { background: #ede4fb; border-color: #8e4ec6; }
    .ink-pen svg { display: block; }
    .ink-add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; width: 38px; height: 70px; border: 1px solid transparent; border-radius: 5px; background: none; cursor: pointer; color: #6b3fa0; font: 11px system-ui; }
    .ink-add:hover { background: #f3eefb; } .ink-add b { font-size: 22px; line-height: 20px; font-weight: 400; }
    .ink-pr { display: flex; flex-direction: column; gap: 4px; width: 120px; font: 11px system-ui; color: #5b6478; padding-top: 4px; }
    .ink-pr button { font: 11px system-ui; border: 0; background: none; color: #6b3fa0; cursor: pointer; padding: 0; text-align: left; } .ink-pr button:hover { text-decoration: underline; }
    .ink-pr input { width: 100%; accent-color: #8e4ec6; } .ink-pr .row { display: flex; gap: 6px; align-items: center; }
    .ink-pop { position: fixed; z-index: 95; background: #fff; border: 1px solid #c9b3e6; border-top: 3px solid #8e4ec6; border-radius: 7px; box-shadow: 0 8px 22px rgba(20,30,50,.2); padding: 8px; font: 12px system-ui; color: #2b2f3a; width: 222px; }
    .ink-pop h4 { margin: 0 0 6px; font: 700 11px system-ui; color: #6b3fa0; text-transform: uppercase; letter-spacing: .05em; }
    .ink-pop .sw { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; margin-bottom: 8px; } .ink-pop .sw button { aspect-ratio: 1; border: 1px solid #c8cfdc; border-radius: 4px; cursor: pointer; padding: 0; }
    .ink-pop .sw button.on { outline: 2px solid #8e4ec6; outline-offset: 1px; }
    .ink-pop .r { display: flex; align-items: center; gap: 6px; margin: 5px 0; } .ink-pop .r > span { width: 64px; color: #5b6478; } .ink-pop input[type=range] { flex: 1; accent-color: #8e4ec6; }
    .ink-pop select { flex: 1; font: inherit; } .ink-pop .more { flex: 1; display: flex; align-items: center; gap: 6px; padding: 3px 8px; border: 1px solid #c8cfdc; background: #f7f8fb; border-radius: 5px; cursor: pointer; font: inherit; } .ink-pop .more:hover { background: #f0e8fa; border-color: #8e4ec6; } .ink-pop .more i { width: 16px; height: 16px; border-radius: 3px; border: 1px solid #c8cfdc; } .ink-pop .b { display: flex; gap: 6px; margin-top: 8px; } .ink-pop .b button { flex: 1; padding: 3px 6px; border: 1px solid #c8cfdc; background: #f7f8fb; border-radius: 5px; cursor: pointer; font: inherit; }
    .ink-pop .b button:hover { background: #f0e8fa; border-color: #8e4ec6; }`;
  document.head.append(st);
  const Ic = ABD.icons;
  Object.assign(Ic, { select: 'M5 3l14 8-6 2-3 6z', lasso: 'M12 4c5 0 8 2.5 8 5.5S16.5 15 12 15s-8-2.5-8-5.5S7 4 12 4zM6 13c-1 2 0 4 2 5', type: 'M5 6h14M12 6v13M9 19h6M17 13h3M17 16h3M17 10h3',
    hand: 'M8 13V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-4L4 13a1.5 1.5 0 012.5-1.5L8 13',
    ruler: 'M3 17l14-14 4 4-14 14zM7 13l2 2M10 10l2 2M13 7l2 2', pic: 'M4 5h16v14H4zM8 10a2 2 0 100-.01M4 17l5-4 4 3 3-2 4 3', pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3', clear: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14' });
  function penSvg(P) {   // the pen as a little picture (tall enough to tell them apart), its colour and thickness under it
    const c = P.c || '#f2b8c6', w = Math.max(1.2, Math.min(6, (P.w || 3) / 2.5)), o = '#5b6170';
    let body;
    if (P.k === 'eraser')   // a block eraser: white sleeve, pink rubber end
      body = `<rect x="7" y="6" width="16" height="30" rx="2.5" fill="#fff" stroke="${o}"/><path d="M7 14h16" stroke="#c8cdd8"/><rect x="7" y="34" width="16" height="13" rx="2.5" fill="#f4a7b9" stroke="${o}"/>`;
    else if (P.k === 'hl')   // a fat highlighter: coloured body, clear cap band, wide chisel tip
      body = `<rect x="6" y="4" width="18" height="30" rx="3" fill="${c}" stroke="${o}"/><rect x="6" y="4" width="18" height="9" rx="3" fill="#fff" fill-opacity=".45" stroke="${o}"/>` +
        `<path d="M8 34h14l-2 5H10z" fill="#e5e7eb" stroke="${o}"/><path d="M10 39h10l-2 8h-8z" fill="${c}" stroke="${o}"/>`;
    else if (P.k === 'pencil')   // a pencil: coloured painted sides, bare wood cone, graphite point
      body = `<rect x="10" y="3" width="10" height="5" rx="1" fill="#f2b8c6" stroke="${o}"/><rect x="10" y="8" width="10" height="3" fill="#c0c4cc" stroke="${o}"/>` +
        `<path d="M10 11h10v24H10z" fill="${c}" stroke="${o}"/><path d="M13.3 11v24M16.7 11v24" stroke="#000" stroke-opacity=".15"/>` +
        `<path d="M10 35h10l-5 10z" fill="#ecd3a4" stroke="${o}"/><path d="M13.4 41.8h3.2L15 45z" fill="${c}"/>`;
    else   // a pen: dark barrel, coloured cap band and clip, metal nib with a coloured point
      body = `<rect x="10" y="3" width="10" height="9" rx="2" fill="${c}" stroke="${o}"/><path d="M19 4v10" stroke="${c}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M10 12h10v22H10z" fill="#2b2f3a" stroke="${o}"/><path d="M10 34h10l-2 5h-6z" fill="#c0c4cc" stroke="${o}"/><path d="M12 39h6l-3 7z" fill="#8a919e" stroke="${o}"/><circle cx="15" cy="45.2" r="1.3" fill="${c}"/>`;
    const line = P.k === 'eraser' ? '' : `<path d="M4 60c3.5-5 7 5 11 0s7.5-5 11 0" fill="none" stroke="${c}" stroke-width="${P.k === 'hl' ? 6 : w}" stroke-linecap="round"${P.k === 'hl' ? ' opacity=".6"' : ''}/>`;
    return `<svg width="30" height="68" viewBox="0 0 30 68">${body}${line}</svg>`;
  }
  let pop = null;
  const closePop = () => { if (pop) { pop.remove(); pop = null; } };
  addEventListener('pointerdown', (e) => { if (pop && !pop.contains(e.target) && !e.target.closest('.ink-pen,.ink-add')) closePop(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) closePop(); });
  function penPop(i, at) {   // the chosen pen's colour and thickness
    closePop(); const P = O.pens[i]; if (!P || P.k === 'eraser') return;
    const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const n in a) { const v = a[n]; if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } e.append(...k.filter((x) => x != null)); return e; };
    const set = (patch) => { Object.assign(P, patch); keep(); paintPens(); sync(); };
    // the swatches: the Craft art-media set for this kind of pen (craft-colors.js), else our own
    const MED = { pen: 'ink', pencil: 'pencil', hl: 'highlighter' }, mset = window.CraftMedia && CraftMedia.get(MED[P.k]);
    const list = mset ? mset.colours.slice(0, 20) : COLS.map((c) => [c, c]), lc = (h) => String(h).toLowerCase();
    const mark = () => sw.querySelectorAll('button').forEach((b) => b.classList.toggle('on', lc(b.dataset.hex) === lc(P.c)));
    const sw = E('div', { class: 'sw' }, ...list.map(([n, c]) => { const b = E('button', { type: 'button', title: n === c ? c : `${n}  ${c}`, 'data-hex': c, onclick: () => { set({ c }); mark(); } });
      if (mset && CraftMedia.swatch) CraftMedia.swatch(b, c, mset.id); else b.style.background = c; return b; }));
    mark();
    const cc = E('button', { type: 'button', class: 'more', title: 'The Craft colour tool: wheels, squares, palettes, art media, your swatches, from the screen',
      onclick: async () => { if (!window.CraftColorTool) return; const r = await CraftColorTool.open({ anchor: cc, value: P.c, alpha: false, remember: true });   // your last palette and way of picking (free choice: the swatches above are the art media)
        if (r && r.hex) { set({ c: r.hex }); mark(); cc.querySelector('i').style.background = r.hex; } } }, E('i'), 'More colours…');
    cc.querySelector('i').style.background = P.c;
    const wv = E('b', {}, String(P.w)), wr = E('input', { type: 'range', min: '0.5', max: '40', step: '0.5', value: P.w, title: 'How thick (in the page’s units: 96 = an inch)', oninput: (e) => { set({ w: +e.target.value }); wv.textContent = e.target.value; } });
    const kd = E('select', { title: 'What kind of pen', onchange: (e) => set({ k: e.target.value }) }, ...['pen', 'pencil', 'hl'].map((k) => E('option', { value: k, selected: P.k === k }, KN[k])));
    pop = E('div', { class: 'ink-pop' }, E('h4', {}, KN[P.k] + ' colour' + (mset && mset.name !== KN[P.k] ? ' · ' + mset.name : '')), sw, E('div', { class: 'r' }, cc),
      E('div', { class: 'r' }, E('span', {}, 'Thickness'), wr, wv), E('div', { class: 'r' }, E('span', {}, 'Kind'), kd),
      E('div', { class: 'b' }, E('button', { type: 'button', title: 'Take this pen off the ribbon', disabled: O.pens.filter((x) => x.k !== 'eraser').length < 2,
        onclick: () => { const go = () => { O.pens.splice(i, 1); O.pen = Math.min(O.pen, O.pens.length - 1); keep(); closePop(); paintPens(); }; if (window.ABD_ask) ABD_ask('this pen (from the ribbon; your drawing stays)', go); else go(); } }, 'Remove pen'),
        E('button', { type: 'button', title: 'Close', onclick: closePop }, 'Done')));
    document.body.append(pop); const r = at.getBoundingClientRect(); pop.style.left = Math.max(4, Math.min(innerWidth - 232, r.left - 90)) + 'px'; pop.style.top = (r.bottom + 4) + 'px';
  }
  let pensBox = null, prBox = null;
  function paintPens() {
    if (!pensBox) return; pensBox.replaceChildren();
    O.pens.forEach((P, i) => { const on = O.tool === 'pen' && O.pen === i, b = document.createElement('button');
      b.type = 'button'; b.className = 'ink-pen' + (on ? ' on' : ''); b.innerHTML = penSvg(P);
      b.title = P.k === 'eraser' ? 'Eraser: takes away every stroke it touches' : `${KN[P.k]} · ${P.c} · thickness ${P.w}${on ? ' · click again: colour and thickness' : ''}`;
      b.onclick = () => { if (on) { penPop(i, b); return; } O.pen = i; setTool('pen'); };
      pensBox.append(b); });
  }
  function sync() { if (!prBox) return; const P = pen(); prBox.querySelector('[data-p]').textContent = O.press ? 'Pressure on' : 'Pressure off';
    const r = prBox.querySelector('input'); r.disabled = P.k === 'eraser'; if (document.activeElement !== r) r.value = P.w || 3; }
  ABD.addCtl('@ink.pens', () => { pensBox = document.createElement('div'); pensBox.className = 'ink-pens big'; paintPens(); return pensBox; });
  ABD.addCtl('@ink.add', () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ink-add big'; b.title = 'Add a pen to the ribbon';
    b.innerHTML = '<b>＋</b>Add'; b.onclick = () => { const P0 = pen(); O.pens.push({ k: P0.k === 'eraser' ? 'pen' : P0.k, c: P0.c || '#111111', w: P0.w || 2.5 }); O.pen = O.pens.length - 1; keep(); setTool('pen'); penPop(O.pen, b); }; return b; });
  ABD.addCtl('@ink.press', () => { prBox = document.createElement('div'); prBox.className = 'ink-pr big';
    prBox.innerHTML = '<div class="row"><button type="button" data-p title="With a pen (stylus), lines get wider where you press harder. A mouse or finger has no pressure, so the lines stay even."></button></div><input type="range" min="0.5" max="40" step="0.5" title="The chosen pen’s thickness">';
    prBox.querySelector('[data-p]').onclick = () => { O.press = !O.press; keep(); sync(); };
    prBox.querySelector('input').oninput = (e) => { const P = pen(); if (P.k === 'eraser') return; P.w = +e.target.value; keep(); paintPens(); };
    sync(); return prBox; });
  function setTool(t) { O.tool = t; keep(); closePop();
    ['pen', 'eraser', 'hand', 'type', 'lasso'].forEach((k) => document.body.classList.remove('abd-ink-' + k));
    if (t === 'pen' || t === 'brush') document.body.classList.add(t === 'pen' && pen().k === 'eraser' ? 'abd-ink-eraser' : 'abd-ink-pen'); else if (t !== 'select') document.body.classList.add('abd-ink-' + t);
    paintPens(); sync(); ABD.update(); }
  function savePic() {
    const L = ink(); if (!L.length) { toast('Nothing drawn yet'); return; }
    const b = bbox(L), m = 4, vb = `${f1(b.x - m)} ${f1(b.y - m)} ${f1(b.w + 2 * m)} ${f1(b.h + 2 * m)}`;
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${((b.w + 2 * m) / IN).toFixed(3)}in" height="${((b.h + 2 * m) / IN).toFixed(3)}in" viewBox="${vb}">${window.ABD_brush ? ABD_brush.defs(L) : ''}${L.map(one).join('')}</svg>`;
    download(new Blob([s], { type: 'image/svg+xml' }), ((typeof design !== 'undefined' && design && design.name) || 'drawing') + ' drawing.svg');
  }
  const C = (id, l, i, tip, run, on) => ABD.addCmd(id, { l, i, tip, run, on });
  C('ink.select', 'Select', 'select', 'Pick and move as always; a click on a stroke picks it (Ctrl or Shift+click: more)', () => setTool('select'), () => O.tool === 'select');
  C('ink.lasso', 'Lasso Select', 'lasso', 'Draw a loop round strokes and pictures to pick them; drag inside the dashed box to move the strokes (Delete takes them away)', () => setTool('lasso'), () => O.tool === 'lasso');
  C('ink.type', 'Type', 'type', 'Click on the page: a text box there', () => setTool('type'), () => O.tool === 'type');
  C('ink.hand', 'Panning Hand', 'hand', 'Drag to move round the page (no drawing)', () => setTool('hand'), () => O.tool === 'hand');
  C('ink.ruler', 'Ruler', 'ruler', 'Straight lines: each stroke goes straight from where you start to where you let go, measured (Shift: every 15°)', () => { O.ruler = !O.ruler; keep(); ABD.update(); }, () => O.ruler);
  C('ink.save', 'Save picture', 'pic', 'The drawing alone, as an SVG picture (sharp at any size)', savePic);
  C('ink.clear', 'Clear drawing', 'clear', 'Take away every stroke on the page', () => { if (!ink().length) return; const go = () => { snap(); S.ink = []; selIds = new Set(); refresh(); };
    if (window.ABD_ask) ABD_ask(`the whole drawing (${ink().length} strokes)`, go); else go(); });
  C('ink.undo', 'Undo stroke', 'undo', 'Undo the last change (Ctrl+Z)', () => ABD.run('undo'));
  C('ink.redo', 'Redo stroke', 'redo', 'Redo what was undone (Ctrl+Y)', () => ABD.run('redo'));
  ABD.addTab('draw', 'Draw', [['Undo', ['ink.undo:big', 'ink.redo:big']], ['Selection', ['ink.select:big', 'ink.lasso:big', 'ink.type:big']],
    ['Drawing Tools', ['@ink.pens', '@ink.add', 'ink.brush:big', '@ink.press']], ['Brushes', ['pn.brush:big']], ['Input Mode', ['ink.hand:big']], ['Stencils', ['ink.ruler:big']], ['Drawing', ['ink.save:big', 'ink.clear']]], 'home');
  ABD.onUpdate(() => { if (pensBox && pensBox.isConnected) { pensBox.querySelectorAll('.ink-pen').forEach((b, i) => b.classList.toggle('on', O.tool === 'pen' && O.pen === i)); } });
  window.ABD_ink = { svg, get tool() { return O.tool; }, setTool, get sel() { return [...selIds]; }, liveEl, toast, add: commit, bbox };
  setTool(O.tool);
  draw();
})();
