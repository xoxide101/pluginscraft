/* 🎨 Art generator as a tool: the generator page (shapes, flowers, occasions, styles and every picture, packs of SVG, PNG
   and JPG with the maths, sending to ClipArtCraft) in a frame, and as a command:
     run({ section, subject, fam, n, seed, look, mode }) → { items: [{ name, fam, seed, code, svg }] }
     run('sections') → the sections and their subjects
   The generator parts are shared with the border designer (../abdcraft/), one copy. */
(function () {
  let frame = null;
  const page = (api) => new URL('plugins/artgen/index.html', api.base).href;   // api.base = the PluginsCraft folder
  function hidden(api) {   // one hidden copy of the page for run()
    if (frame) return frame;
    frame = new Promise((ok, no) => { const f = document.createElement('iframe'); f.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;border:0';
      f.src = page(api); f.onload = () => { const t0 = Date.now(), wait = () => { const A = f.contentWindow && f.contentWindow.ARTGEN; if (A) ok(A); else if (Date.now() - t0 > 15000) no(new Error('The art generator did not start')); else setTimeout(wait, 100); }; wait(); };
      document.body.append(f); });
    return frame;
  }
  CraftPlugins.define({
    id: 'artgen',
    async run(input, api) {
      const A = await hidden(api);
      if (input === 'sections') return { sections: A.sections() };
      const o = typeof input === 'string' ? { subject: input } : (input || {});
      return { items: A.make(o) };
    },
    ui(el, input, api) {
      el.append(api.el('iframe', { src: page(api), title: 'Art generator', style: { width: '100%', height: '78vh', border: '1px solid rgba(127,127,127,.35)', borderRadius: '8px', background: '#fff' } }));
    }
  });
})();
