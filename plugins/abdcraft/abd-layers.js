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
  const BORDER = { ink: ['Drawing', 'Pen, pencil and highlighter strokes (Draw ribbon)', 'pen'], pieces: ['Border segments', 'The border style’s segments and every frame layer (Anchor points › Segments). Under the corners by default: drag to change', 'pieces'], corners: ['Border corners', 'The border style’s corners and welds. Over the segments by default (corners are the top blend): drag to change', 'pieces'], spots: ['Spot pictures', 'The pictures on the 16 anchor points', 'spots'], flow: ['Flowing pictures', 'The pictures flowing along the border', 'flow'], lines: ['Border lines', 'The border’s lines and shape', 'lines'], paper: ['Paper', 'The white page under everything (hidden: see-through when saved as PNG or SVG)', 'page'] };
  const BLENDS = [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-burn', 'Colour burn'], ['color-dodge', 'Colour dodge'], ['difference', 'Difference'], ['luminosity', 'Luminosity']];
  const lay = () => { if (!S.lay || typeof S.lay !== 'object') S.lay = { order: [], p: {} }; S.lay.order = S.lay.order || []; S.lay.p = S.lay.p || {}; return S.lay; };
  const uid = () => Math.random().toString(36).slice(2, 9);
  // every item gets its own layer id (a copied picture gets a new one)
  function ids() { const seen = new Set(); [S.stk, S.txt || []].forEach((l) => l.forEach((t) => { if (!t.lid || seen.has(t.lid)) t.lid = uid(); seen.add(t.lid); })); }
  // the layers now, top first: known ones keep their place, new ones go on top (as in Photoshop)
  function order() {
    ids(); const L = lay(), have = [...(S.txt || []).map((t) => 'txt:' + t.lid), ...S.stk.map((t) => 'stk:' + t.lid), ...(S.pl || []).map((l) => 'pnt:' + l.lid), ...(S.ink && S.ink.some((s) => !s.L) ? ['ink'] : []), ...(window.ABD_styles && ABD_styles.any() ? ['corners', 'pieces'] : []), 'spots', 'flow', 'lines', 'paper'];
    const set = new Set(have), kept = L.order.filter((k) => set.has(k)), fresh = have.filter((k) => !kept.includes(k));
    const items = fresh.filter((k) => k.includes(':')), fixed = fresh.filter((k) => !k.includes(':'));
    let o = [...items, ...kept];
    fixed.forEach((k) => { const FX = ['ink', 'spots', 'flow', 'corners', 'pieces', 'lines', 'paper'], at = FX.indexOf(k), after = o.findIndex((x) => FX.indexOf(x) > at); o.splice(after < 0 ? o.length : after, 0, k); });
    L.order = o; return o;
  }
  const P = (k) => lay().p[k] || {};
  const find = (k) => { const [kind, id] = k.split(':'); if (kind === 'txt') { const i = (S.txt || []).findIndex((t) => t.lid === id); return i < 0 ? null : { kind, i, t: S.txt[i] }; } if (kind === 'stk') { const i = S.stk.findIndex((t) => t.lid === id); return i < 0 ? null : { kind, i, t: S.stk[i] }; } if (kind === 'pnt') { const i = (S.pl || []).findIndex((t) => t.lid === id); return i < 0 ? null : { kind, i, t: S.pl[i] }; } return { kind: k }; };
  const nameOf = (k) => { const p = P(k); if (p.name) return p.name; const f = find(k); if (!f) return k; if (f.kind === 'txt') return String(f.t.text || 'Text').split('\n')[0].slice(0, 32) || 'Text'; if (f.kind === 'stk') return (ICONS[f.t.id] || ['Picture'])[0]; if (f.kind === 'pnt') return f.t.name || 'Paint layer'; return BORDER[k][0]; };
  let picked = null;   // the chosen layer (key)

  // ---------------------------------------------------------------- drawing, in layer order (bottom first)
  function compose(W, H, screen, parts) {
    const o = order(); let out = '';
    if (!screen && window.ABD_text && ABD_text.defs) out += ABD_text.defs();
    for (let n = o.length - 1; n >= 0; n--) {
      const k = o[n], p = P(k); if (p.hide) continue;
      let s = '';
      if (k === 'paper') s = `<rect width="${W}" height="${H}" fill="#fff"/>`;
      else if (k === 'lines' && window.ABD_styles && ABD_styles.replaces()) continue;   // a border style in its place
      else if (k === 'pieces') s = window.ABD_styles ? ABD_styles.svg(W, H, (o.includes('corners') ? 'segs' : undefined)) : '';
      else if (k === 'corners') s = window.ABD_styles ? ABD_styles.svg(W, H, 'corners') : '';
      else if (k === 'lines' || k === 'flow' || k === 'spots') s = parts[k] || '';
      else if (k === 'ink') s = window.ABD_ink ? ABD_ink.svg(screen) : '';
      else { const f = find(k); if (!f) continue; s = f.kind === 'pnt' ? (window.ABD_ink ? ABD_ink.svg(screen, f.t.lid) : '') : f.kind === 'stk' ? parts.stk(f.i) : (window.ABD_text ? ABD_text.one(f.i, W, H) : ''); }
      if (!s) continue;
      if ((k === 'pieces' || k === 'corners') && s && parts.wrap) s = parts.wrap(s);   // accents (Settings › Accent) fade the pieces too
      if (p.aa === false) s = `<g shape-rendering="crispEdges" style="image-rendering:pixelated">${s}</g>`;   // anti-alias off: hard pixel edges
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
    if (f.kind === 'pnt') { c.name = (f.t.name || 'Layer') + ' copy'; S.ink.filter((x) => x.L === f.t.lid).forEach((x) => S.ink.push({ ...JSON.parse(JSON.stringify(x)), id: uid(), L: c.lid })); S.pl.push(c); }
    else (f.kind === 'stk' ? S.stk : S.txt).push(c); const o = order(), nk = f.kind + ':' + c.lid; o.splice(o.indexOf(nk), 1); o.splice(o.indexOf(k), 0, nk); lay().p[nk] = { ...P(k), name: P(k).name ? P(k).name + ' copy' : undefined }; picked = nk; refresh();
  }
  function del(k) {
    const f = find(k); if (!f || !f.t) return; if (window.ABD_ask) return ABD_ask('the layer “' + nameOf(k) + '”', () => delNow(k)); delNow(k);
  }
  function delNow(k) {
    const f = find(k); if (!f || !f.t) return; snap(); if (f.kind === 'pnt') { S.pl.splice(f.i, 1); S.ink = (S.ink || []).filter((x) => x.L !== f.t.lid); } else (f.kind === 'stk' ? S.stk : S.txt).splice(f.i, 1); delete lay().p[k];
    if (f.kind === 'stk') cur = -1; else if (window.ABD_text) ABD_text.pick(-1); picked = null; refresh();
  }
  function solo(k) {   // Alt+click the eye: only this one (again: all back)
    snap(); const o = order(), others = o.filter((x) => x !== k), allOff = others.every((x) => P(x).hide);
    const L = lay(); L.p = { ...L.p }; o.forEach((x) => { L.p[x] = { ...P(x), hide: x === k ? false : !allOff }; }); refresh();
  }

  // ---------------------------------------------------------------- the panel (compact, like PressCraft's and Photoshop's)
  const SV = (d, sz = 14, extra = '') => `<svg viewBox="0 0 16 16" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"${extra}>${d}</svg>`;
  const IC = {
    paint: SV('<path d="M10.5 2.5l3 3-5.5 5.5-3-3z"/><path d="M5 8.5L3.6 9.9c-1.2 1.2-1 3.3-.6 3.8.5.4 2.6.6 3.8-.6L8 11.5"/>', 14),
    eye: SV('<path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8s-2.6 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
    eyeOff: SV('<path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8s-2.6 4.5-6.5 4.5S1.5 8 1.5 8z"/><path d="M2.5 13.5l11-11"/>', 14, ' opacity=".5"'),
    lock: SV('<rect x="3.5" y="7" width="9" height="6.5" rx="1.3" fill="currentColor" fill-opacity=".22"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>', 12),
    unlock: SV('<rect x="3.5" y="7" width="9" height="6.5" rx="1.3"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0"/>', 12, ' opacity=".35"'),
    up: SV('<path d="M8 13V3M4 7l4-4 4 4"/>'), down: SV('<path d="M8 3v10M4 9l4 4 4-4"/>'),
    text: SV('<path d="M3 4h7M6.5 4v9M11 9v5M8.5 11.5h5"/>'), pic: SV('<rect x="2" y="3" width="12" height="10" rx="1.5"/><circle cx="6" cy="6.5" r="1.2"/><path d="M2.5 12l4-4 3 3 2-2 2.5 2.5"/>'),
    dup: SV('<rect x="5" y="5" width="8.5" height="8.5" rx="1.3"/><path d="M3 10.5V3.8C3 3.3 3.3 3 3.8 3h6.7"/>'), del: SV('<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9"/>'),
    all: SV('<path d="M1.5 8s2.6-4.5 6.5-4.5S14.5 8 14.5 8s-2.6 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/><path d="M11.5 1.5l1 1 2-2" stroke-width="1.3"/>') };
  const thumb = (k) => {
    const f = find(k), s = 'width:20px;height:20px;flex:none;border:1px solid #d3d7e2;border-radius:3px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;font:700 12px system-ui;color:#4b5366';
    if (f && f.kind === 'stk' && ICONS[f.t.id]) { const d = E('div', { style: s }); d.innerHTML = svgOf(f.t.id).replace('<svg ', '<svg width="16" height="16" '); return d; }
    if (f && f.kind === 'txt') return E('div', { style: s + `;font-family:'${f.t.font}',serif;color:${f.t.color || '#1d2330'}` }, 'T');
    if ((f && f.kind === 'pnt') || k === 'ink') { const lid = f && f.t ? f.t.lid : null, L = (S.ink || []).filter((x) => (lid ? x.L === lid : !x.L)), b = window.ABD_ink && L.length ? ABD_ink.bbox(L) : null, d = E('div', { style: s + ';background-image:linear-gradient(45deg,#eef0f4 25%,transparent 25%,transparent 75%,#eef0f4 75%),linear-gradient(45deg,#eef0f4 25%,transparent 25%,transparent 75%,#eef0f4 75%);background-size:6px 6px;background-position:0 0,3px 3px' });
      if (b) { const m = Math.max(b.w, b.h) * 0.08 + 2; d.innerHTML = `<svg viewBox="${b.x - m} ${b.y - m} ${b.w + 2 * m} ${b.h + 2 * m}" width="18" height="18" preserveAspectRatio="xMidYMid meet">${ABD_ink.svg(false, lid)}</svg>`; } return d; }
    const d = E('div', { style: s }); d.innerHTML = ABD.ico ? ABD.ico(BORDER[k][2], 14) : ''; return d;
  };
  const ib = (html, tip, act, st = '') => { const b = E('button', { type: 'button', title: tip, 'aria-label': tip, style: `display:inline-flex;align-items:center;justify-content:center;width:22px;height:20px;flex:none;border:0;border-radius:4px;background:transparent;cursor:pointer;padding:0;color:#4b5366;${st}`, onclick: (e) => { e.stopPropagation(); act(e); } }); b.innerHTML = html; b.onmouseenter = () => { if (!b.disabled) b.style.background = '#e8ecf6'; }; b.onmouseleave = () => { b.style.background = 'transparent'; }; return b; };
  const need = (b, v) => { b.setAttribute('data-need', v); return b; };
  let list = null, ctl = null, dragK = null;
  function paint() {
    if (!list) return; const o = order(), sc = list.scrollTop; list.innerHTML = '';
    if (picked && !o.includes(picked)) picked = null;
    o.forEach((k) => {
      const p = P(k), on = picked === k, f = find(k);
      const eye = ib(p.hide ? IC.eyeOff : IC.eye, 'Show or hide (Alt+click: only this one)', (e) => { if (e.altKey) solo(k); else setP(k, { hide: !p.hide }); }, p.hide ? 'color:#94a3b8' : 'color:#0d7377');
      const lock = ib(p.lock ? IC.lock : IC.unlock, p.lock ? 'Locked: can’t be picked or moved on the page (click to unlock)' : 'Lock: can’t be picked or moved on the page', () => setP(k, { lock: !p.lock }), p.lock ? 'color:#d97706' : '');
      const nm = E('span', { style: `flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:${on ? 600 : 400};${p.hide ? 'opacity:.45' : ''}`, title: (BORDER[k] ? BORDER[k][1] : f && f.kind === 'txt' ? 'A text' : 'A placed picture') + ' · double-click to rename' }, nameOf(k));
      nm.ondblclick = (e) => { e.stopPropagation(); const v = prompt('Layer name', nameOf(k)); if (v != null) setP(k, { name: v.trim() || undefined }); };
      const tag = [p.op != null && p.op < 100 ? p.op + '%' : '', p.blend && p.blend !== 'normal' ? 'ƒ' : ''].filter(Boolean).join(' ');
      const r = E('div', { draggable: 'true', 'data-k': k, style: `display:flex;align-items:center;gap:4px;height:24px;padding:0 3px;border-radius:4px;cursor:pointer;font:12px system-ui;border:1px solid ${on ? '#0d9488' : 'transparent'};background:${on ? 'rgba(13,148,136,.12)' : 'transparent'}`, onclick: () => choose(k) },
        eye, thumb(k), nm, tag ? E('span', { title: 'Opacity / blend', style: 'font-size:10px;color:#8a93a5' }, tag) : null, lock);
      r.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); picked = k; paint(); if (typeof menu !== 'function') return; const item = k.includes(':');
        menu(e.clientX, e.clientY, [{ head: 'Layer: ' + nameOf(k) }, { label: p.hide ? 'Show it' : 'Hide it', act: () => setP(k, { hide: !p.hide }) }, { label: p.lock ? 'Unlock it' : 'Lock it', act: () => setP(k, { lock: !p.lock }) },
          { label: 'Rename…', act: () => { const v = prompt('Layer name', nameOf(k)); if (v != null) setP(k, { name: v.trim() || undefined }); } },
          { label: 'Move up', act: () => move(k, order().indexOf(k) - 1) }, { label: 'Move down', act: () => move(k, order().indexOf(k) + 1) }, { sep: 1 },
          { label: 'Duplicate', dis: !item, act: () => dup(k) }, { label: item ? 'Delete this layer' : 'Delete this layer (the border’s own layers can only be hidden)', dis: !item, act: () => del(k) }]); };
      r.onmouseenter = () => { if (!on) r.style.background = '#f3f5f9'; }; r.onmouseleave = () => { if (!on) r.style.background = 'transparent'; };
      r.ondragstart = (e) => { dragK = k; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k); r.style.opacity = '.5'; };
      r.ondragend = () => { dragK = null; r.style.opacity = ''; list.querySelectorAll('[data-k]').forEach((x) => { x.style.boxShadow = ''; }); };
      r.ondragover = (e) => { if (!dragK || dragK === k) return; e.preventDefault(); const up = e.offsetY < r.offsetHeight / 2; r.style.boxShadow = up ? 'inset 0 2px 0 #0d9488' : 'inset 0 -2px 0 #0d9488'; r.dataset.up = up ? '1' : ''; };
      r.ondragleave = () => { r.style.boxShadow = ''; };
      r.ondrop = (e) => { e.preventDefault(); r.style.boxShadow = ''; if (!dragK || dragK === k) return; const o2 = order().filter((x) => x !== dragK), at = o2.indexOf(k) + (r.dataset.up ? 0 : 1); const d = dragK; dragK = null; move(d, at); };
      list.append(r);
    });
    list.scrollTop = sc;
    const k = picked, p = k ? P(k) : {};
    box.querySelectorAll('[data-need]').forEach((x) => { x.disabled = !k || (x.dataset.need === 'item' && !(k && k.includes(':'))); x.style.opacity = x.disabled ? '.35' : ''; x.style.cursor = x.disabled ? 'default' : 'pointer'; });
    const op = ctl.querySelector('[data-op]'), bl = ctl.querySelector('[data-bl]'), aa = ctl.querySelector('[data-aa]'); if (aa) aa.checked = p.aa !== false;
    if (document.activeElement !== op) op.value = p.op == null ? 100 : p.op; bl.value = p.blend || 'normal';
  }
  function build() {
    box.innerHTML = ''; box.style.cssText = 'display:flex;flex-direction:column;min-height:0;height:100%;font:12px system-ui;color:#1d2330;padding:0 2px';
    const op = E('input', { type: 'number', min: 0, max: 100, step: 5, 'data-op': '', 'data-need': 'any', title: 'Opacity of the chosen layer (0–100 %; the mouse wheel changes it)', style: 'width:52px;font:12px system-ui;padding:1px 3px;border:1px solid #c9cedb;border-radius:4px',
      onfocus: () => snap(), oninput: (e) => { if (!picked) return; const v = Math.max(0, Math.min(100, +e.target.value || 0)); const L = lay(); L.p = { ...L.p, [picked]: { ...P(picked), op: v } }; draw(); }, onchange: () => refresh() });
    const bl = E('select', { 'data-bl': '', 'data-need': 'any', title: 'Blend mode: how the chosen layer mixes with what is under it', style: 'flex:1;min-width:0;font:12px system-ui', onchange: (e) => picked && setP(picked, { blend: e.target.value }) }, BLENDS.map(([v, l]) => E('option', { value: v }, l)));
    ctl = E('div', { style: 'display:flex;align-items:center;gap:5px;padding:3px 0 4px' }, bl, E('span', { style: 'color:#4b5366', title: 'Opacity' }, 'Opacity'), op, E('span', { style: 'color:#8a93a5' }, '%'),
      E('label', { title: 'Anti-alias: smooth, soft edges on the chosen layer (off: hard pixel edges)', style: 'display:flex;align-items:center;gap:2px;color:#4b5366;cursor:pointer' }, E('input', { type: 'checkbox', 'data-aa': '', 'data-need': 'any', style: 'margin:0', onchange: (e) => picked && setP(picked, { aa: e.target.checked ? undefined : false }) }), 'AA'));
    list = E('div', { style: 'flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;border-top:1px solid #e3e6ee;border-bottom:1px solid #e3e6ee;padding:2px 0' });
    const foot2 = E('div', { style: 'display:flex;align-items:center;gap:1px;padding:3px 0 1px' },
      need(ib(IC.up, 'Move the chosen layer up', () => { picked && move(picked, order().indexOf(picked) - 1); }), 'any'),
      need(ib(IC.down, 'Move the chosen layer down', () => { picked && move(picked, order().indexOf(picked) + 1); }), 'any'),
      E('span', { style: 'width:1px;height:14px;background:#d3d7e2;margin:0 4px' }),
      ib(IC.text, 'New text layer', () => ABD.run('t.add')),
      ib(IC.pic, 'New picture layer (import clip art)', () => ABD.run('c.import')),
      ib(IC.paint, 'New paint layer (for pens and brushes: what you draw goes on the chosen paint layer)', () => { snap(); newPaint(); refresh(); }),
      need(ib(IC.dup, 'Duplicate the chosen text or picture layer', () => picked && dup(picked)), 'item'),
      E('span', { style: 'flex:1' }),
      ib(IC.all, 'Show and unlock every layer', () => { snap(); const L = lay(); L.p = Object.fromEntries(Object.entries(L.p).map(([kk, v]) => [kk, { ...v, hide: false, lock: false }])); refresh(); }),
      need(ib(IC.del, 'Delete the chosen text or picture layer', () => picked && del(picked)), 'item'));
    box.title = 'Top of the list = on top · drag to reorder · eye: show/hide (Alt+click: only this one) · lock · double-click a name to rename';
    box.append(ctl, list, foot2);
    paint();
  }
  if (ABD.icons && !ABD.icons.layers) ABD.icons.layers = 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5';
  build();
  // the page's own choice wins: a picked text or picture becomes the chosen layer
  const onPage = () => { if (window.ABD_text && ABD_text.picked >= 0 && S.txt[ABD_text.picked]) { ids(); return 'txt:' + S.txt[ABD_text.picked].lid; } if (cur >= 0 && S.stk[cur]) { ids(); return 'stk:' + S.stk[cur].lid; } return null; };
  let raf = 0; ABD.onUpdate(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const k = onPage(); if (k) picked = k; else if (picked && /^(stk|txt):/.test(picked)) picked = null; paint(); }); });
  ABD.addCmd('pn.layers', { l: 'Layers panel', i: 'layers', tip: 'Show or shrink the Layers panel (F7)', key: 'F7', run: () => window.ABD_panels && ABD_panels.open('layers') });
  ABD.addMenuItem('View', 'pn.layers', 0);
  addEventListener('keydown', (e) => { if (e.key === 'F7' && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (window.ABD_panels) ABD_panels.open('layers'); } });
  function newPaint(name) {   // a new, empty paint layer on top, chosen (the caller keeps the undo step)
    if (!Array.isArray(S.pl)) S.pl = []; const n = S.pl.reduce((m, l) => Math.max(m, +((l.name || '').match(/^Layer (\d+)$/) || [0, 0])[1]), 0) + 1;
    const l = { lid: uid(), name: name || 'Layer ' + n }; S.pl.push(l); picked = 'pnt:' + l.lid; order(); return l.lid;
  }
  window.ABD_layers = { compose, can, stkTopDown, order, choose, newPaint, get picked() { return picked; } };
  if (typeof draw === 'function') draw();
})();
