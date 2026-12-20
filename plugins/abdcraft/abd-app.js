// ABDCraft · abd-app: the app: undo/redo, refresh, dragging and dropping on the page, draw, saving SVG/PNG/PDF, start-up.
// Split out of index.html's one big script (2026-12-18), unchanged; the parts load in this order and share the page's globals.
'use strict';
// undo: the picture choices before each change
// undo and redo: the picture choices (and the theme's) before each change
const state = () => JSON.stringify(S);
let fut = [];
const snap = () => { const st = state(); if (hist[hist.length - 1] !== st) { hist.push(st); if (hist.length > 120) hist.shift(); } fut = []; };
// put a saved state back exactly: settings added since (a first move, a first zone…) are taken away too
function restore(h) { const o = JSON.parse(h); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, o); }   // same keys, same order
function undo() { const h = hist.pop(); if (!h) return; fut.push(state()); restore(h); cur = -1; refresh(); }
function redo() { const h = fut.pop(); if (!h) return; hist.push(state()); restore(h); cur = -1; refresh(); }
let ownSeen = ''; // (the picture list is made again when your own pictures change: added, taken out, undone, another design)
function refresh() { ownSync(); const ow = Object.keys(S.own || {}).join(','); if (ow !== ownSeen) { ownSeen = ow; if (document.getElementById('pick')) buildPicker(); } build(); fillStrip(); fillMap(); foot(); draw(); }
function toPage(e) { const r = $('#paper').getBoundingClientRect(), [W, H] = size(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, k: r.width / W, W, H, inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }; }
// the point a drop goes to: the nearest, if close enough (on screen about 40 px, or most of the picture's size)
function nearPt(p) { let best = -1, bd = 1e9; curPoints(p.W, p.H).forEach((q, j) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = j; } }); const q = curPoints(p.W, p.H)[best]; return bd <= Math.max(40 / p.k, szOf(q) * 0.6 * picScale()) ? best : -1; }
function stripIndex(e) { const chips = [...document.querySelectorAll('#strip .chip')]; for (let i = 0; i < chips.length; i++) { const b = chips[i].getBoundingClientRect(); if (e.clientY < b.top || (e.clientY <= b.bottom && e.clientX < b.left + b.width / 2)) return i; } return chips.length; }
function targetAt(e) {
  const t = document.elementFromPoint(e.clientX, e.clientY);
  // a flowing picture you can see wins over an empty spot under it (each flowing picture can be changed on its own)
  if (t && t.closest('#paper') && window.ABD_points) { const p = toPage(e); if (p.inside && pointPicAt(p) < 0 && stickerAt(p) < 0) { const c = ABD_points.flowAt(p); if (c >= 0) return { kind: 'flow', c }; } }
  const sp = t && t.closest('.spot'); if (sp) return { kind: 'point', j: +sp.dataset.j };
  if (t && t.closest('#strip')) return { kind: 'strip', i: stripIndex(e) };
  const slot = t && t.closest('label.slot'); if (slot) return { kind: 'slot', key: slot.dataset.key };
  const p = toPage(e); if (p.inside && t && t.closest('#paper')) { const i = stickerAt(p); if (i >= 0) return { kind: 'stk', i, x: p.x, y: p.y }; const c = window.ABD_points && pointPicAt(p) < 0 ? ABD_points.flowAt(p) : -1; if (c >= 0) return { kind: 'flow', c }; const j = nearPt(p); return j >= 0 ? { kind: 'point', j } : { kind: 'page', x: p.x, y: p.y }; }
  return { kind: 'none' };
}
// a picture being carried: from the picker, the strip or a point
function startDrag(e, src) {
  if (e.button) return; e.preventDefault();
  drag = { ...src, x0: e.clientX, y0: e.clientY, moved: false, t: null };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
}
function onMove(e) {
  if (!drag) return;
  if (drag.kind === 'stk' || drag.kind === 'size') return moveSticker(e);
  if (!drag.moved) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return; drag.moved = true; drag.g = el('div', { class: 'ghost' }); drag.g.innerHTML = svgOf(drag.id); document.body.append(drag.g); }
  hoverTabs(e);
  const t = targetAt(e), [W, H] = size(), k = $('#paper').getBoundingClientRect().width / W; drag.t = t;
  // the ghost shows the size it will land at
  const px = t.kind === 'point' ? szOf(points(frame(W, H, 0))[t.j]) * picScale() * k : t.kind === 'page' ? STK * k : t.kind === 'stk' ? S.stk[t.i].size * k : 52;
  Object.assign(drag.g.style, { left: e.clientX + 'px', top: e.clientY + 'px', width: Math.max(18, px) + 'px', height: Math.max(18, px) + 'px' });
  drag.g.classList.toggle('bin', t.kind === 'none' && drag.from !== 'picker');
  $('#strip').classList.toggle('hot', t.kind === 'strip');
  document.querySelectorAll('#strip .chip').forEach((c, i, a) => { c.classList.toggle('ins', t.kind === 'strip' && t.i === i); c.classList.toggle('end', t.kind === 'strip' && t.i === a.length && i === a.length - 1); c.classList.toggle('going', drag.from === 'strip' && drag.i === i); });
  document.querySelectorAll('label.slot').forEach((s) => s.classList.toggle('hot', t.kind === 'slot' && s.dataset.key === t.key));
  document.querySelectorAll('.spot').forEach((s2) => s2.classList.toggle('hot', t.kind === 'point' && +s2.dataset.j === t.j));
  draw();
}
function onUp(e) {
  removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp);
  const d = drag; if (!d) return;
  if (d.kind === 'stk' || d.kind === 'size') { endSticker(e, d); return; }
  drag = null; if (d.g) d.g.remove();
  document.querySelectorAll('.hot, .ins, .end, .going').forEach((x) => x.classList.remove('hot', 'ins', 'end', 'going'));
  if (!d.moved) { // a click: a picker picture goes in or out of the strip
    if (d.from === 'picker' && pickSpot >= 0) { snap(); S.pt[pickSpot] = d.id; pickSpot = -1; refresh(); return; }
    if (d.from === 'point' && document.querySelector(`.spot[data-j="${d.j}"]`)) { const near = document.elementFromPoint(e.clientX, e.clientY); if (near && near.closest('.spot')) { pickSpot = pickSpot === d.j ? -1 : d.j; fillMap(); return; } }
    if (d.from === 'picker') { setTab('flow'); snap(); const l = flowList(); S.list = (l.includes(d.id) ? l.filter((x) => x !== d.id) : [...l, d.id]).join(','); if (S.flow === 'none' && !l.includes(d.id)) S.flow = flowDefault(); refresh(); }
    draw(); return;
  }
  dropOn(d, e.type === 'pointercancel' ? { kind: 'none' } : targetAt(e), e);
}
// while carrying a picture, a tab under the pointer opens (the strip, or the left panel's Spots boxes)
function hoverTabs(e) { const over = document.elementFromPoint(e.clientX, e.clientY), tb = over && over.closest('#anchors .tab'), ot = over && over.closest('#optTabs .tab');
  if (tb && tb.dataset.tab !== pickTab) setTab(tb.dataset.tab); if (ot) setOptTab(ot.dataset.otab); return over; }
