/* 📝 Text editor: the Craft editor (craft-editor.js) on its own: a Word-like rich text box with fonts, colours (the Craft colour
   tool), paragraphs, tables (merge, split, borders) and pictures; copy the result as HTML or text, or save it as a web page.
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
      const start = (input && input.value) ? String(input.value) : saved || '<p>Write here. Try ⊞ Table, then drag across cells and ⧉ Merge.</p>';
      const info = api.el('div', { style: { font: '12px system-ui', opacity: '.7' } });
      let t = 0; const ce = window.CraftEditor.mount(el, { scripts: { symbols: [api.base + 'craft-symbols.js'], barcode: [api.base + 'lib/bwip-js-min.js', api.base + 'lib/qrcode.min.js', api.base + 'craft-barcode.js'] }, html: start, height: (input && input.preset) ? '60vh' : 'min(52vh, 520px)', toast: api.toast,
        changed: () => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, ce.html()); } catch (e) { /* */ } const w = (ce.text().match(/\S+/g) || []).length; info.textContent = w + ' words · kept in this browser as you type'; }, 400); } });
      const copy = async (s, what) => { try { await navigator.clipboard.writeText(s); api.toast && api.toast('Copied the ' + what); } catch (e) { api.toast && api.toast('Copy failed: ' + e.message); } };
      const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><title>Text</title><body style="font:14px Arial,Helvetica,sans-serif">' + ce.html() + '</body>'], { type: 'text/html' })); a.download = 'text.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
      el.append(api.el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'center' } },
        api.el('button', { class: 'cpl-btn', onclick: () => copy(ce.html(), 'HTML') }, '📋 Copy HTML'), api.el('button', { class: 'cpl-btn', onclick: () => copy(ce.text(), 'text') }, '📋 Copy text'),
        api.el('button', { class: 'cpl-btn', onclick: save }, '⬇ Save as web page'), api.el('button', { class: 'cpl-btn', onclick: () => { ce.setHtml('<p><br></p>'); } }, '🗋 New'), info));
    }
  });
})();
