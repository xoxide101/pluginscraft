/* Craft plugins (window.CraftPlugins): mini tools every Craft app can use. MASTER COPY in PluginsCraft; apps keep a copy
   (like craft-keys.js). The tools themselves stay in PluginsCraft and are loaded only when used, from its own folder on
   the same server (never from another web address).

   A tool:  plugins/<id>/plugin.js   →  CraftPlugins.define({ id, run(input, api) → output, ui(el, input, api) })
            plugins/catalog.js       →  its card: { id, name, icon, about, takes: [types], gives: [types], verbs: { type: 'label' } }
   Types:   text · html · domain · email · ip · url · image · file · date · place

     CraftPlugins.list({ takes })        → the cards (all, or the tools that take this type)
     CraftPlugins.open(id, input)        → the tool in a window (people)
     CraftPlugins.run(id, input)         → Promise of its result (code, the AI)
     CraftPlugins.offer(type, value)     → [[label, fn]] for a right-click menu: every tool that takes this type
     CraftPlugins.menu()                 → [{ label, run }] for the title bar's 🧩 Tools menu
     CraftPlugins.base                   → where PluginsCraft is (window.CraftPluginsBase sets it)
   Per app, tools can be switched off (CraftPlugins.setOff(id, true)); kept in this browser. */
