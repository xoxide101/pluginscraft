/* 🖼 ABDCraft (Art Border Design Craft): the original Border designer made for ShiftCraft, copied here on its own (2026-12-18).
   Everything it needs is in this folder: index.html (the designer), border_icons.js + border_icons2.js (its pictures),
   abd-host.js (keeps your designs in this browser under 'abdcraft-borders', shared with no other app).
   border_lab.orig.html is the untouched copy from shiftcraft/src/border. The plugin shows the designer in a frame;
   the page also works on its own: plugins/abdcraft/index.html. */
(function () {
  CraftPlugins.define({
    id: 'abdcraft',
    async ui(el, input, api) {
      const src = api.base + 'plugins/abdcraft/index.html';
      const H = (input && input.preset) ? '100%' : 'min(80vh, 860px)';
      const frame = api.el('iframe', { src, title: 'ABDCraft – Art Border Design',
        style: { width: '100%', height: H, minHeight: '480px', border: '1px solid rgba(127,127,127,.35)', borderRadius: '12px', background: '#fff', display: 'block' } });
      el.append(frame, api.el('div', { style: { display: 'flex', gap: '8px', marginTop: '6px', alignItems: 'center', font: '12px system-ui' } },
        api.el('a', { class: 'cpl-btn', href: src, target: '_blank', rel: 'noopener', title: 'Open the designer in a tab of its own' }, '↗ Open on its own'),
        api.el('span', { style: { opacity: '.65' } }, 'Your designs are kept in this browser as you change them (ABDCraft’s own list). Right-click anything in the designer for more.')));
    }
  });
})();
