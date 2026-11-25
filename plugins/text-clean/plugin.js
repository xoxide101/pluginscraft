/* Text cleaner: HTML to text, quoted-printable and base64 undone, invisible characters out, spaces tidied.
   Input: { value: '…', type: 'text' | 'html' }; run(…, { html, qp, b64, invisible, spaces, quotes }) → the text. */
CraftPlugins.define({
  id: 'text-clean',
  run(input, api, opt) {
    let t = String(input && (input.value ?? input) || '');
    const o = Object.assign({ html: /<[a-z!/][^>]*>/i.test(t), qp: /=[0-9A-F]{2}/.test(t) && /=\r?\n|=[0-9A-F]{2}=[0-9A-F]{2}/.test(t), b64: false, invisible: true, spaces: true, quotes: false }, (input && input.options) || opt || {});
    if (o.b64) { try { const b = atob(t.replace(/[^A-Za-z0-9+/=]/g, '')); t = new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))); } catch (e) { /* not base64 */ } }
    if (o.qp) { t = t.replace(/=\r?\n/g, ''); const bytes = []; for (let i = 0; i < t.length; i++) { if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.substr(i + 1, 2))) { bytes.push(parseInt(t.substr(i + 1, 2), 16)); i += 2; } else for (const b of new TextEncoder().encode(t[i])) bytes.push(b); } t = new TextDecoder().decode(new Uint8Array(bytes)); }
    if (o.html) { const d = new DOMParser().parseFromString(t.replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]*>/gi, '\n$&'), 'text/html'); d.querySelectorAll('style,script,head,title').forEach((x) => x.remove()); t = d.body ? d.body.textContent : t; }
    if (o.invisible) t = t.replace(/[​-‏ ⁠﻿͏­឴឵]/g, '').replace(/ /g, ' ');
    if (o.quotes) t = t.replace(/^\s*>.*$/gm, '');
    if (o.spaces) t = t.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return t;
  },
  ui(el, input, api) {
    const E = api.el, src = E('textarea', { placeholder: 'Paste text or HTML here', value: input && input.value ? String(input.value) : '' }), out = E('textarea', { readOnly: true });
    const opts = { html: 'HTML → text', qp: 'Quoted-printable (=C3=A9)', b64: 'Base64', invisible: 'Invisible characters out', spaces: 'Tidy spaces and lines', quotes: 'Quoted lines (> …) out' };
    const ticks = {}; const row = E('div', { class: 'cpl-row' }, Object.entries(opts).map(([k, l]) => E('label', null, (ticks[k] = E('input', { type: 'checkbox', onchange: () => go() })), ' ' + l)));
    const go = () => { out.value = this.run({ value: src.value, options: Object.fromEntries(Object.entries(ticks).map(([k, b]) => [k, b.checked])) }, api); };
    const guess = () => { const t = src.value; ticks.html.checked = /<[a-z!/][^>]*>/i.test(t); ticks.qp.checked = /=[0-9A-F]{2}/.test(t); ticks.invisible.checked = true; ticks.spaces.checked = true; go(); };
    src.addEventListener('input', guess);
    el.append(src, row, out, E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: () => api.copy(out.value).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, 'Copy the clean text'), E('span', { class: 'cpl-dim' }, 'Nothing leaves this page.')));
    guess();
  },
});
