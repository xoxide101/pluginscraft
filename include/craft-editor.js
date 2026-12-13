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
     document   (in insert) a file's contents at the cursor: Word, OpenDocument, RTF, web page, Markdown, text, CSV, JSON (craft-docs.js,
                loaded beside this file the first time); other files go in as a 📎 link. Pictures and files can be dropped on the text too.
     file       (only when asked: groups: [..., 'file']) Open (replace the text with a file), Save as (web page, Word, RTF, text,
                Markdown), Copy (with formatting, text only, HTML or RTF code), Change (make it text only, or clean it)
   Right-click the text: a menu with what fits there (cut / copy / paste / paste as text only, the chosen words, a link, a picture's
   size and wrap, table rows and columns, insert). Shift+right-click: the browser's own menu (spelling). F1 or ?: help for every tool.
   A narrow bar gets smaller: the words beside the icons go (the hover tips stay); opts.compact: always small.
   opts.into: an element the editor's windows go in (a modal <dialog> makes the rest of the page inert: give the dialog).
   <script data-store-prefix="myapp.">: this app's own settings (the paste mode) under that prefix.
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
     api: { ed, bar, tableBar, html() (with the page background, if any), setHtml(h), text(), cmd(c, v), focus(), undo(), redo(), destroy(), tools,
            open(files, replace), save(fmt, name), copy(how), help() }   (tools: the helpers below, for register)
     CraftEditor.register(id, { group, after, make(tools) → element })   tools: { ed, cmd, saveSel, backSel, blocks, eachBlock, changed,
             ask, toast, btn(label, title, fn), list(title, first, [[v, text]], fn), colour(value, onPick, o), sep() }
