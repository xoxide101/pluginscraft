/* Encoders: Base64, Base64URL, URL, HTML entities, quoted-printable, hex, punycode (international domain names), JWT (read),
   Unix time ↔ date, UUID. run({ value, mode: 'base64', dir: 'encode' | 'decode' }) → text */
CraftPlugins.define({
  id: 'encoders',
  MODES: { base64: 'Base64', base64url: 'Base64URL', url: 'URL (percent)', html: 'HTML entities', qp: 'Quoted-printable', hex: 'Hex', punycode: 'Punycode (domain names)', jwt: 'JWT (read only)', unix: 'Unix time ↔ date', uuid: 'UUID (new)' },
  run(input) {
    const v = String(input && (input.value ?? input) || ''), mode = (input && input.mode) || 'base64', dec = (input && input.dir) === 'decode';
    const enc = new TextEncoder(), de = new TextDecoder();
    const b64e = (s) => { let b = ''; for (const x of enc.encode(s)) b += String.fromCharCode(x); return btoa(b); };
    const b64d = (s) => { const b = atob(s.replace(/\s+/g, '')); return de.decode(Uint8Array.from(b, (c) => c.charCodeAt(0))); };
    switch (mode) {
      case 'base64': return dec ? b64d(v) : b64e(v);
      case 'base64url': return dec ? b64d(v.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(v.length / 4) * 4, '=')) : b64e(v).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      case 'url': return dec ? decodeURIComponent(v.replace(/\+/g, ' ')) : encodeURIComponent(v);
      case 'html': if (dec) { const t = document.createElement('textarea'); t.innerHTML = v; return t.value; } return v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[^\x00-\x7e]/gu, (c) => '&#' + c.codePointAt(0) + ';');
      case 'qp': {
        if (dec) { const t = v.replace(/=\r?\n/g, ''), o = []; for (let i = 0; i < t.length; i++) { if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.substr(i + 1, 2))) { o.push(parseInt(t.substr(i + 1, 2), 16)); i += 2; } else o.push(...enc.encode(t[i])); } return de.decode(new Uint8Array(o)); }
        let line = '', out = ''; for (const b of enc.encode(v)) { const s = (b >= 33 && b <= 126 && b !== 61) || b === 32 ? String.fromCharCode(b) : b === 10 ? '\n' : '=' + b.toString(16).toUpperCase().padStart(2, '0'); if (s === '\n') { out += line + '\n'; line = ''; continue; } if (line.length + s.length > 75) { out += line + '=\n'; line = ''; } line += s; } return out + line;
      }
      case 'hex': return dec ? de.decode(new Uint8Array((v.replace(/[^0-9a-f]/gi, '').match(/../g) || []).map((h) => parseInt(h, 16)))) : [...enc.encode(v)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
      case 'punycode': return v.split(/\s+/).filter(Boolean).map((d) => { try { return dec ? d.split('.').map((l) => (/^xn--/i.test(l) ? this.puny(l.slice(4)) : l)).join('.') : new URL('http://' + d).hostname; } catch (e) { return d + ' (not a domain)'; } }).join('\n');
      case 'jwt': { const p = v.trim().split('.'); if (p.length < 2) throw new Error('A JWT has parts separated by dots.'); const part = (s) => JSON.stringify(JSON.parse(b64d(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='))), null, 2); const body = JSON.parse(part(p[1])); const when = (t) => (t ? new Date(t * 1000).toLocaleString() : ''); return `Header:\n${part(p[0])}\n\nPayload:\n${part(p[1])}${body.exp ? `\n\nExpires: ${when(body.exp)}${body.exp * 1000 < Date.now() ? ' (expired)' : ''}` : ''}${body.iat ? `\nIssued: ${when(body.iat)}` : ''}\n\n(The signature is not checked here.)`; }
      case 'unix': { const t = v.trim(); if (/^-?\d{9,13}$/.test(t)) { const ms = t.length > 11 ? +t : +t * 1000, d = new Date(ms); return `${d.toLocaleString()}\n${d.toISOString()} (UTC)`; } const d = t ? new Date(t) : new Date(); if (isNaN(d)) throw new Error('A Unix time (seconds or milliseconds) or a date, please.'); return `${Math.floor(d.getTime() / 1000)} (seconds)\n${d.getTime()} (milliseconds)\n${d.toISOString()} (UTC)`; }
      case 'uuid': return Array.from({ length: Math.max(1, Math.min(50, parseInt(v, 10) || 1)) }, () => CraftPlugins.api.uuid()).join('\n');
    }
    throw new Error('No such encoding: ' + mode);
  },
  puny(s) {   // RFC 3492 decoding (xn--… → the international label)
    const base = 36, tmin = 1, tmax = 26, skew = 38, damp = 700; let n = 128, i = 0, bias = 72; const out = [], b = s.lastIndexOf('-');
    for (let j = 0; j < Math.max(b, 0); j++) out.push(s.charCodeAt(j));
    const digit = (c) => (c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base);
    for (let k = b > 0 ? b + 1 : 0; k < s.length;) {
      const old = i; let w = 1;
      for (let q = base; ; q += base) { const d = digit(s.charCodeAt(k++)); i += d * w; const t = q <= bias ? tmin : q >= bias + tmax ? tmax : q - bias; if (d < t) break; w *= base - t; }
      const len = out.length + 1; let delta = i - old; delta = old === 0 ? Math.floor(delta / damp) : delta >> 1; delta += Math.floor(delta / len); let kk = 0;
      while (delta > ((base - tmin) * tmax) >> 1) { delta = Math.floor(delta / (base - tmin)); kk += base; } bias = kk + Math.floor(((base - tmin + 1) * delta) / (delta + skew));
      n += Math.floor(i / len); i %= len; out.splice(i++, 0, n);
    }
    return String.fromCodePoint(...out);
  },
  ui(el, input, api) {
    const E = api.el, src = E('textarea', { placeholder: 'Text to encode or decode', value: input && input.value ? String(input.value) : '' }), out = E('textarea', { readOnly: true }), msg = E('span', { class: 'cpl-dim' });
    const mode = E('select', null, Object.entries(this.MODES).map(([k, l]) => E('option', { value: k }, l)));
    const go = (dir) => { try { out.value = this.run({ value: src.value, mode: mode.value, dir }); msg.textContent = ''; } catch (e) { out.value = ''; msg.textContent = e.message; msg.className = 'cpl-bad'; } };
    el.append(src, E('div', { class: 'cpl-row' }, mode, E('button', { class: 'main', onclick: () => go('encode') }, 'Encode ↓'), E('button', { onclick: () => go('decode') }, 'Decode ↓'), E('button', { title: 'Put the result back as the input', onclick: () => { src.value = out.value; } }, '↑ Swap'), msg), out,
      E('div', { class: 'cpl-row' }, E('button', { onclick: () => api.copy(out.value).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, 'Copy'), E('span', { class: 'cpl-dim' }, 'Everything happens in this page: nothing is sent.')));
  },
});
