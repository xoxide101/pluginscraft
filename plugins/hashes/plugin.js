/* Hashes: MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 of text or a file (made in this page; nothing is sent).
   run({ value: 'text' | File | ArrayBuffer }) → { md5, sha1, sha256, sha384, sha512, crc32, bytes } */
CraftPlugins.define({
  id: 'hashes',
  md5(buf) {   // (small MD5: SubtleCrypto has none; MD5 is for checking downloads, never for security)
    const b = new Uint8Array(buf), n = b.length, words = new Uint32Array(((n + 8 >>> 6) + 1) * 16);
    for (let i = 0; i < n; i++) words[i >> 2] |= b[i] << ((i % 4) * 8); words[n >> 2] |= 0x80 << ((n % 4) * 8); words[words.length - 2] = n * 8; words[words.length - 1] = Math.floor(n / 0x20000000);
    const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let o = 0; o < words.length; o += 16) {
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g; const r = i >> 4;
        if (r === 0) { F = (B & C) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (r === 2) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        const t = D; D = C; C = B; const x = (A + F + K[i] + words[o + g]) >>> 0, s = S[r * 4 + (i % 4)]; B = (B + ((x << s) | (x >>> (32 - s)))) >>> 0; A = t;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
  },
  crc32(buf) { let c, crc = 0xffffffff; const b = new Uint8Array(buf); for (const x of b) { c = (crc ^ x) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0'); },
  async run(input, api) {
    let v = input && (input.value ?? input); if (v instanceof Blob) v = await v.arrayBuffer(); else if (!(v instanceof ArrayBuffer)) v = new TextEncoder().encode(String(v ?? '')).buffer;
    const hex = (ab) => [...new Uint8Array(ab)].map((x) => x.toString(16).padStart(2, '0')).join('');
    const [s1, s256, s384, s512] = await Promise.all(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map((a) => api.digest(a, v)));
    return { bytes: v.byteLength, md5: this.md5(v), sha1: hex(s1), sha256: hex(s256), sha384: hex(s384), sha512: hex(s512), crc32: this.crc32(v) };
  },
  ui(el, input, api) {
    const E = api.el, src = E('textarea', { placeholder: 'Text to hash, or drop a file here', value: input && typeof input.value === 'string' ? input.value : '' }), res = E('div'), what = E('div', { class: 'cpl-dim' });
    let file = null;
    const go = async () => {
      try {
        const r = await this.run({ value: file || src.value }, api); what.textContent = file ? `File: ${file.name} (${r.bytes.toLocaleString()} bytes)` : `Text: ${r.bytes.toLocaleString()} bytes (UTF-8)`;
        res.replaceChildren(E('table', { class: 'cpl-table' }, ['md5', 'sha1', 'sha256', 'sha384', 'sha512', 'crc32'].map((k) => E('tr', null, E('th', null, k.toUpperCase()), E('td', { class: 'cpl-mono' }, r[k]), E('td', null, E('button', { onclick: () => api.copy(r[k]).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, '⧉'))))));
      } catch (e) { res.replaceChildren(E('div', { class: 'cpl-bad' }, e.message)); }
    };
    src.addEventListener('input', () => { file = null; go(); });
    src.addEventListener('dragover', (e) => e.preventDefault());
    src.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { file = f; src.value = ''; go(); } });
    const pick = E('input', { type: 'file', style: { display: 'none' }, onchange: () => { if (pick.files[0]) { file = pick.files[0]; src.value = ''; go(); } } });
    el.append(src, E('div', { class: 'cpl-row' }, E('button', { onclick: () => pick.click() }, '📄 A file…'), pick, what), res, E('p', { class: 'cpl-dim', style: { fontSize: '12px' } }, 'Made in this page: nothing is sent. MD5 and SHA-1 are for checking files, not for security.'));
    go();
  },
});
