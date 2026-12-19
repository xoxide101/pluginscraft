// ABDCraft text boxes and the Font & Character ribbon (after PressCraft's): text kept in the design (S.txt), drawn as
// real SVG text at any DPI; the fonts it uses are put inside every saved SVG / PNG / PDF so they print as chosen.
// Click a text to pick it, drag to move, the corner to size, double-click to change the words, Delete to take it off.
(() => {
  'use strict';
  const PT = IN / 72;                                    // design units in a point
  const T = () => (S.txt = S.txt || []);
  let tc = -1;                                           // the text picked
  const sel = () => T()[tc] || null;
  const DEF = { text: 'Your text', fx: 0.32, fy: 0.44, font: 'Playfair Display', size: 36, weight: 400, italic: false, slant: 0, hs: 100, vs: 100,
    track: 0, lead: 1.2, base: 0, pos: '', cs: '', ul: false, st: false, ol: false, color: '#1d2330', stroke: '#ffffff', sw: 0, hl: '', align: 'left' };
  const WIDTHS = [['XS', 'Extra condensed (65%)', 65], ['S', 'Condensed (78%)', 78], ['SM', 'Semi-condensed (88%)', 88], ['M', 'Regular (100%)', 100],
    ['ML', 'Semi-expanded (115%)', 115], ['L', 'Expanded (132%)', 132], ['XL', 'Wide (155%)', 155]];
  const SYSTEM = ['Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Trebuchet MS', 'Courier New', 'Impact', 'Segoe UI'];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---- how a text looks
  const shown = (t) => { const s = t.text || ''; return t.cs === 'upper' ? s.toUpperCase() : t.cs === 'lower' ? s.toLowerCase() : t.cs === 'title' ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s; };
  const sizeU = (t) => t.size * PT * (t.pos ? 0.62 : 1);
  const mctx = document.createElement('canvas').getContext('2d');
  function geom(t) {
    const su = sizeU(t), tr = t.track / 1000 * su, lh = t.lead * su;
    mctx.font = `${t.italic ? 'italic ' : ''}${t.weight} ${su}px "${t.font}"`;
    try { mctx.fontVariantCaps = t.cs === 'smallcaps' ? 'small-caps' : 'normal'; mctx.letterSpacing = tr + 'px'; } catch { /* older */ }
    const lines = shown(t).split('\n'), ws = lines.map((l) => mctx.measureText(l).width);
    const mw = Math.max(su * 0.3, ...ws);
    return { su, tr, lh, lines, ws, mw, w: mw * t.hs / 100, h: Math.max(1, lines.length) * lh * t.vs / 100 };
  }
  const shiftU = (t) => (t.pos === 'sup' ? -0.33 * t.size * PT : t.pos === 'sub' ? 0.14 * t.size * PT : 0) - t.base * PT;
  function textSvg(t, W, H) {
    const g = geom(t), x0 = t.fx * W, y0 = t.fy * H, sx = t.hs / 100, sy = t.vs / 100;
    const anchor = t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start', ax = t.align === 'center' ? g.mw / 2 : t.align === 'right' ? g.mw : 0;
    const deco = [t.ul && 'underline', t.st && 'line-through', t.ol && 'overline'].filter(Boolean).join(' ');
    let hl = '';
    if (t.hl) g.lines.forEach((l, i) => { const lw = g.ws[i], lx = ax - (anchor === 'middle' ? lw / 2 : anchor === 'end' ? lw : 0);
      hl += `<rect x="${lx - g.su * 0.06}" y="${i * g.lh + shiftU(t)}" width="${lw + g.su * 0.12}" height="${g.lh}" fill="${t.hl}"/>`; });
    const spans = g.lines.map((l, i) => `<tspan x="${ax}" y="${i * g.lh + g.su * 0.82 + (g.lh - g.su) / 2 + shiftU(t)}">${esc(l) || ' '}</tspan>`).join('');
    return `<g transform="translate(${x0} ${y0}) skewX(${-t.slant}) scale(${sx} ${sy})">${hl}<text xml:space="preserve" font-family="'${esc(t.font)}'" font-size="${g.su}" font-weight="${t.weight}"` +
      ` font-style="${t.italic ? 'italic' : 'normal'}" letter-spacing="${g.tr}" text-anchor="${anchor}"${t.cs === 'smallcaps' ? ' font-variant="small-caps"' : ''}${deco ? ` text-decoration="${deco}"` : ''}` +
      ` fill="${t.color}"${t.sw > 0 ? ` stroke="${t.stroke}" stroke-width="${t.sw * PT}" paint-order="stroke" stroke-linejoin="round"` : ''}>${spans}</text></g>`;
  }
  // a text's box on the page (before slant)
  const box = (t, W, H) => { const g = geom(t); return { x: t.fx * W, y: t.fy * H + Math.min(0, shiftU(t)), w: g.w, h: g.h + Math.abs(shiftU(t)) }; };

  // ---- the fonts inside saved files: each family's own files, read once (fonts/fonts.css lists them)
  let faces = null; const data = {};   // family → [{style, weight, url}], family → '@font-face…' with the data
  async function readFaces() {
    if (faces) return faces; faces = {};
    try { const css = await (await fetch('fonts/fonts.css')).text();
      css.replace(/@font-face\s*{([^}]*)}/g, (m, b) => { const f = (b.match(/font-family:\s*'([^']+)'/) || [])[1], u = (b.match(/url\(([^)]+)\)/) || [])[1];
        if (f && u) (faces[f] = faces[f] || []).push({ style: (b.match(/font-style:\s*(\w+)/) || [, 'normal'])[1], weight: (b.match(/font-weight:\s*([\d ]+)/) || [, '400'])[1], range: (b.match(/unicode-range:\s*([^;]+)/) || [, ''])[1], url: u }); return m; });
    } catch { /* opened without a server: the fonts on screen only */ }
    return faces;
  }
  const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  async function keepFont(fam) {
    if (data[fam] !== undefined) return; data[fam] = '';
    const fc = (await readFaces())[fam]; if (!fc) return;
    const parts = await Promise.all(fc.map(async (f) => { try { const r = await fetch('fonts/' + f.url); if (!r.ok) return '';
      return `@font-face{font-family:'${fam}';font-style:${f.style};font-weight:${f.weight};${f.range ? `unicode-range:${f.range};` : ''}src:url(data:font/woff2;base64,${b64(await r.arrayBuffer())}) format('woff2')}`; } catch { return ''; } }));
    data[fam] = parts.join('');
  }
  const loadFont = (t) => { keepFont(t.font); if (document.fonts) document.fonts.load(`${t.italic ? 'italic ' : ''}${t.weight} 20px "${t.font}"`).then((l) => { if (l.length) draw(); }).catch(() => {}); };

  // ---- drawn into the page (index.html's drawSvg calls this)
  window.ABD_textSvg = (W, H, screen) => {
    const list = T(); if (!list.length) return '';
    let o = '';
    if (!screen) { const fams = [...new Set(list.map((t) => t.font))], css = fams.map((f) => data[f] || '').join(''); if (css) o += `<defs><style>${css}</style></defs>`; }
    list.forEach((t) => { o += textSvg(t, W, H); });
    const t = sel();
    if (screen && t && !(ABD_text.marks)) { const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k, b = box(t, W, H), hs = 5 * u;
      o += `<rect x="${b.x - 3 * u}" y="${b.y - 3 * u}" width="${b.w + 6 * u}" height="${b.h + 6 * u}" fill="none" stroke="#2453c7" stroke-width="${u}" stroke-dasharray="${3 * u} ${2 * u}"/>` +
        `<rect x="${b.x + b.w + 3 * u - hs}" y="${b.y + b.h + 3 * u - hs}" width="${hs * 2}" height="${hs * 2}" fill="#fff" stroke="#2453c7" stroke-width="${u}"/>`; }
    return o;
  };

  // ---- on the page: pick, move, size
  const hit = (p) => { const list = T(); for (let i = list.length - 1; i >= 0; i--) { if (window.ABD_layers && !ABD_layers.can('txt', list[i])) continue; const b = box(list[i], p.W, p.H); if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return i; } return -1; };
  const onCorner = (p) => { const t = sel(); if (!t) return false; const b = box(t, p.W, p.H), u = 1 / p.k; return Math.abs(p.x - (b.x + b.w + 3 * u)) < 9 * u && Math.abs(p.y - (b.y + b.h + 3 * u)) < 9 * u; };
  function pick(i) { tc = i; if (i >= 0) { cur = -1; if (typeof foot === 'function') foot(); } draw(); ABD.update(); }
  window.ABD_textDown = (e) => {
    const p = toPage(e);
    const corner = onCorner(p), i = corner ? tc : hit(p);
    if (i < 0) { if (tc >= 0) pick(-1); return false; }
    e.preventDefault(); if (i !== tc) pick(i);
    const t = sel(), b0 = box(t, p.W, p.H), s0 = t.size, ox = p.x - t.fx * p.W, oy = p.y - t.fy * p.H; let moved = false;
    const mv = (ev) => { const q = toPage(ev); if (!moved) { snap(); moved = true; }
      if (corner) { const f = Math.max((q.x - b0.x) / Math.max(1, b0.w), (q.y - b0.y) / Math.max(1, b0.h)); t.size = Math.max(4, Math.min(1000, Math.round(s0 * f * 2) / 2)); }
      else { t.fx = (q.x - ox) / q.W; t.fy = (q.y - oy) / q.H; if (window.ABD_snapPt) { const s = ABD_snapPt(t.fx * q.W, t.fy * q.H, q, ev); t.fx = s.x / q.W; t.fy = s.y / q.H; } }
      draw(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (moved) ABD.update(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    return true;
  };
  const paper = $('#paper');
  paper.addEventListener('dblclick', (e) => { const i = hit(toPage(e)); if (i >= 0) { pick(i); edit(); } });
  paper.addEventListener('pointermove', (e) => { const p = toPage(e); if (onCorner(p)) paper.style.cursor = 'nwse-resize'; else if (hit(p) >= 0) paper.style.cursor = 'move'; });

  // ---- changing the words: a box over the text
  function edit() {
    const t = sel(); if (!t) return;
    const [W, H] = size(), pr = $('#paper').getBoundingClientRect(), k = pr.width / W, b = box(t, W, H);
    const ta = document.createElement('textarea'); ta.value = t.text;
    Object.assign(ta.style, { position: 'fixed', zIndex: 80, left: pr.left + b.x * k - 4 + 'px', top: pr.top + b.y * k - 4 + 'px', minWidth: Math.max(160, b.w * k + 12) + 'px', minHeight: Math.max(40, b.h * k + 10) + 'px',
      font: `${t.italic ? 'italic ' : ''}${t.weight} ${Math.max(11, sizeU(t) * k)}px "${t.font}"`, color: t.color, background: 'rgba(255,255,255,.95)', border: '2px solid #2453c7', borderRadius: '6px', padding: '2px', outline: 'none', resize: 'both' });
    ta.title = 'Type the words (Enter for a new line) · Ctrl+Enter or click away: done · Esc: leave it as it was';
    document.body.append(ta); ta.focus(); ta.select();
    let done = false;
    const finish = (keepIt) => { if (done) return; done = true; if (keepIt && ta.value !== t.text) { snap(); t.text = ta.value; } ta.remove(); draw(); ABD.update(); };
    ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') finish(false); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) finish(true); });
    ta.addEventListener('blur', () => finish(true));
  }

  // ---- keys: Delete takes it off, arrows nudge it (Shift: 10×), Esc lets go
  addEventListener('keydown', (e) => {
    const t = sel(); if (!t || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); const i = tc, go = () => { snap(); T().splice(i, 1); tc = -1; draw(); ABD.update(); }; if (window.ABD_ask) ABD_ask('this text', go); else go(); return; }
    if (e.key === 'Escape') { pick(-1); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { const [W, H] = size(), st = (e.shiftKey ? 10 : 1) * PT; snap(); t.fx += d[0] * st / W; t.fy += d[1] * st / H; draw(); e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  // ---- the commands
  const set = (k, v) => { const t = sel(); if (!t) return; snap(); t[k] = v; if (k === 'font' || k === 'weight' || k === 'italic') loadFont(t); draw(); ABD.update(); };
  const flip = (k) => { const t = sel(); if (t) set(k, !t[k]); };
  const none = () => !sel();
  const I = ABD.icons;
  Object.assign(I, { text: 'M5 5h14M12 5v14M9 19h6', edit: 'M4 20h4L19 9l-4-4L4 16z', bold: 'M7 5h6a3.5 3.5 0 010 7H7zM7 12h7a3.5 3.5 0 010 7H7z', ital: 'M10 5h8M6 19h8M14 5l-4 14',
    back: 'M6 5h8M10 19h8M10 5l4 14', reg: 'M9 5v14M9 5h5M9 19h5', sup: 'M4 18l6-8M4 10l6 8M15 4h4l-4 5h4', sub: 'M4 14l6-8M4 6l6 8M15 15h4l-4 5h4',
    ul: 'M7 4v7a5 5 0 0010 0V4M5 20h14', st: 'M16 7a4 3 0 00-8 0c0 4 8 3 8 7a4 3 0 01-8 0M4 12h16', ol: 'M7 9v7a5 5 0 0010 0V9M5 4h14',
    al: 'M4 6h16M4 10h10M4 14h16M4 18h10', ac: 'M4 6h16M7 10h10M4 14h16M7 18h10', ar: 'M4 6h16M10 10h10M4 14h16M10 18h10', caps: 'M4 18l4-12 4 12M5.5 14h5M14 18V9h3a2.2 2.2 0 010 4.5h-3' });
  const C = (id, l, i, tip, run, on, dis = none) => ABD.addCmd(id, { l, i, tip, run, on, dis });
  C('t.add', 'Add text', 'text', 'A text box on the page (double-click it to change the words)', () => { snap(); T().push({ ...DEF, ...(sel() ? { font: sel().font, size: sel().size, color: sel().color } : {}) }); pick(T().length - 1); loadFont(sel()); edit(); }, null, () => false);
  C('t.edit', 'Change the words', 'edit', 'Change the words of the picked text (or double-click it)', () => edit());
  C('t.del', 'Delete text', 'del', 'Take the picked text off the page', () => { const i = tc; if (i < 0) return; const go = () => { snap(); T().splice(i, 1); tc = -1; draw(); ABD.update(); }; if (window.ABD_ask) ABD_ask('this text', go); else go(); });
  C('t.bold', 'Bold', 'bold', 'Bold (700) or back to regular (400)', () => { const t = sel(); set('weight', t.weight >= 600 ? 400 : 700); }, () => sel() && sel().weight >= 600);
  C('t.regular', 'Regular', 'reg', 'Upright: no italic, no slant', () => { const t = sel(); snap(); t.italic = false; t.slant = 0; loadFont(t); draw(); ABD.update(); }, () => sel() && !sel().italic && !sel().slant);
  C('t.italic', 'Italic', 'ital', 'The font’s italic', () => flip('italic'), () => sel() && sel().italic);
  C('t.back', 'Backslant', 'back', 'Leaning back (−14°)', () => set('slant', sel().slant === -14 ? 0 : -14), () => sel() && sel().slant === -14);
  C('t.sup', 'Superscript', 'sup', 'Small and raised', () => set('pos', sel().pos === 'sup' ? '' : 'sup'), () => sel() && sel().pos === 'sup');
  C('t.sub', 'Subscript', 'sub', 'Small and lowered', () => set('pos', sel().pos === 'sub' ? '' : 'sub'), () => sel() && sel().pos === 'sub');
  [['upper', 'UPPER'], ['lower', 'lower'], ['title', 'Title Case'], ['smallcaps', 'Small Caps']].forEach(([k, l]) =>
    C('t.' + k, l, 'caps', `${l} (shown so; the words you typed stay as they are)`, () => set('cs', sel().cs === k ? '' : k), () => sel() && sel().cs === k));
  C('t.ul', 'Underline', 'ul', 'A line under', () => flip('ul'), () => sel() && sel().ul);
  C('t.st', 'Strikethrough', 'st', 'A line through', () => flip('st'), () => sel() && sel().st);
  C('t.ol', 'Overline', 'ol', 'A line over', () => flip('ol'), () => sel() && sel().ol);
  [['left', 'al', 'Left'], ['center', 'ac', 'Centre'], ['right', 'ar', 'Right']].forEach(([k, i, l]) => C('t.' + k, l, i, `Lines lined up ${l.toLowerCase()}`, () => set('align', k), () => sel() && sel().align === k));

  // ---- the ribbon's own controls (a number box with its unit, a font list, colours…)
  const E = (t, a, ...kids) => { const e = document.createElement(t); for (const k in a || {}) { const v = a[k]; if (v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x != null)); return e; };
  const num = (key, label, unit, min, max, step, tip, w = 54) => () => { const i = E('input', { type: 'number', min, max, step, 'data-t': key, title: tip, style: `width:${w}px;font:12px system-ui;padding:2px 4px;border:1px solid #c9cedb;border-radius:5px`,
    onchange: () => { const v = Math.max(+min, Math.min(+max, +i.value)); if (isFinite(v)) set(key, v); } });
    return E('label', { title: tip, style: 'display:flex;align-items:center;gap:4px;font-size:11.5px;margin:1px 0;white-space:nowrap' }, E('span', { style: 'min-width:0;color:#4b5366' }, label), i, unit ? E('span', { style: 'color:#8a93a5' }, unit) : null); };
  ABD.addCtl('@t.font', () => { const s = E('select', { 'data-t': 'font', title: 'The font', style: 'width:170px', onchange: () => set('font', s.value) });
    const groups = {}; (window.CRAFT_FONTS || []).forEach(([f, g]) => { (groups[g] = groups[g] || []).push(f); }); groups['On this computer'] = SYSTEM;
    Object.entries(groups).forEach(([g, l]) => s.append(E('optgroup', { label: g }, l.map((f) => E('option', { value: f, style: `font-family:'${f}'` }, f))))); return s; });
  ABD.addCtl('@t.size', num('size', 'Size', 'pt', 4, 1000, 0.5, 'The size in points (72 an inch)'));
  ABD.addCtl('@t.weight', () => { const s = E('select', { 'data-t': 'weight', title: 'How heavy: 300 Light to 900 Black', onchange: () => set('weight', +s.value) },
    [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semi-bold'], [700, 'Bold'], [800, 'Extra-bold'], [900, 'Black']].map(([v, l]) => E('option', { value: v }, `${v} ${l}`))); return s; });
  ABD.addCtl('@t.slant', num('slant', 'Slant', '°', -25, 25, 1, 'Slant angle: below 0 leans back, above 0 leans forward'));
  ABD.addCtl('@t.widths', () => E('div', { style: 'display:flex;gap:1px;margin:2px 0' }, WIDTHS.map(([l, n, v]) => E('button', { type: 'button', class: 'rbtn', 'data-w': v, title: `Character width: ${n}`, style: 'padding:2px 5px', onclick: () => { const t = sel(); if (!t) return; snap(); t.hs = v; draw(); ABD.update(); } }, l))));
  ABD.addCtl('@t.hs', num('hs', 'H', '%', 20, 400, 1, 'Horizontal scale: wider or narrower letters', 48));
  ABD.addCtl('@t.vs', num('vs', 'V', '%', 20, 400, 1, 'Vertical scale: taller or shorter letters', 48));
  ABD.addCtl('@t.base', num('base', 'Shift', 'pt', -200, 200, 0.5, 'Baseline shift: up (above 0) or down, in points', 48));
  ABD.addCtl('@t.track', num('track', 'Kerning', '', -120, 600, 5, 'Kerning / tracking: the space between letters, in 1/1000 of the size (−120 to +600)'));
  ABD.addCtl('@t.lead', num('lead', 'Leading', '×', 0.8, 2.5, 0.05, 'Leading: the space between lines, times the size (0.8 to 2.5)'));
  const col = (key, label, tip) => () => { const c = E('input', { type: 'color', 'data-t': key, title: tip, style: 'width:30px;height:22px;padding:0 1px;border:1px solid #c9cedb;border-radius:4px', oninput: () => set(key, c.value) });
    return E('label', { title: tip, style: 'display:flex;align-items:center;gap:4px;font-size:11.5px;margin:1px 0' }, E('span', { style: 'min-width:46px;color:#4b5366' }, label), c); };
  ABD.addCtl('@t.color', col('color', 'Colour', 'The letters’ colour'));
  ABD.addCtl('@t.stroke', () => { const c = col('stroke', 'Outline', 'The outline’s colour')(); c.append(num('sw', '', 'pt', 0, 40, 0.25, 'The outline’s thickness in points (0: none)', 44)()); return c; });
  ABD.addCtl('@t.hl', () => { const c = E('input', { type: 'color', 'data-t': 'hlc', title: 'Highlight colour', value: '#fff59d', style: 'width:30px;height:22px;padding:0 1px;border:1px solid #c9cedb;border-radius:4px', oninput: () => set('hl', c.value) });
    const ck = E('input', { type: 'checkbox', 'data-t': 'hlon', title: 'A highlight behind the letters', onchange: () => set('hl', ck.checked ? c.value : '') });
    return E('label', { title: 'A highlight behind the letters', style: 'display:flex;align-items:center;gap:4px;font-size:11.5px;margin:1px 0' }, ck, E('span', { style: 'min-width:0;color:#4b5366' }, 'Highlight'), c); });

  ABD.addTab('font', 'Font & Character', [
    ['Text', ['t.add:big', 't.edit', 't.del', 'b.text']],
    ['Font', ['@t.font', '@t.size', '@t.weight']],
    ['Style & slant', ['t.regular', 't.italic', 't.back', '@t.slant', 't.bold']],
    ['Character width', ['@t.widths', '@t.hs', '@t.vs']],
    ['Position', ['t.sup', 't.sub', '@t.base']],
    ['Case', ['t.upper', 't.lower', 't.title', 't.smallcaps']],
    ['Lines', ['t.ul', 't.st', 't.ol']],
    ['Spacing', ['@t.track', '@t.lead']],
    ['Colour', ['@t.color', '@t.stroke', '@t.hl']],
    ['Align', ['t.left', 't.center', 't.right']],
  ], 'pictures');
  ABD.addMenuItem('Insert', 't.add', 0);

  // the ribbon's boxes show the picked text's values (and rest when nothing is picked)
  ABD.onUpdate(() => {
    const t = sel();
    document.querySelectorAll('#abd-top [data-t]').forEach((i) => {
      const k = i.dataset.t; i.disabled = !t; if (!t) return;
      if (k === 'hlon') i.checked = !!t.hl; else if (k === 'hlc') { if (t.hl) i.value = t.hl; } else if (document.activeElement !== i) i.value = t[k];
    });
    document.querySelectorAll('#abd-top [data-w]').forEach((b) => { b.disabled = !t; b.classList.toggle('on', !!t && +b.dataset.w === t.hs); });
  });

  // ---- the Text tab in the Settings panel: the picked text's words, font and size in pt, px, mm or inches
  const SZU = { pt: ['pt', 'Points (72 an inch)', (p) => p, (v) => v, 1], px: ['px', 'Pixels at the design’s DPI', (p) => p / 72 * docDpi(), (v) => v * 72 / docDpi(), 0],
    mm: ['mm', 'Millimetres', (p) => p / 72 * 25.4, (v) => v * 72 / 25.4, 2], in: ['in', 'Inches', (p) => p / 72, (v) => v * 72, 3] };
  let szU = localStorage.getItem('abdcraft-textunit') || 'pt'; if (!SZU[szU]) szU = 'pt';
  const row = (label, tip, ...ctl) => E('label', { title: tip, style: 'display:flex;align-items:center;gap:6px;margin:4px 0' }, E('span', { style: 'min-width:86px;color:#4b5366' }, label), ...ctl);
  const inp = (key, attrs, tip, conv) => { const i = E('input', { ...attrs, 'data-tt': key, title: tip, style: 'width:70px;font:12px system-ui;padding:2px 4px;border:1px solid #c9cedb;border-radius:5px', onchange: () => { const v = +i.value; if (isFinite(v)) set(key, conv ? conv(v) : v); } }); return i; };
  function textPane() {
    const t = sel(), box2 = E('div', {});
    box2.append(E('div', { style: 'display:flex;gap:6px;margin:2px 0 6px' }, E('button', { type: 'button', class: 'btn', title: 'A text box on the page', onclick: () => ABD.run('t.add') }, '＋ Add text'),
      t ? E('button', { type: 'button', class: 'btn', title: 'Take the picked text off the page', onclick: () => ABD.run('t.del') }, 'Delete') : null));
    const list = T();
    if (list.length > 1 || (list.length && !t)) box2.append(row('Text on page', 'Pick a text to change it', E('select', { style: 'flex:1;min-width:0', onchange: (e) => pick(+e.target.value) },
      E('option', { value: -1 }, list.length + ' text' + (list.length === 1 ? '' : 's') + ' — pick one'), list.map((x, i) => E('option', { value: i, ...(i === tc ? { selected: '' } : {}) }, (i + 1) + '. ' + String(x.text).split('\n')[0].slice(0, 30))))));
    if (!t) { box2.append(E('div', { class: 'note', style: 'color:#6f7890;font-size:11.5px;margin-top:6px' }, 'Pick a text on the page (or add one) to set its words, font and size here. The Font & Character ribbon has every other setting.')); return box2; }
    const ta = E('textarea', { 'data-tt': 'text', rows: 3, title: 'The words (Enter: a new line)', style: 'width:100%;box-sizing:border-box;font:13px system-ui;border:1px solid #c9cedb;border-radius:6px;padding:4px',
      onchange: () => set('text', ta.value) }); ta.value = t.text;
    box2.append(E('div', { class: 'note', style: 'font-weight:700;font-size:10.5px;text-transform:uppercase;color:#077568;margin-top:4px' }, 'Words'), ta);
    const fs = E('select', { 'data-tt': 'font', title: 'The font', style: 'flex:1;min-width:0', onchange: () => set('font', fs.value) });
    const groups = {}; (window.CRAFT_FONTS || []).forEach(([f, g]) => { (groups[g] = groups[g] || []).push(f); }); groups['On this computer'] = SYSTEM;
    Object.entries(groups).forEach(([g, l]) => fs.append(E('optgroup', { label: g }, l.map((f) => E('option', { value: f, style: `font-family:'${f}'`, ...(f === t.font ? { selected: '' } : {}) }, f)))));
    const u = SZU[szU];
    const us = E('select', { title: 'The unit for the size', style: 'width:auto', onchange: () => { szU = us.value; localStorage.setItem('abdcraft-textunit', szU); build(); } },
      Object.entries(SZU).map(([k, x]) => E('option', { value: k, title: x[1], ...(k === szU ? { selected: '' } : {}) }, x[0])));
    const si = inp('size', { type: 'number', min: 0, step: szU === 'px' ? 1 : szU === 'pt' ? 0.5 : 0.1 }, `The size in ${u[1].toLowerCase()} (the letters’ em height)`, (v) => Math.max(1, Math.min(2000, u[3](v))));
    si.value = +u[2](t.size).toFixed(u[4]); si.dataset.unit = szU;
    const ws = E('select', { 'data-tt': 'weight', title: 'How heavy', onchange: () => set('weight', +ws.value) }, [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semi-bold'], [700, 'Bold'], [800, 'Extra-bold'], [900, 'Black']].map(([v, l]) => E('option', { value: v, ...(v === t.weight ? { selected: '' } : {}) }, `${v} ${l}`)));
    const sizeNote = E('span', { 'data-tt': 'sizenote', style: 'color:#8a93a5;font-size:11px' });
    box2.append(E('div', { class: 'note', style: 'font-weight:700;font-size:10.5px;text-transform:uppercase;color:#077568;margin-top:8px' }, 'Font and size'),
      row('Font', 'The font', fs), row('Size', 'The size, in the unit you pick', si, us), E('div', { style: 'margin:-2px 0 4px 92px' }, sizeNote), row('Weight', 'How heavy', ws),
      row('Italic', 'The font’s italic', E('input', { type: 'checkbox', 'data-tt': 'italic', ...(t.italic ? { checked: '' } : {}), onchange: (e) => set('italic', e.target.checked) })),
      row('Kerning', 'The space between letters, in 1/1000 of the size', inp('track', { type: 'number', min: -120, max: 600, step: 5 }, 'Kerning / tracking (−120 to +600)')),
      row('Leading', 'The space between lines, times the size', inp('lead', { type: 'number', min: 0.8, max: 2.5, step: 0.05 }, 'Leading (0.8 to 2.5)')),
      row('Colour', 'The letters’ colour', E('input', { type: 'color', 'data-tt': 'color', value: t.color, oninput: (e) => set('color', e.target.value) })),
      row('Align', 'How the lines line up', E('select', { 'data-tt': 'align', onchange: (e) => set('align', e.target.value) }, [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(([v, l]) => E('option', { value: v, ...(v === t.align ? { selected: '' } : {}) }, l)))));
    requestAnimationFrame(syncPane);
    return box2;
  }
  function syncPane() {
    const t = sel(); if (!t) return;
    document.querySelectorAll('#otbox [data-tt]').forEach((i) => {
      if (document.activeElement === i) return; const k = i.dataset.tt;
      if (k === 'size') { const u = SZU[i.dataset.unit || szU]; i.value = +u[2](t.size).toFixed(u[4]); }
      else if (k === 'sizenote') { const pt = t.size; i.textContent = `= ${+pt.toFixed(1)} pt · ${Math.round(pt / 72 * docDpi())} px at ${docDpi()} DPI · ${(pt / 72 * 25.4).toFixed(1)} mm`; }
      else if (k === 'italic') i.checked = !!t.italic; else if (k in t) i.value = t[k];
    });
  }
  if (typeof OTABS !== 'undefined' && typeof PANES !== 'undefined') {
    OTABS.push(['text', 'Text']); PANES.text = textPane;
    let lastPick = tc;
    ABD.onUpdate(() => { if (typeof optTab === 'undefined' || optTab !== 'text') return; if (tc !== lastPick || T().length !== textPane.n) { lastPick = tc; textPane.n = T().length; build(); } else syncPane(); });
    ABD.addCmd('b.text', { l: 'Text and fonts', i: 'text', tip: 'The Text tab of the Settings panel', run: () => { if (window.ABD_panels) ABD_panels.open('border'); setOptTab('text'); } });
    if (typeof build === 'function') build();
  }

  T().forEach(loadFont);
  window.ABD_text = { pick, edit, boxes: (W, H) => T().map((t) => box(t, W, H)), get picked() { return tc; }, list: () => T(),
    // for layers (abd-layers.js): one text, the fonts a saved file needs, the picked text's box
    one: (i, W, H) => T()[i] ? textSvg(T()[i], W, H) : '',
    defs: () => { const css = [...new Set(T().map((t) => t.font))].map((f) => data[f] || '').join(''); return css ? `<defs><style>${css}</style></defs>` : ''; },
    marks: (W, H) => { const t = sel(); if (!t) return ''; const k = $('#paper').getBoundingClientRect().width / W || 1, u = 1 / k, b = box(t, W, H), hs = 5 * u;
      return `<rect x="${b.x - 3 * u}" y="${b.y - 3 * u}" width="${b.w + 6 * u}" height="${b.h + 6 * u}" fill="none" stroke="#2453c7" stroke-width="${u}" stroke-dasharray="${3 * u} ${2 * u}"/>` +
        `<rect x="${b.x + b.w + 3 * u - hs}" y="${b.y + b.h + 3 * u - hs}" width="${hs * 2}" height="${hs * 2}" fill="#fff" stroke="#2453c7" stroke-width="${u}"/>`; } };
  ABD.update();
})();
