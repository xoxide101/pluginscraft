/* Craft docs · MIT License · Copyright (c) 2026 xoxide101 · written together with Claude (Anthropic's AI model)
   Free to use, change and share; keep this notice. The full text: LICENSE (beside PluginsCraft).

   📄 Craft docs (craft-docs.js): files in and out of rich text, for every Craft app (the Craft editor loads it the first time
   a document is opened or saved). Nothing is sent anywhere: every format is read and written in the browser.
     CraftDocs.read(file) → Promise { html, kind, name, note? }   what is inside a file, as HTML for the editor:
        Word (.docx: paragraphs, headings, bold / italic / underline / strike, colours, lists, tables, pictures, line breaks)
        OpenDocument text (.odt: paragraphs, headings, lists, tables), rich text (.rtf: fonts' looks, colours, sizes, alignment,
        tables, pictures), web pages (.html / .htm), Markdown (.md), text (.txt, .log, .ini…), CSV / TSV (a table), JSON (as code),
        pictures (as a picture); anything else → null (the editor can put it in as a file link instead)
     CraftDocs.write(html, fmt, name) → { blob, name }   fmt: 'html' (web page), 'doc' (Word opens it), 'rtf', 'txt', 'md'
     CraftDocs.save(html, fmt, name)                    the same, downloaded
     CraftDocs.rtfToHtml(rtf), htmlToRtf(html), htmlToMarkdown(html), markdownToHtml(md), textToHtml(text), csvToHtml(text, sep)
     CraftDocs.FORMATS: the list for an Open box (accept) and for Save as
*/
(function () {
  if (window.CraftDocs) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ext = (name) => (String(name).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  const TEXT_EXT = ['txt', 'text', 'log', 'ini', 'cfg', 'conf', 'nfo', 'diz', 'asc', 'bat', 'cmd', 'ps1', 'sh', 'js', 'css', 'xml', 'yml', 'yaml', 'sql', 'php', 'py'];
  const FORMATS = {
    open: '.docx,.odt,.rtf,.html,.htm,.md,.markdown,.txt,.csv,.tsv,.json,.log,.ini,.xml,image/*',
    openNames: 'Word (.docx), OpenDocument (.odt), rich text (.rtf), web page (.html), Markdown (.md), text (.txt and the like), CSV / TSV (a table), JSON, pictures',
    save: [['html', 'Web page (.html)'], ['doc', 'Word (.doc)'], ['rtf', 'Rich text (.rtf)'], ['txt', 'Text only (.txt)'], ['md', 'Markdown (.md)']],
  };

  // ---------------------------------------------------------------- zip (a .docx and an .odt are zip files): the browser's own inflate
  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('not a zip file');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      files[name] = async () => { const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(start, start + size);
        if (method === 0) return data; if (method !== 8) throw new Error('a zip packing this reader does not know (' + method + ')');
        return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
    }
    return files;
  }
  const utf8 = (u8) => new TextDecoder().decode(u8);
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };
  const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
  const kids = (el, tag) => [...el.childNodes].filter((c) => c.nodeType === 1 && (!tag || c.nodeName === tag));

  // ---------------------------------------------------------------- Word (.docx)
  async function docxToHtml(buf) {
    const z = await unzip(buf); if (!z['word/document.xml']) throw new Error('no word/document.xml: not a Word file');
    const doc = xml(utf8(await z['word/document.xml']())), rels = {};
    if (z['word/_rels/document.xml.rels']) for (const r of xml(utf8(await z['word/_rels/document.xml.rels']())).getElementsByTagName('Relationship')) rels[r.getAttribute('Id')] = r.getAttribute('Target');
    const num = {};   // numbering: which lists are numbered (decimal) and which are bullets
    if (z['word/numbering.xml']) { const nx = xml(utf8(await z['word/numbering.xml']())), abs = {};
      for (const a of nx.getElementsByTagName('w:abstractNum')) { const f = a.getElementsByTagName('w:numFmt')[0]; abs[a.getAttribute('w:abstractNumId')] = f ? f.getAttribute('w:val') : 'bullet'; }
      for (const nn of nx.getElementsByTagName('w:num')) { const a = nn.getElementsByTagName('w:abstractNumId')[0]; if (a) num[nn.getAttribute('w:numId')] = abs[a.getAttribute('w:val')] || 'bullet'; } }
    const pics = {}; const picOf = async (id) => { const t = rels[id]; if (!t) return ''; const path = 'word/' + t.replace(/^\/?word\//, '').replace(/^\.\//, ''); if (pics[path] != null) return pics[path];
      const f = z[path]; pics[path] = f ? 'data:' + (MIME[ext(path)] || 'image/png') + ';base64,' + b64(await f()) : ''; return pics[path]; };
    const val = (el, tag) => { const x = el && el.getElementsByTagName(tag)[0]; return x ? (x.getAttribute('w:val') ?? 'true') : null; };
    const on = (v) => v != null && v !== '0' && v !== 'false' && v !== 'none';
    async function run(r) {
      const pr = kids(r, 'w:rPr')[0]; let t = '';
      for (const c of kids(r)) {
        if (c.nodeName === 'w:t') t += esc(c.textContent); else if (c.nodeName === 'w:tab') t += '&emsp;'; else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') t += '<br>';
        else if (c.nodeName === 'w:drawing' || c.nodeName === 'w:pict') { const bl = c.getElementsByTagName('a:blip')[0] || c.getElementsByTagName('v:imagedata')[0]; const id = bl && (bl.getAttribute('r:embed') || bl.getAttribute('r:id'));
          const ex = c.getElementsByTagName('wp:extent')[0], w = ex ? Math.round(+ex.getAttribute('cx') / 9525) : 0; const src = id ? await picOf(id) : ''; if (src) t += `<img src="${src}"${w ? ` width="${w}"` : ''} style="max-width:100%">`; }
        else if (c.nodeName === 'w:sym') t += esc(String.fromCharCode(parseInt(c.getAttribute('w:char') || '20', 16) & 0xff));
      }
      if (!t || !pr) return t;
      const st = []; const col = val(pr, 'w:color'); if (col && /^[0-9a-f]{6}$/i.test(col)) st.push('color:#' + col);
      const sz = val(pr, 'w:sz'); if (sz && +sz) st.push('font-size:' + (+sz / 2) + 'pt'); const hl = val(pr, 'w:highlight'); if (hl && hl !== 'none') st.push('background-color:' + hl);
      if (st.length) t = `<span style="${st.join(';')}">${t}</span>`;
      if (on(val(pr, 'w:strike'))) t = `<s>${t}</s>`; if (on(val(pr, 'w:u'))) t = `<u>${t}</u>`; if (on(val(pr, 'w:i'))) t = `<i>${t}</i>`; if (on(val(pr, 'w:b'))) t = `<b>${t}</b>`;
      const va = val(pr, 'w:vertAlign'); if (va === 'superscript') t = `<sup>${t}</sup>`; else if (va === 'subscript') t = `<sub>${t}</sub>`;
      return t;
    }
    async function inline(p) { let s = ''; for (const c of kids(p)) { if (c.nodeName === 'w:r') s += await run(c); else if (c.nodeName === 'w:hyperlink') { let t = ''; for (const r of kids(c, 'w:r')) t += await run(r); const href = rels[c.getAttribute('r:id')]; s += href ? `<a href="${esc(href)}">${t}</a>` : t; } else if (c.nodeName === 'w:ins' || c.nodeName === 'w:smartTag' || c.nodeName === 'w:sdt' || c.nodeName === 'w:sdtContent') s += await inline(c); } return s; }
    async function para(p) {
      const pr = kids(p, 'w:pPr')[0], style = (val(pr, 'w:pStyle') || '').toLowerCase(), jc = val(pr, 'w:jc'), np = pr && pr.getElementsByTagName('w:numPr')[0];
      const body = (await inline(p)) || '<br>', al = jc === 'center' ? 'center' : jc === 'right' || jc === 'end' ? 'right' : jc === 'both' ? 'justify' : '', sa = al ? ` style="text-align:${al}"` : '';
      const tag = /^(title|heading1|heading 1|kop1)$/.test(style) ? 'h1' : /^(subtitle|heading2|heading 2|kop2)$/.test(style) ? 'h2' : /^heading[3-9]|^heading [3-9]/.test(style) ? 'h3' : /quote/.test(style) ? 'blockquote' : 'p';
      if (np) { const id = val(np, 'w:numId'), lvl = +(val(np, 'w:ilvl') || 0); return { li: true, kind: num[id] && num[id] !== 'bullet' ? 'ol' : 'ul', lvl, html: `<li${sa}>${body}</li>` }; }
      return { html: `<${tag}${sa}>${body}</${tag}>` };
    }
    async function table(t) {
      let s = '<table style="border-collapse:collapse">';
      for (const tr of kids(t, 'w:tr')) { s += '<tr>'; for (const tc of kids(tr, 'w:tc')) { const pr = kids(tc, 'w:tcPr')[0], span = +(val(pr, 'w:gridSpan') || 1), vm = val(pr, 'w:vMerge'); if (vm === 'true' || vm === 'continue') continue;
        s += `<td${span > 1 ? ` colspan="${span}"` : ''} style="border:1px solid #999;padding:4px 8px;vertical-align:top">${await blocks(tc)}</td>`; } s += '</tr>'; }
      return s + '</table>';
    }
    async function blocks(el) { let out = '', list = null; const end = () => { if (list) { out += `<${list}>` + listBuf + `</${list}>`; list = null; listBuf = ''; } }; let listBuf = '';
      for (const c of kids(el)) {
        if (c.nodeName === 'w:p') { const b = await para(c); if (b.li) { if (list !== b.kind) { end(); list = b.kind; } listBuf += b.html; } else { end(); out += b.html; } }
        else if (c.nodeName === 'w:tbl') { end(); out += await table(c); } else if (c.nodeName === 'w:sdt') { end(); const sc = c.getElementsByTagName('w:sdtContent')[0]; if (sc) out += await blocks(sc); } }
      end(); return out; }
    const body = doc.getElementsByTagName('w:body')[0]; return body ? await blocks(body) : '';
  }

  // ---------------------------------------------------------------- OpenDocument text (.odt)
  async function odtToHtml(buf) {
    const z = await unzip(buf); if (!z['content.xml']) throw new Error('no content.xml: not an OpenDocument file');
    const doc = xml(utf8(await z['content.xml']()));
    const span = (el) => { let s = ''; for (const c of el.childNodes) { if (c.nodeType === 3) s += esc(c.data); else if (c.nodeName === 'text:s') s += ' '.repeat(+(c.getAttribute('text:c') || 1)); else if (c.nodeName === 'text:tab') s += '&emsp;'; else if (c.nodeName === 'text:line-break') s += '<br>';
      else if (c.nodeName === 'text:a') s += `<a href="${esc(c.getAttribute('xlink:href') || '')}">${span(c)}</a>`; else if (c.nodeType === 1) s += span(c); } return s; };
    const blocks = (el) => { let s = ''; for (const c of kids(el)) {
      if (c.nodeName === 'text:p') s += `<p>${span(c) || '<br>'}</p>`; else if (c.nodeName === 'text:h') { const l = Math.min(3, +(c.getAttribute('text:outline-level') || 1)); s += `<h${l}>${span(c)}</h${l}>`; }
      else if (c.nodeName === 'text:list') s += '<ul>' + kids(c, 'text:list-item').map((li) => `<li>${blocks(li).replace(/^<p>|<\/p>$/g, '')}</li>`).join('') + '</ul>';
      else if (c.nodeName === 'table:table') s += '<table style="border-collapse:collapse">' + [...c.getElementsByTagName('table:table-row')].map((tr) => '<tr>' + kids(tr, 'table:table-cell').map((td) => `<td style="border:1px solid #999;padding:4px 8px;vertical-align:top"${+td.getAttribute('table:number-columns-spanned') > 1 ? ` colspan="${td.getAttribute('table:number-columns-spanned')}"` : ''}>${blocks(td)}</td>`).join('') + '</tr>').join('') + '</table>';
      else if (c.nodeName === 'text:section' || c.nodeName === 'office:text') s += blocks(c); } return s; };
    const t = doc.getElementsByTagName('office:text')[0]; return t ? blocks(t) : '';
  }

  // ---------------------------------------------------------------- rich text (.rtf) → HTML
  const CP1252 = { 0x80: 8364, 0x82: 8218, 0x83: 402, 0x84: 8222, 0x85: 8230, 0x86: 8224, 0x87: 8225, 0x88: 710, 0x89: 8240, 0x8a: 352, 0x8b: 8249, 0x8c: 338, 0x8e: 381, 0x91: 8216, 0x92: 8217, 0x93: 8220, 0x94: 8221, 0x95: 8226, 0x96: 8211, 0x97: 8212, 0x98: 732, 0x99: 8482, 0x9a: 353, 0x9b: 8250, 0x9c: 339, 0x9e: 382, 0x9f: 376 };
  const SKIP = /^(fonttbl|stylesheet|info|listtable|listoverridetable|revtbl|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|mmathPr|header|headerl|headerr|headerf|footer|footerl|footerr|footerf|fldinst|bkmkstart|bkmkend|pgdsctbl|filetbl|wgrffmtfilter|operator|author|title|company|nonshppict|objdata|blipuid)$/;
  function rtfToHtml(rtf) {
    rtf = String(rtf); let i = 0; const N = rtf.length;
    let st = { b: 0, i: 0, u: 0, s: 0, sup: 0, sub: 0, fs: 0, cf: 0, hl: 0, skip: 0, uc: 1, colortbl: 0, pict: 0 }; const stack = [];
    let pa = { al: '', intbl: 0 }; const colors = [];   // (the table's first entry, before its first ;, is "automatic")
    let runs = [], paras = [], row = [], rows = [], cell = [], skipN = 0, pic = null, colBuf = { r: 0, g: 0, b: 0, any: 0 };
    const style = (s) => { const css = []; if (s.cf && colors[s.cf]) css.push('color:' + colors[s.cf]); if (s.hl && colors[s.hl]) css.push('background-color:' + colors[s.hl]); if (s.fs && s.fs !== 24 && s.fs !== 22 && s.fs !== 20) css.push('font-size:' + s.fs / 2 + 'pt'); return css.join(';'); };
    const text = (t) => { if (st.skip || !t) return; if (skipN > 0) { const k = Math.min(skipN, t.length); skipN -= k; t = t.slice(k); if (!t) return; } const last = runs[runs.length - 1], sig = [st.b, st.i, st.u, st.s, st.sup, st.sub, style(st)].join('|');
      if (last && last.sig === sig && !last.raw) last.t += t; else runs.push({ sig, t, b: st.b, i: st.i, u: st.u, s: st.s, sup: st.sup, sub: st.sub, css: style(st) }); };
    const runsHtml = () => { const h = runs.map((r) => { if (r.raw) return r.raw; let x = esc(r.t).replace(/\t/g, '&emsp;').replace(/\n/g, '<br>'); if (r.css) x = `<span style="${r.css}">${x}</span>`; if (r.sub) x = `<sub>${x}</sub>`; if (r.sup) x = `<sup>${x}</sup>`; if (r.s) x = `<s>${x}</s>`; if (r.u) x = `<u>${x}</u>`; if (r.i) x = `<i>${x}</i>`; if (r.b) x = `<b>${x}</b>`; return x; }).join(''); runs = []; return h; };
    const endPara = () => { const h = runsHtml(), al = pa.al ? ` style="text-align:${pa.al}"` : ''; if (pa.intbl) cell.push(h); else { flushTable(); paras.push(`<p${al}>${h || '<br>'}</p>`); } };
    const flushTable = () => { if (!rows.length) return; paras.push('<table style="border-collapse:collapse">' + rows.map((r) => '<tr>' + r.map((c) => `<td style="border:1px solid #999;padding:4px 8px;vertical-align:top">${c || '<br>'}</td>`).join('') + '</tr>').join('') + '</table>'); rows = []; };
    while (i < N) {
      const ch = rtf[i];
      if (ch === '{') { stack.push(Object.assign({}, st)); st = Object.assign({}, st, { colortbl: 0 }); i++; if (rtf.startsWith('\\*', i)) { st.skip = 1; } continue; }
      if (ch === '}') { if (st.pict && pic && pic.hex) { const hex = pic.hex.replace(/[^0-9a-f]/gi, ''); const u8 = new Uint8Array(hex.length >> 1); for (let k = 0; k < u8.length; k++) u8[k] = parseInt(hex.substr(k * 2, 2), 16);
          if (pic.type) runs.push({ raw: `<img src="data:${pic.type};base64,${b64(u8)}"${pic.w ? ` width="${pic.w}"` : ''} style="max-width:100%">` }); pic = null; }
        st = stack.pop() || st; i++; continue; }
      if (ch === '\\') {
        const nx = rtf[i + 1];
        if (nx === '\\' || nx === '{' || nx === '}') { text(nx); i += 2; continue; }
        if (nx === "'") { const c = parseInt(rtf.substr(i + 2, 2), 16); i += 4; if (skipN > 0) { skipN--; continue; } text(String.fromCharCode(CP1252[c] || c)); continue; }
        if (nx === '~') { text('\u00a0'); i += 2; continue; } if (nx === '_') { text('\u2011'); i += 2; continue; } if (nx === '-') { i += 2; continue; }
        if (nx === '\n' || nx === '\r') { endPara(); i += 2; continue; }
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40)); if (!m) { i += 2; continue; } i += m[0].length;
        const w = m[1], n = m[2] != null ? +m[2] : null;
        if (st.colortbl) { if (w === 'red') { colBuf.r = n; colBuf.any = 1; } else if (w === 'green') { colBuf.g = n; colBuf.any = 1; } else if (w === 'blue') { colBuf.b = n; colBuf.any = 1; } continue; }
        if (st.pict) { if (w === 'pngblip') pic.type = 'image/png'; else if (w === 'jpegblip') pic.type = 'image/jpeg'; else if (w === 'picwgoal') pic.w = Math.round(n / 15); continue; }
        if (w === 'colortbl') { st.colortbl = 1; st.skip = 1; continue; } if (w === 'pict') { st.pict = 1; st.skip = 1; pic = { hex: '', type: '', w: 0 }; continue; }
        if (SKIP.test(w)) { st.skip = 1; continue; }
        if (st.skip) continue;
        switch (w) {
          case 'par': endPara(); break; case 'line': text('\n'); break; case 'tab': text('\t'); break; case 'sect': case 'page': endPara(); break;
          case 'b': st.b = n !== 0 ? 1 : 0; break; case 'i': st.i = n !== 0 ? 1 : 0; break; case 'ul': st.u = n !== 0 ? 1 : 0; break; case 'ulnone': st.u = 0; break; case 'strike': st.s = n !== 0 ? 1 : 0; break;
          case 'super': st.sup = 1; st.sub = 0; break; case 'sub': st.sub = 1; st.sup = 0; break; case 'nosupersub': st.sup = st.sub = 0; break;
          case 'fs': st.fs = n || 0; break; case 'cf': st.cf = n || 0; break; case 'highlight': case 'cb': st.hl = n || 0; break; case 'plain': Object.assign(st, { b: 0, i: 0, u: 0, s: 0, sup: 0, sub: 0, fs: 0, cf: 0, hl: 0 }); break;
          case 'pard': pa = { al: '', intbl: 0 }; break; case 'qc': pa.al = 'center'; break; case 'qr': pa.al = 'right'; break; case 'qj': pa.al = 'justify'; break; case 'ql': pa.al = ''; break; case 'intbl': pa.intbl = 1; break;
          case 'cell': { const h = runsHtml(); cell.push(h); row.push(cell.join('<br>')); cell = []; break; } case 'row': rows.push(row); row = []; pa.intbl = 0; break;
          case 'u': text(String.fromCharCode(n < 0 ? n + 65536 : n)); skipN = st.uc; break; case 'uc': st.uc = n || 0; break;
          case 'emdash': text('—'); break; case 'endash': text('–'); break; case 'bullet': text('•'); break; case 'lquote': text('‘'); break; case 'rquote': text('’'); break; case 'ldblquote': text('“'); break; case 'rdblquote': text('”'); break;
          default: break;
        }
        continue;
      }
      if (st.pict && pic) { pic.hex += ch; i++; continue; }
      if (st.colortbl) { if (ch === ';') { colors.push(colBuf.any ? `#${[colBuf.r, colBuf.g, colBuf.b].map((x) => x.toString(16).padStart(2, '0')).join('')}` : ''); colBuf = { r: 0, g: 0, b: 0, any: 0 }; } i++; continue; }
      if (ch === '\r' || ch === '\n') { i++; continue; }
      let j = i; while (j < N && !'\\{}\r\n'.includes(rtf[j])) j++; text(rtf.slice(i, j)); i = j;
    }
    if (runs.length) endPara(); flushTable();
    while (paras.length && paras[paras.length - 1] === '<p><br></p>') paras.pop();
    return paras.join('');
  }

  // ---------------------------------------------------------------- HTML → rich text (.rtf): Word, WordPad, LibreOffice open it
  function htmlToRtf(html) {
    const root = document.createElement('div'); root.innerHTML = html; const colors = [];
    const colIdx = (c) => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c) || []; let rgb = m.length ? [+m[1], +m[2], +m[3]] : null;
      if (!rgb && /^#[0-9a-f]{6}$/i.test(c)) rgb = [1, 3, 5].map((k) => parseInt(c.substr(k, 2), 16)); if (!rgb) return 0; const key = rgb.join(','); let k = colors.indexOf(key); if (k < 0) { colors.push(key); k = colors.length - 1; } return k + 1; };
    const t = (s) => s.replace(/[\\{}]/g, (c) => '\\' + c).replace(/[\u0080-\uffff]/g, (c) => { const n = c.charCodeAt(0); return '\\u' + (n > 32767 ? n - 65536 : n) + '?'; }).replace(/\t/g, '\\tab ');
    const PARA = /^(P|DIV|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|PRE|LI)$/;
    function inl(n) {
      if (n.nodeType === 3) return t(n.data.replace(/\s+/g, ' ')); if (n.nodeType !== 1) return '';
      const tag = n.tagName, inner = () => [...n.childNodes].map(inl).join(''), cs = n.style || {};
      if (tag === 'BR') return '\\line '; if (tag === 'IMG') return pict(n); if (PARA.test(tag) || tag === 'TABLE' || tag === 'UL' || tag === 'OL') return block(n);
      let pre = '', s = inner();
      if (tag === 'B' || tag === 'STRONG' || +cs.fontWeight >= 600 || cs.fontWeight === 'bold') pre += '\\b '; if (tag === 'I' || tag === 'EM' || cs.fontStyle === 'italic') pre += '\\i ';
      if (tag === 'U' || /underline/.test(cs.textDecoration || '')) pre += '\\ul '; if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || /line-through/.test(cs.textDecoration || '')) pre += '\\strike ';
      if (tag === 'SUP') pre += '\\super '; if (tag === 'SUB') pre += '\\sub ';
      if (cs.color) { const k = colIdx(cs.color); if (k) pre += '\\cf' + k + ' '; } if (cs.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)/.test(cs.backgroundColor)) { const k = colIdx(cs.backgroundColor); if (k) pre += '\\highlight' + k + ' '; }
      const pt = /([\d.]+)pt/.exec(cs.fontSize || ''), px = /([\d.]+)px/.exec(cs.fontSize || ''); if (pt || px) pre += '\\fs' + Math.round((pt ? +pt[1] : +px[1] * 0.75) * 2) + ' ';
      if (tag === 'A' && n.getAttribute('href')) return `{\\field{\\*\\fldinst HYPERLINK "${t(n.getAttribute('href'))}"}{\\fldrslt {\\ul\\cf${colIdx('#0563c1')} ${s}}}}`;
      return pre ? `{${pre}${s}}` : s;
    }
    function pict(img) { const m = /^data:image\/(png|jpeg);base64,(.*)$/.exec(img.getAttribute('src') || ''); if (!m) return ''; const bin = atob(m[2]); let hex = ''; for (let k = 0; k < bin.length; k++) { hex += bin.charCodeAt(k).toString(16).padStart(2, '0'); if (k % 64 === 63) hex += '\n'; }
      const w = Math.round((+img.getAttribute('width') || img.naturalWidth || 200) * 15), hh = Math.round((+img.getAttribute('height') || img.naturalHeight || 150) * 15);
      return `{\\pict\\${m[1] === 'png' ? 'pngblip' : 'jpegblip'}\\picwgoal${w}\\pichgoal${hh}\n${hex}}`; }
    const ALIGN = { center: '\\qc', right: '\\qr', justify: '\\qj' };
    function block(n, list, num) {
      const tag = n.tagName;
      if (tag === 'UL' || tag === 'OL') { let k = 0; return [...n.children].filter((c) => c.tagName === 'LI').map((li) => block(li, tag, ++k)).join(''); }
      if (tag === 'TABLE') { const rows = [...n.rows]; return rows.map((tr) => { const cells = [...tr.cells], w = Math.floor(9000 / Math.max(1, cells.reduce((a, c) => a + (c.colSpan || 1), 0))); let x = 0;
        return '\\trowd\\trgaph108' + cells.map((c) => { x += w * (c.colSpan || 1); return `\\clbrdrt\\brdrs\\brdrw10\\clbrdrl\\brdrs\\brdrw10\\clbrdrb\\brdrs\\brdrw10\\clbrdrr\\brdrs\\brdrw10\\cellx${x}`; }).join('') + '\n' + cells.map((c) => `\\pard\\intbl ${[...c.childNodes].map((k) => (k.nodeType === 1 && PARA.test(k.tagName) ? [...k.childNodes].map(inl).join('') + '\\line ' : inl(k))).join('').replace(/\\line $/, '')}\\cell `).join('') + '\\row\n'; }).join('') + '\\pard\n'; }
      if (tag === 'HR') return '\\pard\\brdrb\\brdrs\\brdrw10\\brsp20 \\par\n';
      const al = ALIGN[(n.style && n.style.textAlign) || ''] || '';
      const head = { H1: '\\b\\fs36 ', H2: '\\b\\fs30 ', H3: '\\b\\fs26 ', H4: '\\b ', H5: '\\b ', H6: '\\b ' }[tag] || '';
      const lead = list ? `\\fi-360\\li720 ${list === 'OL' ? num + '.' : '\\bullet'}\\tab ` : tag === 'BLOCKQUOTE' ? '\\li720 ' : tag === 'PRE' ? '\\f1 ' : '';
      let body = ''; for (const c of n.childNodes) body += c.nodeType === 1 && (PARA.test(c.tagName) || c.tagName === 'TABLE' || c.tagName === 'UL' || c.tagName === 'OL') ? '\\par\n' + block(c) : inl(c);
      return `\\pard\\plain\\sa120${al} ${lead}{${head}${body}}\\par\n`;
    }
    let body = ''; for (const c of root.childNodes) body += c.nodeType === 1 && (PARA.test(c.tagName) || /^(TABLE|UL|OL|HR)$/.test(c.tagName)) ? block(c) : c.nodeType === 3 && !c.data.trim() ? '' : `\\pard\\plain\\sa120 ${inl(c)}\\par\n`;
    const ct = colors.map((c) => { const [r, g, b] = c.split(','); return `\\red${r}\\green${g}\\blue${b};`; }).join('');
    return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fswiss Arial;}{\\f1\\fmodern Courier New;}}{\\colortbl;${ct}}\\viewkind4\\uc1\\fs22\n${body}}`;
  }

  // ---------------------------------------------------------------- Markdown, text, CSV
  function inlineMd(s) { return esc(s).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%">').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (m, a, b) => `<b>${a || b}</b>`).replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/~~([^~]+)~~/g, '<s>$1</s>'); }
  function markdownToHtml(md) {
    const L = String(md).replace(/\r/g, '').split('\n'); let out = '', i = 0;
    while (i < L.length) { const l = L[i];
      if (/^```/.test(l)) { let j = i + 1, b = []; while (j < L.length && !/^```/.test(L[j])) b.push(L[j++]); out += `<pre>${esc(b.join('\n'))}</pre>`; i = j + 1; continue; }
      let m;
      if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { const n = Math.min(3, m[1].length); out += `<h${n}>${inlineMd(m[2])}</h${n}>`; i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out += '<hr>'; i++; continue; }
      if (/^\s*>/.test(l)) { const b = []; while (i < L.length && /^\s*>/.test(L[i])) b.push(L[i++].replace(/^\s*>\s?/, '')); out += `<blockquote>${inlineMd(b.join(' '))}</blockquote>`; continue; }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) { const ol = /^\s*\d/.test(l), b = []; while (i < L.length && /^\s*([-*+]|\d+[.)])\s+/.test(L[i])) b.push(`<li>${inlineMd(L[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '').replace(/^\[( |x)\]\s*/i, (x, c) => (c === ' ' ? '☐ ' : '☑ ')))}</li>`); out += ol ? `<ol>${b.join('')}</ol>` : `<ul>${b.join('')}</ul>`; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}/.test(L[i + 1])) { const cells = (x) => x.trim().replace(/^\||\|$/g, '').split('|').map((c) => inlineMd(c.trim())); const hd = cells(l); i += 2; const rows = []; while (i < L.length && /^\s*\|/.test(L[i])) rows.push(cells(L[i++]));
        out += '<table style="border-collapse:collapse"><tr>' + hd.map((c) => `<td style="border:1px solid #999;padding:4px 8px;font-weight:700;background:#f2f2f2">${c}</td>`).join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => `<td style="border:1px solid #999;padding:4px 8px">${c}</td>`).join('') + '</tr>').join('') + '</table>'; continue; }
      if (!l.trim()) { i++; continue; }
      const b = []; while (i < L.length && L[i].trim() && !/^(#{1,6}\s|```|\s*>|\s*([-*+]|\d+[.)])\s)/.test(L[i])) b.push(L[i++]); out += `<p>${b.map(inlineMd).join('<br>')}</p>`;
    }
    return out;
  }
  function htmlToMarkdown(html) {
    const root = document.createElement('div'); root.innerHTML = html;
    const inl = (n) => { if (n.nodeType === 3) return n.data.replace(/\s+/g, ' ').replace(/([*_`[\]])/g, '\\$1'); if (n.nodeType !== 1) return ''; const s = [...n.childNodes].map(inl).join(''), tg = n.tagName;
      if (tg === 'BR') return '  \n'; if (tg === 'B' || tg === 'STRONG') return s.trim() ? `**${s}**` : s; if (tg === 'I' || tg === 'EM') return s.trim() ? `*${s}*` : s; if (tg === 'S' || tg === 'DEL' || tg === 'STRIKE') return `~~${s}~~`; if (tg === 'CODE') return '`' + n.textContent + '`';
      if (tg === 'A') return `[${s}](${n.getAttribute('href') || ''})`; if (tg === 'IMG') return /^data:/.test(n.getAttribute('src') || '') ? `![${n.alt || 'picture'}](picture kept in the HTML copy)` : `![${n.alt || ''}](${n.getAttribute('src')})`; return blk(n, s); };
    const blk = (n, s) => { const tg = n.tagName;
      if (/^H[1-6]$/.test(tg)) return `\n\n${'#'.repeat(+tg[1])} ${s.trim()}\n\n`; if (tg === 'P' || tg === 'DIV') return `\n\n${s.trim()}\n\n`; if (tg === 'BLOCKQUOTE') return '\n\n' + s.trim().split('\n').map((x) => '> ' + x).join('\n') + '\n\n';
      if (tg === 'PRE') return '\n\n```\n' + n.textContent + '\n```\n\n'; if (tg === 'HR') return '\n\n---\n\n';
      if (tg === 'UL' || tg === 'OL') { let k = 0; return '\n\n' + [...n.children].map((li) => (tg === 'OL' ? ++k + '. ' : '- ') + [...li.childNodes].map(inl).join('').trim()).join('\n') + '\n\n'; }
      if (tg === 'TABLE') { const rows = [...n.rows].map((r) => '| ' + [...r.cells].map((c) => [...c.childNodes].map(inl).join(' ').replace(/\n+/g, ' ').trim().replace(/\|/g, '\\|')).join(' | ') + ' |'); if (!rows.length) return ''; const w = n.rows[0].cells.length; rows.splice(1, 0, '|' + ' --- |'.repeat(w)); return '\n\n' + rows.join('\n') + '\n\n'; }
      return s; };
    return [...root.childNodes].map(inl).join('').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  function textToHtml(text) { return String(text).replace(/\r/g, '').split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\t/g, '&emsp;').replace(/\n/g, '<br>') || '<br>'}</p>`).join(''); }
  function csvToHtml(text, sep) {
    const s = String(text).replace(/\r\n?/g, '\n'); sep = sep || (s.split('\n')[0].split('\t').length > s.split('\n')[0].split(',').length ? '\t' : s.split('\n')[0].split(';').length > s.split('\n')[0].split(',').length ? ';' : ',');
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; } else if (c === '"' && !f) q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); } if (rows.length > 2000) rows.length = 2000;
    return '<table style="border-collapse:collapse">' + rows.map((r, k) => '<tr>' + r.map((c) => `<td style="border:1px solid #999;padding:4px 8px${k ? '' : ';font-weight:700;background:#f2f2f2'}">${esc(c) || '<br>'}</td>`).join('') + '</tr>').join('') + '</table>';
  }

  // ---------------------------------------------------------------- read a file / write one
  async function read(file) {
    const e = ext(file.name), type = file.type || '';
    const done = (html, kind, note) => ({ html, kind, name: file.name, note });
    if (/^image\//.test(type) || MIME[e]) return done(`<img src="${await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(file); })}" alt="${esc(file.name)}" style="max-width:100%">`, 'picture');
    if (e === 'docx' || e === 'docm' || e === 'dotx') return done(await docxToHtml(await file.arrayBuffer()), 'Word');
    if (e === 'odt' || e === 'ott') return done(await odtToHtml(await file.arrayBuffer()), 'OpenDocument');
    if (e === 'doc') { const t = await file.text(); if (/^\{\\rtf/.test(t)) return done(rtfToHtml(t), 'rich text'); if (/<html|<body/i.test(t)) return read(new File([t], file.name.replace(/\.doc$/i, '.html'))); throw new Error('an old Word file (.doc, before 2007): save it as .docx or .rtf in Word first'); }
    const t = await file.text();
    if (e === 'rtf' || /^\{\\rtf/.test(t)) return done(rtfToHtml(t), 'rich text');
    if (e === 'html' || e === 'htm' || e === 'xhtml' || e === 'mht') { const d = new DOMParser().parseFromString(t, 'text/html'); d.querySelectorAll('script,style,link,meta,iframe,object,embed').forEach((x) => x.remove()); return done(d.body ? d.body.innerHTML : t, 'web page', 'clean'); }
    if (e === 'md' || e === 'markdown') return done(markdownToHtml(t), 'Markdown');
    if (e === 'csv' || e === 'tsv') return done(csvToHtml(t, e === 'tsv' ? '\t' : ''), 'table');
    if (e === 'json') { let x = t; try { x = JSON.stringify(JSON.parse(t), null, 2); } catch (er) { /* (kept as it is) */ } return done(`<pre>${esc(x)}</pre>`, 'JSON'); }
    if (TEXT_EXT.includes(e) || /^text\//.test(type) || !/[\x00-\x08\x0e-\x1f]/.test(t.slice(0, 4000))) return done(/^(js|css|xml|yml|yaml|sql|php|py|sh|ps1|bat|cmd|ini|cfg|conf)$/.test(e) ? `<pre>${esc(t)}</pre>` : textToHtml(t), 'text');
    return null;
  }
  function write(html, fmt, name) {
    const base = String(name || 'document').replace(/\.[a-z0-9]+$/i, '').replace(/[\\/:*?"<>|]+/g, '_') || 'document';
    if (fmt === 'txt') { const d = document.createElement('div'); d.innerHTML = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|tr|blockquote|pre)>/gi, '$&\n'); d.querySelectorAll('td').forEach((td) => td.append('\t')); return { blob: new Blob([d.textContent.replace(/\n{3,}/g, '\n\n').trim() + '\n'], { type: 'text/plain;charset=utf-8' }), name: base + '.txt' }; }
    if (fmt === 'md') return { blob: new Blob([htmlToMarkdown(html)], { type: 'text/markdown;charset=utf-8' }), name: base + '.md' };
    if (fmt === 'rtf') return { blob: new Blob([htmlToRtf(html)], { type: 'application/rtf' }), name: base + '.rtf' };
    if (fmt === 'doc') return { blob: new Blob(['\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' + esc(base) + '</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>body{font:11pt Arial,Helvetica,sans-serif}td{vertical-align:top}</style></head><body>' + html + '</body></html>'], { type: 'application/msword' }), name: base + '.doc' };
    return { blob: new Blob(['<!doctype html><html><head><meta charset="utf-8"><title>' + esc(base) + '</title></head><body style="font:14px Arial,Helvetica,sans-serif;max-width:860px;margin:24px auto;padding:0 16px">' + html + '</body></html>'], { type: 'text/html;charset=utf-8' }), name: base + '.html' };
  }
  function save(html, fmt, name) { const w = write(html, fmt, name), a = document.createElement('a'); a.href = URL.createObjectURL(w.blob); a.download = w.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return w.name; }

  window.CraftDocs = { v: 1, read, write, save, rtfToHtml, htmlToRtf, htmlToMarkdown, markdownToHtml, textToHtml, csvToHtml, docxToHtml, odtToHtml, unzip, FORMATS };
})();
