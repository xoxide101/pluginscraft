/* ABDCraft · abd-maker: the INTERNAL maker for your own corners and segments (the Segments home › ＋ Make one, or ✎ on one of yours).
   A piece is made to join: the canvas shows the piece's 7 levels and its PORTS (outer connector, centre, inner connector at both
   ends), and points snap to them. Points are kept against the levels (abd-styles: v = +1 max out … −1 max in), so on the page
   they follow every level you move and every join.
   Segment: one repeat unit (u 0…1 along it), laid along the piece as many times as fit.
   Corner: the ornament at the bend (x, y across the two legs' levels; the page edges are top and left), plus a leg pattern.
   Tools: Select (move a shape, drag its points), Line, Curve, Dot, Picture. Mirror across the centre / the ends (or the legs). */
(function () {
  'use strict';
  if (!window.ABD) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  const NS = 'http://www.w3.org/2000/svg', LV = { mo: 'Max out', o: 'Outer', oc: 'Outer connector', c: 'Centre', ic: 'Inner connector', i: 'Inner', mi: 'Max in' };
  const PORTS = [0.375, 0, -0.375], f = (v) => Math.round(v * 1000) / 1000;
  let M = null;   // the open maker

  function open(kind, def) {
    if (M) close();
    const D = def ? JSON.parse(JSON.stringify(def)) : { id: '', kind, name: '', els: [], aspect: 1.5, reach: 2, mirV: false, mirU: kind === 'corner', leg: '' };
    D.kind = D.kind || kind;
    M = { D, tool: 'line', sel: -1, draft: null, col: '#7c3aed', w: 0.08, fill: false, close: false, pic: 'daisy', snap: true, undo: [], redo: [] };
    build(); paint();
  }
  function close() { if (!M) return; M.root.remove(); removeEventListener('keydown', onKey, true); M = null; }
  const save1 = () => { M.undo.push(JSON.stringify(M.D.els)); if (M.undo.length > 80) M.undo.shift(); M.redo = []; };

  // ---------------------------------------------------------------- the dialog
  function build() {
    const D = M.D, isC = D.kind === 'corner';
    const tb = (id, l, tip) => E('button', { class: 'mk-t', 'data-tool': id, title: tip, onclick: () => { M.tool = id; M.draft = null; paint(); } }, l);
    const colB = E('button', { class: 'mk-col', title: 'Colour (for new shapes, and the picked one)', onclick: async () => { if (!window.CraftColorTool) return; const r = await CraftColorTool.open({ anchor: colB, value: M.col, alpha: false, remember: true }); if (r && r.hex) { M.col = r.hex; toSel({ col: r.hex }); paint(); } } });
    const wR = E('input', { type: 'range', min: 0.01, max: 0.5, step: 0.01, value: M.w, title: 'Width of lines; size of dots and pictures (in band widths ÷ 2)', oninput: (e) => { M.w = +e.target.value; toSel({ w: M.w }, true); paint(); }, onchange: () => save1() });
    const ck = (key, l, tip, on) => E('label', { title: tip }, E('input', { type: 'checkbox', checked: on(), onchange: (e) => { if (key in M) { M[key] = e.target.checked; toSel({ [key]: M[key] }); } else { D[key] = e.target.checked; } paint(); } }), l);
    const picS = E('select', { style: 'min-width:120px', title: 'The picture the Picture tool places', onchange: (e) => { M.pic = e.target.value; M.tool = 'pic'; paint(); } },
      ...Object.keys(ICONS).filter((k) => k !== 'test' && ICONS[k]).sort((a, b) => ICONS[a][0].localeCompare(ICONS[b][0])).map((k) => E('option', { value: k, selected: k === M.pic }, ICONS[k][0])));
    const size = isC ? E('label', { title: 'How far into the page the corner ornament reaches (levels: 1 = the band)' }, 'Reach', E('input', { type: 'range', min: 0.5, max: 6, step: 0.25, value: D.reach, oninput: (e) => { D.reach = +e.target.value; paint(); } }))
      : E('label', { title: 'One unit’s length, in band widths (the piece fits as many whole units as it can)' }, 'Unit length', E('input', { type: 'range', min: 0.4, max: 6, step: 0.05, value: D.aspect, oninput: (e) => { D.aspect = +e.target.value; paint(); } }));
    const legS = isC ? E('select', { title: 'The pattern along the corner’s two legs (none: the segments next to it carry on)', onchange: (e) => { D.leg = e.target.value; paint(); } },
      E('option', { value: '' }, 'Legs: none'), ...ABD_styles.names && Object.entries(ABD_styles.names()).filter(([k]) => k !== 'none' && !(k.startsWith('u:') && ABD_styles.lib()[k.slice(2)] && ABD_styles.lib()[k.slice(2)].kind === 'corner')).map(([k, n]) => E('option', { value: k, selected: D.leg === k }, 'Legs: ' + n))) : null;
    const name = E('input', { type: 'text', value: D.name, placeholder: isC ? 'Name: my corner' : 'Name: my segment', title: 'Its name in the library', style: 'width:150px', oninput: (e) => { D.name = e.target.value; } });
    M.svg = document.createElementNS(NS, 'svg'); M.svg.setAttribute('class', 'mk-svg');
    M.prev = E('div', { class: 'mk-prev', title: 'How it looks on your border (the levels and joins as they are now)' });
    M.info = E('div', { class: 'mk-info' });
    M.root = E('div', { class: 'mk-back' }, E('div', { class: 'mk-win', role: 'dialog', 'aria-label': 'Maker' },
      E('style', {}, `.mk-back{position:fixed;inset:0;background:#0006;z-index:9000;display:flex;align-items:center;justify-content:center;font:12.5px system-ui;color:#1d2330}
        .mk-win{background:#f7f7fb;border-radius:10px;box-shadow:0 12px 40px #0005;width:min(1100px,96vw);max-height:94vh;display:flex;flex-direction:column;overflow:hidden}
        .mk-hd{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#ede9fe;border-bottom:1px solid #ddd6fe}.mk-hd b{font-size:14px}
        .mk-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 12px;border-bottom:1px solid #e3e6ee;background:#fff}.mk-bar label{display:flex;gap:4px;align-items:center}
        .mk-t,.mk-b{font:12px system-ui;border:1px solid #c9cfdb;background:#fff;border-radius:5px;padding:4px 8px;cursor:pointer}.mk-t.on{background:#7c3aed;color:#fff;border-color:#7c3aed}
        .mk-b.go{background:#7c3aed;color:#fff;border-color:#7c3aed}.mk-col{width:26px;height:22px;border:1px solid #9aa3b5;border-radius:4px;cursor:pointer}
        .mk-main{display:flex;gap:10px;padding:10px 12px;overflow:auto}.mk-svg{background:#fff;border:1px solid #d5d9e2;border-radius:6px;touch-action:none;flex:none}
        .mk-side{display:flex;flex-direction:column;gap:6px;min-width:250px;flex:1}.mk-prev{background:#fff;border:1px solid #d5d9e2;border-radius:6px;padding:4px;display:flex;justify-content:center}
        .mk-info{color:#4b5366;font-size:11.5px;line-height:1.45}.mk-sep{width:1px;align-self:stretch;background:#e3e6ee}`),
      E('div', { class: 'mk-hd' }, E('b', {}, isC ? 'Corner maker' : 'Segment maker'), name, E('span', { style: 'flex:1' }),
        E('button', { class: 'mk-b', title: 'Undo (Ctrl+Z)', onclick: undo }, '↶'), E('button', { class: 'mk-b', title: 'Redo (Ctrl+Y)', onclick: redo }, '↷'),
        D.id ? E('button', { class: 'mk-b', title: 'Delete this design from your library (designs that use it keep their copy)', onclick: () => ABD_ask(`the design “${D.name || 'untitled'}” from your library`, () => { ABD_styles.remove(D.id); close(); }) }, '🗑') : null,
        E('button', { class: 'mk-b', title: 'Save it in your library', onclick: () => saveIt(false) }, 'Save'),
        E('button', { class: 'mk-b go', title: 'Save it and give it to the picked piece (or to every ' + (isC ? 'corner' : 'segment') + ' when Everything is picked)', onclick: () => saveIt(true) }, 'Save and use'),
        E('button', { class: 'mk-b', title: 'Close without saving (Esc)', onclick: close }, '✕')),
      E('div', { class: 'mk-bar' }, tb('sel', '⬚ Select', 'Pick a shape: drag it, or drag its points; Delete removes it'), tb('line', '╱ Line', 'Click points; double-click or Enter ends it'), tb('curve', '∿ Curve', 'A smooth curve through the points you click; double-click or Enter ends it'),
        tb('dot', '● Dot', 'Click to place a dot'), tb('pic', '❀ Picture', 'Click to place the picture chosen at the right'), picS, E('span', { class: 'mk-sep' }),
        colB, E('label', { title: wR.title }, 'Size', wR), ck('fill', 'Fill', 'Fill the shape (closed shapes look best)', () => M.fill), ck('close', 'Closed', 'Join the last point back to the first', () => M.close),
        E('span', { class: 'mk-sep' }), ck('snap', 'Snap', 'Snap to the ports, the level lines and a fine grid', () => M.snap),
        isC ? ck('mirU', 'Mirror the legs', 'The same on both legs (across the corner’s diagonal)', () => D.mirU) : ck('mirV', 'Mirror across', 'The same on the outer and the inner side', () => D.mirV),
        isC ? null : ck('mirU', 'Mirror the ends', 'The same at both ends of the unit', () => D.mirU), size, legS),
      E('div', { class: 'mk-main' }, M.svg, E('div', { class: 'mk-side' }, E('b', {}, 'On your border'), M.prev, M.info))));
    document.body.append(M.root); M.colB = colB;
    M.svg.addEventListener('pointerdown', onDown); M.svg.addEventListener('pointermove', onMove); 
    addEventListener('keydown', onKey, true);
  }
  function toSel(o, noUndo) { if (M.sel < 0 || !M.D.els[M.sel]) return; if (!noUndo) save1(); Object.assign(M.D.els[M.sel], o); }
  function saveIt(use) {
    const D = M.D; if (!D.id) D.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    if (!D.name) D.name = (D.kind === 'corner' ? 'My corner ' : 'My segment ') + (Object.values(ABD_styles.lib()).filter((x) => x.kind === D.kind).length + 1);
    const def = JSON.parse(JSON.stringify(D)); ABD_styles.save(def); if (use) ABD_styles.useFor(D.kind === 'corner' ? 'corner' : 'seg', 'u:' + def.id); close();
  }
  function undo() { if (!M.undo.length) return; M.redo.push(JSON.stringify(M.D.els)); M.D.els = JSON.parse(M.undo.pop()); M.sel = -1; paint(); }
  function redo() { if (!M.redo.length) return; M.undo.push(JSON.stringify(M.D.els)); M.D.els = JSON.parse(M.redo.pop()); M.sel = -1; paint(); }
  function onKey(e) {
    if (!M) return; const typing = e.target.closest && e.target.closest('input[type=text]');
    if (e.key === 'Escape') { e.stopPropagation(); if (M.draft) { M.draft = null; paint(); } else close(); return; }
    if (typing) return;
    if (e.key === 'Enter') { e.preventDefault(); endDraft(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && M.sel >= 0) { e.preventDefault(); save1(); M.D.els.splice(M.sel, 1); M.sel = -1; paint(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopPropagation(); redo(); }
    else return; e.stopPropagation();
  }

  // ---------------------------------------------------------------- the canvas: design coordinates ↔ screen
  // segment: (u, v) → x = ox + u·UW, y = oy + (TOP − v)·SC; corner: (a, b) → x = ox + (TOP − a)·SC, y = oy + (TOP − b)·SC
  const TOP = 1.4;
  function geom() {
    const D = M.D, isC = D.kind === 'corner';
    if (isC) { const R = D.reach || 2, span = TOP + R, SC = Math.min(110, 560 / span); return { isC, SC, ox: 34, oy: 22, R, W: span * SC + 60, H: span * SC + 40 }; }
    const unit = (D.aspect || 1.5) * 2, SC = Math.min(110, 640 / (unit * 1.6)), UW = unit * SC, ox = 60 + UW * 0.3;
    return { isC, SC, UW, ox, oy: 22, W: ox * 2 + UW, H: TOP * 2 * SC + 44 };
  }
  const toS = (g, p) => (g.isC ? [g.ox + (TOP - p[0]) * g.SC, g.oy + (TOP - p[1]) * g.SC] : [g.ox + p[0] * g.UW, g.oy + (TOP - p[1]) * g.SC]);
  const toD = (g, x, y) => (g.isC ? [TOP - (x - g.ox) / g.SC, TOP - (y - g.oy) / g.SC] : [(x - g.ox) / g.UW, TOP - (y - g.oy) / g.SC]);
  function snapP(g, p) {
    if (!M.snap) return p.map(f); const lim = 9, cands = [];
    const lv = ABD_styles.CAN.map((c) => c[0]);
    if (g.isC) { [-(g.R)].forEach((edge) => PORTS.forEach((v) => { cands.push([edge, v]); cands.push([v, edge]); })); }
    else [0, 1].forEach((u) => PORTS.forEach((v) => cands.push([u, v])));
    for (const c of cands) { const a = toS(g, c), b = toS(g, p); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < lim) return c; }   // a port first
    const near = (val, list, px) => { for (const t of list) if (Math.abs(val - t) * px < 7) return t; return null; };
    let [a, b] = p;
    if (g.isC) { const la = near(a, lv, g.SC), lb = near(b, lv, g.SC); a = la != null ? la : Math.round(a * 16) / 16; b = lb != null ? lb : Math.round(b * 16) / 16; }
    else { const lb = near(b, lv, g.SC); a = Math.round(a * 32) / 32; b = lb != null ? lb : Math.round(b * 16) / 16; }
    return [f(a), f(b)];
  }
  const evP = (e) => { const r = M.svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  // ---------------------------------------------------------------- drawing the canvas
  function paint() {
    if (!M) return; const g = geom(), D = M.D, s = M.svg;
    s.setAttribute('width', g.W); s.setAttribute('height', g.H); s.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
    M.root.querySelectorAll('.mk-t').forEach((b) => b.classList.toggle('on', b.dataset.tool === M.tool)); M.colB.style.background = M.col;
    let o = '';
    const CAN = ABD_styles.CAN, col = { mo: '#9aa3b5', mi: '#9aa3b5', o: '#c2410c', i: '#c2410c', oc: '#0d9488', ic: '#0d9488', c: '#7c3aed' };
    if (g.isC) {
      const e0 = toS(g, [1, 1]), e1 = toS(g, [-g.R, -g.R]);
      o += `<path d="M${toS(g, [1, -g.R]).join(' ')}L${e0.join(' ')}L${toS(g, [-g.R, 1]).join(' ')}" fill="none" stroke="#1d2330" stroke-width="2"/>`;   // the page edges
      o += `<rect x="${toS(g, [1, 1])[0]}" y="${toS(g, [1, 1])[1]}" width="${2 * g.SC}" height="${e1[1] - e0[1]}" fill="#f5f3ff"/><rect x="${e0[0]}" y="${e0[1]}" width="${e1[0] - e0[0]}" height="${2 * g.SC}" fill="#f5f3ff"/>`;
      CAN.forEach(([v, n]) => { const a = toS(g, [v, 1.4]), b = toS(g, [v, -g.R]), c = toS(g, [1.4, v]), d = toS(g, [-g.R, v]);
        o += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col[n]}" stroke-width="${n === 'c' ? 1.4 : 0.8}" stroke-dasharray="${n === 'mo' || n === 'mi' ? '5 4' : ''}" opacity=".7"><title>${LV[n]} (side leg)</title></line>`;
        o += `<line x1="${c[0]}" y1="${c[1]}" x2="${d[0]}" y2="${d[1]}" stroke="${col[n]}" stroke-width="${n === 'c' ? 1.4 : 0.8}" stroke-dasharray="${n === 'mo' || n === 'mi' ? '5 4' : ''}" opacity=".7"><title>${LV[n]} (top leg)</title></line>`; });
      PORTS.forEach((v) => { [[-g.R, v], [v, -g.R]].forEach((q) => { const p = toS(g, q); o += `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#fff" stroke="#0d9488" stroke-width="2"><title>Port: where the corner hands over to its leg (${v ? (v > 0 ? 'outer' : 'inner') + ' connector' : 'centre'})</title></circle>`; }); });
    } else {
      const ghost = (k) => `<g opacity=".22" transform="translate(${k * g.UW} 0)">${drawSvg(g, allEls())}</g>`;
      o += `<rect x="${g.ox}" y="${toS(g, [0, 0.75])[1]}" width="${g.UW}" height="${1.5 * g.SC}" fill="#f5f3ff"/>`;
      CAN.forEach(([v, n]) => { const y = toS(g, [0, v])[1];
        o += `<line x1="0" y1="${y}" x2="${g.W}" y2="${y}" stroke="${col[n]}" stroke-width="${n === 'c' ? 1.4 : 0.8}" stroke-dasharray="${n === 'mo' || n === 'mi' ? '5 4' : ''}" opacity=".7"/><text x="4" y="${y - 3}" font-size="10" fill="${col[n]}">${LV[n]}</text>`; });
      [0, 1].forEach((u) => { const x = toS(g, [u, 0])[0]; o += `<line x1="${x}" y1="0" x2="${x}" y2="${g.H}" stroke="#1d2330" stroke-width="1" stroke-dasharray="3 3" opacity=".5"/>`; });
      o += ghost(-1) + ghost(1);
      [0, 1].forEach((u) => PORTS.forEach((v) => { const p = toS(g, [u, v]); o += `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="#fff" stroke="#0d9488" stroke-width="2"><title>Port: the ${v ? (v > 0 ? 'outer' : 'inner') + ' connector' : 'centre'} at the ${u ? 'end' : 'start'}, where it meets the next piece</title></circle>`; }));
    }
    // the mirrored copies (not editable), then your shapes, the picked one's points, the shape being drawn
    const own = D.els, all = allEls(), mir = all.slice(own.length);
    o += `<g opacity=".45">${drawSvg(g, mir)}</g>` + drawSvg(g, own);
    if (M.sel >= 0 && own[M.sel]) { const e = own[M.sel]; (e.pts || [e.p]).forEach((p, i) => { const q = toS(g, p); o += `<rect x="${q[0] - 4.5}" y="${q[1] - 4.5}" width="9" height="9" fill="#fff" stroke="#7c3aed" stroke-width="1.6" data-h="${i}"/>`; }); }
    if (M.draft) { const pts = [...M.draft.pts, ...(M.hover ? [M.hover] : [])]; o += drawSvg(g, [{ ...M.draft, pts, col: M.col, w: M.w }]); pts.forEach((p) => { const q = toS(g, p); o += `<circle cx="${q[0]}" cy="${q[1]}" r="3" fill="#7c3aed"/>`; }); }
    if (M.hover && !M.draft && M.tool !== 'sel') { const q = toS(g, M.hover); o += `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="none" stroke="#7c3aed"/>`; }
    s.innerHTML = o;
    M.prev.innerHTML = ABD_styles.preview(D, 300, D.kind === 'corner' ? 300 : 150);
    M.info.innerHTML = `<b>${D.els.length}</b> shape${D.els.length === 1 ? '' : 's'}${all.length > D.els.length ? ` (+${all.length - D.els.length} mirrored)` : ''}.<br>` +
      (g.isC ? 'The page edges are at the top and left. Rings on the right and bottom are the <b>ports</b>, where the corner hands over to its legs.' : 'Rings at both ends are the <b>ports</b> (outer connector, centre, inner connector): end your lines there and the units join each other and the corners. The faint copies left and right show the repeat.') +
      '<br>A point on a level line stays on that level on the page, whatever you change.';
  }
  // the design's shapes on the canvas, through the same drawing the page uses (so it looks the same)
  function allEls() { const D = M.D; return [...D.els, ...mirrors(D)]; }
  function mirrors(D) { let L = D.els.map((e) => ({ ...e })), out = []; const mp = (e, fn) => ({ ...e, pts: e.pts && e.pts.map(fn), p: e.p && fn(e.p) });
    if (D.mirV && D.kind !== 'corner') { const m = L.map((e) => mp(e, ([u, v]) => [u, -v])); out = out.concat(m); L = L.concat(m); }
    if (D.mirU) out = out.concat(L.map((e) => mp(e, D.kind === 'corner' ? ([a, b]) => [b, a] : ([u, v]) => [1 - u, v])));
    return out; }
  function drawSvg(g, els) { let o = ''; const k = g.SC;
    els.forEach((e) => { const c = e.col || '#1d2330', w = (e.w == null ? 0.06 : e.w) * k;
      if ((e.t === 'line' || e.t === 'curve') && e.pts && e.pts.length) { const P = e.pts.map((p) => toS(g, p)); const d = e.t === 'curve' && P.length > 2 ? cr(P, e.close) : 'M' + P.map((p) => p.join(' ')).join('L') + (e.close ? 'Z' : '');
        o += `<path d="${d}" fill="${e.fill ? c : 'none'}" stroke="${c}" stroke-width="${Math.max(0.6, w)}" stroke-linecap="round" stroke-linejoin="round"/>`; }
      else if (e.t === 'dot' && e.p) { const q = toS(g, e.p); o += `<circle cx="${q[0]}" cy="${q[1]}" r="${(e.r || 0.1) * k}" fill="${c}"/>`; }
      else if (e.t === 'pic' && e.p && ICONS[e.id]) { const q = toS(g, e.p), z = (e.s || 0.6) * k * 2; o += `<svg x="${q[0] - z / 2}" y="${q[1] - z / 2}" width="${z}" height="${z}" viewBox="0 0 24 24">${ICONS[e.id][1]}</svg>`; } });
    return o; }
  const cr = (P, close) => { const n = P.length, g = (i) => P[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; let d = 'M' + P[0].join(' ');
    for (let i = 0; i < (close ? n : n - 1); i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`; } return d + (close ? 'Z' : ''); };

  // ---------------------------------------------------------------- the mouse
  function hitEl(g, x, y) {
    const own = M.D.els;
    for (let i = own.length - 1; i >= 0; i--) { const e = own[i];
      if (e.p) { const q = toS(g, e.p), r = e.t === 'pic' ? (e.s || 0.6) * g.SC : Math.max(6, (e.r || 0.1) * g.SC); if (Math.hypot(q[0] - x, q[1] - y) <= r + 3) return i; continue; }
      const P = (e.pts || []).map((p) => toS(g, p)); for (let j = 1; j < P.length + (e.close ? 1 : 0); j++) { const a = P[j - 1], b = P[j % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
        if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < 7) return i; } }
    return -1;
  }
  function onDown(e) {
    if (e.button) return; e.preventDefault(); const g = geom(), [x, y] = evP(e), p = snapP(g, toD(g, x, y));
    if (M.tool === 'sel') {
      const el = M.D.els[M.sel];
      if (el) { const P = el.pts || [el.p]; for (let i = 0; i < P.length; i++) { const q = toS(g, P[i]); if (Math.abs(q[0] - x) < 7 && Math.abs(q[1] - y) < 7) { save1(); drag(e, (pp) => { if (el.pts) el.pts[i] = pp; else el.p = pp; }); return; } } }
      M.sel = hitEl(g, x, y); paint(); if (M.sel < 0) return;
      const t = M.D.els[M.sel], base = JSON.parse(JSON.stringify(t)), d0 = toD(g, x, y); save1();
      drag(e, (pp, raw) => { const dx = raw[0] - d0[0], dy = raw[1] - d0[1], mv = (q) => [f(q[0] + dx), f(q[1] + dy)]; if (t.pts) t.pts = base.pts.map(mv); else t.p = mv(base.p); });
      return;
    }
    if (M.tool === 'dot') { save1(); M.D.els.push({ t: 'dot', p, r: M.w * 1.5, col: M.col }); M.sel = M.D.els.length - 1; paint(); return; }
    if (M.tool === 'pic') { save1(); M.D.els.push({ t: 'pic', id: M.pic, p, s: Math.max(0.2, M.w * 6) }); M.sel = M.D.els.length - 1; paint(); return; }
    // a double press ends the line (the canvas redraws between clicks, so the browser’s own double-click can’t be used)
    const now = Date.now(), dbl = M.lastDown && now - M.lastDown.t < 400 && Math.hypot(x - M.lastDown.x, y - M.lastDown.y) < 6; M.lastDown = { t: now, x, y };
    if (dbl && M.draft) { endDraft(); M.lastDown = null; return; }
    if (!M.draft) M.draft = { t: M.tool, pts: [], fill: M.fill, close: M.close };
    const last = M.draft.pts[M.draft.pts.length - 1]; if (!last || last[0] !== p[0] || last[1] !== p[1]) M.draft.pts.push(p); paint();
  }
  function drag(e, fn) {
    const g = geom(); const mv = (ev) => { const [x, y] = evP(ev), raw = toD(g, x, y); fn(snapP(g, raw), raw); paint(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }
  function onMove(e) { if (M.tool === 'sel') return; const g = geom(), [x, y] = evP(e); M.hover = snapP(g, toD(g, x, y)); paint(); }
  function endDraft() { if (!M || !M.draft) return; const d = M.draft; M.draft = null; if (d.pts.length > 1) { save1(); M.D.els.push({ ...d, col: M.col, w: M.w }); M.sel = M.D.els.length - 1; } paint(); }

  window.ABD_maker = { open, close, get open_() { return !!M; } };
})();
