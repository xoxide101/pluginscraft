/* ⬢ Colour hive: find a colour by its neighbours. The Honeycomb puts your colour in the middle and its nearest neighbours in rings
   around it: each of the three hex directions leans toward red, green or blue (away from the other two), one step per ring; the column
   beside it goes lighter and darker. A click moves that colour to the middle (and picks it), so you walk to the exact shade; the step
   size goes from fine to coarse; Back undoes a move. The first hive pages from the web server root (hive.html, rgb-cmyk.html,
   cockpit.html) stay as the other tabs. A picker: a pick is handed to input.onPick, and to the page as the 'craft-color' event. */
(function () {
  const C = window.CraftColor = window.CraftColor || makeColor();
  CraftPlugins.define({
    id: 'color-hive',
    async ui(el, input, api) {
      const E = api.el, B = api.base + 'plugins/color-hive/', bar = C.pickBar(E, api, input);
      const MODES = [['honey', '\u2b22 Honeycomb'], ['hive', 'First hive'], ['rgb-cmyk', 'RGB / CMYK hive'], ['cockpit', 'Fluid cockpit']];
      const H = (input && input.preset) ? '100%' : 'min(66vh, 720px)';
      const frame = E('iframe', { title: 'Colour hive', style: { width: '100%', height: H, minHeight: '360px', border: '1px solid rgba(127,127,127,.35)', borderRadius: '12px', background: '#050509', display: 'none' } });
      // ---- the Honeycomb
      const NS = 'http://www.w3.org/2000/svg', S = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
      let centre = C.parse(input && input.value) || [74, 144, 200], step = 10, rings = 5; const back = [];
      const svg = S('svg', { style: 'width:100%;height:100%;display:block;touch-action:manipulation' });
      const info = E('div', { style: { font: '12.5px ui-monospace, Consolas, monospace', minHeight: '18px', opacity: '.85' } }, 'Point at a hexagon to see its codes; click it to move it to the middle.');
      const stepSel = E('select', { class: 'cpl-input', style: { width: 'auto' }, title: 'How far apart the neighbours are' }, ...[[3, 'Step: very fine'], [6, 'Step: fine'], [10, 'Step: medium'], [18, 'Step: coarse'], [30, 'Step: very coarse']].map(([v, tx]) => E('option', { value: v, selected: v === step }, tx)));
      const ringSel = E('select', { class: 'cpl-input', style: { width: 'auto' }, title: 'How many rings of neighbours' }, ...[3, 4, 5, 6, 7].map((v) => E('option', { value: v, selected: v === rings }, v + ' rings')));
      const start = E('input', { class: 'cpl-input', placeholder: 'Start from: #22D3EE, 34 211 238 or a colour name', style: { flex: '1', minWidth: '180px' } });
      const backBtn = E('button', { class: 'cpl-btn', title: 'Back to the colour before', disabled: true }, '\u21b6 Back');
      const trail = E('div', { style: { display: 'flex', gap: '3px', flexWrap: 'wrap', minHeight: '14px' } });
      const honey = E('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        E('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' } }, start, stepSel, ringSel, backBtn),
        E('div', { style: { height: H, minHeight: '360px', border: '1px solid rgba(127,127,127,.35)', borderRadius: '12px', background: 'radial-gradient(circle at 50% 45%, #141a24, #06080c)', overflow: 'hidden' } }, svg),
        info, trail);
      const clamp = (v) => v >= -0.5 && v <= 255.5;
      const codes = (rgb) => { const c = C.info(rgb); return `${c.hex}   RGB ${c.rgb.join(', ')}   CMYK ${c.cmyk.join('%, ')}%   HSL ${c.hsl[0]}\u00b0, ${c.hsl[1]}%, ${c.hsl[2]}%`; };
      function move(rgb, keep) { if (!keep) { back.push(centre); backBtn.disabled = false; } centre = rgb.map((v) => Math.round(Math.max(0, Math.min(255, v)))); bar.show(centre); draw(); }
      function draw() {
        svg.replaceChildren(); const s = 23, w = Math.sqrt(3) * s, cells = [];
        // the honeycomb: axial (q, r); cube x = q, z = r, y = -q - r; x leans to red, y to green, z to blue (the sum stays: the same brightness)
        for (let q = -rings; q <= rings; q++) for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) {
          const x = q, z = r, y = -q - r, rgb = [centre[0] + x * step, centre[1] + y * step, centre[2] + z * step];
          cells.push({ px: w * (q + r / 2), py: 1.5 * s * r, rgb, ok: rgb.every(clamp), d: Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) });
        }
        // the lighter / darker column beside it
        const L = 2 * rings + 1, colX = w * (rings + 2.6);
        for (let k = -rings; k <= rings; k++) { const f = Math.min(1, Math.abs(k) * step * 1.6 / 255), to = k < 0 ? 255 : 0, rgb = centre.map((v) => v + (to - v) * f);; /* (blends toward white or black: always a real colour) */ cells.push({ px: colX + (k % 2 ? w / 2 : 0) * 0, py: 1.5 * s * k * (rings * 2 + 1) / L, rgb, ok: rgb.every(clamp), d: Math.abs(k), col: true }); }
        const xs = cells.map((c) => c.px), ys = cells.map((c) => c.py), pad = s + 8;
        S('text', { x: colX, y: Math.min(...ys) - s - 2, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.55)', 'font-size': 11, 'font-family': 'system-ui' }, svg).textContent = 'lighter';
        S('text', { x: colX, y: Math.max(...ys) + s + 12, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.55)', 'font-size': 11, 'font-family': 'system-ui' }, svg).textContent = 'darker';
        const lbl = (tx, deg) => { const R = w * (rings + .9), a = deg * Math.PI / 180; S('text', { x: R * Math.cos(a), y: R * Math.sin(a) + 4, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.6)', 'font-size': 12, 'font-weight': 700, 'font-family': 'system-ui' }, svg).textContent = tx; };
        lbl('more red', -30); lbl('more green', 210); lbl('more blue', 90);
        svg.setAttribute('viewBox', `${Math.min(...xs) - pad} ${Math.min(...ys) - pad - 10} ${Math.max(...xs) - Math.min(...xs) + 2 * pad} ${Math.max(...ys) - Math.min(...ys) + 2 * pad + 22}`);
        const hexPts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 180 * (60 * i - 30); return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1); }).join(' ');
        for (const c of cells) {
          const mid = c.d === 0, hx = mid ? null : C.info(c.rgb.map((v) => Math.round(v))).hex;
          const g = S('g', { style: c.ok ? 'cursor:pointer' : '' }, svg);
          const poly = S('polygon', { points: hexPts(c.px, c.py, s - 1.2), fill: c.ok ? (mid ? C.info(centre).hex : hx) : 'none', stroke: mid ? '#fff' : c.ok ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.12)', 'stroke-width': mid ? 3 : 1, 'stroke-dasharray': c.ok ? '' : '3 3' }, g);
          if (mid) S('polygon', { points: hexPts(c.px, c.py, s + 3), fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1 }, g);
          if (!c.ok) continue;
          g.addEventListener('mouseenter', () => { poly.setAttribute('stroke', '#fff'); poly.setAttribute('stroke-width', 2.5); info.textContent = (mid ? 'Middle: ' : '') + codes(c.rgb.map((v) => Math.round(v))); });
          g.addEventListener('mouseleave', () => { poly.setAttribute('stroke', mid ? '#fff' : 'rgba(0,0,0,.35)'); poly.setAttribute('stroke-width', mid ? 3 : 1); });
          g.addEventListener('click', () => { if (mid) bar.show(centre); else move(c.rgb); });
        }
        trail.replaceChildren(...back.slice(-24).map((rgb) => E('span', { title: C.info(rgb).hex, style: { width: '16px', height: '16px', borderRadius: '4px', background: C.info(rgb).hex, border: '1px solid rgba(127,127,127,.4)' } })), back.length ? E('span', { style: { fontSize: '11px', opacity: '.6', marginLeft: '4px' } }, '\u2190 where you came from') : '');
      }
      stepSel.onchange = () => { step = +stepSel.value; draw(); }; ringSel.onchange = () => { rings = +ringSel.value; draw(); };
      backBtn.onclick = () => { if (!back.length) return; centre = back.pop(); backBtn.disabled = !back.length; bar.show(centre); draw(); };
      const named = (v) => { const d = document.createElement('div'); d.style.color = ''; d.style.color = v; if (!d.style.color) return null; document.body.append(d); const m = getComputedStyle(d).color.match(/\d+/g); d.remove(); return m ? m.slice(0, 3).map(Number) : null; };
      start.addEventListener('change', () => { const rgb = C.parse(start.value) || named(start.value.trim()); if (rgb) move(rgb); else api.toast && api.toast('Not a colour: try #22D3EE, 34 211 238 or coral'); });
      window.addEventListener('craft-color', (e) => { /* (another colour tool picked: nothing to do here) */ });
      // ---- the tabs
      const tabs = E('div', { style: { display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' } });
      const go = (m) => { const hc = m === 'honey'; honey.style.display = hc ? 'flex' : 'none'; frame.style.display = hc ? 'none' : 'block'; if (!hc) frame.src = B + m + '.html';
        tabs.querySelectorAll('button').forEach((b) => { const on = b.dataset.m === m; b.style.borderColor = on ? '#22d3ee' : ''; b.style.color = on ? '#22d3ee' : ''; }); };
      tabs.append(...MODES.map(([m, tx]) => E('button', { class: 'cpl-btn', 'data-m': m, onclick: () => go(m) }, tx)));
      window.addEventListener('message', (e) => { if (e.source === frame.contentWindow && e.data && e.data.craftColor) bar.show(C.hex2rgb(e.data.craftColor)); });
      el.append(bar, tabs, honey, frame); draw(); bar.show(centre); go((input && input.mode) || 'honey');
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
