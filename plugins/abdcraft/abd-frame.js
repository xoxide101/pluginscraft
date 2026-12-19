/* ABDCraft – Settings › Frame: how the border sits on the page.
   The border's band runs from its OUTER EDGE (max out: the distance from the page edge) to its INNER EDGE (max in = outer + width),
   with its CENTRE LINE in between (0 = the middle of the band). Each side can sit further out or in on its own, and the corners
   follow the two sides they join. All adjust sliders are zero-centred: 0 = HOME, − in (toward the page middle), + out (toward the edge). */
(function () {
  'use strict';
  if (typeof OTABS === 'undefined' || typeof PANES === 'undefined' || !window.ABD_pieces) return;
  const SIDES = [['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']];
  const P = () => ABD_pieces.set, R = () => ABD_pieces.room(), band = () => R().mi - R().mo;
  const dpi = () => (typeof window.docDpi === 'function' ? window.docDpi() : S.dpi || 300);
  const pxOf = (u) => Math.round((u / IN) * dpi()).toLocaleString();   // design units → pixels at the design's DPI
  const U = () => window.ABD_units || { short: 'in', dec: 3, to: (x) => x, from: (x) => x };
  const inU = (inches) => +U().to(inches).toFixed(U().dec) + ' ' + U().short;
  const both = (u) => (U().short === 'px' ? pxOf(u) + ' px' : inU(u / IN) + ' · ' + pxOf(u) + ' px');   // no 'px · px' when the units are pixels
  let lock = true, host = null;

  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  // a zero-centred slider (double-click: 0) with a readout
  function zs(label, tip, get, set, read) {
    const out = E('span', { class: 'frv' }), r = E('input', { type: 'range', min: -100, max: 100, step: 1, value: get(), title: tip + ' (double-click: back to 0)' });
    const show = () => { out.textContent = read(+r.value); };
    r.oninput = () => { set(+r.value, false); show(); paint(); }; r.onchange = () => set(+r.value, true); r.ondblclick = () => { r.value = 0; set(0, true); show(); paint(); };
    show(); return E('div', { class: 'frrow', title: tip }, E('span', {}, label), r, out);
  }
  // a measured length (outer edge, width): slider + a box in the chosen units
  function len(label, tip, key, min, max) {
    const box = E('input', { type: 'number', class: 'lenbox', step: 'any', title: 'Type it in ' + (U().name || U().short) }), r = E('input', { type: 'range', min, max, step: 0.01, value: S[key], title: tip });
    const show = () => { box.value = +U().to(S[key]).toFixed(U().dec); };
    r.onpointerdown = snap; r.onkeydown = snap; r.oninput = () => { S[key] = +r.value; show(); draw(); paint(); }; r.onchange = () => ABD.update();
    box.onfocus = () => snap(); box.onchange = () => { const v = U().from(+box.value); if (!isFinite(v)) return; S[key] = Math.max(min, Math.min(max, +v.toFixed(4))); r.value = S[key]; show(); draw(); paint(); ABD.update(); };
    show(); return E('div', { class: 'frrow', title: tip }, E('span', {}, label + ' (' + U().short + ')'), r, box);
  }
  // the centre line of every part together (corner ends, bends, segments); the Pieces ribbon still sets them one by one
  const cOf = () => { const p = P(); return [p.ends.c, p.bend.c, p.seg.c]; };
  const setC = (v, fin) => ABD_pieces.change((p) => { p.ends = { ...p.ends, c: v }; p.bend = { ...p.bend, c: v }; p.seg = { ...p.seg, c: v }; }, fin);
  const sideOf = (sd) => (P().sides || {})[sd] || 0;
  const setSide = (sd, v, fin) => { ABD_pieces.change((p) => { const o = { ...(p.sides || {}) }; (lock ? SIDES.map((x) => x[0]) : [sd]).forEach((k) => { if (v) o[k] = v; else delete o[k]; }); p.sides = o; }, fin); if (lock) syncSides(sd, v); };
  const syncSides = (from, v) => host && host.querySelectorAll('input[data-side]').forEach((i) => { if (i.dataset.side !== from) { i.value = v; i.dispatchEvent(new Event('show')); } });

  // the picture: the page's top-left corner, its edge, the band's outer edge, centre line and inner edge, with their distances
  function diagram() {
    const r = R(), b = band(), p = P(), cd = ABD_pieces.levels(p.seg, r).c, ot = sideOf('top') / 100 * b, ol = sideOf('left') / 100 * b;
    const span = Math.max(r.mi + b * 0.9, 40), k = 150 / span, X = (v) => 26 + v * k, Y = (v) => 18 + v * k, W = 300, H = 18 + span * k + 10;
    const hl = (v, c, d, w) => `<line x1="${X(v - ol)}" y1="${Y(v - ot)}" x2="${W}" y2="${Y(v - ot)}" stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/><line x1="${X(v - ol)}" y1="${Y(v - ot)}" x2="${X(v - ol)}" y2="${H}" stroke="${c}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
    const lab = (v, t, c) => `<text x="${W - 4}" y="${Y(v - ot) - 3}" text-anchor="end" font-size="9.5" fill="${c}">${t}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;background:#fafbfc;border:1px solid #e2e6ee;border-radius:6px">
      <rect x="${X(r.mo - ol)}" y="${Y(r.mo - ot)}" width="${W}" height="${H}" fill="#ede9fe" opacity=".55"/><rect x="${X(r.mi - ol)}" y="${Y(r.mi - ot)}" width="${W}" height="${H}" fill="#fff"/>
      <line x1="${X(0)}" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" stroke="#1d2330" stroke-width="1.6"/><line x1="${X(0)}" y1="${Y(0)}" x2="${X(0)}" y2="${H}" stroke="#1d2330" stroke-width="1.6"/>
      <text x="${X(0) + 3}" y="${Y(0) - 4}" font-size="9.5" fill="#1d2330">Page edge</text>
      ${hl(r.mo, '#ea580c', '5 3', 1.2)}${hl(cd, '#6d28d9', '', 1.8)}${hl(r.mi, '#10b981', '5 3', 1.2)}
      ${lab(r.mo, 'Outer edge ' + both(r.mo - ot), '#c2410c')}${lab(cd, 'Centre ' + both(cd - ot), '#6d28d9')}${lab(r.mi, 'Inner edge ' + both(r.mi - ot), '#047857')}
      <text x="${X(r.mo - ol) + 3}" y="${H - 4}" font-size="9" fill="#6b7385">top ${sideOf('top') > 0 ? '+' : ''}${sideOf('top')} %, left ${sideOf('left') > 0 ? '+' : ''}${sideOf('left')} %</text></svg>`;
  }
  let pic = null; const paint = () => { if (pic) pic.innerHTML = diagram(); };

  function pane() {
    const p = P(), c = cOf(), mixed = c.some((v) => v !== c[0]);
    host = E('div', { class: 'frpane' });
    pic = E('div', { style: 'margin:2px 0 6px' }); paint();
    const sides = SIDES.map(([sd, nm]) => { const row = zs(nm, nm + ' side: + further out (toward the page edge), − further in. In % of the band', () => sideOf(sd), (v, fin) => setSide(sd, v, fin), (v) => (v > 0 ? '+' : '') + v + ' % · ' + pxOf(v / 100 * band()) + ' px');
      const r = row.querySelector('input'); r.dataset.side = sd; r.addEventListener('show', () => { r.nextElementSibling.textContent = (r.value > 0 ? '+' : '') + r.value + ' % · ' + pxOf(r.value / 100 * band()) + ' px'; }); return row; });
    host.append(
      E('style', {}, `.frpane{font:12px system-ui;color:#1d2330}.frpane .frrow{display:grid;grid-template-columns:96px 1fr 92px;gap:6px;align-items:center;margin:3px 0}.frpane .frrow input[type=range]{width:100%}.frpane .frv{font-size:11px;color:#4b5366;white-space:nowrap}.frpane .lenbox{width:70px}.frpane .frbtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.frpane button{font:11.5px system-ui;border:1px solid #c9cfdb;background:#fff;border-radius:5px;padding:3px 8px;cursor:pointer}`),
      E('div', { class: 'sub' }, 'The border on the page'), pic,
      len('Outer edge', 'Outer edge (max out): how far the border starts from the page edge', 'margin', 0.05, 2),
      len('Width', 'The band’s width: from the outer edge to the inner edge (the room the border has)', 'room', 0.1, 2),
      zs('Centre line', 'Where the border’s centre line sits in the band: 0 = the middle, + toward the outer edge, − toward the inner edge' + (mixed ? '. The parts have different centres now: moving this sets them all' : ''), () => (mixed ? 0 : c[0]), setC, (v) => (mixed && v === 0 ? 'mixed' : (v > 0 ? '+' : '') + v)),
      E('div', { class: 'sub' }, 'Each side'),
      E('label', { title: 'Same on all sides: moving one side moves all four (keeps the border centred on the page)', style: 'display:flex;gap:5px;align-items:center;margin:2px 0' }, E('input', { type: 'checkbox', checked: lock, style: 'margin:0', onchange: (e) => { lock = e.target.checked; } }), 'Same on all sides'),
      ...sides,
      E('label', { title: 'Show the outer edge, centre and inner edge of every piece on the page (screen only, never printed)', style: 'display:flex;gap:5px;align-items:center;margin:6px 0 2px' }, E('input', { type: 'checkbox', checked: ABD_pieces.shown, style: 'margin:0', onchange: (e) => ABD_pieces.show(e.target.checked) }), 'Show the edges and centre on the page'),
      E('div', { class: 'frbtns' },
        E('button', { title: 'Centre line and every side back to HOME (0). The outer edge and width stay as they are', onclick: () => { ABD_pieces.change((q) => { q.ends = { ...q.ends, c: 0 }; q.bend = { ...q.bend, c: 0 }; q.seg = { ...q.seg, c: 0 }; delete q.sides; }, true); } }, 'Back to HOME'),
        E('button', { title: 'Every piece’s own centre (set in Pictures › Segments) back to the same as the others', onclick: () => ABD_pieces.change((q) => { delete q.own; }, true) }, 'Clear pieces’ own centres')),
      E('div', { class: 'tiny' }, 'These place the border style (corners and segments). The corners follow the two sides they join; the segments meet in a mitre at the page corners. One piece only: pick it in Pictures › Segments.'));
    return host;
  }
  OTABS.splice(1, 0, ['frame', 'Frame']); PANES.frame = () => [pane()];
  ABD.onUpdate(paint);
  ABD.addCmd && ABD.addCmd('b.frame', { l: 'Frame on the page', i: 'border', tip: 'Settings › Frame: the border’s outer edge, centre line, inner edge and each side, against the page', run: () => { if (window.ABD_panels) ABD_panels.open('border'); if (typeof setOptTab === 'function') setOptTab('frame'); } });
})();
