/* ⬢ Colour hive: the hive engines that were at the root of the web server (Hive, RGB / CMYK hive, Fluid hex cockpit), each its own
   page here (hive.html, rgb-cmyk.html, cockpit.html: untouched but for a small bridge at the end). A picker: a click on a hexagon picks
   its colour (the HEX the page shows), shown with its codes; handed to input.onPick, and to the page as the 'craft-color' event. */
(function () {
  const C = window.CraftColor = window.CraftColor || makeColor();
  CraftPlugins.define({
    id: 'color-hive',
    async ui(el, input, api) {
      const E = api.el, B = api.base + 'plugins/color-hive/', bar = C.pickBar(E, api, input), MODES = [['hive', '⬢ Hive'], ['rgb-cmyk', '🎚 RGB / CMYK hive'], ['cockpit', '🛸 Fluid cockpit']];
      const frame = E('iframe', { title: 'Colour hive', style: { width: '100%', height: (input && input.preset) ? '100%' : 'min(66vh, 720px)', minHeight: '360px', border: '1px solid rgba(127,127,127,.35)', borderRadius: '12px', background: '#050509', display: 'block' } });
      const tabs = E('div', { style: { display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' } });
      const go = (m) => { frame.src = B + m + '.html'; tabs.querySelectorAll('button').forEach((b) => { const on = b.dataset.m === m; b.style.borderColor = on ? '#22d3ee' : ''; b.style.color = on ? '#22d3ee' : ''; }); };
      tabs.append(...MODES.map(([m, t]) => E('button', { class: 'cpl-btn', 'data-m': m, onclick: () => go(m) }, t)));
      window.addEventListener('message', (e) => { if (e.source === frame.contentWindow && e.data && e.data.craftColor) bar.show(C.hex2rgb(e.data.craftColor)); });
      el.append(bar, tabs, frame); go((input && input.mode) || 'cockpit');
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
