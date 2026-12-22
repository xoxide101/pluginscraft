/* ◈ GeoCraft (Geometric Drawing, Stencils, Shodō & Visual Filter Studio) — PluginsCraft integration
 * Full-page studio at ../geocraft/index.html PLUS an instant Asset Picker showing saved GeoCraft
 * Borders, Backgrounds, Artwork, Designs, User Shapes, and Custom Gradients shared via localStorage! */
(function () {
  const ASSET_KEY = 'craft-geocraft-assets';
  const SHAPE_KEY = 'craft-geocraft-shapes';
  const GRAD_KEY = 'craft-geocraft-gradients';
  const ls = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };

  CraftPlugins.define({
    id: 'geocraft',
    page: '../geocraft/index.html',
    async run(input) {
      const role = (typeof input === 'string' ? input : (input && input.role)) || '';
      const assets = ls(ASSET_KEY).filter((a) => !role || String(a.role || '').toLowerCase() === role.toLowerCase());
      return {
        assets,
        shapes: ls(SHAPE_KEY),
        gradients: ls(GRAD_KEY),
      };
    },
    async ui(el, input, api) {
      const E = api.el;
      const studioUrl = new URL('../geocraft/index.html', api.base).href;
      const assets = ls(ASSET_KEY);
      const shapes = ls(SHAPE_KEY);
      const grads = ls(GRAD_KEY);

      el.append(
        E('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px', font: '13px system-ui' } },
          E('a', { class: 'cpl-btn', href: studioUrl, target: '_blank', rel: 'noopener' }, '◈ Open GeoCraft Studio'),
          E('span', { style: { opacity: '.75', fontSize: '12px' } }, `${assets.length} saved asset(s) · ${shapes.length} user shape(s) · ${grads.length} custom gradient(s)`))
      );

      if (!assets.length) {
        el.append(E('div', { style: { fontSize: '12px', opacity: '.75', padding: '10px', border: '1px dashed rgba(127,127,127,.4)', borderRadius: '6px' } },
          'No GeoCraft assets saved yet. Open GeoCraft Studio → 📦 Export → "Save to Plugin Library" (Border, Background, Artwork, or Design) to share across all Craft apps.'));
        return;
      }

      const grid = E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px' } });
      assets.forEach((a) => {
        const prev = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg);
        const dl = (txt, ext, mime) => {
          const b = new Blob([txt], { type: mime });
          const ln = document.createElement('a'); ln.href = URL.createObjectURL(b); ln.download = (a.slug || 'geocraft') + '.' + ext; ln.click();
          setTimeout(() => URL.revokeObjectURL(ln.href), 4000);
        };
        grid.append(E('div', { style: { border: '1px solid rgba(127,127,127,.35)', borderRadius: '7px', padding: '6px', display: 'grid', gap: '5px', background: 'rgba(15,23,42,.04)' } },
          E('img', { src: prev, alt: a.name, style: { width: '100%', height: '96px', objectFit: 'contain', background: '#fff', borderRadius: '4px' } }),
          E('div', { style: { fontWeight: '700', fontSize: '11.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, a.name),
          E('div', { style: { fontSize: '10px', opacity: '.7' } }, `${a.role} · ${a.savedAt || ''}`),
          E('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } },
            E('button', { class: 'cpl-btn', style: { fontSize: '10px', padding: '2px 6px' }, onclick: () => { api.copy(a.svg); api.toast('Copied lossless SVG'); } }, '📋 SVG'),
            E('button', { class: 'cpl-btn', style: { fontSize: '10px', padding: '2px 6px' }, onclick: () => dl(a.svg, 'svg', 'image/svg+xml') }, '⬇ SVG'),
            a.md ? E('button', { class: 'cpl-btn', style: { fontSize: '10px', padding: '2px 6px' }, onclick: () => dl(a.md, 'md', 'text/markdown') }, '⬇ MD') : null)));
      });
      el.append(grid);
    }
  });
})();
