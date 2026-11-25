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
    // DNS over HTTPS (Cloudflare, then Google): { name, type } → the answers' data
    async dns(name, type) {
      for (const u of ['https://cloudflare-dns.com/dns-query?name=', 'https://dns.google/resolve?name=']) {
        try { const r = await fetch(u + encodeURIComponent(name) + '&type=' + type, { headers: { accept: 'application/dns-json' } }); if (!r.ok) continue; const j = await r.json(); return { status: j.Status, answers: (j.Answer || []).map((a) => ({ type: a.type, data: String(a.data).replace(/^"|"$/g, '').replace(/" "/g, '') })) }; }
        catch (e) { /* the next one */ }
      }
      throw new Error('DNS could not be asked (no internet?)');
    },
  };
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
  window.CraftPlugins = { base: BASE, define, list: async ({ takes } = {}) => (await catalog()).filter((c) => !takes || (c.takes || []).includes(takes)), open, run, offer, menu, warm, setOff, isOff: (id) => offList().includes(id), api, css };
  warm();
})();
