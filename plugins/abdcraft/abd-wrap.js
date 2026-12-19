/* ABDCraft: clear zones — like text wrap round objects in a document, for art.
   The art behind (border lines, flowing pictures) is always drawn whole; an object's clear zone is a MASK over it: the
   lines fade out in the zone's shape and the object sits on top. Nothing is cut, so moving the object shows the whole art again.
   Zone: Off · Square · Round · Shape (the picture's own outline, grown) · distance in % of the object, px (design DPI), in or mm ·
   Blend (soft edge, % of the distance).
   Who has one: a spot picture moved off its home anchor (the design default, S.wrapDef), any spot picture or placed picture
   given its own (S.wrapPt[j], S.stk[i].wrap). A spot picture at home keeps the border's own treatment (gap, ring…). */
(function () {
  'use strict';
  if (!window.ABD) return;
  const DEF = { sh: 'shape', d: 6, u: '%', soft: 35 };
  const SH = [['none', 'Off', 'No clear zone: the art behind shows under the object'], ['square', 'Square', 'A box round the object'], ['round', 'Round', 'A circle round the object'], ['shape', 'Shape', 'The object’s own outline, grown by the distance']];
  const UN = [['%', '%', 'Per cent of the object’s size: the zone grows and shrinks with it'], ['px', 'px', 'Pixels at the design’s DPI'], ['in', 'in', 'Inches'], ['mm', 'mm', 'Millimetres']];
  const def = () => ({ ...DEF, ...(S.wrapDef || {}) });
  const moved = (j) => !!(S.ptOff && S.ptOff[j]);
  // the zone settings an object uses (null: none)
  function zoneOf(o) {
    if (o.kind === 'spot') { const w = S.wrapPt && S.wrapPt[o.j]; if (w) return w.sh === 'none' ? null : { ...def(), ...w }; return moved(o.j) ? (def().sh === 'none' ? null : def()) : null; }
    if (o.kind === 'flow') { const g = (S.flo && S.flo[ABD_points.fkey(o.c)]) || {}; if (g.wrap) return g.wrap.sh === 'none' ? null : { ...def(), ...g.wrap }; return g.o && def().sh !== 'none' ? def() : null; }
    const t = S.stk[o.i]; return t && t.wrap && t.wrap.sh !== 'none' ? { ...DEF, ...t.wrap } : null;
  }
  const marginOf = (z, sz) => { const d = Math.max(0, +z.d || 0); return z.u === '%' ? sz * d / 100 : z.u === 'in' ? d * IN : z.u === 'mm' ? d / 25.4 * IN : d / (window.docDpi ? docDpi() : 96) * IN; };
  // every object with a zone: { kind, j|i, id, x, y, sz, rot, z, m, f }
  function zones(W, H) {
    const out = [];
    try {
      const P = fitted(() => points(frame(W, H, 0)));
      P.forEach((p, j) => { const id = ptId(j, p); if (!ICONS[id]) return; if (window.ABD_layers && !ABD_layers.can('spots')) return;
        const z = zoneOf({ kind: 'spot', j }); if (!z) return; const q = ptSpot(W, H, j), m = marginOf(z, q.sz);
        out.push({ kind: 'spot', j, id, x: q.x, y: q.y, sz: q.sz, rot: q.rot || 0, z, m, f: m * (+z.soft || 0) / 200 }); });
    } catch (e) { /* engine busy */ }
    if (S.flo && typeof FLOWPOS !== 'undefined' && window.ABD_points) FLOWPOS.forEach((f) => { const g = S.flo[f.key]; if (!g) return; const c = 1000 + f.i, z = zoneOf({ kind: 'flow', c }); if (!z || g.hide) return;
      const q = ABD_points.objPos(W, H, c); if (!q) return; const m = marginOf(z, q.sz); out.push({ kind: 'flow', c, id: f.id, x: q.x, y: q.y, sz: q.sz, rot: q.rot || 0, z, m, f: m * (+z.soft || 0) / 200 }); });
    (S.stk || []).forEach((t, i) => { const z = zoneOf({ kind: 'stk', i }); if (!z || !ICONS[t.id]) return; if (window.ABD_layers && !ABD_layers.can('stk', t)) return;
      const m = marginOf(z, t.size); out.push({ kind: 'stk', i, id: t.id, x: t.fx * W, y: t.fy * H, sz: t.size, rot: t.rot || 0, z, m, f: m * (+z.soft || 0) / 200 }); });
    return out;
  }
  const n2 = (v) => (+v).toFixed(2);
  // the mask: white everywhere, each zone black (soft edged by a blur)
  function mask(W, H) {
    const Z = zones(W, H); if (!Z.length) return null;
    let defs = '', body = '', bodyF = '';
    Z.forEach((o, n) => {
      const r = o.sz / 2, pad = o.m + o.f * 3 + r * 0.5, fid = `abdWz${n}`;
      const box = `x="${n2(o.x - r - pad)}" y="${n2(o.y - r - pad)}" width="${n2(2 * (r + pad))}" height="${n2(2 * (r + pad))}"`;
      if (o.z.sh === 'shape') {
        defs += `<filter id="${fid}" filterUnits="userSpaceOnUse" ${box}><feMorphology in="SourceAlpha" operator="dilate" radius="${n2(Math.max(0.01, o.m))}"/>${o.f > 0.05 ? `<feGaussianBlur stdDeviation="${n2(o.f)}"/>` : ''}</filter>`;
        const el = `<g filter="url(#${fid})">${iconAt(o.id, o.x, o.y, o.sz, o.rot)}</g>`; body += el; if (o.kind !== 'flow') bodyF += el;
      } else {
        if (o.f > 0.05) defs += `<filter id="${fid}" filterUnits="userSpaceOnUse" ${box}><feGaussianBlur stdDeviation="${n2(o.f)}"/></filter>`;
        const flt = o.f > 0.05 ? ` filter="url(#${fid})"` : '';
        const el = o.z.sh === 'square' ? `<rect x="${n2(o.x - r - o.m)}" y="${n2(o.y - r - o.m)}" width="${n2(2 * (r + o.m))}" height="${n2(2 * (r + o.m))}" transform="rotate(${o.rot} ${n2(o.x)} ${n2(o.y)})" fill="#000"${flt}/>`
          : `<circle cx="${n2(o.x)}" cy="${n2(o.y)}" r="${n2(r + o.m)}" fill="#000"${flt}/>`;
        body += el; if (o.kind !== 'flow') bodyF += el;
      }
    });
    return { defs: `<defs>${defs}<mask id="abdWrap" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${body}</mask><mask id="abdWrapF" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${bodyF}</mask></defs>`, Z };
  }

  // ---------------------------------------------------------------- which object the controls change
  function target() {
    if (window.ABD_points && ABD_points.pic >= 0) { const j = ABD_points.pic; return j >= 1000 ? { kind: 'flow', c: j, name: ABD_points.nameOfObj(j) } : { kind: 'spot', j, name: 'Spot picture ' + (typeof LBL !== 'undefined' ? LBL[j] : j) }; }
    if (typeof cur === 'number' && cur >= 0 && S.stk[cur]) return { kind: 'stk', i: cur, name: 'Placed picture ' + (cur + 1) };
    return { kind: 'def', name: 'Moved spot pictures (default)' };
  }
  function getZ(t) {
    if (t.kind === 'def') return def();
    if (t.kind === 'spot') { const w = S.wrapPt && S.wrapPt[t.j]; return w ? { ...def(), ...w } : moved(t.j) ? def() : { ...def(), sh: 'none' }; }
    if (t.kind === 'flow') { const g = (S.flo && S.flo[ABD_points.fkey(t.c)]) || {}; return g.wrap ? { ...def(), ...g.wrap } : g.o ? def() : { ...def(), sh: 'none' }; }
    return { ...DEF, sh: 'none', ...(S.stk[t.i].wrap || {}) };
  }
  function setZ(t, patch) {
    snap(); const z = { ...getZ(t), ...patch };
    if (t.kind === 'def') S.wrapDef = z;
    else if (t.kind === 'spot') { S.wrapPt = S.wrapPt || {}; S.wrapPt[t.j] = z; }
    else if (t.kind === 'flow') { const k = ABD_points.fkey(t.c); if (k) { S.flo = S.flo || {}; S.flo[k] = { ...(S.flo[k] || {}), wrap: z }; } }
    else S.stk[t.i].wrap = z;
    refresh();
  }
  function clearOwn(t) { snap(); if (t.kind === 'flow' && S.flo && S.flo[ABD_points.fkey(t.c)]) delete S.flo[ABD_points.fkey(t.c)].wrap; else if (t.kind === 'spot' && S.wrapPt) delete S.wrapPt[t.j]; else if (t.kind === 'stk') delete S.stk[t.i].wrap; else delete S.wrapDef; refresh(); }

  // ---------------------------------------------------------------- the ribbon control
  const E = (tag, a, ...k) => { const e = document.createElement(tag); for (const n in a || {}) { const v = a[n]; if (v == null) continue; if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n === 'html') e.innerHTML = v; else e.setAttribute(n, v); } e.append(...k.flat()); return e; };
  document.head.append(E('style', {}, `  .abdwz{display:grid;grid-template-columns:auto auto auto;gap:3px 6px;align-items:center;font:11.5px system-ui;padding:0 4px}
    .abdwz .who{grid-column:3;grid-row:1/4;align-self:center;font-weight:600;color:#0e7490;max-width:130px;line-height:1.25;padding-left:8px;border-left:1px solid #e3e6ee}
    .abdwz .seg{display:flex}.abdwz .seg button{font:11px system-ui;padding:2px 6px;border:1px solid #c9cedb;background:#fff;cursor:pointer;margin-left:-1px}
    .abdwz .seg button:first-child{border-radius:5px 0 0 5px;margin-left:0}.abdwz .seg button:last-child{border-radius:0 5px 5px 0}.abdwz .seg button.on{background:#0e7490;color:#fff;border-color:#0e7490}
    .abdwz .mirl{color:inherit;display:flex;align-items:center;gap:3px}.abdwz .nb{font:11px system-ui;padding:2px 8px;border:1px solid #c9cedb;border-radius:5px;background:#fff;cursor:pointer}.abdwz input{width:52px;font:11.5px system-ui;padding:1px 3px}.abdwz select{font:11.5px system-ui}.abdwz label{color:#5b6478}`));
  let ui = null;
  function control() {
    const who = E('div', { class: 'who' }), shp = E('div', { class: 'seg' }), num = E('input', { type: 'number', min: '0', step: 'any', title: 'How far the zone reaches past the object' }),
      un = E('select', { title: 'The distance’s unit' }, UN.map(([v, l, tp]) => E('option', { value: v, title: tp }, l))), soft = E('input', { type: 'number', min: '0', max: '100', step: '5', title: 'Blend: how soft the zone’s edge is (per cent of the distance) — the art fades into the object' });
    const flc = E('input', { type: 'checkbox', onchange: () => { snap(); S.wrapFlow = flc.checked || undefined; refresh(); } }),
      fl = E('label', { class: 'mirl', style: 'display:inline-flex;margin-left:8px', title: 'Fade the flowing pictures too (off: zones fade only the border lines; pictures behind just sit under the object)' }, flc, ' Fade flowing pictures too');
    SH.forEach(([v, l, tp]) => shp.append(E('button', { type: 'button', 'data-v': v, title: tp, onclick: () => setZ(target(), { sh: v }) }, l)));
    num.addEventListener('change', () => setZ(target(), { d: Math.max(0, +num.value || 0) }));
    un.addEventListener('change', () => setZ(target(), { u: un.value }));
    soft.addEventListener('change', () => setZ(target(), { soft: Math.max(0, Math.min(100, +soft.value || 0)) }));
    const box = E('div', { class: 'abdwz', title: 'Clear zone: the art behind fades out round the object, like text wrapping round a picture. Pick a picture on the page to change its own; nothing picked changes the default for moved spot pictures.' },
      E('label', {}, 'Zone'), shp, who, E('label', {}, 'Distance'), E('span', {}, num, ' ', un), E('label', { title: 'Soft edge' }, 'Blend %'), E('span', {}, soft, '  ', fl));
    ui = { who, shp, num, un, soft, flc }; requestAnimationFrame(sync); return box;
  }
  function sync() {
    if (!ui || !ui.who.isConnected) return; const t = target(), z = getZ(t);
    ui.flc.checked = !!S.wrapFlow; ui.who.textContent = 'For: ' + t.name; ui.who.title = ui.who.textContent;
    ui.shp.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === z.sh));
    if (document.activeElement !== ui.num) ui.num.value = z.d; ui.un.value = z.u; if (document.activeElement !== ui.soft) ui.soft.value = z.soft;
  }
  ABD.addCtl('@wrap', control); ABD.onUpdate(sync);

  // ---------------------------------------------------------------- the picked object's size
  const SU = [['%', '%', 'Per cent of its normal size (a spot picture: the size its kind has; a placed picture: the size it came in at)'], ['px', 'px', 'Pixels at the design’s DPI'], ['in', 'in', 'Inches'], ['mm', 'mm', 'Millimetres']];
  let sizeUnit = localStorage.getItem('abdcraft-sizeunit') || '%', sui = null;
  const toU = (d, u) => (u === 'in' ? d / IN : u === 'mm' ? d / IN * 25.4 : d / IN * (window.docDpi ? docDpi() : 96));
  const fromU = (v, u) => (u === 'in' ? v * IN : u === 'mm' ? v / 25.4 * IN : v / (window.docDpi ? docDpi() : 96) * IN);
  function sizeNow(t) {   // { sz (design units, as drawn), base (its 100%) }
    const [W, H] = size();
    if (t.kind === 'spot') { const q = ptSpot(W, H, t.j); return { sz: q.sz, base: q.sz / ptScale(t.j) }; }
    if (t.kind === 'flow') { const q = ABD_points.objPos(W, H, t.c); return q ? { sz: q.sz, base: q.sz / ABD_points.scaleOf(t.c) } : null; }
    if (t.kind === 'stk') return { sz: S.stk[t.i].size, base: STK };
    return null;
  }
  function setSize(t, v) {
    const n = sizeNow(t); if (!n || !(v > 0)) return; const sz = sizeUnit === '%' ? n.base * v / 100 : fromU(v, sizeUnit);
    snap(); if (t.kind === 'spot') ABD_points.setScale(t.j, sz / n.base); else if (t.kind === 'flow') ABD_points.setScale(t.c, sz / n.base); else S.stk[t.i].size = Math.max(4, sz); refresh();
  }
  function setRotT(t, a) { if (t.kind === 'def') return; snap(); if (t.kind === 'spot') ABD_points.setRot(t.j, a); else if (t.kind === 'flow') ABD_points.setRot(t.c, a); else S.stk[t.i].rot = ((a % 360) + 540) % 360 - 180; refresh(); }
  function sizeCtl() {
    const num = E('input', { type: 'number', min: '0', step: 'any', title: 'The picked object’s size (width and height together)' }),
      un = E('select', { title: 'The size’s unit' }, SU.map(([v, l, tp]) => E('option', { value: v, title: tp }, l))),
      norm = E('button', { type: 'button', class: 'nb', title: 'Back to its normal size (100%)', onclick: () => setSize(target(), sizeUnit === '%' ? 100 : toU(sizeNow(target()).base, sizeUnit)) }, '100%'),
      lab = E('div', { class: 'who' });
    num.addEventListener('change', () => setSize(target(), +num.value));
    un.addEventListener('change', () => { sizeUnit = un.value; localStorage.setItem('abdcraft-sizeunit', sizeUnit); syncSize(); });
    const rot = E('input', { type: 'number', step: '1', title: 'Turn, in degrees (0 is its home: straight)' }), rot0 = E('button', { type: 'button', class: 'nb', title: 'Straight again (0°)', onclick: () => setRotT(target(), 0) }, '0°'),
      mir = E('input', { type: 'checkbox', title: 'Mirror changes: moving, sizing or turning a spot picture does the same to its mirror pictures (the symmetry carries on)', onchange: () => ABD_points.setMir(mir.checked) });
    rot.addEventListener('change', () => setRotT(target(), +rot.value || 0));
    const box = E('div', { class: 'abdwz', title: 'Size and turn of the picked picture: type them, or drag its handles on the page (corners: size, snaps to its normal size; the round handle above: turn, snaps to 0° and every 15°)' },
      E('label', {}, 'Size'), E('span', {}, num, ' ', un, ' ', norm), lab, E('label', {}, 'Turn °'), E('span', {}, rot, ' ', rot0), E('label', {}, 'Mirror'), E('label', { class: 'mirl' }, mir, ' changes'));
    sui = { num, un, norm, lab, rot, rot0, mir }; requestAnimationFrame(syncSize); return box;
  }
  function syncSize() {
    if (!sui || !sui.num.isConnected) return; const t = target(), n = sizeNow(t);
    sui.un.value = sizeUnit; [sui.num, sui.norm].forEach((x) => { x.disabled = !n; });
    const rv = t.kind === 'flow' ? (ABD_points.objPos(...size(), t.c) || {}).rot || 0 : t.kind === 'spot' ? ptRot(t.j) : t.kind === 'stk' ? (S.stk[t.i].rot || 0) : null; [sui.rot, sui.rot0].forEach((x) => { x.disabled = rv == null; });
    if (document.activeElement !== sui.rot) sui.rot.value = rv == null ? '' : Math.round(rv * 10) / 10; sui.mir.checked = !!(window.ABD_points && ABD_points.mir);
    sui.lab.textContent = n ? (sizeUnit === '%' ? `${Math.round(toU(n.sz, 'px')).toLocaleString()} px` : `${Math.round(n.sz / n.base * 100)}%`) : 'Pick a picture';
    if (document.activeElement !== sui.num) sui.num.value = !n ? '' : sizeUnit === '%' ? +(n.sz / n.base * 100).toFixed(1) : +toU(n.sz, sizeUnit).toFixed(sizeUnit === 'px' ? 0 : 3);
  }
  ABD.addCtl('@size', sizeCtl); ABD.onUpdate(syncSize);
  ABD.addTab('object', 'Object', [['Size & turn', ['@size']], ['Clear zone', ['@wrap']]], 'points');

  // right-click menus: a zone for the picture under the pointer
  window.ABD_wrapItems = (t) => {
    const z = getZ(t), own = t.kind === 'flow' ? !!(S.flo && S.flo[ABD_points.fkey(t.c)] && S.flo[ABD_points.fkey(t.c)].wrap) : t.kind === 'spot' ? !!(S.wrapPt && S.wrapPt[t.j]) : t.kind === 'stk' ? !!S.stk[t.i].wrap : !!S.wrapDef;
    const ord = window.ABD_orderItems ? ABD_orderItems(t) : [], off = z.sh === 'none', bl = +z.soft || 0, d = +z.d || 0;
    return [...ord, { head: 'Clear zone and fade' + (off ? ' (off: pick a zone to start)' : '') }, ...SH.map(([v, l]) => ({ label: (z.sh === v ? '✓ ' : '') + l, act: () => setZ(t, { sh: v }) })),
      { label: 'Room around it: ' + [0, 3, 6, 12, 25].map((n) => (z.u === '%' && d === n ? '[' + n + '%]' : n + '%')).join(' · ') + '  (click for the next)', dis: off,
        act: () => { const L = [0, 3, 6, 12, 25], k = L.indexOf(z.u === '%' ? d : -1); setZ(t, { d: L[(k + 1) % L.length], u: '%' }); } },
      { label: 'Fade (blend): ' + [0, 20, 35, 60, 100].map((n) => (bl === n ? '[' + n + '%]' : n + '%')).join(' · ') + '  (click for the next)', dis: off,
        act: () => { const L = [0, 20, 35, 60, 100], k = L.indexOf(bl); setZ(t, { soft: L[(k + 1) % L.length] }); } },
      { label: (S.wrapFlow ? '✓ ' : '') + 'Fade flowing pictures too (whole page)', act: () => { snap(); S.wrapFlow = !S.wrapFlow; refresh(); } },
      { label: 'Zone back to the default', dis: !own, act: () => clearOwn(t) }];
  };
  // on screen: the picked object's zone outline (square and round; a shape shows by its effect)
  const prev = window.ABD_overlay;
  window.ABD_overlay = (W, H) => {
    let o = prev ? prev(W, H) : ''; const t = target(); if (t.kind === 'def') return o;
    const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k;
    zones(W, H).filter((z) => (t.kind === 'spot' ? z.kind === 'spot' && z.j === t.j : t.kind === 'flow' ? z.kind === 'flow' && z.c === t.c : z.kind === 'stk' && z.i === t.i)).forEach((z) => {
      const r = z.sz / 2 + z.m, c = '#0891b2', ds = `stroke-dasharray="${5 * u} ${3 * u}"`;
      if (z.z.sh === 'square') o += `<rect x="${z.x - r}" y="${z.y - r}" width="${2 * r}" height="${2 * r}" transform="rotate(${z.rot} ${z.x} ${z.y})" fill="none" stroke="${c}" stroke-width="${u}" ${ds}/>`;
      else if (z.z.sh === 'round') o += `<circle cx="${z.x}" cy="${z.y}" r="${r}" fill="none" stroke="${c}" stroke-width="${u}" ${ds}/>`;
    });
    return o;
  };
  window.ABD_wrap = { mask, zones, target };
})();
