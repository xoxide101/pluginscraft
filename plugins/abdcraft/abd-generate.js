/* ABDCraft: the Generate ribbon tab. Every shape the generators make, in families, as live thumbnails drawn by the same
   maths: click one to open the Shape maker on it (sliders, Mix, Ten ideas, layers). The look (colour, black and white,
   one ink) applies to the thumbnails and to what opens. New shape plugins (ABD_geo.addShape) show up by themselves
   under “More” until they are given a family here. */
(function () {
  'use strict';
  if (!window.ABD || !window.ABD_geo || !ABD.addTab) return;
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  const FAMS = [
    ['xmas', 'Christmas & winter', ['tree', 'snow', 'crystal', 'wreath', 'bauble', 'cane', 'star', 'bell', 'holly', 'gift']],
    ['flowers', 'Flowers', ['flower', 'rose', 'peony', 'daisy', 'sunflower', 'lily', 'dahlia', 'poppy', 'hibiscus']],
    ['plants', 'Trees & plants', ['leafy', 'canopy', 'shrub', 'conifer', 'palm', 'leaf1']],
  ];
  const KEY = 'abdcraft-gen-look';
  let look = (() => { try { return localStorage.getItem(KEY) || 'colour'; } catch (e) { return 'colour'; } })();
  const FAM = () => (window.ABD_geo && ABD_geo.shapes) || {};
  const label = (id) => { const s = FAM()[id]; return s ? s.l : ({ bauble: 'Bauble', cane: 'Candy cane', star: 'Christmas star', bell: 'Bell', holly: 'Holly', gift: 'Gift box' }[id] || id); };
  const cache = new Map();
  function thumb(id) { const k = id + '|' + look; if (cache.has(k)) return cache.get(k);
    let s = ''; try { const a = ABD_geo.make({ kind: 'deco', fam: id, v: {}, mode: look, col: look === 'one' ? '#1d2330' : '#1d2330' }); s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}" width="100%" height="100%">${a.body}</svg>`; } catch (e) { s = ''; }
    cache.set(k, s); return s; }
  const openOn = (id, extra = {}) => ABD_geo.open('deco', { kind: 'deco', fam: id, v: {}, col: '#1d2330', mode: look, ...extra });

  const css = E('style', { id: 'abd-gen-css' }, `.abd-gen{display:grid;grid-template-rows:repeat(2,34px);grid-auto-flow:column;grid-auto-columns:34px;gap:3px;padding:0 2px}
    .abd-gen button{width:34px;height:34px;padding:2px;border:1px solid #d9dde7;border-radius:6px;background:#fff;cursor:pointer;display:flex}
    .abd-gen button:hover{border-color:#7c3aed;box-shadow:0 0 0 2px #ede9fe}.abd-gen button:focus-visible{outline:2px solid #7c3aed}
    .abd-genlook{display:flex;flex-direction:column;gap:3px;font:11.5px system-ui;color:#3b4150;padding:2px 4px}.abd-genlook label{display:flex;gap:4px;align-items:center;cursor:pointer}`);
  if (!document.getElementById('abd-gen-css')) document.head.append(css);

  const boxes = [];
  function grid(ids) { const box = E('div', { class: 'abd-gen', role: 'list' }); const fill = () => box.replaceChildren(...ids.filter((id) => FAM()[id] || ['bauble', 'cane', 'star', 'bell', 'holly', 'gift'].includes(id)).map((id) => {
      const b = E('button', { type: 'button', role: 'listitem', title: `${label(id)}: open it in the Shape maker (sliders, Mix, Ten ideas, layers)${FAM()[id] && FAM()[id].tip ? ' · ' + FAM()[id].tip : ''}`, 'aria-label': label(id), onclick: () => openOn(id) });
      b.innerHTML = thumb(id); return b; })); fill(); boxes.push(fill); return box; }
  FAMS.forEach(([k, , ids]) => ABD.addCtl('@gen.' + k, () => grid(ids)));
  ABD.addCtl('@gen.more', () => { const known = new Set(FAMS.flatMap((f) => f[2])); return grid(Object.keys(FAM()).filter((id) => !known.has(id))); });
  ABD.addCtl('@gen.look', () => { const box = E('div', { class: 'abd-genlook', role: 'radiogroup', 'aria-label': 'Look' });
    [['colour', 'Colour', 'Each shape in its own colours'], ['bw', 'Black and white', 'White fills and black lines: prints well and can be coloured in'], ['one', 'One ink', 'One colour with white gaps']].forEach(([v, l, t]) => {
      box.append(E('label', { title: t }, E('input', { type: 'radio', name: 'abd-genlook', value: v, checked: look === v, style: 'margin:0', onchange: () => { look = v; try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } boxes.forEach((f) => f()); } }), l)); });
    return box; });

  ABD.addCmd('gen.maker', { l: 'Shape maker', i: 'shape', tip: 'Open the Shape maker: border strips, corners, centre pieces and decorations from formulas', run: () => ABD_geo.open() });
  ABD.addCmd('gen.surprise', { l: 'Surprise me', i: 'flow', tip: 'A random shape with a random Mix, opened in the Shape maker', run: () => { const ids = Object.keys(FAM()); if (!ids.length) return; openOn(ids[Math.floor(Math.random() * ids.length)], { v: { seed: Math.round(Math.random() * 200 - 100) } }); } });
  ABD.addCmd('gen.strip', { l: 'Border strip', i: 'lines', tip: 'Make a border strip (wave, zigzag, beads, chain, rope…) in the Shape maker', run: () => ABD_geo.open('seg') });
  ABD.addCmd('gen.corner', { l: 'Corner', i: 'shape', tip: 'Make the corner that matches the strip', run: () => ABD_geo.open('corner') });
  ABD.addCmd('gen.centre', { l: 'Centre piece', i: 'spots', tip: 'Make a centre piece (star, rosette, rose curve, spirograph, medallion…)', run: () => ABD_geo.open('design') });
  ABD.addTab('gen', 'Generate', [['Make', ['gen.maker:big', 'shape.deco:big', 'gen.surprise:big']], ['Border pieces', ['gen.strip', 'gen.corner', 'gen.centre']], ['Look', ['@gen.look']],
    ...FAMS.map(([k, l]) => [l, ['@gen.' + k]]), ...(Object.keys(FAM()).some((id) => !FAMS.some((f) => f[2].includes(id))) ? [['More', ['@gen.more']]] : [])], 'home');
})();
