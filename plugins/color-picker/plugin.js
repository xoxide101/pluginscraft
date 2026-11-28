/* 🖌 Colour picker: the standard pickers, by how many colours the screen has: 2, 4 (CGA), 16, 64 (EGA), 216 (web-safe), 256 (xterm),
   512 (9-bit, Atari ST), 4096 (12-bit, Atari STE / Amiga), 32 768 (15-bit), 65 536 (16-bit) and 16.7 million (true colour).
   Hold the mouse button and move: the colour under the pointer shows; let go to pick it. The big depths use the square and hue bar,
   snapped to that depth. Now the Craft colour tool (craft-color-tool.js): choose the visual (rings, wheels, squares, spectrums, channels, sliders, an Office-style menu, honeycomb, paint grid, swatches, harmony, schemes, a picture), the palette and the colour depth, or tell it them (input: visual, palette, bits, visuals, palettes, bitsList, lock). Art media (highlighter, neon, crayon, watercolour, pastel, marker, pencil, chalk, oil, ink: craft-colors.js) are palettes too. A picker for every app: window.CraftColorPicker.mount(el, { depth, value, onPick }) and .quantize(rgb, depth);
   in the plugin a pick is handed to input.onPick and to the page as the 'craft-color' event. */
(function () {
  const loadMedia = (api) => window.CraftMedia ? Promise.resolve() : new Promise((ok) => { const s = document.createElement('script'); s.src = api.base + 'craft-colors.js'; s.onload = s.onerror = () => ok(); document.head.append(s); });   // (the art media: the shared craft-colors.js)
  const loadTool = (api) => window.CraftColorTool ? Promise.resolve() : new Promise((ok) => { const s = document.createElement('script'); s.src = api.base + 'craft-color-tool.js'; s.onload = s.onerror = () => ok(); document.head.append(s); });   // (the colour tool: craft-color-tool.js)
  const C = window.CraftColor = window.CraftColor || makeColor();
  const lv = (n) => Array.from({ length: n }, (_, i) => Math.round(i * 255 / (n - 1)));
  const cube = (n) => { const L = lv(n), out = []; for (const r of L) for (const g of L) for (const b of L) out.push([r, g, b]); return out; };
  const X16 = ['000000', '800000', '008000', '808000', '000080', '800080', '008080', 'C0C0C0', '808080', 'FF0000', '00FF00', 'FFFF00', '0000FF', 'FF00FF', '00FFFF', 'FFFFFF'].map((h) => C.hex2rgb(h));
  const xterm = () => { const L = [0, 95, 135, 175, 215, 255], out = X16.slice(); for (const r of L) for (const g of L) for (const b of L) out.push([r, g, b]); for (let i = 0; i < 24; i++) { const v = 8 + i * 10; out.push([v, v, v]); } return out; };
  const DEPTHS = [
    { id: '2', name: '2 colours (black and white)', pal: () => [[0, 0, 0], [255, 255, 255]] },
    { id: '4', name: '4 colours (CGA)', pal: () => ['000000', '55FFFF', 'FF55FF', 'FFFFFF'].map((h) => C.hex2rgb(h)) },
    { id: '16', name: '16 colours (the classic 16)', pal: () => X16 },
    { id: '64', name: '64 colours (EGA)', pal: () => cube(4), cols: 16 },
    { id: '216', name: '216 colours (web-safe)', pal: () => cube(6), cols: 18 },
    { id: '256', name: '256 colours (xterm)', pal: xterm, cols: 16 },
    { id: '512', name: '512 colours (9-bit, Atari ST)', bits: [3, 3, 3], slices: 8 },
    { id: '4096', name: '4 096 colours (12-bit, Atari STE / Amiga)', bits: [4, 4, 4], slices: 16 },
    { id: '32768', name: '32 768 colours (15-bit)', bits: [5, 5, 5], square: true },
    { id: '65536', name: '65 536 colours (16-bit)', bits: [5, 6, 5], square: true },
    { id: '16m', name: '16.7 million colours (true colour)', bits: [8, 8, 8], square: true }
  ];
  function addMedia() {   // the art media (when craft-colors.js is there) as palettes after the screen depths
    if (!window.CraftMedia || DEPTHS.some((d) => d.media)) return;
    for (const m of window.CraftMedia.sets) DEPTHS.push({ id: 'media:' + m.id, name: m.icon + ' ' + m.name + ' (' + m.colours.length + ')', media: m.id, pal: () => m.colours.map(([, h]) => C.hex2rgb(h)), names: m.colours.map(([n]) => n) });
  }
  const byId = (id) => DEPTHS.find((d) => d.id === String(id)) || DEPTHS[DEPTHS.length - 1];
  function quantize(rgb, depth) {   // the nearest colour this depth can show
    const d = byId(depth);
    if (d.bits) return rgb.map((v, i) => { const n = (1 << d.bits[i]) - 1; return Math.round(Math.round(v / 255 * n) * 255 / n); });
    let best = null, bd = 1e9; for (const p of d.pal()) { const e = (p[0] - rgb[0]) ** 2 + (p[1] - rgb[1]) ** 2 + (p[2] - rgb[2]) ** 2; if (e < bd) { bd = e; best = p; } } return best.slice();
  }
  const hsv2rgb = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; };
  const rgb2hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx]; };

  // the picker itself: el gets the depth menu, the picking area, the colour under the pointer; onPick(rgb) when you let go
  function mount(el, opts) {
    opts = opts || {}; const D = document, mk = (t, st, tx) => { const e = D.createElement(t); if (st) e.style.cssText = st; if (tx != null) e.textContent = tx; return e; };
    let depth = byId(opts.depth || '256'), cur = C.parse(opts.value) || [74, 144, 200], hue = 0;
    const top = mk('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px');
    const sel = mk('select'); sel.className = 'cpl-input'; sel.style.width = 'auto'; sel.title = 'How many colours';
    addMedia(); const gScr = mk('optgroup'), gArt = mk('optgroup'); gScr.label = 'Screen colours'; gArt.label = 'Art media';
    for (const d of DEPTHS) { const o = mk('option', null, d.name); o.value = d.id; (d.media ? gArt : gScr).append(o); } sel.append(gScr); if (gArt.children.length) sel.append(gArt);
    const was = mk('div', 'display:flex;align-items:center;gap:6px;font:12px ui-monospace,Consolas,monospace');
    const sw = (c) => mk('span', 'width:34px;height:22px;border-radius:6px;border:1px solid rgba(127,127,127,.5);display:inline-block;background:' + c);
    const oldSw = sw(C.info(cur).hex), newSw = sw(C.info(cur).hex), under = mk('span', 'min-width:110px', C.info(cur).hex);
    was.append(mk('span', 'opacity:.65', 'was'), oldSw, mk('span', 'opacity:.65', 'now'), newSw, under);
    top.append(sel, was);
    const area = mk('div', 'position:relative;user-select:none;touch-action:none');
    const hint = mk('div', 'font-size:11.5px;opacity:.65;margin-top:6px', 'Hold the mouse button and move: the colour under the pointer shows; let go to pick it.');
    el.append(top, area, hint);
    const show = (rgb) => { const h = C.info(rgb.map(Math.round)).hex; newSw.style.background = h; under.textContent = h; };
    const pick = (rgb) => { rgb = rgb.map(Math.round); cur = rgb; oldSw.style.background = C.info(rgb).hex; show(rgb); opts.onPick && opts.onPick(rgb, depth.id); };
    // dragging: down starts, moving shows, up picks (the same for the mouse, a pen or a finger)
    function drag(target, at) {
      let on = false;
      target.addEventListener('pointerdown', (e) => { on = true; target.setPointerCapture(e.pointerId); const c = at(e); if (c) show(c); e.preventDefault(); });
      target.addEventListener('pointermove', (e) => { const c = at(e); if (c) { show(c); target.style.cursor = 'crosshair'; } });
      target.addEventListener('pointerup', (e) => { if (!on) return; on = false; const c = at(e); if (c) pick(c); });
      target.addEventListener('pointerleave', () => { if (!on) show(cur); });
    }
    function draw() {
      area.replaceChildren(); const W = Math.max(260, Math.min(el.clientWidth || 520, 720));
      if (depth.media) {   // an art medium: its swatches drawn as that medium (wax, wash, chalk, glow...), with their names
        const pal = depth.pal(), grid = mk('div', 'display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px'); area.append(grid);
        pal.forEach((p, i) => { const c = mk('div', 'border-radius:10px;overflow:hidden;border:1px solid rgba(127,127,127,.35);cursor:crosshair'); c.dataset.i = i;
          const face = mk('div', 'height:54px'); window.CraftMedia.swatch(face, C.info(p).hex, depth.media); face.dataset.i = i;
          const nm = mk('div', 'font:11px system-ui,sans-serif;padding:4px 6px;background:#fbfbf7;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', depth.names[i]); nm.dataset.i = i;
          c.append(face, nm); grid.append(c); });
        drag(grid, (e) => { const t = document.elementFromPoint(e.clientX, e.clientY), i = t && t.dataset ? t.dataset.i : null; return i != null && grid.contains(t) ? pal[+i] : null; });
        return;
      }
      if (depth.pal) {   // a palette: a grid of swatches
        const pal = depth.pal(), cols = depth.cols || Math.min(pal.length, 8), size = Math.max(14, Math.min(64, Math.floor((W - 2) / cols)));
        const cv = mk('canvas', 'display:block;border-radius:8px;border:1px solid rgba(127,127,127,.35)'); const rows = Math.ceil(pal.length / cols);
        cv.width = cols * size; cv.height = rows * size; const g = cv.getContext('2d');
        pal.forEach((p, i) => { g.fillStyle = C.info(p).hex; g.fillRect((i % cols) * size, Math.floor(i / cols) * size, size, size); });
        g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(i * size + .5, 0); g.lineTo(i * size + .5, rows * size); g.stroke(); } for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(0, j * size + .5); g.lineTo(cols * size, j * size + .5); g.stroke(); }
        area.append(cv); drag(cv, (e) => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * cols), y = Math.floor((e.clientY - r.top) / r.height * rows), i = y * cols + x; return x >= 0 && x < cols && y >= 0 && pal[i] ? pal[i] : null; });
        return;
      }
      if (depth.slices) {   // a colour cube in slices: one tile per blue level, red across, green down
        const n = depth.slices, L = lv(n), tc = Math.ceil(Math.sqrt(n * 2)), tr = Math.ceil(n / tc), gap = 6, cell = Math.max(2, Math.floor((W - gap * (tc - 1)) / tc / n)), tw = cell * n;
        const cv = mk('canvas', 'display:block'); cv.width = tc * tw + (tc - 1) * gap; cv.height = tr * tw + (tr - 1) * gap; const g = cv.getContext('2d');
        for (let b = 0; b < n; b++) { const ox = (b % tc) * (tw + gap), oy = Math.floor(b / tc) * (tw + gap); for (let r = 0; r < n; r++) for (let gg = 0; gg < n; gg++) { g.fillStyle = C.info([L[r], L[gg], L[b]]).hex; g.fillRect(ox + r * cell, oy + gg * cell, cell, cell); } }
        area.append(cv, mk('div', 'font-size:11px;opacity:.6;margin-top:4px', 'One tile per blue level (none to full); in each tile red goes across, green goes down.'));
        drag(cv, (e) => { const rc = cv.getBoundingClientRect(), px = (e.clientX - rc.left) * cv.width / rc.width, py = (e.clientY - rc.top) * cv.height / rc.height, tx = Math.floor(px / (tw + gap)), ty = Math.floor(py / (tw + gap)), b = ty * tc + tx, ix = px - tx * (tw + gap), iy = py - ty * (tw + gap);
          if (b < 0 || b >= n || tx >= tc || ix < 0 || iy < 0 || ix >= tw || iy >= tw) return null; return [L[Math.floor(ix / cell)], L[Math.floor(iy / cell)], L[b]]; });
        return;
      }
      // the square (saturation across, brightness down) and the hue bar, snapped to the depth
      const S = Math.min(W - 50, 360), row = mk('div', 'display:flex;gap:12px;align-items:flex-start');
      const sq = mk('canvas', 'display:block;border-radius:8px;border:1px solid rgba(127,127,127,.35)'), hb = mk('canvas', 'display:block;border-radius:8px;border:1px solid rgba(127,127,127,.35)');
      sq.width = sq.height = S; hb.width = 28; hb.height = S; row.append(sq, hb); area.append(row);
      const paintSq = () => { const g = sq.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = quantize(hsv2rgb(hue, x / (S - 1), 1 - y / (S - 1)), depth.id), i = (y * S + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
        const [, s, v] = rgb2hsv(...cur); g.strokeStyle = v > .5 ? '#000' : '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(s * (S - 1), (1 - v) * (S - 1), 7, 0, 7); g.stroke(); };
      const paintHue = () => { const g = hb.getContext('2d'); for (let y = 0; y < S; y++) { g.fillStyle = C.info(quantize(hsv2rgb(y / S * 360, 1, 1), depth.id)).hex; g.fillRect(0, y, 28, 1); } const y = hue / 360 * S; g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(1, y - 3, 26, 6); };
      hue = rgb2hsv(...cur)[0]; paintSq(); paintHue();
      const sqAt = (e) => { const r = sq.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); return quantize(hsv2rgb(hue, x, 1 - y), depth.id); };
      drag(sq, sqAt); sq.addEventListener('pointerup', () => paintSq());
      let hOn = false; const hueAt = (e) => { const r = hb.getBoundingClientRect(); hue = Math.max(0, Math.min(359.9, (e.clientY - r.top) / r.height * 360)); paintHue(); paintSq(); };
      hb.addEventListener('pointerdown', (e) => { hOn = true; hb.setPointerCapture(e.pointerId); hueAt(e); }); hb.addEventListener('pointermove', (e) => { if (hOn) hueAt(e); }); hb.addEventListener('pointerup', () => { hOn = false; });
    }
    sel.value = depth.id; sel.onchange = () => { depth = byId(sel.value); cur = quantize(cur, depth.id); show(cur); draw(); opts.onDepth && opts.onDepth(depth.id); };
    draw();
    return { set(v) { const rgb = C.parse(v); if (rgb) { cur = quantize(rgb, depth.id); oldSw.style.background = C.info(cur).hex; show(cur); draw(); } }, depth: () => depth.id };
  }
  window.CraftColorPicker = { depths: DEPTHS.map((d) => ({ id: d.id, name: d.name })), quantize, mount };
  CraftPlugins.define({
    id: 'color-picker',
    async run(input) { const rgb = C.parse(input && (input.value ?? input)); if (!rgb) throw new Error('Not a colour: try #22D3EE or 34, 211, 238'); const out = {}; for (const d of DEPTHS) out[d.id] = C.info(quantize(rgb, d.id)).hex; return Object.assign(C.info(rgb), { atDepth: out }); },
    async ui(el, input, api) {   // the Craft colour tool, full size: visual, palette and colour depth to choose (or told by input)
      await loadMedia(api); addMedia(); await loadTool(api);
      const bar = C.pickBar(api.el, api, input), box = document.createElement('div'); el.append(bar, box);
      const T = window.CraftColorTool;
      if (!T) { let keep = null; try { keep = localStorage.getItem('craft-picker-depth'); } catch (e) {} box.textContent = ''; mount(box, { depth: (input && input.depth) || keep || '256', value: input && input.value, onPick: (rgb) => bar.show(rgb) }); return; }
      T.register('count', { name: 'By colour count (the first picker)', group: 'Sets', kind: 'free', make: (area, tool) => {   // the classic one: its own depth list, cube slices
        let keep = null; try { keep = localStorage.getItem('craft-picker-depth'); } catch (e) {}
        const host = document.createElement('div'); host.style.width = '100%'; area.append(host);
        mount(host, { depth: (input && input.depth) || keep || '256', value: tool.hex(), onPick: (rgb) => tool.setRGB(rgb, 'pick'), onDepth: (d) => { try { localStorage.setItem('craft-picker-depth', d); } catch (e) {} } });
        return { update() {} }; } });
      const o = Object.assign({}, input || {}); delete o.preset;
      const t = T.mount(box, Object.assign(o, { toast: api.toast, onPick: (c) => bar.show(c.rgb, c.name) }));
      if (input && input.value) bar.show(t.get().rgb);
    }
  });
  // the colour helpers both colour tools share (window.CraftColor)
  function makeColor() {
    const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
    const rgb2cmyk = (r, g, b) => { const R = r / 255, G = g / 255, B = b / 255, k = 1 - Math.max(R, G, B); if (k >= 1) return [0, 0, 0, 100]; return [(1 - R - k) / (1 - k), (1 - G - k) / (1 - k), (1 - B - k) / (1 - k), k].map((v) => Math.round(v * 100)); };
    const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; };
    const parse = (v) => { v = String(v || '').trim(); let m = v.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i); if (m) return hex2rgb(m[1]); m = v.match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})/); return m ? [+m[1], +m[2], +m[3]].map((x) => Math.min(255, x)) : null; };
    const info = (rgb) => { const [r, g, b] = rgb; return { hex: rgb2hex(r, g, b), rgb: [r, g, b], cmyk: rgb2cmyk(r, g, b), hsl: rgb2hsl(r, g, b) }; };
    function pickBar(E, api, input) {   // the colour big, its codes, copy buttons; a pick goes to whoever asked (input.onPick) and to the page (craft-color)
      const sw = E('div', { style: { width: '64px', height: '64px', borderRadius: '12px', border: '1px solid rgba(127,127,127,.4)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), 0 6px 14px rgba(0,0,0,.35)', flex: '0 0 auto', background: 'repeating-conic-gradient(#3333 0 25%, transparent 0 50%) 0 0 / 12px 12px' } });
      const codes = E('div', { style: { font: '13px ui-monospace, Consolas, monospace', lineHeight: '1.6', flex: '1', minWidth: '0' } }, 'Click a colour to pick it.');
      const btns = E('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } });
      const bar = E('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', padding: '10px', borderRadius: '12px', border: '1px solid rgba(127,127,127,.3)', marginBottom: '10px' } }, sw, codes, btns);
      const copy = (t) => navigator.clipboard.writeText(t).then(() => api.toast && api.toast('Copied ' + t), () => {});
      bar.show = (rgb, name) => { const c = info(rgb); sw.style.background = c.hex;
        codes.replaceChildren(...(name ? [E('b', null, name), E('br')] : []), 'HEX ', E('b', null, c.hex), E('br'), 'RGB ' + c.rgb.join(', '), E('br'), 'CMYK ' + c.cmyk.join('%, ') + '%', E('br'), `HSL ${c.hsl[0]}°, ${c.hsl[1]}%, ${c.hsl[2]}%`);
        btns.replaceChildren(...[['HEX', c.hex], ['RGB', `rgb(${c.rgb.join(', ')})`], ['HSL', `hsl(${c.hsl[0]}, ${c.hsl[1]}%, ${c.hsl[2]}%)`]].map(([k, v]) => E('button', { class: 'cpl-btn', style: { fontSize: '11.5px', padding: '2px 8px' }, onclick: () => copy(v) }, '⧉ ' + k)));
        if (input && typeof input.onPick === 'function') input.onPick(c); window.dispatchEvent(new CustomEvent('craft-color', { detail: c })); return c; };
      return bar;
    }
    return { hex2rgb, rgb2hex, rgb2cmyk, rgb2hsl, parse, info, pickBar };
  }
})();
