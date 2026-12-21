/* 🎨 Art generator page: lays out the generator’s own controls (Sections and subjects, How many, Style, Pictures, Make,
   Kept, Shape maker, Maths) as a toolbar, shows what you kept as a big gallery, and offers window.ARTGEN for other apps:
     ARTGEN.make({ section, subject, fam, n, seed, look, mode }) → [{ name, fam, seed, code, svg }]   (nothing is kept)
     ARTGEN.sections() → [{ id, name, subjects: [...] }]
   Packs (SVG + PNG + JPG + the .md with the maths), sheets and sending to ClipArtCraft are in the Kept window. */
(function () {
  'use strict';
  const H = window.ABD && ABD.artgen; if (!H) return;
  const E = (t, a, ...k) => { const e = document.createElement(t); Object.entries(a || {}).forEach(([n, v]) => { if (v == null || v === false) return; if (n.startsWith('on')) e[n] = v; else if (n === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(n, v === true ? '' : v); }); k.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const bar = document.getElementById('ag-bar'), gal = document.getElementById('ag-gal'), info = document.getElementById('ag-info');
  const SKIP = ['Border pieces'];   // border strip, corner and centre piece belong to the border designer
  const tab = H.TABS.find((t) => t.key === 'gen');
  if (tab) tab.groups.forEach(([name, items]) => { if (SKIP.includes(name)) return;
    const box = E('div', { class: 'ag-grp' }), body = E('div', { class: 'ag-items' });
    items.forEach((it) => { if (it[0] === '@') { const f = H.CTL[it] || H.CTL[it.slice(1)]; if (f) try { const el = f(); if (el) body.append(el); } catch (e) { body.append(E('span', { class: 'ag-err' }, '(' + it + ': ' + e.message + ')')); } return; }
      const [id] = it.split(':'), c = H.CMD[id]; if (!c) return; body.append(E('button', { class: 'ag-btn', type: 'button', title: c.tip || '', onclick: () => { Promise.resolve(c.run && c.run()).then(paint, paint); } }, c.l)); });
    box.append(body, E('div', { class: 'ag-gl' }, name)); bar.append(box); });

  // the gallery: everything kept (newest first); click one for its menu (open, again, the maths, remove…)
  let seen = -1;
  function paint() { const K = (window.ABD_gen && ABD_gen.kept) || []; info.textContent = K.length ? `${K.length} kept in this browser · click one for its menu · Kept… for packs (SVG, PNG, JPG and the .md), sheets and ClipArtCraft` : 'Nothing kept yet: pick a section and subject, then ✨ Make.';
    seen = K.length; gal.replaceChildren(...K.slice(0, 400).map((k) => { const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[].concat(k.vb).join(' ')}" width="100%" height="100%">${k.css ? `<style>${k.css}</style>` : ''}${k.body}</svg>`;
      const b = E('button', { class: 'ag-tile', type: 'button', title: k.n, onclick: (e) => { if (ABD_gen.menu) { const m = ABD_gen.menu(k, e); if (m && m.nodeType && !m.isConnected) document.body.append(m); } } });
      b.innerHTML = svg; b.append(E('span', {}, k.n)); return b; })); }
  setInterval(() => { const K = (window.ABD_gen && ABD_gen.kept) || []; if (K.length !== seen) paint(); }, 800);
  paint();

  // ---------------------------------------------------------------- for other apps (the plugin’s run(), ImageCraft, ClipArtCraft…)
  const svgOf = (a) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[].concat(a.vb).join(' ')}">${a.css ? `<style>${a.css}</style>` : ''}${a.body}</svg>`;
  window.ARTGEN = {
    sections: () => ABD_gen.sections().map((s) => ({ id: s.id, name: s.name, subjects: Object.keys(s.subjects) })),
    make(o = {}) { const n = Math.max(1, Math.min(200, +o.n || 1)), seed0 = +o.seed || 1 + Math.floor(Math.random() * 99999); let list = o.fam ? [].concat(o.fam) : null;
      if (!list) { const S = ABD_gen.sections(), sec = S.find((s) => s.id === o.section || s.name === o.section) || S[0]; list = ABD_gen.famsOf(sec, o.subject && sec.subjects[o.subject] ? o.subject : ''); }
      const out = []; for (let i = 0; i < n; i++) { const fam = list[(seed0 + i) % list.length], g = { kind: 'deco', fam, seed: seed0 + i, v: { wild: 30 }, mode: o.mode || 'colour', look: o.look || 'shaded' };
        try { const a = ABD_geo.make(g); out.push({ name: `${ABD_gen.label(fam)} ${i + 1}`, fam, seed: seed0 + i, code: ABD_gen.codeOf ? ABD_gen.codeOf(g) : '', svg: svgOf(a) }); } catch (e) { /* skip one that fails */ } }
      return out; },
  };
})();
