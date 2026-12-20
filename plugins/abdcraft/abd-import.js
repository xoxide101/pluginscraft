/* ABDCraft – IMPORT ART, many at once: files (SVG, PNG/JPG…, PDF, Illustrator, EPS, ZIP packs, CorelDRAW X4+ page pictures),
   pictures already in this design (My pictures and the built-in ones) and clip art from ClipArtCraft.
   Every one gets a guessed kind (segment strip / corner / design), its anchors and margins (always: ABD_fit.defaults) and an
   information check (line ends, merge readiness, photo or drawing). You review them – change the kind, the corner it is
   drawn for, the name, edit it, set its margins, skip it – and they are saved together as one set of your own
   (★ in the art packs), and, if you tick it, sent to ClipArtCraft with their records too.
   window.ABD_import = { open(seed), add(files) } */
'use strict';
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const E = (t, a, ...c) => { const e = document.createElement(t); Object.entries(a || {}).forEach(([x, v]) => { if (v == null || v === false) return; x.startsWith('on') ? (e[x] = v) : e.setAttribute(x, v); }); c.flat().forEach((y) => y != null && e.append(typeof y === 'string' ? document.createTextNode(y) : y)); return e; };
  const uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const ext = (n) => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  const RASTER = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico'];
  const svgOf = (a) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}">${a.css ? `<style>${a.css}</style>` : ''}${a.body}</svg>`;
  const urlOf = (a) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(a));
  const dataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  async function rasterArt(blob) { const u = await dataUrl(blob), im = new Image(); im.src = u; await im.decode(); const w = im.naturalWidth, h = im.naturalHeight; return { vb: [0, 0, w, h], css: '', body: `<image x="0" y="0" width="${w}" height="${h}" href="${u}"/>`, photo: true }; }
  const F = () => window.ABD_fit;
  // ---------------------------------------------------------------- a file (or a file inside a ZIP) → [{ name, art }]
  async function fromFile(name, blob, depth = 0) {
    const x = ext(name), base = name.split('/').pop().replace(/\.[^.]+$/, '').slice(0, 40) || 'Art', id = uid();
    if (x === 'zip' && depth < 3 && window.ABD_clip) { const out = []; for (const en of await ABD_clip.unzip(await blob.arrayBuffer())) { if (/(^|\/)(__MACOSX|\.)/.test(en.name) || /\/$/.test(en.name)) continue; try { out.push(...(await fromFile(en.name, new Blob([await en.read()]), depth + 1))); } catch (e) { out.push({ name: en.name.split('/').pop(), bad: e.message }); } } return out; }
    if (x === 'svg') return [{ name: base, art: F().svgToArt(await blob.text(), id) }];
    if (RASTER.includes(x)) return [{ name: base, art: await rasterArt(blob) }];
    if (['pdf', 'ai', 'eps', 'ps'].includes(x)) {
      const buf = await blob.arrayBuffer(), head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, 5));
      if (head === '%PDF-') return [{ name: base, art: F().svgToArt(await F().pdfToSvg(new File([buf], name)), id) }];
      const ps = window.ABD_ai && ABD_ai.psText(buf); if (!ps) throw new Error('not a PDF or PostScript file');
      if (!ABD_ai.isAI(ps)) throw new Error('an EPS not in Illustrator’s format (save it as PDF or SVG)');
      const r = ABD_ai.toSvg(ps); if (!r.paths) throw new Error('no shapes in it'); return [{ name: base, art: F().svgToArt(r.svg, id) }];
    }
    if (['cdr', 'cdt', 'ccx'].includes(x)) {   // CorelDRAW X4 and newer carry their pages as pictures (a ZIP inside); older ones wait for the Corel reader
      const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer()); if (!(head[0] === 0x50 && head[1] === 0x4b) || !window.ABD_clip) throw new Error('CorelDRAW older than X4: waiting for the Corel reader');
      const en = await ABD_clip.unzip(await blob.arrayBuffer()), pn = (q) => +((q.name.match(/page(\d+)\.(png|bmp)$/i) || [])[1] || 0);
      let pages = en.filter((q) => /(previews|metadata\/thumbnails)\/page\d+\.(png|bmp)$/i.test(q.name)).sort((a, b) => pn(a) - pn(b)); if (!pages.length) pages = en.filter((q) => /thumbnail\.(png|bmp)$/i.test(q.name)).slice(0, 1);
      if (!pages.length) throw new Error('no page picture inside'); const out = [];
      for (const q of pages) out.push({ name: pages.length > 1 ? `${base} (page ${pn(q)})` : base, art: await rasterArt(new Blob([await q.read()], { type: /bmp$/i.test(q.name) ? 'image/bmp' : 'image/png' })), note: 'Corel page picture (a photo until the Corel reader makes shapes)' });
      return out;
    }
    throw new Error('not a kind of file this reads (.' + x + ')');
  }
  // a picture of this design (built-in or My pictures) → art
  function fromPicture(id) {
    const ic = ICONS[id]; if (!ic) return null;
    if (window.ABD_picEdit && ABD_picEdit.can(id)) { const t = ABD_picEdit.svgText(id); return { name: String(ic[0]).slice(0, 40), art: F().svgToArt(t, uid()) }; }
    const own = S.own && S.own[id]; if (own && own[1]) return { name: String(own[0]).slice(0, 40), url: own[1] };   // a photo: made into art below
    return null;
  }
  // ---------------------------------------------------------------- what kind it looks like
  async function guess(art) {
    const m = await F().defaults({ kind: 'corner', art }), b = m.box, ar = b[2] / b[3];
    if (ar >= 2.4) return { kind: 'seg', why: 'long and narrow: a strip' };
    if (ar <= 1 / 2.4) return { kind: 'seg', tall: true, why: 'tall and narrow: a strip (turned to lie along the top)' };
    // near square: a corner when its ink hugs two edges (an L), else a design
    try { const c = document.createElement('canvas'), N = 64; c.width = c.height = N; const im = new Image(); im.src = urlOf({ ...art, vb: b }); await im.decode(); const g = c.getContext('2d'); g.drawImage(im, 0, 0, N, N);
      const px = g.getImageData(0, 0, N, N).data; let all = 0; const q = { tl: 0, tr: 0, bl: 0, br: 0 };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = px[(y * N + x) * 4 + 3] / 255; if (a < 0.1) continue; all += a; const L = x < N / 3, R = x >= N * 2 / 3, T = y < N / 3, B = y >= N * 2 / 3; if (L || T) q.tl += a; if (R || T) q.tr += a; if (L || B) q.bl += a; if (R || B) q.br += a; }
      const [f, v] = Object.entries(q).sort((a, z) => z[1] - a[1])[0], mid = (() => { let s = 0; for (let y = Math.ceil(N / 3); y < Math.floor(N * 2 / 3); y++) for (let x = Math.ceil(N / 3); x < Math.floor(N * 2 / 3); x++) s += px[(y * N + x) * 4 + 3] / 255; return s; })();
      if (all && v / all > 0.82 && mid / all < 0.12) return { kind: 'corner', for: f, why: 'its ink hugs two edges: a corner (drawn for the ' + ({ tl: 'top-left', tr: 'top-right', bl: 'bottom-left', br: 'bottom-right' })[f] + ')' };
    } catch (e) { /* a design */ }
    return { kind: 'design', why: 'about square, ink all over: a design (a centre piece or a picture)' };
  }
  const turnTall = (art) => { const [x, y, w, h] = art.vb; return { ...art, vb: [0, 0, h, w], body: `<g transform="translate(0 ${w}) rotate(-90) translate(${-x} ${-y})">${art.body}</g>` }; };
  async function prep(it) {   // → the review item: def + its guess
    let art = it.art; if (!art && it.url) art = it.url.startsWith('data:image/svg') ? F().svgToArt(atob(it.url.split(',')[1] || ''), uid()) : await rasterArt(await (await fetch(it.url)).blob());
    const g = await guess(art); if (g.tall) art = turnTall(art);
    const def = { id: uid(), kind: g.kind, name: it.name, imported: true, art: { vb: art.vb, css: art.css || '', body: art.body } };
    Object.assign(def.art, await F().defaults(def)); if (g.kind === 'corner' && g.for) def.art.for = g.for;
    return { def, why: g.why, photo: !!art.photo, note: it.note || '', skip: false };
  }
  function check(R) {   // the information: what's there and what will or won't work
    const d = R.def, L = [];
    if (R.photo) L.push(['warn', 'a photo-type picture: it repeats and sits in place, but its lines can’t merge or be edited as shapes']);
    let rec = null; try { rec = window.ABD_repo ? ABD_repo.record(d) : null; } catch (e) { rec = null; }
    if (rec) { L.push(['ok', `${rec.anchors.length} anchors, ${d.kind === 'seg' ? 'repeat unit' : 'margin box'} set`]);
      if (!R.photo && d.kind === 'corner' && (d.art.for || 'tl') !== 'tl') L.push(['warn', 'drawn for another corner than top-left: it is mirrored into place fine, but its lines don’t merge at the joins yet (that works for top-left corners)']);
      else if (!R.photo && d.kind !== 'design') { const n = rec.ends ? Math.min(rec.ends.a.length, rec.ends.b.length) : 0; L.push(n ? ['ok', `${rec.ends.a.length} line${rec.ends.a.length === 1 ? '' : 's'} reach the start, ${rec.ends.b.length} the end: ready to merge at the joins`] : ['warn', 'no lines reach its ends: it will sit side by side, not merge (✎ Margins can move the ends onto the lines)']); }
      L.push(['ok', R.photo ? `a picture, ${(rec.stats.bytes / 1024).toFixed(1)} KB` : `${rec.stats.paths} shapes, ${(rec.stats.bytes / 1024).toFixed(1)} KB`]); }
    if (d.kind === 'seg') { const u = d.art.u, ar = u ? u[2] / u[3] : 0; if (ar && ar < 1.2) L.push(['warn', 'its repeat unit is short for a strip: each repeat is nearly square']); }
    return L;
  }
  // ---------------------------------------------------------------- the window
  let W = null;
  function open(seed) {
    if (W) { if (seed) W.add(seed); return; }
    const bg = E('div', { style: 'position:fixed;inset:0;z-index:9000;background:rgba(20,24,34,.45);display:flex;align-items:center;justify-content:center' });
    const st = E('style', {}, `.imw{background:#fff;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.35);width:min(1200px,97vw);height:min(800px,95vh);display:flex;flex-direction:column;font:13px system-ui;color:#1d2330}
      .imb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #e3e6ee}.iml{flex:1;overflow:auto;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;align-content:start}
      .imc{border:1px solid #e3e6ee;border-radius:8px;padding:6px;display:flex;flex-direction:column;gap:4px}.imc.skip{opacity:.45}.imc .th{height:110px;background:#fafbfc;border-radius:4px;display:flex;align-items:center;justify-content:center;overflow:hidden}
      .imc .th svg{max-width:100%;max-height:100%}.imc input[type=text]{font:12px system-ui;padding:2px 4px;border:1px solid #cfd5e1;border-radius:4px}.imr{display:flex;gap:4px;align-items:center;flex-wrap:wrap}.imq{font-size:11px;color:#6b7385}
      .imk li{font-size:11px;list-style:none;margin:0}.imk{margin:0;padding:0}.imk .ok::before{content:'✓ ';color:#16a34a}.imk .warn::before{content:'! ';color:#d97706;font-weight:700}.imdrop{outline:3px dashed #7c3aed;outline-offset:-8px}`);
    const win = E('div', { class: 'imw', role: 'dialog', 'aria-label': 'Import art' }), list = E('div', { class: 'iml' }), say = E('span', { class: 'imq', style: 'flex:1' }, 'Add files, a ZIP pack, pictures or clip art. Each one gets a guessed kind, its anchors and margins, and a check.');
    const R = [], setName = E('input', { type: 'text', value: 'Imported ' + new Date().toLocaleDateString(), title: 'The name of the new set (★ in the art packs)', style: 'width:200px' });
    const toCC = E('input', { type: 'checkbox', title: 'Also put each one on ClipArtCraft with its record (needs its key or login)' });
    const close = () => { bg.remove(); removeEventListener('keydown', key, true); W = null; }, key = (e) => { if (e.key === 'Escape' && !document.querySelector('#vdoc')) { e.preventDefault(); e.stopPropagation(); close(); } };
    function thumb(d) { const a = d.art, r = d.kind === 'seg' ? a.u : a.box, u = Math.max(a.vb[2], a.vb[3]) / 120;
      const n = d.kind === 'seg' && r ? 3 : 1, body = n > 1 ? [0, 1, 2].map((i) => `<g transform="translate(${(i - 1) * r[2]} 0)">${a.body}</g>`).join('') : a.body;
      const vb = n > 1 ? [r[0] - r[2], a.vb[1], r[2] * 3, a.vb[3]] : a.vb;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}">${a.css ? `<style>${a.css}</style>` : ''}${body}${r ? `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="none" stroke="${d.kind === 'seg' ? '#0d9488' : '#c2410c'}" stroke-width="${u * 1.2}" stroke-dasharray="${u * 4} ${u * 3}"/>` : ''}</svg>`; }
    function card(it) {
      const d = it.def, c = E('div', { class: 'imc' + (it.skip ? ' skip' : '') }), th = E('div', { class: 'th', title: d.kind === 'seg' ? 'Three repeats; the dashed box is the repeat unit (its top and bottom are the band’s outer and inner edge)' : 'The dashed box is the margin box' });
      th.innerHTML = thumb(d);
      const nm = E('input', { type: 'text', value: d.name, title: 'Its name', style: 'flex:1', oninput: () => { d.name = nm.value.slice(0, 40); } });
      const kd = E('select', { title: 'What it is: guessed (' + it.why + ')' }, ...[['seg', 'Segment strip'], ['corner', 'Corner'], ['design', 'Design'], ['skip', 'Skip (leave out)']].map(([v, l]) => E('option', { value: v }, l)));
      kd.value = it.skip ? 'skip' : d.kind;
      const fr = E('select', { title: 'The corner it is drawn for (the others are mirrored from it)' }, ...[['tl', 'top-left'], ['tr', 'top-right'], ['bl', 'bottom-left'], ['br', 'bottom-right']].map(([v, l]) => E('option', { value: v }, l)));
      fr.value = d.art.for || 'tl'; fr.style.display = d.kind === 'corner' && !it.skip ? '' : 'none';
      kd.onchange = async () => { if (kd.value === 'skip') { it.skip = true; } else { it.skip = false; if (kd.value !== d.kind) { d.kind = kd.value; delete d.art.u; delete d.art.box; delete d.art.for; Object.assign(d.art, await F().defaults(d)); } } redraw(it); };
      fr.onchange = () => { d.art.for = fr.value; redraw(it); };
      const ed = E('button', { class: 'btn', title: 'Edit its shapes in the editor (right-click there for more)', disabled: it.photo || null, onclick: () => ABD_vector.open(d, (art, margins) => { Object.assign(d.art, art); redraw(it); if (margins) mg.onclick(); }) }, '✎ Edit');
      const mg = E('button', { class: 'btn', title: 'Set its margins, repeat unit and anchors (the fitter)', onclick: () => F().open(d, (fit) => { Object.assign(d.art, fit); redraw(it); }) }, '⊞ Margins');
      const ck = E('ul', { class: 'imk' }, ...check(it).map(([k, t]) => E('li', { class: k }, t)));
      c.append(th, E('div', { class: 'imr' }, nm), E('div', { class: 'imr' }, kd, fr, ed, mg), E('div', { class: 'imq', title: 'Why it was guessed this way' }, 'Guess: ' + it.why + (it.note ? ' · ' + it.note : '')), ck);
      return c;
    }
    function redraw(it) { const i = R.indexOf(it), old = list.children[i]; if (old) old.replaceWith(card(it)); count(); }
    function count() { const n = R.filter((x) => !x.skip).length, k = (q) => R.filter((x) => !x.skip && x.def.kind === q).length; say.textContent = R.length ? `${n} to keep: ${k('seg')} strip${k('seg') === 1 ? '' : 's'}, ${k('corner')} corner${k('corner') === 1 ? '' : 's'}, ${k('design')} design${k('design') === 1 ? '' : 's'}${R.length > n ? `, ${R.length - n} skipped` : ''}.` : say.textContent; }
    async function add(items) {   // [{name, art|url}] or File[]
      const bad = []; let n = 0;
      for (const x of items) {
        let got = [];
        try { got = x instanceof Blob ? await fromFile(x.name, x) : [x]; } catch (e) { bad.push(`${x.name}: ${e.message}`); continue; }
        for (const g of got) { if (g.bad) { bad.push(`${g.name}: ${g.bad}`); continue; } say.textContent = `Reading ${g.name}… (${++n})`;
          try { const it = await prep(g); R.push(it); list.append(card(it)); } catch (e) { bad.push(`${g.name}: ${e.message}`); } }
      }
      count(); if (bad.length) say.textContent += `  ✗ ${bad.length} not read: ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? '…' : ''}`;
    }
    const pick = () => { const i = E('input', { type: 'file', multiple: true, accept: '.svg,.png,.jpg,.jpeg,.gif,.webp,.avif,.bmp,.pdf,.ai,.eps,.ps,.zip,.cdr,.cdt,.ccx,image/*' }); i.id = 'abdImportArt'; i.style.display = 'none'; document.getElementById('abdImportArt')?.remove(); document.body.append(i); i.onchange = () => { const f = [...i.files]; i.remove(); if (f.length) add(f); }; i.click(); };
    // pictures of this design: My pictures (and any built-in one by name)
    function pics() {
      const mine = Object.keys(S.own || {}).filter((id) => ICONS[id]); const box = E('div', { style: 'position:absolute;z-index:2;background:#fff;border:1px solid #cfd5e1;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);padding:8px;width:420px;max-height:360px;overflow:auto;display:grid;grid-template-columns:repeat(5,1fr);gap:4px' });
      const sel = new Set(), q = E('input', { type: 'search', placeholder: 'Find a built-in picture: rose, star…', style: 'grid-column:1/-1;font:12px system-ui;padding:3px' });
      const tiles = E('div', { style: 'display:contents' });
      const show = () => { tiles.innerHTML = ''; const w = q.value.trim().toLowerCase(), ids = w ? Object.keys(ICONS).filter((id) => String(ICONS[id][0]).toLowerCase().includes(w)).slice(0, 60) : mine;
        if (!ids.length) tiles.append(E('div', { class: 'imq', style: 'grid-column:1/-1' }, w ? 'None by that name.' : 'No pictures of your own in this design yet: type to find a built-in one.'));
        ids.forEach((id) => { const t = E('button', { class: 'btn', title: ICONS[id][0], style: 'height:64px;padding:2px' }); t.innerHTML = `<svg viewBox="0 0 24 24" width="40" height="40">${ICONS[id][1]}</svg>`; if (sel.has(id)) t.style.outline = '2px solid #7c3aed';
          t.onclick = () => { sel.has(id) ? sel.delete(id) : sel.add(id); t.style.outline = sel.has(id) ? '2px solid #7c3aed' : ''; }; tiles.append(t); }); };
      q.oninput = show; show();
      const go = E('button', { class: 'btn', style: 'grid-column:1/-1', onclick: () => { box.remove(); add([...sel].map(fromPicture).filter(Boolean)); } }, 'Bring in the picked ones');
      box.append(q, tiles, go); return box;
    }
    // clip art on ClipArtCraft (any item; the ones ABDCraft sent keep their records: those come in through ⇅ ClipArtCraft)
    function clips() {
      const box = E('div', { style: 'position:absolute;z-index:2;background:#fff;border:1px solid #cfd5e1;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);padding:8px;width:520px;max-height:420px;overflow:auto;display:grid;grid-template-columns:repeat(5,1fr);gap:4px' });
      const sel = new Map(), q = E('input', { type: 'search', placeholder: 'Search ClipArtCraft: border, corner, flourish… (Enter)', style: 'grid-column:1/-1;font:12px system-ui;padding:3px' }), tiles = E('div', { style: 'display:contents' }), info = E('div', { class: 'imq', style: 'grid-column:1/-1' }, '');
      const find = async () => { tiles.innerHTML = ''; info.textContent = 'Looking…';
        try { const s = await ABD_repo.server(), r = await fetch(`${s.url}/api/items?q=${encodeURIComponent(q.value.trim())}&limit=60`), j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
          info.textContent = `${j.total} found${j.total > 60 ? ' (the first 60)' : ''}. Click to pick.`;
          j.items.forEach((it) => { const L = it.links || {}, src = L.thumb || L.png || L.svg; if (!src) return; const t = E('button', { class: 'btn', title: it.name, style: 'height:72px;padding:2px' }, E('img', { src, alt: '', style: 'max-width:100%;max-height:64px' }));
            t.onclick = () => { sel.has(it.id) ? sel.delete(it.id) : sel.set(it.id, it); t.style.outline = sel.has(it.id) ? '2px solid #7c3aed' : ''; }; tiles.append(t); });
        } catch (e) { info.textContent = 'ClipArtCraft: ' + e.message; } };
      q.onkeydown = (e) => { if (e.key === 'Enter') find(); };
      const go = E('button', { class: 'btn', style: 'grid-column:1/-1', onclick: async () => { box.remove(); const L = [];
        for (const it of sel.values()) { const u = it.links.svg || it.links.png; try { const b = await (await fetch(u)).blob(); L.push(...(await fromFile(it.name + (it.links.svg ? '.svg' : '.png'), b)).map((g) => ({ ...g, name: String(it.name).slice(0, 40), note: 'from ClipArtCraft' }))); } catch (e) { /* skipped */ } }
        add(L); } }, 'Bring in the picked ones');
      box.append(q, info, tiles, go); setTimeout(() => { q.focus(); find(); }); return box;
    }
    const pop = (b, f) => { const old = win.querySelector('.impop'); if (old) { old.remove(); if (old.dataset.k === b.textContent) return; } const p = f(); p.classList.add('impop'); p.dataset.k = b.textContent; const r = b.getBoundingClientRect(), wr = win.getBoundingClientRect(); p.style.left = (r.left - wr.left) + 'px'; p.style.top = (r.bottom - wr.top + 4) + 'px'; win.append(p); };
    const save = E('button', { class: 'btn', style: 'background:#7c3aed;color:#fff;border-color:#7c3aed', title: 'Save every kept one as one set of your own (★ in the art packs)', onclick: async () => {
      const keep = R.filter((x) => !x.skip); if (!keep.length) { say.textContent = 'Nothing to save: add some art first.'; return; }
      const items = keep.map((x, i) => { const a = x.def.art; return { id: 'p' + (i + 1), n: x.def.name || 'Art ' + (i + 1), cat: x.def.kind, vb: a.vb, box: a.box || a.vb, css: a.css, body: a.body, unit: a.u, for: a.for, ...(a.mz ? { mz: a.mz } : {}) }; });
      const p = await ABD_packs.saveSet({ id: 'set' + Date.now().toString(36), name: setName.value.trim() || 'Imported', src: 'Import', made: new Date().toISOString(), items });
      let sent = 0, why = '';
      if (toCC.checked && window.ABD_repo) { const P = await ABD_packs.load(p.id); for (const d of P.defs || []) { try { say.textContent = `Sending ${d.name} to ClipArtCraft…`; await ABD_repo.send(d); sent++; } catch (e) { why = e.message; break; } } }
      if (typeof refresh === 'function') refresh();
      say.textContent = `Saved ${items.length} as the set “${p.name}” (★ in the art packs)${toCC.checked ? `; ${sent} sent to ClipArtCraft${why ? ' (stopped: ' + why + ')' : ''}` : ''}.`;
      if (!why) setTimeout(close, 1600); } }, '✓ Save as a set');
    const b1 = E('button', { class: 'btn', title: 'Files: SVG, PNG, JPG…, PDF, Illustrator (.ai), EPS, ZIP packs (every art inside), CorelDRAW X4 and newer (their page pictures)', onclick: pick }, '📂 Files or ZIP…');
    const b2 = E('button', { class: 'btn', title: 'Pictures of this design (My pictures) or built-in ones', onclick: (e) => pop(e.currentTarget, pics) }, '🖼 Pictures…');
    const b3 = E('button', { class: 'btn', title: 'Clip art from ClipArtCraft (the shared library)', onclick: (e) => pop(e.currentTarget, clips) }, '☁ ClipArtCraft…');
    win.append(E('div', { class: 'imb' }, E('b', {}, 'Import art'), b1, b2, b3, E('span', { style: 'flex:1' }), E('label', { class: 'imq', title: 'The new set’s name' }, 'Set ', setName), E('label', { class: 'imq', title: toCC.title, style: 'display:flex;gap:3px;align-items:center' }, toCC, 'also to ClipArtCraft'), save, E('button', { class: 'btn', title: 'Close (Esc); nothing is saved', onclick: close }, 'Close')),
      E('div', { class: 'imb', style: 'border:0;padding:4px 12px' }, say), list);
    win.ondragover = (e) => { e.preventDefault(); win.classList.add('imdrop'); }; win.ondragleave = () => win.classList.remove('imdrop');
    win.ondrop = (e) => { e.preventDefault(); win.classList.remove('imdrop'); const f = [...(e.dataTransfer.files || [])]; if (f.length) add(f); };
    bg.append(st, win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg);
    W = { add, R, close }; if (seed) add(seed);
  }
  if (window.ABD && ABD.addCmd) {
    ABD.addCmd('art.import', { l: 'Import art', i: 'dopen', tip: 'Bring in many arts at once (files, ZIP packs, Corel, your pictures, ClipArtCraft): each gets its kind, anchors, margins and a check; save them as one set', run: () => open() });
    if (ABD.addMenuItem) ABD.addMenuItem('Insert', 'art.import');
    if (ABD.addGroup) try { ABD.addGroup('pieces', 'Import', ['art.import']); } catch (e) { /* no Segments ribbon */ }
  }
  window.ABD_import = { open, add: (f) => open(f), fromPicture };
})();
