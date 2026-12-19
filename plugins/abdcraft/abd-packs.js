/* ABDCraft – art packs: ready-made SVG art, sorted on its own into
     seg     a strip that repeats (its repeat unit was measured), laid along the segments
     corner  an L along two edges (and which corner it was drawn for), mirrored to every corner
     design  anything else: goes on corners too, and is a picture for spots and anchors (corners are not designs)
   The packs live on this server only (packs/, kept out of the public repo): packs/index.js lists them, each pack is loaded
   the first time it is opened. A border that uses a pack's art carries a copy of what it uses (S.pcd), so it never breaks. */
(function () {
  'use strict';
  const IDX = [], PACKS = {}, WAIT = {}, CB = [];
  const changed = () => CB.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
  const defOf = (p, it) => ({ id: 'pk-' + p.id + '-' + it.id, name: it.n, kind: it.cat, pack: p.id, packName: p.name, art: { vb: it.vb, box: it.box, css: it.css, body: it.body, u: it.unit, for: it.for } });
  // a design as a picture (24 × 24, like every picture): the art fitted in the square
  const asIcon = (d) => { const b = d.art.box, m = Math.max(b[2], b[3]); return `<svg x="0" y="0" width="24" height="24" viewBox="${b[0] - (m - b[2]) / 2} ${b[1] - (m - b[3]) / 2} ${m} ${m}"><style>${d.art.css || ''}</style>${d.art.body}</svg>`; };
  window.ABD_packs = {
    index(list) { IDX.splice(0, IDX.length, ...list); changed(); needed(); },
    add(p) { PACKS[p.id] = p; p.defs = p.items.map((it) => defOf(p, it));
      const grp = 'Designs: ' + p.name; p.defs.forEach((d) => { if (d.kind === 'design') { ICONS[d.id] = [d.name, asIcon(d)]; CAT[d.id] = grp; if (!CATS.includes(grp)) CATS.push(grp); } });
      (WAIT[p.id] || []).forEach((f) => f(p)); delete WAIT[p.id]; changed(); },
    list: () => IDX.slice(), get: (id) => PACKS[id],
    load(id) { if (PACKS[id]) return Promise.resolve(PACKS[id]); const e = IDX.find((x) => x.id === id); if (!e) return Promise.reject(new Error('No pack ' + id));
      return new Promise((ok, no) => { (WAIT[id] = WAIT[id] || []).push(ok); if (WAIT[id].length > 1) return;
        const s = document.createElement('script'); s.src = 'packs/' + e.file; s.onerror = () => { delete WAIT[id]; s.remove(); no(new Error('The pack ' + e.name + ' could not be loaded (packs/' + e.file + ')')); }; document.head.append(s); }); },
    onChange: (f) => CB.push(f),
  };
  // pictures from a pack used on spots or anchors: load those packs when the border opens
  function needed() { const t = JSON.stringify([S.pt, S.icCorner, S.icCenter, S.icOff, S.flo, S.pc && S.pc.weld]); const ids = new Set(); t.replace(/"pk-([a-z0-9]+)-/g, (m, p) => ids.add(p));
    ids.forEach((p) => { if (!PACKS[p] && IDX.find((x) => x.id === p)) ABD_packs.load(p).then(() => refresh()).catch(() => {}); }); }
  const s = document.createElement('script'); s.src = 'packs/index.js'; s.onerror = () => s.remove(); document.head.append(s);
})();
