/* 🎨 Colour reference: the named colours (basic, greyscale, UI, status) with HEX, RGB, CMYK and HSL; type any colour to see its codes.
   A picker: a click picks a colour (copy buttons; handed to input.onPick, and to the page as the 'craft-color' event).
   From the colour page that was at the root of the web server (color.html, kept here as original-color.html). */
(function () {
  const PAL = [["Basic", "Red", "#FF0000"], ["Basic", "Green", "#00FF00"], ["Basic", "Blue", "#0000FF"], ["Basic", "Yellow", "#FFFF00"], ["Basic", "Magenta", "#FF00FF"], ["Basic", "Cyan", "#00FFFF"], ["Grayscale", "Black", "#000000"], ["Grayscale", "Dark Gray", "#1A1A1A"], ["Grayscale", "Gray", "#2A2A2A"], ["Grayscale", "Medium Gray", "#555555"], ["Grayscale", "Light Gray", "#AAAAAA"], ["Grayscale", "White", "#FFFFFF"], ["UI", "Deep Indigo", "#1A1A2E"], ["UI", "Dark Blue", "#16213E"], ["UI", "Steel Blue", "#0F3460"], ["UI", "Purple Rose", "#53354A"], ["UI", "Crimson Purple", "#903749"], ["UI", "Soft Red", "#E84545"], ["Status", "Status OK", "#4CFF4C"], ["Status", "Status Down", "#FF4C4C"], ["Status", "Status Unknown", "#AAAAAA"]];
  const C = window.CraftColor = window.CraftColor || makeColor();
  CraftPlugins.define({
    id: 'colors',
    async run(input) { const rgb = C.parse(input && (input.value ?? input)); if (!rgb) throw new Error('Not a colour: try #22D3EE or 34, 211, 238'); return C.info(rgb); },
    async ui(el, input, api) {
      const E = api.el, bar = C.pickBar(E, api, input), pal = (window.CraftColorPalette || PAL);
      const q = E('input', { class: 'cpl-input', placeholder: 'Any colour: #22D3EE or 34, 211, 238', style: { width: '100%', marginBottom: '10px' } });
      q.addEventListener('input', () => { const rgb = C.parse(q.value); if (rgb) bar.show(rgb); });
      const groups = {}; pal.forEach(([g, n, h]) => (groups[g] = groups[g] || []).push([n, h]));
      el.append(bar, q, ...Object.entries(groups).map(([g, list]) => E('div', { style: { marginBottom: '12px' } }, E('div', { style: { fontWeight: '700', margin: '4px 2px 6px', opacity: '.8' } }, g),
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '8px' } }, ...list.map(([n, h]) => E('button', { title: n + ' ' + h, style: { cursor: 'pointer', textAlign: 'left', padding: '6px', borderRadius: '10px', border: '1px solid rgba(127,127,127,.3)', background: 'transparent', color: 'inherit', font: 'inherit' }, onclick: () => bar.show(C.hex2rgb(h), n) },
          E('div', { style: { height: '34px', borderRadius: '7px', background: h, border: '1px solid rgba(127,127,127,.25)', marginBottom: '5px' } }), E('div', { style: { fontSize: '12px', fontWeight: '600' } }, n), E('div', { style: { font: '11px ui-monospace, Consolas, monospace', opacity: '.75' } }, h)))))));
      const start = C.parse(input && input.value); if (start) { q.value = input.value; bar.show(start); }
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
