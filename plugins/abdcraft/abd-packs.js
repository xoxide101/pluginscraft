/* ABDCraft – art packs: ready-made SVG art, sorted on its own into
     seg     a strip that repeats (its repeat unit was measured), laid along the segments
     corner  an L along two edges (and which corner it was drawn for), mirrored to every corner
     design  anything else: goes on corners too, and is a picture for spots and anchors (corners are not designs)
   The packs live on this server only (packs/, kept out of the public repo): packs/index.js lists them, each pack is loaded
   the first time it is opened. A border that uses a pack's art carries a copy of what it uses (S.pcd), so it never breaks.
   Import sets: a sheet of art split into pieces in the editor is saved as a pack of your own, kept in this browser (IndexedDB
   abdcraft › sets), listed with the server packs, and can be saved as a set file (.abdset.json) and opened again elsewhere. */
(function () {
  'use strict';
  const IDX = [], LOCAL = [], PACKS = {}, WAIT = {}, CB = [];
  const DB = () => new Promise((ok, no) => { const r = indexedDB.open('abdcraft', 1); r.onupgradeneeded = () => r.result.createObjectStore('sets', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, f) => { const db = await DB(); return new Promise((ok, no) => { const t = db.transaction('sets', mode), r = f(t.objectStore('sets')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); };
  const counts = (p) => { const c = { seg: 0, corner: 0, design: 0 }; p.items.forEach((it) => { c[it.cat] = (c[it.cat] || 0) + 1; }); return c; };
  const entry = (p) => ({ id: p.id, name: p.name, local: true, count: counts(p), src: p.src, made: p.made });
  const putLocal = (p) => { const i = LOCAL.findIndex((x) => x.id === p.id); if (i >= 0) LOCAL[i] = entry(p); else LOCAL.push(entry(p)); };
  const changed = () => CB.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
  const defOf = (p, it) => ({ id: 'pk-' + p.id + '-' + it.id, name: it.n, kind: it.cat, pack: p.id, packName: p.name, art: { vb: it.vb, box: it.box, css: it.css, body: it.body, u: it.unit, for: it.for, ...(it.mz ? { mz: it.mz } : {}), ...(it.src ? { src: it.src } : {}), ...(it.cc ? { cc: it.cc } : {}), ...(it.gen ? { gen: it.gen } : {}) } });   // (merge zones and the drawing before merging travel with it)
  // a design as a picture (24 × 24, like every picture): the art fitted in the square
  const asIcon = (d) => { const b = d.art.box, m = Math.max(b[2], b[3]); return `<svg x="0" y="0" width="24" height="24" viewBox="${b[0] - (m - b[2]) / 2} ${b[1] - (m - b[3]) / 2} ${m} ${m}"><style>${d.art.css || ''}</style>${d.art.body}</svg>`; };
  window.ABD_packs = {
    index(list) { IDX.splice(0, IDX.length, ...list.filter((x) => !LOCAL.find((l) => l.id === x.id))); changed(); needed(); },
    add(p) { PACKS[p.id] = p; p.defs = p.items.map((it) => defOf(p, it));
      const grp = 'Designs: ' + p.name; p.defs.forEach((d) => { if (d.kind === 'design') { ICONS[d.id] = [d.name, asIcon(d)]; CAT[d.id] = grp; if (!CATS.includes(grp)) CATS.push(grp); } });
      (WAIT[p.id] || []).forEach((f) => f(p)); delete WAIT[p.id]; changed(); },
    list: () => IDX.concat(LOCAL), get: (id) => PACKS[id], isLocal: (id) => !!LOCAL.find((x) => x.id === id),
    // import sets (your own packs, in this browser)
    async saveSet(p) { p = { format: 'abdcraft-set', version: 1, ...p }; await tx('readwrite', (st) => st.put(p)); putLocal(p); ABD_packs.add(p); return p; },
    async deleteSet(id) { await tx('readwrite', (st) => st.delete(id)); const i = LOCAL.findIndex((x) => x.id === id); if (i >= 0) LOCAL.splice(i, 1); delete PACKS[id]; changed(); },
    async exportSet(id) { const p = await tx('readonly', (st) => st.get(id)); if (!p) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: 'application/json' }));
      a.download = (p.name || 'set').replace(/[^\w .-]+/g, '_') + '.abdset.json'; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); },
    async openSetFile(f) { const p = JSON.parse(await f.text()); if (p.format !== 'abdcraft-set' || !Array.isArray(p.items)) throw new Error('not an ABDCraft set file');
      if (PACKS[p.id] && !ABD_packs.isLocal(p.id)) p.id = 'set' + Date.now().toString(36); return ABD_packs.saveSet(p); },
    load(id) { if (PACKS[id]) return Promise.resolve(PACKS[id]); if (ABD_packs.isLocal(id)) return tx('readonly', (st) => st.get(id)).then((p) => { ABD_packs.add(p); return p; });
      const e = IDX.find((x) => x.id === id); if (!e) return Promise.reject(new Error('No pack ' + id));
      return new Promise((ok, no) => { (WAIT[id] = WAIT[id] || []).push(ok); if (WAIT[id].length > 1) return;
        const s = document.createElement('script'); s.src = 'packs/' + e.file; s.onerror = () => { delete WAIT[id]; s.remove(); no(new Error('The pack ' + e.name + ' could not be loaded (packs/' + e.file + ')')); }; document.head.append(s); }); },
    onChange: (f) => CB.push(f),
  };
  // pictures from a pack used on spots or anchors: load those packs when the border opens
  function needed() { const t = JSON.stringify([S.pt, S.icCorner, S.icCenter, S.icOff, S.flo, S.pc && S.pc.weld]); const ids = new Set(); t.replace(/"pk-([a-z0-9]+)-/g, (m, p) => ids.add(p));
    ids.forEach((p) => { if (!PACKS[p] && IDX.find((x) => x.id === p)) ABD_packs.load(p).then(() => refresh()).catch(() => {}); }); }
  const s = document.createElement('script'); s.src = 'packs/index.js'; s.onerror = () => s.remove(); document.head.append(s);
  // ABD_packs.ready: settles once this browser's own sets are read (anything that loads a saved set at start waits for it, or it would start empty and save over it)
  ABD_packs.ready = (() => { try { return tx('readonly', (st) => st.getAll()).then((L) => { (L || []).forEach((p) => { putLocal(p); ABD_packs.add(p); }); changed(); needed(); }).catch((e) => console.warn('Import sets:', e.message)); } catch (e) { return Promise.resolve(); /* no IndexedDB */ } })();
})();
