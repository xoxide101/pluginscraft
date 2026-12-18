// ABDCraft panels: every side panel is its own floating window. Drag it by its title bar anywhere; let go near the
// left or right edge and it snaps there (docked panels share that side, top to bottom). ▁ shrinks it to a little
// coloured tab on its side; click the tab to bring it back. ⇄ sends it to the other side. Kept in this browser.
(() => {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const KEY = 'abdcraft-panels', SNAP = 70;
  const PANELS = [
    { id: 'design', el: '#p-design', title: 'Design', tab: 'Design', side: 'left', accent: '#2453c7', grow: 0, w: 330, tip: 'Your designs and the theme' },
    { id: 'border', el: '#opts', title: 'Border settings', tab: 'Border', side: 'left', accent: '#12a594', grow: 1, w: 330, tip: 'Page, lines, shape, spots and flow' },
    { id: 'save', el: '#p-save', title: 'Save & print', tab: 'Save', side: 'left', accent: '#d97706', grow: 0, w: 330, tip: 'Save as SVG, PDF or a picture; use on the printout' },
    { id: 'anchors', el: '#anchors', title: 'Anchor points', tab: 'Anchors', side: 'right', accent: '#db2777', grow: 0, w: 292, tip: 'Where pictures go: the 16 spots, flowing along, placed' },
    { id: 'pictures', el: '#pick', title: 'Pictures', tab: 'Pictures', side: 'right', accent: '#8e4ec6', grow: 1, w: 292, tip: 'The pictures to put on the anchor points' },
  ];
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { saved = {}; }

  const css = `
  body { display: flex !important; flex-direction: column; height: 100vh; overflow: hidden; }
  #abd-main { flex: 1; min-height: 0; display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto auto; grid-template-rows: minmax(0, 1fr); }
  #abd-main > .stage { min-height: 0; }
  /* the index strips: beside the page, never over it; the tabs sit in the middle, top to bottom */
  .rail { width: 0; display: flex; flex-direction: column; justify-content: center; gap: 8px; background: #5f6670; overflow: visible; }
  .rail:has(.etab:not([hidden])) { width: 30px; }
  .rail.left { align-items: flex-start; } .rail.right { align-items: flex-end; }
  .snapzone { position: fixed; top: 0; bottom: 0; width: 70px; z-index: 59; display: none; pointer-events: none;
    background: linear-gradient(90deg, rgba(36,83,199,.28), rgba(36,83,199,0)); }
  .snapzone.right { right: 0; transform: scaleX(-1); } .snapzone.left { left: 0; }
  .snapzone.show { display: block; } .snapzone.hot { background: linear-gradient(90deg, rgba(36,83,199,.6), rgba(36,83,199,0)); }
  /* a tab like an index tab on a binder page: flat where it joins its side, rounded where it sticks out */
  .etab { writing-mode: vertical-rl; border: 1px solid color-mix(in srgb, var(--acc) 60%, #fff); cursor: pointer; color: #fff;
    background: linear-gradient(90deg, var(--acc), color-mix(in srgb, var(--acc) 70%, #000)); padding: 12px 5px; width: 27px;
    font: 700 11px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: .07em; text-transform: uppercase; box-shadow: 0 3px 10px rgba(0,0,0,.35); }
  .rail.left .etab { border-right: 0; border-radius: 8px 0 0 8px; transform: rotate(180deg); }   /* turned, so its flat side meets the panels */
  .rail.right .etab { border-right: 0; border-radius: 8px 0 0 8px; }
  .etab:hover { filter: brightness(1.15); width: 30px; }
  .dock { display: flex; flex-direction: column; min-height: 0; height: 100%; gap: 4px; background: #e2e6ec; }
  .dock:empty { display: none; }
  .fp { display: flex; flex-direction: column; min-height: 0; background: #fff; border-top: 4px solid var(--acc); overflow: hidden; }
  .dock .fp { flex: 0 0 auto; } .dock .fp.grow { flex: 1 1 0; }
  .fp.float { position: fixed; z-index: 60; border: 1px solid #b9c0cc; border-top: 4px solid var(--acc); border-radius: 8px;
    box-shadow: 0 10px 32px rgba(20,30,50,.28); resize: both; min-width: 220px; min-height: 90px; }
  .fp.min { display: none; }
  .fp.drag { opacity: .88; transition: none; }
  .fp-hd { display: flex; align-items: center; gap: 4px; padding: 3px 4px 3px 9px; background: color-mix(in srgb, var(--acc) 12%, #fff);
    border-bottom: 1px solid #e3e7ee; cursor: grab; user-select: none; flex: none; }
  .fp-hd:active { cursor: grabbing; }
  .fp-hd b { flex: 1; font: 700 12px system-ui, "Segoe UI", sans-serif; color: color-mix(in srgb, var(--acc) 75%, #000); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fp-hd button { border: 0; background: none; cursor: pointer; font-size: 13px; line-height: 1; padding: 3px 6px; border-radius: 5px; color: #3b4352; }
  .fp-hd button:hover { background: rgba(0,0,0,.08); }
  .fp-bd { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: auto; }
  .fp-bd > .opts, .fp-bd > .pick { flex: 1; min-height: 0; border: 0; width: auto; }
  .fp:not(.grow) .fp-bd > .opts { flex: none; overflow: visible; }
  .dock .fp-bd { overflow: auto; }`;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const railL = mk('div', 'rail left'), railR = mk('div', 'rail right'), dockL = mk('div', 'dock left'), dockR = mk('div', 'dock right');
  railL.title = 'Drop a panel here to snap it to the left'; railR.title = 'Drop a panel here to snap it to the right';
  const stage = $('#stage'), main = mk('div'); main.id = 'abd-main';
  stage.parentNode.insertBefore(main, stage); main.append(dockL, railL, stage, railR, dockR);
  const zoneL = mk('div', 'snapzone left'), zoneR = mk('div', 'snapzone right'); document.body.append(zoneL, zoneR);

  const P = new Map();
  const keep = () => {
    const o = {}; P.forEach((p, id) => { o[id] = { side: p.side, float: p.float, open: p.open, x: p.x, y: p.y, w: p.w, h: p.h }; });
    o._order = { left: [...dockL.children].map((e) => e.dataset.id), right: [...dockR.children].map((e) => e.dataset.id) };
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* full */ }
  };
  const relayout = () => { window.dispatchEvent(new Event('resize')); };
  const clampFloat = (p) => {
    p.w = Math.min(p.w, innerWidth - 20); p.h = Math.min(p.h, innerHeight - 20);
    p.x = Math.max(0, Math.min(p.x, innerWidth - 80)); p.y = Math.max(0, Math.min(p.y, innerHeight - 40));
  };

  function place(p) {
    const f = p.frame;
    f.classList.toggle('min', !p.open); f.classList.toggle('float', !!p.float); f.classList.toggle('grow', !!p.grow);
    if (p.float) {
      clampFloat(p);
      if (f.parentNode !== document.body || f.parentNode === null) document.body.append(f);
      Object.assign(f.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
    } else {
      Object.assign(f.style, { left: '', top: '', height: '', width: p.w + 'px' });
      const d = p.side === 'left' ? dockL : dockR; if (f.parentNode !== d) d.append(f);
    }
    // its tab, on its side, while shrunk
    p.tabEl.hidden = p.open;
    const rail = p.side === 'left' ? railL : railR; if (p.tabEl.parentNode !== rail) rail.append(p.tabEl);
    p.flip.title = p.side === 'left' ? 'Send to the right side' : 'Send to the left side';
    p.pin.textContent = p.float ? '📌' : '⧉'; p.pin.title = p.float ? 'Snap it back to its side' : 'Float it (drag the title bar to move it)';
  }
  const all = () => { P.forEach(place); keep(); relayout(); };

  function sideOfX(x) { return x < innerWidth / 2 ? 'left' : 'right'; }

  PANELS.forEach((c) => {
    const body = $(c.el); if (!body) return;
    const s = saved[c.id] || {};
    const p = { ...c, side: s.side || c.side, float: !!s.float, open: s.open !== false, x: s.x ?? 160, y: s.y ?? 80, w: s.w || c.w, h: s.h || 520 };
    const f = mk('section', 'fp'); f.dataset.id = c.id; f.style.setProperty('--acc', c.accent);
    const hd = mk('div', 'fp-hd'); hd.title = c.tip + ' · drag to move; let go at the left or right edge to snap it there';
    const bt = (t, tip, fn) => { const b = mk('button', '', t); b.type = 'button'; b.title = tip; b.onclick = (e) => { e.stopPropagation(); fn(); }; b.onpointerdown = (e) => e.stopPropagation(); return b; };
    p.flip = bt('⇄', '', () => { p.side = p.side === 'left' ? 'right' : 'left'; if (p.float) p.x = p.side === 'left' ? 40 : innerWidth - p.w - 40; all(); });
    p.pin = bt('⧉', '', () => { if (p.float) p.float = false; else { const r = f.getBoundingClientRect(); p.float = true; p.x = r.left + 30; p.y = r.top + 30; p.w = r.width; p.h = Math.max(160, Math.min(r.height, innerHeight - 120)); } all(); });
    const minB = bt('▁', 'Shrink to a tab on its side (click the tab to bring it back)', () => { p.open = false; all(); });
    hd.append(mk('b', '', c.title), p.flip, p.pin, minB);
    const bd = mk('div', 'fp-bd');
    body.parentNode.insertBefore(f, body); bd.append(body); f.append(hd, bd);
    p.frame = f;
    p.tabEl = mk('button', 'etab', c.tab); p.tabEl.type = 'button'; p.tabEl.style.setProperty('--acc', c.accent);
    p.tabEl.title = `Open ${c.title} (${c.tip.toLowerCase()})`;
    p.tabEl.onclick = () => { p.open = true; all(); };
    // a floating panel's size, as you pull its corner
    new ResizeObserver(() => { if (p.float && p.open) { const r = f.getBoundingClientRect(); if (r.width > 0) { p.w = Math.round(r.width); p.h = Math.round(r.height); keepSoon(); } } }).observe(f);
    // drag by the title bar
    hd.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const r = f.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
      let moving = false;
      const mv = (ev) => {
        if (!moving) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; moving = true;
          if (!p.float) { p.float = true; p.w = r.width; p.h = Math.max(160, Math.min(r.height, innerHeight - 120)); }
          f.classList.add('drag'); }
        p.x = ev.clientX - dx; p.y = ev.clientY - dy; place(p);
        zoneL.classList.add('show'); zoneR.classList.add('show');
        zoneL.classList.toggle('hot', ev.clientX < SNAP); zoneR.classList.toggle('hot', ev.clientX > innerWidth - SNAP);
      };
      const up = (ev) => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        [zoneL, zoneR].forEach((z) => z.classList.remove('show', 'hot')); f.classList.remove('drag');
        if (!moving) return;
        if (ev.clientX < SNAP || ev.clientX > innerWidth - SNAP) {
          p.side = ev.clientX < SNAP ? 'left' : 'right'; p.float = false;
          // put it among that side's panels by height
          const d = p.side === 'left' ? dockL : dockR, after = [...d.children].find((c2) => c2 !== f && c2.getBoundingClientRect().top + c2.getBoundingClientRect().height / 2 > ev.clientY);
          d.insertBefore(f, after || null);
        } else p.side = sideOfX(ev.clientX);
        all();
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    };
    hd.ondblclick = () => p.pin.click();
    P.set(c.id, p);
  });
  let kT = 0; const keepSoon = () => { clearTimeout(kT); kT = setTimeout(keep, 300); };

  // the saved order of each side
  const ord = saved._order || {};
  ['left', 'right'].forEach((sd) => (ord[sd] || []).forEach((id) => { const p = P.get(id); if (p && !p.float && p.side === sd) (sd === 'left' ? dockL : dockR).append(p.frame); }));
  P.forEach(place); relayout();
  addEventListener('resize', () => P.forEach((p) => { if (p.float) place(p); }));

  window.ABD_panels = {
    open: (id, on = true) => { const p = P.get(id); if (p) { p.open = on; all(); } },
    reset: () => { localStorage.removeItem(KEY); location.reload(); },
    list: () => [...P.values()].map((p) => ({ id: p.id, side: p.side, float: p.float, open: p.open })),
  };
})();
