/* 🎨 Art generator: the host the generator parts expect. The generator (shapes, pictures, Generate, Kept, packs, the maths)
   lives in ../abdcraft/ and is loaded from there (one copy, shared with the border designer). In ABDCraft those parts put
   their buttons on the ribbon through window.ABD (addCmd, addCtl, addTab); here this small host collects them instead,
   and artgen.js lays them out as the page’s own toolbar. Nothing of the border designer is needed. */
(function () {
  'use strict';
  const CMD = {}, CTL = {}, TABS = [], HOOKS = [];
  window.ABD = {
    addCmd: (id, def) => { CMD[id] = def; }, addCtl: (name, fn) => { CTL[name] = fn; }, addTab: (key, name, groups) => { TABS.push({ key, name, groups }); },
    addMenuItem() {}, addGroup() {}, onUpdate: (f) => HOOKS.push(f), update: () => HOOKS.forEach((f) => { try { f(); } catch (e) {} }), repaint() {},
    run: (id, ...a) => { const c = CMD[id]; return c && c.run ? c.run(...a) : undefined; }, ico: () => '', icons: {},
    commands: () => Object.entries(CMD).map(([id, c]) => ({ id, label: c.l, tip: c.tip || '' })),
    artgen: { CMD, CTL, TABS },   // for artgen.js
  };
})();
