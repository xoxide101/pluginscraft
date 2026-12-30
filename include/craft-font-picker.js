/* 🔤 Craft Font Picker & User Tool Plugin (craft-font-picker.js)
 * Drop-in universal Font Vault + AI Foundry + System Font picker for EVERY Craft Suite app
 * (PressCraft, WordCraft, DesignCraft, DeckCraft, BookSkins, LabelCraft, GridCraft, CraftFX).
 *
 * API:
 *   CraftFontPicker.open({ value, sample, api, onPick(font) })
 *     -> Promise<{ name, cssFamily, vaultId, url, format, fontHash, aiBuilt } | null>
 *   CraftFontPicker.injectFontFace(font) -> cssFamily
 *   CraftFontPicker.favorites() -> array of favorite font names
 *
 * 100% offline-capable (connects to local NAS Font Vault daemon http://127.0.0.1:8787 when
 * running, and falls back gracefully to curated system/bundled fonts if offline).
 */
(function () {
  'use strict';
  if (window.CraftFontPicker) return;

  const FAV_KEY = 'craft-font-picker-favs-v1';
  const DEFAULT_API = 'http://127.0.0.1:8787';
  const SYSTEM_FONTS = [
    { name: 'Georgia', cssFamily: 'Georgia, serif', cat: 'Serif', format: 'SYS' },
    { name: 'Palatino Linotype', cssFamily: '"Palatino Linotype", Palatino, serif', cat: 'Serif', format: 'SYS' },
    { name: 'Times New Roman', cssFamily: '"Times New Roman", serif', cat: 'Serif', format: 'SYS' },
    { name: 'Segoe UI', cssFamily: '"Segoe UI", system-ui, sans-serif', cat: 'Sans serif', format: 'SYS' },
    { name: 'Trebuchet MS', cssFamily: '"Trebuchet MS", sans-serif', cat: 'Sans serif', format: 'SYS' },
    { name: 'Impact', cssFamily: 'Impact, sans-serif', cat: 'Display', format: 'SYS' },
    { name: 'Copperplate Gothic', cssFamily: 'Copperplate, Georgia, serif', cat: 'Display', format: 'SYS' },
    { name: 'Brush Script MT', cssFamily: '"Brush Script MT", cursive', cat: 'Handwriting', format: 'SYS' },
    { name: 'Consolas', cssFamily: 'Consolas, monospace', cat: 'Monospace', format: 'SYS' }
  ];

  const loadedFaces = new Set();
  function readFavs() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveFavs(arr) {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(arr.slice(0, 200))); } catch (e) { /* ignore */ }
  }

  function injectFontFace(font) {
    if (!font) return 'Georgia, serif';
    if (!font.vaultId || !font.url) return font.cssFamily || font.name || 'Georgia, serif';
    const fam = font.cssFamily || ('CraftVault_' + font.vaultId);
    if (loadedFaces.has(fam)) return fam;
    let st = document.getElementById('craft-font-picker-faces');
    if (!st) {
      st = document.createElement('style');
      st.id = 'craft-font-picker-faces';
      document.head.appendChild(st);
    }
    st.appendChild(document.createTextNode(
      `@font-face{font-family:"${fam}";src:url("${font.url}");font-display:swap;}\n`
    ));
    loadedFaces.add(fam);
    return fam;
  }

  function ensureStyle() {
    if (document.getElementById('craft-font-picker-css')) return;
    const s = document.createElement('style');
    s.id = 'craft-font-picker-css';
    s.textContent = `
      .cfp-ov{position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.52);display:flex;align-items:center;justify-content:center;padding:16px;font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .cfp-box{width:min(820px,96vw);max-height:86vh;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 20px 50px rgba(15,23,42,.3);display:flex;flex-direction:column;overflow:hidden}
      .cfp-hd{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0}
      .cfp-hd b{font-size:14px;color:#1e3a8a;margin-right:auto}
      .cfp-bar{display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px;border-bottom:1px solid #e2e8f0;background:#fff;align-items:center}
      .cfp-bar input,.cfp-bar select{padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font:inherit}
      .cfp-bar input{flex:1 1 170px}
      .cfp-bar select{flex:0 0 auto;background:#fff;font-size:12px}
      .cfp-tag.ok{background:#dcfce7;color:#166534;font-weight:700}
      .cfp-cats{display:flex;flex-wrap:wrap;gap:4px;padding:6px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc}
      .cfp-cat{padding:3px 9px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;font-size:11.5px;cursor:pointer;color:#334155}
      .cfp-cat.on{background:#2563eb;color:#fff;border-color:#2563eb;font-weight:600}
      .cfp-grid{flex:1;overflow:auto;padding:10px 14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;align-content:start}
      .cfp-card{border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;background:#fff;display:flex;flex-direction:column;gap:4px;cursor:pointer;transition:border-color .12s,box-shadow .12s}
      .cfp-card:hover{border-color:#2563eb;box-shadow:0 2px 10px rgba(37,99,235,.12)}
      .cfp-top{display:flex;align-items:center;gap:4px;font-size:11px;color:#64748b}
      .cfp-name{font-weight:700;color:#0f172a;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
      .cfp-pv{font-size:24px;line-height:1.25;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:30px}
      .cfp-foot{display:flex;align-items:center;gap:4px;margin-top:auto}
      .cfp-tag{font-size:10px;padding:1px 5px;border-radius:4px;background:#f1f5f9;color:#475569}
      .cfp-tag.ai{background:#ede9fe;color:#6d28d9;font-weight:600}
      .cfp-btn{font:11px system-ui;padding:2px 7px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;cursor:pointer;color:#1e293b}
      .cfp-btn:hover{border-color:#2563eb;color:#2563eb}
      .cfp-ft{display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b}
    `;
    document.head.appendChild(s);
  }

  function open(opts) {
    ensureStyle();
    const o = opts && typeof opts === 'object' ? opts : {};
    const api = o.api || DEFAULT_API;
    let sampleText = o.sample || 'The Quick Brown Fox 0123';
    let curCat = o.aiOnly ? 'ai' : 'all';
    let curSet = o.aiOnly ? 'ai_built' : (o.setFilter || '');
    let query = '';
    let page = 1;
    let totalMatches = 0;
    const PER = 36;
    let items = [];

    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'cfp-ov';
      ov.innerHTML = `
        <div class="cfp-box" role="dialog" aria-label="Craft Font Picker">
          <div class="cfp-hd">
            <b>🔤 Craft Font Picker · Universal Vault</b>
            <button type="button" class="cfp-btn" data-act="open-fc" title="Open FontCraft Studio">🛠 FontCraft</button>
            <button type="button" class="cfp-btn" data-act="open-fx" title="Open CraftFX Studio">✨ CraftFX</button>
            <button type="button" class="cfp-btn" data-act="close">✕ Close</button>
          </div>
          <div class="cfp-bar">
            <input type="search" class="cfp-q" placeholder="Search 208,500+ fonts (e.g. Velour, Aetheris, Gothic, Script…)">
            <select class="cfp-set" title="Filter by Universal Set or Format">
              <option value="">All Sets</option>
              <option value="complete">✓ Complete 5/5 Sets</option>
              <option value="ai_built">🤖 AI Built Fonts</option>
              <option value="multi">✓ Multi-Format (2+)</option>
              <option value="single">⚡ Single Format</option>
              <option value="fmt_otf">OTF Fonts</option>
              <option value="fmt_ttf">TTF Fonts</option>
              <option value="fmt_woff2">WOFF2 Fonts</option>
            </select>
            <button type="button" class="cfp-btn cfp-go" style="background:#2563eb;color:#fff;border-color:#1d4ed8;font-weight:700;padding:5px 12px" title="Pull up ONLY the fonts matching your search, set &amp; category">▶ Go</button>
            <input type="text" class="cfp-sample" value="${sampleText.replace(/"/g, '&quot;')}" placeholder="Preview text…">
          </div>
          <div class="cfp-cats">
            <button type="button" class="cfp-cat on" data-cat="all">All</button>
            <button type="button" class="cfp-cat" data-cat="ai">🤖 AI Built</button>
            <button type="button" class="cfp-cat" data-cat="Serif">Serif</button>
            <button type="button" class="cfp-cat" data-cat="Sans serif">Sans serif</button>
            <button type="button" class="cfp-cat" data-cat="Display">Display</button>
            <button type="button" class="cfp-cat" data-cat="Handwriting">Handwriting</button>
            <button type="button" class="cfp-cat" data-cat="Monospace">Monospace</button>
            <button type="button" class="cfp-cat" data-cat="fav">★ Favorites</button>
          </div>
          <div class="cfp-grid"></div>
          <div class="cfp-ft">
            <span class="cfp-st">Loading fonts…</span>
            <span style="display:inline-flex;align-items:center;gap:6px">
              <button type="button" class="cfp-btn cfp-prev">◀ Prev</button>
              <span class="cfp-pg">Page 1 / 1</span>
              <button type="button" class="cfp-btn cfp-next">Next ▶</button>
            </span>
          </div>
        </div>
      `;
      document.body.appendChild(ov);

      const grid = ov.querySelector('.cfp-grid');
      const stEl = ov.querySelector('.cfp-st');
      const qInp = ov.querySelector('.cfp-q');
      const setSel = ov.querySelector('.cfp-set');
      const sInp = ov.querySelector('.cfp-sample');
      const pgEl = ov.querySelector('.cfp-pg');
      const prevBtn = ov.querySelector('.cfp-prev');
      const nextBtn = ov.querySelector('.cfp-next');
      if (setSel && curSet) setSel.value = curSet;

      function close(val) {
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(val || null);
      }
      function onKey(e) { if (e.key === 'Escape') close(null); }
      document.addEventListener('keydown', onKey);

      function renderCards() {
        const favs = new Set(readFavs());
        grid.innerHTML = '';
        if (!items.length) {
          grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:#64748b">No matching fonts found.</div>';
          return;
        }
        for (const f of items) {
          const fam = injectFontFace(f);
          const card = document.createElement('div');
          card.className = 'cfp-card';
          const isFav = favs.has(f.name);
          card.innerHTML = `
            <div class="cfp-top">
              <span class="cfp-name" title="${f.name}">${f.name}</span>
              <button type="button" class="cfp-btn" data-fav="1" title="Toggle Favorite">${isFav ? '★' : '☆'}</button>
            </div>
            <div class="cfp-pv" style="font-family:${fam}">${sampleText}</div>
            <div class="cfp-foot">
              ${f.aiBuilt ? '<span class="cfp-tag ai">🤖 AI</span>' : ''}
              ${f.setComplete ? '<span class="cfp-tag ok" title="Complete 5-format Universal Set (TTF · OTF · WOFF · WOFF2 · SVG)">✓ 5/5</span>' : `<span class="cfp-tag">${f.format || 'TTF'}</span>`}
              <span class="cfp-tag">${f.cat || 'Font'}</span>
              ${f.vaultId ? '<button type="button" class="cfp-btn" style="margin-left:auto" data-edit="1" title="Edit this font in FontCraft">🛠</button>' : ''}
            </div>
          `;
          card.addEventListener('click', (e) => {
            if (e.target.closest('[data-fav]')) {
              e.stopPropagation();
              const cur = readFavs();
              const idx = cur.indexOf(f.name);
              if (idx >= 0) cur.splice(idx, 1); else cur.unshift(f.name);
              saveFavs(cur);
              renderCards();
              return;
            }
            if (e.target.closest('[data-edit]') && f.vaultId) {
              e.stopPropagation();
              window.open('/craft/fontcraft/?font=' + encodeURIComponent(f.name) + '&vault_id=' + f.vaultId, '_blank');
              return;
            }
            const picked = Object.assign({}, f, { cssFamily: fam });
            if (typeof o.onPick === 'function') o.onPick(picked);
            close(picked);
          });
          grid.appendChild(card);
        }
      }

      async function fetchFonts() {
        stEl.textContent = 'Searching Font Vault…';
        if (curCat === 'fav') {
          const favs = readFavs();
          const q = query.toLowerCase();
          items = favs
            .filter((n) => !q || n.toLowerCase().includes(q))
            .map((n) => SYSTEM_FONTS.find((x) => x.name === n) || { name: n, cssFamily: `"${n}", serif`, cat: 'Favorite', format: 'FAV' });
          totalMatches = items.length;
          stEl.textContent = items.length + ' favorite font(s)';
          if (pgEl) pgEl.textContent = 'Page 1 / 1';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
          renderCards();
          return;
        }
        try {
          const params = new URLSearchParams({ q: query, page: String(page), per: String(PER) });
          const effSet = curCat === 'ai' ? 'ai_built' : curSet;
          if (effSet) params.set('set_filter', effSet);
          if (curCat !== 'all' && curCat !== 'ai') params.set('cat', curCat);
          const resp = await fetch(api + '/api/list?' + params.toString());
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          const data = await resp.json();
          const rows = data.items || data.fonts || [];
          totalMatches = data.total || rows.length;
          items = rows.map((r) => ({
            name: r.name,
            vaultId: r.id,
            url: api + '/api/file?id=' + r.id,
            cssFamily: 'CraftVault_' + r.id,
            cat: r.cat || 'Display',
            format: r.fmt || 'TTF',
            haveFmts: r.have_fmts || [r.fmt || 'TTF'],
            setComplete: !!r.set_complete,
            fontHash: r.font_hash || '',
            aiBuilt: !!r.ai_built
          }));
          const maxPg = Math.max(1, Math.ceil(totalMatches / PER));
          stEl.textContent = `Showing ${items.length} of ${totalMatches.toLocaleString()} Font Vault fonts`;
          if (pgEl) pgEl.textContent = `Page ${page} / ${maxPg.toLocaleString()}`;
          if (prevBtn) prevBtn.disabled = page <= 1;
          if (nextBtn) nextBtn.disabled = page >= maxPg;
        } catch (err) {
          const q = query.toLowerCase();
          items = SYSTEM_FONTS.filter((f) => (!q || f.name.toLowerCase().includes(q)) && (curCat === 'all' || f.cat === curCat));
          totalMatches = items.length;
          stEl.textContent = 'Offline fallback · ' + items.length + ' system fonts (start Font Vault daemon for 208K+ NAS fonts)';
          if (pgEl) pgEl.textContent = 'Page 1 / 1';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
        }
        renderCards();
      }

      let timer = 0;
      const runGo = () => {
        clearTimeout(timer);
        query = qInp.value.trim();
        if (setSel) curSet = setSel.value || '';
        page = 1;
        fetchFonts();
      };
      qInp.addEventListener('input', () => {
        query = qInp.value.trim();
        page = 1;
        clearTimeout(timer);
        timer = setTimeout(fetchFonts, 180);
      });
      qInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runGo(); } });
      if (setSel) setSel.addEventListener('change', runGo);
      const goBtn = ov.querySelector('.cfp-go');
      if (goBtn) goBtn.addEventListener('click', runGo);
      if (prevBtn) prevBtn.addEventListener('click', () => { if (page > 1) { page--; fetchFonts(); } });
      if (nextBtn) nextBtn.addEventListener('click', () => {
        const maxPg = Math.max(1, Math.ceil(totalMatches / PER));
        if (page < maxPg) { page++; fetchFonts(); }
      });
      sInp.addEventListener('input', () => {
        sampleText = sInp.value || 'The Quick Brown Fox 0123';
        renderCards();
      });
      ov.querySelectorAll('.cfp-cat').forEach((btn) => {
        btn.addEventListener('click', () => {
          curCat = btn.dataset.cat;
          page = 1;
          ov.querySelectorAll('.cfp-cat').forEach((b) => b.classList.toggle('on', b === btn));
          fetchFonts();
        });
      });
      ov.addEventListener('click', (e) => {
        if (e.target === ov || e.target.closest('[data-act="close"]')) close(null);
        else if (e.target.closest('[data-act="open-fc"]')) window.open('/craft/fontcraft/', '_blank');
        else if (e.target.closest('[data-act="open-fx"]')) window.open('/craft/abdgcraft/abdcraft/wordfx.html', '_blank');
      });

      fetchFonts();
      setTimeout(() => { try { qInp.focus(); } catch (e) {} }, 30);
    });
  }

  window.CraftFontPicker = { open, injectFontFace, favorites: readFavs };
})();
