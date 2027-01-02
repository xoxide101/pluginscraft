/* PluginsCraft BOOKS core (2027-01-01): one book record and the book tools every Craft app shares
   (FileCraft's Library, ABDGCraft's My books and shelves). Works in a browser (window.CraftBooks) and in Node (require).

   record(x) → { title, author, isbn, isbn10, sha256, dewey, deweyClass, binding, mm: [w, h, spine], year, series, index, faces }
     every book keeps Title, Author, ISBN and a SHA-256 of its file, so a library can be pulled from and pushed to
     Calibre and other apps and the same book is known again anywhere (hash first, then ISBN, then title + author).
   isbn: clean(s), valid(s), to13(s), to10(s)
   workKey(r)            same book in another format (PDF / EPUB): title letters + author letters
   BINDINGS, geom(r)     hardback or paperback trims in mm; spine from pages (boards only on a hardback)
   DEWEY                 the ten classes and the computer-book divisions; deweyClass(n) → { code, name }
   shelves(records)      records → [{ code, name, books: [...] }] in Dewey order (unclassed last)
   opf(r) / readOpf(xml) Calibre's metadata.opf, written and read (ISBN, Dewey as #dewey, SHA-256 as #sha256)
   edgeFace(img, face, w, h, opts)  browser: a spine or back made from the front's left edge (3 pixel columns) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CraftBooks = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- ISBN ---------- */
  const clean = (s) => String(s == null ? '' : s).toUpperCase().replace(/^(URN:)?ISBN[:\s-]*(1[03])?[:\s-]*/, '').replace(/[^0-9X]/g, '');
  function valid(s) {
    const d = clean(s);
    if (d.length === 10) { let t = 0; for (let i = 0; i < 10; i++) { const v = d[i] === 'X' ? (i === 9 ? 10 : NaN) : +d[i]; t += v * (10 - i); } return t % 11 === 0; }
    if (d.length === 13 && /^\d+$/.test(d)) { let t = 0; for (let i = 0; i < 13; i++) t += +d[i] * (i % 2 ? 3 : 1); return t % 10 === 0; }
    return false;
  }
  function to13(s) {
    const d = clean(s);
    if (d.length === 13) return valid(d) ? d : '';
    if (d.length !== 10 || !valid(d)) return '';
    const b = '978' + d.slice(0, 9); let t = 0; for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1);
    return b + ((10 - (t % 10)) % 10);
  }
  function to10(s) {
    const d = to13(s);
    if (!d || !d.startsWith('978')) return '';
    const b = d.slice(3, 12); let t = 0; for (let i = 0; i < 9; i++) t += +b[i] * (10 - i);
    const c = (11 - (t % 11)) % 11; return b + (c === 10 ? 'X' : String(c));
  }
  const isbn = { clean, valid, to13, to10 };

  /* ---------- bindings and size ---------- */
  const BINDINGS = {
    hardback: { label: 'Hardback 152 × 229 mm', w: 152, h: 229, board: 2.5 },
    pocket: { label: 'Paperback, pocket 108 × 175 mm', w: 108, h: 175, board: 0.3 },
    trade: { label: 'Paperback, trade 152 × 229 mm', w: 152, h: 229, board: 0.3 },
    it178: { label: 'Paperback, computer book 178 × 233 mm', w: 178, h: 233, board: 0.3 },
    it178b: { label: 'Paperback, computer book 178 × 235 mm', w: 178, h: 235, board: 0.3 },
    it187: { label: 'Paperback, computer book 187 × 235 mm', w: 187, h: 235, board: 0.3 },
    it191: { label: 'Paperback, computer book 191 × 235 mm', w: 191, h: 235, board: 0.3 },
    it254: { label: 'Paperback, computer book 178 × 254 mm', w: 178, h: 254, board: 0.3 },
    it203: { label: 'Paperback, workbook 203 × 254 mm', w: 203, h: 254, board: 0.3 },
  };
  function geom(r) {
    const b = BINDINGS[r && r.binding] || BINDINGS.hardback;
    const pages = Math.max(4, Number(r && r.pages) || 300);
    return { w: b.w, h: b.h, spine: Math.max(3, Math.round((pages / 2 * 0.1 + 2 * b.board) * 10) / 10), board: b.board, paperback: b.board < 1 };
  }

  /* ---------- Dewey ---------- */
  const DEWEY = [
    ['000', 'Computers, information and general works'], ['100', 'Philosophy and psychology'], ['200', 'Religion'],
    ['300', 'Social sciences'], ['400', 'Language'], ['500', 'Science'], ['600', 'Technology'],
    ['700', 'Arts and recreation'], ['800', 'Literature'], ['900', 'History and geography'],
  ];
  /* the divisions a computer-book library fills most */
  const DEWEY_SUB = { '004': 'Computers and hardware', '005': 'Programming and software', '006': 'Graphics, games, AI and multimedia', '794': 'Games (play)', '741': 'Drawing, comics and graphic novels', '813': 'American fiction', '823': 'English fiction' };
  function deweyClass(n) {
    const m = /^\s*(\d{3})(?:\.\d+)?/.exec(String(n == null ? '' : n));
    if (!m) return null;
    const top = m[1][0] + '00', row = DEWEY.find((d) => d[0] === top);
    return { code: top, name: row ? row[1] : '', division: DEWEY_SUB[m[1]] || '', number: m[0].trim() };
  }
  function shelves(records) {
    const by = new Map();
    for (const r of records || []) {
      const c = deweyClass(r.dewey);
      const k = c ? c.code : '';
      if (!by.has(k)) by.set(k, { code: k || '—', name: c ? c.name : 'Not classified yet', books: [] });
      by.get(k).books.push(r);
    }
    const num = (r) => parseFloat(String(r.dewey || '').replace(/[^\d.]/g, '')) || 0;
    const out = Array.from(by.values());
    for (const s of out) s.books.sort((a, b) => num(a) - num(b) || surname(a.author).localeCompare(surname(b.author)) || String(a.title).localeCompare(String(b.title)));
    return out.sort((a, b) => (a.code === '—') - (b.code === '—') || a.code.localeCompare(b.code));
  }
  const surname = (a) => { const s = String(a || '').split(/\s*(?:&|,|\band\b)\s*/i)[0].trim().split(/\s+/); return s[s.length - 1] || ''; };

  /* ---------- the record ---------- */
  const letters = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const workKey = (r) => letters(String(r.title || '').replace(/\b(?:web[- ]?pdf|e?pub|pdf|mobi|azw3?)\b/gi, '')) + '|' + letters(r.author);
  function record(x) {
    x = x || {};
    const i13 = to13(x.isbn || x.isbn13 || ''), c = deweyClass(x.dewey || x.ddc);
    const g = geom(x);
    return {
      title: String(x.title || '').trim(), author: String(x.author || '').trim(),
      isbn: i13 || clean(x.isbn || ''), isbn10: i13 ? to10(i13) : '', isbnValid: !!i13,
      sha256: /^[0-9a-f]{64}$/i.test(x.sha256 || x.hash || '') ? String(x.sha256 || x.hash).toLowerCase() : '',
      dewey: c ? c.number : '', deweyClass: c ? c.code : '', binding: BINDINGS[x.binding] ? x.binding : 'hardback',
      mm: [g.w, g.h, g.spine], year: x.year ? String(x.year) : '', series: x.series || '', index: x.index == null ? null : Number(x.index),
      publisher: x.publisher || '', pages: Number(x.pages) || null, faces: x.faces || {}, key: workKey(x),
    };
  }
  /* the same book? hash first, then ISBN, then title + author */
  function same(a, b) {
    if (a.sha256 && b.sha256) return a.sha256 === b.sha256;
    const ia = to13(a.isbn), ib = to13(b.isbn);
    if (ia && ib) return ia === ib;
    return workKey(a) === workKey(b);
  }
  async function sha256(blob) {
    const buf = blob instanceof ArrayBuffer ? blob : await blob.arrayBuffer();
    const h = await (typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : require('crypto').webcrypto.subtle).digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- Calibre metadata.opf ---------- */
  const xml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const fileAs = (a) => String(a || '').split(/\s*(?:&|\band\b)\s*/i).map((p) => { const w = p.trim().split(/\s+/); return w.length > 1 ? w[w.length - 1] + ', ' + w.slice(0, -1).join(' ') : p.trim(); }).join(' & ');
  const column = (name, label, value, type) => JSON.stringify({ table: 'custom_column_' + name, column: 'value', datatype: type || 'text', is_multiple: {}, kind: 'field', name: label, search_terms: ['#' + name], label: name, colnum: 0, display: {}, is_custom: true, is_category: false, link_column: 'value', category_sort: 'value', is_csp: false, is_editable: true, rec_index: 0, '#value#': value, '#extra#': null, is_multiple2: {} });
  function opf(r, uuid) {
    r = record(r);
    const id = uuid || ('xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx').replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
    const authors = r.author ? r.author.split(/\s*(?:&|\band\b)\s*/i).filter(Boolean) : [];
    return [
      "<?xml version='1.0' encoding='utf-8'?>",
      '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="uuid_id" version="2.0">',
      '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">',
      '    <dc:identifier opf:scheme="uuid" id="uuid_id">' + id + '</dc:identifier>',
      '    <dc:title>' + xml(r.title) + '</dc:title>',
      ...authors.map((a) => '    <dc:creator opf:file-as="' + xml(fileAs(a)) + '" opf:role="aut">' + xml(a) + '</dc:creator>'),
      r.isbn ? '    <dc:identifier opf:scheme="ISBN">' + xml(r.isbn) + '</dc:identifier>' : '',
      r.dewey ? '    <dc:identifier opf:scheme="DDC">' + xml(r.dewey) + '</dc:identifier>' : '',
      r.year ? '    <dc:date>' + xml(/^\d{4}$/.test(r.year) ? r.year + '-01-01T00:00:00+00:00' : r.year) + '</dc:date>' : '',
      r.publisher ? '    <dc:publisher>' + xml(r.publisher) + '</dc:publisher>' : '',
      r.series ? '    <meta name="calibre:series" content="' + xml(r.series) + '"/>' : '',
      r.series && r.index != null ? '    <meta name="calibre:series_index" content="' + r.index + '"/>' : '',
      r.dewey ? '    <meta name="calibre:user_metadata:#dewey" content="' + xml(column('dewey', 'Dewey', r.dewey)) + '"/>' : '',
      r.sha256 ? '    <meta name="calibre:user_metadata:#sha256" content="' + xml(column('sha256', 'SHA-256', r.sha256)) + '"/>' : '',
      '  </metadata>',
      '  <guide>',
      '    <reference type="cover" title="Cover" href="cover.jpg"/>',
      '  </guide>',
      '</package>',
    ].filter(Boolean).join('\n') + '\n';
  }
  /* small, tolerant reader (no DOM needed): the fields opf() writes, and Calibre's own */
  function readOpf(text) {
    const s = String(text || '');
    const un = (v) => String(v || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').trim();
    const tag = (name) => [...s.matchAll(new RegExp('<(?:dc:)?' + name + '\\b([^>]*)>([\\s\\S]*?)</(?:dc:)?' + name + '>', 'gi'))].map((m) => ({ attrs: m[1], text: un(m[2]) }));
    const attr = (a, n) => { const m = new RegExp(n + '\\s*=\\s*"([^"]*)"', 'i').exec(a) || new RegExp(n + "\\s*=\\s*'([^']*)'", 'i').exec(a); return m ? un(m[1]) : ''; };
    const meta = {};
    for (const m of s.matchAll(/<meta\b([^>]*)\/?>/gi)) { const n = attr(m[1], 'name'); if (n) meta[n] = attr(m[1], 'content'); }
    const ids = tag('identifier');
    const byScheme = (re) => (ids.find((i) => re.test(attr(i.attrs, 'opf:scheme') || attr(i.attrs, 'scheme')) || re.test(i.text.split(':')[0])) || {}).text || '';
    const custom = (n) => { try { return String(JSON.parse(meta['calibre:user_metadata:#' + n] || '{}')['#value#'] || ''); } catch (e) { return ''; } };
    const year = ((tag('date')[0] || {}).text || '').slice(0, 4);
    return record({
      title: (tag('title')[0] || {}).text || '',
      author: tag('creator').filter((c) => !attr(c.attrs, 'opf:role') || attr(c.attrs, 'opf:role') === 'aut').map((c) => c.text).join(' & '),
      isbn: byScheme(/^isbn$/i).replace(/^(urn:)?isbn:/i, ''), dewey: byScheme(/^(ddc|dewey)$/i) || custom('dewey') || custom('ddc'),
      sha256: custom('sha256'), year: /^\d{4}$/.test(year) ? year : '', publisher: (tag('publisher')[0] || {}).text || '',
      series: meta['calibre:series'] || '', index: meta['calibre:series_index'] ? Number(meta['calibre:series_index']) : null,
    });
  }

  /* ---------- the edge trick (browser) ----------
     A paperback's cover is one sheet folded round the spine, so the front's left edge carries on round it: the 3
     leftmost pixel columns (after any flat white scan margin, up to 3% of the width) stretched across the face, with a
     soft shade at the fold. Returns { canvas, ink } (ink: the title colour that reads best on it). */
  function edgeFace(img, face, w, h, opts) {
    opts = opts || {};
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const mk = (cw, ch) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw)); c.height = Math.max(1, Math.round(ch)); return c; };
    const probe = mk(Math.max(4, Math.ceil(iw * 0.03) + 3), 64), px = probe.getContext('2d');
    px.drawImage(img, 0, 0, probe.width, ih, 0, 0, probe.width, 64);
    const d = px.getImageData(0, 0, probe.width, 64).data;
    const col = (cx) => { let sum = 0, lo = 255, hi = 0; for (let y = 0; y < 64; y++) { const i = (y * probe.width + cx) * 4, v = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += v; lo = Math.min(lo, v); hi = Math.max(hi, v); } return { mean: sum / 64, spread: hi - lo }; };
    let x0 = 0; while (x0 < probe.width - 3) { const c = col(x0); if (!(c.mean > 238 && c.spread < 18)) break; x0++; }
    let lum = 0; for (let cx = x0; cx < x0 + 3; cx++) lum += col(cx).mean; lum /= 3;
    const c = mk(w, h), x = c.getContext('2d'), n = opts.columns || 3;
    x.drawImage(img, x0, 0, n, ih, 0, 0, c.width, c.height);   // the probe copies the left columns 1:1, so x0 is already a source column
    const gr = x.createLinearGradient(0, 0, c.width, 0);
    if (face === 'spine') { gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(0.12, 'rgba(0,0,0,0)'); gr.addColorStop(0.88, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); }
    else { gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.96, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); }
    x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    return { canvas: c, ink: lum > 150 ? '#1b1f24' : '#f7f3ea', margin: x0 };
  }

  return { isbn, BINDINGS, geom, DEWEY, DEWEY_SUB, deweyClass, shelves, record, same, workKey, sha256, opf, readOpf, edgeFace, version: '2027.01.01' };
});
