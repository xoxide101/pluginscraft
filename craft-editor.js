/* Craft editor · MIT License · Copyright (c) 2026 xoxide101 · written together with Claude (Anthropic's AI model)
   Free to use, change and share; keep this notice. The full text: LICENSE (beside PluginsCraft).

   📝 Craft editor (craft-editor.js): a Word-like rich text editor for every Craft app (mail, notes, labels, pages...).
   Its toolbar is made of groups, like Word's Home tab; an app shows the ones it wants, and adds its own with register():
     style      Style (Normal, Heading 1-3, Quote, Code), Font (opts.fonts, or the mail-safe ones), Size (6-200 pt, as PressCraft),
                Bigger / Smaller (Ctrl+Shift+> / <), Change case, Letter spacing
     font       B I U S, superscript, subscript, text colour, highlight (with White on black / Black on white)
     paragraph  align left / centre / right / justify (Ctrl+L/E/R/J), indent, line and paragraph spacing, shading, bullets, numbering, quote
     insert     a line across, link, picture (in the text), ⊞ table (a size grid), Ω symbols and 😊 emoji (CraftSymbols when the page
                has it, craft-symbols.js + fonts/symbols.js; quick lists when not), ▥ barcode or QR code (CraftBarcode, BarcodeCraft's
                engine craft-barcode.js, put in as a picture so every mail program shows it), date and time
     table      (shown while the cursor is in a table) rows and columns in and out, delete, merge, split, borders, header row, cell alignment
     history    clear formatting, undo, redo (its own history: table changes, shading and backgrounds undo too), paste: clean / keep / text
     background (in insert) a colour, a picture, stationery (our own papers: parchment, linen, notebook, graph, kraft, blueprint,
                watercolour, dots, stars, hearts, leaves, waves, snow, confetti, chalkboard...) or clip art behind the page, table or cells
     clip art   (in insert) a picture from the clip-art library (CraftClipartPicker, clipart-picker.js) into the text
   Clean paste (Word, Google Docs, Excel, web pages): bold, italic, underline, lists, headings, links, tables, alignment stay; fonts,
   classes and Office tags go. Ctrl+Shift+V: text only. Sizes in points (8-72). Drag a cell's right edge for the column width.
   Formatting is written as inline styles (styleWithCSS), so mail programs and other pages show it the same.
   Colours use the Craft colour tool (craft-color-tool.js) when the page has it, a plain colour box when not.
     CraftEditor.attach(contentEditableEl, opts) → api   (an editing box the app already has: the app places api.bar and api.tableBar)
     CraftEditor.mount(el, opts) → api                    (its own toolbar and box: opts.html, opts.height)
     opts.scripts: where the symbols picker and the barcode engine are, loaded the first time they are wanted (bwip-js is big):
       { symbols: ['js/craft-symbols.js'], barcode: ['lib/bwip-js-min.js', 'lib/qrcode.min.js', 'js/craft-barcode.js'] } (these by default)
     opts: { groups: ['style', 'font', ...], changed(), ask(title, text, { input: { value } }) → Promise, toast(text), pictureMax (bytes, 1.5 MB),
             groupClass ('cre-g'), own (true: its own button styles; mount sets it) }
     api: { ed, bar, tableBar, html() (with the page background, if any), setHtml(h), text(), cmd(c, v), focus(), undo(), redo(), destroy(), tools }   (tools: the helpers below, for register)
     CraftEditor.register(id, { group, after, make(tools) → element })   tools: { ed, cmd, saveSel, backSel, blocks, eachBlock, changed,
             ask, toast, btn(label, title, fn), list(title, first, [[v, text]], fn), colour(value, onPick, o), sep() }
*/
(function () {
  if (window.CraftEditor) return;
  const EXTRA = [];   // the tools apps registered: { id, group, after, make }
  let cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true; const s = document.createElement('style');
    s.textContent = `.cre-bar{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.cre-g{display:inline-flex;flex-wrap:wrap;gap:3px;align-items:center}
.cre-own button,.cre-own select{font:12.5px system-ui,sans-serif;color:inherit;background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.4);border-radius:6px;padding:3px 7px;cursor:pointer;min-height:26px}
.cre-own button:hover{background:rgba(127,127,127,.25)}
.cre-box{min-height:220px;padding:10px 12px;border:1px solid rgba(127,127,127,.45);border-radius:8px;outline:none;background:#fff;color:#111;font:14px Arial,Helvetica,sans-serif;line-height:1.4;overflow:auto}
.cre-box table td,.cre-box table th{min-width:24px}
.cre-pop{position:fixed;z-index:2147483000;background:#1d1f26;color:#e8e8ea;border:1px solid rgba(127,127,127,.5);border-radius:10px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.cre-pop button{font:12.5px system-ui,sans-serif;color:inherit;background:rgba(127,127,127,.15);border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:4px 9px;cursor:pointer}
.cre-pop input{font:13px system-ui,sans-serif;width:100%;box-sizing:border-box;padding:5px 7px;border-radius:6px;border:1px solid rgba(127,127,127,.5);background:rgba(127,127,127,.12);color:inherit}
@media (prefers-color-scheme: light){.cre-pop{background:#fbfbf8;color:#1d1f26}}`;
    document.head.append(s);
  }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'html') el.innerHTML = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k === 'class') el.className = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  // a small ask (when the app gives none): title, text, a box → Promise of the text or null
  function askBox(title, text, o) {
    css(); return new Promise((done) => {
      const back = h('div', { style: { position: 'fixed', inset: '0', zIndex: 2147483000, background: 'rgba(0,0,0,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' } });
      const inp = h('input', { type: 'text', value: (o && o.input && o.input.value) || '' }), card = h('div', { class: 'cre-pop', style: { position: 'static', width: 'min(360px,90vw)', display: 'grid', gap: '8px' } },
        h('b', null, title), h('div', { style: { fontSize: '13px', opacity: '.85' } }, text), inp);
      const end = (v) => { back.remove(); done(v); }, row = h('div', { style: { display: 'flex', gap: '6px', justifyContent: 'flex-end' } }, h('button', { type: 'button', onclick: () => end(null) }, 'Cancel'), h('button', { type: 'button', onclick: () => end(inp.value) }, 'OK'));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') end(inp.value); if (e.key === 'Escape') end(null); });
      card.append(row); back.append(card); document.body.append(back); inp.focus(); inp.select();
    });
  }
  function toastBox(t) { const d = h('div', { style: { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 2147483000, background: '#222', color: '#fff', padding: '8px 14px', borderRadius: '8px', font: '13px system-ui' } }, t); document.body.append(d); setTimeout(() => d.remove(), 3200); }
  const TD_CSS = 'border:1px solid #999;padding:4px 8px;vertical-align:top;min-width:24px';
  // clean paste: the meaning stays (bold, italic, underline, lists, headings, links, tables, alignment), the clutter goes
  const KEEP = { P: 'p', DIV: 'p', H1: 'h1', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', BLOCKQUOTE: 'blockquote', PRE: 'pre', UL: 'ul', OL: 'ol', LI: 'li', TABLE: 'table', THEAD: 'tbody', TBODY: 'tbody', TFOOT: 'tbody', TR: 'tr', TD: 'td', TH: 'th', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', SUB: 'sub', SUP: 'sup', A: 'a', BR: 'br', HR: 'hr', IMG: 'img', CODE: 'code' };
  function cleanHtml(src) {
    const doc = new DOMParser().parseFromString(src, 'text/html'), out = document.createElement('div');
    const walk = (n, into) => {
      for (const c of [...n.childNodes]) {
        if (c.nodeType === 3) { into.append(document.createTextNode(c.textContent)); continue; }
        if (c.nodeType !== 1) continue;
        const tag = c.tagName.toUpperCase(); if (/^(STYLE|SCRIPT|META|LINK|TITLE|XML|HEAD|OBJECT|IFRAME|SVG|NOSCRIPT|TEMPLATE)$/.test(tag) || tag.includes(':')) continue;
        const st = c.getAttribute('style') || '', normal = /font-weight\s*:\s*(normal|[1-4]00)/i.test(st); let k = KEEP[tag];
        if ((k === 'b') && normal) k = null;   // (Google Docs wraps everything in a <b style="font-weight:normal">)
        let el = k ? document.createElement(k) : null;
        if (k === 'img') { const s = c.getAttribute('src') || ''; if (!/^(https?:|data:image\/)/i.test(s)) continue; el.setAttribute('src', s); if (c.getAttribute('alt')) el.setAttribute('alt', c.getAttribute('alt')); const w = c.getAttribute('width'); if (w && /^\d+$/.test(w)) el.setAttribute('width', w); el.style.maxWidth = '100%'; into.append(el); continue; }
        if (k === 'br' || k === 'hr') { into.append(el); continue; }
        if (k === 'a') { const hf = c.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:|#)/i.test(hf)) el.setAttribute('href', hf); else el = null; }
        if (k === 'td' || k === 'th') { for (const a of ['colspan', 'rowspan']) if (/^\d+$/.test(c.getAttribute(a) || '')) el.setAttribute(a, c.getAttribute(a)); el.setAttribute('style', TD_CSS); }
        if (k === 'table') el.setAttribute('style', 'border-collapse:collapse;margin:6px 0');
        const ta = /text-align\s*:\s*(left|right|center|justify)/i.exec(st) || (/^(left|right|center|justify)$/i.test(c.getAttribute('align') || '') ? [0, c.getAttribute('align')] : null);
        if (el && ta && /^(p|h1|h2|h3|td|th|li|blockquote)$/.test(k)) el.style.textAlign = ta[1].toLowerCase();
        let cur = el || into; if (el) into.append(el);
        const wraps = []; if (!normal && /font-weight\s*:\s*(bold|[6-9]00)/i.test(st) && k !== 'b' && !/^h\d/.test(k || '')) wraps.push('b');
        if (/font-style\s*:\s*italic/i.test(st) && k !== 'i') wraps.push('i'); if (/text-decoration[^;]*underline/i.test(st) && k !== 'u' && k !== 'a') wraps.push('u');
        if (/vertical-align\s*:\s*super/i.test(st) && k !== 'sup') wraps.push('sup'); if (/vertical-align\s*:\s*sub/i.test(st) && k !== 'sub') wraps.push('sub');
        for (const w of wraps) { const x = document.createElement(w); cur.append(x); cur = x; }
        walk(c, cur);
      }
    };
    walk(doc.body, out);
    out.querySelectorAll('b:empty,i:empty,u:empty,s:empty,a:empty,sub:empty,sup:empty').forEach((x) => x.remove());
    return out.innerHTML;
  }
  // backgrounds: a colour or a picture (tile, fill, fit, centre) on an element; Outlook reads bgcolor / background too
  const FIT = { tile: ['repeat', 'auto', 'left top'], fill: ['no-repeat', 'cover', 'center'], fit: ['no-repeat', 'contain', 'center'], centre: ['no-repeat', 'auto', 'center'] };
  function paintBg(el, b) {
    const s = el.style; s.backgroundColor = ''; s.backgroundImage = ''; s.backgroundRepeat = ''; s.backgroundSize = ''; s.backgroundPosition = ''; el.removeAttribute('bgcolor'); el.removeAttribute('background');
    if (!b) return; if (b.color && b.color !== 'transparent') { s.backgroundColor = b.color; if (/^(TD|TH|TABLE)$/.test(el.tagName)) el.setAttribute('bgcolor', b.color); }
    if (b.image) { const f = FIT[b.fit] || FIT.tile; s.backgroundImage = 'url("' + b.image + '")'; s.backgroundRepeat = f[0]; s.backgroundSize = f[1]; s.backgroundPosition = f[2]; if (/^(TD|TH|TABLE)$/.test(el.tagName)) el.setAttribute('background', b.image); }
  }
  // stationery: our own papers, drawn as small tiles (PNG, so mail programs can show them), each with a plain colour under it
  // (when a mail program leaves the picture out, the colour stays) and, for dark ones, the text colour that goes with it
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const wrapped = (w, h, x, y, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(x + dx, y + dy); };   // (drawn round the edges too, so the tile has no seams)
  const specks = (c, w, h, r, n, cols, size) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(r() * w, r() * h, size || 1, size || 1); } };
  const STATIONERY = [
    { id: 'parchment', jpg: true, name: 'Parchment', colour: '#F3E7C9', w: 128, h: 128, draw: (c, w, h, r) => { specks(c, w, h, r, 1400, ['rgba(120,80,30,.07)', 'rgba(255,255,255,.18)', 'rgba(150,100,40,.05)']); for (let i = 0; i < 14; i++) { c.strokeStyle = 'rgba(130,90,40,.06)'; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + 20 + r() * 30, y + (r() - 0.5) * 8); c.stroke(); } } },
    { id: 'linen', jpg: true, name: 'Linen', colour: '#F4F1EA', w: 64, h: 64, draw: (c, w, h, r) => { for (let i = 0; i < h; i += 2) { c.fillStyle = `rgba(110,100,80,${0.02 + r() * 0.04})`; c.fillRect(0, i, w, 1); } for (let i = 0; i < w; i += 2) { c.fillStyle = `rgba(110,100,80,${0.02 + r() * 0.04})`; c.fillRect(i, 0, 1, h); } } },
    { id: 'notebook', name: 'Notebook', colour: '#FFFFFF', w: 8, h: 24, draw: (c, w) => { c.fillStyle = '#B9D3EE'; c.fillRect(0, 23, w, 1); } },
    { id: 'legal', name: 'Legal pad', colour: '#FFF9C4', w: 8, h: 24, draw: (c, w) => { c.fillStyle = '#9FC2E7'; c.fillRect(0, 23, w, 1); } },
    { id: 'graph', name: 'Graph paper', colour: '#FBFDFF', w: 100, h: 100, draw: (c) => { for (let i = 0; i < 100; i += 10) { c.fillStyle = i % 50 ? '#DCE8F5' : '#B6CDE6'; c.fillRect(i, 0, 1, 100); c.fillRect(0, i, 100, 1); } } },
    { id: 'kraft', jpg: true, name: 'Kraft paper', colour: '#C9A274', w: 128, h: 128, draw: (c, w, h, r) => specks(c, w, h, r, 1600, ['rgba(80,50,20,.18)', 'rgba(255,240,210,.16)', 'rgba(60,40,10,.1)']) },
    { id: 'blueprint', name: 'Blueprint', colour: '#1F4E8C', text: '#FFFFFF', w: 100, h: 100, draw: (c) => { for (let i = 0; i < 100; i += 20) { c.fillStyle = i ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.34)'; c.fillRect(i, 0, 1, 100); c.fillRect(0, i, 100, 1); } } },
    { id: 'wash', jpg: true, name: 'Watercolour wash', colour: '#F6F0FB', w: 200, h: 200, draw: (c, w, h, r) => { const cols = ['250,200,220', '200,220,250', '210,240,215', '250,235,190', '225,205,245']; for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, rad = 40 + r() * 70, col = cols[i % cols.length]; wrapped(w, h, x, y, (X, Y) => { const g = c.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(X - rad, Y - rad, rad * 2, rad * 2); }); } } },
    { id: 'dots', name: 'Polka dots', colour: '#FFF6E5', w: 40, h: 40, draw: (c) => { c.fillStyle = 'rgba(244,170,80,.45)'; for (const [x, y] of [[10, 10], [30, 30]]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } } },
    { id: 'gingham', name: 'Gingham', colour: '#FFFFFF', w: 32, h: 32, draw: (c) => { c.fillStyle = 'rgba(220,60,70,.16)'; c.fillRect(0, 0, 16, 32); c.fillRect(0, 0, 32, 16); } },
    { id: 'pinstripe', name: 'Pinstripe', colour: '#FBFBF9', w: 16, h: 16, draw: (c) => { c.fillStyle = '#E2E2DA'; c.fillRect(0, 0, 1, 16); } },
    { id: 'stars', name: 'Night sky', colour: '#0F1D3A', text: '#F5F7FF', w: 160, h: 160, draw: (c, w, h, r) => { for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; c.fillRect(r() * w, r() * h, 1 + (r() < 0.2), 1 + (r() < 0.2)); } for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, s = 3 + r() * 3; wrapped(w, h, x, y, (X, Y) => { c.fillStyle = 'rgba(255,240,190,.9)'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? s * 0.3 : s; c.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); } c.fill(); }); } } },
    { id: 'hearts', name: 'Hearts', colour: '#FFF0F3', w: 80, h: 80, draw: (c) => { c.fillStyle = 'rgba(240,120,150,.35)'; for (const [x, y] of [[20, 22], [60, 62]]) { c.beginPath(); c.moveTo(x, y + 6); c.bezierCurveTo(x - 12, y - 4, x - 6, y - 12, x, y - 5); c.bezierCurveTo(x + 6, y - 12, x + 12, y - 4, x, y + 6); c.fill(); } } },
    { id: 'leaves', name: 'Leaves', colour: '#F7F6EE', w: 140, h: 140, draw: (c, w, h, r) => { const cols = ['rgba(110,160,90,.35)', 'rgba(150,180,80,.35)', 'rgba(90,140,110,.3)']; for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, col = cols[i % 3]; wrapped(w, h, x, y, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 12, 5, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(70,110,60,.35)'; c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.stroke(); c.restore(); }); } } },
    { id: 'waves', name: 'Waves', colour: '#EEF7FB', w: 80, h: 40, draw: (c, w) => { c.strokeStyle = 'rgba(100,170,210,.45)'; c.lineWidth = 1.5; for (const y0 of [10, 30]) { c.beginPath(); for (let x = 0; x <= w; x++) c.lineTo(x, y0 + Math.sin(x / w * Math.PI * 2) * 4); c.stroke(); } } },
    { id: 'snow', name: 'Snowflakes', colour: '#E9F3FB', w: 160, h: 160, draw: (c, w, h, r) => { for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 6; wrapped(w, h, x, y, (X, Y) => { c.strokeStyle = 'rgba(120,160,200,.55)'; c.lineWidth = 1; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * s, Y + Math.sin(a) * s); c.stroke(); } }); } specks(c, w, h, r, 60, ['rgba(255,255,255,.9)'], 2); } },
    { id: 'confetti', name: 'Confetti', colour: '#FFFFFF', w: 160, h: 160, draw: (c, w, h, r) => { const cols = ['#F94144', '#F8961E', '#F9C74F', '#90BE6D', '#43AA8B', '#577590', '#B5179E']; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, col = cols[i % cols.length]; wrapped(w, h, x, y, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(a); c.globalAlpha = 0.55; c.fillStyle = col; c.fillRect(-3, -1.5, 6, 3); c.restore(); }); } } },
    { id: 'chalkboard', jpg: true, name: 'Chalkboard', colour: '#2F4A3A', text: '#F2F2EA', w: 128, h: 128, draw: (c, w, h, r) => specks(c, w, h, r, 1500, ['rgba(255,255,255,.05)', 'rgba(255,255,255,.08)', 'rgba(0,0,0,.08)']) },
    { id: 'slate', jpg: true, name: 'Slate', colour: '#3A3F47', text: '#EEF1F5', w: 128, h: 128, draw: (c, w, h, r) => { specks(c, w, h, r, 1200, ['rgba(255,255,255,.04)', 'rgba(0,0,0,.1)']); for (let i = 0; i < 8; i++) { c.strokeStyle = 'rgba(255,255,255,.04)'; c.beginPath(); const y = r() * h; c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 10); c.stroke(); } } }];
  const statCache = {};
  function stationery(id) {   // → { id, name, colour, text, image (a PNG data: link) }
    const s = STATIONERY.find((x) => x.id === id); if (!s) return null;
    if (!statCache[id]) { const cv = document.createElement('canvas'); cv.width = s.w; cv.height = s.h; const c = cv.getContext('2d'); c.fillStyle = s.colour; c.fillRect(0, 0, s.w, s.h); s.draw(c, s.w, s.h, rnd(id.length * 7919 + id.charCodeAt(0))); statCache[id] = s.jpg ? cv.toDataURL('image/jpeg', 0.8) : cv.toDataURL('image/png'); }   // (soft and speckled papers as JPEG: far smaller in a mail)
    return { id: s.id, name: s.name, colour: s.colour, text: s.text || '', image: statCache[id] };
  }
  const bgOf = (el) => { const s = el.style, m = /url\(["']?(.*?)["']?\)/.exec(s.backgroundImage || ''); const fit = Object.keys(FIT).find((k) => FIT[k][0] === s.backgroundRepeat && FIT[k][1] === (s.backgroundSize || 'auto')) || 'tile'; return { color: s.backgroundColor || '', image: m ? m[1] : '', fit }; };
  const FONTS = [['Arial, Helvetica, sans-serif', 'Arial'], ['Calibri, Carlito, sans-serif', 'Calibri'], ['Verdana, Geneva, sans-serif', 'Verdana'], ['Tahoma, Geneva, sans-serif', 'Tahoma'], ['"Trebuchet MS", sans-serif', 'Trebuchet MS'], ['Georgia, serif', 'Georgia'], ['"Times New Roman", Times, serif', 'Times New Roman'], ['"Courier New", Courier, monospace', 'Courier New'], ['"Comic Sans MS", "Comic Neue", cursive', 'Comic Sans MS']];
  const alignIcon = (k) => { const s = document.createElement('span'); s.innerHTML = '<svg width="14" height="12" viewBox="0 0 14 12" style="vertical-align:middle">' + [14, 9, 14, 7].map((w, i) => { const ww = k === 'justify' ? 14 : w, x = k === 'center' ? (14 - ww) / 2 : k === 'right' ? 14 - ww : 0; return `<rect x="${x}" y="${i * 3.3}" width="${ww}" height="1.6" fill="currentColor"/>`; }).join('') + '</svg>'; return s.firstChild; };

  function attach(ed, opts) {
    opts = Object.assign({ groups: ['style', 'font', 'paragraph', 'insert', 'table', 'history'] }, opts || {}); css();
    const groups = typeof opts.groups === 'string' ? opts.groups.split(',').map((s) => s.trim()) : opts.groups, has = (g) => groups.includes(g);
    const ask = opts.ask || askBox, toast = opts.toast || toastBox;
    // the page background: kept on the box while editing; html() wraps the text in a full-width table with it (mail programs, Outlook too)
    let page = null;
    function setPage(b, quiet) { page = b && (b.color || b.image) ? b : null; paintBg(ed, page); ed.style.color = page && page.text ? page.text : ''; if (page) { if (!ed.style.backgroundColor) ed.style.backgroundColor = '#ffffff'; ed.dataset.crePage = JSON.stringify(page); } else delete ed.dataset.crePage; if (!quiet) changed(); }
    function unwrapPage() { const k = [...ed.children], tb = k.length === 1 && k[0].tagName === 'TABLE' && k[0].dataset.crePage ? k[0] : null; if (!tb) return; let b = null; try { b = JSON.parse(tb.dataset.crePage); } catch (e) { /* */ } const td = tb.rows[0] && tb.rows[0].cells[0]; ed.innerHTML = td ? td.innerHTML : ''; setPage(b, true); }
    function html() { if (!page) return ed.innerHTML; const w = document.createElement('table'); w.setAttribute('role', 'presentation'); w.setAttribute('width', '100%'); w.setAttribute('cellpadding', '0'); w.setAttribute('cellspacing', '0'); w.setAttribute('border', '0'); w.style.borderCollapse = 'collapse'; w.dataset.crePage = JSON.stringify(page);
      const tr = w.insertRow(), td = tr.insertCell(); td.setAttribute('valign', 'top'); td.style.padding = '16px'; paintBg(td, page); if (page.text) td.style.color = page.text; paintBg(w, page.color ? { color: page.color } : null); td.innerHTML = ed.innerHTML; return w.outerHTML; }
    // its own history (undo / redo): what you type (every pause), and before and after every tool, table changes included
    const H = { list: [], i: -1, t: 0 };
    const caretAt = () => { const s = document.getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return null; const a = s.getRangeAt(0), r = document.createRange(); r.selectNodeContents(ed); r.setEnd(a.startContainer, a.startOffset); const st = r.toString().length; r.selectNodeContents(ed); r.setEnd(a.endContainer, a.endOffset); return [st, r.toString().length]; };
    const caretTo = (p) => { if (!p) return; const pos = (n) => { const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let x, left = n; while ((x = w.nextNode())) { if (left <= x.length) return [x, left]; left -= x.length; } return [ed, ed.childNodes.length]; };
      const [a, ao] = pos(p[0]), [b, bo] = pos(p[1]), r = document.createRange(); try { r.setStart(a, ao); r.setEnd(b, bo); } catch (e) { return; } const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); };
    function record() { clearTimeout(H.t); H.t = 0; const s = { html: ed.innerHTML, page: ed.dataset.crePage || '', caret: caretAt() }, top = H.list[H.i];
      if (top && top.html === s.html && top.page === s.page) { top.caret = s.caret || top.caret; return; }
      H.list = H.list.slice(0, H.i + 1); H.list.push(s); if (H.list.length > 300) H.list.shift(); H.i = H.list.length - 1; }
    const flush = () => { if (H.t) record(); };
    const soon = () => { clearTimeout(H.t); H.t = setTimeout(record, 600); };
    function go(d) { flush(); const j = H.i + d; if (j < 0 || j >= H.list.length) return toast(d < 0 ? 'Nothing more to undo' : 'Nothing more to redo'); H.i = j; const s = H.list[j]; ed.innerHTML = s.html; let b = null; try { b = s.page ? JSON.parse(s.page) : null; } catch (e) { /* */ } setPage(b, true); ed.focus(); caretTo(s.caret); if (opts.changed) opts.changed(); }
    const changed = () => { record(); if (opts.changed) opts.changed(); };
    const cssOn = () => { try { document.execCommand('styleWithCSS', false, true); } catch (e) { /* (an older browser: tags instead) */ } };
    const cmd = (c, v) => { flush(); ed.focus(); cssOn(); document.execCommand(c, false, v); changed(); };
    let keepSel = null;   // (the text you chose stays chosen while a list, a pop-up or the colour tool is open)
    const saveSel = () => { const s = document.getSelection(); keepSel = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : keepSel; };
    const backSel = () => { ed.focus(); if (keepSel && ed.contains(keepSel.startContainer)) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(keepSel); } };
    const blocks = () => {   // the paragraphs (or cells) the selection touches; a bare line becomes a paragraph first
      const BL = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|TD|TH)$/, blockOf = (n) => { while (n && n !== ed) { if (n.nodeType === 1 && BL.test(n.tagName)) return n; n = n.parentNode; } return null; };
      let s = document.getSelection(); if (!s.rangeCount) return [];
      if (!blockOf(s.getRangeAt(0).startContainer)) { document.execCommand('formatBlock', false, 'p'); s = document.getSelection(); }
      const r = s.getRangeAt(0), out = new Set(), st = blockOf(r.startContainer); if (st) out.add(st);
      ed.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6,blockquote,pre,td,th').forEach((b) => { if (r.intersectsNode(b) && !b.querySelector('p,div,li,h1,h2,h3,h4,h5,h6,blockquote,pre,table')) out.add(b); });
      return [...out];
    };
    const eachBlock = (fn) => { backSel(); for (const b of blocks()) fn(b); changed(); };
    const btn = (label, title, fn, style) => h('button', { type: 'button', title, style, onmousedown: (e) => { e.preventDefault(); flush(); }, onclick: fn }, label);
    const list = (title, first, items, fn) => h('select', { title, onmousedown: () => { flush(); saveSel(); }, onfocus: saveSel, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v !== '') fn(v); } }, h('option', { value: '' }, first), items.map(([v, tx]) => h('option', { value: v }, tx)));
    const sep = () => h('span', { style: { width: '1px', height: '18px', background: 'rgba(127,127,127,.4)', margin: '0 2px' } });
    function colour(value, onPick, o) {   // a colour button: the Craft colour tool beside it, or a plain colour box
      o = o || {}; let cur = value;
      if (!window.CraftColorTool) { const i = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000', title: o.title || 'Colour', style: { width: '34px', padding: '0' }, onmousedown: saveSel }); i.onchange = () => onPick(i.value, { hex: i.value }); return i; }
      const sw = h('i', { style: { display: 'inline-block', width: '14px', height: '14px', borderRadius: '3px', border: '1px solid rgba(127,127,127,.6)', background: value, verticalAlign: 'middle' } });
      const b = h('button', { type: 'button', title: o.title || 'Colour', onmousedown: (e) => { e.preventDefault(); flush(); saveSel(); },
        onclick: async () => { const c = await window.CraftColorTool.open(Object.assign({ anchor: b, value: /^#/.test(cur) ? cur : '#000000', alpha: false, toast }, o.tool || {})); if (!c) return; cur = c.auto ? (o.auto || '#000000') : c.extra ? (c.back || cur) : c.hex; sw.style.background = cur; onPick(cur, c); } },
        o.label ? h('span', { style: { marginRight: '3px' } }, o.label) : null, sw, h('span', { style: { fontSize: '9px', opacity: '.7', marginLeft: '3px' } }, '▼'));
      Object.defineProperty(b, 'value', { get: () => cur, set: (v) => { cur = v; sw.style.background = v; } });
      return b;
    }
    const clipart = (fn) => {   // CraftClipartPicker (clipart-picker.js): the clip-art server, this browser's library, My pictures
      const P = window.CraftClipartPicker; if (!P) return toast('Clip art: this page has no clip-art picker (clipart-picker.js)');
      saveSel(); P.open({ app: opts.app || 'Craft', svg: false, onPick: async (pic) => { try {
        const blob = pic.png || pic.file; const u = URL.createObjectURL(blob), img = new Image(); img.src = u; await img.decode();
        const max = opts.clipartMax || 480, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        fn(cv.toDataURL('image/png'), pic);
      } catch (e) { toast('That picture could not be read: ' + e.message); } } });
    };
    const PTS = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120, 144, 200];   // (the same sizes as PressCraft)
    function styleSel(fn) {   // a style on the chosen words: the browser's size 7 marks them, then the mark becomes the style wanted
      backSel(); cssOn(); document.execCommand('fontSize', false, '7');
      ed.querySelectorAll('font[size="7"]').forEach((f) => { const s = document.createElement('span'); s.append(...f.childNodes); f.replaceWith(s); fn(s); });
      ed.querySelectorAll('span').forEach((s) => { if (/xxx-large/.test(s.style.fontSize)) { s.style.fontSize = ''; fn(s); if (!s.getAttribute('style')) s.removeAttribute('style'); } });
      changed();
    }
    const sizePt = (v) => styleSel((s) => { s.style.fontSize = v + 'pt'; });
    function stepSize(up) {   // Bigger / Smaller: the next size in the list from the size where the selection starts
      const s = document.getSelection(); if (!s.rangeCount) return; let n = s.getRangeAt(0).startContainer; if (n.nodeType === 3) n = n.parentNode;
      const pt = parseFloat(getComputedStyle(n).fontSize) * 0.75, next = up ? PTS.find((p) => p > pt + 0.1) : [...PTS].reverse().find((p) => p < pt - 0.1);
      if (next) { saveSel(); sizePt(next); }
    }
    function changeCase(how) {   // the chosen words in another case, their formatting kept (text node by text node)
      backSel(); const s = document.getSelection(); if (!s.rangeCount || s.isCollapsed) return toast('Choose the words first'); const r = s.getRangeAt(0);
      const whole = r.toString(), done = []; let at = 0;
      const conv = (str, from) => { if (how === 'upper') return str.toUpperCase(); if (how === 'lower') return str.toLowerCase();
        if (how === 'title') return str.toLowerCase().replace(/(^|[\s\-\/(\["'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
        return str.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/^(\p{L})/u, (m) => (from === 0 ? m.toUpperCase() : m)); };
      const w = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT); let x;
      while ((x = w.nextNode())) { if (!r.intersectsNode(x)) continue; const a = x === r.startContainer ? r.startOffset : 0, b = x === r.endContainer ? r.endOffset : x.length; if (b <= a) continue; done.push([x, a, b]); }
      const full = conv(whole, 0); for (const [x, a, b] of done) { const part = full.substr(at, b - a); at += b - a; x.data = x.data.slice(0, a) + part + x.data.slice(b); }
      if (done.length) { const r2 = document.createRange(); r2.setStart(done[0][0], done[0][1]); const l = done[done.length - 1]; r2.setEnd(l[0], l[2]); s.removeAllRanges(); s.addRange(r2); }
      changed();
    }
    const DATES = () => { const d = new Date(), o = (x) => d.toLocaleDateString(undefined, x); return [[o({ day: 'numeric', month: 'long', year: 'numeric' })], [o({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })], [o()], [d.toISOString().slice(0, 10)], [d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })], [o({ day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })]].map(([v]) => [v, v]); };
    const QUICK = '© ® ™ ° ± × ÷ ½ ¼ ¾ € £ ¥ ¢ § ¶ • … → ← ↑ ↓ ✓ ✗ ★ ☆ ♥ ☎ ✉ ⚠ ♻ ✂ ☀ ☂ ♪ ♫ ∞ ≤ ≥ ≠'.split(' ');
    const QUICK_EMOJI = '😀 😃 😄 😁 😆 😅 😂 🙂 😉 😊 😍 🥰 😘 😎 🤔 😐 😴 😢 😭 😡 👍 👎 👏 🙌 🙏 💪 👋 🤝 ❤️ 💔 ⭐ 🔥 🎉 🎂 🎁 🌹 🌞 🌧️ ❄️ ☕ 🍕 🍺 🚗 ✈️ 🏠 📞 📧 📅 📌 ✅ ❌ ⚠️ ❓ 💡 🔔 🎵'.split(' ');
    const SCRIPTS = Object.assign({ symbols: ['js/craft-symbols.js'], barcode: ['lib/bwip-js-min.js', 'lib/qrcode.min.js', 'js/craft-barcode.js'] }, opts.scripts || {});
    const loaded = {};
    function need(what, ready) {   // the scripts for a tool, once (each one that is already on the page is skipped by its test)
      if (ready()) return Promise.resolve();
      return loaded[what] || (loaded[what] = SCRIPTS[what].reduce((p, src) => p.then(() => {
        if (/bwip/.test(src) && window.bwipjs) return; if (/qrcode/.test(src) && window.qrcode) return;
        return new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = () => ok(); document.head.append(s); });
      }), Promise.resolve()));
    }
    async function symbols(tab) {
      saveSel(); await need('symbols', () => window.CraftSymbols); const S = window.CraftSymbols;
      if (S && S.open) return S.open({ tab: tab || 'dingbat', onPick: (r) => { backSel(); const ff = S.fontFor ? S.fontFor(r).replace(/"/g, "'") : ''; document.execCommand('insertHTML', false, r.font || r.kind === 'emoji' ? `<span style="font-family:${ff}">${r.char}</span>` : r.char); changed(); } });
      const pop = h('div', { class: 'cre-pop', style: { display: 'grid', gridTemplateColumns: 'repeat(10, 28px)', gap: '3px' } }), close = () => { pop.remove(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      for (const c of (tab === 'emoji' ? QUICK_EMOJI : QUICK)) pop.append(h('button', { type: 'button', style: { padding: '2px', fontSize: '15px' }, onmousedown: (e) => e.preventDefault(), onclick: () => { close(); backSel(); document.execCommand('insertText', false, c); changed(); } }, c));
      document.body.append(pop); const r = bar.getBoundingClientRect(); pop.style.left = Math.max(8, r.left + 40) + 'px'; pop.style.top = (r.bottom + 4) + 'px'; setTimeout(() => document.addEventListener('pointerdown', out, true));
    }
    async function barcode() {
      saveSel(); await need('barcode', () => window.CraftBarcode && window.bwipjs); const B = window.CraftBarcode; if (!B || !B.open) return toast('Barcode: this page has no barcode engine (craft-barcode.js from BarcodeCraft)');
      saveSel(); B.open({ app: opts.app || 'Craft', onInsert: async (made) => { try {
        const src = await B.dataUrl(made, opts.barcodeDpi || 200), w = Math.round(made.wmm * 96 / 25.4), hh = Math.round(made.hmm * 96 / 25.4);
        backSel(); document.execCommand('insertHTML', false, `<img src="${src}" width="${w}" height="${hh}" alt="${String(made.value || '').replace(/[<>"&]/g, ' ').slice(0, 120)}" style="width:${w}px;height:${hh}px">`); changed();
      } catch (e) { toast('The barcode could not be put in: ' + e.message); } } });
    }
    const tools = { ed, cmd, clipart, barcode, styleSel, changeCase, saveSel, backSel, blocks, eachBlock, changed, flush, undo: () => go(-1), redo: () => go(1), ask, toast, btn, list, colour, sep, h, cleanHtml, paintBg };
    const tk = tableKit(ed, tools), G = (id, ...kids) => { const g = h('span', { class: (opts.groupClass || 'cre-g') + ' cre-' + id }, ...kids); for (const x of EXTRA.filter((x) => x.group === id)) { try { const el = x.make(tools); if (el) g.append(el); } catch (e) { console.warn('CraftEditor tool ' + x.id, e); } } return g; };
    const bar = h('div', { class: 'cre-bar' + (opts.own ? ' cre-own' : '') });
    if (has('style')) bar.append(G('style',
      list('Style', 'Style', [['p', 'Normal'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['blockquote', 'Quote'], ['pre', 'Code']], (v) => { backSel(); document.execCommand('formatBlock', false, v); changed(); }),
      list('Font', 'Font', opts.fonts ? opts.fonts.map((f) => (Array.isArray(f) ? f : [f, String(f).split(',')[0].replace(/["']/g, '')])) : FONTS, (v) => { backSel(); cssOn(); document.execCommand('fontName', false, v); changed(); }),
      list('Size in points', 'Size', PTS.map((p) => [String(p), p + ' pt']), (v) => sizePt(v)),
      btn('A+', 'Bigger text (Ctrl+Shift+>)', () => stepSize(true)), btn('A−', 'Smaller text (Ctrl+Shift+<)', () => stepSize(false)),
      list('Change case', 'Aa', [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case'], ['sentence', 'Sentence case']], changeCase),
      list('Letter spacing', '↔ Spacing', [['-0.5', 'Tight'], ['0', 'Normal'], ['1', 'Wide'], ['2.5', 'Wider'], ['5', 'Widest']], (v) => styleSel((s) => { s.style.letterSpacing = +v ? v + 'px' : ''; }))));
    if (has('font')) bar.append(G('font',
      ...[['B', 'bold', 'Bold (Ctrl+B)', 'font-weight:700'], ['I', 'italic', 'Italic (Ctrl+I)', 'font-style:italic'], ['U', 'underline', 'Underline (Ctrl+U)', 'text-decoration:underline'], ['S', 'strikeThrough', 'Strike through', 'text-decoration:line-through']].map(([t, c, ti, st]) => btn(t, ti, () => cmd(c), st)),
      btn('x²', 'Superscript', () => cmd('superscript')), btn('x₂', 'Subscript', () => cmd('subscript')),
      colour('#c00000', (c) => { backSel(); cssOn(); document.execCommand('foreColor', false, c); changed(); }, { title: 'Text colour', label: 'A', auto: '#000000', tool: { visual: 'office', autoLabel: 'Automatic (black)' } }),
      colour('#ffff00', (c, x) => { backSel(); cssOn(); if (x && x.extra) document.execCommand('foreColor', false, x.text); document.execCommand('hiliteColor', false, x && x.auto ? 'transparent' : x && x.extra ? x.back : c); changed(); },
        { title: 'Highlight: the colour behind the text (or White on black, Black on white)', label: '🖍', auto: 'transparent', tool: { visual: 'office', palette: 'media:highlighter', autoLabel: 'No colour', extras: true } })));
    if (has('paragraph')) bar.append(G('paragraph',
      btn(alignIcon('left'), 'Align left (Ctrl+L)', () => cmd('justifyLeft')), btn(alignIcon('center'), 'Centre (Ctrl+E)', () => cmd('justifyCenter')),
      btn(alignIcon('right'), 'Align right (Ctrl+R)', () => cmd('justifyRight')), btn(alignIcon('justify'), 'Justify (Ctrl+J)', () => cmd('justifyFull')),
      btn('⇤', 'Decrease indent', () => cmd('outdent')), btn('⇥', 'Increase indent', () => cmd('indent')),
      list('Line and paragraph spacing', '↕ Lines', [['1', 'Lines 1.0'], ['1.15', 'Lines 1.15'], ['1.5', 'Lines 1.5'], ['2', 'Lines 2.0'], ['2.5', 'Lines 2.5'], ['3', 'Lines 3.0'], ['add', 'Add space after paragraphs'], ['none', 'Remove space after paragraphs']],
        (v) => eachBlock((b) => { if (v === 'add') b.style.marginBottom = '12px'; else if (v === 'none') { b.style.marginBottom = '0'; b.style.marginTop = '0'; } else b.style.lineHeight = v; })),
      colour('#fff2cc', (c, x) => eachBlock((b) => { if (x && x.auto) { b.style.backgroundColor = ''; if (b.tagName !== 'TD' && b.tagName !== 'TH') b.style.padding = ''; if (b.dataset.pair) { b.style.color = ''; delete b.dataset.pair; } } else { b.style.backgroundColor = x && x.extra ? x.back : c; if (x && x.extra) { b.style.color = x.text; b.dataset.pair = x.extra; } if (!b.style.padding) b.style.padding = '4px 8px'; } }),
        { title: 'Shading: the colour behind the paragraph or cell (or White on black, Black on white)', label: '▦', auto: 'transparent', tool: { visual: 'office', autoLabel: 'No colour', extras: true } }),
      btn('••', 'Bullets', () => cmd('insertUnorderedList')), btn('1.', 'Numbering', () => cmd('insertOrderedList')), btn('❝', 'Quote', () => { ed.focus(); document.execCommand('formatBlock', false, 'blockquote'); changed(); })));
    if (has('insert')) bar.append(G('insert',
      btn('―', 'A line across', () => cmd('insertHorizontalRule')),
      btn('🔗', 'Link', async () => { saveSel(); const u = await ask('Link', 'The web address:', { input: { value: 'https://' } }); if (u) { backSel(); document.execCommand('createLink', false, u); changed(); } }),
      btn('🖼', 'Picture in the text', () => { saveSel(); const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { const f = i.files[0]; if (!f) return; const max = opts.pictureMax || 1.5e6; if (f.size > max) return toast('Pictures in the text: up to ' + (max / 1e6).toFixed(1) + ' MB'); const r = new FileReader(); r.onload = () => { backSel(); document.execCommand('insertImage', false, r.result); changed(); }; r.readAsDataURL(f); }; i.click(); }),
      has('table') ? tk.insertBtn : null,
      btn('🖼 Clip art', 'A picture from the clip-art library (the server, this browser, My pictures)', () => clipart((src, pic) => { backSel(); document.execCommand('insertHTML', false, `<img src="${src}" alt="${String(pic.name || 'clip art').replace(/["<>&]/g, '')}" style="max-width:100%">`); changed(); })),
      btn('Ω', 'Symbols (dingbats, arrows, signs)', () => symbols('dingbat')), btn('😊', 'Emoji', () => symbols('emoji')),
      btn('▥ Barcode', 'A barcode or QR code (website, contact, Wi-Fi, …): BarcodeCraft', () => barcode()),
      list('Date and time (put in as text)', '📅 Date', DATES(), (v) => { backSel(); document.execCommand('insertText', false, v); changed(); }),
      btn('🎨 Background', 'A colour or a picture behind the page, the table or the chosen cells', () => bgPanel())));
    let pasteMode = 'clean'; try { pasteMode = localStorage.getItem('craft-editor-paste') || 'clean'; } catch (e) { /* */ }
    const PASTE = { clean: 'Paste: clean', keep: 'Paste: keep all', text: 'Paste: text only' };
    const pasteSel = list('How pasting works (Ctrl+Shift+V: text only, always)', '📋 ' + PASTE[pasteMode], [['clean', 'Clean: bold, lists, tables, links stay; fonts and clutter go'], ['keep', 'Keep everything as it was'], ['text', 'Text only']], (v) => { pasteMode = v; try { localStorage.setItem('craft-editor-paste', v); } catch (e) { /* */ } pasteSel.options[0].textContent = '📋 ' + PASTE[v]; toast(PASTE[v]); });
    if (has('history')) bar.append(G('history', btn('⌫', 'Clear formatting', () => cmd('removeFormat')), btn('↶', 'Undo (Ctrl+Z): typing, tables, shading, backgrounds', () => go(-1)), btn('↷', 'Redo (Ctrl+Y)', () => go(1)), pasteSel));
    // ---- 🎨 the background panel: the page, the table or the chosen cells; a colour or a picture
    function bgPanel() {
      saveSel(); const inNow = tk.here(), cell = inNow || tk.lastCell(), tb = cell && cell.closest('table'), cells = tb ? tk.chosen(tb) : [];
      const pop = h('div', { class: 'cre-pop', style: { display: 'grid', gap: '8px', width: '300px' } }); let target = !inNow ? 'page' : cells.length > 1 ? 'cells' : 'table';   // (the page, unless the cursor is in a table now)
      const els = () => target === 'page' ? null : target === 'table' ? [tb] : (cells.length ? cells : [cell]);
      const now = () => (target === 'page' ? (page || {}) : bgOf(els()[0]));
      const apply = (b) => { flush(); if (target === 'page') setPage(b && (b.color || b.image) ? b : null); else { for (const el of els()) { paintBg(el, b && (b.color || b.image) ? b : null); if (!b || 'text' in b) el.style.color = (b && b.text) || ''; } changed(); } };   // (dark stationery: light text in those cells)
      const tg = h('div', { style: { display: 'flex', gap: '4px' } }); const tabs = [['page', 'Page'], ['table', 'Table'], ['cells', cells.length > 1 ? cells.length + ' cells' : 'Cell']];
      const paintTabs = () => tg.querySelectorAll('button').forEach((b) => { const on = b.dataset.t === target; b.style.borderColor = on ? '#22d3ee' : ''; b.style.color = on ? '#22d3ee' : ''; });
      for (const [k, n] of tabs) { const b = h('button', { type: 'button', disabled: k !== 'page' && !tb, title: k !== 'page' && !tb ? 'Put the cursor in a table first' : '', onclick: () => { target = k; paintTabs(); fitSel.value = now().fit || 'tile'; } }, n); b.dataset.t = k; tg.append(b); }
      const col = colour(now().color || '#ffffff', (c, x) => apply(Object.assign({}, now(), { color: x && x.auto ? '' : c })), { title: 'The background colour', label: 'Colour', auto: 'transparent', tool: { visual: 'office', autoLabel: 'No colour' } });
      const fitSel = h('select', { title: 'How the picture fills it', onchange: () => { const n = now(); if (n.image) apply(Object.assign({}, n, { fit: fitSel.value })); } }, [['tile', 'Tile'], ['fill', 'Fill (crop to fit)'], ['fit', 'Fit (whole picture)'], ['centre', 'Centre']].map(([v, n]) => h('option', { value: v }, n)));
      fitSel.value = now().fit || 'tile';
      const file = h('button', { type: 'button', onclick: () => { const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { const f = i.files[0]; if (!f) return; const max = opts.pictureMax || 1.5e6; if (f.size > max) return toast('Background pictures: up to ' + (max / 1e6).toFixed(1) + ' MB'); const r = new FileReader(); r.onload = () => apply(Object.assign({}, now(), { image: r.result, fit: fitSel.value })); r.readAsDataURL(f); }; i.click(); } }, '🖼 Picture…');
      const web = h('button', { type: 'button', onclick: async () => { const u = await ask('Background picture', 'The picture’s web address:', { input: { value: 'https://' } }); if (u && /^https?:\/\//.test(u)) apply(Object.assign({}, now(), { image: u, fit: fitSel.value })); } }, '🌐 From the web…');
      const none = h('button', { type: 'button', onclick: () => apply(null) }, '✕ Remove');
      const clip = h('button', { type: 'button', onclick: () => clipart((src) => apply(Object.assign({}, now(), { image: src, fit: fitSel.value, text: '' }))) }, '🖼 Clip art…');
      const gal = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '5px' } });
      for (const s of STATIONERY) { const st = stationery(s.id); gal.append(h('button', { type: 'button', title: st.name, style: { height: '40px', padding: '0', backgroundColor: st.colour, backgroundImage: `url("${st.image}")`, border: '1px solid rgba(127,127,127,.5)', borderRadius: '6px', color: st.text || '#333', font: '9.5px system-ui', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' },
        onclick: () => apply({ color: st.colour, image: st.image, fit: 'tile', text: st.text, stationery: st.id }) }, h('span', { style: { background: 'rgba(255,255,255,.75)', color: '#222', padding: '0 3px', borderRadius: '3px', margin: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' } }, st.name))); }
      const close = () => { pop.remove(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target) && !e.target.closest('.cct-dlg')) close(); };
      pop.style.width = '340px';
      pop.append(h('b', null, '🎨 Background'), tg, h('div', { style: { fontSize: '12px', opacity: '.8' } }, 'Stationery'), gal, h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, col, file, web, clip), h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('span', { style: { fontSize: '12px', opacity: '.8' } }, 'Picture:'), fitSel, none),
        h('div', { style: { fontSize: '11.5px', opacity: '.7' } }, 'A page background goes round the whole message (Outlook too). Stationery keeps a plain colour under its paper, so a mail program that leaves pictures out still shows the colour (and dark papers set light text).'),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', onclick: close }, 'Close')));
      document.body.append(pop); paintTabs(); const anchor = bar.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - 360, anchor.left + 40)) + 'px'; pop.style.top = Math.min(innerHeight - pop.offsetHeight - 8, anchor.bottom + 4) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true));
    }
    for (const g of new Set(EXTRA.map((x) => x.group))) if (!['style', 'font', 'paragraph', 'insert', 'table', 'history'].includes(g) && (has(g) || opts.allExtra !== false)) bar.append(G(g));   // (an app's own group)
    const tableBar = has('table') ? tk.tools : h('span');
    let shiftV = false;
    const key = (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); return go(-1); } if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); return go(1); }
      if (k === 'v') { shiftV = e.shiftKey; return; }
      if (e.shiftKey && (e.key === '>' || e.key === '.' || e.key === '<' || e.key === ',')) { e.preventDefault(); return stepSize(e.key === '>' || e.key === '.'); }
      if (e.shiftKey) return; const c = { l: 'justifyLeft', e: 'justifyCenter', r: 'justifyRight', j: 'justifyFull' }[e.key.toLowerCase()]; if (c && has('paragraph')) { e.preventDefault(); cmd(c); } };
    const onInput = () => { soon(); if (opts.changed) opts.changed(); };
    const onBefore = (e) => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); go(e.inputType === 'historyUndo' ? -1 : 1); } };
    const onPaste = (e) => {
      const cd = e.clipboardData; if (!cd) return; const htm = cd.getData('text/html'), text = cd.getData('text/plain'), mode = shiftV ? 'text' : pasteMode; shiftV = false;
      const pics = [...(cd.files || [])].filter((f) => /^image\//.test(f.type));
      if (!htm && pics.length) { e.preventDefault(); flush(); for (const f of pics) { if (f.size > (opts.pictureMax || 1.5e6)) { toast('Pictures in the text: up to ' + ((opts.pictureMax || 1.5e6) / 1e6).toFixed(1) + ' MB'); continue; } const r = new FileReader(); r.onload = () => { document.execCommand('insertImage', false, r.result); changed(); }; r.readAsDataURL(f); } return; }
      if (mode === 'keep' || (!htm && mode !== 'text')) { flush(); setTimeout(changed); return; }
      e.preventDefault(); flush();
      if (mode === 'text' || !htm) document.execCommand('insertText', false, text); else document.execCommand('insertHTML', false, cleanHtml(htm));
      changed();
    };
    ed.addEventListener('keydown', key); ed.addEventListener('input', onInput); ed.addEventListener('beforeinput', onBefore); ed.addEventListener('paste', onPaste);
    unwrapPage(); record();
    return { ed, bar, tableBar, tools, cmd, focus: () => ed.focus(), html, setHtml: (x) => { flush(); ed.innerHTML = x; setPage(null, true); unwrapPage(); changed(); }, text: () => ed.innerText,
      undo: () => go(-1), redo: () => go(1), page: () => page, setPage,
      destroy() { ed.removeEventListener('keydown', key); ed.removeEventListener('input', onInput); ed.removeEventListener('beforeinput', onBefore); ed.removeEventListener('paste', onPaste); bar.remove(); tableBar.remove(); } };
  }
  function mount(el, opts) {
    opts = Object.assign({ own: true }, opts || {}); css();
    const ed = h('div', { class: 'cre-box', contenteditable: 'true', spellcheck: 'true', style: { height: opts.height || '' }, html: opts.html != null ? opts.html : '<p><br></p>' });
    const api = attach(ed, opts), top = h('div', { style: { display: 'grid', gap: '6px' } }, api.bar, h('div', { class: 'cre-bar cre-own' }, api.tableBar), ed);
    el.append(top); const d = api.destroy; api.destroy = () => { d(); top.remove(); }; api.el = top; return api;
  }

  // ---------------------------------------------------------------- ⊞ tables (Word-like): the table is a grid model (cells with their row,
  // column and spans), drawn again after each change, so merged cells always line up
  function tableKit(ed, T) {
    const { changed, ask, toast, flush, h: hh } = T;
    const cellOf = (n) => { while (n && n !== ed) { if (n.nodeType === 1 && (n.tagName === 'TD' || n.tagName === 'TH')) return n; n = n.parentNode; } return null; };
    const here = () => { const s = document.getSelection(); return s.rangeCount ? cellOf(s.getRangeAt(0).startContainer) : null; };
    let last = null;   // (the cell the cursor was in: lists and pop-ups take the focus for a moment)
    const cur = () => { const c = here() || (last && last.isConnected ? last : null); if (!c) toast('Put the cursor in a table first'); return c; };
    const tableOf = (el) => el.closest('table');
    function model(tb) {
      const rows = [...tb.rows], cells = [], taken = [];
      rows.forEach((tr, r) => { let c = 0; for (const td of tr.cells) { while (taken[r] && taken[r][c]) c++; const rs = Math.max(1, td.rowSpan || 1), cs = Math.max(1, td.colSpan || 1); cells.push({ el: td, r, c, rs, cs }); for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) (taken[r + i] = taken[r + i] || [])[c + j] = true; c += cs; } });
      return { tb, R: Math.max(rows.length, taken.length), C: Math.max(0, ...taken.map((t) => (t ? t.length : 0))), cells };
    }
    const at = (m, el) => m.cells.find((x) => x.el === el);
    const newCell = (like) => { const td = document.createElement(like && like.tagName === 'TH' ? 'th' : 'td'); td.setAttribute('style', (like && like.getAttribute('style')) || TD_CSS); td.innerHTML = '<br>'; return td; };
    function delRowAt(m, k) { m.cells = m.cells.filter((y) => !(y.r === k && y.rs === 1)); for (const y of m.cells) { if (y.r === k || (y.r < k && y.r + y.rs > k)) y.rs--; else if (y.r > k) y.r--; } m.R--; }
    function delColAt(m, k) { m.cells = m.cells.filter((y) => !(y.c === k && y.cs === 1)); for (const y of m.cells) { if (y.c === k || (y.c < k && y.c + y.cs > k)) y.cs--; else if (y.c > k) y.c--; } m.C--; }
    function tidy(m) {   // rows and columns no cell starts in (all covered by merged cells) go: the spans shrink to fit
      for (let k = m.R - 1; k >= 0; k--) if (!m.cells.some((y) => y.r === k)) delRowAt(m, k);
      for (let k = m.C - 1; k >= 0; k--) if (!m.cells.some((y) => y.c === k)) delColAt(m, k);
    }
    function caret(td, end) { ed.focus(); const r = document.createRange(); r.selectNodeContents(td); r.collapse(!end); const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); last = td; }
    function render(m, focus) {
      const t = m.tb; if (!m.R || !m.C || !m.cells.length) { t.remove(); last = null; changed(); return; }
      let body = t.tBodies[0]; if (!body) { body = document.createElement('tbody'); t.append(body); }
      [...t.rows].forEach((tr) => tr.remove());
      const trs = Array.from({ length: m.R }, () => body.appendChild(document.createElement('tr')));
      m.cells.sort((a, b) => a.r - b.r || a.c - b.c).forEach((x) => { if (x.rs > 1) x.el.rowSpan = x.rs; else x.el.removeAttribute('rowspan'); if (x.cs > 1) x.el.colSpan = x.cs; else x.el.removeAttribute('colspan'); trs[x.r].append(x.el); });
      if (focus && focus.isConnected) caret(focus); changed();
    }
    function chosen(tb) {   // the cells the selection touches (drag across cells to choose several)
      const s = document.getSelection(); if (!s.rangeCount) return last && tableOf(last) === tb ? [last] : []; const r = s.getRangeAt(0);
      const out = [...tb.querySelectorAll('td,th')].filter((td) => td.closest('table') === tb && r.intersectsNode(td));
      return out.length ? out : (last && tableOf(last) === tb ? [last] : []);
    }
    function insert(rows, cols) {
      const tds = Array.from({ length: cols }, () => `<td style="${TD_CSS}"><br></td>`).join(''), id = 'cre' + Date.now();
      ed.focus(); document.execCommand('insertHTML', false, `<table data-new="${id}" style="border-collapse:collapse;width:100%;margin:6px 0"><tbody>${Array.from({ length: rows }, () => '<tr>' + tds + '</tr>').join('')}</tbody></table><p><br></p>`);
      const tb = ed.querySelector(`table[data-new="${id}"]`); if (tb) { tb.removeAttribute('data-new'); caret(tb.rows[0].cells[0]); } changed();
    }
    function addRow(below) { const el = cur(); if (!el) return; const m = model(tableOf(el)), x = at(m, el), k = below ? x.r + x.rs : x.r, cover = [];
      for (const y of m.cells) { if (y.r >= k) y.r++; else if (y.r + y.rs > k) { y.rs++; for (let j = 0; j < y.cs; j++) cover[y.c + j] = true; } }
      let first = null; for (let c = 0; c < m.C; c++) if (!cover[c]) { const n = newCell(el); first = first || n; m.cells.push({ el: n, r: k, c, rs: 1, cs: 1 }); }
      m.R++; render(m, first || el); }
    function addCol(right) { const el = cur(); if (!el) return; const m = model(tableOf(el)), x = at(m, el), k = right ? x.c + x.cs : x.c, cover = [];
      for (const y of m.cells) { if (y.c >= k) y.c++; else if (y.c + y.cs > k) { y.cs++; for (let i = 0; i < y.rs; i++) cover[y.r + i] = true; } }
      for (let r = 0; r < m.R; r++) if (!cover[r]) m.cells.push({ el: newCell(el), r, c: k, rs: 1, cs: 1 });
      m.C++; render(m, el); }
    function del(what) { const el = cur(); if (!el) return; const tb = tableOf(el);
      if (what === 'table') { tb.remove(); last = null; changed(); return; }
      if (what === 'clear') { for (const td of chosen(tb)) td.innerHTML = '<br>'; changed(); return; }
      const m = model(tb), sel = chosen(tb).map((td) => at(m, td)).filter(Boolean), ks = new Set();
      for (const x of sel.length ? sel : [at(m, el)]) for (let i = 0; i < (what === 'row' ? x.rs : x.cs); i++) ks.add((what === 'row' ? x.r : x.c) + i);
      [...ks].sort((a, b) => b - a).forEach((k) => (what === 'row' ? delRowAt : delColAt)(m, k));
      last = null; render(m, m.cells[0] && m.cells[0].el); }
    function merge() { const el = cur(); if (!el) return; const tb = tableOf(el), m = model(tb), sel = chosen(tb).map((td) => at(m, td)).filter(Boolean);
      if (sel.length < 2) return toast('Choose the cells to merge first: drag across them, then Merge');
      let r0 = Math.min(...sel.map((x) => x.r)), c0 = Math.min(...sel.map((x) => x.c)), r1 = Math.max(...sel.map((x) => x.r + x.rs)), c1 = Math.max(...sel.map((x) => x.c + x.cs)), grew = true;
      while (grew) { grew = false; for (const y of m.cells) if (y.r < r1 && y.r + y.rs > r0 && y.c < c1 && y.c + y.cs > c0) { const a = [Math.min(r0, y.r), Math.min(c0, y.c), Math.max(r1, y.r + y.rs), Math.max(c1, y.c + y.cs)]; if (a[0] !== r0 || a[1] !== c0 || a[2] !== r1 || a[3] !== c1) { [r0, c0, r1, c1] = a; grew = true; } } }
      const inside = m.cells.filter((y) => y.r >= r0 && y.c >= c0 && y.r + y.rs <= r1 && y.c + y.cs <= c1), keep = inside.find((y) => y.r === r0 && y.c === c0);
      if (!keep) return toast('Those cells cannot be merged into one box');
      const full = (x) => x.el.textContent.trim() || x.el.querySelector('img,table');
      for (const y of inside) { if (y === keep || !full(y)) continue; if (full(keep)) keep.el.append(document.createElement('br')); else keep.el.replaceChildren(); keep.el.append(...y.el.childNodes); }
      m.cells = m.cells.filter((y) => y === keep || !inside.includes(y)); keep.rs = r1 - r0; keep.cs = c1 - c0; tidy(m); render(m, keep.el); }
    async function split() { const el = cur(); if (!el) return; const tb = tableOf(el); let m = model(tb), x = at(m, el);
      if (x.rs > 1 || x.cs > 1) { for (let i = 0; i < x.rs; i++) for (let j = 0; j < x.cs; j++) if (i || j) m.cells.push({ el: newCell(el), r: x.r + i, c: x.c + j, rs: 1, cs: 1 }); x.rs = x.cs = 1; return render(m, el); }   // (a merged cell: back to its pieces)
      const v = await ask('Split cell', 'Into how many columns × rows?', { input: { value: '2 x 1' } }); if (!v || !el.isConnected) return;
      const n = String(v).match(/(\d+)\D+(\d+)/) || String(v).match(/(\d+)/), nc = Math.max(1, Math.min(20, +n[1] || 1)), nr = Math.max(1, Math.min(20, +(n[2] || 1)));
      m = model(tb); x = at(m, el); const pieces = [x];
      if (nc > 1) { for (const y of m.cells) { if (y === x) continue; if (y.c > x.c) y.c += nc - 1; else if (y.c + y.cs > x.c) y.cs += nc - 1; } for (let j = 1; j < nc; j++) { const p = { el: newCell(el), r: x.r, c: x.c + j, rs: 1, cs: 1 }; m.cells.push(p); pieces.push(p); } m.C += nc - 1; }
      if (nr > 1) { for (const y of m.cells) { if (pieces.includes(y)) continue; if (y.r > x.r) y.r += nr - 1; else if (y.r + y.rs > x.r) y.rs += nr - 1; } for (const p of pieces) for (let i = 1; i < nr; i++) m.cells.push({ el: newCell(el), r: x.r + i, c: p.c, rs: 1, cs: 1 }); m.R += nr - 1; }
      render(m, el); }
    function borders(kind) { const el = cur(); if (!el) return; const tb = tableOf(el), tds = [...tb.querySelectorAll('td,th')].filter((td) => td.closest('table') === tb);
      if (kind === 'wide') { tb.style.width = '100%'; return changed(); } if (kind === 'fit') { tb.style.width = 'auto'; return changed(); }
      tb.style.border = kind === 'outside' ? '1px solid #999' : '';
      for (const td of tds) { td.style.border = ''; td.style.borderBottom = ''; if (kind === 'all') td.style.border = '1px solid #999'; else if (kind === 'rows') td.style.borderBottom = '1px solid #bbb'; else td.style.border = 'none'; }
      changed(); }
    function header() { const el = cur(); if (!el) return; const tb = tableOf(el), on = !tb.dataset.head;
      for (const td of tb.rows[0].cells) { td.style.fontWeight = on ? '700' : ''; td.style.backgroundColor = on ? '#f2f2f2' : ''; }
      if (on) tb.dataset.head = '1'; else delete tb.dataset.head; changed(); }
    function valign(v) { const el = cur(); if (!el) return; for (const td of chosen(tableOf(el))) td.style.verticalAlign = v; changed(); }
    ed.addEventListener('keydown', (e) => {   // Tab / Shift+Tab: the next / last cell (Tab in the last cell adds a row)
      if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return; const td = here(); if (!td) return; e.preventDefault(); flush();
      const tb = tableOf(td), all = [...tb.querySelectorAll('td,th')].filter((x) => x.closest('table') === tb), i = all.indexOf(td);
      if (e.shiftKey) { if (i > 0) caret(all[i - 1], true); return; }
      if (i < all.length - 1) caret(all[i + 1], true); else { last = td; addRow(true); }
    });
    const B = (label, title, fn) => hh('button', { type: 'button', title, onmousedown: (e) => { e.preventDefault(); flush(); }, onclick: fn }, label);
    const L = (title, first, items, fn) => hh('select', { title, onmousedown: () => { flush(); last = here() || last; }, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v) fn(v); } }, hh('option', { value: '' }, first), items.map(([v, t]) => hh('option', { value: v }, t)));
    const insertBtn = B('⊞ Table', 'Insert a table (pick its size)', () => {
      const s = document.getSelection(), keep = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
      const pop = hh('div', { class: 'cre-pop' }), label = hh('div', { style: { font: '12px system-ui', marginBottom: '6px', opacity: '.8' } }, 'Table: point at the size');
      const grid = hh('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(10, 16px)', gap: '3px' } }), cells = [];
      for (let r = 1; r <= 8; r++) for (let c = 1; c <= 10; c++) { const d = hh('div', { style: { width: '16px', height: '16px', border: '1px solid rgba(127,127,127,.6)', borderRadius: '2px', cursor: 'pointer' } }); d.dataset.r = r; d.dataset.c = c; cells.push(d); grid.append(d); }
      grid.addEventListener('mouseover', (e) => { const d = e.target.dataset; if (!d.r) return; label.textContent = `Table: ${d.c} × ${d.r} (columns × rows)`; for (const x of cells) x.style.background = +x.dataset.r <= +d.r && +x.dataset.c <= +d.c ? '#22d3ee' : ''; });
      const more = hh('button', { type: 'button', style: { marginTop: '6px', width: '100%' } }, 'Insert table… (any size)');
      const close = () => { pop.remove(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      const go = (r, c) => { close(); ed.focus(); if (keep) { const s2 = document.getSelection(); s2.removeAllRanges(); s2.addRange(keep); } insert(r, c); };
      grid.addEventListener('click', (e) => { const d = e.target.dataset; if (d.r) go(+d.r, +d.c); });
      more.onclick = async () => { close(); const v = await ask('Insert table', 'Columns × rows:', { input: { value: '4 x 3' } }); const n = v && String(v).match(/(\d+)\D+(\d+)/); if (n) go(Math.max(1, Math.min(100, +n[2])), Math.max(1, Math.min(30, +n[1]))); };
      pop.append(label, grid, more); document.body.append(pop); const r = insertBtn.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(innerWidth - 220, r.left)) + 'px'; pop.style.top = (r.bottom + 4 + 230 > innerHeight ? Math.max(8, r.top - 234) : r.bottom + 4) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true));
    });
    const tools = hh('span', { class: 'cre-g cre-table', style: { display: 'none' }, title: 'Table tools (the cursor is in a table)' },
      hh('b', { style: { fontSize: '11.5px', opacity: '.7', marginRight: '2px' } }, 'Table:'),
      B('⬆+', 'Insert a row above', () => addRow(false)), B('⬇+', 'Insert a row below', () => addRow(true)),
      B('⬅+', 'Insert a column left', () => addCol(false)), B('➡+', 'Insert a column right', () => addCol(true)),
      L('Delete', '✕ Delete', [['row', 'Delete the row(s)'], ['col', 'Delete the column(s)'], ['clear', 'Clear the chosen cells'], ['table', 'Delete the table']], del),
      B('⧉ Merge', 'Merge the chosen cells (drag across them first)', merge), B('⊟ Split', 'Split the cell: a merged cell back to its pieces, or into columns × rows', split),
      L('Borders and width', '▢ Borders', [['all', 'All borders'], ['outside', 'Outside only'], ['rows', 'Lines between rows'], ['none', 'No borders'], ['wide', 'Width: page wide'], ['fit', 'Width: fit the contents']], borders),
      B('▤ Header', 'Header row on / off (the first row bold, light grey)', header),
      L('Vertical alignment in the cells', '↕ Cell', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], valign));
    for (const x of EXTRA.filter((x) => x.group === 'table')) { try { const el = x.make(T); if (el) tools.append(el); } catch (e) { console.warn('CraftEditor tool ' + x.id, e); } }
    // the chosen cells, marked while you drag across them (marks over the page, never in the text)
    const marks = []; const clearMarks = () => { while (marks.length) marks.pop().remove(); };
    function showMarks() {
      clearMarks(); const s = document.getSelection(); if (!s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode)) return; const r = s.getRangeAt(0);
      for (const tb of ed.querySelectorAll('table')) { if (!r.intersectsNode(tb)) continue; const cs = [...tb.querySelectorAll('td,th')].filter((td) => td.closest('table') === tb && r.intersectsNode(td)); if (cs.length < 2) continue;
        for (const td of cs) { const b = td.getBoundingClientRect(), m = hh('div', { style: { position: 'fixed', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', background: 'rgba(34,211,238,.18)', outline: '1.5px solid #22d3ee', outlineOffset: '-1.5px', pointerEvents: 'none', zIndex: 2147482000 } }); document.body.append(m); marks.push(m); } }
    }
    addEventListener('scroll', clearMarks, true); addEventListener('resize', clearMarks);
    // the column width: drag a cell's right edge
    let sizing = false, edge = null;   // edge: { td, side } under the pointer (a shared border belongs to either cell)
    ed.addEventListener('mousemove', (e) => {
      if (sizing) return; const td = e.target.closest && e.target.closest('td,th'); edge = null;
      if (td && ed.contains(td)) { const b = td.getBoundingClientRect(); if (Math.abs(e.clientX - b.right) < 5) edge = { td, side: 'right' }; else if (Math.abs(e.clientX - b.left) < 5) edge = { td, side: 'left' }; }
      if (edge && edge.side === 'left') { const m = model(tableOf(edge.td)), x = at(m, edge.td); if (!x || x.c === 0) edge = null; }
      ed.style.cursor = edge ? 'col-resize' : (ed.style.cursor === 'col-resize' ? '' : ed.style.cursor);
    });
    ed.addEventListener('mousedown', (e) => {
      if (!edge || e.button) return; e.preventDefault(); flush();
      const m = model(tableOf(edge.td)), x = at(m, edge.td), col = edge.side === 'right' ? x.c + x.cs - 1 : x.c - 1;
      const same = m.cells.filter((y) => y.c === col && y.cs === 1), set = same.length ? same : m.cells.filter((y) => y.c + y.cs - 1 === col), x0 = e.clientX, w0 = set[0].el.getBoundingClientRect().width; sizing = true;
      const mv = (ev) => { const w = Math.max(24, Math.round(w0 + ev.clientX - x0)); for (const y of set) y.el.style.width = w + 'px'; };
      const up = () => { sizing = false; edge = null; ed.style.cursor = ''; removeEventListener('mousemove', mv); removeEventListener('mouseup', up); changed(); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
    const sync = () => { if (!ed.isConnected) { clearMarks(); return; } const td = here(); if (td) last = td; tools.style.display = td || (last && last.isConnected && document.activeElement !== ed) ? '' : 'none'; showMarks(); };
    document.addEventListener('selectionchange', sync);
    return { insertBtn, tools, here, insert, merge, split, addRow, addCol, del, chosen, lastCell: () => (last && last.isConnected ? last : null) };
  }
  const register = (id, d) => { const i = EXTRA.findIndex((x) => x.id === id); const v = Object.assign({ id, group: 'insert' }, d); if (i >= 0) EXTRA[i] = v; else EXTRA.push(v); };
  window.CraftEditor = { v: 1, attach, mount, register, stationery: (id) => (id ? stationery(id) : STATIONERY.map((s) => ({ id: s.id, name: s.name }))), fonts: FONTS.map(([v, n]) => ({ value: v, name: n })) };
})();
