/* 🖼 Clip art: the Craft clip-art picker (clipart-picker.js, window.CraftClipartPicker) as a tool: browse the clip-art server,
   this browser's library and My pictures; the picture chosen can be copied, saved (PNG, or SVG when it has one) or its link copied.
   The same picker is in every Craft app (Insert › Clip art; the Craft editor's 🖼 Clip art and its background panel).
   As a command: run({ q, category, limit }) searches the clip-art server beside this site → [{ name, category, tags, png, svg, thumb }]. */
(function () {
  const load = (api, f) => new Promise((ok) => { const s = document.createElement('script'); s.src = api.base + f; s.onload = s.onerror = () => ok(); document.head.append(s); });
  const serverOf = (api) => new URL('../clipartcraft/server', api.base).href;   // (the clip-art server beside PluginsCraft on this website)
  CraftPlugins.define({
    id: 'clipart',
    async run(input, api) {
      const o = typeof input === 'string' ? { q: input } : (input || {}), q = o.q ?? o.value ?? '';
      const u = `${serverOf(api)}/api/items?limit=${Math.min(200, +o.limit || 40)}&q=${encodeURIComponent(q)}${o.category ? '&category=' + encodeURIComponent(o.category) : ''}`;
      const r = await (await fetch(u)).json();
      return { total: r.total, items: (r.items || []).map((x) => ({ name: x.name, category: x.category, style: x.style, tags: x.tags, png: x.links && x.links.png, svg: x.links && x.links.svg, thumb: x.links && x.links.thumb })) };
    },
    async ui(el, input, api) {
      if (!window.CraftClipartPicker) await load(api, 'clipart-picker.js');
      const P = window.CraftClipartPicker; if (!P) { el.textContent = 'The clip-art picker (clipart-picker.js) did not load.'; return; }
      const E = api.el, view = E('div', { style: { display: 'grid', gap: '8px', justifyItems: 'start' } });
      const show = (pic) => {
        const url = URL.createObjectURL(pic.png || pic.file), name = pic.name || 'clip art';
        const save = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\/:*?"<>|]+/g, ' ') + '.' + ext; a.click(); };
        view.replaceChildren(E('img', { src: url, alt: name, style: { maxWidth: 'min(100%, 360px)', maxHeight: '300px', background: 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/16px 16px', borderRadius: '8px', border: '1px solid rgba(127,127,127,.4)' } }),
          E('div', null, E('b', null, name), pic.category ? ' · ' + pic.category : '', pic.width ? ` · ${pic.width} × ${pic.height}` : ''),
          E('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
            E('button', { class: 'cpl-btn', onclick: async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pic.png || pic.file })]); api.toast && api.toast('Copied the picture'); } catch (e) { api.toast && api.toast('Copy failed: ' + e.message); } } }, '📋 Copy picture'),
            E('button', { class: 'cpl-btn', onclick: () => save(pic.png || pic.file, 'png') }, '⬇ Save PNG'),
            pic.svg ? E('button', { class: 'cpl-btn', onclick: () => save(new Blob([pic.svg], { type: 'image/svg+xml' }), 'svg') }, '⬇ Save SVG') : null,
            E('button', { class: 'cpl-btn', onclick: () => P.open({ app: 'PluginsCraft', svg: true, onPick: show }) }, '🖼 Another…')));
      };
      el.append(E('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' } },
        E('button', { class: 'cpl-btn', onclick: () => P.open({ app: 'PluginsCraft', svg: true, onPick: show }) }, '🖼 Open the clip-art library')), view);
      P.open({ app: 'PluginsCraft', svg: true, onPick: show });
    }
  });
})();
