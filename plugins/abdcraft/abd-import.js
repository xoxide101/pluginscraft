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
  const DEF = (d) => F().defaults(d.kind === 'clip' ? { ...d, kind: 'design' } : d);   // clip art is measured like a design
  const urlOf = (a) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(a));
  const dataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  async function rasterArt(blob) { const u = await dataUrl(blob), im = new Image(); im.src = u; await im.decode(); const w = im.naturalWidth, h = im.naturalHeight; return { vb: [0, 0, w, h], css: '', body: `<image x="0" y="0" width="${w}" height="${h}" href="${u}"/>`, photo: true }; }
  const F = () => window.ABD_fit;
  // ---------------------------------------------------------------- a file (or a file inside a ZIP) → [{ name, art }]
  async function fromFile(name, blob, depth = 0) {
    const x = ext(name), base = name.split('/').pop().replace(/\.[^.]+$/, '').slice(0, 40) || 'Art', id = uid();
    if (x === 'zip' && depth < 3 && window.ABD_clip) { const out = []; const col = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }); for (const en of (await ABD_clip.unzip(await blob.arrayBuffer())).sort((p, q) => col.compare(p.name, q.name))) { if (/(^|\/)(__MACOSX|\.)/.test(en.name) || /\/$/.test(en.name)) continue; try { out.push(...(await fromFile(en.name, new Blob([await en.read()]), depth + 1))); } catch (e) { out.push({ name: en.name.split('/').pop(), bad: e.message }); } } return out; }
    if (x === 'svg') return [{ name: base, fmt: 0, art: F().svgToArt(await blob.text(), id) }];
    if (RASTER.includes(x)) return [{ name: base, fmt: x === 'png' || x === 'webp' ? 2 : 3, art: await rasterArt(blob) }];
    if (['pdf', 'ai', 'eps', 'ps'].includes(x)) {
      const buf = await blob.arrayBuffer(), head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, 5));
      if (head === '%PDF-') { const n = await F().pdfPages(new File([buf], name)), out = [];   // every page (up to 40) comes in, no questions
        for (let p = 1; p <= Math.min(n, 40); p++) out.push({ name: n > 1 ? `${base} (page ${p})` : base, fmt: 1, art: F().svgToArt(await F().pdfToSvg(new File([buf], name), p), uid()) }); return out; }
      const ps = window.ABD_ai && ABD_ai.psText(buf); if (!ps) throw new Error('not a PDF or PostScript file');
      if (!ABD_ai.isAI(ps)) throw new Error('an EPS not in Illustrator’s format (save it as PDF or SVG)');
      const r = ABD_ai.toSvg(ps); if (!r.paths) throw new Error('no shapes in it'); return [{ name: base, fmt: 1, art: F().svgToArt(r.svg, id) }];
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
    // near square: a corner leaves the corner opposite it empty; a frame has ink in all four corners and an empty middle; else a design
    try { const c = document.createElement('canvas'), N = 60; c.width = c.height = N; const im = new Image(); im.src = urlOf({ ...art, vb: b }); await im.decode(); const g = c.getContext('2d'); g.drawImage(im, 0, 0, N, N);
      const px = g.getImageData(0, 0, N, N).data, T = N / 3; let all = 0, inner = 0; const q = { tl: 0, tr: 0, bl: 0, br: 0 }, L = { tl: 0, tr: 0, bl: 0, br: 0 };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, a = px[o + 3] / 255; if (a < 0.1 || Math.min(px[o], px[o + 1], px[o + 2]) > 238) continue; all += a;
        const l = x < T, r = x >= N - T, t = y < T, bo = y >= N - T; if (l && t) q.tl += a; if (r && t) q.tr += a; if (l && bo) q.bl += a; if (r && bo) q.br += a;
        if (l || t) L.tl += a; if (r || t) L.tr += a; if (l || bo) L.bl += a; if (r || bo) L.br += a; if (x >= N / 4 && x < N * 3 / 4 && y >= N / 4 && y < N * 3 / 4) inner += a; }
      if (!all) throw 0; const opp = { tl: 'br', tr: 'bl', bl: 'tr', br: 'tl' };
      const f = Object.keys(L).sort((a, z) => L[z] - L[a])[0];   // the corner whose two edges hold the most ink
      if (q[opp[f]] / all < 0.035 && L[f] / all > 0.6) return { kind: 'corner', for: f, why: 'its ink runs along two edges and leaves the opposite corner empty: a corner (drawn for the ' + NMF[f] + ')' };
      if (Math.min(q.tl, q.tr, q.bl, q.br) / all > 0.04 && inner / all < 0.06) return { kind: 'design', frame: true, why: 'a whole frame (ink in all four corners, empty middle): keep it as a design, or ✎ Edit › right-click › Crop to this, to cut out its corner and a strip' };
    } catch (e) { /* a design */ }
    return { kind: 'clip', why: 'not a strip, corner or frame: plain clip art (a picture to place). Pick Design if it is a centre piece for a border' };
  }
  const turnTall = (art) => { const [x, y, w, h] = art.vb; return { ...art, vb: [0, 0, h, w], body: `<g transform="translate(0 ${w}) rotate(-90) translate(${-x} ${-y})">${art.body}</g>` }; };
  // ---------------------------------------------------------------- MASTER FORMAT = SVG: pictures are traced (kept only when the trace matches)
  let RT = null; const rtLoad = () => RT || (RT = new Promise((ok, no) => { if (window.CRAFT_RASTERTRACE) return ok(); const s = document.createElement('script'); s.src = 'lib/craft-rastertrace.js'; s.onload = ok; s.onerror = () => { RT = null; no(new Error('the tracer is missing (lib/craft-rastertrace.js)')); }; document.head.append(s); }));
  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('the picture could not be read')); i.src = src; });
  const pixelsOf = (im, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h); };
  // as ClipArtCraft: the SVG drawn at the picture's size must look like it (mean colour difference ≤ 10, ≤ 4 % of pixels badly wrong)
  async function svgMatch(svg, ref, grey) {
    const w = ref.width, h = ref.height, b = pixelsOf(await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), w, h).data, a = ref.data; let s = 0, n = 0, bad = 0, G = 255;
    if (grey) G = 128; else for (let k = 3; k < a.length; k += 4) if (a[k] < 250) { G = 128; break; }   // an opaque picture is compared on white paper (its background is dropped in the trace)
    for (let k = 0; k < a.length; k += 4) { const aa = a[k + 3] / 255, ba = b[k + 3] / 255; if (aa < 0.05 && ba < 0.05) continue; let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(a[k + c] * aa + G * (1 - aa) - (b[k + c] * ba + G * (1 - ba))); d /= 3; s += d; n++; if (d > 48) bad++; }
    const mean = n ? s / n : 0, wrong = n ? (100 * bad) / n : 0; return { mean: Math.round(mean * 10) / 10, wrong: Math.round(wrong * 10) / 10, ok: mean <= 10 && wrong <= 4 };
  }
  const hrefOf = (art) => (art.body.match(/href="([^"]+)"/) || [])[1];
  // a small picture is scaled up first (doubling steps, high-quality smoothing) so the tracer has edges to follow
  function upscaled(im, W, H, side = 1200) { let c = document.createElement('canvas'), w = W, h = H; c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0);
    while (Math.max(w, h) < side) { const k = Math.min(2, side / Math.max(w, h)), n = document.createElement('canvas'); n.width = Math.round(w * k); n.height = Math.round(h * k); const g = n.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height); c = n; w = n.width; h = n.height; }
    return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h); }
  const ALL = ['icon', 'balanced', 'pixelExact', 'detail', 'maxDetail', 'lineArt', 'print', 'web', 'monoBlack', 'monoWhite', 'laser', 'vinyl'];
  // hd: a photo or detailed picture: the most detailed settings at up to 3000 px, and the CLOSEST match wins (not the first good one); no size limit
  async function traceArt(art, force, onStep, hd) {
    await rtLoad(); const im = await loadImg(hrefOf(art)), W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, (hd ? 3000 : 2048) / Math.max(W, H)), ref = pixelsOf(im, Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k)));
    const small = Math.max(W, H) < 1000, src = small ? upscaled(im, W, H, hd ? 2400 : 1200) : ref;
    // big pictures: the usual settings, first match wins. Small ones: scaled up, then every setting both ways, the closest match wins
    const tries = hd ? [['maxDetail', 'edges'], ['pixelExact', 'edges'], ['detail', 'edges'], ['maxDetail', '']] : small ? ALL.flatMap((p) => [[p, 'edges'], [p, '']]) : [['icon', 'edges'], ['balanced', 'edges'], ['pixelExact', 'edges'], ['icon', ''], ['balanced', '']];
    const most = hd ? Infinity : Math.max(160000, src.width * src.height * 10); let best = null, bestSvg = null, win = null, n = 0;
    for (const [profile, tr] of tries) {
      n++; if (onStep && (small || hd)) onStep(n, tries.length); await new Promise((r) => setTimeout(r));
      let svg; try { svg = CRAFT_RASTERTRACE.traceImage(src, { profile, settings: { transparent: tr, ...(small ? { upscale: 1 } : {}) } }).svg; } catch (e) { continue; } if (svg.length > most) continue;
      const m = await svgMatch(svg, ref, !tr), score = m.mean + m.wrong * 2; m.profile = profile + (tr ? '' : ' (background kept)');
      if (hd) { if (!win || score < win.score) win = { svg, m, score }; if (!best || score < best.score) { best = { ...m, score }; bestSvg = svg; } continue; }
      if (m.ok && small && m.mean < 3 && m.wrong < 1.5) return { art: F().svgToArt(svg, uid()), match: m, profile: m.profile, px: Math.max(W, H), up: small, tried: n };   // as good as it gets
      if (m.ok) { if (!small) return { art: F().svgToArt(svg, uid()), match: m, profile, px: Math.max(W, H) }; if (!win || score < win.score) win = { svg, m, score }; }
      if (!best || score < best.score) { best = { ...m, score }; bestSvg = svg; }
    }
    if (win) return { art: F().svgToArt(win.svg, uid()), match: win.m, profile: win.m.profile, px: Math.max(W, H), up: small, tried: tries.length };
    return force && bestSvg ? { art: F().svgToArt(bestSvg, uid()), match: best, forced: true, px: Math.max(W, H), up: small } : { art: null, match: best, px: Math.max(W, H), up: small, tried: tries.length };
  }
  // ---------------------------------------------------------------- SLICE AND DICE: a sheet of separate pieces → one art each
  async function piecesOf(art) {   // boxes (art units) of the separate pieces; near-white counts as empty on pictures
    const N = 400, [vx, vy, vw, vh] = art.vb, k = N / Math.max(vw, vh), w = Math.max(8, Math.round(vw * k)), h = Math.max(8, Math.round(vh * k));
    const px = pixelsOf(await loadImg(urlOf(art)), w, h).data, ink = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const a = px[i * 4 + 3]; if (a < 26) continue; if (Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 238) continue; ink[i] = 1; }
    const lab = new Int32Array(w * h).fill(-1), B = [];
    for (let i = 0; i < w * h; i++) { if (!ink[i] || lab[i] >= 0) continue; const b = [w, h, -1, -1, 0], st = [i]; lab[i] = B.length;
      while (st.length) { const j = st.pop(), x = j % w, y = (j / w) | 0; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); b[4]++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (ink[q] && lab[q] < 0) { lab[q] = B.length; st.push(q); } } }
      B.push(b); }
    // join pieces closer than the gap (a dot by its corner, the letters of a word), then drop specks
    const gap = Math.max(w, h) * 0.012; let L = B.map((b) => b.slice()), moved = true;
    while (moved) { moved = false; for (let i = 0; i < L.length && !moved; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j];
      if (a[0] - gap <= b[2] && b[0] - gap <= a[2] && a[1] - gap <= b[3] && b[1] - gap <= a[3]) { L[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3]), a[4] + b[4]]; L.splice(j, 1); moved = true; break; } } }
    const total = L.reduce((t, b) => t + b[4], 0); L = L.filter((b) => b[4] > total * 0.004 && (b[2] - b[0]) * (b[3] - b[1]) > w * h * 0.002);
    L.sort((a, b) => (Math.abs(a[1] - b[1]) > h * 0.05 ? a[1] - b[1] : a[0] - b[0]));   // reading order
    const pad = 1.5; return L.map((b) => [vx + (b[0] - pad) / k, vy + (b[1] - pad) / k, (b[2] - b[0] + 1 + 2 * pad) / k, (b[3] - b[1] + 1 + 2 * pad) / k].map((v) => Math.round(v * 100) / 100));
  }
  const DEFS = 'defs,linearGradient,radialGradient,clipPath,mask,pattern,symbol,marker,filter,style';
  const KEEP = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'font-family', 'font-size', 'font-weight', 'font-style'];
  function cutVector(art, boxes) {   // every shape goes to the piece its middle is in; its place (all transforms) and its look come with it
    const host = E('div', { style: 'position:fixed;left:-99999px;top:0;width:800px;height:800px;visibility:hidden' }); host.innerHTML = svgOf(art); document.body.append(host);
    const sv = host.firstElementChild; sv.setAttribute('width', 800); sv.setAttribute('height', 800);
    const defs = [...sv.querySelectorAll(DEFS)].filter((d) => !d.parentElement.closest(DEFS)).map((d) => d.outerHTML).join(''), root = sv.getScreenCTM().inverse(), out = boxes.map(() => []);
    const leaves = [...sv.querySelectorAll('path,polygon,polyline,rect,circle,ellipse,line,text,image,use')].filter((e) => !e.closest(DEFS));
    for (const el of leaves) { let bb; try { bb = el.getBBox(); } catch (e) { continue; } const m = root.multiply(el.getScreenCTM()), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2, X = m.a * cx + m.c * cy + m.e, Y = m.b * cx + m.d * cy + m.f;
      const i = boxes.findIndex((b) => X >= b[0] && X <= b[0] + b[2] && Y >= b[1] && Y <= b[1] + b[3]); if (i < 0) continue;
      const cs = getComputedStyle(el), st = KEEP.map((p) => { const v = cs.getPropertyValue(p); return v ? `${p}:${v.replace(/"/g, "'")}` : ''; }).filter(Boolean).join(';'), c = el.cloneNode(true); c.removeAttribute('transform');
      out[i].push(`<g transform="matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => Math.round(v * 1e4) / 1e4).join(' ')})" style="${st}">${c.outerHTML.replace(/ xmlns="[^"]*"/g, '')}</g>`); }
    host.remove(); return boxes.map((b, i) => ({ vb: b, css: art.css || '', body: defs + out[i].join('') }));
  }
  async function cutPicture(art, boxes) {   // pixels at full resolution
    const im = await loadImg(hrefOf(art)), sx = im.naturalWidth / art.vb[2], sy = im.naturalHeight / art.vb[3];
    return Promise.all(boxes.map(async (b) => { const x = Math.max(0, Math.floor((b[0] - art.vb[0]) * sx)), y = Math.max(0, Math.floor((b[1] - art.vb[1]) * sy)), w = Math.min(im.naturalWidth - x, Math.ceil(b[2] * sx)), h = Math.min(im.naturalHeight - y, Math.ceil(b[3] * sy));
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return { vb: [0, 0, w, h], css: '', body: `<image x="0" y="0" width="${w}" height="${h}" href="${c.toDataURL('image/png')}"/>`, photo: true }; }));
  }
  // ---------------------------------------------------------------- ONE WAY ROUND: every corner turned to a top-left corner
  const TURN = { tl: 0, bl: 90, br: 180, tr: -90 }, NMF = { tl: 'top-left', tr: 'top-right', bl: 'bottom-left', br: 'bottom-right' };
  function turnTo(art, from) {   // turned (not mirrored: writing stays readable) so its corner sits at the top left
    if (!from || from === 'tl') return art; const [x, y, w, h] = art.vb, r = TURN[from];
    const t = r === 90 ? `translate(${h} 0) rotate(90)` : r === -90 ? `translate(0 ${w}) rotate(-90)` : `translate(${w} ${h}) rotate(180)`;
    return { ...art, vb: r === 180 ? [0, 0, w, h] : [0, 0, h, w], body: `<g transform="${t} translate(${-x} ${-y})">${art.body}</g>` };
  }
  // ---------------------------------------------------------------- an item → review items (several when it is a sheet)
  async function source(it) { let art = it.art; if (!art && it.url) art = it.url.startsWith('data:image/svg') ? F().svgToArt(new TextDecoder().decode(Uint8Array.from(atob(it.url.split(',')[1] || ''), (c) => c.charCodeAt(0))), uid()) : await rasterArt(await (await fetch(it.url)).blob()); return art; }
  async function prepAll(it, opt = {}) {
    const art = await source(it); let boxes = [];
    if (opt.split !== false) { try { boxes = await piecesOf(art); } catch (e) { boxes = []; } }
    if (boxes.length >= 2) {
      const parts = art.photo ? await cutPicture(art, boxes) : cutVector(art, boxes), empty = (q) => !q.photo && !/<(path|polygon|polyline|rect|circle|ellipse|line|text|image|use)\b/.test(q.body.replace(/<defs[\s\S]*?<\/defs>/g, ''));
      if (parts.some(empty)) return [await prepOne(it, art, { n: 0 })];   // its shapes can’t be told apart (one compound shape across pieces, or white only): kept whole
      const sheet = { id: uid(), it, n: parts.length }, out = [];
      for (let i = 0; i < parts.length; i++) { if (!parts[i].photo && !parts[i].body.replace(/<defs[\s\S]*?<\/defs>/g, '').trim()) continue; out.push(await prepOne({ name: `${it.name} ${i + 1}`, note: it.note }, parts[i], { sheet, i, onStep: opt.onStep })); }
      if (out.length) return out;
    }
    return [await prepOne(it, art, { n: boxes.length, onStep: opt.onStep })];
  }
  async function prepOne(it, art, x = {}) {
    let traced = null, kept = '', lowres = 0;
    if (art.photo) { try { const t = await traceArt(art, x.force, x.onStep); if (t.px < 1000) lowres = t.px; if (t.art) { traced = t; art = t.art; } else kept = t.match ? `the trace was off by ${t.match.mean} (colour) and ${t.match.wrong} % (pixels)` : 'no trace'; } catch (e) { kept = e.message; } }
    const raw = art, g = await guess(art); let a = g.tall ? turnTall(art) : art, from = g.kind === 'corner' ? g.for || 'tl' : null;
    if (from && from !== 'tl') a = turnTo(a, from);
    const def = { id: uid(), kind: g.kind, name: it.name, imported: true, art: { vb: a.vb, css: a.css || '', body: a.body } };
    Object.assign(def.art, await DEF(def)); if (def.kind === 'corner') def.art.for = 'tl';
    const rank = art.photo ? 9 : traced ? 5 : it.fmt != null ? it.fmt : 1;   // vector from SVG first, then PDF/AI, then a trace, a picture last
    return { def, raw, from, why: g.why, photo: !!art.photo, traced, kept, lowres, note: it.note || '', skip: false, sheet: x.sheet, piece: x.i, pieces: x.n || 0, src: it, rank, fp: await printOf(def) };
  }
  // a small print of how it looks (its ink, 20 × 20, after turning): the same art in two files under two names is found by it
  async function printOf(d) { try { const a = d.art, r = d.kind === 'seg' ? a.u : a.box, N = 20, im = await loadImg(urlOf({ ...a, vb: r || a.vb })), p = pixelsOf(im, N, N).data, o = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) o[i] = (p[i * 4 + 3] / 255) * Math.max(0.15, 1 - (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 765) * (Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) > 238 ? 0 : 1); const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) { t += o[Y * N + X]; n++; } } b[y * N + x] = t / n; } const col = new Float32Array(N * N * 3); for (let i = 0; i < N * N; i++) { const al = p[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) col[i * 3 + k] = p[i * 4 + k] * al + 255 * (1 - al); } return { o: b, col, ar: r ? r[2] / r[3] : 1 }; } catch (e) { return null; } }
  const same = (a, b) => { if (!a || !b || Math.abs(Math.log(a.ar / b.ar)) > 0.08) return false; let d = 0, t = 0; for (let i = 0; i < a.o.length; i++) { d += Math.abs(a.o[i] - b.o[i]); t += Math.max(a.o[i], b.o[i]); } if (!(t > 0 && d / t < 0.22)) return false; let c = 0; const n = a.col.length / 3; for (let i = 0; i < n; i++) if ((Math.abs(a.col[i * 3] - b.col[i * 3]) + Math.abs(a.col[i * 3 + 1] - b.col[i * 3 + 1]) + Math.abs(a.col[i * 3 + 2] - b.col[i * 3 + 2])) / 3 > 30) c++; return c / n < 0.15; };   // same shapes and the same colours (another colourway is its own art)
  async function prep(it) { return (await prepAll(it, { split: false }))[0]; }
  function check(R) {   // the information: what's there and what will or won't work
    const d = R.def, L = [];
    if (R.traced && R.traced.forced) L.push(['warn', `traced to SVG by hand (the closest trace: colour off by ${R.traced.match.mean}, ${R.traced.match.wrong} % of pixels): check it`]);
    else if (R.traced) L.push(['ok', `traced to SVG${R.traced.up ? `, scaled up first, best of ${R.traced.tried} settings: ${R.traced.match.profile}` : ''} (matches the picture: colour off by ${R.traced.match.mean}, ${R.traced.match.wrong} % of pixels)`]);
    if (R.lowres) L.push(['warn', `low resolution source (${R.lowres} px on its long side): find a bigger or vector copy for best quality`]);
    if (R.photo) L.push(['warn', `kept as a picture at full resolution, not SVG: ${R.kept || 'it could not be traced'}. Its lines can’t merge or be edited as shapes`]);
    if (R.from && R.from !== 'tl') L.push(['ok', `turned to a top-left corner (it was drawn for the ${NMF[R.from]})`]);
    let rec = null; try { rec = window.ABD_repo ? ABD_repo.record(d) : null; } catch (e) { rec = null; }
    if (d.kind === 'clip') L.push(['ok', 'clip art: saved to My pictures (to place on the page or flow along the border), not into the border set' + (window.CraftClipartPicker ? '; with “also to ClipArtCraft” it goes to the clip-art library too' : '')]);
    if (rec && d.kind !== 'clip') { L.push(['ok', `${rec.anchors.length} anchors, ${d.kind === 'seg' ? 'repeat unit' : 'margin box'} set`]);
      if (!R.photo && d.kind === 'corner' && (d.art.for || 'tl') !== 'tl') L.push(['warn', 'drawn for another corner than top-left: it is mirrored into place fine, but its lines don’t merge at the joins yet (that works for top-left corners)']);
      else if (!R.photo && d.kind !== 'design' && d.kind !== 'clip') { const n = rec.ends ? Math.min(rec.ends.a.length, rec.ends.b.length) : 0; L.push(n ? ['ok', `${rec.ends.a.length} line${rec.ends.a.length === 1 ? '' : 's'} reach the start, ${rec.ends.b.length} the end: ready to merge at the joins`] : ['warn', 'no lines reach its ends: it will sit side by side, not merge (✎ Margins can move the ends onto the lines)']); }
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
      .imb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #e3e6ee}.iml .imc.wide{grid-column:span 2}.iml{flex:1;overflow:auto;padding:10px;display:grid;grid-auto-flow:row dense;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;align-content:start}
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
      const d = it.def, c = E('div', { class: 'imc' + (it.skip ? ' skip' : '') + (d.kind === 'seg' ? ' wide' : '') }), th = E('div', { class: 'th', title: d.kind === 'seg' ? 'Three repeats; the dashed box is the repeat unit (its top and bottom are the band’s outer and inner edge)' : 'The dashed box is the margin box' });
      th.innerHTML = thumb(d);
      const nm = E('input', { type: 'text', value: d.name, title: 'Its name', style: 'flex:1', oninput: () => { d.name = nm.value.slice(0, 40); } });
      const kd = E('select', { title: 'What it is: guessed (' + it.why + ')' }, ...[['seg', 'Segment strip'], ['corner', 'Corner'], ['design', 'Design (centre piece)'], ['clip', 'Clip art (not border art)'], ['skip', 'Skip (leave out)']].map(([v, l]) => E('option', { value: v }, l)));
      kd.value = it.skip ? 'skip' : d.kind;
      const fr = E('select', { title: 'The corner it was drawn for: it is turned to a top-left corner (all corners one way round, for symmetry and scanning)' }, ...[['tl', 'drawn top-left'], ['tr', 'drawn top-right'], ['bl', 'drawn bottom-left'], ['br', 'drawn bottom-right']].map(([v, l]) => E('option', { value: v }, l)));
      fr.value = it.from || 'tl'; fr.style.display = d.kind === 'corner' && !it.skip ? '' : 'none';
      kd.onchange = async () => { if (kd.value === 'skip') { it.skip = true; } else { it.skip = false; if (kd.value !== d.kind) { d.kind = kd.value; delete d.art.u; delete d.art.box; delete d.art.for; Object.assign(d.art, await DEF(d)); } } redraw(it); };
      fr.onchange = async () => { it.from = fr.value; const a = turnTo(it.raw, it.from); d.art = { vb: a.vb, css: a.css || '', body: a.body }; Object.assign(d.art, await DEF(d)); d.art.for = 'tl'; redraw(it); };
      const ed = E('button', { class: 'btn', title: 'Edit its shapes in the editor (right-click there for more)', disabled: it.photo || null, onclick: () => ABD_vector.open(d, (art, margins) => { Object.assign(d.art, art); redraw(it); if (margins) mg.onclick(); }) }, '✎ Edit');
      const mg = E('button', { class: 'btn', title: 'Set its margins, repeat unit and anchors (the fitter)', onclick: () => F().open(d, (fit) => { Object.assign(d.art, fit); redraw(it); }) }, '⊞ Margins');
      const ck = E('ul', { class: 'imk' }, ...check(it).map(([k, t]) => E('li', { class: k }, t)));
      const sp = it.sheet ? E('button', { class: 'btn', title: `It was cut from “${it.sheet.it.name}” (${it.sheet.n} pieces): put that back as one art`, onclick: () => W && W.unsplit(it.sheet) }, '⤺ Back to one')
        : it.photo ? E('button', { class: 'btn', title: 'Use the closest trace anyway (it did not match closely enough to be taken on its own): check it after', onclick: () => W && W.retrace(it) }, '⟳ Trace anyway')
        : it.pieces >= 2 ? null : E('button', { class: 'btn', title: 'Look for separate pieces in it and cut them apart', onclick: () => W && W.resplit(it) }, '✂ Split');
      c.append(th, E('div', { class: 'imr' }, nm), E('div', { class: 'imr' }, kd, fr, ed, mg, sp), E('div', { class: 'imq', title: 'Why it was guessed this way' }, (it.sheet ? `Piece ${it.piece + 1} of ${it.sheet.n} from “${it.sheet.it.name}” · ` : '') + 'Guess: ' + it.why + (it.note ? ' · ' + it.note : '') + (it.twin ? ` · Skipped: the same art as “${it.twin}”, which is better (vector)` : '')), ck);
      return c;
    }
    function redraw(it) { const i = R.indexOf(it), old = list.children[i]; if (old) old.replaceWith(card(it)); count(); }
    // Show: pick out the ones to review (small sources, pictures, traces, turned, skipped)
    const SHOW = { all: ['Everything', () => true], small: ['Small sources (under 1000 px)', (x) => x.lowres], pic: ['Kept as pictures (no good trace)', (x) => x.photo], traced: ['Traced to SVG', (x) => x.traced], clip: ['Clip art (not border art)', (x) => !x.skip && x.def.kind === 'clip'], turned: ['Turned to top-left', (x) => x.from && x.from !== 'tl'], skip: ['Skipped (twins)', (x) => x.skip] };
    const show = E('select', { title: 'Show only some of the cards, to review them', onchange: () => shown() }, ...Object.entries(SHOW).map(([v, [l]]) => E('option', { value: v }, l)));
    function shown() { const f = SHOW[show.value][1]; let n = 0; R.forEach((x, i) => { const c = list.children[i]; if (!c) return; const on = !!f(x); c.style.display = on ? '' : 'none'; n += on; }); show.title = `Show only some of the cards, to review them (${n} shown)`; [...show.options].forEach((o) => { const g = SHOW[o.value]; o.textContent = g[0] + (o.value === 'all' ? '' : ` (${R.filter((x) => g[1](x)).length})`); }); }
    function count() { queueMicrotask(shown); const n = R.filter((x) => !x.skip).length, k = (q) => R.filter((x) => !x.skip && x.def.kind === q).length; say.textContent = R.length ? `${n} to keep: ${k('seg')} strip${k('seg') === 1 ? '' : 's'}, ${k('corner')} corner${k('corner') === 1 ? '' : 's'}, ${k('design')} design${k('design') === 1 ? '' : 's'}, ${k('clip')} clip art${R.length > n ? `, ${R.length - n} skipped` : ''}.` : say.textContent; }
    async function add(items) {   // [{name, art|url}] or File[]
      const bad = []; let n = 0;
      const all = []; let dup = 0;
      for (const x of items) { try { all.push(...(x instanceof Blob ? await fromFile(x.name, x) : [x])); } catch (e) { bad.push(`${x.name}: ${e.message}`); } }
      // the same art in several formats (name.svg, name.png, name.jpg…): only the best comes in (SVG, then PDF/AI/EPS, then PNG, then JPG)
      const best = new Map(); all.forEach((g) => { if (g.bad || g.fmt == null) return; const k = g.name.trim().toLowerCase(), b = best.get(k); if (!b || g.fmt < b.fmt) best.set(k, g); });
      { const seen = new Set(R.map((r) => r.def.name.trim().toLowerCase())); for (let i = all.length - 1; i >= 0; i--) { const g = all[i]; if (g.bad || g.fmt == null) continue; const k = g.name.trim().toLowerCase(); if (best.get(k) !== g || seen.has(k)) { all.splice(i, 1); dup++; } } }
      {
        for (const g of all) { if (g.bad) { bad.push(`${g.name}: ${g.bad}`); continue; } say.textContent = `Reading ${g.name}… (${++n})`;
          try { for (const it of await prepAll(g, { onStep: (k, m) => { say.textContent = `Reading ${g.name}: small, so scaled up and traced every way (${k} of ${m})…`; } })) { R.push(it); list.append(card(it)); } } catch (e) { bad.push(`${g.name}: ${e.message}`); } }
      }
      // the same art under another name (a PNG and an SVG of one border, a PDF page of it…): the best one stays, the others are skipped (tick them back in if wanted)
      let twins = 0; const keep = R.filter((x) => !x.skip && !x.twin);
      for (const x of keep) { if (x.skip) continue; for (const y of keep) { if (y === x || y.skip || !same(x.fp, y.fp) || x.def.kind !== y.def.kind) continue; const [b, w] = x.rank <= y.rank ? [x, y] : [y, x]; if (w.skip) continue; w.skip = true; w.twin = b.def.name; twins++; redraw(w); } }
      count(); if (twins) say.textContent += `  (${twins} skipped: the same art as another one here, in a lesser form)`; if (dup) say.textContent += `  (${dup} left out: the same art in another format, or already here)`; if (bad.length) say.textContent += `  ✗ ${bad.length} not read: ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? '…' : ''}`;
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
      const clips = keep.filter((x) => x.def.kind === 'clip'), border = keep.filter((x) => x.def.kind !== 'clip');
      let kept = 0, lib = 0; if (clips.length) { snap(); const own = { ...(S.own || {}) }; for (const x of clips) { own['my-' + newId()] = [x.def.name || 'Clip art', x.photo ? hrefOf(x.def.art) : urlOf(x.def.art)]; kept++;
          if (toCC.checked && window.CraftClipartPicker) { try { say.textContent = `Keeping ${x.def.name} in the clip-art library…`; const svg = svgOf(x.def.art); await CraftClipartPicker.keep({ name: x.def.name, file: new File([svg], (x.def.name || 'clip art') + '.svg', { type: 'image/svg+xml' }), from: 'ABDCraft' }); lib++; } catch (e) { /* stays in My pictures */ } } }
        S.own = own; }
      if (!border.length) { if (typeof refresh === 'function') refresh(); say.textContent = `Saved ${kept} clip art to My pictures${lib ? ` (${lib} also in the clip-art library)` : ''}.`; setTimeout(close, 1600); return; }
      const items = border.map((x, i) => { const a = x.def.art; return { id: 'p' + (i + 1), n: x.def.name || 'Art ' + (i + 1), cat: x.def.kind, vb: a.vb, box: a.box || a.vb, css: a.css, body: a.body, unit: a.u, for: a.for, ...(a.mz ? { mz: a.mz } : {}) }; });
      const p = await ABD_packs.saveSet({ id: 'set' + Date.now().toString(36), name: setName.value.trim() || 'Imported', src: 'Import', made: new Date().toISOString(), items });
      let sent = 0, why = '';
      if (toCC.checked && window.ABD_repo) { const P = await ABD_packs.load(p.id); for (const d of P.defs || []) { try { say.textContent = `Sending ${d.name} to ClipArtCraft…`; await ABD_repo.send(d); sent++; } catch (e) { why = e.message; break; } } }
      if (typeof refresh === 'function') refresh();
      say.textContent = (kept ? `${kept} clip art to My pictures${lib ? ` (${lib} also in the clip-art library)` : ''}; ` : '') + `Saved ${items.length} as the set “${p.name}” (★ in the art packs)${toCC.checked ? `; ${sent} sent to ClipArtCraft${why ? ' (stopped: ' + why + ')' : ''}` : ''}.`;
      if (!why) setTimeout(close, 1600); } }, '✓ Save as a set');
    const b1 = E('button', { class: 'btn', title: 'Files: SVG, PNG, JPG…, PDF, Illustrator (.ai), EPS, ZIP packs (every art inside), CorelDRAW X4 and newer (their page pictures)', onclick: pick }, '📂 Files or ZIP…');
    const b2 = E('button', { class: 'btn', title: 'Pictures of this design (My pictures) or built-in ones', onclick: (e) => pop(e.currentTarget, pics) }, '🖼 Pictures…');
    const b3 = E('button', { class: 'btn', title: 'Clip art from ClipArtCraft (the shared library)', onclick: (e) => pop(e.currentTarget, clips) }, '☁ ClipArtCraft…');
    win.append(E('div', { class: 'imb' }, E('b', {}, 'Import art'), b1, b2, b3, E('span', { style: 'flex:1' }), E('label', { class: 'imq', title: 'The new set’s name' }, 'Set ', setName), E('label', { class: 'imq', title: toCC.title, style: 'display:flex;gap:3px;align-items:center' }, toCC, 'also to ClipArtCraft'), save, E('button', { class: 'btn', title: 'Close (Esc); nothing is saved', onclick: close }, 'Close')),
      E('div', { class: 'imb', style: 'border:0;padding:4px 12px' }, say, E('span', { style: 'flex:1' }), E('label', { class: 'imq', title: 'Show only some of the cards, to review them' }, 'Show ', show)), list);
    win.ondragover = (e) => { e.preventDefault(); win.classList.add('imdrop'); }; win.ondragleave = () => win.classList.remove('imdrop');
    win.ondrop = (e) => { e.preventDefault(); win.classList.remove('imdrop'); const f = [...(e.dataTransfer.files || [])]; if (f.length) add(f); };
    bg.append(st, win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg);
    async function swapIn(oldL, newL) { const at = R.indexOf(oldL[0]); oldL.forEach((x) => { const i = R.indexOf(x); if (i >= 0) { list.children[i].remove(); R.splice(i, 1); } }); const ref = list.children[at] || null; newL.forEach((x, k) => { R.splice(at + k, 0, x); list.insertBefore(card(x), ref); }); count(); }
    const unsplit = async (sh) => { say.textContent = 'Putting it back as one…'; swapIn(R.filter((x) => x.sheet === sh), await prepAll(sh.it, { split: false })); };
    const resplit = async (it) => { say.textContent = 'Looking for pieces…'; const L = await prepAll(it.src, { split: true }); if (L.length < 2) { say.textContent = 'No separate pieces found in it.'; return; } swapIn([it], L); };
    const retrace = async (it) => { say.textContent = 'Tracing…'; swapIn([it], [await prepOne({ name: it.def.name, note: it.note, fmt: it.src && it.src.fmt }, it.raw, { force: true, sheet: it.sheet, i: it.piece })]); };
    W = { add, R, close, unsplit, resplit, retrace }; if (seed) add(seed);
  }
  if (window.ABD && ABD.addCmd) {
    ABD.addCmd('art.import', { l: 'Import art', i: 'dopen', tip: 'Bring in many arts at once (files, ZIP packs, Corel, your pictures, ClipArtCraft): each gets its kind, anchors, margins and a check; save them as one set', run: () => open() });
    if (ABD.addMenuItem) ABD.addMenuItem('Insert', 'art.import');
    if (ABD.addGroup) try { ABD.addGroup('pieces', 'Import', ['art.import']); } catch (e) { /* no Segments ribbon */ }
  }
  window.ABD_import = { trace: (art, force, onStep, hd) => traceArt(art, force, onStep, hd), open, add: (f) => open(f), fromPicture, get items() { return W ? W.R : []; }, same };
})();
