// ABDCraft guides, measurements and the Info panel (after PressCraft's measurement overlay, for every object we use):
// · margins: the printer margin, the room line, and for the border on each side (top, bottom, left, right) its CENTRE line,
//   with a band in its own colour showing how far the border reaches either side of that centre line, all measured;
// · objects (spot pictures, placed pictures, text): each one's box, centre anchor and 9 anchor points; the one picked
//   (or under the pointer) gets its gaps to the page edges and to the margin drawn and measured;
// · the Info panel (like Photoshop's): pointer, the object's anchors and gaps, the border band per side; copy as text.
// On screen only: never saved or printed.
(() => {
  'use strict';
  const KEY = 'abdcraft-measure';
  let M = { on: true, guides: true, objs: true, band: true };
  try { Object.assign(M, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* defaults */ }
  const keepM = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch { /* full */ } };
  const U = () => window.ABD_units;
  // a length (design units) in the chosen unit; inch fractions to the nearest 1/16
  function fmt(d) {
    const u = U(), inches = d / IN;
    if (window.ABD_view && ABD_view.unit === 'infrac') { const s = inches < 0 ? '−' : '', a = Math.abs(inches), w = Math.floor(a + 1e-9), n = Math.round((a - w) * 16);
      if (n === 16) return `${s}${w + 1}″`; if (!n) return `${s}${w}″`; let nu = n, de = 16; while (nu % 2 === 0) { nu /= 2; de /= 2; } return `${s}${w ? w + ' ' : ''}${nu}/${de}″`; }
    return `${(+u.to(inches).toFixed(u.dec)).toLocaleString()} ${u.short}`;
  }
  const pxOf = (d) => Math.round(d / IN * docDpi());

  // ---- every object on the page: {kind, name, x, y, w, h} in design units
  function objects(W, H) {
    const out = [];
    try {
      points(frame(W, H, 0)).forEach((p, j) => { if (!ICONS[ptId(j, p)]) return; const q = ptSpot(W, H, j), s = q.sz;   // ptSpot runs fitted itself: sizes as drawn
        out.push({ kind: 'spot', j, name: `Spot ${ptName(j)}`, x: q.x - s / 2, y: q.y - s / 2, w: s, h: s }); });
    } catch { /* engine busy */ }
    (S.stk || []).forEach((t, i) => out.push({ kind: 'stk', i, name: `Placed picture ${i + 1}`, x: t.fx * W - t.size / 2, y: t.fy * H - t.size / 2, w: t.size, h: t.size }));
    if (window.ABD_text) ABD_text.boxes(W, H).forEach((b, i) => out.push({ kind: 'txt', i, name: `Text ${i + 1}: “${String(S.txt[i].text).split('\n')[0].slice(0, 24)}”`, ...b }));
    return out;
  }
  function ptName(j) { const P = points(frame(1000, 1300, 0)); let c = 0, m = 0, o = 0, n = ''; P.forEach((p, i) => { if (p.k === 'c') c++; else if (p.k === 'm') m++; else o++; if (i === j) n = p.k === 'c' ? 'C' + c : p.k === 'm' ? 'M' + m : 'O' + o; }); return n; }
  const ANCH = [['TL', 0, 0], ['T', 0.5, 0], ['TR', 1, 0], ['L', 0, 0.5], ['C', 0.5, 0.5], ['R', 1, 0.5], ['BL', 0, 1], ['B', 0.5, 1], ['BR', 1, 1]];
  const ANAME = { TL: 'Top left', T: 'Top middle', TR: 'Top right', L: 'Left middle', C: 'Centre', R: 'Right middle', BL: 'Bottom left', B: 'Bottom middle', BR: 'Bottom right' };

  // ---- the border band on each side: its outer and inner reach and the centre line between (design units from that edge)
  function band(W, H) {
    try { return fitted(() => { const r = reach(), line = S.margin * IN + SHIFT, o = line - r.out, i = line + r.inn; return { outer: o, inner: i, centre: (o + i) / 2, width: i - o }; }); } catch { return null; }
  }

  // the picked object, or the one under the pointer
  let hover = null, ptr = null;
  function focusObj(W, H, list) {
    const pp = window.ABD_points && ABD_points.picked && ABD_points.pickedPos(W, H);   // a point of the outline (abd-points.js)
    if (pp) return { kind: 'pt', name: pp.name, x: pp.x, y: pp.y, w: 0, h: 0 };
    if (window.ABD_points && ABD_points.pic >= 0) { const sp = list.find((o) => o.kind === 'spot' && o.j === ABD_points.pic); if (sp) return sp; }
    if (window.ABD_text && ABD_text.picked >= 0) return list.find((o) => o.kind === 'txt' && o.i === ABD_text.picked);
    if (typeof cur === 'number' && cur >= 0) return list.find((o) => o.kind === 'stk' && o.i === cur);
    return hover ? list.find((o) => o.kind === hover.kind && (o.i === hover.i && o.j === hover.j)) : null;
  }

  // ---- drawn over the page (index.html calls this after its own marks)
  window.ABD_overlay = (W, H) => {
    const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k, fs = 10.5 * u;
    // with the guides off, a picked object (or point) still shows where it sits against the page edges
    if (!M.on) { const pk = (window.ABD_points && (ABD_points.picked || ABD_points.pic >= 0)) || (window.ABD_text && ABD_text.picked >= 0) || (typeof cur === 'number' && cur >= 0); if (!pk) return ''; const f = focusObj(W, H, objects(W, H)); return f ? focusMarks(W, H, f, u, fs) : ''; }
    const lbl = (x, y, t, col, anchor = 'middle') => `<text x="${x}" y="${y}" font-size="${fs}" font-family="system-ui,sans-serif" font-weight="700" text-anchor="${anchor}" fill="${col}" stroke="#fff" stroke-width="${fs * 0.32}" paint-order="stroke">${t}</text>`;
    const ln = (x1, y1, x2, y2, col, dash = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${u}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    let o = '';
    if (M.guides) {
      const m = S.margin * IN;
      // the printer margin, and the page's own centre lines
      o += `<rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="#0e7490" stroke-width="${u}" stroke-dasharray="${6 * u} ${3 * u}"/>`;
      o += ln(W / 2, 0, W / 2, H, '#94a3b8', `${2 * u} ${4 * u}`) + ln(0, H / 2, W, H / 2, '#94a3b8', `${2 * u} ${4 * u}`);
      o += lbl(m + 4 * u, H * 0.3, `margin ${fmt(m)}`, '#0e7490', 'start');
      const b = M.band && band(W, H);
      if (b) {
        // the band (amber) between the border's outer and inner reach, each side; its centre line (magenta) on top, bottom, left, right
        const { outer: a, inner: i, centre: c } = b;
        // lines only (no fill): amber, or red as a redline
        const bc = M.red ? '#dc2626' : '#d97706';
        o += `<rect x="${a}" y="${a}" width="${W - 2 * a}" height="${H - 2 * a}" fill="none" stroke="${bc}" stroke-width="${1.2 * u}" stroke-dasharray="${5 * u} ${3 * u}"/>`;
        o += `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" fill="none" stroke="${bc}" stroke-width="${1.2 * u}" stroke-dasharray="${5 * u} ${3 * u}"/>`;
        o += `<rect x="${c}" y="${c}" width="${W - 2 * c}" height="${H - 2 * c}" fill="none" stroke="#db2777" stroke-width="${1.4 * u}" stroke-dasharray="${10 * u} ${3 * u} ${2 * u} ${3 * u}"/>`;
        // measured at the middle of each side: edge → outer reach → centre line → inner reach
        const tick = (x1, y1, x2, y2, t, tx, ty, an, col) => ln(x1, y1, x2, y2, col) + lbl(tx, ty, t, col, an);
        const mx = W * 0.62, my = H * 0.62, L = 2 * u;
        o += tick(mx, 0, mx, a, fmt(a), mx + 4 * u, a / 2 + 3 * u, 'start', '#0e7490');
        o += tick(mx - 8 * u, a, mx - 8 * u, i, `band ${fmt(i - a)}`, mx - 12 * u, (a + i) / 2 + 3 * u, 'end', M.red ? '#b91c1c' : '#b45309');
        o += lbl(mx + 4 * u, c + 3 * u, `centre ${fmt(c)}`, '#db2777', 'start');
        o += tick(0, my, a, my, fmt(a), L, my - 5 * u, 'start', '#0e7490');
        o += tick(a, my + 8 * u, i, my + 8 * u, `band ${fmt(i - a)}`, Math.max(L, a), my + 20 * u, 'start', M.red ? '#b91c1c' : '#b45309');
        o += lbl(c + 3 * u, my - 16 * u, `centre ${fmt(c)}`, '#db2777', 'start');
      }
    }
    if (M.objs) {
      const list = objects(W, H), f = focusObj(W, H, list);
      const col = { spot: '#db2777', stk: '#8e4ec6', txt: '#2453c7' };
      list.forEach((b) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, cs = Math.min(b.w, b.h) * 0.14, cc = col[b.kind];
        o += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="${cc}" stroke-opacity=".55" stroke-width="${u}" stroke-dasharray="${2 * u} ${2 * u}"/>`;
        o += `<path d="M${cx - cs} ${cy}H${cx + cs}M${cx} ${cy - cs}V${cy + cs}" stroke="${cc}" stroke-width="${u}"/>`; });
      if (f) o += focusMarks(W, H, f, u, fs);
    }
    return o;
  };
  // the picked object's 9 anchors, its distance to each page edge and its size
  function focusMarks(W, H, f, u, fs) {
    const lbl = (x, y, t, col, anchor = 'middle') => `<text x="${x}" y="${y}" font-size="${fs}" font-family="system-ui,sans-serif" font-weight="700" text-anchor="${anchor}" fill="${col}" stroke="#fff" stroke-width="${fs * 0.32}" paint-order="stroke">${t}</text>`;
    const ln = (x1, y1, x2, y2, col, dash = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${u}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    let o = '';
    {
      {
        const cx = f.x + f.w / 2, cy = f.y + f.h / 2, m = S.margin * IN, c = '#c2410c';
        ANCH.forEach(([, ax, ay]) => { const x = f.x + f.w * ax, y = f.y + f.h * ay, s = 3 * u;
          o += `<rect x="${x - s}" y="${y - s}" width="${2 * s}" height="${2 * s}" fill="${ax === 0.5 && ay === 0.5 ? c : '#fff'}" stroke="${c}" stroke-width="${u}"/>`; });
        o += ln(0, cy, f.x, cy, c, `${4 * u} ${2 * u}`) + lbl(f.x / 2, cy - 5 * u, fmt(f.x), c);
        o += ln(f.x + f.w, cy, W, cy, c, `${4 * u} ${2 * u}`) + lbl((f.x + f.w + W) / 2, cy - 5 * u, fmt(W - f.x - f.w), c);
        o += ln(cx, 0, cx, f.y, c, `${4 * u} ${2 * u}`) + lbl(cx + 5 * u, f.y / 2, fmt(f.y), c, 'start');
        o += ln(cx, f.y + f.h, cx, H, c, `${4 * u} ${2 * u}`) + lbl(cx + 5 * u, (f.y + f.h + H) / 2, fmt(H - f.y - f.h), c, 'start');
        if (f.w || f.h) o += lbl(cx, f.y + f.h + 14 * u, `${fmt(f.w)} × ${fmt(f.h)}`, c);
        void m;
      }
    }
    return o;
  }

  // ---- the Info panel: tabbed like Border settings — Anchor points, Object, Page, Show (simple on/off switches)
  const box = $('#p-info');
  const E = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) { const v = a[n]; if (v == null) continue; if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else e.setAttribute(n, v); } e.append(...k.flat().filter((x) => x != null)); return e; };
  document.head.append(E('style', {}, `#p-info{font:12px system-ui;padding:0 8px 6px}#p-info>.tabs{margin-top:6px;flex-wrap:nowrap}#p-info>.tabs .tab{white-space:nowrap;padding:5px 7px}#p-info>.tabbox{padding:6px 8px}
    #p-info .ihd{margin:6px 0 3px;font:700 10.5px system-ui;text-transform:uppercase;letter-spacing:.05em;color:#0e7490;display:flex;gap:6px}#p-info .ihd i{font-style:normal;flex:1}
    #p-info table{border-collapse:collapse;width:100%}#p-info td{padding:1px 3px;border-bottom:1px solid #eef0f4;white-space:nowrap}#p-info td:first-child{color:#5b6478}#p-info td+td{text-align:right;font-variant-numeric:tabular-nums}
    #p-info .px{color:#8a93a5;font-size:10.5px}#p-info .none{color:#8a93a5;font-style:italic;padding:2px 0}#p-info .cp{font:11px system-ui;padding:1px 8px;border:1px solid #c9cedb;border-radius:5px;background:#fff;cursor:pointer;margin-top:6px}
    #p-info .sw{display:flex;align-items:center;gap:8px;padding:5px 2px;border-bottom:1px solid #eef0f4;cursor:pointer;user-select:none}#p-info .sw span{flex:1}
    #p-info .sw b{flex:none;width:30px;height:16px;border-radius:9px;background:#c9cedb;position:relative;transition:background .15s}#p-info .sw b::after{content:'';position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:left .15s}
    #p-info .sw.on b{background:#0891b2}#p-info .sw.on b::after{left:16px}#p-info .sw small{color:#8a93a5;font-size:10.5px;display:block}
    #p-info #anchors{border:0;padding:0;margin:0}#p-info #anchors>.hd>.tabs{margin-top:0}#p-info #anchors .tab{white-space:nowrap;padding:4px 6px}`));
  const ITABS = [['anchors', 'Anchor points', 'The 16 spots, flowing along and placed pictures'], ['obj', 'Object', 'The picked object (or the one under the pointer): size, anchors, gaps'],
    ['page', 'Page', 'The pointer, the margins and the border band'], ['show', 'Show', 'What is shown on the page: simple on/off']];
  if (!ITABS.some((t) => t[0] === M.tab)) M.tab = 'anchors';
  const tabs = E('div', { class: 'tabs', role: 'tablist' }), tbox = E('div', { class: 'tabbox' }), pane = {};
  ITABS.forEach(([k, l, tip]) => { tabs.append(E('button', { type: 'button', class: 'tab', 'data-it': k, title: tip, onclick: () => setITab(k) }, l)); pane[k] = E('div', { class: 'pane' }); tbox.append(pane[k]); });
  const anc = $('#anchors'); if (anc) pane.anchors.append(anc);   // the Anchor points (moved here, not copied)
  if (box) box.replaceChildren(tabs, tbox);
  function setITab(k) { M.tab = k; keepM(); tabs.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.it === k))); Object.entries(pane).forEach(([n, d]) => d.classList.toggle('on', n === k)); paint(); }
  window.ABD_infoTab = (k) => setITab(k);
  // the Show tab: simple switches
  const SW = [['on', 'Guides & measurements', 'Everything below, on the page (never printed)'], ['guides', 'Margins', 'The printer margin and the page’s centre lines'],
    ['band', 'Border band', 'The border’s centre line on each side and lines where it reaches either side'], ['red', 'Redline', 'The band’s lines in red'], ['objs', 'Objects', 'Each object’s box and centre; the picked one’s anchors and gaps']];
  function paintShow() { pane.show.replaceChildren(...SW.map(([key, l, tip]) => E('div', { class: 'sw' + (M[key] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!M[key]), tabindex: '0', title: tip,
    onclick: () => { M[key] = !M[key]; keepM(); draw(); paint(); }, onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.currentTarget.click(); } } }, E('span', {}, l, E('small', {}, tip)), E('b')))); }
  const rows = (list) => E('table', {}, list.map(([k, v, p]) => E('tr', {}, E('td', {}, k), E('td', {}, v, p != null ? E('span', { class: 'px' }, ` · ${p} px`) : null))));
  const copyBtn = (get) => E('button', { type: 'button', class: 'cp', title: 'Copy this as text', onclick: async (e) => { try { await navigator.clipboard.writeText(get()); e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1200); } catch { e.target.textContent = 'Blocked'; } } }, 'Copy');
  let lastText = '';
  function paint() {
    if (!box) return;
    if (M.tab === 'show') { paintShow(); return; }
    if (M.tab === 'anchors') return;
    const [W, H] = size(), m = S.margin * IN;
    if (M.tab === 'obj') {
      const list = objects(W, H), f = focusObj(W, H, list);
      if (!f) { pane.obj.replaceChildren(E('div', { class: 'none' }, 'Pick a picture or text, or point at one.')); lastText = ''; return; }
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
      const r = [['Size W × H', `${fmt(f.w)} × ${fmt(f.h)}`], ['Centre anchor', `${fmt(cx)}, ${fmt(cy)}`, `${pxOf(cx)}, ${pxOf(cy)}`],
        ['Gap to page L / R', `${fmt(f.x)} / ${fmt(W - f.x - f.w)}`], ['Gap to page T / B', `${fmt(f.y)} / ${fmt(H - f.y - f.h)}`],
        ['Gap to margin L / R', `${fmt(f.x - m)} / ${fmt(W - m - f.x - f.w)}`], ['Gap to margin T / B', `${fmt(f.y - m)} / ${fmt(H - m - f.y - f.h)}`]];
      const ar = ANCH.map(([n, ax, ay]) => [E('abbr', { title: ANAME[n] }, n), `${fmt(f.x + f.w * ax)}, ${fmt(f.y + f.h * ay)}`]);
      lastText = [f.name, ...r.map((x) => `${x[0]}: ${x[1]}`), ...ANCH.map(([n, ax, ay]) => `${ANAME[n]}: ${fmt(f.x + f.w * ax)}, ${fmt(f.y + f.h * ay)}`)].join('\n');
      pane.obj.replaceChildren(E('div', { class: 'ihd' }, E('i', {}, f.name)), rows(r), E('div', { class: 'ihd' }, E('i', {}, 'Anchor points')), rows(ar), copyBtn(() => lastText));
      return;
    }
    // page: pointer, margins, band
    const b = band(W, H), parts = [E('div', { class: 'ihd' }, E('i', {}, 'Pointer'), E('span', { class: 'px', title: 'The design’s resolution' }, `${docDpi()} DPI`))];
    parts.push(ptr ? rows([['X', fmt(ptr.x), pxOf(ptr.x)], ['Y', fmt(ptr.y), pxOf(ptr.y)]]) : E('div', { class: 'none' }, 'Move over the page.'));
    const br = [['Printer margin', fmt(m), pxOf(m)]];
    if (S.use !== 'free') br.push(['Room for the border', fmt(S.room * IN)]);
    if (b) br.push(['Border reaches from', fmt(b.outer), pxOf(b.outer)], ['Border centre line', fmt(b.centre), pxOf(b.centre)], ['Border reaches to', fmt(b.inner), pxOf(b.inner)],
      ['Band width', fmt(b.width), pxOf(b.width)], ['Either side of centre', fmt(b.width / 2)], ['Outer reach to margin', fmt(b.outer - m)]);
    parts.push(E('div', { class: 'ihd' }, E('i', {}, 'Margins and border band (each side)')), rows(br), copyBtn(() => br.map((x) => `${x[0]}: ${x[1]}`).join('\n')));
    pane.page.replaceChildren(...parts);
  }
  setITab(M.tab);

  // follow the pointer (what is under it) and every redraw
  let rq = 0; const soon = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; paint(); }); };
  $('#paper').addEventListener('pointermove', (e) => {
    const p = toPage(e); ptr = { x: p.x, y: p.y };
    const list = objects(p.W, p.H); let h = null;
    for (let n = list.length - 1; n >= 0; n--) { const b = list[n]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { h = b; break; } }
    const same2 = (a, c) => (!a && !c) || (a && c && a.kind === c.kind && a.i === c.i && a.j === c.j);
    if (!same2(h, hover)) { hover = h; if (M.on && M.objs) draw(); }
    soon();
  });
  $('#paper').addEventListener('pointerleave', () => { ptr = null; if (hover) { hover = null; if (M.on) draw(); } soon(); });
  if (window.ABD) ABD.onUpdate(soon);
  const was = window.ABD_after; window.ABD_after = () => { if (was) was(); soon(); };

  // commands: a View toggle and ribbon buttons
  if (window.ABD) {
    ABD.icons.ruler = 'M3 17l14-14 4 4-14 14zM7 13l2 2M10 10l2 2M13 7l2 2';
    ABD.icons.info = 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.5';
    ABD.addCmd('m.show', { l: 'Guides & measurements', i: 'ruler', key: 'Ctrl+;', tip: 'Margins, the border’s centre lines and band, and every object’s anchors and gaps (on screen only)', run: () => { M.on = !M.on; keepM(); draw(); paint(); }, on: () => M.on });
    ABD.addCmd('m.band', { l: 'Border band', i: 'ruler', tip: 'The border’s centre line on each side and how far it reaches either side', run: () => { M.band = !M.band; keepM(); draw(); paint(); }, on: () => M.band });
    ABD.addCmd('pn.info', { l: 'Info', i: 'info', tip: 'The Info panel: pointer, anchors, gaps, margins', run: () => window.ABD_panels && ABD_panels.open('info', true) });
    ABD.addTab('measure', 'Measure', [['Show', ['m.show:big', 'm.band']], ['Panels', ['pn.info:big', 'pn.anchors']]], 'page');
    ABD.addMenuItem('View', 'm.show', 0); ABD.addMenuItem('View', 'pn.info', 1);
    addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === ';') { e.preventDefault(); ABD.run('m.show'); } });
  }
  window.ABD_measure = { objects: () => { const [W, H] = size(); return objects(W, H); }, band: () => { const [W, H] = size(); return band(W, H); }, text: () => lastText, state: M };
  paint(); draw();
})();