const flowDefault = () => (S.shape === 'straight' ? 'line' : 'dips-alt');
function dropOn(d, t, e) {
  if (t.kind === 'none' && d.from === 'picker') { draw(); return; }
  const P = points(frame(1000, 1300, 0)), nm = (id) => ICONS[id][0];
  if (t.kind === 'point' && !(d.from === 'point' && d.j === t.j)) {
    const p = P[t.j], old = ptId(t.j, p);
    if (ICONS[old] && old !== d.id) {
      const n = p.k === 'o' ? 8 : 4, cnt = P.filter((q, j) => ptId(j, q) === old).length;
      menu(e.clientX, e.clientY, [{ head: `${LBL[t.j]} has ${nm(old)}. Put ${nm(d.id)}:` },
        { label: `Only on ${LBL[t.j]}`, act: () => place(d, t) },
        { label: `On all ${n} ${KN[p.k]}`, act: () => place(d, { kind: 'slot', key: KEY_OF[p.k] }) },
        ...(cnt > 1 ? [{ label: `In place of every ${nm(old)} (${cnt} spots)`, act: () => place(d, { kind: 'same', old }) }] : []),
        { sep: 1 }, { label: 'Cancel', act: () => draw() }]);
      return;
    }
  }
  // a flowing picture: each one can have its own picture, or the same change for every one like it, or for all of them
  if (t.kind === 'flow') {
    const FP = FLOWPOS.filter((f) => !((S.flo && S.flo[f.key]) || {}).hide), f = FLOWPOS[t.c - ABD_points.FL]; if (!f) return draw();
    const old = f.id, cnt = FP.filter((x) => x.id === old).length;
    if (old === d.id) return draw();
    menu(e.clientX, e.clientY, [{ head: `This flowing picture is ${nm(old)}. Put ${nm(d.id)}:` },
      { label: 'In place of this one only', act: () => place(d, { kind: 'flowone', c: t.c }) },
      ...(cnt > 1 ? [{ label: `In place of every flowing ${nm(old)} (${cnt})`, act: () => place(d, { kind: 'flowsame', old }) }] : []),
      ...(FP.length > cnt ? [{ label: `In place of all ${FP.length} flowing pictures`, act: () => place(d, { kind: 'flowall' }) }] : []),
      { sep: 1 }, { label: 'Cancel', act: () => draw() }]);
    return;
  }
  if (t.kind === 'stk') {
    const old = S.stk[t.i].id, cnt = S.stk.filter((x) => x.id === old).length;
    if (old === d.id) return place(d, { kind: 'page', x: t.x, y: t.y });
    menu(e.clientX, e.clientY, [{ head: `${nm(old)} is here. Put ${nm(d.id)}:` },
      { label: 'In place of this one only', act: () => place(d, { kind: 'stkone', i: t.i }) },
      ...(cnt > 1 ? [{ label: `In place of all ${cnt} ${nm(old)} pictures`, act: () => place(d, { kind: 'stkall', old }) }] : []),
      { label: 'Here as well (on top)', act: () => place(d, { kind: 'page', x: t.x, y: t.y }) },
      { sep: 1 }, { label: 'Cancel', act: () => draw() }]);
    return;
  }
  place(d, t);
}
function place(d, t) {
  snap();
  const l = flowList(), [W, H] = size(), P = points(frame(1000, 1300, 0));
  // a strip picture moved within the strip
  if (d.from === 'strip' && t.kind === 'strip') { l.splice(d.i, 1); l.splice(t.i > d.i ? t.i - 1 : t.i, 0, d.id); S.list = l.join(','); refresh(); return; }
  // "every pumpkin": the spots, found before anything moves
  const sameJ = t.kind === 'same' ? P.map((q, j) => (ptId(j, q) === t.old ? j : -1)).filter((j) => j >= 0) : [];
  // taken from where it was (dragging off the strip or a point takes it off), then put where it was dropped
  if (d.from === 'strip') { l.splice(d.i, 1); S.list = l.join(','); }
  if (d.from === 'point') S.pt[d.j] = '';
  if (t.kind === 'strip') { const m = flowList(); m.splice(t.i, 0, d.id); S.list = m.join(','); if (S.flow === 'none') S.flow = flowDefault(); }
  else if (t.kind === 'point') S.pt[t.j] = d.id;
  else if (t.kind === 'slot') setSlot(t.key, d.id);
  else if (t.kind === 'same') sameJ.forEach((j) => { S.pt[j] = d.id; });
  else if (t.kind === 'flowone') ABD_points.floSet(t.c, { id: d.id });
  else if (t.kind === 'flowsame' || t.kind === 'flowall') FLOWPOS.forEach((f, i) => { if (t.kind === 'flowall' || f.id === t.old) ABD_points.floSet(ABD_points.FL + i, { id: d.id === f.pid ? null : d.id }); });
  else if (t.kind === 'stkone') { S.stk[t.i].id = d.id; cur = t.i; }
  else if (t.kind === 'stkall') S.stk.forEach((x) => { if (x.id === t.old) x.id = d.id; });
  else if (t.kind === 'page') { S.stk.push({ id: d.id, fx: t.x / W, fy: t.y / H, size: STK, rot: 0 }); cur = S.stk.length - 1; }
  refresh();
}
// what is under the pointer on the page: a placed picture (topmost), or a spot's picture
function stickerAt(p) { const ord = window.ABD_layers ? ABD_layers.stkTopDown() : S.stk.map((x, i) => i).reverse(); for (const i of ord) { const s2 = S.stk[i], h = s2.size / 2; if (Math.abs(p.x - s2.fx * p.W) <= h && Math.abs(p.y - s2.fy * p.H) <= h) return i; } return -1; }
function pointPicAt(p) { if (window.ABD_layers && !ABD_layers.can('spots')) return -1; for (let j = 0; j < 16; j++) { const q = ptSpot(p.W, p.H, j); if (ICONS[ptId(j, q.p)] && Math.hypot(p.x - q.x, p.y - q.y) <= Math.max(q.sz / 2, 10 / p.k)) return j; } return -1; }
// pictures placed on the page: drag to move, the corner to size, off the page to take off (onto the strip to flow it)
function onPaperDown(e) {
  if (e.button) return;
  if (window.ABD_pointsDown && ABD_pointsDown(e)) return;   // the outline's points, when editing points (abd-points.js)
  if (window.ABD_textDown && ABD_textDown(e)) return;   // a text box (abd-text.js)
  const p = toPage(e), { x, y, k } = p;
  const t = S.stk[cur];
  if (t) { const h = t.size / 2 + 3 / k, cx = t.fx * p.W + h, cy = t.fy * p.H + h; if (Math.abs(x - cx) < 9 / k && Math.abs(y - cy) < 9 / k) { snap(); e.preventDefault(); drag = { kind: 'size', i: cur }; addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); return; } }
  const i = stickerAt(p);
  if (i >= 0) { const s2 = S.stk[i]; e.preventDefault(); cur = i; drag = { kind: 'stk', i, dx: x - s2.fx * p.W, dy: y - s2.fy * p.H, out: false, moved: false }; addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); foot(); draw(); return; }
  // a point's picture: carry it to another point, the page, the strip, or off
  const j = pointPicAt(p); if (j >= 0) { cur = -1; foot(); startDrag(e, { kind: 'pic', from: 'point', id: ptId(j, points(frame(p.W, p.H, 0))[j]), j }); return; }
  if (cur >= 0) { cur = -1; foot(); draw(); }
  if (window.ABD_segPick && ABD_segPick(p)) return;   // a corner or segment, while the Segments home shows (abd-styles.js)
  if (window.ABD_marquee && stickerAt(p) < 0) ABD_marquee(e, p);   // a press on nothing: drag a box to pick the pictures inside (abd-points.js)
}
function moveSticker(e) {
  const p = toPage(e), t = S.stk[drag.i]; if (!t) return;
  if (drag.kind === 'size') { t.size = Math.round(Math.max(8, Math.min(400, 2 * Math.max(Math.abs(p.x - t.fx * p.W), Math.abs(p.y - t.fy * p.H)) - 6 / p.k))); }
  else { if (!drag.moved) snap(); drag.moved = true; t.fx = (p.x - drag.dx) / p.W; t.fy = (p.y - drag.dy) / p.H; drag.out = !p.inside;
    if (window.ABD_snapPt && p.inside && !t.bond) { const s = ABD_snapPt(t.fx * p.W, t.fy * p.H, p, e); t.fx = s.x / p.W; t.fy = s.y / p.H; }   // onto anchor points (abd-points.js)
    if (window.ABD_bonds && p.inside) ABD_bonds.dragging(t, p, e);   // the magnet: keep, break or show the bond (abd-bonds.js)
    const over = hoverTabs(e); $('#strip').classList.toggle('hot', !!(over && over.closest('#strip'))); }
  draw();
}
function endSticker(e, d) {
  drag = null; $('#strip').classList.remove('hot');
  const p = toPage(e);
  if (d.kind === 'stk' && !p.inside) { // off the page: onto the strip, or taken off
    const t = S.stk.splice(d.i, 1)[0], over = document.elementFromPoint(e.clientX, e.clientY);
    if (over && over.closest('#strip')) { const m = flowList(); m.splice(stripIndex(e), 0, t.id); S.list = m.join(','); if (S.flow === 'none') S.flow = flowDefault(); }
    cur = -1; refresh(); return;
  }
  if (d.kind === 'stk' && d.moved && window.ABD_bonds && S.stk[d.i]) ABD_bonds.dropped(S.stk[d.i], p, e);
  foot(); fillMap(); draw();
}
addEventListener('keydown', (e) => {
  if (menuEl) { const its = [...menuEl.querySelectorAll('.it:not(.dis)')], i = its.indexOf(document.activeElement);
    if (e.key === 'Escape') { closeMenu(); e.preventDefault(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = its.length; if (n) its[(i + (e.key === 'ArrowDown' ? 1 : n - 1) + (i < 0 && e.key === 'ArrowDown' ? 0 : 0)) % n].focus(); return; }
    if (e.key === 'Enter' && i >= 0) { e.preventDefault(); its[i].click(); return; } }
  const inField = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
  if ((e.ctrlKey || e.metaKey) && !inField && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); undo(); return; }
  if (e.key === 'Escape' && pickSpot >= 0) { pickSpot = -1; fillMap(); return; }
  if (e.key === '/' && !inField) { e.preventDefault(); $('#findPic').focus(); return; }
  if ((e.key === '\\' || e.code === 'Backslash') && !inField && !e.ctrlKey && !e.altKey && window.ABD) { e.preventDefault(); ABD.run ? ABD.run('view.preview') : null; return; }
  const t = S.stk[cur]; if (!t || inField) return;
  const [W, H] = size(), n = e.shiftKey ? 10 : 1; let did = true;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const i = cur, go = () => { snap(); S.stk.splice(i, 1); cur = -1; refresh(); }; askDel('this placed picture', go); return; }
  if (e.key === 'Escape') { cur = -1; foot(); draw(); return; }
  if (e.key === 'ArrowLeft') t.fx -= n / W; else if (e.key === 'ArrowRight') t.fx += n / W; else if (e.key === 'ArrowUp') t.fy -= n / H; else if (e.key === 'ArrowDown') t.fy += n / H;
  else if (e.key === '+' || e.key === '=') t.size = Math.min(400, t.size + 4); else if (e.key === '-') t.size = Math.max(8, t.size - 4);
  else if (e.key === ']') t.rot = ((t.rot || 0) + 15 + 180) % 360 - 180; else if (e.key === '[') t.rot = ((t.rot || 0) - 15 + 540) % 360 - 180;
  else did = false;
  if (did) { e.preventDefault(); foot(); draw(); }
});
// the cursor says what a press will do
function onPaperHover(e) {
  if (drag) return; const p = toPage(e), t = S.stk[cur]; let c = '';
  if (t) { const h = t.size / 2 + 3 / p.k; if (Math.abs(p.x - t.fx * p.W - h) < 9 / p.k && Math.abs(p.y - t.fy * p.H - h) < 9 / p.k) c = 'nwse-resize'; }
  if (!c && S.stk.some((s) => Math.abs(p.x - s.fx * p.W) <= s.size / 2 && Math.abs(p.y - s.fy * p.H) <= s.size / 2)) c = 'move';
  if (!c) for (let j = 0; j < 16; j++) { const q = ptSpot(p.W, p.H, j); if (ICONS[ptId(j, q.p)] && Math.hypot(p.x - q.x, p.y - q.y) <= q.sz / 2) { c = 'grab'; break; } }
  $('#paper').style.cursor = c;
}

