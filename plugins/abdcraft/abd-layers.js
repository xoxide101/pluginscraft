/* ABDCraft: Layers, like Photoshop's. Everything on the page is a layer: each text, each placed picture, the spot
   pictures, the pictures flowing along, the border's lines, and the paper. Each layer can be shown or hidden (the eye),
   locked (it can't be picked or moved on the page), faded (opacity), blended, renamed, and moved up or down.
   Kept in the design (S.lay), so undo, saving and every export follow it: a hidden layer is not saved or printed.
   S.lay = { order: [keys, top first], p: { key: { hide, lock, op, blend, name } } }
   keys: 'txt:ID' · 'stk:ID' (ID = the item's own lid) · 'spots' · 'flow' · 'lines' · 'paper' */
(function () {
  'use strict';
  const box = document.getElementById('p-layers'); if (!box || !window.ABD) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat(9).forEach((c) => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const BORDER = { spots: ['Spot pictures', 'The pictures on the 16 anchor points', 'spots'], flow: ['Flowing pictures', 'The pictures flowing along the border', 'flow'], lines: ['Border lines', 'The border’s lines and shape', 'lines'], paper: ['Paper', 'The white page under everything (hidden: see-through when saved as PNG or SVG)', 'page'] };
  const BLENDS = [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-burn', 'Colour burn'], ['color-dodge', 'Colour dodge'], ['difference', 'Difference'], ['luminosity', 'Luminosity']];
  const lay = () => { if (!S.lay || typeof S.lay !== 'object') S.lay = { order: [], p: {} }; S.lay.order = S.lay.order || []; S.lay.p = S.lay.p || {}; return S.lay; };
  const uid = () => Math.random().toString(36).slice(2, 9);
  // every item gets its own layer id (a copied picture gets a new one)
  function ids() { const seen = new Set(); [S.stk, S.txt || []].forEach((l) => l.forEach((t) => { if (!t.lid || seen.has(t.lid)) t.lid = uid(); seen.add(t.lid); })); }
  // the layers now, top first: known ones keep their place, new ones go on top (as in Photoshop)
  function order() {
    ids(); const L = lay(), have = [...(S.txt || []).map((t) => 'txt:' + t.lid), ...S.stk.map((t) => 'stk:' + t.lid), 'spots', 'flow', 'lines', 'paper'];
    const set = new Set(have), kept = L.order.filter((k) => set.has(k)), fresh = have.filter((k) => !kept.includes(k));
    const items = fresh.filter((k) => k.includes(':')), fixed = fresh.filter((k) => !k.includes(':'));
    let o = [...items, ...kept];
    fixed.forEach((k) => { const at = ['spots', 'flow', 'lines', 'paper'].indexOf(k), after = o.findIndex((x) => ['spots', 'flow', 'lines', 'paper'].indexOf(x) > at); o.splice(after < 0 ? o.length : after, 0, k); });
    L.order = o; return o;
  }
  const P = (k) => lay().p[k] || {};
  const find = (k) => { const [kind, id] = k.split(':'); if (kind === 'txt') { const i = (S.txt || []).findIndex((t) => t.lid === id); return i < 0 ? null : { kind, i, t: S.txt[i] }; } if (kind === 'stk') { const i = S.stk.findIndex((t) => t.lid === id); return i < 0 ? null : { kind, i, t: S.stk[i] }; } return { kind: k }; };
  const nameOf = (k) => { const p = P(k); if (p.name) return p.name; const f = find(k); if (!f) return k; if (f.kind === 'txt') return String(f.t.text || 'Text').split('\n')[0].slice(0, 32) || 'Text'; if (f.kind === 'stk') return (ICONS[f.t.id] || ['Picture'])[0]; return BORDER[k][0]; };
  let picked = null;   // the chosen layer (key)

  // ---------------------------------------------------------------- drawing, in layer order (bottom first)
  function compose(W, H, screen, parts) {
    const o = order(); let out = '';
    if (!screen && window.ABD_text && ABD_text.defs) out += ABD_text.defs();
    for (let n = o.length - 1; n >= 0; n--) {
      const k = o[n], p = P(k); if (p.hide) continue;
      let s = '';
      if (k === 'paper') s = `<rect width="${W}" height="${H}" fill="#fff"/>`;
      else if (k === 'lines' || k === 'flow' || k === 'spots') s = parts[k] || '';
      else { const f = find(k); if (!f) continue; s = f.kind === 'stk' ? parts.stk(f.i) : (window.ABD_text ? ABD_text.one(f.i, W, H) : ''); }
      if (!s) continue;
      const op = p.op == null ? 100 : p.op, bl = p.blend && p.blend !== 'normal' ? p.blend : '';
      out += op < 100 || bl ? `<g${op < 100 ? ` opacity="${(op / 100).toFixed(2)}"` : ''}${bl ? ` style="mix-blend-mode:${bl}"` : ''}>${s}</g>` : s;
    }
    if (screen && P('paper').hide) out = `<rect width="${W}" height="${H}" fill="url(#abdChk)"/>` + out;   // see-through shown as a checkerboard
    return (screen && P('paper').hide ? '<defs><pattern id="abdChk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="8" fill="#e6e8ee"/><rect x="8" y="8" width="8" height="8" fill="#e6e8ee"/></pattern></defs>' : '') + out;
  }
  // on the page: hidden or locked layers can't be picked
  const can = (k, t) => { if (k === 'txt' || k === 'stk') { ids(); k = k + ':' + t.lid; } const p = P(k); return !p.hide && !p.lock; };
  const stkTopDown = () => order().filter((k) => k.startsWith('stk:')).map((k) => find(k)).filter((f) => f && can('stk', f.t)).map((f) => f.i);

  // ---------------------------------------------------------------- changing layers (each change can be undone)
  const setP = (k, patch) => { snap(); const L = lay(); L.p = { ...L.p, [k]: { ...P(k), ...patch } }; refresh(); };
  function move(k, to) { snap(); const o = order().slice(), i = o.indexOf(k); if (i < 0) return; o.splice(i, 1); o.splice(Math.max(0, Math.min(o.length, to)), 0, k); lay().order = o; refresh(); }
  function choose(k) {
    picked = k; const f = find(k);
    if (f && f.kind === 'stk') { if (window.ABD_text && ABD_text.picked >= 0) ABD_text.pick(-1); cur = f.i; foot(); }
    else if (f && f.kind === 'txt') { cur = -1; ABD_text.pick(f.i); }
    else { cur = -1; if (window.ABD_text && ABD_text.picked >= 0) ABD_text.pick(-1); }
    draw(); paint();
  }
  function dup(k) {
    const f = find(k); if (!f || !f.t) return; snap(); const c = JSON.parse(JSON.stringify(f.t)); c.lid = uid(); c.fx = Math.min(0.97, c.fx + 0.02); c.fy = Math.min(0.97, c.fy + 0.02);
    (f.kind === 'stk' ? S.stk : S.txt).push(c); const o = order(), nk = f.kind + ':' + c.lid; o.splice(o.indexOf(nk), 1); o.splice(o.indexOf(k), 0, nk); lay().p[nk] = { ...P(k), name: P(k).name ? P(k).name + ' copy' : undefined }; picked = nk; refresh();
  }
  function del(k) {
    const f = find(k); if (!f || !f.t) return; snap(); (f.kind === 'stk' ? S.stk : S.txt).splice(f.i, 1); delete lay().p[k];
    if (f.kind === 'stk') cur = -1; else if (window.ABD_text) ABD_text.pick(-1); picked = null; refresh();
  }
  function solo(k) {   // Alt+click the eye: only this one (again: all back)
    snap(); const o = order(), others = o.filter((x) => x !== k), allOff = others.every((x) => P(x).hide);
    const L = lay(); L.p = { ...L.p }; o.forEach((x) => { L.p[x] = { ...P(x), hide: x === k ? false : !allOff }; }); refresh();
  }

  // ---------------------------------------------------------------- the panel
  const thumb = (k) => {
    const f = find(k), s = 'width:30px;height:30px;flex:none;border:1px solid #d3d7e2;border-radius:4px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;font:700 14px system-ui;color:#4b5366';
    if (f && f.kind === 'stk' && ICONS[f.t.id]) { const d = E('div', { style: s }); d.innerHTML = svgOf(f.t.id).replace('<svg ', '<svg width="24" height="24" '); return d; }
    if (f && f.kind === 'txt') return E('div', { style: s + `;font-family:'${f.t.font}',serif;color:${f.t.color || '#1d2330'}` }, 'T');
    const d = E('div', { style: s }); d.innerHTML = ABD.ico ? ABD.ico(BORDER[k][2], 18) : ''; if (k === 'paper') d.style.background = '#fff'; return d;
  };
  const icoBtn = (txt, tip, on, act) => E('button', { type: 'button', title: tip, style: `width:22px;height:22px;flex:none;border:0;border-radius:4px;background:${on ? '#e8ecf6' : 'transparent'};cursor:pointer;font-size:13px;line-height:22px;padding:0;color:${on ? '#1d2330' : '#a3abbb'}`, onclick: act }, txt);
  let list = null, ctl = null, dragK = null;
  function paint() {
    if (!list) return; const o = order(), sc = list.scrollTop; list.innerHTML = '';
    if (picked && !o.includes(picked)) picked = null;
    o.forEach((k, n) => {
      const p = P(k), on = picked === k, f = find(k);
      const eye = icoBtn(p.hide ? '◌' : '👁', 'Show or hide this layer (Alt+click: only this one)', !p.hide, (e) => { e.stopPropagation(); if (e.altKey) solo(k); else setP(k, { hide: !p.hide }); });
      const lock = icoBtn(p.lock ? '🔒' : '🔓', p.lock ? 'Locked: can’t be picked or moved on the page (click to unlock)' : 'Lock it so it can’t be picked or moved on the page', !!p.lock, (e) => { e.stopPropagation(); setP(k, { lock: !p.lock }); });
      const nm = E('span', { style: `flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${p.hide ? 'color:#a3abbb' : ''}`, title: (f && f.kind ? (BORDER[k] ? BORDER[k][1] : f.kind === 'txt' ? 'A text' : 'A placed picture') : '') + ' · double-click to rename' }, nameOf(k));
      nm.ondblclick = (e) => { e.stopPropagation(); const v = prompt('Layer name', nameOf(k)); if (v != null) setP(k, { name: v.trim() || undefined }); };
      const r = E('div', { draggable: 'true', 'data-k': k, style: `display:flex;align-items:center;gap:6px;padding:3px 4px;border-radius:6px;cursor:pointer;font:12.5px system-ui;border:1px solid ${on ? '#2453c7' : 'transparent'};background:${on ? '#e9effc' : n % 2 ? '#fafbfd' : '#fff'}`, onclick: () => choose(k) },
        eye, thumb(k), nm, (p.op != null && p.op < 100) ? E('span', { title: 'Opacity', style: 'font-size:10.5px;color:#8a93a5' }, p.op + '%') : null, (p.blend && p.blend !== 'normal') ? E('span', { title: 'Blend', style: 'font-size:10.5px;color:#8a93a5' }, 'ƒ') : null, lock);
      r.ondragstart = (e) => { dragK = k; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k); r.style.opacity = '.5'; };
      r.ondragend = () => { dragK = null; r.style.opacity = ''; list.querySelectorAll('[data-k]').forEach((x) => { x.style.boxShadow = ''; }); };
      r.ondragover = (e) => { if (!dragK || dragK === k) return; e.preventDefault(); const up = e.offsetY < r.offsetHeight / 2; r.style.boxShadow = up ? 'inset 0 2px 0 #2453c7' : 'inset 0 -2px 0 #2453c7'; r.dataset.up = up ? '1' : ''; };
      r.ondragleave = () => { r.style.boxShadow = ''; };
      r.ondrop = (e) => { e.preventDefault(); r.style.boxShadow = ''; if (!dragK || dragK === k) return; const o2 = order().filter((x) => x !== dragK), at = o2.indexOf(k) + (r.dataset.up ? 0 : 1); const d = dragK; dragK = null; move(d, at); };
      list.append(r);
    });
    list.scrollTop = sc;
    // the chosen layer's settings
    const k = picked, p = k ? P(k) : {};
    ctl.querySelectorAll('[data-need]').forEach((x) => { x.disabled = !k || (x.dataset.need === 'item' && !(k && k.includes(':'))); x.style.opacity = x.disabled ? '.45' : ''; });
    const op = ctl.querySelector('[data-op]'), opv = ctl.querySelector('[data-opv]'), bl = ctl.querySelector('[data-bl]');
    if (document.activeElement !== op) op.value = p.op == null ? 100 : p.op; opv.textContent = (p.op == null ? 100 : p.op) + '%'; bl.value = p.blend || 'normal';
  }
  function build() {
    box.innerHTML = ''; box.style.cssText = 'display:flex;flex-direction:column;min-height:0;height:100%;font:12px system-ui;color:#1d2330';
    const op = E('input', { type: 'range', min: 0, max: 100, step: 1, 'data-op': '', 'data-need': 'any', title: 'Opacity of the chosen layer', style: 'flex:1;min-width:0',
      oninput: (e) => { if (!picked) return; const L = lay(); L.p = { ...L.p, [picked]: { ...P(picked), op: +e.target.value } }; ctl.querySelector('[data-opv]').textContent = e.target.value + '%'; draw(); },
      onpointerdown: () => snap(), onchange: () => refresh() });
    const bl = E('select', { 'data-bl': '', 'data-need': 'any', title: 'How the chosen layer mixes with what is under it (blend mode)', style: 'max-width:110px', onchange: (e) => picked && setP(picked, { blend: e.target.value }) }, BLENDS.map(([v, l]) => E('option', { value: v }, l)));
    ctl = E('div', { style: 'display:flex;align-items:center;gap:6px;padding:2px 2px 6px;flex-wrap:wrap' }, bl, E('span', { style: 'color:#4b5366', title: 'Opacity' }, 'Opacity'), op, E('span', { 'data-opv': '', style: 'width:34px;text-align:right;color:#4b5366' }, '100%'));
    list = E('div', { style: 'flex:1;min-height:60px;overflow-y:auto;border:1px solid #d3d7e2;border-radius:6px;padding:3px;background:#fff' });
    const b = (t, tip, need, act) => E('button', { type: 'button', class: 'btn', title: tip, 'data-need': need || null, style: 'font-size:12px;padding:3px 8px', onclick: act }, t);
    const foot2 = E('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;padding-top:6px' },
      b('▲', 'Move the chosen layer up', 'any', () => { const o = order(); picked && move(picked, o.indexOf(picked) - 1); }),
      b('▼', 'Move the chosen layer down', 'any', () => { const o = order(); picked && move(picked, o.indexOf(picked) + 1); }),
      b('＋ Text', 'A new text layer', null, () => ABD.run('t.add')),
      b('＋ Picture', 'A new picture layer (import clip art)', null, () => ABD.run('c.import')),
      b('Duplicate', 'Copy the chosen text or picture layer', 'item', () => picked && dup(picked)),
      b('Delete', 'Delete the chosen text or picture layer', 'item', () => picked && del(picked)),
      b('Show all', 'Show every layer and unlock them all', null, () => { snap(); const L = lay(); L.p = Object.fromEntries(Object.entries(L.p).map(([kk, v]) => [kk, { ...v, hide: false, lock: false }])); refresh(); }));
    box.append(ctl, list, foot2,
      E('div', { style: 'font-size:10.5px;color:#8a93a5;padding-top:5px' }, 'Top of the list = on top. Drag to reorder · 👁 show/hide (Alt+click: only this one) · 🔒 lock · double-click a name to rename.'));
    paint();
  }
  if (ABD.icons && !ABD.icons.layers) ABD.icons.layers = 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5';
  build();
  // the page's own choice wins: a picked text or picture becomes the chosen layer
  const onPage = () => { if (window.ABD_text && ABD_text.picked >= 0 && S.txt[ABD_text.picked]) { ids(); return 'txt:' + S.txt[ABD_text.picked].lid; } if (cur >= 0 && S.stk[cur]) { ids(); return 'stk:' + S.stk[cur].lid; } return null; };
  let raf = 0; ABD.onUpdate(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const k = onPage(); if (k) picked = k; else if (picked && picked.includes(':')) picked = null; paint(); }); });
  ABD.addCmd('pn.layers', { l: 'Layers panel', i: 'layers', tip: 'Show or shrink the Layers panel (F7)', key: 'F7', run: () => window.ABD_panels && ABD_panels.open('layers') });
  ABD.addMenuItem('View', 'pn.layers', 0);
  addEventListener('keydown', (e) => { if (e.key === 'F7' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (window.ABD_panels) ABD_panels.open('layers'); } });
  window.ABD_layers = { compose, can, stkTopDown, order, choose, get picked() { return picked; } };
  if (typeof draw === 'function') draw();
})();
