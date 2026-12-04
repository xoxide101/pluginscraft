/* Craft words: LibraryCraft's word engine in every Craft app (the shared part; master in pluginscraft/include).
 *
 * Word's own keys, in any text box or editor of the page:
 *   F7         Spelling: every unknown word in the box, underlined (editors) and listed with suggestions; click one to change it
 *   Shift+F7   Thesaurus: the word at the cursor: a short definition, synonyms (click to swap), opposites, slang, Open in LibraryCraft
 * Nothing loads until the first use: then LibraryCraft's engine (data.js + spell.js) and its word index come from
 * ../librarycraft/ on the same server (cached by the browser; reading needs no login).
 *
 * For scripts and agents, window.CraftWords:
 *   ready()            → Promise (loads the engine once)
 *   has(word)          → true/false (after ready)
 *   check(text)        → Promise [{w, start, end, suggest: [...]}]
 *   suggest(word)      → Promise [...]
 *   lookup(word)       → Promise {word, known, defs: [[pos, text]], synonyms, opposites, slang, related} or null
 *   spelling(el?)      → opens the Spelling panel for a text box / editor (default: the focused one)
 *   thesaurus(el?)     → opens the Thesaurus panel for the word at the cursor
 *   mine()             → your own added words (this browser)
 */
(function () {
  'use strict';
  if (window.CraftWords) return;
  const VER = 'w1';   // change when LibraryCraft's data.js / spell.js change (these servers keep .js files a year)
  const BASE = window.CRAFT_WORDS_BASE || (/\/librarycraft\//i.test(location.pathname) ? '' : '../librarycraft/');
  const MINE_KEY = 'craft-words-mine';
  const POS = { n: 'noun', v: 'verb', a: 'adjective', s: 'adjective', r: 'adverb', p: 'preposition', c: 'conjunction', i: 'interjection', d: 'determiner', o: 'pronoun', x: '', u: '' };

  // ---- the engine ------------------------------------------------------------------------------------------------
  let loading = null;
  const script = (src) => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.charset = 'utf-8';
    s.onload = () => { s.remove(); ok(); };
    s.onerror = () => { s.remove(); no(new Error('LibraryCraft is not reachable (' + src + ')')); };
    document.head.appendChild(s);
  });
  function ready() {
    if (window.LC && window.LC.ready && window.LC.spell) return Promise.resolve(window.LC);
    if (!loading) {
      loading = (async () => {
        if (!window.LC || !window.LC.init) {
          window.LC_BASE = BASE;
          if (!window.LC_V) window.LC_V = '1';
          await script(BASE + 'js/data.js?v=' + VER);
          await script(BASE + 'js/spell.js?v=' + VER);
        }
        if (!window.LC.ready) await window.LC.init();
        return window.LC;
      })();
      loading.catch(() => { loading = null; });
    }
    return loading;
  }
  const mineSet = () => { try { return new Set(JSON.parse(localStorage.getItem(MINE_KEY) || '[]')); } catch (e) { return new Set(); } };
  const addMine = (w) => { const m = mineSet(); m.add(w.toLowerCase()); localStorage.setItem(MINE_KEY, JSON.stringify([...m].sort())); };

  async function check(text, opts) {
    const LC = await ready();
    const r = LC.spell.check(text, new Set(), mineSet(), Object.assign({ caps: true }, opts || {}));
    return r.issues.map((i) => Object.assign(i, { suggest: LC.spell.suggest(i.w, 6).map((s) => LC.spell.applyCase(s, i.w)) }));
  }
  async function suggest(word) { const LC = await ready(); return LC.spell.suggest(word, 8).map((s) => LC.spell.applyCase(s, word)); }

  const uniq = (a, n) => [...new Set(a.filter((x) => typeof x === 'string' && x))].slice(0, n);
  async function lookup(word) {
    const LC = await ready();
    let w = LC.norm(LC.stripPunct(word || ''));
    if (!w) return null;
    if (!LC.has(w)) { const b = (LC.baseForms ? LC.baseForms(w) : []).find((x) => LC.has(x)); if (b) w = b; }
    const e = LC.has(w) ? await LC.entry(w) : null;
    const out = { word: w, known: LC.has(w), defs: [], synonyms: [], opposites: [], slang: [], related: [] };
    if (!e) return out;
    const syn = [], ant = [], slang = [];
    (e.t || []).forEach((s) => { if (s[2] && s[2][0] && out.defs.length < 4) out.defs.push([POS[s[0]] || s[0] || '', s[2].filter((x) => !/^["“]/.test(x))[0] || s[2][0]]); });
    if (!out.defs.length && e.o && e.o[0]) out.defs.push(['', String(e.o[0][0]).slice(0, 260)]);
    if (!out.defs.length && e.w && e.w[0]) out.defs.push(['', String(e.w[0][1]).slice(0, 260)]);
    (e.x || []).forEach((g) => {
      (g[1] || []).forEach((d) => {
        const m = /^\((?:[^)]*[,\s])?(slang|informal|colloquial|internet slang)(?:[,\s][^)]*)?\)\s*(.+)$/i.exec(d);
        if (m) slang.push(m[2]);
        else if (out.defs.length < 4 && !out.defs.length) out.defs.push([POS[g[0]] || '', d]);
      });
      syn.push(...(g[2] || [])); ant.push(...(g[3] || []));
    });
    (e.u || []).forEach((r) => { if (r.def && out.defs.length < 5) out.defs.push([r.pos || 'mine', r.def]); syn.push(...(r.syn || [])); ant.push(...(r.ant || [])); });
    (e.r || []).forEach((r) => { syn.push(...(r[1] || [])); ant.push(...(r[2] || [])); slang.push(...(r[5] || [])); });
    if (!out.defs.length && e.g && e.g[0]) out.defs.push(['', e.g[0]]);
    out.synonyms = uniq(syn, 40); out.opposites = uniq(ant, 20); out.slang = uniq(slang, 12);
    out.related = uniq((e.m || []).filter((x) => !out.synonyms.includes(x)), 40);
    return out;
  }

  // ---- text boxes and editors ------------------------------------------------------------------------------------
  const isBox = (el) => el && ((el.tagName === 'TEXTAREA') || (el.tagName === 'INPUT' && /^(text|search|)$/i.test(el.type || '')) || el.isContentEditable);
  const rootOf = (el) => { if (!el || !el.isContentEditable) return el; while (el.parentElement && el.parentElement.isContentEditable) el = el.parentElement; return el; };
  const WCH = /[\p{L}\p{M}\p{N}'’-]/u;

  // the word at the cursor → {word, select()} where select() selects it (so insertText replaces it, with undo)
  function wordAtCursor(el) {
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const v = el.value; let a = el.selectionStart, b = el.selectionEnd;
      if (a === b) { while (a > 0 && WCH.test(v[a - 1])) a--; while (b < v.length && WCH.test(v[b])) b++; }
      const word = v.slice(a, b).replace(/^['’-]+|['’-]+$/g, '');
      return { word, select: () => { el.focus(); el.setSelectionRange(a, b); } };
    }
    const sel = getSelection(); if (!sel.rangeCount) return { word: '' };
    const r = sel.getRangeAt(0);
    if (!r.collapsed) { const rr = r.cloneRange(); return { word: String(sel).trim(), select: () => { el.focus(); sel.removeAllRanges(); sel.addRange(rr); } }; }
    const n = r.startContainer; if (n.nodeType !== 3) return { word: '' };
    const v = n.data; let a = r.startOffset, b = a;
    while (a > 0 && WCH.test(v[a - 1])) a--; while (b < v.length && WCH.test(v[b])) b++;
    return { word: v.slice(a, b), select: () => { el.focus(); const x = document.createRange(); x.setStart(n, a); x.setEnd(n, b); sel.removeAllRanges(); sel.addRange(x); } };
  }
  const put = (text) => { document.execCommand('insertText', false, text); };

  // ---- the panel ---------------------------------------------------------------------------------------------------
  let panel = null, lastPointer = null;
  addEventListener('pointerdown', (e) => { lastPointer = { x: e.clientX, y: e.clientY }; if (panel && !panel.contains(e.target)) close(); }, true);
  function style() {
    if (document.getElementById('craft-words-css')) return;
    const s = document.createElement('style'); s.id = 'craft-words-css';
    s.textContent = `.cw-panel{position:fixed;z-index:2147483000;width:340px;max-height:60vh;overflow:auto;background:#fff;color:#222;border:1px solid #999;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:13px/1.4 system-ui,Segoe UI,sans-serif;padding:8px 10px}
.cw-panel h4{margin:0 0 6px;font-size:14px;display:flex;justify-content:space-between;align-items:center}.cw-panel h4 button{border:0;background:none;font-size:16px;cursor:pointer;color:#666}
.cw-panel .cw-def{margin:3px 0}.cw-panel .cw-pos{color:#777;font-style:italic;margin-right:4px}.cw-panel .cw-lbl{color:#555;margin:6px 0 2px;font-size:12px}
.cw-panel .cw-chip{display:inline-block;margin:2px 3px 2px 0;padding:1px 7px;border:1px solid #ccd;border-radius:10px;background:#f4f6fb;cursor:pointer;font:inherit;color:#123}
.cw-panel .cw-chip:hover{background:#dde6ff}.cw-panel .cw-row{border-top:1px solid #eee;padding:5px 0}.cw-panel .cw-bad{color:#b00;font-weight:600;margin-right:6px}
.cw-panel .cw-foot{margin-top:6px;font-size:12px;color:#666;display:flex;gap:10px;flex-wrap:wrap}.cw-panel a{color:#1a56c4}
::highlight(craft-spell){text-decoration:underline wavy #d22;text-decoration-skip-ink:none}`;
    document.head.appendChild(s);
  }
  function close() { if (panel) { panel.remove(); panel = null; } if (window.CSS && CSS.highlights) CSS.highlights.delete('craft-spell'); }
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  function open(title, box) {
    style(); close();
    panel = el('div', 'cw-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', title);
    const h = el('h4', null, title), x = el('button', null, '✕'); x.title = 'Close (Esc)'; x.onclick = close; h.append(x); panel.append(h);
    document.body.append(panel);
    const r = box.getBoundingClientRect(), p = lastPointer && lastPointer.x >= r.left && lastPointer.x <= r.right && lastPointer.y >= r.top && lastPointer.y <= r.bottom ? lastPointer : { x: r.left + 20, y: Math.min(r.bottom, r.top + 40) };
    panel.style.left = Math.max(4, Math.min(innerWidth - 350, p.x)) + 'px';
    panel.style.top = Math.max(4, Math.min(innerHeight - 200, p.y + 12)) + 'px';
    return panel;
  }
  const chip = (text, fn) => { const b = el('button', 'cw-chip', text); b.type = 'button'; b.onclick = fn; return b; };
  const libLink = (w) => { const a = el('a', null, 'Open in LibraryCraft'); a.href = BASE + '#/w/' + encodeURIComponent(w); a.target = '_blank'; a.rel = 'noopener'; return a; };
  const wait = (p, msg) => { const m = el('div', 'cw-lbl', msg); p.append(m); return m; };

  async function thesaurus(box) {
    box = rootOf(box || document.activeElement);
    if (!isBox(box)) return null;
    const at = wordAtCursor(box);
    if (!at.word) return null;
    const p = open('Thesaurus: ' + at.word, box), m = wait(p, 'Opening the library…');
    let info;
    try { info = await lookup(at.word); } catch (e) { m.textContent = e.message; return null; }
    if (!panel || panel !== p) return info;
    m.remove();
    if (!info || (!info.defs.length && !info.synonyms.length)) p.append(el('div', 'cw-lbl', info && info.known ? 'No definition yet.' : 'Not in the library.'));
    if (info) {
      info.defs.forEach(([pos, t]) => { const d = el('div', 'cw-def'); if (pos) d.append(el('span', 'cw-pos', pos)); d.append(t); p.append(d); });
      const swap = (w) => () => { at.select(); put(w); close(); };
      [['Synonyms (click to use)', info.synonyms], ['Opposites', info.opposites], ['Slang and informal', info.slang], ['Related', info.related.slice(0, 24)]].forEach(([lbl, list]) => {
        if (!list.length) return;
        p.append(el('div', 'cw-lbl', lbl));
        const row = el('div'); list.forEach((w) => row.append(chip(w, swap(w)))); p.append(row);
      });
      const f = el('div', 'cw-foot'); f.append(libLink(info.word), el('span', null, 'Shift+F7')); p.append(f);
    }
    return info;
  }

  // the text pieces of a box: [{node|null, text, offset}] (textarea/input: one piece; editor: each text node)
  function pieces(box) {
    if (!box.isContentEditable) return [{ node: null, text: box.value }];
    const out = [], tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) if (n.data.trim()) out.push({ node: n, text: n.data });
    return out;
  }
  async function spelling(box) {
    box = rootOf(box || document.activeElement);
    if (!isBox(box)) return null;
    const p = open('Spelling', box), m = wait(p, 'Opening the library…');
    let found = [];
    try {
      await ready();
      for (const pc of pieces(box)) (await check(pc.text)).forEach((i) => found.push(Object.assign(i, { node: pc.node })));
    } catch (e) { m.textContent = e.message; return null; }
    if (!panel || panel !== p) return found;
    m.remove();
    const draw = () => {
      [...p.querySelectorAll('.cw-row,.cw-foot,.cw-lbl')].forEach((x) => x.remove());
      found = found.filter((i) => !i.done);
      if (window.CSS && CSS.highlights && window.Highlight) {
        const rs = found.filter((i) => i.node && i.node.isConnected && i.end <= i.node.data.length).map((i) => { const r = document.createRange(); r.setStart(i.node, i.start); r.setEnd(i.node, i.end); return r; });
        if (rs.length) CSS.highlights.set('craft-spell', new Highlight(...rs)); else CSS.highlights.delete('craft-spell');
      }
      if (!found.length) p.append(el('div', 'cw-lbl', 'No spelling problems found.'));
      found.slice(0, 60).forEach((i) => {
        const row = el('div', 'cw-row'); row.append(el('span', 'cw-bad', i.w));
        const sel = () => {
          if (i.node) { if (!i.node.isConnected || i.node.data.slice(i.start, i.end) !== i.w) return false; box.focus(); const r = document.createRange(); r.setStart(i.node, i.start); r.setEnd(i.node, i.end); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; }
          const at = box.value.indexOf(i.w, Math.max(0, i.start - 40)); if (at < 0) return false; box.focus(); box.setSelectionRange(at, at + i.w.length); return true;
        };
        const fix = (w) => () => {
          if (!sel()) return;
          put(w); i.done = true;
          const d = w.length - i.w.length;   // later words in the same piece moved
          found.forEach((j) => { if (j !== i && j.node === i.node && j.start > i.start) { j.start += d; j.end += d; } });
          draw();
        };
        i.suggest.forEach((s) => row.append(chip(s, fix(s))));
        if (!i.suggest.length) row.append(el('span', 'cw-pos', 'no suggestions'));
        row.append(chip('Ignore', () => { found.forEach((j) => { if (j.n === i.n) j.done = true; }); draw(); }));
        row.append(chip('Add to my words', () => { addMine(i.n); found.forEach((j) => { if (j.n === i.n) j.done = true; }); draw(); }));
        p.append(row);
      });
      if (found.length > 60) p.append(el('div', 'cw-lbl', (found.length - 60) + ' more after these.'));
      const f = el('div', 'cw-foot'); f.append(el('span', null, 'F7 · checked against LibraryCraft’s ' + Math.round(window.LC.count() / 1000) + 'K words')); p.append(f);
    };
    draw();
    return found;
  }

  // ---- keys --------------------------------------------------------------------------------------------------------
  let lastBox = null;
  addEventListener('focusin', (e) => { if (isBox(e.target)) lastBox = e.target; }, true);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel) { close(); return; }
    if (e.key !== 'F7' || e.ctrlKey || e.altKey || e.metaKey) return;
    const box = isBox(document.activeElement) ? document.activeElement : lastBox;
    if (!box) return;
    e.preventDefault(); e.stopPropagation();
    (e.shiftKey ? thesaurus : spelling)(box);
  }, true);

  window.CraftWords = { ready, has: (w) => !!(window.LC && window.LC.ready && window.LC.has(window.LC.norm(w))), check, suggest, lookup, spelling, thesaurus, close, mine: () => [...mineSet()], base: BASE };
})();
