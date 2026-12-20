/* ABDCraft – the art FITTER: every piece of art (imported SVG or picture, or art from a pack) has its anchors and margins,
   always: the fitter opens with measured defaults (even if they are wrong) and you drag them right.
     segment  the repeat UNIT: left and right = where one repeat starts and ends (it tiles seamlessly between them);
              top and bottom = the band's OUTER and INNER edge (the art between them fills the border's band)
     corner   the MARGIN box: its outer corner is the anchor that sits on the border's outer corner; "drawn for" = which page
              corner the art was drawn as (it is mirrored to the others)
     design   the MARGIN box (goes on corners as a top-left one, and on spots fitted in its box)
   Your fit is kept in this browser per art (abdcraft-artfit) and copied into every border that uses it. */
(function () {
  'use strict';
  const FK = 'abdcraft-artfit'; let FIT = {}; try { FIT = JSON.parse(localStorage.getItem(FK) || '{}'); } catch { /* none */ }
  const keep = () => { try { localStorage.setItem(FK, JSON.stringify(FIT)); } catch { /* full */ } };
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const r2 = (v) => Math.round(v * 100) / 100;

  // ---------------------------------------------------------------- measuring (defaults): the ink's box, and for a corner which corner it is
  async function measure(art) {
    const vb = art.vb, S0 = 600 / Math.max(vb[2], vb[3]), w = Math.max(8, Math.round(vb[2] * S0)), h = Math.max(8, Math.round(vb[3] * S0));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb.join(' ')}" width="${w}" height="${h}" preserveAspectRatio="none"><style>${art.css || ''}</style>${art.body}</svg>`;
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); try { await im.decode(); } catch { return { box: vb.slice(), for: 'tl' }; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, w, h).data;
    let x0 = w, x1 = -1, y0 = h, y1 = -1; const A = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = (px[i + 3] / 255) * (1 - ((px[i] + px[i + 1] + px[i + 2]) / 765) * 0.85); A[y * w + x] = a; if (a > 0.16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < x0) return { box: vb.slice(), for: 'tl' };
    const sx = vb[2] / w, sy = vb[3] / h, box = [vb[0] + x0 * sx, vb[1] + y0 * sy, (x1 - x0 + 1) * sx, (y1 - y0 + 1) * sy].map(r2);
    // which corner: the one whose two edges hold the most ink
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1; let best = 'tl', bv = -1;
    for (const [nm, fx, fy] of [['tl', 0, 0], ['tr', 1, 0], ['bl', 0, 1], ['br', 1, 1]]) { let s = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = (x - x0) / bw, Y = (y - y0) / bh; if ((fx ? X > 0.67 : X < 0.33) || (fy ? Y > 0.67 : Y < 0.33)) s += A[y * w + x]; }
      if (s > bv) { bv = s; best = nm; } }
    return { box, for: best };
  }
  // the defaults an art gets, always: a segment's unit = the whole ink box; a corner's/design's margin box = the ink box
  async function defaults(def) { const m = await measure(def.art); return def.kind === 'seg' ? { u: m.box.slice() } : { box: m.box.slice(), for: def.kind === 'corner' ? m.for : 'tl' }; }

  // ---------------------------------------------------------------- the fitter window
  let M = null;
  function close() { if (M) { M.remove(); M = null; removeEventListener('keydown', onKey, true); } }
  const onKey = (e) => { if (e.key === 'Escape' && M) { e.stopPropagation(); close(); } };
  async function open(def, after) {
    close(); if (!def || !def.art) return;
    const kind = def.kind, base = def.art, auto = await defaults(def), cur = { ...(kind === 'seg' ? { u: (base.u || auto.u).slice() } : { box: (base.box || auto.box).slice(), for: base.for || auto.for }), ...(FIT[def.id] || {}) };
    const R = () => (kind === 'seg' ? cur.u : cur.box);
    // the view: the art's ink (not its empty page), with room around it; a strip gets room above and below for its edges
    const vb = base.vb, ib = auto.u || auto.box || vb, padX = ib[2] * 0.08, padY = Math.max(ib[3] * (kind === 'seg' ? 0.9 : 0.12), ib[2] * 0.04), V = [ib[0] - padX, ib[1] - padY, ib[2] + 2 * padX, ib[3] + 2 * padY];
    const art = `<style>${base.css || ''}</style><g id="abfit-art" fill="#1d2330">${base.body}</g>`;
    M = E('div', { style: 'position:fixed;inset:0;z-index:9500;background:rgba(20,24,33,.45);display:flex;align-items:center;justify-content:center;font:12px system-ui' });
    const win = E('div', { style: 'background:#fff;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.35);width:min(920px,94vw);max-height:92vh;display:flex;flex-direction:column;overflow:hidden' });
    const head = E('div', { style: 'display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e2e6ee;background:#faf5ff' },
      E('b', {}, 'Fit the art: ' + (def.name || 'art')), E('span', { style: 'color:#6b7385' }, kind === 'seg' ? 'segment: the repeat unit and the band’s outer / inner edge' : kind === 'corner' ? 'corner: the margin box, its outer corner sits on the border’s corner' : 'design: the margin box'),
      E('button', { style: 'margin-left:auto;border:0;background:none;font-size:16px;cursor:pointer', title: 'Close without saving (Esc)', onclick: close }, '✕'));
    const stage = E('div', { style: 'flex:1;min-height:0;display:flex;gap:10px;padding:10px;overflow:auto' });
    const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('viewBox', V.join(' ')); sv.style.cssText = 'flex:1;min-width:0;height:' + (kind === 'seg' ? 'min(40vh,300px)' : 'min(58vh,520px)') + ';background:#fbfcfe;border:1px solid #e2e6ee;border-radius:8px;touch-action:none';
    const side = E('div', { style: 'width:230px;display:flex;flex-direction:column;gap:8px' });
    const prev = E('div', { style: 'border:1px solid #e2e6ee;border-radius:8px;background:#fff;padding:4px;min-height:60px' });
    const nums = E('div', { style: 'display:grid;grid-template-columns:auto 1fr;gap:3px 6px;align-items:center' });
    const k = Math.max(V[2] / 600, V[3] / 520);   // one screen pixel in art units (about)
    function paint() {
      const r = R(), [x, y, w, h] = r, hs = 7 * k;
      // the art, a veil outside the box, the box edges (drag them), and for a corner its anchor; for a segment ghost repeats left and right
      let o = `<defs><clipPath id="abfit-u"><rect x="${x}" y="${y - h * 2}" width="${w}" height="${h * 5}"/></clipPath></defs>`;
      if (kind === 'seg') o += [-1, 1].map((d) => `<g transform="translate(${d * w} 0)" opacity=".28" clip-path="url(#abfit-u)"><use href="#abfit-art"/></g>`).join('');
      o += art + `<path d="M${V[0]} ${V[1]}h${V[2]}v${V[3]}h${-V[2]}Z M${x} ${y}v${h}h${w}v${-h}Z" fill="#7c3aed" fill-opacity=".08" fill-rule="evenodd" pointer-events="none"/>`;
      const L = (nm, x1, y1, x2, y2, col, cur2, tip) => `<line data-h="${nm}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${2 * k}" style="cursor:${cur2}"><title>${tip}</title></line><line data-h="${nm}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="${hs * 2}" style="cursor:${cur2}"><title>${tip}</title></line>`;
      o += L('l', x, V[1], x, V[1] + V[3], '#2453c7', 'ew-resize', kind === 'seg' ? 'Where one repeat starts' : 'Left margin') + L('r', x + w, V[1], x + w, V[1] + V[3], '#2453c7', 'ew-resize', kind === 'seg' ? 'Where one repeat ends (the next starts here)' : 'Right margin');
      o += L('t', V[0], y, V[0] + V[2], y, '#ea580c', 'ns-resize', kind === 'seg' ? 'The band’s OUTER edge (toward the page edge)' : 'Top margin') + L('b', V[0], y + h, V[0] + V[2], y + h, '#10b981', 'ns-resize', kind === 'seg' ? 'The band’s INNER edge (toward the page middle)' : 'Bottom margin');
      if (kind !== 'seg') { const f = cur.for || 'tl', ax = f[1] === 'l' ? x : x + w, ay = f[0] === 't' ? y : y + h; o += `<circle cx="${ax}" cy="${ay}" r="${hs}" fill="#d97706" stroke="#fff" stroke-width="${k}"><title>The anchor: this point sits on the border’s outer corner</title></circle>`; }
      else { o += `<text x="${x + w / 2}" y="${y - 4 * k}" text-anchor="middle" font-size="${11 * k}" fill="#ea580c">outer edge</text><text x="${x + w / 2}" y="${y + h + 13 * k}" text-anchor="middle" font-size="${11 * k}" fill="#047857">inner edge</text><text x="${x + 3 * k}" y="${y + h / 2}" font-size="${10 * k}" fill="#2453c7">one repeat</text>`; }
      sv.innerHTML = o;
      // preview: a segment tiled 5 times (seams show at once); a corner mirrored to the 4 corners
      if (kind === 'seg') { const W = w * 3; prev.innerHTML = `<div style="color:#6b7385;margin-bottom:2px">Tiled 3 times (look at the seams)</div><svg viewBox="${x} ${y} ${W} ${h}" width="100%" style="display:block"><defs><clipPath id="abfit-p"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath></defs><style>${base.css || ''}</style>${[0, 1, 2].map((i) => `<g transform="translate(${i * w} 0)"><g clip-path="url(#abfit-p)" fill="#1d2330">${base.body}</g></g>`).join('')}</svg>`; }
      else { const f = cur.for || 'tl', s = 40, one = (t) => { const kx = (f[1] === t[1] ? 1 : -1), ky = (f[0] === t[0] ? 1 : -1); return `<svg viewBox="${x} ${y} ${w} ${h}" width="${s}" height="${s}" style="transform:scale(${kx},${ky})"><style>${base.css || ''}</style><g fill="#1d2330">${base.body}</g></svg>`; };
        prev.innerHTML = `<div style="color:#6b7385;margin-bottom:2px">On the four corners</div><div style="display:grid;grid-template-columns:${s}px 1fr ${s}px;grid-template-rows:${s}px 30px ${s}px;border:1px dashed #d5d9e2">${one('tl')}<i></i>${one('tr')}<i></i><i></i><i></i>${one('bl')}<i></i>${one('br')}</div>`; }
      nums.replaceChildren(...['Left', 'Top', 'Width', 'Height'].flatMap((n, i) => [E('span', {}, n), E('input', { type: 'number', step: 'any', value: r2(r[i]), style: 'width:90px', onchange: (e) => { r[i] = +e.target.value || r[i]; paint(); } })]));
    }
    // dragging an edge
    let drag = null; const pt = (e) => { const p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(sv.getScreenCTM().inverse()); };
    sv.onpointerdown = (e) => { const h = e.target.dataset && e.target.dataset.h; if (!h) return; e.preventDefault(); sv.setPointerCapture(e.pointerId); drag = h; };
    sv.onpointermove = (e) => { if (!drag) return; const p = pt(e), r = R(), mn = 2 * k;
      if (drag === 'l') { const e2 = r[0] + r[2]; r[0] = Math.min(p.x, e2 - mn); r[2] = e2 - r[0]; } else if (drag === 'r') r[2] = Math.max(mn, p.x - r[0]);
      else if (drag === 't') { const e2 = r[1] + r[3]; r[1] = Math.min(p.y, e2 - mn); r[3] = e2 - r[1]; } else if (drag === 'b') r[3] = Math.max(mn, p.y - r[1]); paint(); };
    sv.onpointerup = () => { drag = null; };
    const forSel = kind === 'corner' ? E('label', { title: 'Which page corner the art was drawn as (it is mirrored to the others from this one)', style: 'display:flex;gap:6px;align-items:center' }, 'Drawn for', E('select', { onchange: (e) => { cur.for = e.target.value; paint(); } },
      ...[['tl', 'Top-left'], ['tr', 'Top-right'], ['bl', 'Bottom-left'], ['br', 'Bottom-right']].map(([v, l]) => E('option', { value: v, selected: (cur.for || 'tl') === v }, l)))) : null;
    const btn = (l, t, f, main) => E('button', { title: t, onclick: f, style: `font:12px system-ui;padding:5px 10px;border-radius:6px;cursor:pointer;border:1px solid ${main ? '#6d28d9' : '#c9cfdb'};background:${main ? '#7c3aed' : '#fff'};color:${main ? '#fff' : '#1d2330'}` }, l);
    side.append(E('div', { style: 'color:#4b5366;line-height:1.35' }, kind === 'seg' ? 'Drag the blue lines to one repeat (the tiled preview shows the seams), the orange and green lines to the band’s outer and inner edge.' : 'Drag the lines to the art’s margins. The orange dot is the anchor: it sits on the border’s outer corner.'),
      ...[forSel, nums, prev].filter(Boolean),
      E('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:auto' },
        btn('Auto', 'Back to the measured defaults', () => { Object.assign(cur, kind === 'seg' ? { u: auto.u.slice() } : { box: auto.box.slice(), for: auto.for }); paint(); }),
        btn('Cancel', 'Close without saving (Esc)', close),
        btn('Save', 'Keep this fit (this browser, and every border that uses this art)', () => { const f = kind === 'seg' ? { u: cur.u.map(r2) } : { box: cur.box.map(r2), for: cur.for }; FIT[def.id] = f; keep(); close(); if (after) after(f); }, true)));
    stage.append(sv, side); win.append(head, stage); M.append(win); document.body.append(M); addEventListener('keydown', onKey, true); paint();
  }

  // ---------------------------------------------------------------- import: an SVG or a picture becomes art, and goes through the fitter
  const uid = () => 'imp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function svgToArt(txt, ns) {
    { const ent = {}; (txt.match(/<!DOCTYPE[\s\S]*?\]\s*>/) || [''])[0].replace(/<!ENTITY\s+([\w.-]+)\s+(?:"([^"]*)"|'([^']*)')\s*>/g, (m, n, a1, a2) => { ent[n] = a1 ?? a2; return m; });   // Illustrator declares &ns_svg; and friends in its DOCTYPE: put them in before it goes
      const names = Object.keys(ent); if (names.length) { const i = txt.search(/<svg[\s>]/i); if (i > 0) txt = txt.slice(0, i) + txt.slice(i).replace(new RegExp('&(' + names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ');', 'g'), (m, n) => ent[n]); } }
    txt = txt.replace(/<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*\[[\s\S]*?\]\s*>|<!DOCTYPE[^>]*>/g, '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), root = doc.documentElement; if (!root || root.nodeName.toLowerCase() !== 'svg') throw new Error('Not an SVG file');
    root.querySelectorAll('script, foreignObject').forEach((n) => n.remove());   // never carry scripts in
    root.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name) || (/href$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name); }));
    let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some((v) => !isFinite(v))) { const n = (a) => parseFloat(root.getAttribute(a)) || 100; vb = [0, 0, n('width'), n('height')]; }
    // own names for classes and ids, so two arts never clash
    let css = [...root.querySelectorAll('style')].map((s) => { const t = s.textContent; s.remove(); return t; }).join(' ');
    root.querySelectorAll('[class]').forEach((n) => n.setAttribute('class', n.getAttribute('class').split(/\s+/).filter(Boolean).map((c) => ns + '-' + c).join(' ')));
    css = css.replace(/\.([A-Za-z_][\w-]*)/g, (m, c) => '.' + ns + '-' + c);
    const ids = [...root.querySelectorAll('[id]')].map((n) => { const i = n.id; n.id = ns + '-' + i; return i; });
    let body = [...root.childNodes].map((n) => (n.nodeType === 1 ? new XMLSerializer().serializeToString(n) : '')).join('').replace(/ xmlns(:\w+)?="[^"]*"/g, '');
    ids.forEach((i) => { const e = i.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); body = body.replace(new RegExp('url\\(#' + e + '\\)', 'g'), `url(#${ns}-${i})`).replace(new RegExp('href="#' + e + '"', 'g'), `href="#${ns}-${i}"`); css = css.replace(new RegExp('url\\(#' + e + '\\)', 'g'), `url(#${ns}-${i})`); });
    return { vb, css: css.replace(/\s+/g, ' ').trim(), body };
  }
  // PDF and PDF-compatible Illustrator (.ai) files: pdf.js (lib/, from DocuCraft) draws the page as SVG, so the art stays vector
  async function pdfLib() {
    if (!window.pdfjsLib) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/pdf.min.js'; s.onload = ok; s.onerror = () => no(new Error('pdf.js is missing (lib/pdf.min.js)')); document.head.append(s); });
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; return pdfjsLib; }
  async function pdfPages(f) { const L = await pdfLib(); return (await L.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise).numPages; }
  async function pdfToSvg(f, want) {
    const L = await pdfLib(), pdf = await L.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; let n = want ? Math.max(1, Math.min(pdf.numPages, want)) : 1;
    if (!want && pdf.numPages > 1) { const a = prompt(`“${f.name}” has ${pdf.numPages} pages. Which page?`, '1'); if (a == null) throw new Error('cancelled'); n = Math.max(1, Math.min(pdf.numPages, parseInt(a, 10) || 1)); }
    const page = await pdf.getPage(n), vp = page.getViewport({ scale: 1 }), ops = await page.getOperatorList(), g = new L.SVGGraphics(page.commonObjs, page.objs); g.embedFonts = true;
    const el = await g.getSVG(ops, vp);
    el.querySelectorAll('[clip-path]').forEach((e) => e.removeAttribute('clip-path'));   // PDF art is clipped to its page almost everywhere: drop it so every shape can be edited
    if (!el.getAttribute('viewBox')) el.setAttribute('viewBox', `0 0 ${vp.width} ${vp.height}`);
    return new XMLSerializer().serializeToString(el).replace(/<(\/?)svg:/g, '<$1').replace(/ xmlns:svg="[^"]*"/g, '');
  }
  const forget = (id) => { if (FIT[id]) { delete FIT[id]; keep(); } };
  function importFile(kind, done) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.svg,image/svg+xml,image/png,image/jpeg,image/webp,image/gif,.pdf,application/pdf,.ai,.eps,.ps';
    i.id = 'abdImportFile'; i.style.display = 'none'; document.getElementById('abdImportFile')?.remove(); document.body.append(i);   // on the page (hidden), so scripts and agents can hand it a file too
    i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; const id = uid(); let art;
      try {
        if (/svg/i.test(f.type) || /\.svg$/i.test(f.name)) art = svgToArt(await f.text(), id);
        else if (/pdf|illustrator|postscript/i.test(f.type) || /\.(pdf|ai|eps|ps)$/i.test(f.name)) {
          // PDF (and PDF-compatible .ai) → pdf.js; PostScript Illustrator files and EPS (Illustrator 3–8, Corel’s AI export) → abd-ai.js
          const buf = await f.arrayBuffer(), head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, 5));
          if (head === '%PDF-') art = svgToArt(await pdfToSvg(new File([buf], f.name)), id);
          else { const ps = window.ABD_ai && ABD_ai.psText(buf); if (!ps) throw new Error('not a PDF or PostScript file');
            if (!ABD_ai.isAI(ps)) throw new Error('this EPS isn’t in Illustrator’s format, so it needs a PostScript converter (not installed). Save it as PDF or SVG and import that');
            const r = ABD_ai.toSvg(ps); if (!r.paths) throw new Error('no shapes found in it'); art = svgToArt(r.svg, id); } }
        else { const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
          const im = new Image(); im.src = url; await im.decode(); art = { vb: [0, 0, im.naturalWidth, im.naturalHeight], css: '', body: `<image x="0" y="0" width="${im.naturalWidth}" height="${im.naturalHeight}" href="${url}"/>` }; }
      } catch (e) { if (e.message !== 'cancelled') alert('That file could not be read as art: ' + e.message); return; }
      const def = { id, kind, name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'My art', imported: true, art };
      Object.assign(def.art, await defaults(def));   // anchors and margins, always (even if wrong: the fitter is next)
      if (done) done(def);
      const fitter = () => open(def, (fit) => { Object.assign(def.art, fit); if (done) done(def); });
      // into the mini vector editor first (abd-vector.js), then always the margins (the fitter): every import gets its anchors and margins
      // a sheet of many pieces: Save picked as new art makes each piece its own art (then set its margins in the fitter from its tile ✎)
      const onPart = (art, name) => { const nd = { id: uid(), kind, name: String(name).slice(0, 40), imported: true, art: { ...art, ...(kind === 'corner' ? { for: 'tl' } : {}) } }; if (done) done(nd); };
      if (window.ABD_vector) ABD_vector.open(def, (art) => { Object.assign(def.art, art); if (done) done(def); fitter(); }, { onPart }); else fitter(); };
    i.click();
  }
  window.ABD_fit = { open, close, importFile, fitOf: (id) => FIT[id], defaults, forget, pdfToSvg, pdfPages, svgToArt };
})();
