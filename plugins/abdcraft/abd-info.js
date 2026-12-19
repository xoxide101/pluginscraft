// ABDCraft · notes to ⓘ (Photoshop style: panels hold controls, the explanation is the hover tip)
// Every explanatory note in a panel (.tiny, .note, plain <p>) is hidden; its words become the hover tip of the control just above it,
// marked with a small ⓘ there (click the ⓘ to read it too). Notes the app writes again later are caught the same way.
(() => {
  'use strict';
  const st = document.createElement('style');
  st.textContent = `
  .abd-i { display: inline-flex; align-items: center; justify-content: center; width: 13px; height: 13px; margin-left: 4px; border-radius: 50%;
    font: 700 9px/1 Georgia, serif; font-style: italic; color: #2453c7; border: 1px solid #9db3e8; background: #fff; cursor: help; vertical-align: 1px; flex: none; user-select: none; }
  .abd-i:hover { background: #2453c7; color: #fff; }
  .abd-ihid { display: none !important; }
  .abd-ipop { position: fixed; z-index: 9999; max-width: 260px; padding: 7px 9px; border-radius: 6px; background: #1d2330; color: #fff;
    font: 12px/1.35 system-ui, "Segoe UI", sans-serif; box-shadow: 0 6px 20px rgba(0,0,0,.3); white-space: pre-line; }`;
  document.head.appendChild(st);

  const SEL = '.tiny, .note, p, small, .abd-note';
  const skip = (e) => e.matches('.warn, .fitnote, #fitNote') || e.closest('.abd-ipop, .mapmid, .abd-ask, .menu, td, th') || e.querySelector('a, button, input, select, textarea');
  let pop = null;
  const closePop = () => { if (pop) { pop.remove(); pop = null; } };
  document.addEventListener('pointerdown', (e) => { if (pop && !e.target.closest('.abd-i')) closePop(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); }, true);

  // the note's own words (never the ⓘ marks inside it)
  const wordsOf = (n) => [...n.childNodes].filter((c) => !(c.classList && c.classList.contains('abd-i'))).map((c) => c.textContent).join('').trim().replace(/\s*ⓘ\s*$/, '');
  function mark(n) {
    const words = wordsOf(n);
    if (!words) { n.classList.add('abd-ihid'); return; }
    n.dataset.iDone = words;
    // where the ⓘ goes: the nearest control or heading above the note (in the same block), else in the note's place
    let host = n.previousElementSibling;
    while (host && (host.classList.contains('abd-ihid') || host.matches(SEL) || host.offsetParent === null && !host.closest('.pane'))) host = host.previousElementSibling;
    let i = n.__i;
    if (!i) {
      i = document.createElement('span'); i.className = 'abd-i'; i.textContent = 'i'; n.__i = i;
      i.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); closePop();
        pop = document.createElement('div'); pop.className = 'abd-ipop'; pop.textContent = i.title; document.body.appendChild(pop);
        const r = i.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        pop.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left - w / 2)) + 'px';
        pop.style.top = (r.bottom + 6 + h > innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px'; });
    }
    i.title = words;
    if (host) {
      // a row of controls: the ⓘ after its last piece; a heading or label: right after its words
      if (host.matches('button, input, select, textarea')) { if (host.nextSibling !== i) host.after(i); }   // never inside a button: just after it
      else { const tgt = host.matches('h1,h2,h3,h4,label,b,.sec,.hd2') ? host : (host.querySelector('label:last-of-type, .lbl:last-of-type') || host);
        if (i.parentNode !== tgt) tgt.appendChild(i); }
      if (!host.title) host.title = words;
      n.classList.add('abd-ihid');
    } else {
      n.classList.remove('abd-ihid');
      n.replaceChildren(i); n.style.margin = '0'; n.style.display = (n.previousSibling && n.previousSibling.nodeType === 3) ? 'inline' : '';   // after a label's words: on the same line
    }
  }

  function scan(root) {
    (root.querySelectorAll ? root : document).querySelectorAll('.fp-bd ' + SEL.split(', ').join(', .fp-bd ')).forEach((n) => {
      if (skip(n)) return;
      const words = wordsOf(n);
      if (n.dataset.iDone && (words === '' || words === n.dataset.iDone) && (n.classList.contains('abd-ihid') || n.__i)) return;
      mark(n);
    });
  }

  let q = 0;
  const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; scan(document); }); };
  new MutationObserver((ms) => { if (ms.some((m) => !(m.target.classList && (m.target.classList.contains('abd-i') || m.target.classList.contains('abd-ipop'))))) later(); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  window.ABD_info = { scan: () => scan(document) };
})();
