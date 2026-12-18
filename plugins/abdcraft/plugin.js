/* 🖼 ABDCraft (Art Border Design Craft): a full-page tool, never a dialog. Its page is plugins/abdcraft/index.html and it
   runs on its own; choosing the tool goes to that page (in this tab on the PluginsCraft page, a new tab from other apps).
   Folder: index.html (the designer: the original ShiftCraft Border designer, copied 2026-12-18), border_icons.js +
   border_icons2.js (its pictures), abd-host.js (keeps your designs in this browser as 'abdcraft-borders', shared with no
   other app), reference/border_lab.html (the untouched original, for comparing while it is reworked). */
(function () {
  CraftPlugins.define({
    id: 'abdcraft',
    page: 'plugins/abdcraft/index.html',
    async ui(el, input, api) {
      const src = api.base + 'plugins/abdcraft/index.html';
      const here = /\/pluginscraft\/(index\.html)?$/.test(location.pathname) || /\/pluginscraft\/view\.html/.test(location.pathname);
      el.append(api.el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', font: '13px system-ui' } },
        api.el('a', { class: 'cpl-btn', href: src, target: here ? '_self' : '_blank', rel: 'noopener', title: 'ABDCraft is a full page of its own' }, '🖼 Open ABDCraft'),
        api.el('span', { style: { opacity: '.7' } }, 'Art Border Design: a full page of its own.')));
      if (here) location.assign(src);   // on the PluginsCraft page: straight to the full page
    }
  });
})();