function size() { const [a, b] = PAPERS[S.paper]; if (S.paper === 'box') return [a * IN, b * IN];   // a box is exactly W × H (no turning)
  return S.orient === 'landscape' ? [b * IN, a * IN] : [a * IN, b * IN]; }
function draw() {
  keepSoon();
  const [W, H] = size(), view = $('#view'), k = window.ABD_k ? ABD_k(W, H, view) : Math.min((view.clientWidth - 44) / W, (view.clientHeight - 44) / H);
  const p = $('#paper'); p.style.width = W * k + 'px'; p.style.height = H * k + 'px'; p.innerHTML = drawSvg(W, H, !window.ABD_preview);   // Preview: drawn as it prints, no lines that never print
  const n = $('#fitNote');
  if (n) { const f = fitted((t, fit) => fit), small = smallestPic();
    n.textContent = (S.use === 'free' ? '' : f < 0.999 ? `Shrunk to ${Math.round(f * 100)}% to fit inside ${S.room.toFixed(2)} in. ` : `Fits the ${S.room.toFixed(2)} in room. `) +
      (small && small < 0.2 ? `Pictures print only ${small.toFixed(2)} in wide: hard to see. Try fewer pictures, Lines % lower, or more room.` : '');
    n.classList.toggle('warn', !!small && small < 0.2); }
  markChg();
  if (tilesBw !== null && tilesBw !== S.bw) { fillGrid(); fillStrip(); fillMap(); }
  if (window.ABD_after) ABD_after();
}
// ---------------- saving: SVG (vector), PDF and PNG at a resolution, every paper size ----------------
const outDpiF = () => (window.docDpi ? docDpi() : 300);   // the design's DPI (the bar above the page)
const outName = () => `${HOST && design ? design.name : 'border ' + THEMES[S.theme].name} ${(PAPER_NAMES[S.paper] || S.paper).split(' ')[0]} ${S.orient}`.replace(/[\\/:*?"<>|]+/g, ' ');
function download(blob, name) { const n = new Date(), q = (x) => String(x).padStart(2, '0'); name = name.replace(/(\.[a-z0-9]{1,5})$/i, (ext) => ` v${n.getFullYear()}.${q(n.getMonth() + 1)}.${q(n.getDate())}.${q(n.getHours())}.${q(n.getMinutes())}.${q(n.getSeconds())}${ext}`); const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const saveNote = (t) => { const n = $('#saveNote'); if (n) n.textContent = t; };
// the whole design as one file (.abd.json): every setting and piece, the art it uses, your art fits, and a picture of the page.
// Save it to look at it later, share it, or hand it to Claude; Open puts it back exactly (undo goes back to before)
function saveDesignFile() { const [W, H] = size(); let fit = {}; try { fit = JSON.parse(localStorage.getItem('abdcraft-artfit') || '{}'); } catch { /* none */ }
  const f = { app: 'ABDCraft', kind: 'design', saved: new Date().toISOString(), paper: [W, H], state: JSON.parse(JSON.stringify(S)), artFit: fit, svg: drawSvg(W, H, false) };
  download(new Blob([JSON.stringify(f, null, 1)], { type: 'application/json' }), outName() + '.abd.json'); saveNote('Saved the whole design as a file (.abd.json): Open design file puts it back.'); }
function openDesignFile() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => { const fl = i.files[0]; if (!fl) return; let f; try { f = JSON.parse(await fl.text()); } catch { alert('That file is not a design file.'); return; }
    if (!f || f.app !== 'ABDCraft' || !f.state) { alert('That file is not an ABDCraft design file.'); return; }
    snap(); Object.keys(S).forEach((k) => { delete S[k]; }); Object.assign(S, f.state);
    if (f.artFit && Object.keys(f.artFit).length) { let cur = {}; try { cur = JSON.parse(localStorage.getItem('abdcraft-artfit') || '{}'); } catch { /* none */ } try { localStorage.setItem('abdcraft-artfit', JSON.stringify({ ...cur, ...f.artFit })); } catch { /* full */ } }
    refresh(); saveNote('Opened the design file ' + fl.name + ' (Undo goes back).'); };
  i.click(); }
function saveSvg() { const [W, H] = size(); download(new Blob([drawSvg(W, H, false)], { type: 'image/svg+xml' }), outName() + '.svg'); saveNote('Saved as SVG: sharp at any size.'); }
// the page as a picture at dpi (smaller if the browser cannot make one that big: the dpi it got is returned)
async function pagePicture(dpi) {
  const [W, H] = size(); let k = Math.min(dpi / IN, 16000 / W, 16000 / H, Math.sqrt(2.4e8 / (W * H)));
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawSvg(W, H, false).replace(/ width="[^"]*in" height="[^"]*in"/, ` width="${c.width}" height="${c.height}"`)); await img.decode();
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return { c, dpi: Math.round(k * IN) };
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return (b) => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
// a PNG that knows its DPI (pHYs), so it prints at the paper's size
function pngWithDpi(buf, dpi) {
  const ppm = Math.round(dpi / 0.0254), d = new Uint8Array(21), v = new DataView(d.buffer);
  v.setUint32(0, 9); d.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); d[16] = 1; v.setUint32(17, CRC(d.subarray(4, 17)));
  const out = new Uint8Array(buf.length + 21); out.set(buf.subarray(0, 33)); out.set(d, 33); out.set(buf.subarray(33), 54); return out;
}
// a one-page PDF the paper's size with the page as a JPEG picture
function pdfOfJpeg(bytes, wPx, hPx, wIn, hIn) {
  const W = +(wIn * 72).toFixed(2), H = +(hIn * 72).toFixed(2), enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); add(bytes); add('\nendstream'); });
  const cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  obj(5, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  const x = len; add('xref\n0 6\n0000000000 65535 f \n' + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function saveOut(kind) {
  saveNote('Making the file…');
  try {
    if (kind === 'png' && window.ABD_bigPng) {
      const d = outDpiF(), r = await ABD_bigPng(d, (f) => saveNote(`Making the ${d} DPI picture… ${Math.round(f * 100)}%`));
      download(r.blob, outName() + '.png'); saveNote(`Saved as PNG: ${r.pw.toLocaleString()} × ${r.ph.toLocaleString()} pixels, ${d} DPI (${(r.blob.size / 1048576).toFixed(1)} MB).`); return;
    }
    const { c, dpi } = await pagePicture(kind === 'pdf' ? Math.min(outDpiF(), 600) : outDpiF()), [W, H] = size();
    const blob = await new Promise((r) => c.toBlob(r, kind === 'pdf' ? 'image/jpeg' : 'image/png', 0.95)), bytes = new Uint8Array(await blob.arrayBuffer());
    if (kind === 'pdf') download(pdfOfJpeg(bytes, c.width, c.height, W / IN, H / IN), outName() + '.pdf');
    else download(new Blob([pngWithDpi(bytes, dpi)], { type: 'image/png' }), outName() + '.png');
    saveNote(`Saved as ${kind === 'pdf' ? 'PDF' : 'PNG'}: ${c.width.toLocaleString()} × ${c.height.toLocaleString()} pixels, ${dpi} DPI` + (dpi < (kind === 'pdf' ? Math.min(outDpiF(), 600) : outDpiF()) - 1 ? ' (the most this browser can make at this paper size; Save as SVG is sharp at any size)' : kind === 'pdf' && outDpiF() > 600 ? ' (PDFs go up to 600 DPI)' : '') + '.');
  } catch (e) { saveNote('Could not make the file: ' + e.message); }
}
// Use current: printouts use this design
function useCurrent() { keepNow(); if (HOST.useAndLeave) { HOST.useAndLeave(); return; } HOST.useOnPrint(true); const b = $('#useCur'); if (b) { b.textContent = '✓ Use current'; b.setAttribute('aria-pressed', 'true'); } saveNote('Printouts use this border now.'); }
window.addEventListener('resize', draw);
$('#paper').addEventListener('pointerdown', onPaperDown); $('#paper').addEventListener('pointermove', onPaperHover);
window.__S = S; window.__menu = () => menuEl; window.__applyTheme = (k) => { applyTheme(k); refresh(); }; window.__draw = draw; window.__drawSvg = drawSvg; window.__size = size;
if (HOST) hostStart();
build(); buildPicker(); draw();
