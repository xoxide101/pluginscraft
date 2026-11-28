/* 📝 Craft editor (craft-editor.js): a Word-like rich text editor for every Craft app (mail, notes, labels, pages...).
   Its toolbar is made of groups, like Word's Home tab; an app shows the ones it wants, and adds its own with register():
     style      Style (Normal, Heading 1-3, Quote, Code), Font, Size (7)
     font       B I U S, superscript, subscript, text colour, highlight (with White on black / Black on white)
     paragraph  align left / centre / right / justify (Ctrl+L/E/R/J), indent, line and paragraph spacing, shading, bullets, numbering, quote
     insert     a line across, link, picture (in the text), ⊞ table (a size grid)
     table      (shown while the cursor is in a table) rows and columns in and out, delete, merge, split, borders, header row, cell alignment
     history    clear formatting, undo, redo
   Formatting is written as inline styles (styleWithCSS), so mail programs and other pages show it the same.
   Colours use the Craft colour tool (craft-color-tool.js) when the page has it, a plain colour box when not.
     CraftEditor.attach(contentEditableEl, opts) → api   (an editing box the app already has: the app places api.bar and api.tableBar)
     CraftEditor.mount(el, opts) → api                    (its own toolbar and box: opts.html, opts.height)
     opts: { groups: ['style', 'font', ...], changed(), ask(title, text, { input: { value } }) → Promise, toast(text), pictureMax (bytes, 1.5 MB),
             groupClass ('cre-g'), own (true: its own button styles; mount sets it) }
     api: { ed, bar, tableBar, html(), setHtml(h), text(), cmd(c, v), focus(), destroy(), tools }   (tools: the helpers below, for register)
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
  const FONTS = [['Arial, Helvetica, sans-serif', 'Arial'], ['Calibri, Carlito, sans-serif', 'Calibri'], ['Verdana, Geneva, sans-serif', 'Verdana'], ['Tahoma, Geneva, sans-serif', 'Tahoma'], ['"Trebuchet MS", sans-serif', 'Trebuchet MS'], ['Georgia, serif', 'Georgia'], ['"Times New Roman", Times, serif', 'Times New Roman'], ['"Courier New", Courier, monospace', 'Courier New'], ['"Comic Sans MS", "Comic Neue", cursive', 'Comic Sans MS']];
  const alignIcon = (k) => { const s = document.createElement('span'); s.innerHTML = '<svg width="14" height="12" viewBox="0 0 14 12" style="vertical-align:middle">' + [14, 9, 14, 7].map((w, i) => { const ww = k === 'justify' ? 14 : w, x = k === 'center' ? (14 - ww) / 2 : k === 'right' ? 14 - ww : 0; return `<rect x="${x}" y="${i * 3.3}" width="${ww}" height="1.6" fill="currentColor"/>`; }).join('') + '</svg>'; return s.firstChild; };

  function attach(ed, opts) {
    opts = Object.assign({ groups: ['style', 'font', 'paragraph', 'insert', 'table', 'history'] }, opts || {}); css();
    const groups = typeof opts.groups === 'string' ? opts.groups.split(',').map((s) => s.trim()) : opts.groups, has = (g) => groups.includes(g);
    const changed = () => { if (opts.changed) opts.changed(); }, ask = opts.ask || askBox, toast = opts.toast || toastBox;
    const cssOn = () => { try { document.execCommand('styleWithCSS', false, true); } catch (e) { /* (an older browser: tags instead) */ } };
    const cmd = (c, v) => { ed.focus(); cssOn(); document.execCommand(c, false, v); changed(); };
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
    const btn = (label, title, fn, style) => h('button', { type: 'button', title, style, onmousedown: (e) => e.preventDefault(), onclick: fn }, label);
    const list = (title, first, items, fn) => h('select', { title, onmousedown: saveSel, onfocus: saveSel, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v !== '') fn(v); } }, h('option', { value: '' }, first), items.map(([v, tx]) => h('option', { value: v }, tx)));
    const sep = () => h('span', { style: { width: '1px', height: '18px', background: 'rgba(127,127,127,.4)', margin: '0 2px' } });
    function colour(value, onPick, o) {   // a colour button: the Craft colour tool beside it, or a plain colour box
      o = o || {}; let cur = value;
      if (!window.CraftColorTool) { const i = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000', title: o.title || 'Colour', style: { width: '34px', padding: '0' }, onmousedown: saveSel }); i.onchange = () => onPick(i.value, { hex: i.value }); return i; }
      const sw = h('i', { style: { display: 'inline-block', width: '14px', height: '14px', borderRadius: '3px', border: '1px solid rgba(127,127,127,.6)', background: value, verticalAlign: 'middle' } });
      const b = h('button', { type: 'button', title: o.title || 'Colour', onmousedown: (e) => { e.preventDefault(); saveSel(); },
        onclick: async () => { const c = await window.CraftColorTool.open(Object.assign({ anchor: b, value: /^#/.test(cur) ? cur : '#000000', alpha: false, toast }, o.tool || {})); if (!c) return; cur = c.auto ? (o.auto || '#000000') : c.extra ? (c.back || cur) : c.hex; sw.style.background = cur; onPick(cur, c); } },
        o.label ? h('span', { style: { marginRight: '3px' } }, o.label) : null, sw, h('span', { style: { fontSize: '9px', opacity: '.7', marginLeft: '3px' } }, '▼'));
      Object.defineProperty(b, 'value', { get: () => cur, set: (v) => { cur = v; sw.style.background = v; } });
      return b;
    }
    const tools = { ed, cmd, saveSel, backSel, blocks, eachBlock, changed, ask, toast, btn, list, colour, sep, h };
    const tk = tableKit(ed, tools), G = (id, ...kids) => { const g = h('span', { class: (opts.groupClass || 'cre-g') + ' cre-' + id }, ...kids); for (const x of EXTRA.filter((x) => x.group === id)) { try { const el = x.make(tools); if (el) g.append(el); } catch (e) { console.warn('CraftEditor tool ' + x.id, e); } } return g; };
    const bar = h('div', { class: 'cre-bar' + (opts.own ? ' cre-own' : '') });
    if (has('style')) bar.append(G('style',
      list('Style', 'Style', [['p', 'Normal'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['blockquote', 'Quote'], ['pre', 'Code']], (v) => { backSel(); document.execCommand('formatBlock', false, v); changed(); }),
      list('Font', 'Font', FONTS, (v) => { backSel(); cssOn(); document.execCommand('fontName', false, v); changed(); }),
      list('Size', 'Size', [['1', 'Tiny (8)'], ['2', 'Small (10)'], ['3', 'Normal (12)'], ['4', 'Medium (14)'], ['5', 'Large (18)'], ['6', 'Larger (24)'], ['7', 'Huge (36)']], (v) => { backSel(); cssOn(); document.execCommand('fontSize', false, v); changed(); })));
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
      list('Line and paragraph spacing', '↕ Spacing', [['1', 'Lines 1.0'], ['1.15', 'Lines 1.15'], ['1.5', 'Lines 1.5'], ['2', 'Lines 2.0'], ['2.5', 'Lines 2.5'], ['3', 'Lines 3.0'], ['add', 'Add space after paragraphs'], ['none', 'Remove space after paragraphs']],
        (v) => eachBlock((b) => { if (v === 'add') b.style.marginBottom = '12px'; else if (v === 'none') { b.style.marginBottom = '0'; b.style.marginTop = '0'; } else b.style.lineHeight = v; })),
      colour('#fff2cc', (c, x) => eachBlock((b) => { if (x && x.auto) { b.style.backgroundColor = ''; if (b.tagName !== 'TD' && b.tagName !== 'TH') b.style.padding = ''; if (b.dataset.pair) { b.style.color = ''; delete b.dataset.pair; } } else { b.style.backgroundColor = x && x.extra ? x.back : c; if (x && x.extra) { b.style.color = x.text; b.dataset.pair = x.extra; } if (!b.style.padding) b.style.padding = '4px 8px'; } }),
        { title: 'Shading: the colour behind the paragraph or cell (or White on black, Black on white)', label: '▦', auto: 'transparent', tool: { visual: 'office', autoLabel: 'No colour', extras: true } }),
      btn('••', 'Bullets', () => cmd('insertUnorderedList')), btn('1.', 'Numbering', () => cmd('insertOrderedList')), btn('❝', 'Quote', () => { ed.focus(); document.execCommand('formatBlock', false, 'blockquote'); changed(); })));
    if (has('insert')) bar.append(G('insert',
      btn('―', 'A line across', () => cmd('insertHorizontalRule')),
      btn('🔗', 'Link', async () => { saveSel(); const u = await ask('Link', 'The web address:', { input: { value: 'https://' } }); if (u) { backSel(); document.execCommand('createLink', false, u); changed(); } }),
      btn('🖼', 'Picture in the text', () => { saveSel(); const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { const f = i.files[0]; if (!f) return; const max = opts.pictureMax || 1.5e6; if (f.size > max) return toast('Pictures in the text: up to ' + (max / 1e6).toFixed(1) + ' MB'); const r = new FileReader(); r.onload = () => { backSel(); document.execCommand('insertImage', false, r.result); changed(); }; r.readAsDataURL(f); }; i.click(); }),
      has('table') ? tk.insertBtn : null));
    if (has('history')) bar.append(G('history', btn('⌫', 'Clear formatting', () => cmd('removeFormat')), btn('↶', 'Undo (Ctrl+Z)', () => cmd('undo')), btn('↷', 'Redo (Ctrl+Y)', () => cmd('redo'))));
    for (const g of new Set(EXTRA.map((x) => x.group))) if (!['style', 'font', 'paragraph', 'insert', 'table', 'history'].includes(g) && (has(g) || opts.allExtra !== false)) bar.append(G(g));   // (an app's own group)
    const tableBar = has('table') ? tk.tools : h('span');
    const key = (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; const c = { l: 'justifyLeft', e: 'justifyCenter', r: 'justifyRight', j: 'justifyFull' }[e.key.toLowerCase()]; if (c && has('paragraph')) { e.preventDefault(); cmd(c); } };
    ed.addEventListener('keydown', key); ed.addEventListener('input', changed);
    return { ed, bar, tableBar, tools, cmd, focus: () => ed.focus(), html: () => ed.innerHTML, setHtml: (x) => { ed.innerHTML = x; changed(); }, text: () => ed.innerText,
      destroy() { ed.removeEventListener('keydown', key); ed.removeEventListener('input', changed); bar.remove(); tableBar.remove(); } };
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
    const { changed, ask, toast, h: hh } = T;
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
      if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return; const td = here(); if (!td) return; e.preventDefault();
      const tb = tableOf(td), all = [...tb.querySelectorAll('td,th')].filter((x) => x.closest('table') === tb), i = all.indexOf(td);
      if (e.shiftKey) { if (i > 0) caret(all[i - 1], true); return; }
      if (i < all.length - 1) caret(all[i + 1], true); else { last = td; addRow(true); }
    });
    const B = (label, title, fn) => hh('button', { type: 'button', title, onmousedown: (e) => e.preventDefault(), onclick: fn }, label);
    const L = (title, first, items, fn) => hh('select', { title, onmousedown: () => { last = here() || last; }, onchange: (e) => { const v = e.target.value; e.target.value = ''; if (v) fn(v); } }, hh('option', { value: '' }, first), items.map(([v, t]) => hh('option', { value: v }, t)));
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
    const sync = () => { if (!ed.isConnected) return; const td = here(); if (td) last = td; tools.style.display = td || (last && last.isConnected && document.activeElement !== ed) ? '' : 'none'; };
    document.addEventListener('selectionchange', sync);
    return { insertBtn, tools, here, insert, merge, split, addRow, addCol, del };
  }
  const register = (id, d) => { const i = EXTRA.findIndex((x) => x.id === id); const v = Object.assign({ id, group: 'insert' }, d); if (i >= 0) EXTRA[i] = v; else EXTRA.push(v); };
  window.CraftEditor = { v: 1, attach, mount, register, fonts: FONTS.map(([v, n]) => ({ value: v, name: n })) };
})();