(function () {
  'use strict';
  if (window.CraftPlugins) return;
  const here = (document.currentScript && document.currentScript.src) || location.href;
  // where PluginsCraft is: this file's own folder inside PluginsCraft, else ../../pluginscraft/ beside the app (/craft/<app>/js/)
  const BASE = window.CraftPluginsBase || (/\/pluginscraft\//i.test(here) ? here.replace(/(\/pluginscraft\/).*$/i, '$1') : new URL('../../pluginscraft/', here).href);
  const APP = () => (document.title.split(/[\s–—-]/).filter(Boolean).pop() || 'Craft').trim();
  const defs = {}, waiting = {};
  let cards = null;
  const OFF = () => 'craft-plugins-off:' + APP();
  const offList = () => { try { return JSON.parse(localStorage.getItem(OFF()) || '[]'); } catch (e) { return []; } };
  // a script from PluginsCraft's own folder (a <script> works from file:// too: no fetch)
  const loaded = {};
  function load(path) {
    if (loaded[path]) return loaded[path];
    return (loaded[path] = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = BASE + path; s.onload = ok;
      s.onerror = () => { delete loaded[path]; no(new Error('PluginsCraft could not be reached (' + BASE + path + ')')); };
      document.head.append(s);
    }));
  }
  async function catalog() { if (!cards) { await load('plugins/catalog.js'); cards = (window.CraftPluginCatalog || []).slice(); } return cards; }
  async function get(id) {
    if (defs[id]) return defs[id];
    if (!/^[a-z0-9-]{1,40}$/.test(id)) throw new Error('No such tool: ' + id);
    const card = (await catalog()).find((c) => c.id === id); if (!card) throw new Error('No such tool: ' + id);
    await load('plugins/' + id + '/plugin.js');
    if (!defs[id]) throw new Error('The tool ' + id + ' did not start');
    return defs[id];
  }
  // what a tool gets besides its input: little helpers, so tools stay small
  const api = {
    base: BASE,
    el(tag, props, ...kids) {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props || {})) {
        if (v == null || v === false) continue;
        if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
      }
      for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
      return e;
    },
    copy(t) { return navigator.clipboard ? navigator.clipboard.writeText(String(t)).then(() => true, () => false) : Promise.resolve(false); },
    toast(t) { const d = document.createElement('div'); d.className = 'cpl-toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); },
    // hashes that work on any page: the browser's own (crypto.subtle) on https or localhost, else these (a plain http page has none)
    async digest(alg, data) {
      const buf = data instanceof ArrayBuffer ? new Uint8Array(data) : data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
      if (window.crypto && crypto.subtle) { try { return new Uint8Array(await crypto.subtle.digest(alg, buf)); } catch (e) { /* ours below */ } }
      return softHash(alg, buf);
    },
    hex(b) { return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); },
    uuid() { if (window.crypto && crypto.randomUUID && window.isSecureContext) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; },
    // your Craft login on this site (tools bound to your account use it)
    token() { try { const s = JSON.parse(localStorage.getItem('craft-account') || 'null'); return (s && s.token) || ''; } catch (e) { return ''; } },
    loggedIn() { return !!api.token(); },
    async call(body) {
      const r = await fetch(BASE + 'server/api.php', { method: 'POST', headers: { 'content-type': 'application/json', 'x-craft-token': api.token() }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ error: 'PluginsCraft’s server did not answer (HTTP ' + r.status + ')' })); if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { login: !!j.login }); return j;
    },
    // your domains (the list kept in 📋 My domains; needs your login)
    myDomains() { if (!api._dom) api._dom = api.call({ do: 'domains.list' }).then((r) => r.list || []).catch((e) => { api._dom = null; throw e; }); return api._dom; },
    // several domains in one box (lines, commas, spaces) → the list
    many(v) { return [...new Set(String(v || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))]; },
    // the domain picker: your domains, one a line. Click: that one · Ctrl+click: add or take off · Shift+click: a range · All · Use
    async pickDomains(chosen = []) {
      css();
      let list; try { list = await api.myDomains(); } catch (e) { api.toast(e.login ? 'Log in first (your domains are kept for your account)' : e.message); return null; }
      return new Promise((done) => {
        const sel = new Set(chosen.filter((d) => list.includes(d))); let anchor = null;
        const back = api.el('div', { class: 'cpl-back', style: { zIndex: 3050 } }), info = api.el('span', { class: 'cpl-dim' });
        const rows = api.el('div', { class: 'cpl-pick' });
        const draw = () => { rows.querySelectorAll('[data-d]').forEach((r) => r.classList.toggle('on', sel.has(r.dataset.d))); info.textContent = `${sel.size} of ${list.length} chosen`; useBtn.disabled = !sel.size; useBtn.textContent = sel.size > 1 ? `Use these ${sel.size}` : 'Use it'; };
        const close = (v) => { back.remove(); document.removeEventListener('keydown', key); done(v); };
        const key = (e) => { if (e.key === 'Escape') close(null); if (e.key === 'Enter' && sel.size) close([...sel]); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); list.forEach((d) => sel.add(d)); draw(); } };
        list.forEach((d, i) => rows.append(api.el('div', { 'data-d': d, class: 'cpl-pi', onclick: (e) => {
          if (e.shiftKey && anchor != null) { const [a, b] = [anchor, i].sort((x, y) => x - y); if (!(e.ctrlKey || e.metaKey)) sel.clear(); list.slice(a, b + 1).forEach((x) => sel.add(x)); }
          else if (e.ctrlKey || e.metaKey) { sel.has(d) ? sel.delete(d) : sel.add(d); anchor = i; }
          else { sel.clear(); sel.add(d); anchor = i; }
          draw(); }, ondblclick: () => close([d]) }, d)));
        const useBtn = api.el('button', { class: 'main', onclick: () => close([...sel]) }, 'Use it');
        back.append(api.el('div', { class: 'cpl-win', style: { width: 'min(420px, 94vw)' } },
          api.el('div', { class: 'cpl-head' }, api.el('span', null, '📋'), api.el('b', null, 'My domains'), api.el('small', null, 'Click · Ctrl+click for more · Shift+click a range'), api.el('button', { onclick: () => close(null) }, '✕')),
          api.el('div', { class: 'cpl-body' }, rows, api.el('div', { class: 'cpl-row' }, api.el('button', { onclick: () => { list.forEach((d) => sel.add(d)); draw(); } }, 'All'), api.el('button', { onclick: () => { sel.clear(); draw(); } }, 'None'), info, api.el('span', { style: { marginLeft: 'auto' } }, useBtn)))));
        back.addEventListener('mousedown', (e) => { if (e.target === back) close(null); });
        document.addEventListener('keydown', key); document.body.append(back); draw();
      });
    },
    // a 📋 button beside a box: picks your domains and puts them in (one a line), then calls after()
    domainButton(box, after) {
      return api.el('button', { title: 'Your domains: pick one, several (Ctrl+click) or all', onclick: async () => { const r = await api.pickDomains(api.many(box.value)); if (r && r.length) { box.value = r.join('\n'); if (after) after(); } } }, '📋 My domains');
    },
    // DNS over HTTPS (Cloudflare, then Google): { name, type } → the answers' data
    async dns(name, type) {
      for (const u of ['https://cloudflare-dns.com/dns-query?name=', 'https://dns.google/resolve?name=']) {
        try { const r = await fetch(u + encodeURIComponent(name) + '&type=' + type, { headers: { accept: 'application/dns-json' } }); if (!r.ok) continue; const j = await r.json(); return { status: j.Status, answers: (j.Answer || []).map((a) => ({ type: a.type, data: String(a.data).replace(/^"|"$/g, '').replace(/" "/g, '') })) }; }
        catch (e) { /* the next one */ }
      }
      throw new Error('DNS could not be asked (no internet?)');
    },
  };
  // SHA-1, SHA-256, SHA-384, SHA-512 in plain JavaScript (FIPS 180-4), for pages where the browser gives none
  function softHash(alg, m) {
    alg = String(alg).toUpperCase().replace(/[^0-9A-Z]/g, '');
    const pad = (blk, lenBytes) => { const n = m.length, total = Math.ceil((n + 1 + lenBytes) / blk) * blk, p = new Uint8Array(total); p.set(m); p[n] = 0x80; let bits = BigInt(n) * 8n; for (let i = 0; i < lenBytes; i++) { p[total - 1 - i] = Number(bits & 255n); bits >>= 8n; } return p; };
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    if (alg === 'SHA1') {
      const p = pad(64, 8), h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], w = new Uint32Array(80);
      for (let o = 0; o < p.length; o += 64) {
        for (let i = 0; i < 16; i++) w[i] = (p[o + 4 * i] << 24) | (p[o + 4 * i + 1] << 16) | (p[o + 4 * i + 2] << 8) | p[o + 4 * i + 3];
        for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
        let [a, b, c, d, e] = h;
        for (let i = 0; i < 80; i++) { const f = i < 20 ? (b & c) | (~b & d) : i < 40 ? b ^ c ^ d : i < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d, k = i < 20 ? 0x5a827999 : i < 40 ? 0x6ed9eba1 : i < 60 ? 0x8f1bbcdc : 0xca62c1d6; const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t; }
        h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0;
      }
      return Uint8Array.from(h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]));
    }
    if (alg === 'SHA256') {
      const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
      const p = pad(64, 8), h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Uint32Array(64);
      for (let o = 0; o < p.length; o += 64) {
        for (let i = 0; i < 16; i++) w[i] = (p[o + 4 * i] << 24) | (p[o + 4 * i + 1] << 16) | (p[o + 4 * i + 2] << 8) | p[o + 4 * i + 3];
        for (let i = 16; i < 64; i++) { const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
        let [a, b, c, d, e, f, g, hh] = h;
        for (let i = 0; i < 64; i++) { const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0, t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0; hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0; }
        [a, b, c, d, e, f, g, hh].forEach((x, i) => { h[i] = (h[i] + x) >>> 0; });
      }
      return Uint8Array.from(h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]));
    }
    if (alg === 'SHA512' || alg === 'SHA384') {
      const M = (1n << 64n) - 1n, r = (x, n) => ((x >> n) | (x << (64n - n))) & M;
      const K = ['428a2f98d728ae22', '7137449123ef65cd', 'b5c0fbcfec4d3b2f', 'e9b5dba58189dbbc', '3956c25bf348b538', '59f111f1b605d019', '923f82a4af194f9b', 'ab1c5ed5da6d8118', 'd807aa98a3030242', '12835b0145706fbe', '243185be4ee4b28c', '550c7dc3d5ffb4e2', '72be5d74f27b896f', '80deb1fe3b1696b1', '9bdc06a725c71235', 'c19bf174cf692694', 'e49b69c19ef14ad2', 'efbe4786384f25e3', '0fc19dc68b8cd5b5', '240ca1cc77ac9c65', '2de92c6f592b0275', '4a7484aa6ea6e483', '5cb0a9dcbd41fbd4', '76f988da831153b5', '983e5152ee66dfab', 'a831c66d2db43210', 'b00327c898fb213f', 'bf597fc7beef0ee4', 'c6e00bf33da88fc2', 'd5a79147930aa725', '06ca6351e003826f', '142929670a0e6e70', '27b70a8546d22ffc', '2e1b21385c26c926', '4d2c6dfc5ac42aed', '53380d139d95b3df', '650a73548baf63de', '766a0abb3c77b2a8', '81c2c92e47edaee6', '92722c851482353b', 'a2bfe8a14cf10364', 'a81a664bbc423001', 'c24b8b70d0f89791', 'c76c51a30654be30', 'd192e819d6ef5218', 'd69906245565a910', 'f40e35855771202a', '106aa07032bbd1b8', '19a4c116b8d2d0c8', '1e376c085141ab53', '2748774cdf8eeb99', '34b0bcb5e19b48a8', '391c0cb3c5c95a63', '4ed8aa4ae3418acb', '5b9cca4f7763e373', '682e6ff3d6b2b8a3', '748f82ee5defb2fc', '78a5636f43172f60', '84c87814a1f0ab72', '8cc702081a6439ec', '90befffa23631e28', 'a4506cebde82bde9', 'bef9a3f7b2c67915', 'c67178f2e372532b', 'ca273eceea26619c', 'd186b8c721c0c207', 'eada7dd6cde0eb1e', 'f57d4f7fee6ed178', '06f067aa72176fba', '0a637dc5a2c898a6', '113f9804bef90dae', '1b710b35131c471b', '28db77f523047d84', '32caab7b40c72493', '3c9ebe0a15c9bebc', '431d67c49c100d4c', '4cc5d4becb3e42b6', '597f299cfc657e2a', '5fcb6fab3ad6faec', '6c44198c4a475817'].map((x) => BigInt('0x' + x));
      let h = (alg === 'SHA384' ? ['cbbb9d5dc1059ed8', '629a292a367cd507', '9159015a3070dd17', '152fecd8f70e5939', '67332667ffc00b31', '8eb44a8768581511', 'db0c2e0d64f98fa7', '47b5481dbefa4fa4'] : ['6a09e667f3bcc908', 'bb67ae8584caa73b', '3c6ef372fe94f82b', 'a54ff53a5f1d36f1', '510e527fade682d1', '9b05688c2b3e6c1f', '1f83d9abfb41bd6b', '5be0cd19137e2179']).map((x) => BigInt('0x' + x));
      const p = pad(128, 16), w = new Array(80);
      for (let o = 0; o < p.length; o += 128) {
        for (let i = 0; i < 16; i++) { let x = 0n; for (let j = 0; j < 8; j++) x = (x << 8n) | BigInt(p[o + 8 * i + j]); w[i] = x; }
        for (let i = 16; i < 80; i++) { const s0 = r(w[i - 15], 1n) ^ r(w[i - 15], 8n) ^ (w[i - 15] >> 7n), s1 = r(w[i - 2], 19n) ^ r(w[i - 2], 61n) ^ (w[i - 2] >> 6n); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & M; }
        let [a, b, c, d, e, f, g, hh] = h;
        for (let i = 0; i < 80; i++) { const t1 = (hh + (r(e, 14n) ^ r(e, 18n) ^ r(e, 41n)) + ((e & f) ^ (~e & M & g)) + K[i] + w[i]) & M, t2 = ((r(a, 28n) ^ r(a, 34n) ^ r(a, 39n)) + ((a & b) ^ (a & c) ^ (b & c))) & M; hh = g; g = f; f = e; e = (d + t1) & M; d = c; c = b; b = a; a = (t1 + t2) & M; }
        h = h.map((x, i) => (x + [a, b, c, d, e, f, g, hh][i]) & M);
      }
      const out = []; for (const x of h.slice(0, alg === 'SHA384' ? 6 : 8)) for (let j = 7; j >= 0; j--) out.push(Number((x >> BigInt(j * 8)) & 255n));
      return Uint8Array.from(out);
    }
    throw new Error('No such hash: ' + alg);
  }
  // the window a tool shows in
  function css() {
    if (document.getElementById('cpl-css')) return;
    const s = document.createElement('style'); s.id = 'cpl-css';
    s.textContent = `.cpl-back{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:3000;display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px}
.cpl-win{background:var(--panel,#1f2129);color:var(--text,#e8e9ee);border:1px solid var(--line,#3a3e4c);border-radius:10px;width:min(760px,96vw);max-height:86vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.5);font:14px/1.45 "Segoe UI",system-ui,sans-serif}
.cpl-head{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line,#3a3e4c)}.cpl-head b{font-size:15px}.cpl-head small{color:var(--dim,#9aa0b0)}.cpl-head button{margin-left:auto}
.cpl-body{padding:12px 14px;overflow:auto}.cpl-body textarea,.cpl-body input[type=text],.cpl-body input[type=number]{width:100%;box-sizing:border-box;background:var(--bg,#15161b);color:inherit;border:1px solid var(--line,#3a3e4c);border-radius:6px;padding:6px 8px;font:inherit}
.cpl-body textarea{min-height:120px;font-family:Consolas,monospace;font-size:12.5px}.cpl-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}
.cpl-win button{background:var(--panel-2,#2a2d38);color:inherit;border:1px solid var(--line,#3a3e4c);border-radius:6px;padding:4px 10px;cursor:pointer;font:inherit}.cpl-win button.main{background:var(--accent,#2f7de1);border-color:var(--accent,#2f7de1);color:#fff}
.cpl-ok{color:#4ade80}.cpl-bad{color:#f87171}.cpl-warn{color:#fbbf24}.cpl-dim{color:var(--dim,#9aa0b0)}.cpl-mono{font-family:Consolas,monospace;font-size:12.5px;word-break:break-all}
.cpl-table{border-collapse:collapse;width:100%;font-size:13px}.cpl-table td,.cpl-table th{padding:4px 8px 4px 0;vertical-align:top;text-align:left}.cpl-table th{color:var(--dim,#9aa0b0);font-weight:600}
.cpl-pick{max-height:52vh;overflow:auto;border:1px solid var(--line,#3a3e4c);border-radius:6px;user-select:none}.cpl-pi{padding:4px 10px;cursor:pointer;font-size:13.5px;border-bottom:1px solid rgba(127,127,127,.12)}.cpl-pi:hover{background:rgba(127,127,127,.12)}.cpl-pi.on{background:var(--accent,#2f7de1);color:#fff}
.cpl-many>details{border:1px solid var(--line,#3a3e4c);border-radius:6px;margin:6px 0;padding:4px 8px}.cpl-many>details>summary{cursor:pointer}
.cpl-toast{position:fixed;bottom:40px;left:50%;transform:translateX(-50%);background:#333;color:#fff;padding:8px 14px;border-radius:8px;z-index:3100;font:13px "Segoe UI",sans-serif}`;
    document.head.append(s);
  }
  async function open(id, input) {
    css();
    const back = document.createElement('div'); back.className = 'cpl-back';
    const close = () => { back.remove(); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    const body = api.el('div', { class: 'cpl-body' }, api.el('div', { class: 'cpl-dim' }, 'Starting the tool…'));
    const card = (await catalog().catch(() => [])).find((c) => c.id === id) || { name: id, icon: '🧩', about: '' };
    back.append(api.el('div', { class: 'cpl-win', role: 'dialog', 'aria-label': card.name },
      api.el('div', { class: 'cpl-head' }, api.el('span', null, card.icon || '🧩'), api.el('b', null, card.name), api.el('small', null, card.about), api.el('button', { onclick: close, title: 'Close (Esc)' }, '✕')), body));
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    document.addEventListener('keydown', esc); document.body.append(back);
    try { const d = await get(id); body.replaceChildren(); if (d.ui) await d.ui(body, input, api); else body.append(api.el('pre', { class: 'cpl-mono' }, JSON.stringify(await d.run(input, api), null, 2))); }
    catch (e) { body.replaceChildren(api.el('div', { class: 'cpl-bad' }, e.message)); }
    return { close };
  }
  async function mount(id, el, input) {   // the tool drawn into an element of the page (a full-page view), not in a window
    css(); el.replaceChildren(api.el('div', { class: 'cpl-dim' }, 'Starting the tool…'));
    const d = await get(id); el.replaceChildren(); if (d.ui) await d.ui(el, input, api); else el.append(api.el('pre', { class: 'cpl-mono' }, JSON.stringify(await d.run(input, api), null, 2)));
  }
  async function run(id, input) { const d = await get(id); if (!d.run) throw new Error('The tool ' + id + ' has no command form (open it instead)'); return d.run(input, api); }
  function define(d) { if (d && /^[a-z0-9-]{1,40}$/.test(d.id || '')) defs[d.id] = d; }
  // tools that take this type, for a right-click menu (the list is ready once the catalog was loaded: warm() loads it)
  function offer(type, value) {
    if (!cards) { warm(); return []; }
    const off = offList();
    return cards.filter((c) => (c.takes || []).includes(type) && !off.includes(c.id)).map((c) => ['🧩 ' + ((c.verbs || {})[type] || c.name), () => open(c.id, { type, value })]);
  }
  function menu() {
    const off = offList(), list = (cards || []).filter((c) => !off.includes(c.id));
    if (!cards) warm();
    return [...list.map((c) => ({ label: (c.icon || '🧩') + ' ' + c.name + '…', run: () => open(c.id, null) })), { label: '🧩 All tools (PluginsCraft)…', run: () => window.open(BASE, 'pluginscraft') }];
  }
  function warm() { catalog().catch(() => {}); }
  function setOff(id, on) { const l = offList().filter((x) => x !== id); if (on) l.push(id); try { localStorage.setItem(OFF(), JSON.stringify(l)); } catch (e) { /* blocked */ } }
  window.CraftPlugins = { base: BASE, define, list: async ({ takes } = {}) => (await catalog()).filter((c) => !takes || (c.takes || []).includes(takes)), open, mount, run, offer, menu, warm, setOff, isOff: (id) => offList().includes(id), api, css };
  warm();
})();
