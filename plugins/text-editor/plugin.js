/* 📝 Text editor: the Craft editor (craft-editor.js) on its own: a Word-like rich text box with fonts, colours (the Craft colour
   tool), paragraphs, tables (merge, split, borders), pictures, clip art and documents (Word, OpenDocument, RTF, Markdown, text, CSV:
   craft-docs.js); open, save as web page / Word / RTF / text / Markdown, copy with formatting or as text; a right-click menu.
   The same editor goes into any app (EmailCraft's mail editor is it): CraftEditor.attach(box, opts) or CraftEditor.mount(el, opts). */
(function () {
  const load = (api, f) => new Promise((ok) => { const s = document.createElement('script'); s.src = api.base + f; s.onload = s.onerror = () => ok(); document.head.append(s); });
  CraftPlugins.define({
    id: 'text-editor',
    async run(input) { const html = String((input && (input.value ?? input.html)) ?? input ?? ''); const d = document.createElement('div'); d.innerHTML = html; const text = d.innerText || d.textContent || ''; return { html, text, words: (text.match(/\S+/g) || []).length }; },
    async ui(el, input, api) {
      if (!window.CraftColors && !window.CraftMedia) await load(api, 'craft-colors.js');
      if (!window.CraftColorTool) await load(api, 'craft-color-tool.js');
      if (!window.CraftClipartPicker) await load(api, 'clipart-picker.js');
      if (!window.CraftEditor) await load(api, 'craft-editor.js');
      if (!window.CraftEditor) { el.textContent = 'The editor (craft-editor.js) did not load.'; return; }
      const KEY = 'craft-text-editor-draft'; let saved = ''; try { saved = localStorage.getItem(KEY) || ''; } catch (e) { /* (private window) */ }
      const start = (input && input.value) ? String(input.value) : saved || '<p>Write here. Right-click the text for a menu; drop a picture or a Word file on it; ? shows every tool.</p>';
      const info = api.el('div', { style: { font: '12px system-ui', opacity: '.7' } });
      let t = 0; const ce = window.CraftEditor.mount(el, { groups: ['style', 'font', 'paragraph', 'insert', 'table', 'history', 'file'], app: 'PluginsCraft', fileName: 'text', scripts: { symbols: [api.base + 'craft-symbols.js'], barcode: [api.base + 'lib/bwip-js-min.js', api.base + 'lib/qrcode.min.js', api.base + 'craft-barcode.js'], docs: [api.base + 'craft-docs.js'] }, html: start, height: (input && input.preset) ? '60vh' : 'min(52vh, 520px)', toast: api.toast,
        changed: () => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, ce.html()); } catch (e) { /* */ } const w = (ce.text().match(/\S+/g) || []).length; info.textContent = w + ' words · kept in this browser as you type'; }, 400); } });
      el.append(api.el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'center' } },
        api.el('button', { class: 'cpl-btn', title: 'Start again with an empty page (Undo, Ctrl+Z, brings the text back)', onclick: () => { ce.setHtml('<p><br></p>'); ce.focus(); } }, '🗋 New'),
        api.el('button', { class: 'cpl-btn', title: 'Help: every tool and how to use it (F1 in the text)', onclick: () => ce.help() }, '? Help'), info,
        api.el('span', { style: { font: '12px system-ui', opacity: '.6' } }, 'Open, Save as (web page, Word, RTF, text, Markdown) and Copy are in the 📂 File tools above · right-click the text for more')));
    }
  });
})();
