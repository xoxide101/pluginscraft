/* ABDCraft: Make pack. The picked pieces (or all shown) as one ZIP for sale: an editable SVG master of each (its parts as
   named layers), a transparent PNG and a JPG on white, in any mix; a Markdown file with every detail of each; the
   details also ride inside every file (SVG metadata, PNG text chunks, JPG comment); a preview sheet (SVG and PNG), the
   recipe file and a README. Everything is made here in the browser; nothing is sent anywhere. */
(function () {
  'use strict';
  if (!window.ABD_gen) return;
  const G = window.ABD_gen;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat(9).forEach((c) => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const KEY = 'abdcraft-pack-opt';
  const OPT = Object.assign({ name: '', svg: true, png: true, jpg: true, px: 3000, dpi: 300, sheet: true, lab: 'names', md: true, maths: true, recipes: true, lic: '', out: 'zip' }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const keepOpt = () => { try { localStorage.setItem(KEY, JSON.stringify(OPT)); } catch (e) { /* private mode */ } };
  const enc = new TextEncoder();
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40) || 'piece';
  const short = (h) => String(h || '').slice(0, 10);

  // ---------------------------------------------------------------- ZIP (deflate where the browser can, stored otherwise)
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (...parts) => { let c = 0xffffffff; for (const b of parts) for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  async function deflate(u8) { if (!window.CompressionStream) return null; try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; } }
  async function zip(files) {   // [{ name, data: Uint8Array, z: compress it }]
    const out = [], cen = []; let off = 0; const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) { const nm = enc.encode(f.name), crc = crc32(f.data), c = f.z ? await deflate(f.data) : null, useZ = c && c.length < f.data.length, body = useZ ? c : f.data;
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, useZ ? 8 : 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, crc, true); h.setUint32(18, body.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      const ce = new DataView(new ArrayBuffer(46)); ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(8, 0x0800, true); ce.setUint16(10, useZ ? 8 : 0, true); ce.setUint16(12, time, true); ce.setUint16(14, date, true);
      ce.setUint32(16, crc, true); ce.setUint32(20, body.length, true); ce.setUint32(24, f.data.length, true); ce.setUint16(28, nm.length, true); ce.setUint32(42, off, true);
      out.push(new Uint8Array(h.buffer), nm, body); cen.push(new Uint8Array(ce.buffer), nm); off += 30 + nm.length + body.length; }
    const cs = cen.reduce((n, b) => n + b.length, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...out, ...cen, new Uint8Array(end.buffer)], { type: 'application/zip' }); }

  // ---------------------------------------------------------------- the details of a piece, and the files
  const LOOKS = { flat: 'Flat', inked: 'Inked', shaded: 'Shaded', real: 'Realistic' }, MODES = { bw: 'Black and white', one: 'One ink' };
  const partLabel = (fam, id) => { const S = window.ABD_geo && ABD_geo.shapes && ABD_geo.shapes[fam], p = S && S.parts && S.parts.find((x) => x.id === id); return p ? p.l : id; };
  const lookOf = (g) => (g.mode && g.mode !== 'colour' ? MODES[g.mode] || g.mode : `Colour, ${LOOKS[g.look || 'shaded'] || g.look}`);
  function detailsOf(k, i, n, pack) { const it = G.recipeItem(k, i), g = k.gen || {}, parts = [...new Set([...k.body.matchAll(/data-part="([\w-]+)"/g)].map((m) => m[1]))];
    return { it, g, parts, name: k.n, no: i + 1, of: n, pack, kind: it.kind, shape: g.fam ? (G.label ? G.label(g.fam) : g.fam) : '', seed: g.seed || null, batch: k.batch ? k.batch.start : null, look: g.fam ? lookOf(g) : '',
      settings: Object.entries(g.v || {}).filter(([, v]) => v).map(([a, v]) => `${a} ${v > 0 ? '+' : ''}${v}`).join(' · ') || 'all normal (0)' }; }
  function masterSvg(k, D, W, H, vb) {   // the editable master: whole pixels, every part its own named layer, the details inside
    let n = 0, body = k.body.replace(/<g data-part="([\w-]+)"/g, (m, id) => `<g data-part="${id}" id="part-${id}${n++ ? '-' + n : ''}" inkscape:groupmode="layer" inkscape:label="${esc(partLabel(D.g.fam, id))}"`);
    if (!n) body = `<g id="art" inkscape:groupmode="layer" inkscape:label="${esc(D.name)}">${body}</g>`;
    const meta = JSON.stringify({ format: 'abdcraft-piece', v: 1, pack: D.pack, items: [D.it] }).replace(/]]>/g, ']]]]><![CDATA[>');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="${vb.join(' ')}" width="${W}" height="${H}">\n<title>${esc(D.name)}</title>\n<desc>${esc(descOf(D))}</desc>\n<metadata id="abd-recipes"><![CDATA[${meta}]]></metadata>\n${k.css ? `<style>${k.css}</style>\n` : ''}${body}\n</svg>\n`; }
  const descOf = (D) => `${D.name} · ${D.pack} ${D.no} of ${D.of}${D.shape ? ` · ${D.shape}` : ''}${D.seed ? ` · seed ${D.seed}` : ''}${D.look ? ` · ${D.look}` : ''} · Recipe ID ${D.it.recipeId} · Art ID ${D.it.artId}${D.it.code ? ` · ${D.it.code}` : ''} · ABDCraft`;
  function mdOf(D, files, W, H) {
    return [`# ${D.name}`, '', `${D.pack}, piece ${D.no} of ${D.of}.`, '', '| | |', '|---|---|', `| Kind | ${D.kind} |`, ...(D.shape ? [`| Shape | ${D.shape} (${D.g.fam}) |`] : []), ...(D.seed ? [`| Seed | ${D.seed} |`] : []), ...(D.batch ? [`| Batch | from seed ${D.batch} |`] : []),
      ...(D.look ? [`| Look | ${D.look} |`] : []), `| Settings | ${D.settings} |`, ...(D.parts.length ? [`| Layers (SVG) | ${D.parts.map((p) => `${partLabel(D.g.fam, p)} (\`part-${p}\`)`).join(', ')} |`] : ['| Layers (SVG) | one layer, “art” |']),
      `| Recipe ID | \`${D.it.recipeId}\` |`, `| Art ID | \`${D.it.artId}\` |`, ...(D.it.code ? [`| Recipe code | \`${D.it.code}\` |`] : []), `| Size | ${W} × ${H} px (${OPT.dpi} DPI: ${(W / OPT.dpi).toFixed(2)} × ${(H / OPT.dpi).toFixed(2)} in) |`, `| Made | ${new Date().toISOString().slice(0, 10)} with ABDCraft |`, '',
      '## Files', '', ...files.map((f) => `- \`${f.name}\`${f.note ? ` — ${f.note}` : ''}`), '',
      'The Recipe ID says how the piece is made; the Art ID is this exact drawing (both SHA-256). The same details are inside each file: the SVG’s title, description and metadata, the PNG’s text fields and the JPG’s comment.', '',
      '## Recipe', '', '```json', JSON.stringify(D.it.recipe || {}, null, 1), '```', '',
      ...(OPT.maths && window.ABD_maths && D.g && D.g.fam && (D.g.kind || 'deco') === 'deco' ? (() => { try { return [ABD_maths.mdOf(D.g, D.name).replace(/^## /gm, '### ').replace(/^# .*$/m, '## How it was made: the maths'), '']; } catch (e) { return []; } })() : [])].join('\n'); }

  // PNG: text fields (and 300 DPI) right after the header; JPG: the DPI in its JFIF header and a comment
  function pngWith(u8, fields, dpi) { const chunk = (type, data) => { const t = enc.encode(type), len = new DataView(new ArrayBuffer(4)); len.setUint32(0, data.length); const c = new DataView(new ArrayBuffer(4)); c.setUint32(0, crc32(t, data)); return [new Uint8Array(len.buffer), t, data, new Uint8Array(c.buffer)]; };
    const ppm = Math.round(dpi / 0.0254), ph = new DataView(new ArrayBuffer(9)); ph.setUint32(0, ppm); ph.setUint32(4, ppm); ph.setUint8(8, 1);
    const add = [...chunk('pHYs', new Uint8Array(ph.buffer)), ...Object.entries(fields).flatMap(([key, v]) => chunk('iTXt', new Uint8Array([...enc.encode(key), 0, 0, 0, 0, 0, ...enc.encode(String(v))])))];
    let i = 8, cut = 33; while (i < u8.length) { const len = (u8[i] << 24 | u8[i + 1] << 16 | u8[i + 2] << 8 | u8[i + 3]) >>> 0, type = String.fromCharCode(...u8.slice(i + 4, i + 8)); if (type === 'IHDR') { cut = i + 12 + len; break; } i += 12 + len; }
    const rest = []; for (let j = cut; j < u8.length;) { const len = (u8[j] << 24 | u8[j + 1] << 16 | u8[j + 2] << 8 | u8[j + 3]) >>> 0, type = String.fromCharCode(...u8.slice(j + 4, j + 8)); if (type !== 'pHYs') rest.push(u8.slice(j, j + 12 + len)); j += 12 + len; }
    return concat([u8.slice(0, cut), ...add, ...rest]); }
  function jpgWith(u8, text, dpi) { const v = u8.slice(); if (v[6] === 0x4a && v[7] === 0x46 && v[8] === 0x49 && v[9] === 0x46) { v[13] = 1; v[14] = dpi >> 8; v[15] = dpi & 255; v[16] = dpi >> 8; v[17] = dpi & 255; }
    const t = enc.encode(text).slice(0, 65000), seg = new Uint8Array(4 + t.length); seg[0] = 0xff; seg[1] = 0xfe; seg[2] = (t.length + 2) >> 8; seg[3] = (t.length + 2) & 255; seg.set(t, 4);
    const at = v[2] === 0xff && v[3] === 0xe0 ? 4 + ((v[4] << 8) | v[5]) : 2; return concat([v.slice(0, at), seg, v.slice(at)]); }
  const concat = (parts) => { const n = parts.reduce((s, p) => s + p.length, 0), o = new Uint8Array(n); let at = 0; parts.forEach((p) => { o.set(p, at); at += p.length; }); return o; };
  async function raster(svg, W, H, type, bg) { const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); try { const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); } x.drawImage(img, 0, 0, W, H);
      const b = await new Promise((r) => c.toBlob(r, type, 0.93)); return new Uint8Array(await b.arrayBuffer()); } finally { URL.revokeObjectURL(url); } }

  // ---------------------------------------------------------------- make it
  async function make(L, say, how = {}) {   // how.noSave: give the ZIP back without saving it (checks)
    const pack = OPT.name.trim() || 'ABDCraft pack', ps = slug(pack), n = L.length, files = [], w2 = String(n).length < 2 ? 2 : String(n).length, listId = G.recipesFile ? JSON.parse(G.recipesFile(L)).listId : '';
    for (let i = 0; i < n; i++) { const k = L[i], D = detailsOf(k, i, n, pack), pad = Math.max(k.vb[2], k.vb[3]) * 0.03, vb = [k.vb[0] - pad, k.vb[1] - pad, k.vb[2] + 2 * pad, k.vb[3] + 2 * pad];
      const W = vb[2] >= vb[3] ? OPT.px : Math.round(OPT.px * vb[2] / vb[3]), H = vb[3] >= vb[2] ? OPT.px : Math.round(OPT.px * vb[3] / vb[2]);
      const base = `${ps}-${String(i + 1).padStart(w2, '0')}-${slug(k.n)}-${short(D.it.recipeId)}`, svg = masterSvg(k, D, W, H, vb), mine = [];
      if (OPT.svg) mine.push({ name: `svg/${base}.svg`, data: enc.encode(svg), z: true, note: 'the master: vector, editable, its parts as named layers' });
      const fields = { Title: D.name, Description: descOf(D), Software: 'ABDCraft', 'abd-recipe': JSON.stringify({ format: 'abdcraft-piece', v: 1, pack, items: [{ ...D.it, art: undefined }] }) };
      if (OPT.png) mine.push({ name: `png/${base}.png`, data: pngWith(await raster(svg, W, H, 'image/png'), fields, OPT.dpi), note: `${W} × ${H} px, transparent, ${OPT.dpi} DPI` });
      if (OPT.jpg) mine.push({ name: `jpg/${base}.jpg`, data: jpgWith(await raster(svg, W, H, 'image/jpeg', '#ffffff'), descOf(D), OPT.dpi), note: `${W} × ${H} px, on white (JPG has no see-through), ${OPT.dpi} DPI` });
      if (OPT.md) mine.push({ name: `info/${base}.md`, data: enc.encode(mdOf(D, mine.slice(), W, H)), z: true, note: 'every detail of this piece' });
      files.push(...mine); say(`Making ${i + 1} of ${n}: ${k.n}…`); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0)); }
    if (OPT.sheet) { const s = G.sheet(L, OPT.lab), m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), sw = m ? +m[1] : 1000, sh = m ? +m[2] : 1000, k = Math.min(1, 2400 / Math.max(sw, sh)) * 2;
      files.unshift({ name: `${ps}-preview-sheet.svg`, data: enc.encode(s), z: true }, { name: `${ps}-preview-sheet.png`, data: await raster(s, Math.round(sw * k), Math.round(sh * k), 'image/png', '#ffffff') }, { name: `${ps}-preview-sheet.jpg`, data: await raster(s, Math.round(sw * k), Math.round(sh * k), 'image/jpeg', '#ffffff') }); }
    if (OPT.recipes && G.recipesFile) files.push({ name: `${ps}-recipes.json`, data: enc.encode(G.recipesFile(L)), z: true });
    const fmts = [OPT.svg && 'SVG (vector master, editable, parts as named layers)', OPT.png && `PNG (${OPT.px} px, transparent, ${OPT.dpi} DPI)`, OPT.jpg && `JPG (${OPT.px} px, white background, ${OPT.dpi} DPI)`].filter(Boolean);
    files.unshift({ name: 'README.md', z: true, data: enc.encode([`# ${pack}`, '', `${n} piece${n === 1 ? '' : 's'} · ${new Date().toISOString().slice(0, 10)} · List ID ${short(listId)}`, '', '## In this pack', '', ...fmts.map((f) => `- ${f}`),
      ...(OPT.md ? [`- info/: one Markdown file per piece with every detail (shape, seed, look, settings, layers, IDs, recipe${OPT.maths ? ', and the maths step by step' : ''})`] : []), ...(OPT.sheet ? ['- the preview sheet (SVG, PNG and JPG): every piece with its name'] : []), ...(OPT.recipes ? ['- the recipe file (.json)'] : []), '',
      '## Pieces', '', '| # | Name | ID |', '|---|---|---|', ...L.map((k, i) => `| ${i + 1} | ${k.n} | \`${short(k.rid)}\` |`), '', ...(OPT.lic.trim() ? ['## Licence', '', OPT.lic.trim(), ''] : [])].join('\n')) });
    files.splice(1, 0, { name: 'HOW-IT-WORKS.md', z: true, data: enc.encode(['# How these pieces are made', '', 'Each piece comes from a recipe: a shape family, a batch seed, a look, and slider positions (−100 … 0 … +100; 0 = normal).', '',
      '1. **Recipe ID** = SHA-256 of the recipe written canonically (keys sorted). Same recipe → same ID.', `2. **Seed number** = (batch seed × 100 + Mix) × 7919.`, '3. **Random numbers**: Park–Miller, s ← s × 16807 mod 2147483647, r = s ÷ 2147483647; each layer has its own stream (seed + 101 × layer).',
      '4. **Choices**: every setting left at 0 is picked by the next random number and the rules; a set slider wins.', '5. **Slider values**: value = normal + (max − normal) × t (t = position ÷ 100; below 0 towards min).', '6. **Art ID** = SHA-256 of the SVG drawn. Made again from the recipe, it gives the same Art ID.', '',
      'Every piece’s info file shows these steps with its own numbers. Recipe codes (ABD1:…) in the recipe file bring any piece back in ABDCraft.', ''].join('\n')) });
    const nm0 = `${ps}-${n}-${short(listId) || Date.now().toString(36)}`;
    if (OPT.out === 'folder' && window.showDirectoryPicker && !how.noSave) {   // straight into a folder you pick (a new folder inside it, with svg/, png/, jpg/, info/)
      say('Pick where the pack’s folder goes…'); const root = await window.showDirectoryPicker({ mode: 'readwrite', id: 'abd-packs' }), dir = await root.getDirectoryHandle(nm0, { create: true });
      let i = 0; for (const f of files) { const parts = f.name.split('/'); let d = dir; for (const q of parts.slice(0, -1)) d = await d.getDirectoryHandle(q, { create: true });
        const fh = await d.getFileHandle(parts[parts.length - 1], { create: true }), wr = await fh.createWritable(); await wr.write(f.data); await wr.close(); if (++i % 10 === 0) say(`Writing ${i} of ${files.length}…`); }
      return { name: nm0 + '/', files: files.length, mb: files.reduce((a2, f) => a2 + f.data.length, 0) / 1048576 }; }
    say(`Packing ${files.length} files…`); const blob = await zip(files), nm = nm0 + '.zip';
    if (how.noSave) return { name: nm, files: files.length, mb: blob.size / 1048576, blob, list: files.map((f) => [f.name, f.data.length]) };
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nm; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    return { name: nm, files: files.length, mb: blob.size / 1048576, blob }; }

  // ---------------------------------------------------------------- the window
  function open(L) {
    if (!L || !L.length) return; document.querySelector('.abd-pk-bg')?.remove();
    const bg = E('div', { class: 'abd-pk-bg', style: 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9200;display:flex;align-items:center;justify-content:center' });
    const win = E('div', { role: 'dialog', 'aria-label': 'Make pack', style: 'background:#fff;border-radius:10px;width:min(560px,94vw);max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:14px 16px;font:13px system-ui;box-shadow:0 18px 50px rgba(0,0,0,.35)' });
    const row = (...k) => E('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, ...k);
    const chk = (key, l, tip) => E('label', { title: tip, style: 'display:flex;gap:5px;align-items:center;cursor:pointer' }, E('input', { type: 'checkbox', checked: OPT[key] || null, onchange: (e) => { OPT[key] = e.target.checked; keepOpt(); est(); } }), l);
    const sel = (key, l, tip, opts, num) => E('label', { title: tip, style: 'display:flex;gap:5px;align-items:center' }, l, E('select', { onchange: (e) => { OPT[key] = num ? +e.target.value : e.target.value; keepOpt(); est(); } }, ...opts.map(([v, t]) => E('option', { value: v, selected: String(OPT[key]) === String(v) || null }, t))));
    const info = E('div', { style: 'color:#555;font-size:12px;min-height:16px' }), go = E('button', { class: 'btn pri', type: 'button', title: 'Make the ZIP and save it (all made here; nothing is sent anywhere)' }, 'Make pack');
    const est = () => { const per = (OPT.svg ? 0.03 : 0) + (OPT.png ? OPT.px * OPT.px / 4.5e6 : 0) + (OPT.jpg ? OPT.px * OPT.px / 9e6 : 0); info.textContent = `${L.length} piece${L.length === 1 ? '' : 's'} · about ${Math.max(0.1, per * L.length).toFixed(1)} MB${!OPT.svg && !OPT.png && !OPT.jpg ? ' · pick at least one format' : ''}`; go.disabled = !OPT.svg && !OPT.png && !OPT.jpg; };
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    go.onclick = async () => { go.disabled = true; try { const r = await make(L, (s) => { info.textContent = s; }); info.textContent = `✓ ${r.name} · ${r.files} files · ${r.mb.toFixed(1)} MB`; } catch (e) { info.textContent = e.name === 'AbortError' ? 'No folder picked.' : 'The pack failed: ' + e.message; } go.disabled = false; };
    win.append(E('div', { style: 'display:flex;align-items:center;gap:8px' }, E('b', { style: 'font-size:15px' }, '📦 Make pack'), E('span', { style: 'flex:1;color:#666' }, `${L.length} piece${L.length === 1 ? '' : 's'}`)),
      row(E('label', { title: 'The pack’s name: it starts every file name and heads the README', style: 'display:flex;gap:6px;align-items:center;flex:1' }, 'Name', E('input', { type: 'text', value: OPT.name, placeholder: 'e.g. Winter snowflakes', style: 'flex:1;padding:3px 6px', oninput: (e) => { OPT.name = e.target.value; keepOpt(); } }))),
      E('div', { style: 'font-weight:600;color:#374151' }, 'Formats (any mix)'),
      row(chk('svg', 'SVG master', 'The vector master: whole-pixel size, every part a named layer (Inkscape, Illustrator, the ABDCraft editor)'), chk('png', 'PNG (transparent)', 'A picture with a see-through background'), chk('jpg', 'JPG (on white)', 'A picture on white (JPG cannot be see-through)')),
      row(sel('px', 'Size', 'The longer side of each PNG and JPG (the SVG master gets the same size)', [[1000, '1000 px'], [2000, '2000 px'], [2400, '2400 px'], [3000, '3000 px'], [3600, '3600 px'], [4000, '4000 px'], [5000, '5000 px']], 1), sel('dpi', 'DPI', 'Written into the PNG and JPG, for print size', [[150, '150'], [300, '300'], [600, '600']], 1)),
      E('div', { style: 'font-weight:600;color:#374151' }, 'With it'),
      row(chk('md', 'Details (.md) for each', 'One Markdown file per piece: shape, seed, look, settings, layers, Recipe ID, Art ID, recipe'), chk('sheet', 'Preview sheet', 'Every piece on one sheet, SVG and PNG (for the listing photos)'), sel('lab', 'labels', 'What the preview sheet shows under each piece', [['names', 'Names'], ['both', 'Numbers and names'], ['ref', 'Reference (ID, recipe)'], ['numbers', 'Numbers'], ['none', 'None']]), chk('recipes', 'Recipe file', 'The .json recipe file of the whole pack (Recipes › Load brings the pieces back)'), chk('maths', 'Maths in the details', 'Each piece’s .md also shows its maths step by step: Recipe ID, slider values, seed number, random numbers, choices, layers, Art ID')),
      row(sel('out', 'Save as', window.showDirectoryPicker ? 'A ZIP file, or straight into a folder you pick (a new folder with svg/, png/, jpg/ and info/ inside)' : 'A ZIP file (unzip it for the folder: svg/, png/, jpg/, info/). Saving straight into a folder needs this page on https or this computer', [['zip', 'ZIP file'], ...(window.showDirectoryPicker ? [['folder', 'A folder…']] : [])])),
      E('label', { title: 'Written into the README (your terms of use; leave empty for none)', style: 'display:flex;flex-direction:column;align-items:stretch;text-align:left;gap:3px;width:100%' }, 'Licence or notes for the README', E('textarea', { rows: 3, placeholder: 'Your terms of use, shown in README.md', style: 'font:12px system-ui;padding:4px 6px;resize:vertical;width:100%;box-sizing:border-box', oninput: (e) => { OPT.lic = e.target.value; keepOpt(); } }, OPT.lic)),
      E('div', { style: 'color:#6b7280;font-size:11.5px' }, 'Every file also carries its details inside it: the SVG in its title, description and metadata; the PNG in its text fields; the JPG in its comment.'),
      info, E('div', { style: 'display:flex;gap:8px;justify-content:flex-end' }, go, E('button', { class: 'btn', type: 'button', title: 'Close (Esc)', onclick: close }, 'Close')));
    bg.append(win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg); est(); }

  window.ABD_pack = { open, make, zip, pngWith, jpgWith, raster, opt: OPT };
})();
