/* ABDCraft – EDIT A PICTURE you picked: any picture (the built-in ones, clip art, your own SVGs) opens in the mini vector
   editor (abd-vector.js). The edited one is kept in this design as a new picture of your own ("… (edited)"); the original is
   never changed. Then it takes the old one's place: everywhere in this design, or only where you picked it (one spot,
   one placed picture). Photo-type pictures (PNG/JPEG) are not drawings: the editor can't change them.
   Also the Pictures panel's Mirror (symmetry) choice: abd-engine.js draws it (S.sym).
   window.ABD_picEdit = { can(id), edit(id, where), items(id, where), svgText(id) } */
'use strict';
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  // the picture as an SVG drawing: a built-in one is 24 × 24 markup; one of your own is an SVG data URL (else a photo: null)
  function artOf(id) {
    const ic = ICONS[id]; if (!ic) return null;
    if (!/^<image class="own"/.test(ic[1])) return { vb: [0, 0, 24, 24], css: '', body: ic[1] };
    const own = S.own && S.own[id], u = own && own[1]; if (!u || !/^data:image\/svg\+xml/.test(u)) return null;
    let t = ''; try { const i = u.indexOf(','), d = u.slice(i + 1); t = /;base64,/.test(u.slice(0, i + 1)) ? new TextDecoder().decode(Uint8Array.from(atob(d), (c) => c.charCodeAt(0))) : decodeURIComponent(d); } catch (e) { return null; }
    const doc = new DOMParser().parseFromString(t, 'image/svg+xml'), sv = doc.documentElement; if (!sv || sv.nodeName.toLowerCase() !== 'svg') return null;
    let vb = (sv.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some((v) => !isFinite(v)) || !vb[2] || !vb[3]) vb = [0, 0, parseFloat(sv.getAttribute('width')) || 24, parseFloat(sv.getAttribute('height')) || 24];
    let css = ''; sv.querySelectorAll('style').forEach((s) => { css += s.textContent; s.remove(); });
    return { vb, css, body: sv.innerHTML };
  }
  const can = (id) => !!artOf(id);
  const svgText = (art) => `<svg xmlns="${NS}" viewBox="${art.vb.join(' ')}">${art.css ? `<style>${art.css}</style>` : ''}${art.body}</svg>`;
  const dataOf = (txt) => 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(txt), (b) => String.fromCharCode(b)).join(''));
  const newPicId = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // where a picture is used in this design: the 16 spots (own and for each kind), the flowing strip, flowing pictures changed by hand, placed ones
  function swap(old, nu, where) {
    const all = !where || where.kind === 'all';
    if (all || where.kind === 'spot') {
      if (all) { ['icCorner', 'icCenter', 'icOff'].forEach((k) => { if (S[k] === old) S[k] = nu; }); Object.keys(S.pt || {}).forEach((j) => { if (S.pt[j] === old) S.pt[j] = nu; }); }
      else S.pt[where.j] = nu;   // only this spot: it gets the new one as its own picture
    }
    if (all) { if (S.list) S.list = String(S.list).split(',').map((x) => (x === old ? nu : x)).join(','); Object.values(S.flo || {}).forEach((f) => { if (f && f.id === old) f.id = nu; }); (S.stk || []).forEach((t) => { if (t.id === old) t.id = nu; }); }
    if (where && where.kind === 'stk' && S.stk[where.i]) S.stk[where.i].id = nu;
  }
  function edit(id, where) {
    const art = artOf(id); if (!art) { alert('This picture is a photo-type picture (PNG/JPEG): the editor changes drawings (SVG) only.'); return; }
    if (!window.ABD_vector) { alert('The vector editor part is missing (abd-vector.js).'); return; }
    const name = String(ICONS[id][0] || 'Picture').replace(/ \(edited( \d+)?\)$/, '');
    const def = { id: 'pic-' + id, kind: 'design', name, pic: true, art: { ...art } };
    ABD_vector.open(def, (out) => {
      const a = { vb: out.vb || art.vb, css: out.css || '', body: out.body || '' }; if (!a.body.trim()) return;
      snap(); const nid = newPicId(), n = Object.values(S.own || {}).filter((v) => Array.isArray(v) && String(v[0]).startsWith(name + ' (edited')).length;
      S.own = { ...(S.own || {}), [nid]: [name + ' (edited' + (n ? ' ' + (n + 1) : '') + ')', dataOf(svgText(a))] };
      if (typeof ownSync === 'function') ownSync();   // makes it a picture (ICONS) before it is put in place
      swap(id, nid, where); refresh();
    });
  }
  // the menu lines (right-click a picture tile, a spot or a placed picture)
  function items(id, where) {
    if (!ICONS[id]) return [];
    const ok = can(id), tip = ok ? '' : ' (a photo-type picture: not a drawing)';
    const L = [{ label: 'Edit this picture…' + tip, dis: !ok, act: () => edit(id, { kind: 'all' }) }];
    if (where && where.kind === 'spot') L.push({ label: 'Edit it for this spot only…' + tip, dis: !ok, act: () => edit(id, where) });
    if (where && where.kind === 'stk') L.push({ label: 'Edit only this placed picture…' + tip, dis: !ok, act: () => edit(id, where) });
    return L;
  }
  window.ABD_picEdit = { can, edit, items, svgText: (id) => { const a = artOf(id); return a ? svgText(a) : ''; } };
})();
