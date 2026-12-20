// ABDCraft panels. Every side panel floats by default: drag it by its title bar (the ⠿ grip) anywhere. Let go at the
// left or right edge and it SNAPS there: lined up flush against that side, still floating. ▁ shrinks it to an index
// tab beside the page; click the tab to bring it back. ⇄ sends it to the other side. 📌 ANCHORS it to its side (it then
// takes room in the layout) — only when you ask; ⧉ floats it again. The page always fits in the room the panels leave.
(() => {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const KEY = 'abdcraft-panels-2', SNAP = 80, GAP = 6;
  const PANELS = [
    { id: 'file', el: '#p-file', title: 'Design & save', tab: 'Design', side: 'left', accent: '#2453c7', grow: 0, w: 320, h: 250, tip: 'Your designs and the theme; save and print',
      tabs: [['design', '#p-design', 'Design', 'Your designs and the theme'], ['save', '#p-save', 'Save & print', 'Save as SVG, PDF or a picture; use on the printout'], ['gen', '#p-gen', 'Generate', 'Make art from the generators: shapes, how many, seed, style, look; what you made is kept']] },
    { id: 'border', el: '#opts', title: 'Settings', tab: 'Settings', side: 'left', accent: '#12a594', grow: 1, w: 320, h: 0, tip: 'Page, lines, shape, text and fonts, spots and flow' },
    { id: 'layers', el: '#p-layers', title: 'Layers', tab: 'Layers', side: 'left', accent: '#d9480f', grow: 0, w: 320, h: 190, tip: 'Every text, picture and part of the border as a layer: show, hide, lock, fade, blend, reorder (F7)' },
    { id: 'info', el: '#p-info', title: 'Info', tab: 'Info', side: 'right', accent: '#0891b2', grow: 0, fit: true, w: 292, h: 380, tip: 'Pointer, anchor points and gaps of the picked object, margins and the border band (like Photoshop’s Info)' },
    { id: 'pictures', el: '#p-pics', title: 'Pictures', tab: 'Pictures', side: 'right', accent: '#8e4ec6', grow: 1, w: 292, h: 0, tip: 'Pictures, clip art and border segments to put on the anchor points',
      tabs: [['pics', '#pick', 'Pictures', 'The pictures to put on the anchor points'], ['clip', '#p-clip', 'Clip art', 'Clip art from the ClipArtCraft library'], ['seg', '#p-seg', 'Segments', 'Border segments: pick a corner or segment on the map, then its design (each its own, or all the same)']] },
    { id: 'brush', el: '#p-brush', title: 'Brushes', tab: 'Brushes', side: 'right', accent: '#c026d3', grow: 1, open: false, w: 340, h: 470, tip: 'Brushes and Brush Settings, like Photoshop’s: greyscale tips, dynamics, scattering, texture, transfer (B: the brush)',
      tabs: [['presets', '#p-brushes', 'Brushes', 'The brush presets: tips and sizes, or brush strokes'], ['settings', '#p-bset', 'Brush Settings', 'Tip shape, shape dynamics, scattering, texture, colour dynamics, transfer…']] },
  ];
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { saved = {}; }

  const css = `
  body { display: flex !important; flex-direction: column; height: 100vh; overflow: hidden; }
  #abd-main { flex: 1; min-height: 0; display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto auto; grid-template-rows: minmax(0, 1fr); }
  #abd-main > .stage { min-height: 0; grid-column: 3; }
  #abd-main > .dock.left { grid-column: 1; } #abd-main > .rail.left { grid-column: 2; } #abd-main > .rail.right { grid-column: 4; } #abd-main > .dock.right { grid-column: 5; }
  #view { transition: padding .18s ease; }
  /* the index strips: beside the page, never over it; the tabs sit in the middle, top to bottom */
  .rail { width: 0; display: flex; flex-direction: column; justify-content: center; gap: 8px; background: #5f6670; overflow: visible; }
  .rail:has(.etab:not([hidden])) { width: 30px; }
  .rail.left { align-items: flex-start; } .rail.right { align-items: flex-end; }
  .etab { writing-mode: vertical-rl; border: 1px solid color-mix(in srgb, var(--acc) 60%, #fff); cursor: pointer; color: #fff;
    background: linear-gradient(90deg, var(--acc), color-mix(in srgb, var(--acc) 70%, #000)); padding: 12px 5px; width: 27px;
    font: 700 11px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: .07em; text-transform: uppercase; box-shadow: 0 3px 10px rgba(0,0,0,.35); }
  .rail.left .etab { border-right: 0; border-radius: 8px 0 0 8px; transform: rotate(180deg); }   /* turned, so its flat side meets the panels */
  .rail.right .etab { border-right: 0; border-radius: 8px 0 0 8px; }
  .etab:hover { filter: brightness(1.15); width: 30px; }
  /* where a panel will go when you let go */
  .snapzone { position: fixed; width: ${SNAP}px; z-index: 58; display: none; pointer-events: none; align-items: center; justify-content: center;
    background: linear-gradient(90deg, rgba(36,83,199,.22), rgba(36,83,199,0)); }
  .snapzone span { writing-mode: vertical-rl; font: 700 11px system-ui; letter-spacing: .1em; text-transform: uppercase; color: #2453c7; opacity: .75; }
  .snapzone.left span { transform: rotate(180deg); } .snapzone.right { background: linear-gradient(270deg, rgba(36,83,199,.22), rgba(36,83,199,0)); }
  .snapzone.show { display: flex; } .snapzone.hot { background: rgba(36,83,199,.32); } .snapzone.hot span { opacity: 1; color: #fff; }
  .ghost { position: fixed; z-index: 57; border: 2px dashed #2453c7; background: rgba(36,83,199,.1); border-radius: 8px; pointer-events: none; display: none; }
  .dock { display: flex; flex-direction: column; min-height: 0; height: 100%; gap: 4px; background: #e2e6ec; }
  .dock:empty { display: none; }
  .fp { display: flex; flex-direction: column; min-height: 0; background: #fff; border-top: 4px solid var(--acc); overflow: hidden; }
  .dock .fp:not(.grow):not(.min) .fp-bd { max-height: 28vh; overflow: auto; } .dock .fp.grow:not(.min) { min-height: 110px; }   /* docked: a tall tab (Generate) scrolls inside its panel instead of pushing the others off the screen */
  .dock .fp { flex: 0 0 auto; position: relative; } .dock .fp.grow { flex: 1 1 0; } .dock .fp.sized { flex: 0 0 auto; }
  .dock .fp .fp-edge { display: block; }
  .fp.grow .tabbox > .pane.on { display: flex; flex-direction: column; } .fp.grow .tabbox > .pane.on > .pick { flex: 1; min-height: 0; }
  .fp-hg { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; cursor: ns-resize; z-index: 3; display: none; } .dock .fp .fp-hg { display: block; }
  .fp-hg:hover, .fp-hg.on { background: var(--acc); opacity: .55; }
  .fp.float { position: fixed; z-index: 60; border: 1px solid #b9c0cc; border-top: 4px solid var(--acc); border-radius: 8px;
    box-shadow: 0 8px 26px rgba(20,30,50,.24); resize: both; min-width: 220px; min-height: 90px; }
  .fp.float.front { z-index: 61; }
  .fp.min { display: none; }
  /* a snapped panel's inner edge (the one facing the page): drag it to set that side's width */
  .fp-edge { position: absolute; top: 0; bottom: 0; width: 7px; cursor: ew-resize; z-index: 3; display: none; }
  .fp.snapped .fp-edge { display: block; } .fp.snapped { resize: vertical; }
  .fp[data-side="left"] .fp-edge { right: 0; } .fp[data-side="right"] .fp-edge { left: 0; }
  .fp-edge:hover, .fp-edge.on { background: color-mix(in srgb, var(--acc) 45%, transparent); }
  .wtip { position: fixed; z-index: 70; background: #1d2330; color: #fff; font: 600 11px system-ui; padding: 3px 7px; border-radius: 5px; pointer-events: none; display: none; }
  .fp.drag { opacity: .92; box-shadow: 0 18px 44px rgba(20,30,50,.42); outline: 2px solid var(--acc); outline-offset: 1px; z-index: 62; }
  .fp-hd { display: flex; align-items: center; gap: 4px; padding: 4px 4px 4px 4px; background: color-mix(in srgb, var(--acc) 12%, #fff);
    border-bottom: 1px solid #e3e7ee; cursor: move; user-select: none; flex: none; touch-action: none; }
  .fp-hd:hover { background: color-mix(in srgb, var(--acc) 22%, #fff); }
  .fp-hd .grip { color: color-mix(in srgb, var(--acc) 70%, #000); font: 15px/1 system-ui; padding: 0 3px; letter-spacing: -1px; opacity: .75; }
  .fp-hd:hover .grip { opacity: 1; }
  .fp-hd b { flex: 1; font: 700 12px system-ui, "Segoe UI", sans-serif; color: color-mix(in srgb, var(--acc) 75%, #000); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fp-hd button { border: 0; background: none; cursor: pointer; font-size: 13px; line-height: 1; padding: 3px 6px; border-radius: 5px; color: #3b4352; }
  .fp-hd button:hover { background: rgba(0,0,0,.1); }
  .fp-bd { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: auto; }
  .fp-bd > .opts, .fp-bd > .pick { flex: 1; min-height: 0; border: 0; width: auto; }
  .fp:not(.grow) .fp-bd > .opts { flex: none; overflow: visible; }`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const railL = mk('div', 'rail left'), railR = mk('div', 'rail right'), dockL = mk('div', 'dock left'), dockR = mk('div', 'dock right');
  const stage = $('#stage'), main = mk('div'); main.id = 'abd-main';
  stage.parentNode.insertBefore(main, stage); main.append(dockL, railL, stage, railR, dockR);
  const zoneL = mk('div', 'snapzone left'), zoneR = mk('div', 'snapzone right'), ghost = mk('div', 'ghost');
  zoneL.append(mk('span', '', 'Snap left')); zoneR.append(mk('span', '', 'Snap right'));
  const wtip = mk('div', 'wtip');
  document.body.append(zoneL, zoneR, ghost, wtip);

  // the room the panels can float in: the middle row, between the bars
  const area = () => { const r = main.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };

  const P = new Map(); let ready = false;
  const keep = () => {
    const o = { _v7: 1, _v8: 1 }; P.forEach((p, id) => { o[id] = { dh: p.dh, pref: p.pref, side: p.side, float: p.float, open: p.open, x: p.x, y: p.y, w: p.w, h: p.h, snapped: p.snapped }; });
    o._sideW = SW;
    o._order = { left: [...dockL.children].map((e) => e.dataset.id), right: [...dockR.children].map((e) => e.dataset.id) };
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* full */ }
  };
  let kT = 0; const keepSoon = () => { clearTimeout(kT); kT = setTimeout(keep, 300); };

  // where a snapped panel sits: flush against its side, beside that side's index strip
  const snapX = (p) => { const a = area(); return p.side === 'left' ? railL.getBoundingClientRect().right : railR.getBoundingClientRect().left - p.w; };
  const clampFloat = (p) => {
    const a = area();
    p.w = Math.min(p.w, a.right - a.left - 20); p.h = Math.min(p.h, a.bottom - a.top);
    if (p.snapped) p.x = snapX(p);
    p.x = Math.max(a.left, Math.min(p.x, a.right - 80)); p.y = Math.max(a.top, Math.min(p.y, a.bottom - 40));
    if (p.y + p.h > a.bottom) p.y = Math.max(a.top, a.bottom - p.h);
  };

  function place(p) {
    const f = p.frame;
    f.classList.toggle('min', !p.open); f.classList.toggle('float', !!p.float); f.classList.toggle('grow', !!p.grow);
    f.classList.toggle('snapped', !!(p.float && p.snapped)); f.dataset.side = p.side;
    if (p.float) {
      clampFloat(p);
      if (f.parentNode !== document.body) document.body.append(f);
      Object.assign(f.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
    } else {
      Object.assign(f.style, { left: '', top: '', height: p.dh ? p.dh + 'px' : '', width: SW[p.side] + 'px' }); f.classList.toggle('sized', !!p.dh);
      const d = p.side === 'left' ? dockL : dockR; if (f.parentNode !== d) d.append(f);
    }
    p.tabEl.hidden = p.open;
    const rail = p.side === 'left' ? railL : railR; if (p.tabEl.parentNode !== rail) rail.append(p.tabEl);
    p.flip.title = p.side === 'left' ? 'Send to the right side' : 'Send to the left side';
    p.pin.textContent = p.float ? '📌' : '⧉';
    p.pin.title = p.float ? 'Anchor it to its side (it then takes room beside the page, like a fixed column)' : 'Float it again (drag the title bar to move it)';
  }

  // the page keeps clear of the panels: the view leaves room on each side for the panels floating there
  function makeRoom() {
    const view = $('#view'); if (!view) return;
    const vr = view.getBoundingClientRect(), mid = (vr.left + vr.right) / 2; let L = 0, R = 0;
    P.forEach((p) => {
      if (!p.float || !p.open || !p.snapped) return; const r = p.frame.getBoundingClientRect();   // snapped panels make room; a free one floats over
      if (r.bottom < vr.top || r.top > vr.bottom) return;
      if ((r.left + r.right) / 2 < mid) L = Math.max(L, r.right - vr.left); else R = Math.max(R, vr.right - r.left);
    });
    const room = vr.width - 300;                               // the page never gets less than 300 px
    if (L + R > room) { const s = room / (L + R); L *= s; R *= s; }
    view.style.paddingLeft = Math.round(22 + Math.max(0, L)) + 'px'; view.style.paddingRight = Math.round(22 + Math.max(0, R)) + 'px';
    setTimeout(() => { quiet = true; window.dispatchEvent(new Event('resize')); quiet = false; }, 200);   // after the padding has moved: fit the page again
  }
  let quiet = false;
  const all = () => { tileAll(); P.forEach(place); tileAll(); P.forEach(place); keep(); makeRoom(); };   // twice: an index strip that opens moves the snapped panels

  // the snapped panels on a side share its height, top to bottom in the order they sit: each gets the height it
  // likes (pref) when there is room, the big ones (grow) take what is left; when there is not room they all scale
  // down together, so every one stays in sight on the screen there is
  const MINH = 96;
  const SW = Object.assign({ left: 320, right: 292 }, saved._sideW || {});   // each side's width (snapped panels share it)
  const stepW = (w) => Math.max(220, Math.min(520, Math.round(w / 10) * 10));
  function tile(sd) {
    const a = area(), ps = [...P.values()].filter((p) => p.side === sd && p.float && p.snapped && p.open).sort((u, v) => (u.y + u.h / 2) - (v.y + v.h / 2));
    if (!ps.length) return;
    const avail = (a.bottom - a.top) - GAP * (ps.length - 1), sum = ps.reduce((n, p) => n + p.pref, 0), grows = ps.filter((p) => p.grow);
    let hs;
    if (sum <= avail) { const extra = avail - sum, to = grows.length ? grows : [ps[ps.length - 1]]; hs = ps.map((p) => p.pref + (to.includes(p) ? extra / to.length : 0)); }
    else {   // too tall: everyone smaller in proportion, none below the smallest useful height
      const k = avail / sum; hs = ps.map((p) => Math.max(MINH, p.pref * k));
      const over = hs.reduce((n, h) => n + h, 0) - avail;
      if (over > 0) { const big = hs.map((h, i) => [h - MINH, i]).filter(([d]) => d > 0), room = big.reduce((n, [d]) => n + d, 0);
        big.forEach(([d, i]) => { hs[i] -= over * d / Math.max(1, room); }); }
    }
    let y = a.top;
    ps.forEach((p, i) => { p.w = SW[sd]; p.h = Math.round(hs[i]); p.y = Math.round(y); p.x = snapX(p); y += hs[i] + GAP; });
  }
  const tileAll = () => { tile('left'); tile('right'); };

  // a panel made of tabs (like Info): its parts are moved into panes, not copied
  const TABK = 'abdcraft-paneltabs'; let ptab = {}; try { ptab = JSON.parse(localStorage.getItem(TABK) || '{}') || {}; } catch { ptab = {}; }
  const tabSet = {};
  PANELS.forEach((c) => {
    if (!c.tabs || $(c.el)) return;
    const first = $(c.tabs[0][1]); if (!first) return;
    const box = mk('div', 'opts'); box.id = c.el.slice(1); box.style.padding = '0 8px 6px';
    const tl = mk('div', 'tabs'), tb = mk('div', 'tabbox'), panes = {};
    tl.setAttribute('role', 'tablist'); tl.style.cssText = 'margin-top:6px;flex-wrap:nowrap'; tb.style.padding = '6px 8px';
    const set = (k) => { ptab[c.id] = k; try { localStorage.setItem(TABK, JSON.stringify(ptab)); } catch { /* full */ }
      tl.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.k === k))); Object.entries(panes).forEach(([n, d]) => d.classList.toggle('on', n === k)); };
    c.tabs.forEach(([k, sel, l, tip]) => { const t = mk('button', 'tab', l); t.type = 'button'; t.dataset.k = k; t.title = tip; t.style.whiteSpace = 'nowrap'; t.onclick = () => set(k); tl.append(t);
      const pn = mk('div', 'pane'); const part = $(sel); if (part) pn.append(part); panes[k] = pn; tb.append(pn); });
    if (c.grow) { box.style.cssText += ';display:flex;flex-direction:column;height:100%;min-height:0'; tb.style.cssText += ';flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden';
      Object.values(panes).forEach((pn) => { pn.style.minHeight = '0'; pn.style.flex = '1'; pn.style.overflow = 'auto'; pn.style.overflowX = 'hidden'; }); }
    box.append(tl, tb); document.body.append(box);
    set(c.tabs.some((t) => t[0] === ptab[c.id]) ? ptab[c.id] : c.tabs[0][0]);
    tabSet[c.id] = set;
  });
  PANELS.forEach((c) => {
    const body = $(c.el); if (!body) return;
    const s = saved[c.id] || {};
    if (!saved._v7) delete s.pref;   // half the height it had, from 2026-12-18
    if (c.id === 'layers' && !saved._v8) { delete s.pref; delete s.dh; delete s.h; }   // compact layers, from 2026-12-18
    const p = { ...c, side: s.side || c.side, float: s.float !== false, open: s.open == null ? c.open !== false : s.open !== false, snapped: s.snapped !== false, x: s.x ?? 160, y: s.y ?? PANELS.indexOf(c) * 1000, w: s.w || c.w, h: s.h || c.h || 400, pref: s.pref || c.h || 360, dh: s.dh || 0 };
    const f = mk('section', 'fp'); f.dataset.id = c.id; f.style.setProperty('--acc', c.accent);
    const hd = mk('div', 'fp-hd'); hd.title = `${c.title}: ${c.tip}. Drag here to move it; let go at the left or right edge to snap it there`;
    const bt = (t, tip, fn) => { const b = mk('button', '', t); b.type = 'button'; b.title = tip; b.onclick = (e) => { e.stopPropagation(); fn(); }; b.onpointerdown = (e) => e.stopPropagation(); return b; };
    p.flip = bt('⇄', '', () => { p.side = p.side === 'left' ? 'right' : 'left'; if (p.float) { p.snapped = true; } all(); });
    p.pin = bt('📌', '', () => { if (p.float) { p.float = false; } else { p.float = true; p.snapped = true; } all(); });
    const minB = bt('▁', 'Shrink to an index tab beside the page (click the tab to bring it back)', () => { p.open = false; all(); });
    hd.append(mk('span', 'grip', '⠿'), mk('b', '', c.title), p.flip, p.pin, minB);
    const bd = mk('div', 'fp-bd');
    // fit: the panel's contents scale down together (in proportion) to the height it has, never up
    // (Anchor points: the words stay their size; the spot map takes the panel's whole width and the height there is)
    if (c.fit) { const fitB = () => { const map = body.querySelector('#map'); if (!map || !map.offsetParent) return;
        const hint = map.parentNode.querySelector('.tiny'); if (hint) { hint.style.display = ''; if (!map.title) map.title = hint.textContent; }
        const B = map.querySelector('.band') ? '19px ' : '', E2 = B ? ' 19px' : '';   // the map has an outer row of flowing pictures all round (7 rows): keep the bottom one
        Object.assign(map.style, { width: '60px', height: '60px', gridTemplateRows: `${B}repeat(5, minmax(0, 1fr))${E2}`, marginLeft: 'auto', marginRight: 'auto' });
        const full = map.parentNode.clientWidth, room = () => bd.clientHeight - (body.scrollHeight - map.offsetHeight) - 4;
        let sz = room(); if (sz < 150 && hint) { hint.style.display = 'none'; sz = room(); }   // short of room: the hint goes to the map's tooltip
        const mh = Math.max(110, Math.min(full * 1.5, sz)); map.style.width = full + 'px'; map.style.height = mh + 'px'; sz = Math.min(full, mh);   // the whole width, and the height there is (up to 1½ × the width)
        map.querySelectorAll('.spot').forEach((t) => { t.style.minHeight = '0'; t.style.aspectRatio = 'auto'; t.style.padding = sz < 160 ? '1px' : ''; });
        const mid = map.querySelector('.mapmid'); if (mid) { mid.style.overflow = 'hidden'; mid.style.fontSize = Math.max(7, Math.min(9, sz / 28)) + 'px'; } };
      let mq = 0; new MutationObserver(() => { if (!mq) mq = setTimeout(() => { mq = 0; fitB(); }, 16); }).observe(body, { childList: true, subtree: true });   // the map is drawn again: fit it again
      body.addEventListener('click', () => setTimeout(fitB, 16));
      let fq = 0; new ResizeObserver(() => { if (!fq) fq = setTimeout(() => { fq = 0; fitB(); }, 16); }).observe(bd); bd.style.overflow = 'auto'; }
    body.parentNode.insertBefore(f, body); bd.append(body); f.append(hd, bd);
    f.classList.add('float'); document.body.append(f);
    // the width grip: the whole side takes the width, in steps of 10 px
    const eg = mk('div', 'fp-edge'); eg.title = 'Drag to make this side’s panels wider or narrower (they all take the same width)'; f.append(eg);
    eg.onpointerdown = (e) => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); eg.classList.add('on'); document.body.style.cursor = 'ew-resize';
      const mv = (ev) => { const r = f.getBoundingClientRect(); SW[p.side] = stepW(p.side === 'left' ? ev.clientX - r.left : r.right - ev.clientX);
        tile(p.side); P.forEach((q) => { if (q.side === p.side) place(q); });
        Object.assign(wtip.style, { display: 'block', left: ev.clientX + 12 + 'px', top: ev.clientY + 12 + 'px' }); wtip.textContent = SW[p.side] + ' px wide'; };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); eg.classList.remove('on'); document.body.style.cursor = ''; wtip.style.display = 'none'; all(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    };   // out of the page's flow at once (placed properly below)
    const hg = mk('div', 'fp-hg'); hg.title = 'Drag to make this panel taller or shorter · double-click: back to its own height'; f.append(hg);
    hg.onpointerdown = (e) => {
      if (e.button !== 0 || p.float) return; e.preventDefault(); e.stopPropagation(); hg.classList.add('on'); document.body.style.cursor = 'ns-resize';
      const top = f.getBoundingClientRect().top;
      const mv = (ev) => { p.dh = Math.max(MINH, Math.round(ev.clientY - top)); place(p); Object.assign(wtip.style, { display: 'block', left: ev.clientX + 12 + 'px', top: ev.clientY + 12 + 'px' }); wtip.textContent = p.dh + ' px tall'; };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); hg.classList.remove('on'); document.body.style.cursor = ''; wtip.style.display = 'none'; all(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    };
    hg.ondblclick = () => { p.dh = 0; all(); };
    p.frame = f;
    p.tabEl = mk('button', 'etab', c.tab); p.tabEl.type = 'button'; p.tabEl.style.setProperty('--acc', c.accent);
    p.tabEl.title = `Open ${c.title} (${c.tip.toLowerCase()})`;
    p.tabEl.onclick = () => { p.open = true; all(); };
    f.addEventListener('pointerdown', () => { P.forEach((q) => q.frame.classList.toggle('front', q === p)); }, true);
    // a floating panel's size, as you pull its corner
    // only a resize you make (pulling the panel's corner) changes what it remembers; the layout's own changes do not
    let userRz = false;
    f.addEventListener('pointerdown', (e) => { const r = f.getBoundingClientRect(); if (e.clientX > r.right - 18 && e.clientY > r.bottom - 18) userRz = true; }, true);
    addEventListener('pointerup', () => { if (userRz) setTimeout(() => { userRz = false; }, 300); });
    new ResizeObserver(() => { if (ready && userRz && p.float && p.open && !f.classList.contains('drag')) { const r = f.getBoundingClientRect(); if (r.width > 0 && (Math.abs(r.width - p.w) > 1 || Math.abs(r.height - p.h) > 1)) { p.w = Math.round(r.width); p.h = Math.round(r.height); if (p.snapped) { p.pref = p.h; SW[p.side] = stepW(p.w); } keepSoon(); clearTimeout(p.rT); p.rT = setTimeout(p.snapped ? all : makeRoom, 250); } } }).observe(f);
    // drag by the title bar
    hd.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const r = f.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
      let moving = false, snapTo = null;
      const mv = (ev) => {
        if (!moving) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; moving = true;
          if (!p.float) { p.float = true; p.w = r.width; p.h = Math.max(160, Math.min(r.height, area().bottom - area().top)); }
          p.snapped = false; f.classList.add('drag'); document.body.style.cursor = 'move';
          const a = area(); [zoneL, zoneR].forEach((z) => { z.style.top = a.top + 'px'; z.style.height = (a.bottom - a.top) + 'px'; z.classList.add('show'); });
          zoneL.style.left = a.left + 'px'; zoneR.style.left = (a.right - SNAP) + 'px'; }
        p.x = ev.clientX - dx; p.y = ev.clientY - dy; place(p);
        const a = area(); snapTo = ev.clientX < a.left + SNAP ? 'left' : ev.clientX > a.right - SNAP ? 'right' : null;
        zoneL.classList.toggle('hot', snapTo === 'left'); zoneR.classList.toggle('hot', snapTo === 'right');
        if (snapTo) { const side0 = p.side; p.side = snapTo; const gx = snapX(p); p.side = side0;
          Object.assign(ghost.style, { display: 'block', left: gx + 'px', top: Math.max(a.top, Math.min(p.y, a.bottom - p.h)) + 'px', width: p.w + 'px', height: Math.min(p.h, a.bottom - a.top) + 'px' }); }
        else ghost.style.display = 'none';
      };
      const up = (ev) => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        [zoneL, zoneR].forEach((z) => z.classList.remove('show', 'hot')); ghost.style.display = 'none'; f.classList.remove('drag'); document.body.style.cursor = '';
        if (!moving) return;
        if (snapTo) { p.side = snapTo; p.snapped = true; p.y = ev.clientY - p.h / 2; }   // it goes in among that side's panels where you let go
        else { const a = area(); p.side = (p.x + p.w / 2) < (a.left + a.right) / 2 ? 'left' : 'right'; }
        all();
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    };
    P.set(c.id, p);
  });

  // once the bars above are in (they come in the next script), lay the panels out
  let tries = 0;
  const first = () => {
    const a = area(); if (a.bottom - a.top < 200 && tries++ < 60) { setTimeout(first, 50); return; }   // the page is not its full height yet
    const ord = saved._order || {};
    ['left', 'right'].forEach((sd) => (ord[sd] || []).forEach((id) => { const p = P.get(id); if (p && !p.float && p.side === sd) (sd === 'left' ? dockL : dockR).append(p.frame); }));
    all(); ready = true;
  };
  setTimeout(first, 0);
  addEventListener('load', () => { if (ready) all(); });   // fonts and styles all in: lay out once more
  let rzT = 0;
  addEventListener('resize', () => { if (quiet) return; clearTimeout(rzT); rzT = setTimeout(() => { tileAll(); P.forEach((p) => { if (p.float) place(p); }); makeRoom(); }, 120); });

  window.ABD_panels = {
    open: (id, on = true) => { const p = P.get(id); if (p) { p.open = on; all(); } },
    reset: () => { localStorage.removeItem(KEY); location.reload(); },
    list: () => [...P.values()].map((p) => ({ id: p.id, side: p.side, float: p.float, snapped: !!p.snapped, open: p.open })),
    relayout: () => { P.forEach(place); makeRoom(); },
    tab: (id, k) => { if (tabSet[id]) tabSet[id](k); },
  };
})();
