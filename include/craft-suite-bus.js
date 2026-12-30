/* 🔗 Craft Suite Unified Asset & Feature Bus (craft-suite-bus.js)
 * Passes fonts, CraftFX artwork, Natural-Media brushes, custom vector stamps,
 * borders, table/sheet backgrounds, clipart, and GeoCraft shapes seamlessly
 * between EVERY Craft Suite app (CraftFX, FontCraft, PressCraft, WordCraft,
 * DesignCraft, DeckCraft, GridCraft, BookSkins, GeoCraft, LabelCraft).
 *
 * Uses localStorage ('craft-suite-bus-v1') + BroadcastChannel('craft-suite-bus')
 * for instant live sync across open browser tabs. 100% offline.
 *
 * API:
 *   CraftBus.send(kind, item)            -> saved record { id, kind, from, title, ts, ... }
 *   CraftBus.list(kind?)                 -> array of records (newest first)
 *   CraftBus.remove(id)                  -> boolean
 *   CraftBus.onReceive(fn)               -> unsubscribe()
 *   CraftBus.openHub({ filter, onUse })  -> Promise<record | null>
 */
(function () {
  'use strict';
  if (window.CraftBus) return;

  const KEY = 'craft-suite-bus-v1';
  const MAX_ITEMS = 60;
  const listeners = new Set();
  let bc = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('craft-suite-bus');
      bc.onmessage = (ev) => {
        if (ev && ev.data && ev.data.type === 'send' && ev.data.record) {
          listeners.forEach((fn) => { try { fn(ev.data.record); } catch (e) {} });
        }
      };
    }
  } catch (e) { bc = null; }

  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      const top = list()[0];
      if (top) listeners.forEach((fn) => { try { fn(top); } catch (err) {} });
    }
  });

  function readAll() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeAll(arr) {
    try {
      localStorage.setItem(KEY, JSON.stringify(arr.slice(0, MAX_ITEMS)));
    } catch (e) {
      // Trim oldest heavy SVG items if storage quota is tight
      try { localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 20))); } catch (e2) {}
    }
  }

  function list(kind) {
    const all = readAll();
    if (!kind || kind === 'all') return all;
    return all.filter((x) => x && x.kind === kind);
  }

  function send(kind, payload) {
    let k = kind, p = payload;
    if (kind && typeof kind === 'object' && !payload) {
      p = kind;
      k = kind.kind || 'artwork';
    }
    p = p && typeof p === 'object' ? p : {};
    const rec = Object.assign({}, p, {
      id: p.id || ('cb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
      kind: String(k || 'artwork'),
      from: p.from || p.source || document.title.split('—')[0].trim() || 'CraftApp',
      title: p.title || p.text || p.name || 'Craft Asset',
      ts: Date.now()
    });
    const all = readAll().filter((x) => x && x.id !== rec.id);
    all.unshift(rec);
    writeAll(all);
    if (bc) { try { bc.postMessage({ type: 'send', record: rec }); } catch (e) {} }
    listeners.forEach((fn) => { try { fn(rec); } catch (e) {} });
    return rec;
  }

  function remove(id) {
    const all = readAll();
    const next = all.filter((x) => x && x.id !== id);
    if (next.length === all.length) return false;
    writeAll(next);
    return true;
  }

  function onReceive(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  const KIND_META = {
    all:        { icon: '📦', label: 'All' },
    wordfx:     { icon: '✨', label: 'CraftFX' },
    font:       { icon: '🔤', label: 'Fonts' },
    brush:      { icon: '🖌', label: 'Brushes' },
    stamp:      { icon: '★',  label: 'Stamps' },
    border:     { icon: '🖼', label: 'Borders' },
    background: { icon: '📊', label: 'Backgrounds' },
    clipart:    { icon: '🎨', label: 'Clipart' }
  };

  function ensureStyle() {
    if (document.getElementById('craft-bus-css')) return;
    const s = document.createElement('style');
    s.id = 'craft-bus-css';
    s.textContent = `
      .cb-ov{position:fixed;inset:0;z-index:99989;background:rgba(15,23,42,.54);display:flex;align-items:center;justify-content:center;padding:16px;font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .cb-box{width:min(820px,96vw);max-height:85vh;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 20px 50px rgba(15,23,42,.3);display:flex;flex-direction:column;overflow:hidden}
      .cb-hd{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0}
      .cb-hd b{font-size:14px;color:#1e3a8a;margin-right:auto}
      .cb-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px 14px;border-bottom:1px solid #e2e8f0;background:#fff}
      .cb-tab{padding:3px 9px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;cursor:pointer;font-size:11.5px;color:#334155}
      .cb-tab.on{background:#2563eb;color:#fff;border-color:#2563eb;font-weight:600}
      .cb-grid{flex:1;overflow:auto;padding:12px 14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;align-content:start}
      .cb-card{border:1px solid #e2e8f0;border-radius:8px;padding:8px;background:#fff;display:flex;flex-direction:column;gap:6px;cursor:pointer}
      .cb-card:hover{border-color:#2563eb;box-shadow:0 2px 10px rgba(37,99,235,.12)}
      .cb-pv{height:84px;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:repeating-conic-gradient(#f8fafc 0% 25%,#ffffff 0% 50%) 50%/12px 12px;padding:4px}
      .cb-pv img,.cb-pv svg{max-width:96%;max-height:92%;display:block}
      .cb-meta{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;color:#64748b}
      .cb-title{font-weight:700;color:#0f172a;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .cb-btn{font:11px system-ui;padding:2px 7px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;cursor:pointer;color:#1e293b}
      .cb-btn:hover{border-color:#2563eb;color:#2563eb}
    `;
    document.head.appendChild(s);
  }

  function openHub(opts) {
    ensureStyle();
    const o = opts && typeof opts === 'object' ? opts : {};
    let curFilter = o.filter || 'all';
    let curQuery = '';
    const placeCfg = {
      sizePct: Number(o.sizePct) || 38,
      dpi: Number(o.dpi) || 300,
      mode: o.mode || 'free' // 'free' | 'behind' | 'inside' | 'exclude'
    };
    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'cb-ov';
      const placeHtml = o.showPlacement ? `
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding:7px 14px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;font-size:11.5px;align-items:center;color:#334155">
            <b>Insert as Layer:</b>
            <label style="display:inline-flex;align-items:center;gap:4px">Size
              <select class="cb-p-size" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="25">25% (Compact)</option>
                <option value="38" selected>38% (Standard)</option>
                <option value="55">55% (Medium)</option>
                <option value="85">85% (Wide)</option>
              </select>
            </label>
            <label style="display:inline-flex;align-items:center;gap:4px">Print DPI
              <select class="cb-p-dpi" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="300" selected>300 DPI (Print)</option>
                <option value="600">600 DPI (Ultra)</option>
                <option value="150">150 DPI (Draft)</option>
              </select>
            </label>
            <label style="display:inline-flex;align-items:center;gap:4px">Placement
              <select class="cb-p-mode" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="free" selected>Free Layer (Over · No Wrap)</option>
                <option value="behind">Behind Selected Layer</option>
                <option value="inside">Clip Inside Selected Shape</option>
                <option value="exclude">Exclude / Wrap Text Around</option>
              </select>
            </label>
          </div>` : '';
      ov.innerHTML = `
        <div class="cb-box" role="dialog" aria-label="Craft Suite Shared Asset Hub">
          <div class="cb-hd">
            <b>🔗 Craft Suite Hub · Shared Across All Apps</b>
            <button type="button" class="cb-btn" data-act="close">✕ Close</button>
          </div>
          ${placeHtml}
          <div class="cb-tabs" style="align-items:center">
            ${Object.entries(KIND_META).map(([k, m]) => `<button type="button" class="cb-tab${curFilter === k ? ' on' : ''}" data-k="${k}">${m.icon} ${m.label}</button>`).join('')}
            <input type="search" class="cb-q" placeholder="Filter hub…" style="margin-left:auto;padding:3px 7px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:11.5px;width:140px">
            <button type="button" class="cb-btn cb-go" style="background:#2563eb;color:#fff;border-color:#1d4ed8;font-weight:700;padding:3px 9px" title="Pull up ONLY matching items">▶ Go</button>
          </div>
          <div class="cb-grid"></div>
        </div>
      `;
      document.body.appendChild(ov);
      const grid = ov.querySelector('.cb-grid');
      if (o.showPlacement) {
        const sSel = ov.querySelector('.cb-p-size');
        const dSel = ov.querySelector('.cb-p-dpi');
        const mSel = ov.querySelector('.cb-p-mode');
        if (sSel) sSel.addEventListener('change', () => { placeCfg.sizePct = Number(sSel.value) || 38; });
        if (dSel) dSel.addEventListener('change', () => { placeCfg.dpi = Number(dSel.value) || 300; });
        if (mSel) mSel.addEventListener('change', () => { placeCfg.mode = mSel.value || 'free'; });
      }

      function close(val) {
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(val || null);
      }
      function onKey(e) { if (e.key === 'Escape') close(null); }
      document.addEventListener('keydown', onKey);

      function render() {
        const q = curQuery.toLowerCase();
        const items = list(curFilter).filter((it) => !q || String(it.title || '').toLowerCase().includes(q) || String(it.from || '').toLowerCase().includes(q) || String(it.kind || '').toLowerCase().includes(q));
        grid.innerHTML = '';
        if (!items.length) {
          grid.innerHTML = '<div style="grid-column:1/-1;padding:28px;text-align:center;color:#64748b">No shared items in this category yet. Send artwork from CraftFX, save a font/brush/stamp in FontCraft, or insert from Design Kit!</div>';
          return;
        }
        for (const it of items) {
          const card = document.createElement('div');
          card.className = 'cb-card';
          let pvHtml = '';
          if (it.png) {
            pvHtml = `<img src="${it.png}" alt="">`;
          } else if (it.svg) {
            const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(it.svg);
            pvHtml = `<img src="${url}" alt="">`;
          } else if (it.kind === 'font') {
            pvHtml = `<div style="font-size:22px;font-weight:600;color:#0f172a">Aa Bb 0123</div>`;
          } else {
            pvHtml = `<div style="font-size:12px;color:#475569;text-align:center">${(KIND_META[it.kind] || KIND_META.all).icon} ${it.title}</div>`;
          }
          card.innerHTML = `
            <div class="cb-pv">${pvHtml}</div>
            <div class="cb-title" title="${it.title}">${it.title}</div>
            <div class="cb-meta">
              <span>${(KIND_META[it.kind] || KIND_META.all).icon} ${it.from || 'Craft'}</span>
              <button type="button" class="cb-btn" data-del="1" title="Remove from Hub">🗑</button>
            </div>
          `;
          card.addEventListener('click', (e) => {
            if (e.target.closest('[data-del]')) {
              e.stopPropagation();
              remove(it.id);
              render();
              return;
            }
            if (typeof o.onUse === 'function') o.onUse(it, Object.assign({}, placeCfg));
            close(it);
          });
          grid.appendChild(card);
        }
      }

      const qInp = ov.querySelector('.cb-q');
      const goBtn = ov.querySelector('.cb-go');
      const runGo = () => { curQuery = (qInp ? qInp.value : '').trim(); render(); };
      if (qInp) {
        qInp.addEventListener('input', runGo);
        qInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runGo(); } });
      }
      if (goBtn) goBtn.addEventListener('click', runGo);
      ov.querySelectorAll('.cb-tab').forEach((b) => {
        b.addEventListener('click', () => {
          curFilter = b.dataset.k;
          ov.querySelectorAll('.cb-tab').forEach((x) => x.classList.toggle('on', x === b));
          render();
        });
      });
      ov.addEventListener('click', (e) => {
        if (e.target === ov || e.target.closest('[data-act="close"]')) close(null);
      });
      render();
    });
  }

  window.CraftBus = { send, list, remove, onReceive, openHub, KEY };
})();