*/
(function () {
  if (window.CraftEditor) return;
  // data-store-prefix on the script tag keeps this app's settings apart (SynCraft: "syncraft."); BASE: this file's folder (craft-docs.js is beside it)
  const ME = document.currentScript, LS_PREFIX = (ME && ME.dataset.storePrefix) || '', BASE = ME && ME.src ? ME.src.replace(/[^/]*$/, '') : '';
  const EXTRA = [];   // the tools apps registered: { id, group, after, make }
  let cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true; const s = document.createElement('style');
    s.textContent = `.cre-bar{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.cre-bar.cre-own button{cursor:pointer}
.cre-g{display:inline-flex;flex-wrap:wrap;gap:3px;align-items:center}
.cre-box{min-height:220px;padding:10px 12px;border:1px solid rgba(127,127,127,.45);border-radius:8px;outline:none;background:#fff;color:#111;font:14px Arial,Helvetica,sans-serif;line-height:1.4;overflow:auto}
.cre-box table td,.cre-box table th{min-width:24px;overflow-wrap:anywhere}
.cre-box table{max-width:100%}
.cre-pop{position:fixed;z-index:2147483000;background:#1d1f26;color:#e8e8ea;border:1px solid rgba(127,127,127,.5);border-radius:10px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.cre-pop button{font:12.5px system-ui,sans-serif;color:inherit;background:rgba(127,127,127,.15);border:1px solid rgba(127,127,127,.45);border-radius:6px;padding:4px 9px;cursor:pointer}
.cre-pop input{font:13px system-ui,sans-serif;width:100%;box-sizing:border-box;padding:5px 7px;border-radius:6px;border:1px solid rgba(127,127,127,.5);background:rgba(127,127,127,.12);color:inherit}
.cre-lbl{margin-left:3px}
.cre-bar.cre-own{gap:4px;padding:4px;border:1px solid rgba(127,127,127,.28);border-radius:10px;background:rgba(127,127,127,.05)}
.cre-own .cre-g{gap:2px;padding:2px;border-radius:8px;background:rgba(127,127,127,.09);flex-wrap:nowrap}
.cre-own.cre-tiny .cre-g,.cre-own .cre-table,.cre-own .cre-insert{flex-wrap:wrap}
.cre-bar{min-width:0;max-width:100%}.cre-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;min-width:0}
.cre-bar.cre-own button,.cre-bar.cre-own select{box-sizing:border-box!important;width:auto!important;flex:0 0 auto!important;height:26px!important;min-height:0!important;margin:0!important;padding:0 7px!important;line-height:1!important;font:12.5px system-ui,sans-serif!important;color:inherit!important;border-radius:6px!important;box-shadow:none!important}
.cre-bar.cre-own button{background:transparent!important;border:1px solid transparent!important;display:inline-flex!important;align-items:center;justify-content:center;gap:0;min-width:26px!important}
.cre-bar.cre-own button:hover:not(:disabled){background:rgba(127,127,127,.22)!important;border-color:rgba(127,127,127,.4)!important}
.cre-bar.cre-own button:focus-visible,.cre-bar.cre-own select:focus-visible{outline:2px solid #22d3ee!important;outline-offset:0}
.cre-bar.cre-own select{background:rgba(127,127,127,.12)!important;border:1px solid rgba(127,127,127,.38)!important;max-width:132px!important;padding:0 4px!important}
.cre-bar.cre-own.cre-narrow button,.cre-bar.cre-own.cre-narrow select{height:24px!important;padding:0 5px!important;font-size:12px!important}
.cre-bar.cre-own.cre-narrow select{max-width:96px!important}
.cre-bar.cre-own.cre-tiny button,.cre-bar.cre-own.cre-tiny select{height:22px!important;padding:0 3px!important;font-size:11.5px!important;min-width:22px!important}
.cre-bar.cre-own.cre-tiny select{max-width:68px!important}
.cre-own .cre-table b{padding:0 4px}
.cre-bar.cre-rows{flex-direction:column;align-items:stretch;flex-wrap:nowrap}
.cre-row{display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}
.cre-row>*{flex:0 1 auto;min-width:0}
.cre-bar.cre-measure .cre-g{flex-wrap:nowrap!important}
.cre-menubar{display:flex;gap:1px;flex-wrap:wrap;align-items:center;padding:0 2px}
.cre-menubar>button{background:none!important;border:0!important;color:inherit!important;padding:3px 9px!important;border-radius:6px!important;cursor:pointer;font:13px system-ui,sans-serif!important;width:auto!important;height:auto!important;min-height:0!important;margin:0!important;box-shadow:none!important}
.cre-menubar>button:hover,.cre-menubar>button.on{background:rgba(127,127,127,.2)!important}
.cre-mbpop{min-width:230px;max-width:360px;padding:4px!important;display:grid;gap:1px;overflow:auto}
.cre-mbpop .cre-mi{display:flex!important;align-items:center;gap:8px;width:100%!important;text-align:left!important;background:none!important;border:0!important;color:inherit!important;padding:5px 8px!important;border-radius:6px!important;font:13px system-ui,sans-serif!important;cursor:pointer;height:auto!important;min-height:0!important;margin:0!important;box-shadow:none!important}
.cre-mbpop .cre-mi:hover:not(:disabled){background:rgba(127,127,127,.2)!important}.cre-mbpop .cre-mi:disabled{opacity:.45}
.cre-mii{flex:0 0 22px;text-align:center}.cre-mbh{font:600 10.5px system-ui,sans-serif;opacity:.6;padding:7px 8px 2px;text-transform:uppercase;letter-spacing:.06em}.cre-mbsub{padding-left:16px}
.cre-pop button.on{outline:2px solid #22d3ee;outline-offset:0}
.cre-obj{position:fixed;z-index:2147482990;display:flex;gap:3px;align-items:center;flex-wrap:wrap;max-width:min(600px,96vw);background:#1d1f26;color:#e8e8ea;border:1px solid rgba(127,127,127,.5);border-radius:9px;padding:3px 5px;box-shadow:0 6px 18px rgba(0,0,0,.35);font:12px system-ui,sans-serif}
.cre-obj button,.cre-obj select{box-sizing:border-box!important;width:auto!important;height:24px!important;min-height:0!important;margin:0!important;padding:0 6px!important;font:12px system-ui,sans-serif!important;line-height:1!important;color:inherit!important;background:rgba(127,127,127,.14)!important;border:1px solid rgba(127,127,127,.35)!important;border-radius:5px!important;cursor:pointer;box-shadow:none!important}
.cre-obj button:hover{background:rgba(127,127,127,.3)!important}.cre-obj button.on{border-color:#22d3ee!important;background:rgba(34,211,238,.18)!important}.cre-obj select{max-width:120px!important}
.cre-obj b{padding:0 4px;font-weight:600;white-space:nowrap}.cre-obj i{width:1px;height:18px;background:rgba(127,127,127,.4)}
.cre-frame{position:fixed;z-index:2147482980;pointer-events:none;outline:2px solid #22d3ee;outline-offset:1px;border-radius:2px}
.cre-handle{position:fixed;z-index:2147482991;width:12px;height:12px;background:#22d3ee;border:2px solid #fff;border-radius:3px;cursor:nwse-resize;touch-action:none;box-sizing:border-box}
.cre-bar.cre-own.cre-tbar{border:0!important;padding:0!important;background:none!important}
.cre-bar.cre-narrow .cre-lbl{display:none}
.cre-bar.cre-narrow{gap:3px 5px}.cre-bar.cre-narrow .cre-g{gap:2px}
.cre-bar.cre-narrow select{max-width:96px}.cre-bar.cre-tiny select{max-width:68px}
.cre-box img{max-width:100%}
.cre-menu{position:fixed;z-index:2147483001;min-width:230px;max-width:300px;max-height:calc(100vh - 16px);overflow:auto;padding:4px;font:13px system-ui,sans-serif}
.cre-menu .cre-mi{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:none!important;border:0!important;border-radius:5px;padding:5px 9px!important;color:inherit;cursor:pointer}
.cre-menu .cre-mi:hover:not(:disabled),.cre-menu .cre-mi:focus{background:rgba(34,211,238,.18)!important;outline:none}
.cre-menu .cre-mi:disabled{opacity:.4;cursor:default}.cre-menu .cre-mi i{font-style:normal;width:18px;text-align:center}
.cre-menu .cre-k{margin-left:auto;opacity:.55;font-size:11px;padding-left:12px}
.cre-menu .cre-mh{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;opacity:.55;padding:6px 9px 2px}
.cre-menu hr{border:0;border-top:1px solid rgba(127,127,127,.35);margin:3px 4px}
.cre-menu .cre-strip{display:flex;flex-wrap:wrap;gap:2px;padding:2px 5px}
.cre-menu .cre-strip button{min-width:28px;padding:3px 5px!important;font-size:13px}
.cre-help{width:min(620px,94vw);max-height:min(80vh,720px);overflow:auto;display:grid;gap:6px;font:13px system-ui,sans-serif}
.cre-help h4{margin:8px 0 2px;font-size:12px;text-transform:uppercase;letter-spacing:.06em;opacity:.7}
.cre-help dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 12px;margin:0}.cre-help dt{font-weight:600;white-space:nowrap}.cre-help dd{margin:0;opacity:.9}
@media (prefers-color-scheme: light){.cre-pop,.cre-obj{background:#fbfbf8;color:#1d1f26}}`;
    document.head.append(s);
  }
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'html') el.innerHTML = v; else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); else if (k === 'class') el.className = v; else el.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  // a small ask (when the app gives none): title, text, a box → Promise of the text or null
  function askBox(title, text, o, into) {
    css(); return new Promise((done) => {
      const back = h('div', { style: { position: 'fixed', inset: '0', zIndex: 2147483000, background: 'rgba(0,0,0,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' } });
      const inp = h('input', { type: 'text', value: (o && o.input && o.input.value) || '' }), card = h('div', { class: 'cre-pop', style: { position: 'static', width: 'min(360px,90vw)', display: 'grid', gap: '8px' } },
        h('b', null, title), h('div', { style: { fontSize: '13px', opacity: '.85' } }, text), inp);
      const end = (v) => { back.remove(); done(v); }, row = h('div', { style: { display: 'flex', gap: '6px', justifyContent: 'flex-end' } }, h('button', { type: 'button', onclick: () => end(null) }, 'Cancel'), h('button', { type: 'button', onclick: () => end(inp.value) }, 'OK'));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); end(inp.value); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } });
      card.append(row); back.append(card); (into || document.body).append(back); inp.focus(); inp.select();
    });
  }
  function toastBox(t, into) { const d = h('div', { style: { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 2147483000, background: '#222', color: '#fff', padding: '8px 14px', borderRadius: '8px', font: '13px system-ui', maxWidth: '80vw' } }, t); (into || document.body).append(d); setTimeout(() => d.remove(), 3600); }
  const TD_CSS = 'border:1px solid #999;padding:4px 8px;vertical-align:top;min-width:24px';
  // clean paste: the meaning stays (bold, italic, underline, lists, headings, links, tables, alignment), the clutter goes
  const KEEP = { P: 'p', DIV: 'p', H1: 'h1', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', BLOCKQUOTE: 'blockquote', PRE: 'pre', UL: 'ul', OL: 'ol', LI: 'li', TABLE: 'table', THEAD: 'tbody', TBODY: 'tbody', TFOOT: 'tbody', TR: 'tr', TD: 'td', TH: 'th', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', SUB: 'sub', SUP: 'sup', A: 'a', BR: 'br', HR: 'hr', IMG: 'img', CODE: 'code' };
  // safe: stored or shared HTML going into the box keeps all its formatting, but nothing that runs (scripts, frames,
  // forms, on… handlers, javascript: links, srcdoc): a note synced from elsewhere cannot run code in this page
  function safeHtml(src) {
    if (src == null || src === '') return src; const doc = new DOMParser().parseFromString('<body>' + String(src) + '</body>', 'text/html');
    doc.body.querySelectorAll('script,iframe,frame,frameset,object,embed,applet,link,meta,base,form,input,button,select,textarea,noscript,template,portal').forEach((x) => x.remove());
    for (const e of doc.body.querySelectorAll('*')) for (const a of [...e.attributes]) { const n = a.name.toLowerCase(), v = a.value.replace(/[\u0000- ]/g, '').toLowerCase();
      if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction' || ((n === 'href' || n === 'src' || n === 'xlink:href' || n === 'action' || n === 'background' || n === 'poster') && /^(javascript|vbscript|data:text\/html)/.test(v)) || (n === 'style' && /expression\(|javascript:|behavior\s*:/i.test(a.value))) e.removeAttribute(a.name); }
    return doc.body.innerHTML; }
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
    const host = () => (opts.into && opts.into.isConnected ? opts.into : document.body);   // where the editor's windows go
    const ask = opts.ask || ((t, x, o) => askBox(t, x, o, host())), toast = opts.toast || ((t) => toastBox(t, host()));
    const escKey = (close) => { const k = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }; document.addEventListener('keydown', k, true); return () => document.removeEventListener('keydown', k, true); };   // Esc closes the top window only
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
    const changed = () => { record(); if (opts.changed) opts.changed(); if (typeof keepDraft === 'function') keepDraft(); };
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
    const btn = (label, title, fn, style, words) => h('button', { type: 'button', title, 'aria-label': words || title.split(/[:(.]/)[0], style, onmousedown: (e) => { e.preventDefault(); flush(); }, onclick: fn }, label, words ? h('span', { class: 'cre-lbl' }, words) : null);
    const list = (title, first, items, fn) => h('select', { title, onmousedown: () => { flush(); saveSel(); }, onfocus: saveSel, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v !== '') fn(v); } }, h('option', { value: '' }, first), items.map(([v, tx]) => h('option', { value: v }, tx)));
    const sep = () => h('span', { style: { width: '1px', height: '18px', background: 'rgba(127,127,127,.4)', margin: '0 2px' } });
    function colour(value, onPick, o) {   // a colour button: the Craft colour tool beside it, or a plain colour box
      o = o || {}; let cur = value;
      if (!window.CraftColorTool) { const i = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000', title: o.title || 'Colour', style: { width: '34px', padding: '0' }, onmousedown: saveSel }); i.onchange = () => onPick(i.value, { hex: i.value }); return i; }
      const sw = h('i', { style: { display: 'inline-block', width: '14px', height: '14px', borderRadius: '3px', border: '1px solid rgba(127,127,127,.6)', background: value, verticalAlign: 'middle' } });
      const b = h('button', { type: 'button', title: o.title || 'Colour', onmousedown: (e) => { e.preventDefault(); flush(); saveSel(); },
        onclick: async () => { const c = await window.CraftColorTool.open(Object.assign({ anchor: b, value: /^#/.test(cur) ? cur : '#000000', alpha: false, toast, into: opts.into && opts.into.isConnected ? opts.into : undefined }, o.tool || {})); if (!c) return; cur = c.auto ? (o.auto || '#000000') : c.extra ? (c.back || cur) : c.hex; sw.style.background = cur; onPick(cur, c); } },
        o.label ? h('span', { style: { marginRight: '3px' } }, o.label) : null, sw, h('span', { style: { fontSize: '9px', opacity: '.7', marginLeft: '3px' } }, '▼'));
      Object.defineProperty(b, 'value', { get: () => cur, set: (v) => { cur = v; sw.style.background = v; } });
      return b;
    }
    const clipart = (fn) => {   // CraftClipartPicker (clipart-picker.js): the clip-art server, this browser's library, My pictures
      const P = window.CraftClipartPicker; if (!P) return toast('Clip art: this page has no clip-art picker (clipart-picker.js)');
      saveSel(); P.open({ app: opts.app || 'Craft', svg: false, into: opts.into && opts.into.isConnected ? opts.into : undefined, onPick: async (pic) => { try {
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
    const SCRIPTS = Object.assign({ symbols: ['js/craft-symbols.js'], barcode: ['lib/bwip-js-min.js', 'lib/qrcode.min.js', 'js/craft-barcode.js'], docs: [(BASE || 'js/') + 'craft-docs.js'] }, opts.scripts || {});
    const barcodeOn = opts.barcode !== false && !!((opts.scripts && opts.scripts.barcode) || window.CraftBarcode);   // (only where the barcode engine is)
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
      let unEsc = () => {}; const pop = h('div', { class: 'cre-pop', style: { display: 'grid', gridTemplateColumns: 'repeat(10, 28px)', gap: '3px' } }), close = () => { pop.remove(); unEsc(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      for (const c of (tab === 'emoji' ? QUICK_EMOJI : QUICK)) pop.append(h('button', { type: 'button', style: { padding: '2px', fontSize: '15px' }, onmousedown: (e) => e.preventDefault(), onclick: () => { close(); backSel(); document.execCommand('insertText', false, c); changed(); } }, c));
      host().append(pop); unEsc = escKey(close); const r = bar.getBoundingClientRect(); pop.style.left = Math.max(8, r.left + 40) + 'px'; pop.style.top = (r.bottom + 4) + 'px'; setTimeout(() => document.addEventListener('pointerdown', out, true));
    }
    async function barcode() {
      saveSel(); await need('barcode', () => window.CraftBarcode && window.bwipjs); const B = window.CraftBarcode; if (!B || !B.open) return toast('Barcode: this page has no barcode engine (craft-barcode.js from BarcodeCraft)');
      saveSel(); B.open({ app: opts.app || 'Craft', onInsert: async (made) => { try {
        const src = await B.dataUrl(made, opts.barcodeDpi || 200), w = Math.round(made.wmm * 96 / 25.4), hh = Math.round(made.hmm * 96 / 25.4);
        backSel(); document.execCommand('insertHTML', false, `<img src="${src}" width="${w}" height="${hh}" alt="${String(made.value || '').replace(/[<>"&]/g, ' ').slice(0, 120)}" style="width:${w}px;height:${hh}px">`); changed();
      } catch (e) { toast('The barcode could not be put in: ' + e.message); } } });
    }
    const tools = { tableWidth: opts.tableWidth, ed, host, escKey, cmd, clipart, barcode, styleSel, changeCase, saveSel, backSel, blocks, eachBlock, changed, flush, undo: () => go(-1), redo: () => go(1), ask, toast, btn, list, colour, sep, h, cleanHtml, paintBg };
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
    // ---- pictures and files: big pictures are made smaller (not refused); documents through craft-docs.js; other files as a 📎 link
    const attrEsc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const readUrl = (f) => new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok(rd.result); rd.onerror = () => no(rd.error); rd.readAsDataURL(f); });
    async function picture(f) {
      const max = opts.pictureMax || 1.5e6, url = await readUrl(f); if (f.size <= max || /svg|gif/.test(f.type)) { if (f.size > max * 4) throw new Error('pictures up to ' + (max * 4 / 1e6).toFixed(0) + ' MB'); return url; }
      const img = new Image(); img.src = url; await img.decode(); const side = opts.pictureSide || 1600, k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      let out = /png/.test(f.type) ? cv.toDataURL('image/png') : ''; if (!out || out.length > max * 1.37) out = cv.toDataURL('image/jpeg', 0.86);
      toast(`${f.name}: made smaller to fit (${cv.width} × ${cv.height})`); return out;
    }
    async function insertPics(files) { let html = ''; for (const f of files) { try { html += `<img src="${await picture(f)}" alt="${attrEsc(f.name || 'picture')}" style="max-width:100%">`; } catch (e) { toast((f.name || 'Picture') + ': ' + e.message); } } if (html) { backSel(); document.execCommand('insertHTML', false, html); changed(); } }
    const docs = () => need('docs', () => window.CraftDocs).then(() => window.CraftDocs || Promise.reject(new Error('the document reader (craft-docs.js) is not beside the editor on this page')));
    const sizeText = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
    async function insertFiles(files, replace) {
      let D; try { D = await docs(); } catch (e) { return toast(e.message); }
      flush(); let html = ''; const said = [];
      for (const f of files) { try {
        if (/^image\//.test(f.type)) { html += `<img src="${await picture(f)}" alt="${attrEsc(f.name)}" style="max-width:100%">`; said.push(f.name); continue; }
        const got = await D.read(f);
        if (got) { html += got.note === 'clean' ? cleanHtml(got.html) : got.html; said.push(`${f.name} (${got.kind})`); continue; }
        const fm = opts.fileMax || 2e6; if (f.size > fm) { toast(`${f.name}: files up to ${sizeText(fm)} go in as a link`); continue; }
        html += `<a href="${await readUrl(f)}" download="${attrEsc(f.name)}" title="${attrEsc(f.name)}">📎 ${attrEsc(f.name)} (${sizeText(f.size)})</a>&nbsp;`; said.push(f.name + ' (as a 📎 file link)');
      } catch (e) { toast(f.name + ': ' + e.message); } }
      if (!html) return;
      html = safeHtml(html); if (replace) { ed.innerHTML = html; setPage(null, true); changed(); ed.focus(); } else { backSel(); document.execCommand('insertHTML', false, html); changed(); }
      toast((replace ? 'Opened ' : 'Put in ') + said.join(', ') + (replace ? ' · Undo (Ctrl+Z) brings the old text back' : ''));
    }
    const DOC_OPEN = '.docx,.odt,.rtf,.html,.htm,.md,.markdown,.txt,.csv,.tsv,.json,.log,.ini,.xml,.doc,image/*';
    const chooseFiles = (accept, multiple, fn) => { saveSel(); const i = h('input', { type: 'file', accept: accept || null, multiple: multiple || null }); i.onchange = () => { if (i.files.length) fn([...i.files]); }; i.click(); };
    const link = async () => { saveSel(); const s0 = document.getSelection(); const a0 = s0.rangeCount && s0.anchorNode && (s0.anchorNode.nodeType === 1 ? s0.anchorNode : s0.anchorNode.parentNode).closest('a');
      const u = await ask('Link', 'The web address (or mailto:someone@example.com):', { input: { value: a0 ? a0.getAttribute('href') : 'https://' } }); if (!u) return; backSel(); if (a0 && ed.contains(a0)) a0.setAttribute('href', u); else if (document.getSelection().isCollapsed) document.execCommand('insertHTML', false, `<a href="${attrEsc(u)}">${attrEsc(u)}</a>`); else document.execCommand('createLink', false, u); changed(); };
    const clipIn = () => clipart((src, pic) => { backSel(); document.execCommand('insertHTML', false, `<img src="${src}" alt="${String(pic.name || 'clip art').replace(/["<>&]/g, '')}" style="max-width:100%">`); changed(); });
    if (has('insert')) bar.append(G('insert',
      btn('―', 'Line: a line across the page, under the cursor', () => cmd('insertHorizontalRule')),
      btn('🔗', 'Link: choose words first, then give the web address. Right-click a link to open, change or remove it', link),
      btn('🖼', 'Picture: one or more pictures from your computer into the text (big ones are made smaller to fit). You can also drop pictures on the text, or paste them (Ctrl+V). Right-click a picture for its size and wrap', () => chooseFiles('image/*', true, insertPics), null, 'Picture'),
      btn('❀', 'Clip art: a picture from the clip-art library (the clip-art server, this browser, My pictures)', clipIn, null, 'Clip art'),
      btn('📄', 'Document: a file’s contents at the cursor. Word (.docx), OpenDocument (.odt), rich text (.rtf), web page, Markdown, text, CSV / TSV (as a table), JSON. Any other file goes in as a 📎 link. You can also drop files on the text', () => chooseFiles('', true, (f) => insertFiles(f, false)), null, 'Document'),
      has('table') ? tk.insertBtn : null,
      btn('Ω', 'Symbols: dingbats, arrows, signs, letters from other languages', () => symbols('dingbat')), btn('😊', 'Emoji', () => symbols('emoji')),
      barcodeOn ? btn('▥', 'Barcode or QR code (a website, a contact, Wi-Fi, …): BarcodeCraft. It goes in as a picture, so every mail program shows it', () => barcode(), null, 'Barcode') : null,
      list('Date and time: put today’s date or the time in as text', '📅 Date', DATES(), (v) => { backSel(); document.execCommand('insertText', false, v); changed(); }),
      btn('🎨', 'Background: a colour, a picture or stationery behind the page, the table or the chosen cells', () => bgPanel(), null, 'Background')));
    let pasteMode = 'clean'; try { pasteMode = localStorage.getItem(LS_PREFIX + 'craft-editor-paste') || 'clean'; } catch (e) { /* */ }
    const PASTE = { clean: 'Paste: clean', keep: 'Paste: keep all', text: 'Paste: text only' };
    const pasteSel = list('How pasting works (Ctrl+Shift+V: text only, always)', '📋 ' + PASTE[pasteMode], [['clean', 'Clean: bold, lists, tables, links stay; fonts and clutter go'], ['keep', 'Keep everything as it was'], ['text', 'Text only']], (v) => { pasteMode = v; try { localStorage.setItem(LS_PREFIX + 'craft-editor-paste', v); } catch (e) { /* */ } pasteSel.options[0].textContent = '📋 ' + PASTE[v]; toast(PASTE[v]); });
    if (has('history')) bar.append(G('history', btn('⌫', 'Clear formatting: the chosen words go back to plain text (bold, colours, fonts and sizes go)', () => cmd('removeFormat')), btn('↶', 'Undo (Ctrl+Z): typing, tables, shading, backgrounds', () => go(-1)), btn('↷', 'Redo (Ctrl+Y)', () => go(1)), pasteSel));
    // ---- 📂 file: open, save as, copy, change (only when the app asks for the group)
    async function saveAs(fmt, name) { let D; try { D = await docs(); } catch (e) { return toast(e.message); } flush();
      const n = name || await ask('Save as ' + (SAVE.find((x) => x[0] === fmt) || [, fmt])[1], 'The file name:', { input: { value: opts.fileName || 'document' } }); if (!n) return; const got = D.save(html(), fmt, n); toast('Saved ' + got + ' (in your Downloads)'); }
    async function copyAs(how) { flush(); const hh = html(), tx = ed.innerText; try {
      if (how === 'rich') await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([hh], { type: 'text/html' }), 'text/plain': new Blob([tx], { type: 'text/plain' }) })]);
      else if (how === 'rtf') { const D = await docs(); await navigator.clipboard.writeText(D.htmlToRtf(hh)); } else await navigator.clipboard.writeText(how === 'html' ? hh : tx);
      toast({ rich: 'Copied with its formatting: paste it into Word, a mail or another Craft app', text: 'Copied as text only', html: 'Copied the HTML code', rtf: 'Copied the RTF code' }[how]);
    } catch (e) { toast('The browser did not allow copying here: choose the text and press Ctrl+C'); } }
    async function change(how) { flush(); if (how === 'text') { let D; try { D = await docs(); } catch (e) { return toast(e.message); } ed.innerHTML = D.textToHtml(ed.innerText); setPage(null, true); changed(); toast('Text only now: Undo (Ctrl+Z) brings the formatting back'); }
      else if (how === 'clean') { ed.innerHTML = cleanHtml(ed.innerHTML); changed(); toast('Cleaned: fonts and clutter gone, bold, lists, tables and links kept'); } }
    const SAVE = [['html', 'Web page (.html)'], ['doc', 'Word (.doc)'], ['rtf', 'Rich text (.rtf)'], ['txt', 'Text only (.txt)'], ['md', 'Markdown (.md)']];
    // ---- 🗋 the basics: new, save (the app's own, else My files, else a download), My files (the Craft account), print / PDF
    const MYF = () => window.CraftFiles, FOLDER = () => opts.folder || opts.app || 'Documents';
    function newDoc() { flush(); ed.innerHTML = '<p><br></p>'; setPage(null, true); changed(); ed.focus(); toast('A new, empty text: Undo (Ctrl+Z) brings the old one back'); }
    function printIt() { flush(); const f = h('iframe', { title: 'print', style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' } }); document.body.append(f);
      const d0 = f.contentDocument; d0.open(); d0.write('<!doctype html><html><head><meta charset="utf-8"><title>' + attrEsc(opts.fileName || 'document') + '</title><style>body{font:12pt/1.45 Calibri,"Segoe UI",system-ui,sans-serif;color:#000;background:#fff;margin:0}img{max-width:100%}table{border-collapse:collapse;max-width:100%}td,th{vertical-align:top}@page{margin:18mm}</style></head><body>' + html() + '</body></html>'); d0.close();
      setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Print: ' + e.message); } setTimeout(() => f.remove(), 60000); }, 300); toast('Print: pick “Save as PDF” as the printer for a PDF'); }
    async function fromMyFiles() { if (!MYF()) return toast('My files is not on this page (craft-files.js)');
      try { const got = await MYF().pick({ app: opts.app || 'editor', folder: FOLDER(), accept: /\.(docx|odt|rtf|html?|md|markdown|txt|csv|tsv|json)$/i, title: 'Open a document' }); if (got && got.blob) insertFiles([new File([got.blob], got.name, { type: got.blob.type || '' })], true); } catch (e) { toast('My files: ' + (e.message || e)); } }
    async function toMyFiles(fmt) { if (!MYF()) return toast('My files is not on this page (craft-files.js)'); let D; try { D = await docs(); } catch (e) { return toast(e.message); } flush();
      const n = await ask('Save to My files › ' + FOLDER(), 'The file name:', { input: { value: opts.fileName || 'document' } }); if (!n) return; const w = D.write(html(), fmt || 'html', n);
      try { await MYF().saveFile({ folder: FOLDER(), name: w.name, blob: w.blob }); toast('Saved in My files › ' + FOLDER() + ' › ' + w.name); } catch (e) { toast('Not saved: ' + (e.message || e)); } }
    async function saveIt() { flush(); if (typeof opts.onSave === 'function') { try { await opts.onSave(html(), { text: ed.innerText }); toast(opts.savedText || 'Saved'); } catch (e) { toast('Not saved: ' + (e.message || e)); } return; }
      return MYF() ? toMyFiles('html') : saveAs('html'); }
    const saveWhat = () => (typeof opts.onSave === 'function' ? (opts.saveText || 'Save') : MYF() ? 'Save to My files' : 'Save (download a web page)');
    // ---- more of File: mail it, share, properties, the kept draft; Edit: find and replace
    function mailIt() { flush(); const t = ed.innerText.trim(), sub = encodeURIComponent(opts.fileName || (t.split('\n')[0] || 'Note').slice(0, 80));
      if (t.length > 1800) { copyAs('rich'); location.href = 'mailto:?subject=' + sub + '&body=' + encodeURIComponent('(Paste here: the text is on the clipboard, with its formatting)'); return toast('Long text: it is on the clipboard; paste it into the mail'); }
      location.href = 'mailto:?subject=' + sub + '&body=' + encodeURIComponent(t); }
    async function shareIt() { flush(); const t = ed.innerText.trim(); if (!navigator.share) { await copyAs('text'); return toast('This browser cannot share: the text is copied instead'); } try { await navigator.share({ title: opts.fileName || 'Text', text: t }); } catch (e) { /* closed */ } }
    function card(title, rows, foot) { let unEsc = () => {}; const pop = h('div', { class: 'cre-pop', role: 'dialog', 'aria-label': title, style: { width: '300px', font: '13px system-ui,sans-serif', display: 'grid', gap: '6px' } }), close = () => { pop.remove(); unEsc(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      pop.append(h('b', null, title), ...rows, h('div', { style: { display: 'flex', gap: '6px', justifyContent: 'flex-end' } }, ...(foot || []), h('button', { type: 'button', onclick: close }, 'Close')));
      host().append(pop); unEsc = escKey(close); const r0 = ed.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - 310, r0.right - 310)) + 'px'; pop.style.top = Math.max(8, r0.top + 8) + 'px'; setTimeout(() => document.addEventListener('pointerdown', out, true)); return { pop, close }; }
    function properties() { flush(); const t = ed.innerText, words = (t.match(/\S+/g) || []).length, Q = (q) => ed.querySelectorAll(q).length;
      const row = (k, v) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px' } }, h('span', { style: { opacity: '.75' } }, k), h('b', { style: { fontWeight: '600' } }, String(v)));
      card('ⓘ Properties', [row('Words', words.toLocaleString()), row('Characters', t.replace(/\n/g, '').length.toLocaleString()), row('Characters, no spaces', t.replace(/\s/g, '').length.toLocaleString()), row('Paragraphs', Q('p,li,h1,h2,h3,h4,blockquote,pre')), row('Pictures', Q('img')), row('Tables', Q('table')), row('Links', Q('a[href]')), row('Reading time', words < 230 ? 'under a minute' : Math.round(words / 230) + ' min'), row('Size', sizeText(new Blob([html()]).size))]); }
    const DKEY = LS_PREFIX + 'craft-editor-draft-' + (opts.app || 'editor') + (opts.draftKey ? '-' + opts.draftKey : '');
    let draftT = 0; const keepDraft = () => { if (opts.drafts === false) return; clearTimeout(draftT); draftT = setTimeout(() => { try { localStorage.setItem(DKEY, JSON.stringify({ at: Date.now(), html: html() })); } catch (e) { /* full */ } }, 1500); };
    function recoverDraft() { let d0 = null; try { d0 = JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) { /* */ } if (!d0 || !d0.html) return toast('No kept draft yet (it is kept as you type)');
      flush(); ed.innerHTML = safeHtml(d0.html); setPage(null, true); unwrapPage(); changed(); toast('The draft from ' + new Date(d0.at).toLocaleString() + ' is back · Undo (Ctrl+Z) brings this one back'); }
    function findPanel(replace) { flush(); saveSel(); const sel0 = document.getSelection().toString();
      const fi = h('input', { type: 'search', placeholder: 'Find', value: sel0 && sel0.length < 80 ? sel0 : '', style: { width: '100%', boxSizing: 'border-box' } }), ri = h('input', { type: 'text', placeholder: 'Replace with', style: { width: '100%', boxSizing: 'border-box' } }), mc = h('input', { type: 'checkbox', style: { width: 'auto' } }), info = h('div', { style: { fontSize: '12px', opacity: '.75', minHeight: '16px' } });
      const texts = () => { const out = [], w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) out.push(n); return out; };
      const norm = (x) => (mc.checked ? x : x.toLowerCase());
      function next() { const q = fi.value; if (!q) return; const s0 = document.getSelection(), all = texts(); let startNode = s0.rangeCount && ed.contains(s0.focusNode) ? s0.focusNode : null, startOff = startNode ? s0.focusOffset : 0, passed = !startNode;
        for (let round = 0; round < 2; round++) for (const n of all) { if (!passed) { if (n !== startNode) continue; passed = true; } const from = n === startNode && round === 0 ? startOff : 0, i = norm(n.data).indexOf(norm(q), from); if (i >= 0) { const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + q.length); s0.removeAllRanges(); s0.addRange(rg); (n.parentElement || ed).scrollIntoView({ block: 'nearest' }); info.textContent = ''; return true; } if (round === 0 && n === all[all.length - 1]) { passed = true; startNode = null; } }
        info.textContent = 'Not found'; return false; }
      function one() { const s0 = document.getSelection(); if (s0.rangeCount && ed.contains(s0.anchorNode) && norm(s0.toString()) === norm(fi.value) && fi.value) { ed.focus(); document.execCommand('insertText', false, ri.value); changed(); } next(); }
      function all() { const q = fi.value; if (!q) return; flush(); let k = 0; const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mc.checked ? 'g' : 'gi'); for (const n of texts()) { const t = n.data.replace(re, () => { k++; return ri.value; }); if (t !== n.data) n.data = t; } changed(); info.textContent = k ? k + ' replaced (Undo, Ctrl+Z, brings them back)' : 'Not found'; }
      fi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); next(); } });
      const c = card(replace ? '⌕ Find and replace' : '⌕ Find', [fi, replace ? ri : null, h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', margin: '0' } }, mc, 'Match case'), info].filter(Boolean),
        [h('button', { type: 'button', title: 'The next one (Enter)', onclick: next }, 'Find next'), replace ? h('button', { type: 'button', title: 'Replace this one and find the next', onclick: one }, 'Replace') : null, replace ? h('button', { type: 'button', title: 'Replace every one at once', onclick: all }, 'All') : null].filter(Boolean));
      setTimeout(() => fi.focus()); return c; }
    function fileLines() { const sub = (name, tip, items) => ({ sub: name, tip, items });
      return [{ icon: '🗋', text: 'New', tip: 'Start again with an empty text (Undo brings the old one back)', run: newDoc },
        { icon: '📂', text: 'Open… (this computer)', tip: 'Replace the text with a file: Word, OpenDocument, RTF, web page, Markdown, text, CSV, JSON', run: () => chooseFiles(DOC_OPEN, false, (f) => insertFiles(f, true)) },
        MYF() ? { icon: '☁', text: 'Open from My files…', tip: 'Your Craft account files (this browser when not logged in)', run: fromMyFiles } : null,
        { head: 'Save' }, { icon: '💾', text: saveWhat() + ' (Ctrl+S)', tip: typeof opts.onSave === 'function' ? 'Save it where this app keeps it' : 'Keep it', run: saveIt },
        sub('Save as (a download)', 'A copy on this computer, in your Downloads', SAVE.map(([v, t]) => ({ text: t, run: () => saveAs(v) }))),
        MYF() ? sub('Save to My files as', 'A copy in your Craft account files', SAVE.map(([v, t]) => ({ text: t, run: () => toMyFiles(v) }))) : null,
        sub('Export', 'PDF, Word, RTF, Markdown, text, web page', [{ text: 'PDF (print → Save as PDF)', run: printIt }, ...SAVE.map(([v, t]) => ({ text: t, run: () => saveAs(v) }))]),
        { head: 'Send' }, { icon: '🖨', text: 'Print… or PDF (Ctrl+P)', tip: 'Prints only the text. For a PDF pick “Save as PDF” as the printer', run: printIt },
        { icon: '✉', text: 'Mail it…', tip: 'Opens your mail program with the text (long texts go on the clipboard to paste)', run: mailIt },
        { icon: '⇪', text: 'Share…', tip: 'The share sheet of a phone or tablet (copies the text where there is none)', run: shareIt },
        { head: 'More' }, { icon: 'ⓘ', text: 'Properties: words, characters, reading time', run: properties },
        opts.drafts === false ? null : { icon: '⟲', text: 'Recover the last draft', tip: 'The text is kept in this browser as you type; bring the last kept copy back (Undo returns this one)', run: recoverDraft },
        sub('Copy all', 'Copy the whole text', [['rich', 'With formatting (Word, mail)'], ['text', 'Text only'], ['html', 'HTML code'], ['rtf', 'RTF code']].map(([v, t]) => ({ text: t, run: () => copyAs(v) }))),
        sub('Change all', 'Change the whole text', [['text', 'Make it text only'], ['clean', 'Clean it (fonts and clutter go)']].map(([v, t]) => ({ text: t, run: () => change(v) })))].filter(Boolean); }
    if (has('file')) bar.append(G('file',
      btn('🗋', 'New: start again with an empty text (Undo, Ctrl+Z, brings the old one back)', newDoc, null, 'New'),
      btn('📂', 'Open: replace the text with a file. Word (.docx), OpenDocument (.odt), rich text (.rtf), web page, Markdown, text, CSV (as a table), JSON. Undo (Ctrl+Z) brings the old text back', () => chooseFiles(DOC_OPEN, false, (f) => insertFiles(f, true)), null, 'Open'),
      btn('💾', 'Save (Ctrl+S): where this app keeps it; else into My files (your Craft account), else a download', saveIt, null, 'Save'),
      MYF() ? list('My files (your Craft account; this browser when not logged in): open a document from it, or save a copy into it', '☁ My files', [['open', 'Open from My files…'], ...SAVE.map(([v, t]) => ['save-' + v, 'Save to My files as ' + t])], (v) => (v === 'open' ? fromMyFiles() : toMyFiles(v.slice(5)))) : null,
      btn('🖨', 'Print (Ctrl+P): only the text. For a PDF pick “Save as PDF” as the printer', printIt, null, 'Print'),
      list('Save as: download the text as a file. Web page, Word (.doc), rich text (.rtf for WordPad and older programs), text only, Markdown', '💾 Save as', SAVE, (v) => saveAs(v)),
      list('Copy all of it: with its formatting (for Word or a mail), as text only, as HTML code or as RTF code', '⧉ Copy', [['rich', 'With formatting (Word, mail)'], ['text', 'Text only'], ['html', 'HTML code'], ['rtf', 'RTF code']], copyAs),
      list('Change all of it: make it text only (every format goes), or clean it (fonts and clutter go; bold, lists, tables, links stay)', '⇄ Change', [['text', 'Make it text only'], ['clean', 'Clean it']], change)));
    // ---- ☰ sections: every part of the bar can be switched on and off by the person (remembered for this app), with ready-made sets
    const SECTIONS = [['style', 'Style', 'Paragraph style, font, size, case, letter spacing'], ['font', 'Font', 'Bold, italic, underline, strike, raised and lowered, text colour, highlight'], ['paragraph', 'Paragraph', 'Alignment, indent, line spacing, shading, bullets, numbering, quote'],
      ['insert', 'Insert', 'Line, link, picture, clip art, document, table, symbols, emoji, barcode, date, background'], ['table', 'Table tools', 'Rows, columns, merge, split, borders, header (while the cursor is in a table)'], ['history', 'Undo and paste', 'Clear formatting, undo, redo, how pasting works'], ['file', 'File', 'Open, save as (web page, Word, RTF, text, Markdown), copy, make it text only']].filter(([k]) => has(k));
    const PRESETS = [['all', 'Everything', SECTIONS.map(([k]) => k)], ['writing', 'Writing', ['style', 'font', 'paragraph', 'history']], ['mail', 'Mail', ['style', 'font', 'paragraph', 'insert', 'table', 'history']], ['simple', 'Simple', ['font', 'paragraph', 'history']]];
    const SKEY = LS_PREFIX + 'craft-editor-sections'; let shown = null; try { shown = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { /* */ }
    if (!Array.isArray(shown)) shown = opts.show ? (typeof opts.show === 'string' ? opts.show.split(',').map((x) => x.trim()) : opts.show) : SECTIONS.map(([k]) => k);
    const groupEl = (k) => bar.querySelector(':scope > .cre-' + k);
    function showSections(list, keep) { shown = list.filter((k) => SECTIONS.some(([x]) => x === k)); for (const [k] of SECTIONS) { const on = shown.includes(k); if (k === 'table') { tableBar.dataset.off = on ? '' : '1'; if (!on) tableBar.style.display = 'none'; } else { const g = groupEl(k); if (g) g.style.display = on ? '' : 'none'; } }
      if (keep !== false) { try { localStorage.setItem(SKEY, JSON.stringify(shown)); } catch (e) { /* */ } } layout(true); }
    function sectionsPanel(anchor) {
      let unEsc = () => {}; const pop = h('div', { class: 'cre-pop', style: { display: 'grid', gap: '6px', width: '300px', font: '13px system-ui,sans-serif' } }), close = () => { pop.remove(); unEsc(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      const boxes = SECTIONS.map(([k, n, tip]) => { const c = h('input', { type: 'checkbox', style: { width: 'auto', height: 'auto', flex: '0 0 auto', margin: '3px 0 0', padding: '0' } }); c.checked = shown.includes(k); c.onchange = () => showSections(SECTIONS.map(([x]) => x).filter((x) => (x === k ? c.checked : shown.includes(x)))); return h('label', { title: tip, style: { display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', textAlign: 'left', width: '100%', margin: '0', padding: '2px 0' } }, c, h('span', { style: { flex: '1', minWidth: '0' } }, h('b', { style: { fontWeight: '600' } }, n), h('div', { style: { fontSize: '11.5px', opacity: '.7' } }, tip))); });
      const sets = h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } }, ...PRESETS.map(([id, n, list]) => h('button', { type: 'button', title: 'Show: ' + list.map((k) => (SECTIONS.find(([x]) => x === k) || [, k])[1]).join(', '), onclick: () => { showSections(list); boxes.forEach((l, i) => { l.querySelector('input').checked = shown.includes(SECTIONS[i][0]); }); } }, n)));
      const rowsBox = h('div', { style: { display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' } }, h('span', { style: { fontSize: '12px', opacity: '.8', marginRight: '2px' } }, 'Rows:'), ...['auto', '2', '3', '4', '5', '6'].map((v) => { const b = h('button', { type: 'button', class: v === rowsN ? 'on' : null, title: v === 'auto' ? 'Auto: the tools wrap as the width allows' : v + ' even rows that line up at both edges (a neat block, like Word or CKEditor)', onclick: () => { setRows(v); rowsBox.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); } }, v === 'auto' ? 'Auto' : v); return b; }));
      const mbBox = h('input', { type: 'checkbox', style: { width: 'auto', height: 'auto', margin: '0' } }); mbBox.checked = mbOn; mbBox.onchange = () => setMenubar(mbBox.checked);
      pop.append(h('b', null, '☰ Which tools show'), h('div', { style: { fontSize: '11.5px', opacity: '.75' } }, 'Tick the sections you want on the bar. Kept for this app in this browser. The right-click menu and the keys always work.'), sets, rowsBox, h('label', { title: 'The menu row above the tools: File, Edit, View, Insert, Format, Table, Help', style: { display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', margin: '0' } }, mbBox, 'Menu row (File, Edit, View, Insert, Format, Table, Help)'), ...boxes,
        h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', onclick: close }, 'Close')));
      host().append(pop); unEsc = escKey(close); const r0 = anchor.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - 310, r0.right - 300)) + 'px'; pop.style.top = Math.min(innerHeight - pop.offsetHeight - 8, r0.bottom + 4) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true));
    }
    const tail = h('span', { class: (opts.groupClass || 'cre-g') + ' cre-tail' });
    if (opts.sections !== false && SECTIONS.length > 1) { const sb = btn('☰', 'Sections: choose which tools show on the bar (Everything, Writing, Mail, Simple, or your own mix)', () => sectionsPanel(sb)); tail.append(sb); }
    tail.append(btn('?', 'Help: what every button does and how to use it (F1)', () => help())); bar.append(tail);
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
      let unEsc = () => {}; const close = () => { pop.remove(); unEsc(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target) && !e.target.closest('.cct-dlg')) close(); };
      pop.style.width = '340px';
      pop.append(h('b', null, '🎨 Background'), tg, h('div', { style: { fontSize: '12px', opacity: '.8' } }, 'Stationery'), gal, h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, col, file, web, clip), h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('span', { style: { fontSize: '12px', opacity: '.8' } }, 'Picture:'), fitSel, none),
        h('div', { style: { fontSize: '11.5px', opacity: '.7' } }, 'A page background goes round the whole message (Outlook too). Stationery keeps a plain colour under its paper, so a mail program that leaves pictures out still shows the colour (and dark papers set light text).'),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', onclick: close }, 'Close')));
      host().append(pop); unEsc = escKey(close); paintTabs(); const anchor = bar.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - 360, anchor.left + 40)) + 'px'; pop.style.top = Math.min(innerHeight - pop.offsetHeight - 8, anchor.bottom + 4) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true));
    }
    for (const g of new Set(EXTRA.map((x) => x.group))) if (!['style', 'font', 'paragraph', 'insert', 'table', 'history'].includes(g) && (has(g) || opts.allExtra !== false)) bar.append(G(g));   // (an app's own group)
    const tableBar = has('table') ? tk.tools : h('span');
    setTimeout(() => showSections(shown, false));   // (the sections chosen before: after the bar is built)
    let shiftV = false;
    const key = (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); return go(-1); } if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); return go(1); }
      if (k === 'v') { shiftV = e.shiftKey; return; }
      if (e.shiftKey && (e.key === '>' || e.key === '.' || e.key === '<' || e.key === ',')) { e.preventDefault(); return stepSize(e.key === '>' || e.key === '.'); }
      if (e.shiftKey) return; const c = { l: 'justifyLeft', e: 'justifyCenter', r: 'justifyRight', j: 'justifyFull' }[e.key.toLowerCase()]; if (c && has('paragraph')) { e.preventDefault(); cmd(c); } };
    const onInput = () => { soon(); if (opts.changed) opts.changed(); keepDraft(); };
    const onBefore = (e) => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); go(e.inputType === 'historyUndo' ? -1 : 1); } };
    const onPaste = (e) => {
      const cd = e.clipboardData; if (!cd) return; const htm = cd.getData('text/html'), text = cd.getData('text/plain'), mode = shiftV ? 'text' : pasteMode; shiftV = false;
      const pics = [...(cd.files || [])].filter((f) => /^image\//.test(f.type));
      if (!htm && pics.length) { e.preventDefault(); flush(); saveSel(); insertPics(pics); return; }
      const rtf = !htm && mode !== 'text' && cd.types && [...cd.types].includes('text/rtf') ? cd.getData('text/rtf') : '';
      if (rtf) { e.preventDefault(); flush(); saveSel(); docs().then((D) => { backSel(); document.execCommand('insertHTML', false, D.rtfToHtml(rtf)); changed(); }).catch(() => { backSel(); document.execCommand('insertText', false, text); changed(); }); return; }
      if (mode === 'keep' || (!htm && mode !== 'text')) { flush(); setTimeout(changed); return; }
      e.preventDefault(); flush();
      if (mode === 'text' || !htm) document.execCommand('insertText', false, text); else document.execCommand('insertHTML', false, cleanHtml(htm));
      changed();
    };
    // ---- the right-click menu: what fits where you clicked; Shift+right-click (or Ctrl) gives the browser's own menu (spelling)
    let menuEl = null, unMenuEsc = () => {};
    const closeMenu = () => { if (menuEl) { menuEl.remove(); menuEl = null; unMenuEsc(); document.removeEventListener('pointerdown', menuOut, true); } };
    const menuOut = (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); };
    async function pasteNow(textOnly) { backSel(); try {
      if (textOnly) { const t = await navigator.clipboard.readText(); backSel(); document.execCommand('insertText', false, t); changed(); return; }
      for (const it of await navigator.clipboard.read()) { const im = it.types.find((t) => /^image\//.test(t));
        if (it.types.includes('text/html')) { const hh = await (await it.getType('text/html')).text(); backSel(); document.execCommand('insertHTML', false, pasteMode === 'keep' ? hh : pasteMode === 'text' ? attrEsc(await (await it.getType('text/plain')).text()) : cleanHtml(hh)); changed(); return; }
        if (im) { insertPics([new File([await it.getType(im)], 'pasted.' + im.split('/')[1], { type: im })]); return; }
        if (it.types.includes('text/plain')) { const t = await (await it.getType('text/plain')).text(); backSel(); document.execCommand('insertText', false, t); changed(); return; } }
    } catch (e) { toast('The browser keeps the clipboard closed to menus here: press Ctrl+V (or Ctrl+Shift+V for text only)'); } }
    const picSize = (img, w) => { flush(); if (w === 'full') { img.style.width = '100%'; img.style.height = 'auto'; img.removeAttribute('width'); img.removeAttribute('height'); } else if (w === 'orig') { img.style.width = ''; img.style.height = ''; img.removeAttribute('width'); img.removeAttribute('height'); } else { img.style.width = w + 'px'; img.style.height = 'auto'; img.removeAttribute('width'); img.removeAttribute('height'); } changed(); };
    const picWrap = (img, how) => { flush(); img.style.float = how === 'left' || how === 'right' ? how : ''; img.style.margin = how === 'left' ? '2px 12px 6px 0' : how === 'right' ? '2px 0 6px 12px' : ''; img.style.display = how === 'centre' ? 'block' : ''; if (how === 'centre') { img.style.marginLeft = 'auto'; img.style.marginRight = 'auto'; } changed(); };
    function menu(e) {
      if (e.shiftKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); closeMenu(); saveSel();
      const tg = e.target.nodeType === 1 ? e.target : e.target.parentNode, s = document.getSelection(), chosen = s.rangeCount && !s.isCollapsed && ed.contains(s.anchorNode);
      const img = tg.tagName === 'IMG' && ed.contains(tg) ? tg : null, a = tg.closest('a'), cell = tg.closest('td,th'), inTable = cell && ed.contains(cell);
      const m = h('div', { class: 'cre-pop cre-menu', role: 'menu' }), add = (...k) => m.append(...k);
      const item = (icon, text, fn, keys, off, tip) => h('button', { type: 'button', class: 'cre-mi', role: 'menuitem', disabled: off || null, title: tip || null, onmousedown: (ev) => ev.preventDefault(), onclick: () => { closeMenu(); backSel(); fn(); } }, h('i', null, icon), text, keys ? h('span', { class: 'cre-k' }, keys) : null);
      const head = (t) => h('div', { class: 'cre-mh' }, t), line = () => h('hr');
      const strip = (...b) => h('div', { class: 'cre-strip' }, ...b.filter(Boolean).map(([icon, tip, fn]) => h('button', { type: 'button', title: tip, onmousedown: (ev) => ev.preventDefault(), onclick: () => { closeMenu(); backSel(); fn(); } }, icon)));
      if (img) { add(head('Picture'), strip(['S', 'Small (160 px wide)', () => picSize(img, 160)], ['M', 'Medium (320 px)', () => picSize(img, 320)], ['L', 'Large (640 px)', () => picSize(img, 640)], ['↔', 'As wide as the page', () => picSize(img, 'full')], ['1:1', 'Its own size', () => picSize(img, 'orig')]),
        strip(['⇤▣', 'Text flows on its right (picture on the left)', () => picWrap(img, 'left')], ['▣', 'On its own line, centred', () => picWrap(img, 'centre')], ['▣⇥', 'Text flows on its left (picture on the right)', () => picWrap(img, 'right')], ['≡', 'In the line of text', () => picWrap(img, 'inline')]),
        item('✎', 'Description (for screen readers)…', async () => { const v = await ask('Picture description', 'What the picture shows (read out by screen readers, shown when it cannot load):', { input: { value: img.alt || '' } }); if (v != null) { img.alt = v; changed(); } }),
        item('✕', 'Delete the picture', () => { flush(); img.remove(); changed(); }), line()); }
      if (a && ed.contains(a)) { const href = a.getAttribute('href') || ''; add(head('Link'), item('↗', 'Open the link', () => { if (/^data:/.test(href)) { const x = h('a', { href, download: a.getAttribute('download') || 'file' }); x.click(); } else window.open(href, '_blank', 'noopener'); }, null, false, href.slice(0, 200)),
        item('✎', 'Change the link…', () => { const r2 = document.createRange(); r2.selectNodeContents(a); const s2 = document.getSelection(); s2.removeAllRanges(); s2.addRange(r2); saveSel(); link(); }),
        item('⛓', 'Remove the link (keep the words)', () => { flush(); a.replaceWith(...a.childNodes); changed(); }), line()); }
      add(item('✂', 'Cut', () => { document.execCommand('cut'); changed(); }, 'Ctrl+X', !chosen), item('⧉', 'Copy', () => document.execCommand('copy'), 'Ctrl+C', !chosen),
        item('📋', 'Paste', () => pasteNow(false), 'Ctrl+V'), item('📝', 'Paste as text only', () => pasteNow(true), 'Ctrl+Shift+V'), item('▦', 'Select all', () => { ed.focus(); document.execCommand('selectAll'); }, 'Ctrl+A'));
      if (chosen) add(line(), head('The chosen words'), strip(['B', 'Bold (Ctrl+B)', () => cmd('bold')], ['I', 'Italic (Ctrl+I)', () => cmd('italic')], ['U', 'Underline (Ctrl+U)', () => cmd('underline')], ['S', 'Strike through', () => cmd('strikeThrough')], ['x²', 'Superscript', () => cmd('superscript')], ['x₂', 'Subscript', () => cmd('subscript')], ['⌫', 'Clear formatting', () => cmd('removeFormat')]),
        strip(['AB', 'UPPERCASE', () => changeCase('upper')], ['ab', 'lowercase', () => changeCase('lower')], ['Ab', 'Title Case', () => changeCase('title')], ['A.', 'Sentence case', () => changeCase('sentence')], ['🔗', 'Link…', link]));
      if (inTable && has('table')) { tk.focusCell(cell); const many = tk.chosen(cell.closest('table')).length > 1;
        add(line(), head('Table'), strip(['⬆+', 'Insert a row above', () => tk.addRow(false)], ['⬇+', 'Insert a row below', () => tk.addRow(true)], ['⬅+', 'Insert a column left', () => tk.addCol(false)], ['➡+', 'Insert a column right', () => tk.addCol(true)], many ? ['⧉', 'Merge the chosen cells', () => tk.merge()] : ['⊟', 'Split the cell', () => tk.split()]),
          strip(['100%', 'Fit the note', () => tk.size('fit')], ['−10%', 'Fit less 10%, centred', () => tk.size('fit90')], ['↔', 'Fit the contents', () => tk.size('contents')], ['║', 'Even column widths', () => tk.size('even')], ['A→Z', 'Sort by this column', () => tk.more('sortup')], ['▤▤', 'Banded rows on / off', () => tk.more('band')]),
          strip(['✕ row', 'Delete the row(s)', () => tk.del('row')], ['✕ col', 'Delete the column(s)', () => tk.del('col')], ['✕ ▦', 'Delete the whole table', () => tk.del('table')])); }
      if (has('insert')) add(line(), head('Insert'), strip(['🖼', 'Picture from your computer', () => chooseFiles('image/*', true, insertPics)], ['❀', 'Clip art', clipIn], ['📄', 'Document: a file’s contents (Word, RTF, text…)', () => chooseFiles('', true, (f) => insertFiles(f, false))], has('table') ? ['⊞', 'A table (3 × 3)', () => tk.insert(3, 3)] : null, ['―', 'A line across', () => cmd('insertHorizontalRule')], ['Ω', 'Symbols', () => symbols('dingbat')], ['😊', 'Emoji', () => symbols('emoji')], ['📅', 'Today’s date', () => { document.execCommand('insertText', false, DATES()[0][0]); changed(); }]));
      add(line(), item('?', 'Help: every tool, how to use it', () => help(), 'F1'), h('div', { class: 'cre-mh', style: { textTransform: 'none', letterSpacing: '0' } }, 'Shift+right-click: the browser’s own menu (spelling)'));
      host().append(m); menuEl = m; unMenuEsc = escKey(closeMenu);
      const W = m.offsetWidth, Hh = m.offsetHeight; m.style.left = Math.max(4, Math.min(e.clientX, innerWidth - W - 4)) + 'px'; m.style.top = Math.max(4, Math.min(e.clientY, innerHeight - Hh - 4)) + 'px';
      m.addEventListener('keydown', (ev) => { const all = [...m.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement); if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); all[(i + (ev.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); } });
      setTimeout(() => document.addEventListener('pointerdown', menuOut, true));
    }
    // ---- drop pictures and files on the text: they go in where they were dropped
    const onDragOver = (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
    const onDrop = (e) => { const fs = e.dataTransfer && [...e.dataTransfer.files]; if (!fs || !fs.length) return; e.preventDefault(); ed.focus();
      const rg = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null; if (rg && ed.contains(rg.startContainer)) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(rg); } saveSel();
      const pics = fs.filter((f) => /^image\//.test(f.type)), rest = fs.filter((f) => !/^image\//.test(f.type)); if (pics.length && !rest.length) insertPics(pics); else insertFiles(fs, false); };
    // ---- ? help: every tool and how to use it
    const HELP = [
      ['File', [['🗋 📂 💾', 'New (Undo brings the old text back); Open a file from this computer; Save (Ctrl+S): where the app keeps it, else My files, else a download.'], ['☁ 🖨', 'My files: open from, or save a copy into, your Craft account files. Print (Ctrl+P): only the text; pick “Save as PDF” for a PDF.'], ['Export, mail, share', 'Export: PDF, Word, RTF, Markdown, text, web page. Mail it opens your mail program with the text. Share: a phone’s share sheet.'], ['ⓘ ⟲ ⌕', 'Properties: words, characters, reading time. Recover the last draft (kept in this browser as you type). Find (Ctrl+F) and Find and replace (Ctrl+H) in the Edit menu.']]],
      ['Layout', [['Menu row', 'File, Edit, View, Insert, Format, Table, Help: every tool by name, even the ones switched off on the bar.'], ['☰', 'Sections: which tools show (Everything, Writing, Mail, Simple, or your own mix); Rows: Auto, or 2 to 6 even rows that line up at both edges; the menu row on or off.']]],
      ['Objects', [['Click it', 'Click a picture, clip art, a table or a 📎 file: one strip for all of them. ⇤ ↔ ⇥ on its own line left, centred, right; ◧ ◨ text flows round it; ≡ in the line of text.'], ['Size', 'Fit (100%), fit − 10%, ¾, ½, ⅓, ¼, its own size, your own %; − and + in 10% steps; or drag the corner. Sizes are % of the page or of the cell, so they scale with the note.']]],
      ['Style', [['Style', 'The kind of paragraph the cursor is in: Normal, Heading 1–3, Quote or Code.'], ['Font, Size', 'Choose words first, then a font or a size in points. A+ and A− (Ctrl+Shift+> and <) step the size.'], ['Aa', 'UPPERCASE, lowercase, Title Case or Sentence case for the chosen words (their formatting stays).'], ['↔ Spacing', 'More or less room between the letters of the chosen words.']]],
      ['Font', [['B I U S', 'Bold (Ctrl+B), italic (Ctrl+I), underline (Ctrl+U), strike through.'], ['x² x₂', 'Raised or lowered small text: powers, footnote marks, chemistry.'], ['A ▼', 'Text colour. 🖍 Highlight: the colour behind the words (or White on black, Black on white).']]],
      ['Paragraph', [['Align', 'Left (Ctrl+L), centre (Ctrl+E), right (Ctrl+R), justify (Ctrl+J).'], ['⇤ ⇥', 'Move the paragraph in or out.'], ['↕ Lines', 'Line spacing, and space after paragraphs.'], ['▦', 'Shading: a colour behind the whole paragraph or cell.'], ['•• 1. ❝', 'Bullets, numbering, a quote.']]],
      ['Insert', [['― 🔗', 'A line across; a link (choose words first, then give the web address).'], ['🖼 Picture', 'Pictures from your computer. Big ones are made smaller to fit. Or drop them on the text, or paste them (Ctrl+V). Right-click a picture: size (S M L, page wide), wrap (text beside it, centred), description, delete.'], ['❀ Clip art', 'The clip-art library: the clip-art server, this browser, My pictures.'], ['📄 Document', 'A file’s contents at the cursor: Word (.docx), OpenDocument (.odt), rich text (.rtf), web page, Markdown, text, CSV / TSV (as a table), JSON. Any other file goes in as a 📎 link someone can click to save. Or drop files on the text.'], ['⊞ Table', 'Point at the size and click; “any size” for bigger ones.'], ['Ω 😊', 'Symbols and emoji.'], ['▥ Barcode', 'A barcode or QR code, put in as a picture (only where BarcodeCraft’s engine is).'], ['📅 Date', 'Today’s date or the time, as text.'], ['🎨 Background', 'A colour, a picture or stationery behind the page, a table or the chosen cells.']]],
      ['File', [['📂 Open', 'Replace the text with a file (the same kinds as Document). Undo (Ctrl+Z) brings the old text back.'], ['💾 Save as', 'Download it as a web page, Word (.doc), rich text (.rtf: WordPad and older programs), text only or Markdown.'], ['⧉ Copy', 'All of it with its formatting (paste it into Word or a mail), as text only, as HTML code or as RTF code.'], ['⇄ Change', 'Make it all text only (every format goes), or clean it (fonts and clutter go; bold, lists, tables and links stay).']]],
      ['Table (the cursor in a table)', [['⬆+ ⬇+ ⬅+ ➡+', 'A row above or below, a column left or right.'], ['⧉ ⊟', 'Merge the cells you dragged across; split a cell.'], ['⇲ Size', 'Fit the note (100%), fit less 10% (90%, centred), three quarters, half, fit the contents, even column widths; place it left, centred or right. A table never grows past the note, and long words wrap. New tables take the width chosen under the size grid.'], ['▢ ▤ ↕', 'Borders (all, thick, dashed, outside, box, rows, none); a header row; where the text sits in the cell. Drag a cell’s right edge for the column width. Tab: the next cell (adds a row at the end).'], ['⚙ More', 'Cell padding, banded rows, a header column, cell text left / centred / right, sort by the column the cursor is in, copy for Excel or as CSV, turn the table back into text.']]],
      ['Undo and pasting', [['↶ ↷', 'Undo (Ctrl+Z) and redo (Ctrl+Y): typing, tables, shading, backgrounds.'], ['📋 Paste', 'Clean (bold, lists, tables and links stay; fonts and clutter go), keep everything, or text only. Ctrl+Shift+V is always text only. Rich text (RTF) from WordPad and the like is kept as formatting.'], ['⌫', 'Clear formatting on the chosen words.']]],
      ['Right-click', [['Menu', 'Right-click the text for cut, copy, paste, paste as text only, the chosen words’ formatting and case, a link (open, change, remove), a picture (size, wrap, delete), table rows and columns, and insert. Shift+right-click: the browser’s own menu with spelling suggestions.'], ['Keys', 'In the menu: ↑ ↓ to move, Enter to choose, Esc to close.']]],
    ];
    let helpEl = null;
    function help() {
      if (helpEl) { helpEl.remove(); helpEl = null; return; }
      const back = h('div', { style: { position: 'fixed', inset: '0', zIndex: 2147483000, background: 'rgba(0,0,0,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' } }); let unH = () => {};
      const close = () => { back.remove(); helpEl = null; unH(); ed.focus(); };
      const card = h('div', { class: 'cre-pop cre-help', style: { position: 'static' }, role: 'dialog', 'aria-label': 'Editor help' }, h('div', { style: { display: 'flex', alignItems: 'center' } }, h('b', { style: { fontSize: '15px', flex: '1' } }, '📝 The editor: every tool'), h('button', { type: 'button', onclick: close, title: 'Close (Esc)' }, '✕')),
        h('div', { style: { opacity: '.8' } }, 'Hold the mouse over any button for a short tip. Choose words first for the tools that change words; the paragraph tools work on the paragraph the cursor is in.'),
        ...HELP.filter(([g]) => !(g === 'File' && !has('file'))).map(([g, rows]) => [h('h4', null, g), h('dl', null, ...rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]))]));
      back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); }); back.append(card); host().append(back); helpEl = back; unH = escKey(close);
    }
    const onKeyHelp = (e) => { if (e.key === 'F1') { e.preventDefault(); help(); } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^[spfh]$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); const k = e.key.toLowerCase(); if (k === 's') saveIt(); else if (k === 'p') printIt(); else findPanel(k === 'h'); } };
    // ---- a narrow bar gets smaller: the words beside the icons go (the tips stay), then smaller buttons
    const fit = () => { const w = bar.clientWidth || 9999; if (rowsN === 'auto' || !opts.own) { bar.classList.toggle('cre-narrow', !!opts.compact || w < 760); bar.classList.toggle('cre-tiny', w < 480); } layout(); };
    // ---- ▤ rows: Auto, or 2–6 even rows that line up at both edges (the groups keep their order; the widest row is as narrow as it can be)
    const RKEY = LS_PREFIX + 'craft-editor-rows'; let rowsN = String(opts.rows || 'auto'); try { rowsN = localStorage.getItem(RKEY) || rowsN; } catch (e) { /* */ }
    let ORDER = null, lastW = -1;
    function layout(force) { const w = bar.clientWidth, key = w + '|' + rowsN; if (!w || (!force && key === lastW)) return; lastW = key; if (!ORDER) ORDER = [...bar.children].filter((x) => !x.classList.contains('cre-row'));
      for (const r0 of [...bar.querySelectorAll(':scope > .cre-row')]) r0.remove(); for (const g of ORDER) bar.append(g);
      const plain = !!opts.compact || w < 760; bar.classList.toggle('cre-narrow', plain); bar.classList.toggle('cre-tiny', w < 480); bar.classList.remove('cre-rows'); bar.title = '';
      if (rowsN === 'auto' || !opts.own) return;
      const items = ORDER.filter((g) => g.style.display !== 'none' && g !== tail); if (tail.isConnected) items.push(tail);
      const m = items.length, want = Math.max(1, Math.min(+rowsN, m));
      const solve = () => { bar.classList.add('cre-measure'); const ws = items.map((g) => g.getBoundingClientRect().width + 8); bar.classList.remove('cre-measure'); const pre = [0]; ws.forEach((x, i) => pre.push(pre[i] + x));
        const D = Array.from({ length: m + 1 }, () => Array(m + 1).fill(Infinity)), P = Array.from({ length: m + 1 }, () => Array(m + 1).fill(0)); D[0][0] = 0;
        for (let k = 1; k <= m; k++) for (let j = k; j <= m; j++) for (let i = k - 1; i < j; i++) { const c = Math.max(D[k - 1][i], pre[j] - pre[i]); if (c < D[k][j]) { D[k][j] = c; P[k][j] = i; } }
        let n = want; while (n < m && D[n][m] > w) n++; return { n, P }; };
      let { n, P } = solve();
      if (n > want && !plain) { bar.classList.add('cre-narrow'); ({ n, P } = solve()); }   // too wide: icons only first (the tips stay), then more rows
      if (n > want) bar.title = `${want} rows do not fit this width: ${n} rows`;
      const cuts = []; for (let k = n, j = m; k > 0; k--) { const i = P[k][j]; cuts.unshift([i, j]); j = i; }
      bar.classList.add('cre-rows'); for (const [i, j] of cuts) bar.append(h('div', { class: 'cre-row' }, ...items.slice(i, j)));
    }
    function setRows(v) { rowsN = String(v); try { localStorage.setItem(RKEY, rowsN); } catch (e) { /* */ } layout(true); }
    // ---- the menu row (File, Edit, View, Insert, Format, Table, Help): made from the bar's own controls, so each line does just what its button does
    const MKEY = LS_PREFIX + 'craft-editor-menubar'; let mbOn = opts.menubar !== false; try { const v = localStorage.getItem(MKEY); if (v) mbOn = v === '1'; } catch (e) { /* */ }
    const menubar = h('div', { class: 'cre-menubar', role: 'menubar', style: { display: mbOn ? '' : 'none' } });
    function setMenubar(on) { mbOn = !!on; menubar.style.display = on ? '' : 'none'; try { localStorage.setItem(MKEY, on ? '1' : '0'); } catch (e) { /* */ } }
    let mbPop = null, mbBtn = null, unMB = () => {}; const outMB = (e) => { if (mbPop && !mbPop.contains(e.target) && !menubar.contains(e.target)) closeMB(); };
    function closeMB() { if (!mbPop) return; mbPop.remove(); mbPop = null; if (mbBtn) mbBtn.classList.remove('on'); mbBtn = null; unMB(); document.removeEventListener('pointerdown', outMB, true); }
    const nameOf = (el) => (el.getAttribute('aria-label') || el.title || '').split(/[:(]/)[0].trim();
    function linesFrom(root) { const out = [];
      for (const el of root.querySelectorAll('button, select')) { if (el.closest('.cre-tail')) continue;
        if (el.tagName === 'SELECT') { const os = [...el.options].filter((o) => o.value !== ''); if (os.length) out.push({ sub: (el.options[0].textContent || nameOf(el)).trim(), tip: el.title, items: os.map((o) => ({ text: o.textContent, run: () => { flush(); saveSel(); el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); } })) }); continue; }
        const t0 = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : (el.querySelector('.cre-lbl') ? '' : el.textContent);
        out.push({ icon: (t0 || '').trim().slice(0, 4), text: nameOf(el) || el.textContent.trim(), tip: el.title, off: el.disabled, run: () => el.click() }); }
      return out; }
    const gOf = (k) => (bar.querySelector('.cre-' + k) || h('span'));
    const MENUS = [
      ['File', 'New, open, save, My files, print, copy, change', fileLines],
      ['Edit', 'Undo, redo, clear formatting, paste, select all', () => [...linesFrom(gOf('history')), { head: 'Find' }, { icon: '⌕', text: 'Find… (Ctrl+F)', run: () => findPanel(false) }, { icon: '⇄', text: 'Find and replace… (Ctrl+H)', run: () => findPanel(true) }, { head: 'Text' }, { icon: '✂', text: 'Cut (Ctrl+X)', run: () => { ed.focus(); document.execCommand('cut'); } }, { icon: '⧉', text: 'Copy (Ctrl+C)', run: () => { ed.focus(); document.execCommand('copy'); } }, { icon: '▣', text: 'Select all (Ctrl+A)', run: () => { ed.focus(); document.execCommand('selectAll'); } }]],
      ['View', 'Which tools show, how many rows, this menu row', () => [{ icon: '☰', text: 'Sections: which tools show…', run: () => sectionsPanel(menubar) }, { sub: 'Rows: ' + (rowsN === 'auto' ? 'Auto' : rowsN), tip: 'Even rows that line up at both edges', items: ['auto', '2', '3', '4', '5', '6'].map((v) => ({ text: (v === rowsN ? '✓ ' : '') + (v === 'auto' ? 'Auto (wrap as the width allows)' : v + ' rows'), run: () => setRows(v) })) }, { icon: '⊟', text: 'Hide this menu row (☰ brings it back)', run: () => setMenubar(false) }]],
      ['Insert', 'Pictures, clip art, documents, tables, links, symbols', () => linesFrom(gOf('insert'))],
      ['Format', 'Style, font, size, colours, paragraph', () => [{ head: 'Style' }, ...linesFrom(gOf('style')), { head: 'Font' }, ...linesFrom(gOf('font')), { head: 'Paragraph' }, ...linesFrom(gOf('paragraph'))]],
      ['Table', 'Rows, columns, merge, size, borders (the cursor in a table)', () => [{ icon: '⊞', text: 'Insert a table…', run: () => insertKind('table') }, { head: here0() ? 'This table' : 'Put the cursor in a table first' }, ...linesFrom(tableBar).map((x) => Object.assign(x, { off: x.off || !here0() }))]],
      ['Help', 'What every tool does', () => [{ icon: '?', text: 'Help: every tool, how to use it (F1)', run: () => help() }]]];
    const here0 = () => { const s0 = document.getSelection(), n0 = s0 && s0.anchorNode; const e0 = n0 && (n0.nodeType === 1 ? n0 : n0.parentNode); return !!(e0 && ed.contains(e0) && e0.closest('td,th')); };
    function openMB(b, make) { closeMB(); saveSel(); const pop = h('div', { class: 'cre-pop cre-mbpop', role: 'menu' });
      const line = (it) => h('button', { type: 'button', class: 'cre-mi', role: 'menuitem', title: it.tip || null, disabled: it.off || null, onmousedown: (e) => e.preventDefault(), onclick: () => { closeMB(); backSel(); it.run(); } }, h('span', { class: 'cre-mii' }, it.icon || ''), it.text);
      for (const it of make()) { if (it.head) { pop.append(h('div', { class: 'cre-mbh' }, it.head)); continue; }
        if (it.sub) { const box = h('div', { class: 'cre-mbsub', style: { display: 'none' } }, ...it.items.map(line)); pop.append(h('button', { type: 'button', class: 'cre-mi', title: it.tip || null, onmousedown: (e) => e.preventDefault(), onclick: (e) => { box.style.display = box.style.display ? '' : 'none'; e.currentTarget.firstChild.textContent = box.style.display ? '▸' : '▾'; } }, h('span', { class: 'cre-mii' }, '▸'), it.sub), box); continue; }
        pop.append(line(it)); }
      host().append(pop); mbPop = pop; mbBtn = b; b.classList.add('on'); pop.style.maxHeight = (innerHeight - 16) + 'px';
      const r0 = b.getBoundingClientRect(); pop.style.left = Math.max(4, Math.min(innerWidth - pop.offsetWidth - 4, r0.left)) + 'px'; pop.style.top = Math.max(4, Math.min(r0.bottom + 2, innerHeight - pop.offsetHeight - 4)) + 'px';
      unMB = escKey(closeMB); setTimeout(() => document.addEventListener('pointerdown', outMB, true)); }
    for (const [name, tip, make] of MENUS) { if (name === 'Table' && !has('table')) continue; if (['Insert', 'Format'].includes(name) && !make().some((x) => x.run || x.sub)) continue; const b = h('button', { type: 'button', role: 'menuitem', title: tip, onmousedown: (e) => { e.preventDefault(); flush(); }, onclick: () => (mbBtn === b ? closeMB() : openMB(b, make)), onmouseenter: () => { if (mbPop && mbBtn !== b) openMB(b, make); } }, name); menubar.append(b); }
    // ---- inserting, the same from anywhere: the bar, the menu row, the right-click menu, or an app's own Insert buttons (api.insert('picture'))
    function insertKind(kind) { const s0 = document.getSelection(); if (!(s0.rangeCount && ed.contains(s0.anchorNode))) { ed.focus(); const rg = document.createRange(); rg.selectNodeContents(ed); rg.collapse(false); s0.removeAllRanges(); s0.addRange(rg); } saveSel();
      const K = { picture: () => chooseFiles('image/*', true, insertPics), clipart: clipIn, document: () => chooseFiles('', true, (f) => insertFiles(f, false)), file: () => chooseFiles('', true, (f) => insertFiles(f, false)), link, line: () => cmd('insertHorizontalRule'), symbol: () => symbols('dingbat'), emoji: () => symbols('emoji'),
        table: () => (tk.insertBtn && tk.insertBtn.offsetParent ? tk.insertBtn.click() : tk.insert(3, 3)) };
      if (K[kind]) return K[kind](); toast('Insert: ' + kind + ' is not one of: ' + Object.keys(K).join(', ')); }
    // ---- ▣ objects (pictures, clip art, tables, 📎 files): click one for the same strip everywhere: where it sits, how big, its description, delete; drag the corner to scale
    let obj = null; const OU = { bar: null, frame: null, handle: null };
    const objOf = (t) => { if (!t || t.nodeType !== 1 || !ed.contains(t)) return null; if (t.tagName === 'IMG') return t; const a = t.closest('a'); if (a && ed.contains(a) && (a.hasAttribute('download') || /^📎/.test(a.textContent.trim()))) return a; const tb = t.closest('table'); return tb && ed.contains(tb) ? tb : null; };
    const KIND = (el) => (el.tagName === 'IMG' ? (/clip/i.test(el.alt || '') ? ['❀', 'Clip art'] : ['🖼', 'Picture']) : el.tagName === 'TABLE' ? ['▦', 'Table'] : ['📎', 'File']);
    function objHide() { obj = null; for (const k of Object.keys(OU)) if (OU[k]) { OU[k].remove(); OU[k] = null; } }
    const alignOf = (el) => { const s0 = el.style; if (s0.float === 'left') return 'left'; if (s0.float === 'right') return 'right'; if (s0.marginLeft === 'auto' && s0.marginRight === 'auto') return 'centre'; if (s0.marginLeft === 'auto') return 'end'; if (s0.display === 'block' || el.tagName === 'TABLE') return 'start'; return 'inline'; };
    const pctOf = (el) => { const m0 = /^([\d.]+)%$/.exec(el.style.width || ''); return m0 ? Math.round(+m0[1]) : null; };
    function objAlign(el, how) { flush(); const s0 = el.style; s0.float = ''; s0.margin = ''; s0.display = ''; s0.textAlign = '';
      if (el.tagName === 'A') { if (how !== 'inline') { s0.display = 'block'; s0.textAlign = { centre: 'center', end: 'right', right: 'right' }[how] || 'left'; } }
      else if (how === 'left' || how === 'right') { s0.float = how; s0.margin = how === 'left' ? '2px 12px 6px 0' : '2px 0 6px 12px'; }
      else if (how !== 'inline') { if (el.tagName !== 'TABLE') s0.display = 'block'; s0.marginTop = s0.marginBottom = '6px'; s0.marginLeft = how === 'start' ? '0' : 'auto'; s0.marginRight = how === 'end' ? '0' : 'auto'; }
      changed(); objShow(el); }
    async function objSize(el, v) { flush(); if (v === 'custom') { const a0 = await ask('Size', 'How wide, as a % of the page or cell it is in (5 to 100):', { input: { value: String(pctOf(el) || 100) } }); if (a0 == null) return; v = Math.max(5, Math.min(100, parseFloat(a0) || 100)); }
      if (v === 'step+' || v === 'step-') { const now = pctOf(el) || Math.round(el.getBoundingClientRect().width / Math.max(1, (el.parentElement.closest('td,th') || ed).clientWidth) * 100); v = Math.max(5, Math.min(100, Math.round(now / 5) * 5 + (v === 'step+' ? 10 : -10))); }
      const s0 = el.style; el.removeAttribute('width'); el.removeAttribute('height'); s0.maxWidth = '100%';
      if (v === 'orig') { s0.width = el.tagName === 'TABLE' ? 'auto' : ''; s0.height = ''; } else { s0.width = v + '%'; if (el.tagName === 'IMG') s0.height = 'auto'; }
      if (el.tagName === 'TABLE') { s0.borderCollapse = 'collapse'; if (v !== 'orig' && +v < 100 && alignOf(el) === 'start' && !s0.marginLeft) { s0.marginLeft = s0.marginRight = 'auto'; } }
      changed(); objShow(el); }
    function objPlace() { if (!obj || !obj.isConnected || !ed.isConnected) return objHide(); const r0 = obj.getBoundingClientRect(), er = ed.getBoundingClientRect(), off = r0.bottom < er.top || r0.top > er.bottom;
      for (const k of Object.keys(OU)) if (OU[k]) OU[k].style.visibility = off ? 'hidden' : '';
      Object.assign(OU.frame.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' });
      const bh = OU.bar.offsetHeight, bw = OU.bar.offsetWidth; let top = r0.top - bh - 8; if (top < Math.max(4, er.top - bh - 8)) top = Math.min(innerHeight - bh - 4, r0.bottom + 8);
      OU.bar.style.top = top + 'px'; OU.bar.style.left = Math.max(4, Math.min(innerWidth - bw - 4, r0.left)) + 'px';
      if (OU.handle) { OU.handle.style.left = (r0.right - 7) + 'px'; OU.handle.style.top = (r0.bottom - 7) + 'px'; } }
    function objShow(el) { objHide(); if (!el || !el.isConnected) return; obj = el; const [ic, nm] = KIND(el), al = alignOf(el), pc = pctOf(el), isA = el.tagName === 'A';
      const B = (label, tip, fn, on) => h('button', { type: 'button', title: tip, class: on ? 'on' : null, onmousedown: (e) => e.preventDefault(), onclick: fn }, label);
      const sz = isA ? null : h('select', { title: 'Size: fit the page (or the cell), fit less 10%, three quarters, half, a third, a quarter, its own size, or your own %', onchange: (e) => objSize(el, e.target.value) },
        ...[['', pc ? pc + '%' : (el.tagName === 'TABLE' && el.style.width === 'auto') || !el.style.width ? 'Own size' : el.style.width], ['100', 'Fit (100%)'], ['90', 'Fit − 10% (90%)'], ['75', '¾ (75%)'], ['50', '½ (50%)'], ['33', '⅓ (33%)'], ['25', '¼ (25%)'], ['orig', el.tagName === 'TABLE' ? 'Fit the contents' : 'Its own size'], ['custom', 'Your own %…']].map(([v, t]) => h('option', { value: v }, t)));
      OU.bar = h('div', { class: 'cre-obj', role: 'toolbar', 'aria-label': nm + ' properties' }, h('b', { title: nm + ': where it sits and how big it is. The same strip for pictures, clip art, tables and files' }, ic + ' ' + nm),
        B('⇤', 'On its own line, at the left', () => objAlign(el, 'start'), al === 'start'), B('↔', 'On its own line, centred', () => objAlign(el, 'centre'), al === 'centre'), B('⇥', 'On its own line, at the right', () => objAlign(el, 'end'), al === 'end'), h('i'),
        isA ? null : B('◧', 'Wrap: it sits at the left, the text flows down its right side', () => objAlign(el, 'left'), al === 'left'), isA ? null : B('◨', 'Wrap: it sits at the right, the text flows down its left side', () => objAlign(el, 'right'), al === 'right'),
        el.tagName === 'TABLE' ? null : B('≡', 'In the line of text, like a word', () => objAlign(el, 'inline'), al === 'inline'), isA ? null : h('i'),
        sz, isA ? null : B('−', 'Smaller (10% steps)', () => objSize(el, 'step-')), isA ? null : B('+', 'Bigger (10% steps)', () => objSize(el, 'step+')), h('i'),
        el.tagName === 'IMG' ? B('✎', 'Description: what the picture shows (read out by screen readers, shown when it cannot load)', async () => { const v = await ask('Description', 'What the picture shows:', { input: { value: el.alt || '' } }); if (v != null) { el.alt = v; changed(); } }) : null,
        isA ? B('✎', 'The name shown for the file', async () => { const v = await ask('File name', 'The name shown in the text:', { input: { value: el.getAttribute('download') || '' } }); if (v) { el.setAttribute('download', v); el.textContent = '📎 ' + v; changed(); objShow(el); } }) : null,
        B('✕', 'Delete it (Undo, Ctrl+Z, brings it back)', () => { flush(); el.remove(); changed(); objHide(); }));
      OU.frame = h('div', { class: 'cre-frame' }); host().append(OU.frame, OU.bar);
      if (!isA) { OU.handle = h('div', { class: 'cre-handle', title: 'Drag to scale it (it stays in proportion)' }); host().append(OU.handle);
        OU.handle.addEventListener('pointerdown', (e) => { e.preventDefault(); flush(); OU.handle.setPointerCapture(e.pointerId); const x0 = e.clientX, w0 = el.getBoundingClientRect().width, box = Math.max(1, (el.parentElement.closest('td,th') || ed).clientWidth);
          const mv = (ev) => { const w = Math.max(24, Math.min(box, w0 + ev.clientX - x0)); el.style.width = (w / box * 100).toFixed(1) + '%'; el.style.maxWidth = '100%'; if (el.tagName === 'IMG') el.style.height = 'auto'; el.removeAttribute('width'); el.removeAttribute('height'); objPlace(); };
          const up = () => { OU.handle && OU.handle.removeEventListener('pointermove', mv); removeEventListener('pointerup', up, true); changed(); objShow(el); };
          OU.handle.addEventListener('pointermove', mv); addEventListener('pointerup', up, true); }); }
      objPlace(); }
    const onObjClick = (e) => { const o = objOf(e.target); if (o) { if (o.tagName === 'A') e.preventDefault(); if (o !== obj) objShow(o); } else objHide(); };
    const onObjOut = (e) => { if (!obj) return; const t = e.target; if (ed.contains(t) || (OU.bar && OU.bar.contains(t)) || t === OU.handle || (t.closest && t.closest('.cre-pop,.cre-box,.cct-dlg'))) return; objHide(); };
    const onObjMove = () => { if (obj) objPlace(); };
    const onObjKey = (e) => { if (obj && e.key === 'Escape') objHide(); else if (obj && obj.tagName !== 'TABLE' && !e.ctrlKey && e.key.length === 1) objHide(); };
    ed.addEventListener('click', onObjClick); document.addEventListener('pointerdown', onObjOut, true); addEventListener('scroll', onObjMove, true); addEventListener('resize', onObjMove); ed.addEventListener('input', onObjMove); ed.addEventListener('keydown', onObjKey);
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(bar); setTimeout(fit);
    ed.addEventListener('keydown', key); ed.addEventListener('input', onInput); ed.addEventListener('beforeinput', onBefore); ed.addEventListener('paste', onPaste);
    ed.addEventListener('contextmenu', menu); ed.addEventListener('dragover', onDragOver); ed.addEventListener('drop', onDrop); ed.addEventListener('keydown', onKeyHelp);
    unwrapPage(); record();
    return { ed, bar, tableBar, menubar, tools, cmd, insert: insertKind, newDoc, print: printIt, saveIt, mail: mailIt, share: shareIt, properties, find: findPanel, recoverDraft, onSave: (fn) => { opts.onSave = fn; }, rows: setRows, select: objShow, focus: () => ed.focus(), html, open: (files, replace) => insertFiles([...files], !!replace), save: saveAs, copy: copyAs, help, setHtml: (x) => { flush(); ed.innerHTML = safeHtml(x); setPage(null, true); unwrapPage(); changed(); }, text: () => ed.innerText,
      undo: () => go(-1), redo: () => go(1), page: () => page, setPage,
      destroy() { ed.removeEventListener('keydown', key); ed.removeEventListener('input', onInput); ed.removeEventListener('beforeinput', onBefore); ed.removeEventListener('paste', onPaste);
        ed.removeEventListener('contextmenu', menu); ed.removeEventListener('dragover', onDragOver); ed.removeEventListener('drop', onDrop); ed.removeEventListener('keydown', onKeyHelp);
        ed.removeEventListener('click', onObjClick); document.removeEventListener('pointerdown', onObjOut, true); removeEventListener('scroll', onObjMove, true); removeEventListener('resize', onObjMove); ed.removeEventListener('input', onObjMove); ed.removeEventListener('keydown', onObjKey); objHide(); closeMB(); menubar.remove();
        closeMenu(); if (helpEl) helpEl.remove(); if (ro) ro.disconnect(); tk.destroy(); bar.remove(); tableBar.remove(); } };
  }
  function mount(el, opts) {
    opts = Object.assign({ own: true, groups: ['style', 'font', 'paragraph', 'insert', 'table', 'history', 'file'] }, opts || {}); css();
    const ed = h('div', { class: 'cre-box', contenteditable: 'true', spellcheck: 'true', style: { height: opts.height || '' }, html: opts.html != null && opts.html !== '' ? safeHtml(opts.html) : '<p><br></p>' });
    const api = attach(ed, opts), top = h('div', { class: 'cre-wrap' }, opts.menubar === false ? null : api.menubar, api.bar, h('div', { class: 'cre-bar cre-own cre-tbar' }, api.tableBar), ed);
    el.append(top); const d = api.destroy; api.destroy = () => { d(); top.remove(); }; api.el = top; return api;
  }

  // ---------------------------------------------------------------- ⊞ tables (Word-like): the table is a grid model (cells with their row,
  // column and spans), drawn again after each change, so merged cells always line up
  function tableKit(ed, T) {
    const { changed, ask, toast, flush, h: hh } = T; const where = () => (T.host ? T.host() : document.body), lbl = (t) => hh('span', { class: 'cre-lbl' }, t);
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
      ed.focus(); document.execCommand('insertHTML', false, `<table data-new="${id}" style="border-collapse:collapse;max-width:100%;${SIZES[newWidth()] || SIZES.fit}"><tbody>${Array.from({ length: rows }, () => '<tr>' + tds + '</tr>').join('')}</tbody></table><p><br></p>`);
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
    const cellsOf = (tb) => [...tb.querySelectorAll('td,th')].filter((td) => td.closest('table') === tb);
    function borders(kind) { const el = cur(); if (!el) return; const tb = tableOf(el), tds = cellsOf(tb);
      if (kind === 'wide' || kind === 'fit') return size(kind === 'wide' ? 'fit' : 'contents');
      tb.style.border = kind === 'outside' ? '1px solid #999' : kind === 'box' ? '2px solid #666' : '';
      const B = { all: '1px solid #999', thick: '2px solid #666', dashed: '1px dashed #999', box: '1px solid #ccc' }[kind];
      for (const td of tds) { td.style.border = ''; td.style.borderBottom = ''; if (B) td.style.border = B; else if (kind === 'rows') td.style.borderBottom = '1px solid #bbb'; else td.style.border = 'none'; }
      changed(); }
    // ⇲ size: most notes want "fit" or "fit less 10%"; small notes keep the table inside (max-width 100%, long words wrap)
    function size(kind) { const el = cur(); if (!el) return; const tb = tableOf(el);
      if (/^(left|centre|right)$/.test(kind)) { tb.style.marginLeft = kind === 'left' ? '0' : 'auto'; tb.style.marginRight = kind === 'right' ? '0' : 'auto'; return changed(); }
      if (kind === 'even') { const n = Math.max(...[...tb.rows].map((r) => [...r.cells].reduce((a, c) => a + (c.colSpan || 1), 0))); tb.style.tableLayout = 'fixed'; for (const td of cellsOf(tb)) td.style.width = (100 * (td.colSpan || 1) / n).toFixed(2) + '%'; if (!tb.style.width || tb.style.width === 'auto') tb.style.width = '100%'; return changed(); }
      tb.style.cssText = tb.style.cssText.replace(/(^|;)\s*(width|margin[a-z-]*|table-layout)\s*:[^;]*/g, ''); tb.style.borderCollapse = 'collapse'; tb.style.maxWidth = '100%';
      tb.setAttribute('style', tb.getAttribute('style') + ';' + (SIZES[kind] || SIZES.fit)); if (kind === 'contents') for (const td of cellsOf(tb)) td.style.width = '';
      changed(); }
    function more(kind) { const el = cur(); if (!el) return; const tb = tableOf(el), tds = cellsOf(tb), sel = chosen(tb);
      const PAD = { compact: '2px 5px', normal: '4px 8px', roomy: '8px 12px' };
      if (PAD[kind]) { for (const td of tds) td.style.padding = PAD[kind]; return changed(); }
      if (kind === 'band') { const on = !tb.dataset.band; [...tb.rows].forEach((r, i) => { if (i === 0 && tb.dataset.head) return; for (const c of r.cells) c.style.backgroundColor = on && i % 2 === (tb.dataset.head ? 0 : 1) ? '#f5f6f8' : ''; }); if (on) tb.dataset.band = '1'; else delete tb.dataset.band; return changed(); }
      if (kind === 'headcol') { const on = !tb.dataset.headcol; for (const r of tb.rows) if (r.cells[0]) { r.cells[0].style.fontWeight = on ? '700' : ''; r.cells[0].style.backgroundColor = on ? '#f2f2f2' : ''; } if (on) tb.dataset.headcol = '1'; else delete tb.dataset.headcol; return changed(); }
      if (/^text-(left|center|right)$/.test(kind)) { for (const td of sel.length ? sel : [el]) td.style.textAlign = kind.slice(5) === 'left' ? '' : kind.slice(5); return changed(); }
      if (kind === 'sortup' || kind === 'sortdown') { if (tds.some((td) => td.rowSpan > 1 || td.colSpan > 1)) return toast('Sorting needs a table without merged cells: split them first');
        const col = el.cellIndex, rows = [...tb.rows], r0 = rows[0], isHead = tb.dataset.head || [...r0.cells].every((c) => c.tagName === 'TH' || +getComputedStyle(c).fontWeight >= 600 || (c.firstElementChild && c.innerText.trim() && +getComputedStyle(c.firstElementChild).fontWeight >= 600)), head = isHead ? rows.shift() : null;
        if (!head) toast('Sorted every row. To keep a first row of headings at the top, turn ▤ Header on first');
        const _x = 0, key = (r) => (r.cells[col] ? r.cells[col].innerText.trim() : ''), num = (v) => { const n = parseFloat(v.replace(/[^\d.,-]/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
        rows.sort((a, b) => { const x = key(a), y = key(b), nx = num(x), ny = num(y); const c = nx != null && ny != null ? nx - ny : x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }); return kind === 'sortup' ? c : -c; });
        const body = tb.tBodies[0] || tb; if (head) body.append(head); rows.forEach((r) => body.append(r)); if (head) body.prepend(head); if (tb.dataset.band) { delete tb.dataset.band; more('band'); } return changed(); }
      if (kind === 'csv' || kind === 'tabs') { const q = (v) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v); const t = [...tb.rows].map((r) => [...r.cells].map((c) => (kind === 'csv' ? q(c.innerText.trim()) : c.innerText.trim().replace(/\s*\n\s*/g, ' '))).join(kind === 'csv' ? ',' : '\t')).join('\n');
        return navigator.clipboard.writeText(t).then(() => toast(kind === 'csv' ? 'Copied as CSV' : 'Copied: paste it into Excel or a spreadsheet'), () => toast('The browser did not allow copying here')); }
      if (kind === 'totext') { flush(); const p = document.createElement('div'); p.innerHTML = [...tb.rows].map((r) => '<p>' + [...r.cells].map((c) => c.innerHTML.replace(/<\/?(p|div)[^>]*>/gi, ' ').trim()).join(' &emsp; ') + '</p>').join(''); tb.replaceWith(...p.childNodes); return changed(); }
    }
    const SIZES = { fit: 'width:100%;margin:6px 0', fit90: 'width:90%;margin:6px auto', fit75: 'width:75%;margin:6px auto', fit50: 'width:50%;margin:6px auto', contents: 'width:auto;margin:6px 0' };
    const WKEY = LS_PREFIX + 'craft-editor-tablewidth', newWidth = () => { try { return localStorage.getItem(WKEY) || T.tableWidth || 'fit'; } catch (e) { return T.tableWidth || 'fit'; } };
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
    const insertBtn = B(['⊞', lbl('Table')], 'Table: point at its size in the grid and click (columns × rows); “any size” for a bigger one. Right-click a cell for rows and columns', () => {
      const s = document.getSelection(), keep = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
      const pop = hh('div', { class: 'cre-pop' }), label = hh('div', { style: { font: '12px system-ui', marginBottom: '6px', opacity: '.8' } }, 'Table: point at the size');
      const grid = hh('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(10, 16px)', gap: '3px' } }), cells = [];
      for (let r = 1; r <= 8; r++) for (let c = 1; c <= 10; c++) { const d = hh('div', { style: { width: '16px', height: '16px', border: '1px solid rgba(127,127,127,.6)', borderRadius: '2px', cursor: 'pointer' } }); d.dataset.r = r; d.dataset.c = c; cells.push(d); grid.append(d); }
      grid.addEventListener('mouseover', (e) => { const d = e.target.dataset; if (!d.r) return; label.textContent = `Table: ${d.c} × ${d.r} (columns × rows)`; for (const x of cells) x.style.background = +x.dataset.r <= +d.r && +x.dataset.c <= +d.c ? '#22d3ee' : ''; });
      const more = hh('button', { type: 'button', style: { marginTop: '6px', width: '100%' } }, 'Insert table… (any size)');
      let unEsc = () => {}; const close = () => { pop.remove(); unEsc(); document.removeEventListener('pointerdown', out, true); }, out = (e) => { if (!pop.contains(e.target)) close(); };
      const go = (r, c) => { close(); ed.focus(); if (keep) { const s2 = document.getSelection(); s2.removeAllRanges(); s2.addRange(keep); } insert(r, c); };
      grid.addEventListener('click', (e) => { const d = e.target.dataset; if (d.r) go(+d.r, +d.c); });
      more.onclick = async () => { close(); const v = await ask('Insert table', 'Columns × rows:', { input: { value: '4 x 3' } }); const n = v && String(v).match(/(\d+)\D+(\d+)/); if (n) go(Math.max(1, Math.min(100, +n[2])), Math.max(1, Math.min(30, +n[1]))); };
      const wsel = hh('select', { title: 'How wide new tables are (kept for next time). Change one later with ⇲ Size', style: { marginTop: '6px', width: '100%' }, onchange: () => { try { localStorage.setItem(WKEY, wsel.value); } catch (e) { /* */ } } }, [['fit', 'Width: fit the note'], ['fit90', 'Width: fit − 10% (centred)'], ['fit75', 'Width: three quarters'], ['fit50', 'Width: half'], ['contents', 'Width: fit the contents']].map(([v, t]) => hh('option', { value: v }, t))); wsel.value = newWidth();
      pop.append(label, grid, wsel, more); where().append(pop); unEsc = T.escKey ? T.escKey(close) : () => {}; const r = insertBtn.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(innerWidth - 220, r.left)) + 'px'; pop.style.top = (r.bottom + 4 + 230 > innerHeight ? Math.max(8, r.top - 234) : r.bottom + 4) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true));
    });
    const tools = hh('span', { class: 'cre-g cre-table', style: { display: 'none' }, title: 'Table tools (the cursor is in a table)' },
      hh('b', { style: { fontSize: '11.5px', opacity: '.7', marginRight: '2px' } }, 'Table:'),
      B('⬆+', 'Insert a row above', () => addRow(false)), B('⬇+', 'Insert a row below', () => addRow(true)),
      B('⬅+', 'Insert a column left', () => addCol(false)), B('➡+', 'Insert a column right', () => addCol(true)),
      L('Delete', '✕ Delete', [['row', 'Delete the row(s)'], ['col', 'Delete the column(s)'], ['clear', 'Clear the chosen cells'], ['table', 'Delete the table']], del),
      B(['⧉', lbl('Merge')], 'Merge the chosen cells (drag across them first)', merge), B(['⊟', lbl('Split')], 'Split the cell: a merged cell back to its pieces, or into columns × rows', split),
      L('Size and place: fit the note, fit less 10%, three quarters, half, fit the contents, even columns; left, centred or right', '⇲ Size', [['fit', 'Fit the note (100%)'], ['fit90', 'Fit − 10% (90%, centred)'], ['fit75', 'Three quarters (75%)'], ['fit50', 'Half (50%)'], ['contents', 'Fit the contents'], ['even', 'Columns: even widths'], ['left', 'Place: left'], ['centre', 'Place: centred'], ['right', 'Place: right']], size),
      L('Borders', '▢ Borders', [['all', 'All borders'], ['thick', 'Thick borders'], ['dashed', 'Dashed borders'], ['outside', 'Outside only'], ['box', 'Box: thick outside, light inside'], ['rows', 'Lines between rows'], ['none', 'No borders']], borders),
      B(['▤', lbl('Header')], 'Header row on / off (the first row bold, light grey)', header),
      L('Vertical alignment in the cells', '↕ Cell', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], valign),
      L('More table tools: cell padding, banded rows, header column, text alignment in cells, sort by this column, copy for a spreadsheet, back to text', '⚙ More', [['compact', 'Padding: compact'], ['normal', 'Padding: normal'], ['roomy', 'Padding: roomy'], ['band', 'Banded rows on / off'], ['headcol', 'Header column on / off'], ['text-left', 'Cell text: left'], ['text-center', 'Cell text: centred'], ['text-right', 'Cell text: right'], ['sortup', 'Sort by this column A → Z, 1 → 9'], ['sortdown', 'Sort by this column Z → A, 9 → 1'], ['tabs', 'Copy for Excel / a spreadsheet'], ['csv', 'Copy as CSV'], ['totext', 'Turn the table into text']], more));
    for (const x of EXTRA.filter((x) => x.group === 'table')) { try { const el = x.make(T); if (el) tools.append(el); } catch (e) { console.warn('CraftEditor tool ' + x.id, e); } }
    // the chosen cells, marked while you drag across them (marks over the page, never in the text)
    const marks = []; const clearMarks = () => { while (marks.length) marks.pop().remove(); };
    function showMarks() {
      clearMarks(); const s = document.getSelection(); if (!s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode)) return; const r = s.getRangeAt(0);
      for (const tb of ed.querySelectorAll('table')) { if (!r.intersectsNode(tb)) continue; const cs = [...tb.querySelectorAll('td,th')].filter((td) => td.closest('table') === tb && r.intersectsNode(td)); if (cs.length < 2) continue;
        for (const td of cs) { const b = td.getBoundingClientRect(), m = hh('div', { style: { position: 'fixed', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', background: 'rgba(34,211,238,.18)', outline: '1.5px solid #22d3ee', outlineOffset: '-1.5px', pointerEvents: 'none', zIndex: 2147482000 } }); where().append(m); marks.push(m); } }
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
    const sync = () => { if (!ed.isConnected) { clearMarks(); return; } const td = here(); if (td) last = td; tools.style.display = tools.dataset.off ? 'none' : td || (last && last.isConnected && document.activeElement !== ed) ? '' : 'none'; showMarks(); };
    document.addEventListener('selectionchange', sync);
    const focusCell = (td) => { last = td; };   // (the right-click menu: the cell clicked is the one its table tools work on)
    const destroy = () => { document.removeEventListener('selectionchange', sync); removeEventListener('scroll', clearMarks, true); removeEventListener('resize', clearMarks); clearMarks(); };
    return { insertBtn, tools, here, insert, merge, split, addRow, addCol, del, chosen, focusCell, destroy, size, more, borders, lastCell: () => (last && last.isConnected ? last : null) };
  }
  const register = (id, d) => { const i = EXTRA.findIndex((x) => x.id === id); const v = Object.assign({ id, group: 'insert' }, d); if (i >= 0) EXTRA[i] = v; else EXTRA.push(v); };
  window.CraftEditor = { v: 2, attach, mount, register, safe: safeHtml, stationery: (id) => (id ? stationery(id) : STATIONERY.map((s) => ({ id: s.id, name: s.name }))), fonts: FONTS.map(([v, n]) => ({ value: v, name: n })) };
})();
