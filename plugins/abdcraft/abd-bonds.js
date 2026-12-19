/* ABDCraft · abd-bonds: anchors as magnets. A placed picture can bond to an anchor: one of the 16 spots, or another placed
   picture (a plant under a flower). Bonded, it keeps its offset from the anchor: move the anchor (drag the flower, change
   the margin, pull every anchor to the centre) and it follows. Inside its reach the bond is absolute; pulled past the reach
   it breaks and the picture is on its own. Dropped near an anchor (touching it), a free picture bonds. Alt while dragging:
   no new bond. Right-click: Anchor to… / Let go.
   t.bond = { to: 'spot:J' | 'stk:LID', dx, dy }   offsets in page px from the anchor (so a pile at the centre still works) */
(function () {
  'use strict';
  const uid = () => Math.random().toString(36).slice(2, 9);
  const lidOf = (t) => t.lid || (t.lid = uid());
  const byLid = (lid) => S.stk.find((t) => t.lid === lid);
  // where an anchor is now (null: it is gone)
  function at(to, W, H, seen) {
    if (!to) return null;
    const [kind, id] = to.split(':');
    if (kind === 'spot') { const q = ptSpot(W, H, +id); return { x: q.x, y: q.y, r: Math.max(8, (q.sz || 24) / 2) }; }
    if (kind === 'stk') { const a = byLid(id); if (!a) return null; if (a.bond && seen) place(a, W, H, seen); return { x: a.fx * W, y: a.fy * H, r: a.size / 2 }; }
    return null;
  }
  // put one bonded picture where its bond says (its anchor first, if that is bonded too; a loop stops)
  function place(t, W, H, seen) {
    if (!t.bond || seen.has(t)) return; seen.add(t);
    const a = at(t.bond.to, W, H, seen);
    if (!a) { delete t.bond; return; }   // the anchor was deleted: on its own now
    t.fx = (a.x + t.bond.dx) / W; t.fy = (a.y + t.bond.dy) / H;
  }
  function apply(W, H) {
    if (!S.stk || !S.stk.some((t) => t.bond)) return;
    const objs = new Set(); S.stk.forEach((t) => { if (t.bond) { if (objs.has(t.bond)) t.bond = { ...t.bond }; objs.add(t.bond); } });   // a copy gets its own bond
    const seen = new Set(); S.stk.forEach((t) => place(t, W, H, seen));
  }
  // the reach: touching = bonds when dropped; past REACH × touching the bond breaks
  const REACH = 2.5;
  const touch = (t, a) => t.size / 2 + a.r;
  // does t (directly or through a chain) hold up `who`? then `who` can't be t's anchor (no loops)
  function holds(t, who) { for (let x = who, n = 0; x && x.bond && n < 64; n++) { const [k, id] = x.bond.to.split(':'); if (k !== 'stk') return false; x = byLid(id); if (x === t) return true; } return false; }
  // the nearest anchor a picture touches: another placed picture, else a spot
  function nearest(t, W, H) {
    const x = t.fx * W, y = t.fy * H; let best = null;
    S.stk.forEach((o) => { if (o === t || holds(t, o)) return; const a = { x: o.fx * W, y: o.fy * H, r: o.size / 2 }, d = Math.hypot(x - a.x, y - a.y); if (d <= touch(t, a) * 0.8 && (!best || d < best.d)) best = { to: 'stk:' + lidOf(o), a, d }; });
    if (best) return best;
    for (let j = 0; j < 16; j++) { const a = at('spot:' + j, W, H), d = Math.hypot(x - a.x, y - a.y); if (d <= touch(t, a) && (!best || d < best.d)) best = { to: 'spot:' + j, a, d }; }
    return best;
  }
  function bond(t, to, W, H) { const a = at(to, W, H, new Set()); if (!a) return; t.bond = { to, dx: t.fx * W - a.x, dy: t.fy * H - a.y }; }
  // while a picture is dragged: a bonded one keeps its bond inside the reach and breaks past it
  let hint = null;   // what to show: the bond line, or the anchor a drop would bond to
  function dragging(t, p, e) {
    const W = p.W, H = p.H; hint = null;
    if (t.bond) {
      const a = at(t.bond.to, W, H, new Set()); if (!a) { delete t.bond; return; }
      const x = t.fx * W, y = t.fy * H, d = Math.hypot(x - a.x, y - a.y), reach = touch(t, a) * REACH;
      if (d > reach) { delete t.bond; t._broke = true; }
      else { t.bond.dx = x - a.x; t.bond.dy = y - a.y; hint = { a, x, y, on: true, f: d / reach }; return; }
    }
    if (e && e.altKey) return;
    const n = nearest(t, W, H); if (n) hint = { a: n.a, x: t.fx * W, y: t.fy * H, on: false };
  }
  function dropped(t, p, e) {
    hint = null; const broke = t._broke; delete t._broke;
    if (t.bond || (e && e.altKey) || broke) return;   // just pulled loose: it stays loose for this drop
    const n = nearest(t, p.W, p.H); if (n) bond(t, n.to, p.W, p.H);
  }
  // on screen: the chosen picture's bond line, and the anchor while dragging
  function marks(W, H, u) {
    let o = ''; const t = S.stk[cur];
    const line = (a, x, y, on, f) => { const c = on ? (f > 0.8 ? '#c2410c' : '#7c3aed') : '#16a34a'; return `<line x1="${a.x}" y1="${a.y}" x2="${x}" y2="${y}" stroke="${c}" stroke-width="${1.5 * u}" stroke-dasharray="${on ? '' : `${4 * u} ${3 * u}`}"/><circle cx="${a.x}" cy="${a.y}" r="${Math.max(a.r, 6 * u)}" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-width="${u}"/>`; };
    if (drag && drag.kind === 'stk' && hint) return line(hint.a, hint.x, hint.y, hint.on, hint.f || 0);
    if (t && t.bond) { const a = at(t.bond.to, W, H, new Set()); if (a) o += line(a, t.fx * W, t.fy * H, true, 0); }
    // what is bonded to the chosen one: thin lines
    if (t && t.lid) S.stk.forEach((o2) => { if (o2.bond && o2.bond.to === 'stk:' + t.lid) o += `<line x1="${t.fx * W}" y1="${t.fy * H}" x2="${o2.fx * W}" y2="${o2.fy * H}" stroke="#7c3aed" stroke-width="${u}" stroke-opacity=".6"/>`; });
    return o;
  }
  // spot names as the Spots map shows them: C1… corners, M1… middles, O1… the others
  function spotName(j) { const P = points(frame(1000, 1300, 0)); let c = 0, m = 0, o = 0, n = ''; P.forEach((p, i) => { if (p.k === 'c') c++; else if (p.k === 'm') m++; else o++; if (i === j) n = p.k === 'c' ? 'C' + c : p.k === 'm' ? 'M' + m : 'O' + o; }); return 'spot ' + (n || j + 1); }
  function nameOf(to) { const [k, id] = to.split(':'); if (k === 'spot') return spotName(+id); const a = byLid(id); return a && ICONS[a.id] ? ICONS[a.id][0] : 'a picture'; }
  // right-click items for a placed picture
  function items(i) {
    const t = S.stk[i]; if (!t) return []; const [W, H] = size();
    const out = [{ head: t.bond ? 'Anchored to ' + nameOf(t.bond.to) : 'Anchor (on its own)' }];
    if (t.bond) out.push({ label: 'Let go (on its own)', act: () => { snap(); delete t.bond; refresh(); } }, { label: 'Snap onto the anchor', act: () => { snap(); t.bond.dx = 0; t.bond.dy = 0; refresh(); } });
    const n = nearest(t, W, H);
    if (n && (!t.bond || t.bond.to !== n.to)) out.push({ label: 'Anchor to ' + nameOf(n.to) + ' (touching)', act: () => { snap(); bond(t, n.to, W, H); refresh(); } });
    // the nearest spot, even when not touching
    let bj = -1, bd = 1e9; const x = t.fx * W, y = t.fy * H;
    for (let j = 0; j < 16; j++) { const a = at('spot:' + j, W, H), d = Math.hypot(x - a.x, y - a.y); if (d < bd) { bd = d; bj = j; } }
    if (bj >= 0 && (!t.bond || t.bond.to !== 'spot:' + bj) && (!n || n.to !== 'spot:' + bj)) out.push({ label: 'Anchor to the nearest spot: ' + spotName(bj), act: () => { snap(); bond(t, 'spot:' + bj, W, H); refresh(); } });
    const held = S.stk.filter((o) => t.lid && o.bond && o.bond.to === 'stk:' + t.lid).length;
    if (held) out.push({ label: `Let go of the ${held} anchored to it`, act: () => { snap(); S.stk.forEach((o) => { if (o.bond && o.bond.to === 'stk:' + t.lid) delete o.bond; }); refresh(); } });
    return out;
  }
  // what is bonded to each spot, for the Spots map: { j: count }
  function perSpot() { const c = {}; (S.stk || []).forEach((t) => { if (t.bond && t.bond.to.startsWith('spot:')) { const j = +t.bond.to.slice(5); c[j] = (c[j] || 0) + 1; } }); return c; }
  window.ABD_bonds = { apply, dragging, dropped, marks, items, perSpot, nearest, bond, nameOf };
})();
