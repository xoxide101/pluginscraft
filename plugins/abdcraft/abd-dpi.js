/* ABDCraft: full-DPI mode — the document's DPI, the zoom, the rulers on all four sides, and pictures saved at the full DPI.
   Everything is drawn as vectors (SVG, 96 units an inch inside); the DPI is the resolution the design is made for and
   saved at: 150, 300, 600, 1200 or 2400. Rulers follow PressCraft's (a step that suits the zoom, major + finer ticks), on
   every side, in inches (decimal or ½ ¼ ⅛ 1/16), millimetres, centimetres, points, or pixels at the DPI.
   Uses the page's own size(), draw(), drawSvg(), S, IN, $ (index.html). */
(function () {
  'use strict';
  const DPIS = [150, 300, 600, 1200, 2400];
  // per inch, and how the ruler steps: major candidates, then how each finer level divides the one above
  const UNITS = {
    infrac: { name: 'Inches (½ ¼ ⅛ ¹⁄₁₆)', short: 'in', per: 1, major: [1, 2, 4], subs: [2, 2, 2, 2] },
    in: { name: 'Inches (decimal)', short: 'in', per: 1, major: [0.5, 1, 2, 5], subs: [2, 5] },
    mm: { name: 'Millimetres', short: 'mm', per: 25.4, major: [5, 10, 20, 50, 100], subs: [2, 5] },
    cm: { name: 'Centimetres', short: 'cm', per: 2.54, major: [1, 2, 5, 10], subs: [2, 5] },
    pt: { name: 'Points (72 an inch)', short: 'pt', per: 72, major: [36, 72, 144, 288], subs: [2, 3, 2] },
    px: { name: 'Pixels (at the design’s DPI)', short: 'px', per: 0, major: [50, 100, 200, 500, 1000, 2000, 5000], subs: [2, 5] },
  };
  const ZOOMS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];
  const ZMAX = 16;   // 1600%
  const VKEY = 'abdcraft-view';
  const V = { zoom: 'fit', unit: 'infrac' };
  try { Object.assign(V, JSON.parse(localStorage.getItem(VKEY) || '{}')); } catch (e) { /* blocked */ }
  if (!UNITS[V.unit]) V.unit = 'infrac';
  V.zoom = 'fit';   // it always opens with the whole page on the screen
  const keepV = () => { try { localStorage.setItem(VKEY, JSON.stringify(V)); } catch (e) { /* blocked */ } };

  const dpi = () => (DPIS.includes(+S.dpi) ? +S.dpi : 300);
  window.docDpi = dpi;
  // the unit every measurement in the panel shows and takes (the same as the rulers'), inches in and out
  const DEC = { infrac: 4, in: 3, mm: 2, cm: 3, pt: 2, px: 0 };
  window.ABD_units = {
    get short() { return UNITS[V.unit].short; }, get name() { return UNITS[V.unit].name.toLowerCase(); }, get dec() { return DEC[V.unit]; },
    to: (inches) => inches * (UNITS[V.unit].per || dpi()), from: (v) => v / (UNITS[V.unit].per || dpi()),
  };
  const rebuildPanel = () => { if (typeof build === 'function') { const ob = $('#otbox'), keep = ob ? ob.scrollTop : 0; build(); const nb = $('#otbox'); if (nb) nb.scrollTop = keep; } };
  const perInch = (u) => (u.per || dpi());
  const RT = 22;   // ruler thickness (screen px)

  // ---- zoom: screen px per design unit (1 = actual size: 96 px an inch)
  let fitK = 1;
  window.ABD_k = function (W, H, view) {
    const cs = getComputedStyle(view), padW = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), padH = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    fitK = Math.max(0.05, Math.min((view.clientWidth - padW) / W, (view.clientHeight - padH) / H));   // the room the panels leave
    return V.zoom === 'fit' ? fitK : +V.zoom;
  };
  function setZoom(z, at) {
    const view = $('#view'), p = $('#paper'), r = p.getBoundingClientRect(), vr = view.getBoundingClientRect();
    const ax = at ? at.x : vr.left + vr.width / 2, ay = at ? at.y : vr.top + vr.height / 2;
    const fx = (ax - r.left) / r.width, fy = (ay - r.top) / r.height;   // the point under the pointer stays put
    V.zoom = z === 'fit' ? 'fit' : Math.max(0.1, Math.min(ZMAX, +z)); keepV(); draw();
    if (V.zoom !== 'fit') { const r2 = p.getBoundingClientRect(); view.scrollLeft += (r2.left + fx * r2.width) - ax; view.scrollTop += (r2.top + fy * r2.height) - ay; }
    rulers(); bar();
  }
  const curK = () => { const [W] = size(); return $('#paper').getBoundingClientRect().width / W || fitK; };
  let lastPt = null;   // where the pointer last was over the page area: the keys zoom there
  function stepZoom(dir, at) {
    at = at || lastPt;
    const k = curK(), list = dir > 0 ? ZOOMS.filter((z) => z > k * 1.01) : ZOOMS.filter((z) => z < k * 0.99).reverse();
    setZoom(list.length ? list[0] : k, at);
  }

  // ---- the bar above the page
  const E = (t, a, ...kids) => { const e = document.createElement(t); for (const k in a || {}) { if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]); else if (k === 'style') e.style.cssText = a[k]; else e.setAttribute(k, a[k]); } e.append(...kids.flat().filter((x) => x != null)); return e; };
  let readout = null, info = null, zsel = null;
  const infoText = () => { const [W, H] = size(), d = dpi(), wi = W / IN, hi = H / IN; return `${+wi.toFixed(3)} × ${+hi.toFixed(3)} in · ${(wi * 25.4).toFixed(1)} × ${(hi * 25.4).toFixed(1)} mm · ${Math.round(wi * d).toLocaleString()} × ${Math.round(hi * d).toLocaleString()} px at ${d} DPI`; };
  function bar() {
    const b = $('#dbar'); if (!b) return;
    const d = dpi();
    const dsel = E('select', { 'aria-label': 'DPI', title: 'The resolution this design is made for and saved at (dots per inch). The drawing is vector: sharp at every DPI.', onchange: (e) => { S.dpi = +e.target.value; draw(); bar(); if (V.unit === 'px') rebuildPanel(); } },
      DPIS.map((x) => E('option', Object.assign({ value: x }, x === d ? { selected: '' } : {}), x + ' DPI')));
    const usel = E('select', { 'aria-label': 'Ruler units', title: 'The rulers’ units', onchange: (e) => { V.unit = e.target.value; keepV(); rulers(); bar(); rebuildPanel(); } },
      Object.entries(UNITS).map(([k, u]) => E('option', Object.assign({ value: k }, k === V.unit ? { selected: '' } : {}), u.name)));
    const k = curK(); zsel = E('select', { 'aria-label': 'Zoom', title: 'Zoom (Ctrl + mouse wheel on the page too). 100% = actual size.', onchange: (e) => setZoom(e.target.value) },
      E('option', Object.assign({ value: 'fit' }, V.zoom === 'fit' ? { selected: '' } : {}), 'Fit page' + (V.zoom === 'fit' ? ` (${Math.round(k * 100)}%)` : '')),
      ZOOMS.map((z) => E('option', Object.assign({ value: z }, V.zoom !== 'fit' && Math.abs(+V.zoom - z) < 1e-6 ? { selected: '' } : {}), Math.round(z * 100) + '%' + (z === 1 ? ' (actual size)' : ''))));
    if (V.zoom !== 'fit' && !ZOOMS.some((z) => Math.abs(+V.zoom - z) < 1e-6)) zsel.prepend(E('option', { value: V.zoom, selected: '' }, Math.round(V.zoom * 100) + '%'));
    info = E('span', { class: 'dinfo', title: 'The page at this DPI' }, infoText());
    readout = E('span', { class: 'dread', title: 'Where the pointer is on the page' });
    b.replaceChildren(E('label', {}, E('span', {}, 'DPI'), dsel), E('label', {}, E('span', {}, 'Units'), usel),
      E('label', {}, E('span', {}, 'Zoom'), zsel), E('button', { class: 'btn', title: 'Zoom out', onclick: () => stepZoom(-1) }, '−'), E('button', { class: 'btn', title: 'Zoom in', onclick: () => stepZoom(1) }, '+'),
      E('button', { class: 'btn', title: 'The whole page in view', onclick: () => setZoom('fit') }, 'Fit'), info, readout);
  }

  // ---- the rulers (one canvas a side, drawn at the screen's own pixel density so every line is crisp)
  let ptr = null;
  const fmt = (v, u) => { const r = Math.round(v * 1000) / 1000; return u === 'px' ? String(Math.round(v)) : String(r); };
  function ruler(cv, side) {
    const dpr = window.devicePixelRatio || 1, horiz = side === 'top' || side === 'bottom';
    const rr = cv.getBoundingClientRect(); if (!rr.width || !rr.height) return;
    cv.width = Math.round(rr.width * dpr); cv.height = Math.round(rr.height * dpr);
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const len = horiz ? rr.width : rr.height, th = horiz ? rr.height : rr.width;
    const pr = $('#paper').getBoundingClientRect(), [W, H] = size(), u = UNITS[V.unit];
    const pxIn = pr.width / (W / IN), upx = pxIn / perInch(u);                      // screen px per inch, per unit
    const o = horiz ? pr.left - rr.left : pr.top - rr.top, pl = (horiz ? W : H) / IN * pxIn;   // the page's start and length on this ruler
    g.fillStyle = '#5f6670'; g.fillRect(0, 0, len, th);                               // off the page
    if (horiz) g.fillStyle = '#f7f8fa', g.fillRect(o, 0, pl, th); else g.fillStyle = '#f7f8fa', g.fillRect(0, o, th, pl);   // the page
    const major = u.major.find((m) => m * upx >= 64) || u.major[u.major.length - 1];
    const levels = [[major, 1]]; let s = major; const H6 = [0.62, 0.46, 0.34, 0.25];
    u.subs.forEach((d, i) => { s /= d; if (s * upx >= 4) levels.push([s, H6[Math.min(i, 3)]]); });
    const v0 = Math.floor(-o / upx / major) * major - major, v1 = (len - o) / upx + major;
    const line = (pos, frac) => {      // a tick from the edge nearest the page
      const p = Math.round(pos) + 0.5, l = th * frac;
      if (side === 'top') { g.moveTo(p, th); g.lineTo(p, th - l); } else if (side === 'bottom') { g.moveTo(p, 0); g.lineTo(p, l); }
      else if (side === 'left') { g.moveTo(th, p); g.lineTo(th - l, p); } else { g.moveTo(0, p); g.lineTo(l, p); }
    };
    for (let li = levels.length - 1; li >= 0; li--) {     // finest first, majors drawn last (on top)
      const [st, frac] = levels[li]; g.beginPath();
      for (let n = Math.ceil(v0 / st); n * st <= v1; n++) {
        const v = n * st; if (li > 0 && Math.abs(v / levels[li - 1][0] - Math.round(v / levels[li - 1][0])) < 1e-6) continue;
        const pos = o + v * upx, onPage = v >= -1e-9 && v * upx <= pl + 0.5;
        line(pos, li === 0 ? 1 : frac); void onPage;
      }
      g.strokeStyle = li === 0 ? '#3a4049' : '#59616c'; g.lineWidth = 1; g.stroke();
    }
    // labels at the majors (on the page: dark; off it: light)
    g.font = '10px system-ui, "Segoe UI", sans-serif'; g.textBaseline = 'top';
    for (let n = Math.ceil(v0 / major); n * major <= v1; n++) {
      const v = n * major, pos = o + v * upx, on = v >= -1e-9 && v * upx <= pl + 0.5, txt = fmt(v, V.unit);
      g.fillStyle = on ? '#1d2330' : '#eef1f5';
      if (horiz) g.fillText(txt, Math.round(pos) + 3, side === 'top' ? 2 : th - 12);
      else { g.save(); g.translate(side === 'left' ? 2 : th - 12, Math.round(pos) - 3); g.rotate(-Math.PI / 2); g.textBaseline = 'top'; g.fillText(txt, 0, 0); g.restore(); }
    }
    // the page edges, and the pointer
    g.strokeStyle = '#2453c7'; g.lineWidth = 1.4; g.beginPath();
    [o, o + pl].forEach((e) => { const p = Math.round(e) + 0.5; if (horiz) { g.moveTo(p, 0); g.lineTo(p, th); } else { g.moveTo(0, p); g.lineTo(th, p); } }); g.stroke();
    if (ptr) { const p = horiz ? ptr.x - rr.left : ptr.y - rr.top; if (p >= 0 && p <= len) { g.strokeStyle = '#e11d48'; g.lineWidth = 1; g.beginPath(); const q = Math.round(p) + 0.5; if (horiz) { g.moveTo(q, 0); g.lineTo(q, th); } else { g.moveTo(0, q); g.lineTo(th, q); } g.stroke(); } }
  }
  function rulers() {
    ['top', 'bottom', 'left', 'right'].forEach((s) => { const c = $('#r-' + s); if (c) ruler(c, s); });
    const c = $('#r-corner'); if (c) { c.innerHTML = `${UNITS[V.unit].short}<br>${dpi()}`; c.title = `Rulers in ${UNITS[V.unit].name.toLowerCase()} · the design is ${dpi()} DPI`; }
  }
  function showPointer(e) {
    ptr = e ? { x: e.clientX, y: e.clientY } : null; lastPt = ptr; rulers();
    if (!readout) return;
    if (!e) { readout.textContent = ''; return; }
    const pr = $('#paper').getBoundingClientRect(), [W, H] = size(), u = UNITS[V.unit], pxIn = pr.width / (W / IN);
    const xi = (e.clientX - pr.left) / pxIn, yi = (e.clientY - pr.top) / pxIn, f = (v) => (V.unit === 'px' ? Math.round(v * dpi()) : +(v * u.per).toFixed(V.unit === 'mm' ? 1 : 3));
    readout.textContent = `x ${f(xi)}  y ${f(yi)} ${u.short}` + (V.unit !== 'px' ? `  ·  ${Math.round(xi * dpi())}, ${Math.round(yi * dpi())} px` : '') + ` @ ${dpi()} DPI`;
  }
  window.ABD_after = () => {
    rulers(); if (!info) return;
    info.textContent = infoText();
    if (zsel && V.zoom === 'fit' && zsel.options[0]) zsel.options[0].textContent = `Fit page (${Math.round(curK() * 100)}%)`;
    const ds = $('#dbar select[aria-label="DPI"]'); if (ds && +ds.value !== dpi()) ds.value = String(dpi());   // another design opened
  };

  // ---- a PNG at the full DPI: made in bands (each band its own small picture), squeezed as it goes, so a 2400 DPI
  // page (20,400 × 26,400 pixels) works even where one picture that size could not be made
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (parts) => { let c = 0xffffffff; for (const b of parts) for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function chunk(type, data) {
    const head = new Uint8Array(8), dv = new DataView(head.buffer), tb = new TextEncoder().encode(type);
    dv.setUint32(0, data.length); head.set(tb, 4);
    const tail = new Uint8Array(4); new DataView(tail.buffer).setUint32(0, crc32([tb, data])); return [head, data, tail];
  }
  window.ABD_bigPng = async function (d, progress) {
    const [W, H] = size(), pw = Math.round(W / IN * d), ph = Math.round(H / IN * d);
    const svg = drawSvg(W, H, false);
    const cs = new CompressionStream('deflate'), wr = cs.writable.getWriter(), idatP = new Response(cs.readable).arrayBuffer();
    const bh = Math.max(16, Math.min(2048, Math.floor(4e7 / (pw * 4)))), cv = document.createElement('canvas'); cv.width = pw;
    for (let y0 = 0; y0 < ph; y0 += bh) {
      const h = Math.min(bh, ph - y0); cv.height = h;
      const band = svg.replace(/^<svg [^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${h}" viewBox="0 ${y0 / ph * H} ${W} ${h / ph * H}" preserveAspectRatio="none">`);
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(band); await img.decode();
      const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, pw, h); g.drawImage(img, 0, 0, pw, h);
      const px = g.getImageData(0, 0, pw, h).data, rows = new Uint8Array(h * (1 + pw * 3));
      for (let y = 0, o = 0, i = 0; y < h; y++) { rows[o++] = 0; for (let x = 0; x < pw; x++, i += 4) { rows[o++] = px[i]; rows[o++] = px[i + 1]; rows[o++] = px[i + 2]; } }
      await wr.write(rows); if (progress) progress((y0 + h) / ph);
    }
    await wr.close();
    const idat = new Uint8Array(await idatP), ihdr = new Uint8Array(13), hv = new DataView(ihdr.buffer);
    hv.setUint32(0, pw); hv.setUint32(4, ph); ihdr.set([8, 2, 0, 0, 0], 8);                           // 8-bit RGB
    const phys = new Uint8Array(9), pv = new DataView(phys.buffer), ppm = Math.round(d / 0.0254); pv.setUint32(0, ppm); pv.setUint32(4, ppm); phys[8] = 1;   // its DPI, so it prints at the paper's size
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...chunk('IHDR', ihdr), ...chunk('pHYs', phys)];
    for (let i = 0; i < idat.length; i += 1 << 24) parts.push(...chunk('IDAT', idat.subarray(i, Math.min(idat.length, i + (1 << 24)))));
    parts.push(...chunk('IEND', new Uint8Array(0)));
    return { blob: new Blob(parts, { type: 'image/png' }), pw, ph };
  };

  // ---- for the menus, the ribbon and the status bar
  window.ABD_view = {
    zoom: (z) => setZoom(z), step: (d) => stepZoom(d), fit: () => setZoom('fit'),
    get k() { return curK(); }, get fitted() { return V.zoom === 'fit'; },
    get unit() { return V.unit; }, setUnit: (u) => { if (!UNITS[u]) return; V.unit = u; keepV(); rulers(); bar(); rebuildPanel(); },
    get dpi() { return dpi(); }, setDpi: (d) => { if (!DPIS.includes(+d)) return; if (typeof snap === 'function') snap(); S.dpi = +d; draw(); bar(); if (V.unit === 'px') rebuildPanel(); },
    units: () => Object.entries(UNITS).map(([k, u]) => [k, u.name]), DPIS, ZOOMS, info: () => infoText(),
  };

  // ---- wiring
  function start() {
    const view = $('#view');
    view.addEventListener('scroll', () => rulers(), { passive: true });
    view.addEventListener('pointermove', showPointer); view.addEventListener('pointerleave', () => showPointer(null));
    // Ctrl + wheel (or a trackpad pinch): smooth zoom into the point under the pointer
    view.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault();
      const k = curK(), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; setZoom(Math.max(0.1, Math.min(ZMAX, k * Math.exp(-d * 0.00095))), { x: e.clientX, y: e.clientY }); }, { passive: false });
    // pan when zoomed in: drag the desk round the page, hold Space and drag, or drag with the middle button
    let space = false, pan = null;
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { if (!space) { space = true; view.style.cursor = 'grab'; } e.preventDefault(); } });
    addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; view.style.cursor = ''; } });
    view.addEventListener('pointerdown', (e) => {
      const desk = !e.target.closest('#paper');
      if (!(e.button === 1 || (e.button === 0 && (space || desk)))) return;
      if (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight) return;   // nothing to pan
      e.preventDefault(); e.stopPropagation();
      pan = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop }; view.style.cursor = 'grabbing'; view.setPointerCapture(e.pointerId);
    }, true);
    view.addEventListener('pointermove', (e) => { if (!pan) return; view.scrollLeft = pan.l - (e.clientX - pan.x); view.scrollTop = pan.t - (e.clientY - pan.y); });
    const endPan = () => { if (pan) { pan = null; view.style.cursor = space ? 'grab' : ''; } };
    view.addEventListener('pointerup', endPan); view.addEventListener('pointercancel', endPan);
    // double-click the desk: the whole page again
    view.addEventListener('dblclick', (e) => { if (!e.target.closest('#paper')) setZoom('fit'); });
    view.title = 'Ctrl + wheel: zoom where you point · drag the desk (or Space + drag) to move round · double-click the desk: whole page';
    window.addEventListener('resize', () => rulers());
    bar(); rebuildPanel(); draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
