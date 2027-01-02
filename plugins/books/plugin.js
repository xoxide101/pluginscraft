/* Books (2027-01-01): one book record and the book tools every Craft app shares: FileCraft's Library and ABDGCraft's
   My books and shelves load this instead of keeping their own copies.
   Record: Title, Author, ISBN (checked, 10 and 13), SHA-256 of the file, Dewey number, binding and trim, year, series;
   the three faces (front, spine, back), a missing spine or back made from the front's left edge.
   Calibre: metadata.opf written (push) and read (pull), with Dewey (#dewey) and the hash (#sha256) as custom columns.
   Shelves: the records on Dewey shelves (000 Computers … 900 History, then Not classified yet), as a book carousel.

   run(input) → input.do:
     'record'  { ...fields }            → the clean record
     'opf'     { record }               → metadata.opf text         'readOpf' { text } → record
     'shelves' { records }              → [{ code, name, books }]   'sha256'  { value: File | ArrayBuffer } → hex
   ui(el, input): input.record / input.records / input.tab ('record' | 'shelves'); input.onOpen(record) when a book is clicked */
CraftPlugins.define({
  id: 'books',
  core(api) {
    if (window.CraftBooks) return Promise.resolve(window.CraftBooks);
    return this._core || (this._core = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = api.base + 'plugins/books/books-core.js?v=20270101a';
      s.onload = () => ok(window.CraftBooks); s.onerror = () => { this._core = null; no(new Error('The book core (plugins/books/books-core.js) could not be loaded')); };
      document.head.append(s);
    }));
  },
  async hash(value, api) {
    const buf = value instanceof Blob ? await value.arrayBuffer() : value;
    return [...new Uint8Array(await api.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('');
  },
  async run(input, api) {
    const B = await this.core(api), i = input || {};
    if (i.do === 'opf') return B.opf(i.record || i);
    if (i.do === 'readOpf') return B.readOpf(i.text || '');
    if (i.do === 'shelves') return B.shelves((i.records || []).map(B.record));
    if (i.do === 'sha256') return this.hash(i.value, api);
    return B.record(i.record || i);
  },

  async ui(el, input, api) {
    const B = await this.core(api), E = api.el, inp = input || {};
    this.style(api);
    const box = E('div', { class: 'cbk' });
    const tabs = E('div', { class: 'cbk-tabs', role: 'tablist' });
    const page = E('div', { class: 'cbk-page' });
    let tab = inp.tab || (inp.records && inp.records.length ? 'shelves' : 'record');
    const show = () => { for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === tab)); page.replaceChildren(tab === 'shelves' ? this.shelfView(B, api, inp) : this.recordView(B, api, inp)); };
    for (const [id, label, tip] of [['record', '📘 Record', 'One book: Title, Author, ISBN, SHA-256 hash, Dewey number, binding and its three faces; save metadata.opf for Calibre'], ['shelves', '📚 Shelves', 'Your books on Dewey shelves (000 Computers … 900 History) as a carousel']]) {
      const b = E('button', { type: 'button', role: 'tab', title: tip, onclick: () => { tab = id; show(); } }, label); b.dataset.tab = id; tabs.append(b);
    }
    box.append(tabs, page); el.replaceChildren(box); show();
  },

  /* —— one book —— */
  recordView(B, api, inp) {
    const E = api.el;
    let rec = B.record(inp.record || {}), file = null, front = null;
    const field = (name, label, tip, attrs) => { const i = E('input', Object.assign({ value: rec[name] || '', title: tip, oninput: () => { rec[name] = i.value; redo(); } }, attrs || {})); return [E('label', { title: tip }, label, i), i]; };
    const [lT] = field('title', 'Title', 'The book’s title as printed on its cover');
    const [lA] = field('author', 'Author', 'One or more names, joined by & (Calibre’s way)');
    const [lI, iI] = field('isbn', 'ISBN', 'ISBN-10 or ISBN-13; checked as you type and shown in both forms', { inputmode: 'numeric' });
    const [lD] = field('dewey', 'Dewey', 'Dewey Decimal number, e.g. 005.133 (programming); its class picks the shelf', { placeholder: '005.133' });
    const [lY] = field('year', 'Year', 'Year of this edition');
    const bind = E('select', { title: 'Binding and trim: a hardback’s boards stand out past the pages; a paperback is one card cover cut flush, square all round', onchange: () => { rec.binding = bind.value; redo(); } },
      Object.entries(B.BINDINGS).map(([k, b]) => E('option', { value: k, selected: rec.binding === k }, b.label)));
    const facts = E('div', { class: 'cbk-facts', role: 'status' });
    const faces = E('div', { class: 'cbk-faces' });
    const drop = E('div', { class: 'cbk-drop', tabindex: 0, title: 'Drop the book file (for its SHA-256) and/or its front cover picture here, or click to choose' }, 'Drop the book file and/or its front cover here (or click)');
    const pick = E('input', { type: 'file', multiple: true, style: { display: 'none' }, onchange: () => take([...pick.files]) });
    drop.addEventListener('click', () => pick.click());
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('on'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('on'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('on'); take([...e.dataTransfer.files]); });
    const take = async (files) => {
      for (const f of files) {
        if (/^image\//.test(f.type)) { front = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(f); }); }
        else if (/\.opf$/i.test(f.name)) { const r = B.readOpf(await f.text()); Object.assign(rec, Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v != null))); sync(); }
        else {
          file = f; drop.textContent = 'Reading ' + f.name + '…';
          rec.sha256 = await this.hash(f, api);
          if (!rec.title) rec.title = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
          const m = /(97[89][\d-]{10,14}|\b\d{9}[\dX]\b)/.exec(f.name); if (m && !rec.isbn) rec.isbn = m[1];
          sync();
        }
      }
      drop.textContent = (file ? file.name + ' · ' : '') + (front ? 'cover picture in' : 'no cover picture yet') + ' · drop more to change';
      redo();
    };
    const sync = () => { for (const l of [lT, lA, lI, lD, lY]) { const i = l.querySelector('input'); const k = { Title: 'title', Author: 'author', ISBN: 'isbn', Dewey: 'dewey', Year: 'year' }[l.firstChild.textContent]; i.value = rec[k] || ''; } };
    const redo = () => {
      const r = B.record(rec), c = B.deweyClass(r.dewey);
      iI.classList.toggle('bad', !!rec.isbn && !r.isbnValid);
      facts.replaceChildren(
        E('div', null, E('b', null, 'ISBN '), r.isbnValid ? r.isbn + (r.isbn10 ? ' · ISBN-10 ' + r.isbn10 : '') : rec.isbn ? 'not a valid ISBN (check the digits)' : '—'),
        E('div', null, E('b', null, 'SHA-256 '), r.sha256 ? E('code', { title: 'The file’s fingerprint: the same book is known again anywhere by it (click to copy)', onclick: () => api.copy(r.sha256).then(() => api.toast('Copied')) }, r.sha256) : 'drop the book file to work it out'),
        E('div', null, E('b', null, 'Shelf '), c ? c.code + ' ' + c.name + (c.division ? ' · ' + c.division : '') : 'not classified yet'),
        E('div', null, E('b', null, 'Size '), r.mm[0] + ' × ' + r.mm[1] + ' mm · spine ' + r.mm[2] + ' mm'));
      faces.replaceChildren(...this.faces(B, api, r, front, 150));
    };
    const saveOpf = E('button', { type: 'button', title: 'Save metadata.opf: put it in the book’s folder beside cover.jpg and Calibre (and FileCraft) read Title, Author, ISBN, Dewey and the hash from it', onclick: () => {
      const a = E('a', { href: URL.createObjectURL(new Blob([B.opf(rec)], { type: 'application/oebps-package+xml' })), download: 'metadata.opf' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); } }, '⬇ metadata.opf (Calibre)');
    const copy = E('button', { type: 'button', title: 'Copy the record as JSON (for another app, or the AI)', onclick: () => api.copy(JSON.stringify(B.record(rec), null, 1)).then(() => api.toast('Record copied')) }, '⧉ Copy record');
    const wrap = E('div', { class: 'cbk-rec' }, drop, pick, E('div', { class: 'cbk-grid' }, lT, lA, lI, lD, lY, E('label', { title: bind.title }, 'Binding', bind)), facts, faces, E('div', { class: 'cbk-row' }, saveOpf, copy));
    redo();
    return wrap;
  },

  /* front, spine and back at height h (px): the real pictures, else the spine and back from the front's left edge, else plain */
  faces(B, api, r, front, h) {
    const E = api.el, s = h / r.mm[1], out = [];
    for (const face of ['back', 'spine', 'front']) {
      const w = Math.max(8, Math.round((face === 'spine' ? r.mm[2] : r.mm[0]) * s));
      const real = r.faces && r.faces[face];
      const node = E('div', { class: 'cbk-face cbk-' + face, style: { width: w + 'px', height: h + 'px' }, title: face });
      if (real) node.style.backgroundImage = 'url("' + real + '")';
      else if (front && face === 'front') node.style.backgroundImage = 'url("' + front.src + '")';
      else if (front) { const e = B.edgeFace(front, face, w * 2, h * 2); node.style.backgroundImage = 'url("' + e.canvas.toDataURL('image/jpeg', 0.88) + '")'; node.style.color = e.ink; node.style.setProperty('--ol', e.ink === '#1b1f24' ? '#fff' : '#000'); node.title = face + ': made from the front cover’s left edge (3 pixel columns), as a paperback’s cover folds round'; node.classList.add('edge'); }
      else node.classList.add('plain');
      if (face === 'spine' && (!real)) node.append(E('span', null, r.title || ''));
      out.push(node);
    }
    return out;
  },

  /* —— Dewey shelves as a carousel —— */
  shelfView(B, api, inp) {
    const E = api.el;
    const recs = (inp.records || []).map((x) => Object.assign(B.record(x), { faces: x.faces || {}, id: x.id }));
    if (!recs.length) return E('div', { class: 'cbk-empty' }, 'No books passed in yet. Apps open this with their books (FileCraft’s Library, ABDGCraft’s My books); each lands on the shelf of its Dewey class.');
    const wrap = E('div', { class: 'cbk-shelves' });
    for (const sh of B.shelves(recs)) {
      const row = E('div', { class: 'cbk-carousel', tabindex: 0, title: 'Scroll, drag or use ← → to turn through the books; click one to open it' });
      for (const r of sh.books) {
        const cover = E('button', { type: 'button', class: 'cbk-book', title: [r.title, r.author, r.dewey, r.isbn].filter(Boolean).join(' · '), onclick: () => { if (typeof inp.onOpen === 'function') inp.onOpen(r); else window.dispatchEvent(new CustomEvent('craft-books-open', { detail: r })); } });
        if (r.faces.front) cover.style.backgroundImage = 'url("' + r.faces.front + '")';
        else cover.append(E('span', null, r.title), E('small', null, r.author || ''));
        cover.append(E('em', null, r.dewey || ''));
        row.append(cover);
      }
      const turn = () => { const mid = row.scrollLeft + row.clientWidth / 2; for (const b of row.children) { const c = b.offsetLeft + b.offsetWidth / 2, d = Math.max(-1, Math.min(1, (c - mid) / (row.clientWidth / 2))); b.style.transform = 'perspective(700px) rotateY(' + (-d * 38).toFixed(1) + 'deg) scale(' + (1 - Math.abs(d) * 0.18).toFixed(3) + ')'; b.style.zIndex = String(100 - Math.round(Math.abs(d) * 50)); } };
      row.addEventListener('scroll', () => requestAnimationFrame(turn), { passive: true });
      row.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); row.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * 130, behavior: 'smooth' }); } });
      wrap.append(E('h4', { title: sh.code === '—' ? 'Books without a Dewey number yet' : 'Dewey class ' + sh.code }, (sh.code === '—' ? '' : sh.code + ' · ') + sh.name + ' (' + sh.books.length + ')'), row);
      requestAnimationFrame(turn);
    }
    return wrap;
  },

  style() {
    if (document.getElementById('cbk-css')) return;
    const s = document.createElement('style'); s.id = 'cbk-css';
    s.textContent = `.cbk{font:14px/1.4 system-ui,'Segoe UI',sans-serif;min-width:min(760px,94vw);color:#2e261c}
.cbk-tabs{display:flex;gap:6px;margin-bottom:10px}.cbk-tabs button{padding:6px 12px;border:1px solid #c9bfa8;border-radius:8px;background:#f4eee0;color:#2e261c;cursor:pointer}
.cbk-tabs button[aria-selected=true]{background:#b9581a;color:#fff;border-color:#b9581a}
.cbk-drop{border:2px dashed #c9bfa8;border-radius:10px;padding:14px;text-align:center;color:#6b6255;cursor:pointer;margin-bottom:10px}.cbk-drop.on{background:#fff3df;border-color:#b9581a}
.cbk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}.cbk-grid label{display:flex;flex-direction:column;font-size:12px;color:#5b5348;gap:3px}
.cbk-grid input,.cbk-grid select{padding:6px 8px;border:1px solid #c9bfa8;border-radius:6px;font:inherit;background:#fffdf7;color:#2e261c}.cbk-grid input.bad{border-color:#c0392b;background:#fff1ef}
.cbk-facts{margin:10px 0;display:grid;gap:3px;font-size:13px}.cbk-facts code{font-size:11.5px;word-break:break-all;cursor:copy}
.cbk-faces{display:flex;align-items:flex-end;gap:2px;margin:8px 0 12px;perspective:800px}.cbk-face{background:#d9cfb8 center/100% 100% no-repeat;border-radius:2px;box-shadow:0 2px 6px rgba(0,0,0,.18);position:relative;overflow:hidden}
.cbk-face.plain{background:#8a7b63}.cbk-spine span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);white-space:nowrap;font-weight:600;font-size:11px;max-width:140px;overflow:hidden;text-overflow:ellipsis;color:#fff;text-shadow:-1px -1px 0 var(--ol,#000),1px -1px 0 var(--ol,#000),-1px 1px 0 var(--ol,#000),1px 1px 0 var(--ol,#000),0 -1px 0 var(--ol,#000),0 1px 0 var(--ol,#000),-1px 0 0 var(--ol,#000),1px 0 0 var(--ol,#000)}
.cbk-face.edge span{color:inherit}.cbk-plain-ol .cbk-spine span,.cbk-plain-ol .cbk-book{text-shadow:none}
.cbk-row{display:flex;gap:8px;flex-wrap:wrap}.cbk-row button{padding:7px 12px;border:1px solid #c9bfa8;border-radius:8px;background:#f4eee0;color:#2e261c;cursor:pointer}
.cbk-shelves h4{margin:14px 0 4px;font-size:14px;color:#3a2f22}.cbk-carousel{display:flex;gap:6px;overflow-x:auto;scroll-snap-type:x mandatory;padding:14px 40%;background:linear-gradient(#0000 86%,#8a6a45 86%,#6d5236);border-radius:6px}
.cbk-book{flex:none;width:110px;height:160px;scroll-snap-align:center;border:0;border-radius:3px;background:#5b6b7a center/cover no-repeat;color:#fff;box-shadow:0 6px 14px rgba(0,0,0,.35);cursor:pointer;transition:transform .12s;position:relative;display:flex;flex-direction:column;justify-content:center;padding:6px;text-align:center;font:600 12px/1.25 system-ui}
.cbk-book{text-shadow:-1px -1px 0 var(--ol,#000),1px -1px 0 var(--ol,#000),-1px 1px 0 var(--ol,#000),1px 1px 0 var(--ol,#000),0 -1px 0 var(--ol,#000),0 1px 0 var(--ol,#000),-1px 0 0 var(--ol,#000),1px 0 0 var(--ol,#000)}.cbk-book small{font-weight:400;opacity:.85}.cbk-book em{position:absolute;right:4px;bottom:3px;font:10px system-ui;background:#0008;padding:0 4px;border-radius:3px;font-style:normal}
.cbk-empty{padding:20px;color:#6b6255}`;
    document.head.append(s);
  },
});
