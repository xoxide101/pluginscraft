/* ABDCraft: the Clip art tab of the Pictures panel.
   Import: picture files, whole ZIP packs, the clip-art library (clipart-picker.js), paste, or drop. Everything goes into
   My pictures (kept in the design as data, like a picture file). Corel files of CorelDRAW X4 and newer come in as the page
   picture they carry, until the Corel reader turns them into real shapes.
   Export selected: one thing, not the page: the picked picture or text, or any picture of this design, as SVG, PNG or JPG. */
(function () {
  'use strict';
  const box = document.getElementById('p-clip'); if (!box || !window.ABD) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat(9).forEach((c) => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const KEY = 'abdcraft-clip';
  const O = Object.assign({ max: 400, svgMax: 200, clear: false, after: 'keep', fmt: 'png', size: 1200, asPlaced: false, bg: '#ffffff' }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const keepO = () => localStorage.setItem(KEY, JSON.stringify(O));

  // ---------------------------------------------------------------- what can come in
  const RASTER = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico'];
  const SOON = { cmx: 'Corel Presentation Exchange', eps: 'Encapsulated PostScript', ai: 'Adobe Illustrator', pdf: 'PDF', wmf: 'Windows Metafile', emf: 'Enhanced Metafile', psd: 'Photoshop', dxf: 'AutoCAD DXF', csl: 'Corel symbol library', des: 'Corel Designer', cpt: 'Corel PHOTO-PAINT' };
  const FORMATS = [
    ['Pictures', 'PNG, JPG, GIF, WebP, AVIF, BMP, ICO', 'ready', 'Made into a picture of the size chosen below'],
    ['Vector', 'SVG', 'ready', 'Kept as a vector (sharp at any size) up to the size chosen below'],
    ['Packs', 'ZIP', 'ready', 'Every picture inside a ZIP comes in (ZIPs inside ZIPs too)'],
    ['Corel', 'CDR, CDT, CCX (X4 and newer)', 'preview', 'Comes in as the page picture Corel saved inside the file, until the Corel reader turns it into shapes'],
    ['Corel', 'CDR 5 to X3, CMX', 'soon', 'The Corel reader is being built (your test files are on the NAS)'],
    ['Vector', 'EPS, AI, PDF, WMF, EMF, DXF', 'soon', 'Next after the Corel reader'],
    ['Layers', 'PSD (each layer a picture)', 'soon', 'After the vector formats']];
  const ext = (n) => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();

  // ---------------------------------------------------------------- ZIP files, read in the browser
  async function inflate(data, method) {
    if (method === 0) return data;
    if (method !== 8) throw new Error('packing ' + method);
    return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  async function unzip(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
    let e = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('not a ZIP');
    let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true);
    for (let k = 0; k < n && p + 46 <= b.length; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (name.endsWith('/')) continue;
      out.push({ name, read: async () => { const ln = v.getUint16(lo + 26, true), lx = v.getUint16(lo + 28, true), s = lo + 30 + ln + lx; return inflate(b.subarray(s, s + csize), method); } });
    }
    return out;
  }

  // ---------------------------------------------------------------- one picture into data for the design
  const toUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  async function rasterUrl(blob) {
    const img = await createImageBitmap(blob).catch(async () => { const u = URL.createObjectURL(blob), i = new Image(); i.src = u; await i.decode(); return i; });
    const w = img.width || img.naturalWidth || 400, h = img.height || img.naturalHeight || 400, k = Math.min(1, O.max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    if (O.clear) { const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const m = Math.min(a[i], a[i + 1], a[i + 2]); if (m > 244) a[i + 3] = 0; else if (m > 228) a[i + 3] = Math.round(a[i + 3] * (244 - m) / 16); } g.putImageData(d, 0, 0); }
    return c.toDataURL('image/png');
  }
  async function picture(name, blob, kind) {   // → [name, data URL] or null
    if (kind === 'svg') {
      const t = await blob.text();
      if (blob.size <= O.svgMax * 1024 && /<svg[\s>]/i.test(t)) return [name, 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(t), (x) => String.fromCharCode(x)).join(''))];
      return [name, await rasterUrl(new Blob([t], { type: 'image/svg+xml' }))];
    }
    return [name, await rasterUrl(blob)];
  }

  // ---------------------------------------------------------------- a batch of files: report what came in and what waits
  let log = null;
  async function bring(files) {
    const got = [], waits = {}, bad = [];
    const one = async (name, getBlob, depth) => {
      const x = ext(name), base = name.split('/').pop().replace(/\.[^.]+$/, '') || 'Picture';
      try {
        if (x === 'zip' && depth < 3) { for (const en of await unzip(await (await getBlob()).arrayBuffer())) await one(en.name, async () => new Blob([await en.read()]), depth + 1); return; }
        if (x === 'svg') { got.push(await picture(base, await getBlob(), 'svg')); return; }
        if (RASTER.includes(x)) { got.push(await picture(base, await getBlob(), 'raster')); return; }
        if (x === 'cdr' || x === 'cdt' || x === 'ccx') {
          const blob = await getBlob(), head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
          if (head[0] === 0x50 && head[1] === 0x4b) {   // CorelDRAW X4 and newer: a ZIP with the page pictures inside
            // 2017 and newer: previews/pageN.png · X4 to X7: metadata/thumbnails/pageN.bmp; every page becomes a picture
            const en = await unzip(await blob.arrayBuffer()), pn = (q) => +((q.name.match(/page(\d+)\.(png|bmp)$/i) || [])[1] || 0);
            let pages = en.filter((q) => /(previews|metadata\/thumbnails)\/page\d+\.(png|bmp)$/i.test(q.name)).sort((x, y) => pn(x) - pn(y));
            if (!pages.length) pages = en.filter((q) => /thumbnail\.(png|bmp)$/i.test(q.name)).slice(0, 1);
            for (const q of pages) got.push(await picture(pages.length > 1 ? `${base} (page ${pn(q)})` : base, new Blob([await q.read()], { type: /bmp$/i.test(q.name) ? 'image/bmp' : 'image/png' }), 'raster'));
            if (pages.length) return;
          }
          (waits['CorelDRAW (older than X4)'] = waits['CorelDRAW (older than X4)'] || []).push(base); return;
        }
        if (SOON[x]) { (waits[SOON[x]] = waits[SOON[x]] || []).push(base); return; }
      } catch (e) { bad.push(base); }
    };
    for (const f of files) await one(f.name, async () => f, 0);
    const ok = got.filter(Boolean);
    if (ok.length) {
      snap(); const own = { ...(S.own || {}) }, ids = [];
      ok.forEach(([n, u]) => { const id = 'my-' + newId(); own[id] = [n, u]; ids.push(id); });
      S.own = own;
      if (O.after === 'middle') ids.forEach((id, i) => S.stk.push({ id, fx: 0.5 + (i % 5) * 0.04, fy: 0.5 + Math.floor(i / 5) * 0.04, size: STK, rot: 0 }));
      if (O.after === 'flow') S.list = [...flowList(), ...ids].join(',');
      pickCat = MINE; pickQ = ''; refresh();
    }
    const lines = [];
    if (ok.length) lines.push(`✓ ${ok.length} picture${ok.length === 1 ? '' : 's'} in My pictures${O.after === 'middle' ? ', placed on the page' : O.after === 'flow' ? ', flowing along' : ''}.`);
    Object.entries(waits).forEach(([k, l]) => lines.push(`… ${l.length} ${k} file${l.length === 1 ? '' : 's'} waiting for its reader: ${l.slice(0, 3).join(', ')}${l.length > 3 ? '…' : ''}`));
    if (bad.length) lines.push(`✗ ${bad.length} could not be read: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''}`);
    if (!lines.length) lines.push('Nothing in there was a picture this can read yet.');
    if (log) log.textContent = lines.join('\n');
  }
  const pickFiles = (accept, multiple = true) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => i.files.length && bring([...i.files]); i.click(); };
  const ACCEPT = '.svg,.png,.jpg,.jpeg,.gif,.webp,.avif,.bmp,.ico,.zip,.cdr,.cdt,.ccx,.cmx,.eps,.ai,.pdf,.wmf,.emf,.psd,.dxf,image/*';
  function fromLibrary() {
    if (!window.CraftClipartPicker) { alert('The clip-art library part is missing (clipart-picker.js).'); return; }
    CraftClipartPicker.open({ app: 'ABDCraft', svg: true, onPick: (pic) => { const f = pic.file; bring([new File([f], (pic.name || 'Clip art') + (/svg/.test(f.type) ? '.svg' : '.png'), { type: f.type })]); } });
  }
  async function paste() {
    try { const items = await navigator.clipboard.read(), fs = [];
      for (const it of items) { const t = it.types.find((x) => x.startsWith('image/')); if (t) { const b = await it.getType(t); fs.push(new File([b], 'Pasted.' + (t.split('/')[1].replace('svg+xml', 'svg')), { type: t })); } }
      if (fs.length) bring(fs); else if (log) log.textContent = 'There is no picture on the clipboard.';
    } catch (e) { if (log) log.textContent = 'The browser did not allow reading the clipboard (Ctrl+V on the page works too).'; }
  }

  // ---------------------------------------------------------------- export: one thing
  function choices() {
    const c = [], seen = new Set(), add = (g, v, l) => { if (seen.has(v)) return; seen.add(v); c.push([g, v, l]); };
    const t = window.ABD_text && ABD_text.picked >= 0 ? ABD_text.list()[ABD_text.picked] : null;
    if (cur >= 0 && S.stk[cur] && ICONS[S.stk[cur].id]) add('Picked on the page', 'pic:' + S.stk[cur].id, 'The picked picture: ' + ICONS[S.stk[cur].id][0]);
    if (t) add('Picked on the page', 'txt:' + ABD_text.picked, 'The picked text: ' + String(t.text).split('\n')[0].slice(0, 28));
    Object.keys(S.own || {}).forEach((id) => ICONS[id] && add('My pictures', 'pic:' + id, ICONS[id][0]));
    [...S.stk.map((x) => x.id), ...flowList()].forEach((id) => ICONS[id] && add('In this border', 'pic:' + id, ICONS[id][0]));
    (window.ABD_text ? ABD_text.list() : []).forEach((x, i) => add('Texts', 'txt:' + i, String(x.text).split('\n')[0].slice(0, 28)));
    return c;
  }
  const XMLNS = 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"';
  function svgFor(v) {   // → { name, svg, w, h } in its own units
    if (v.startsWith('pic:')) {
      const id = v.slice(4), inner = S.bw ? lineArt(ICONS[id][1]) : ICONS[id][1];
      const own = S.own && S.own[id];
      if (own && /^data:image\/(png|jpe?g|gif|webp)/.test(own[1])) return { name: own[0], raster: own[1] };
      return { name: ICONS[id][0], svg: `<svg ${XMLNS} viewBox="0 0 24 24" width="24" height="24">${inner}</svg>`, w: 24, h: 24, placed: S.stk.find((x) => x.id === id) };
    }
    const i = +v.slice(4), [W, H] = size(), list = S.txt, t = list[i]; if (!t) return null;
    const b = ABD_text.boxes(W, H)[i], p = Math.max(b.w, b.h) * 0.04;
    S.txt = [t]; let body; try { body = ABD_textSvg(W, H, false); } finally { S.txt = list; }
    const w = b.w + 2 * p, h = b.h + 2 * p;
    return { name: String(t.text).split('\n')[0].slice(0, 40) || 'Text', svg: `<svg ${XMLNS} viewBox="${b.x - p} ${b.y - p} ${w} ${h}" width="${w}" height="${h}">${body}</svg>`, w, h, text: true };
  }
  const dl = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const safe = (n) => String(n || 'Picture').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'Picture';
  async function render(it, fmt) {   // → Blob
    const dpi = window.docDpi ? docDpi() : 300;
    let px = Math.max(16, Math.min(12000, +O.size || 1200));
    if (O.asPlaced) { if (it.placed) px = Math.round(it.placed.size * (typeof window.ABD_k === 'number' ? window.ABD_k : 1) / IN * dpi); else if (it.text) px = Math.round(it.w / IN * dpi); }
    let src = it.raster, aw = it.w || 1, ah = it.h || 1;
    if (!src) src = 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(it.svg), (x) => String.fromCharCode(x)).join(''));
    const img = new Image(); img.src = src; await img.decode();
    if (it.raster) { aw = img.naturalWidth; ah = img.naturalHeight; }
    const k = px / Math.max(aw, ah), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(aw * k)); c.height = Math.max(1, Math.round(ah * k));
    const g = c.getContext('2d'); if (fmt === 'jpg') { g.fillStyle = O.bg; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, fmt === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
  }
  async function exportIt(keep) {
    const v = sel && sel.value, it = v && svgFor(v); if (!it) { if (log2) log2.textContent = 'Pick a picture or a text first.'; return; }
    const fmt = O.fmt; let blob, name = safe(it.name);
    if (fmt === 'svg') blob = it.svg ? new Blob([it.svg], { type: 'image/svg+xml' }) : new Blob([`<svg ${XMLNS} width="512" height="512"><image href="${it.raster}" width="512" height="512" preserveAspectRatio="xMidYMid meet"/></svg>`], { type: 'image/svg+xml' });
    else blob = await render(it, fmt);
    const file = new File([blob], name + '.' + fmt, { type: blob.type });
    if (keep) { if (!window.CraftClipartPicker) { log2.textContent = 'The clip-art library part is missing.'; return; } await CraftClipartPicker.keep({ name, file, from: 'ABDCraft' }); log2.textContent = `✓ “${name}” kept in My pictures for every Craft app (${fmt.toUpperCase()}).`; return; }
    dl(file, file.name); log2.textContent = `✓ ${file.name} (${Math.max(1, Math.round(blob.size / 1024))} KB)` + (fmt === 'svg' && it.raster ? ' — a picture inside an SVG (it came in as a picture)' : '');
  }

  // ---------------------------------------------------------------- the tab
  const H = (t) => E('div', { style: 'font-weight:700;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:#6d3fa0;margin:10px 0 4px' }, t);
  const btn = (l, tip, on) => E('button', { type: 'button', class: 'btn', title: tip, onclick: on, style: 'font-size:12px' }, l);
  const seg = (key, opts, tip, after) => E('span', { title: tip, style: 'display:inline-flex;border:1px solid #c9cedb;border-radius:6px;overflow:hidden' }, opts.map(([v, l, t]) => E('button', { type: 'button', title: t || '', 'data-v': v, style: `border:0;padding:3px 8px;font:12px system-ui;cursor:pointer;background:${O[key] === v ? '#6d3fa0' : '#fff'};color:${O[key] === v ? '#fff' : '#1d2330'}`, onclick: (e) => { O[key] = v; keepO(); e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === String(v); b.style.background = on ? '#6d3fa0' : '#fff'; b.style.color = on ? '#fff' : '#1d2330'; }); if (after) after(); } }, l)));
  const row = (l, tip, ...c) => E('label', { title: tip, style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0;font:12px system-ui;color:#1d2330' }, E('span', { style: 'min-width:82px;color:#4b5366' }, l), ...c);
  let sel = null, log2 = null, selWrap = null, sizeRow = null;
  function fillSel() {
    if (!selWrap) return; const keepV = sel && sel.value, c = choices(); selWrap.innerHTML = '';
    if (!c.length) { sel = null; selWrap.append(E('span', { style: 'color:#8a93a5;font-size:11.5px' }, 'Nothing yet: pick a picture or text on the page, or import one.')); return; }
    sel = E('select', { title: 'What to export (one thing, not the page)', style: 'flex:1;min-width:0;max-width:100%' });
    const gs = {}; c.forEach(([g, v, l]) => { (gs[g] = gs[g] || E('optgroup', { label: g })).append(E('option', { value: v }, l)); });
    Object.values(gs).forEach((g) => sel.append(g));
    if (keepV && c.some((x) => x[1] === keepV) && !(c[0][0] === 'Picked on the page' && fillSel.last !== c[0][1])) sel.value = keepV;
    fillSel.last = c[0][1]; selWrap.append(sel);
  }
  function build() {
    box.className = ''; box.innerHTML = ''; Object.assign(box.style, { font: '12px system-ui', color: '#1d2330', padding: '2px 4px 8px', overflowX: 'hidden' });
    const drop = E('div', { title: 'Drop picture files, ZIP packs or Corel files here', style: 'border:2px dashed #c4b2dc;border-radius:8px;padding:10px;text-align:center;color:#6d3fa0;background:#faf7fe;margin:2px 0 6px' }, 'Drop clip art here', E('div', { style: 'font-size:11px;color:#8a93a5' }, 'pictures, SVG, ZIP packs, Corel'));
    drop.ondragover = (e) => { e.preventDefault(); drop.style.background = '#efe6fb'; };
    drop.ondragleave = () => { drop.style.background = '#faf7fe'; };
    drop.ondrop = (e) => { e.preventDefault(); e.stopPropagation(); drop.style.background = '#faf7fe'; if (e.dataTransfer.files.length) bring([...e.dataTransfer.files]); };
    log = E('div', { style: 'white-space:pre-wrap;font-size:11.5px;color:#4b5366;margin:4px 0;min-height:0' });
    box.append(H('Import'),
      E('div', { style: 'display:flex;flex-wrap:wrap;gap:5px' },
        btn('＋ Clip-art library…', 'Pick from the ClipArtCraft library (the clip-art server, this browser’s library, My pictures)', fromLibrary),
        btn('＋ Files…', 'Picture, SVG, ZIP or Corel files from this computer (several at once)', () => pickFiles(ACCEPT)),
        btn('＋ ZIP pack…', 'A whole clip-art pack: every picture inside comes in', () => pickFiles('.zip')),
        btn('Paste', 'A picture from the clipboard', paste)),
      drop, log,
      row('Picture size', 'Pictures (and big SVGs) are kept at most this many pixels across: bigger is sharper but makes the design file bigger', seg('max', [[400, '400'], [800, '800'], [1200, '1200']], 'Largest side, in pixels'), E('span', { style: 'color:#8a93a5' }, 'px')),
      row('SVG kept up to', 'SVGs up to this size stay vectors (sharp at any size); bigger ones become pictures', seg('svgMax', [[200, '200K'], [600, '600K'], [1500, '1.5M']], 'Largest SVG kept as a vector (K = kilobytes, M = megabytes)')),
      row('White → clear', 'Make a white background see-through (for pictures; SVGs stay as they are)', E('input', { type: 'checkbox', ...(O.clear ? { checked: true } : {}), onchange: (e) => { O.clear = e.target.checked; keepO(); } })),
      row('Then', 'What happens after import', seg('after', [['keep', 'Keep', 'Only into My pictures'], ['middle', 'Place', 'Also placed in the middle of the page'], ['flow', 'Flow', 'Also added to the pictures flowing along the border']], 'After import')));
    const tb = E('table', { style: 'width:100%;border-collapse:collapse;font-size:11.5px;margin-top:2px' });
    FORMATS.forEach(([k, f, st, tip]) => tb.append(E('tr', { title: tip }, E('td', { style: 'padding:2px 4px;color:#4b5366;white-space:nowrap' }, k), E('td', { style: 'padding:2px 4px' }, f),
      E('td', { style: 'padding:2px 4px;text-align:right;white-space:nowrap' }, E('span', { style: `border-radius:9px;padding:0 7px;font-size:10.5px;background:${st === 'ready' ? '#dcf5e8' : st === 'preview' ? '#fff1d6' : '#eceef3'};color:${st === 'ready' ? '#127047' : st === 'preview' ? '#8a5a00' : '#6f7890'}` }, st === 'ready' ? '✓ Ready' : st === 'preview' ? '◐ Preview' : '… Soon')))));
    box.append(H('Formats in'), tb);
    selWrap = E('div', { style: 'display:flex;min-width:0;flex:1' });
    log2 = E('div', { style: 'white-space:pre-wrap;font-size:11.5px;color:#4b5366;margin-top:4px' });
    const num = E('input', { type: 'number', min: 16, max: 12000, step: 50, value: O.size, title: 'Pixels across (the longer side)', style: 'width:86px;min-width:86px;flex:none;font:12px system-ui;padding:2px 4px;border:1px solid #c9cedb;border-radius:5px', onchange: (e) => { O.size = +e.target.value || 1200; keepO(); } });
    sizeRow = row('Size', 'How big the PNG or JPG is', num, E('span', { style: 'color:#8a93a5' }, 'px'), E('label', { title: 'As big as it is on the page, at the design’s DPI', style: 'display:flex;align-items:center;gap:3px;color:#4b5366' }, E('input', { type: 'checkbox', ...(O.asPlaced ? { checked: true } : {}), onchange: (e) => { O.asPlaced = e.target.checked; keepO(); } }), 'as on page'));
    const bgRow = row('JPG paper', 'JPG has no see-through: this colour goes behind', E('input', { type: 'color', value: O.bg, oninput: (e) => { O.bg = e.target.value; keepO(); } }));
    const showRows = () => { sizeRow.style.display = O.fmt === 'svg' ? 'none' : 'flex'; bgRow.style.display = O.fmt === 'jpg' ? 'flex' : 'none'; };
    box.append(H('Export selected'), E('div', { class: 'abd-note', style: 'font-size:11px;color:#8a93a5;margin:-2px 0 4px' }, 'One thing, not the whole page: SVG, PNG and JPG all open in CorelDRAW.'),
      row('What', 'The picture or text to export', selWrap),
      row('As', 'SVG: a vector, sharp at any size · PNG: a picture with see-through · JPG: a picture on a paper colour', seg('fmt', [['svg', 'SVG'], ['png', 'PNG'], ['jpg', 'JPG']], 'The file type', showRows)),
      sizeRow, bgRow,
      E('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;margin-top:6px' },
        E('button', { type: 'button', class: 'btn primary', title: 'Save it as a file on this computer', style: 'font-size:12px', onclick: () => exportIt(false) }, 'Export'),
        btn('Keep in My pictures', 'Keep it as clip art for every Craft app (this browser, and your account when logged in)', () => exportIt(true))),
      log2);
    showRows(); fillSel();
  }
  build();
  ABD.onUpdate(() => fillSel());
  ABD.addCmd('c.import', { l: 'Import clip art…', i: 'img', tip: 'Pictures, SVG, ZIP packs or Corel files into My pictures', run: () => { if (window.ABD_panels) { ABD_panels.open('pictures'); ABD_panels.tab && ABD_panels.tab('pictures', 'clip'); } pickFiles(ACCEPT); } });
  ABD.addCmd('c.export', { l: 'Export selected…', i: 'svg', tip: 'The picked picture or text as SVG, PNG or JPG (not the page)', run: () => { if (window.ABD_panels) { ABD_panels.open('pictures'); ABD_panels.tab && ABD_panels.tab('pictures', 'clip'); } } });
  ABD.addMenuItem('Insert', 'c.import');
  ABD.addMenuItem('File', 'c.export');
  window.ABD_clip = { bring, unzip };
})();
