/* 🎨 Craft 10-Color Semantic Palette & Dual-Font Pairing Studio (craft-palette10.js)
 * Unified 10-color + Primary/Secondary Font system for PressCraft, Craft Studio,
 * Craft Design Kit, CraftFX, and all ArtCraft Suite apps.
 *
 * 10 Named Semantic Homes:
 *   1. paper     — Main Background (page / canvas)
 *   2. surface   — Secondary Background / Sub-Color (cards, callouts, sidebars, zebra rows)
 *   3. heading   — Primary Foreground (display titles & headings)
 *   4. body      — Secondary Foreground (body copy & readable paragraphs)
 *   5. muted     — Muted / Caption Ink (dates, fine print, footers)
 *   6. primary   — Accent 1 · Primary Brand (kickers, headers, hero bars)
 *   7. secondary — Accent 2 · Secondary Trim (subtitles, dividers, ornamental rules)
 *   8. highlight — Accent 3 · Highlight / Seal (wax seals, badges, ribbons, stars)
 *   9. border    — Frame & Rule Stroke (outer borders, table gridlines)
 *  10. badgeInk  — Inverse / Badge Ink (text inside solid dark/colored banners & seals)
 *
 * Plus Dual-Font Homes:
 *   - primaryFont   (Headlines / Display / Mastheads)
 *   - secondaryFont (Body Copy / Subtitles / Tables / Captions)
 *
 * 100% offline. Uses window.CraftColorTool & window.CraftFontPicker when present.
 */
(function () {
  'use strict';
  if (window.CraftPalette10) return;

  const STORAGE_KEY = 'craft-palette10-custom-v1';

  const ROLES = [
    { key: 'paper',     num: 1,  name: 'Background',       usedIn: 'Page paper · Full-bleed backdrop',             role: 'Main page / canvas background' },
    { key: 'surface',   num: 2,  name: 'Sub-Background',   usedIn: 'Callout boxes · Table zebra rows · Sidebars',  role: 'Secondary background for cards, callouts & table zebra rows' },
    { key: 'heading',   num: 3,  name: 'Foreground Head',  usedIn: 'Main Headlines · Titles · Mastheads',          role: 'Primary foreground for display titles & headings' },
    { key: 'body',      num: 4,  name: 'Foreground Body',  usedIn: 'Body paragraphs · Table cells · Lists',        role: 'Secondary foreground for readable body paragraphs' },
    { key: 'muted',     num: 5,  name: 'Muted / Caption',  usedIn: 'Dates · Fine print · Footers · Signatures',    role: 'Dates, metadata, fine print & footers' },
    { key: 'primary',   num: 6,  name: 'Accent 1 · Main',  usedIn: 'Kickers · Header bars · Primary emblems',      role: 'Primary brand accent, kickers & hero bars' },
    { key: 'secondary', num: 7,  name: 'Accent 2 · Trim',  usedIn: 'Subtitles · Divider rules · Brush swashes',    role: 'Secondary accent for subtitles, rules & flourishes' },
    { key: 'highlight', num: 8,  name: 'Accent 3 · Seal',  usedIn: 'Wax seals · VIP badges · Ribbons · Stars',     role: 'Highlight accent for wax seals, ribbons & VIP badges' },
    { key: 'border',    num: 9,  name: 'Frame / Border',   usedIn: 'Outer borders · Card strokes · Table grids',   role: 'Outer border frames & table gridlines' },
    { key: 'badgeInk',  num: 10, name: 'Badge / Inverse',  usedIn: 'Text inside dark banners, headers & seals',    role: 'High-contrast text inside solid dark/colored banners' },
  ];

  const FONT_CHOICES = [
    'Playfair Display', 'Oswald', 'Georgia', 'Libre Baskerville',
    'Segoe UI', 'Trebuchet MS', 'Palatino Linotype', 'Garamond', 'Consolas', 'Impact'
  ];

  const PRESETS = [
    { id: 'publisherTeal',   name: 'Publisher Teal Editorial',     primaryFont: 'Playfair Display', secondaryFont: 'Libre Baskerville', colors: { paper: '#f8fafc', surface: '#e6f4f1', heading: '#0f172a', body: '#1e293b', muted: '#64748b', primary: '#0d7377', secondary: '#14b8a6', highlight: '#f59e0b', border: '#0d7377', badgeInk: '#ffffff' } },
    { id: 'ivoryGold',       name: 'Ivory & Gold Wedding',         primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#fbf8f2', surface: '#f4ecd8', heading: '#26211c', body: '#3a332b', muted: '#7a6f61', primary: '#9c7a3c', secondary: '#4d6b57', highlight: '#c9a24b', border: '#9c7a3c', badgeInk: '#ffffff' } },
    { id: 'midnightSpiro',   name: 'Midnight Spirograph',          primaryFont: 'Oswald',           secondaryFont: 'Segoe UI',          colors: { paper: '#0f172a', surface: '#1e293b', heading: '#f8fafc', body: '#e2e8f0', muted: '#94a3b8', primary: '#38bdf8', secondary: '#fbbf24', highlight: '#14b8a6', border: '#38bdf8', badgeInk: '#0f172a' } },
    { id: 'artDecoBrass',    name: 'Art Deco Noir & Brass',        primaryFont: 'Playfair Display', secondaryFont: 'Oswald',            colors: { paper: '#14171f', surface: '#1f2430', heading: '#fef3c7', body: '#e2e8f0', muted: '#94a3b8', primary: '#d4af37', secondary: '#38bdf8', highlight: '#f59e0b', border: '#d4af37', badgeInk: '#14171f' } },
    { id: 'botanicalSage',   name: 'Botanical Sage & Clay',        primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#f7f9f6', surface: '#e8f0e6', heading: '#1c2b22', body: '#2d3b32', muted: '#5f7165', primary: '#2f6f4e', secondary: '#c26d4a', highlight: '#d97706', border: '#2f6f4e', badgeInk: '#ffffff' } },
    { id: 'crimsonGazette',  name: 'Crimson Gazette',              primaryFont: 'Playfair Display', secondaryFont: 'Libre Baskerville', colors: { paper: '#fcfbf7', surface: '#f7ece9', heading: '#1c1917', body: '#292524', muted: '#78716c', primary: '#991b1b', secondary: '#b45309', highlight: '#dc2626', border: '#991b1b', badgeInk: '#ffffff' } },
    { id: 'coastalAir',      name: 'Coastal Air-Mail',             primaryFont: 'Oswald',           secondaryFont: 'Trebuchet MS',      colors: { paper: '#faf6eb', surface: '#eef4fb', heading: '#0f172a', body: '#1e293b', muted: '#64748b', primary: '#dc2626', secondary: '#1d4ed8', highlight: '#0284c7', border: '#1d4ed8', badgeInk: '#ffffff' } },
    { id: 'swissCopper',     name: 'Swiss Slate & Copper',         primaryFont: 'Oswald',           secondaryFont: 'Segoe UI',          colors: { paper: '#ffffff', surface: '#f1f5f9', heading: '#0f172a', body: '#1e293b', muted: '#64748b', primary: '#b45309', secondary: '#334155', highlight: '#0d7377', border: '#334155', badgeInk: '#ffffff' } },
    { id: 'techCloud',       name: 'Tech — Cloud & Digital Violet',primaryFont: 'Segoe UI',         secondaryFont: 'Consolas',          colors: { paper: '#ffffff', surface: '#e3ddfb', heading: '#1c2638', body: '#48505a', muted: '#6b7585', primary: '#486389', secondary: '#9c88eb', highlight: '#a8d5ff', border: '#c9e0fb', badgeInk: '#ffffff' } },
    { id: 'banknoteNavy',    name: 'Banknote Parchment & Navy',    primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#fffdf5', surface: '#f5efe0', heading: '#1e3a8a', body: '#1e293b', muted: '#64748b', primary: '#1e3a8a', secondary: '#b45309', highlight: '#d97706', border: '#1e3a8a', badgeInk: '#ffffff' } },
    { id: 'ukiyoeIndigo',    name: 'Ukiyo-e Indigo & Vermilion',   primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#fffdf7', surface: '#fef3c7', heading: '#1e3a8a', body: '#1e293b', muted: '#64748b', primary: '#1e3a8a', secondary: '#b91c1c', highlight: '#d97706', border: '#1e3a8a', badgeInk: '#ffffff' } },
    { id: 'bauhausOchre',    name: 'Bauhaus Red & Ochre',          primaryFont: 'Oswald',           secondaryFont: 'Segoe UI',          colors: { paper: '#f5f0e6', surface: '#ebe3d5', heading: '#0f172a', body: '#1e293b', muted: '#57534e', primary: '#b91c1c', secondary: '#d97706', highlight: '#1d4ed8', border: '#0f172a', badgeInk: '#ffffff' } },
    { id: 'cathedralPlum',   name: 'Cathedral Plum & Gold',        primaryFont: 'Playfair Display', secondaryFont: 'Libre Baskerville', colors: { paper: '#faf5ff', surface: '#ede9fe', heading: '#3b0764', body: '#1e1b4b', muted: '#6b7280', primary: '#5b21b6', secondary: '#d97706', highlight: '#f59e0b', border: '#4c1d95', badgeInk: '#ffffff' } },
    { id: 'emeraldHeritage', name: 'Emerald Heritage & Brass',     primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#fffdf5', surface: '#ecfdf5', heading: '#14532d', body: '#1e293b', muted: '#64748b', primary: '#166534', secondary: '#ca8a04', highlight: '#d97706', border: '#166534', badgeInk: '#ffffff' } },
    { id: 'rosewoodAtelier', name: 'Rosewood & Champagne Atelier', primaryFont: 'Playfair Display', secondaryFont: 'Georgia',           colors: { paper: '#fff7f8', surface: '#fce7f3', heading: '#881337', body: '#3f1d2b', muted: '#78716c', primary: '#9f1239', secondary: '#d97706', highlight: '#be185d', border: '#9f1239', badgeInk: '#ffffff' } },
    { id: 'obsidianNeon',    name: 'Obsidian Cyber Studio',        primaryFont: 'Oswald',           secondaryFont: 'Segoe UI',          colors: { paper: '#090d16', surface: '#151c2c', heading: '#f8fafc', body: '#cbd5e1', muted: '#94a3b8', primary: '#06b6d4', secondary: '#a855f7', highlight: '#f59e0b', border: '#06b6d4', badgeInk: '#090d16' } },
  ];

  function loadCustom() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveCustom(arr) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr.slice(0, 60))); } catch (e) {}
  }

  function build10FromSimple(bg, primary, secondary, ink) {
    const isDark = bg && /^#[0-3]/i.test(bg);
    return {
      paper: bg || '#ffffff',
      surface: isDark ? '#1e293b' : '#f1f5f9',
      heading: ink || (isDark ? '#f8fafc' : '#0f172a'),
      body: ink || (isDark ? '#e2e8f0' : '#1e293b'),
      muted: isDark ? '#94a3b8' : '#64748b',
      primary: primary || '#1e3a8a',
      secondary: secondary || '#d97706',
      highlight: secondary || '#f59e0b',
      border: primary || '#1e3a8a',
      badgeInk: isDark ? '#0f172a' : '#ffffff',
    };
  }

  function ensureStyle() {
    if (document.getElementById('craft-pal10-css')) return;
    const s = document.createElement('style');
    s.id = 'craft-pal10-css';
    s.textContent = `
      .cp10-ov{position:fixed;inset:0;z-index:99992;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:16px;font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .cp10-box{width:min(940px,96vw);max-height:88vh;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 24px 60px rgba(15,23,42,.35);display:flex;flex-direction:column;overflow:hidden}
      .cp10-hd{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0}
      .cp10-hd b{font-size:14px;color:#1e3a8a;margin-right:auto}
      .cp10-body{display:grid;grid-template-columns:320px 1fr;flex:1;min-height:0;overflow:hidden}
      .cp10-left{border-right:1px solid #e2e8f0;padding:10px;overflow:auto;display:flex;flex-direction:column;gap:6px;background:#f8fafc}
      .cp10-right{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:10px}
      .cp10-card{border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;background:#fff;cursor:pointer;display:flex;flex-direction:column;gap:5px;text-align:left}
      .cp10-card:hover,.cp10-card.on{border-color:#2563eb;box-shadow:0 2px 10px rgba(37,99,235,.15)}
      .cp10-bar{display:grid;grid-template-columns:repeat(10,1fr);height:14px;border-radius:4px;overflow:hidden;border:1px solid rgba(15,23,42,.18)}
      .cp10-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
      .cp10-slot{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid #e2e8f0;border-radius:7px;background:#f8fafc;cursor:pointer;transition:border-color .12s,background .12s}
      .cp10-slot:hover,.cp10-slot.active{border-color:#2563eb;background:#eff6ff;box-shadow:0 0 0 2px rgba(37,99,235,.16)}
      .cp10-hl{outline:2.5px dashed #2563eb !important;outline-offset:2px !important;box-shadow:0 0 0 4px rgba(37,99,235,.22) !important}
      .cp10-chip{width:28px;height:28px;border-radius:6px;border:1px solid rgba(15,23,42,.25);flex:none}
      .cp10-btn{font:11.5px system-ui;padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;color:#1e293b;font-weight:600}
      .cp10-btn.pri{background:#2563eb;color:#fff;border-color:#1d4ed8}
    `;
    document.head.appendChild(s);
  }

  function open(opts) {
    ensureStyle();
    const o = opts && typeof opts === 'object' ? opts : {};
    const base = PRESETS[0];
    let cur = {
      name: (o.palette && o.palette.name) || base.name,
      primaryFont: (o.palette && o.palette.primaryFont) || base.primaryFont,
      secondaryFont: (o.palette && o.palette.secondaryFont) || base.secondaryFont,
      colors: Object.assign({}, base.colors, (o.palette && o.palette.colors) || {}),
    };
    let curQ = '';
    let activeSlotKey = null;
    let liveOnPage = typeof o.onPreview === 'function';

    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'cp10-ov';
      ov.innerHTML = `
        <div class="cp10-box" role="dialog" aria-label="Craft 10-Color Palette & Font Studio">
          <div class="cp10-hd">
            <b>🎨 10-Color Semantic Palette &amp; Dual-Font Studio</b>
            <button type="button" class="cp10-btn" data-step="-1" title="Previous Palette (Left Arrow)">◀ Prev</button>
            <button type="button" class="cp10-btn" data-step="1" title="Next Palette (Right Arrow)">Next ▶</button>
            ${typeof o.onPreview === 'function' ? '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:#0f766e;font-weight:700;cursor:pointer"><input type="checkbox" class="cp10-live" checked> Live on Page</label>' : ''}
            <button type="button" class="cp10-btn" data-act="save">💾 Save</button>
            <button type="button" class="cp10-btn pri" data-act="apply">✦ Apply to Page</button>
            <button type="button" class="cp10-btn" data-act="close">✕ Close</button>
          </div>
          <div class="cp10-body">
            <div class="cp10-left">
              <div style="display:flex;gap:4px">
                <input type="search" class="cp10-q" placeholder="Search palettes…" style="flex:1;padding:4px 7px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:12px">
                <button type="button" class="cp10-btn pri cp10-go">▶ Go</button>
              </div>
              <div class="cp10-list" style="display:flex;flex-direction:column;gap:6px"></div>
            </div>
            <div class="cp10-right">
              <div class="cp10-bar cp10-livebar" style="height:22px"></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f8fafc;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px">
                <label style="display:flex;flex-direction:column;gap:3px;font-size:11.5px;font-weight:700;color:#334155">
                  Primary Display Font (Headings)
                  <div style="display:flex;gap:4px">
                    <select class="cp10-f1" style="flex:1;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit"></select>
                    <button type="button" class="cp10-btn" data-vf="1" title="Pick from 208,500+ Font Vault">🔤</button>
                  </div>
                </label>
                <label style="display:flex;flex-direction:column;gap:3px;font-size:11.5px;font-weight:700;color:#334155">
                  Secondary Body Font (Copy &amp; Tables)
                  <div style="display:flex;gap:4px">
                    <select class="cp10-f2" style="flex:1;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit"></select>
                    <button type="button" class="cp10-btn" data-vf="2" title="Pick from 208,500+ Font Vault">🔤</button>
                  </div>
                </label>
              </div>
              <div class="cp10-slots"></div>
              <div class="cp10-preview" style="border-radius:8px;padding:12px 14px;border:2px solid #cbd5e1"></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(ov);
      const listEl = ov.querySelector('.cp10-list');
      const liveBar = ov.querySelector('.cp10-livebar');
      const slotsEl = ov.querySelector('.cp10-slots');
      const prevEl = ov.querySelector('.cp10-preview');
      const f1Sel = ov.querySelector('.cp10-f1');
      const f2Sel = ov.querySelector('.cp10-f2');

      function getAllFontGroups() {
        if (window.CraftFonts && typeof window.CraftFonts.groups === 'function') {
          return window.CraftFonts.groups();
        }
        const g = new Map();
        if (Array.isArray(window.CRAFT_FONTS) && window.CRAFT_FONTS.length) {
          window.CRAFT_FONTS.forEach(([f, grp]) => {
            const k = grp || 'Fonts';
            if (!g.has(k)) g.set(k, []);
            g.get(k).push(f);
          });
        }
        g.set('Classic System', FONT_CHOICES);
        return [...g.entries()];
      }

      function fillFontSelect(sel, val) {
        const groups = getAllFontGroups();
        let found = false;
        let html = '';
        for (const [grp, list] of groups) {
          html += `<optgroup label="${grp}">`;
          for (const f of list) {
            if (f === val) found = true;
            html += `<option value="${f}"${f === val ? ' selected' : ''}>${f}</option>`;
          }
          html += '</optgroup>';
        }
        if (!found && val) {
          html = `<optgroup label="Selected / Vault"><option value="${val}" selected>${val}</option></optgroup>` + html;
        }
        sel.innerHTML = html;
      }

      function ensureFontLoaded(f) {
        if (!f) return;
        if (window.CraftFonts && typeof window.CraftFonts.load === 'function') {
          window.CraftFonts.load(f).then(() => { try { renderRight(); } catch (e) {} });
        } else if (window.PC && typeof window.PC.loadFonts === 'function') {
          window.PC.loadFonts([f]);
        }
      }

      function firePreview() {
        if (liveOnPage && typeof o.onPreview === 'function') {
          try { o.onPreview(JSON.parse(JSON.stringify(cur))); } catch (e) {}
        }
      }

      function renderRight() {
        liveBar.innerHTML = ROLES.map((r) => `<div data-bar-slot="${r.key}" style="background:${cur.colors[r.key]};cursor:pointer" title="${r.num}. ${r.name} → ${r.usedIn}"></div>`).join('');
        fillFontSelect(f1Sel, cur.primaryFont);
        fillFontSelect(f2Sel, cur.secondaryFont);
        slotsEl.innerHTML = '';
        for (const r of ROLES) {
          const d = document.createElement('div');
          d.className = 'cp10-slot' + (activeSlotKey === r.key ? ' active' : '');
          d.dataset.slotKey = r.key;
          d.title = `${r.num}. ${r.name} — Used in: ${r.usedIn}`;
          d.innerHTML = `<div class="cp10-chip" style="background:${cur.colors[r.key]}"></div><div style="min-width:0;flex:1"><div style="font-weight:700;font-size:11.5px;color:#0f172a;display:flex;justify-content:space-between"><span>${r.num}. ${r.name}</span><code style="font-size:9.5px;color:#64748b">${cur.colors[r.key]}</code></div><div style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Used in: ${r.usedIn}</div></div>`;
          d.addEventListener('mouseenter', () => { activeSlotKey = r.key; updatePreviewHighlight(); });
          d.addEventListener('mouseleave', () => { activeSlotKey = null; updatePreviewHighlight(); });
          d.addEventListener('click', () => {
            activeSlotKey = r.key;
            updatePreviewHighlight();
            if (window.CraftColorTool && typeof window.CraftColorTool.open === 'function') {
              window.CraftColorTool.open({
                value: cur.colors[r.key],
                onChange: (col) => { if (col && col.hex) { cur.colors[r.key] = col.hex; renderRight(); firePreview(); } }
              }).then((picked) => { if (picked && picked.hex) { cur.colors[r.key] = picked.hex; renderRight(); firePreview(); } });
            }
          });
          slotsEl.appendChild(d);
        }
        const c = cur.colors;
        const hl = (k) => (activeSlotKey === k ? ' cp10-hl' : '');
        const activeRole = ROLES.find((x) => x.key === activeSlotKey);
        prevEl.style.background = c.paper;
        prevEl.style.borderColor = c.border;
        prevEl.className = 'cp10-preview' + hl('paper') + hl('border');
        prevEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <span class="${hl('primary').trim()}" style="font-size:10px;font-weight:700;letter-spacing:1.6px;color:${c.primary};font-family:${cur.secondaryFont},sans-serif;padding:1px 3px;border-radius:3px">6 · KICKER (ACCENT 1)</span>
            <span style="font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:#eff6ff;color:#1e3a8a;border:1px solid #bfdbfe">${activeRole ? `Highlighting #${activeRole.num} ${activeRole.name}: ${activeRole.usedIn}` : 'Hover any slot #1–#10 to inspect its template home'}</span>
          </div>
          <div class="${hl('heading').trim()}" style="font-size:21px;font-weight:700;color:${c.heading};font-family:${cur.primaryFont},serif;margin:2px 0;padding:1px 3px;border-radius:3px">3 · Primary Headline (${cur.primaryFont})</div>
          <div class="${hl('secondary').trim()}" style="font-size:12px;font-style:italic;color:${c.secondary};font-family:${cur.secondaryFont},serif;margin-bottom:6px;padding:1px 3px;border-radius:3px;border-bottom:1.5px solid ${c.secondary}">7 · Secondary Trim Subtitle &amp; Divider Rule (${cur.secondaryFont})</div>
          <div class="${hl('surface').trim()}${hl('border')}" style="background:${c.surface};border:1.5px solid ${c.border};border-radius:6px;padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span class="${hl('body').trim()}" style="color:${c.body};font-size:11.5px;font-family:${cur.secondaryFont},sans-serif;padding:1px 3px;border-radius:3px">2 · Sub-Background Card &amp; 4 · Foreground Body Copy</span>
            <span class="${hl('highlight').trim()}${hl('badgeInk')}" style="background:${c.highlight};color:${c.badgeInk};padding:3px 9px;border-radius:999px;font-weight:700;font-size:10.5px;white-space:nowrap">8 · Seal / 10 · Badge Ink</span>
          </div>
          <div class="${hl('muted').trim()}" style="margin-top:6px;font-size:10px;color:${c.muted};padding:1px 3px;border-radius:3px">5 · Muted Caption, Dates &amp; Footer · 9 · Border Frame · 1 · Main Background</div>
        `;
      }

      function updatePreviewHighlight() {
        slotsEl.querySelectorAll('.cp10-slot').forEach((el) => el.classList.toggle('active', el.dataset.slotKey === activeSlotKey));
        renderRight();
      }

      function renderLeft() {
        const q = curQ.toLowerCase();
        const all = loadCustom().map((x) => Object.assign({ isCustom: true }, x)).concat(PRESETS);
        listEl.innerHTML = '';
        all.filter((p) => !q || (p.name + ' ' + p.primaryFont + ' ' + p.secondaryFont).toLowerCase().includes(q)).forEach((p) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'cp10-card' + (cur.name === p.name ? ' on' : '');
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
              <b style="font-size:12px;color:#0f172a">${p.isCustom ? '★ ' : ''}${p.name}</b>
              <span style="font-size:9.5px;color:#64748b">${p.primaryFont.split(' ')[0]} / ${p.secondaryFont.split(' ')[0]}</span>
            </div>
            <div class="cp10-bar">${ROLES.map((r) => `<div style="background:${p.colors[r.key] || '#94a3b8'}"></div>`).join('')}</div>
          `;
          card.addEventListener('click', () => {
            cur = { name: p.name, primaryFont: p.primaryFont, secondaryFont: p.secondaryFont, colors: Object.assign({}, p.colors) };
            ensureFontLoaded(cur.primaryFont);
            ensureFontLoaded(cur.secondaryFont);
            renderLeft(); renderRight(); firePreview();
          });
          listEl.appendChild(card);
        });
      }

      function stepPalette(dir) {
        const all = loadCustom().concat(PRESETS);
        if (!all.length) return;
        const idx = all.findIndex((p) => p.name === cur.name);
        const next = all[(idx < 0 ? 0 : (idx + dir + all.length) % all.length)];
        cur = { name: next.name, primaryFont: next.primaryFont, secondaryFont: next.secondaryFont, colors: Object.assign({}, next.colors) };
        ensureFontLoaded(cur.primaryFont);
        ensureFontLoaded(cur.secondaryFont);
        renderLeft(); renderRight(); firePreview();
      }

      function close(val) {
        document.removeEventListener('keydown', onKey);
        ov.remove();
        if (!val && typeof o.onCancel === 'function') { try { o.onCancel(); } catch (e) {} }
        resolve(val || null);
      }
      function onKey(e) {
        if (e.key === 'Escape') close(null);
        else if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepPalette(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepPalette(-1); }
      }
      document.addEventListener('keydown', onKey);

      const liveChk = ov.querySelector('.cp10-live');
      if (liveChk) liveChk.addEventListener('change', () => { liveOnPage = liveChk.checked; if (liveOnPage) firePreview(); });

      f1Sel.addEventListener('change', () => { cur.primaryFont = f1Sel.value; ensureFontLoaded(cur.primaryFont); renderRight(); firePreview(); });
      f2Sel.addEventListener('change', () => { cur.secondaryFont = f2Sel.value; ensureFontLoaded(cur.secondaryFont); renderRight(); firePreview(); });
      ov.querySelectorAll('[data-vf]').forEach((b) => {
        b.addEventListener('click', () => {
          if (!window.CraftFontPicker) return;
          window.CraftFontPicker.open({
            onPick: (f) => {
              if (!f) return;
              const fam = window.CraftFontPicker.injectFontFace ? window.CraftFontPicker.injectFontFace(f) : (f.cssFamily || f.name);
              const label = f.name || fam;
              if (b.dataset.vf === '1') cur.primaryFont = label; else cur.secondaryFont = label;
              ensureFontLoaded(label);
              renderRight();
            }
          });
        });
      });

      const qInp = ov.querySelector('.cp10-q');
      const runGo = () => { curQ = (qInp.value || '').trim(); renderLeft(); };
      qInp.addEventListener('input', runGo);
      qInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runGo(); } });
      ov.querySelector('.cp10-go').addEventListener('click', runGo);

      ov.addEventListener('click', (e) => {
        const stBtn = e.target.closest('[data-step]');
        if (stBtn) { stepPalette(Number(stBtn.dataset.step) || 1); return; }
        if (e.target === ov || e.target.closest('[data-act="close"]')) close(null);
        else if (e.target.closest('[data-act="save"]')) {
          const nm = window.prompt('Save custom 10-color palette as:', cur.name + ' Custom');
          if (!nm || !nm.trim()) return;
          const arr = loadCustom();
          arr.unshift({ id: 'cp10_' + Date.now().toString(36), name: nm.trim(), primaryFont: cur.primaryFont, secondaryFont: cur.secondaryFont, colors: Object.assign({}, cur.colors) });
          saveCustom(arr);
          cur.name = nm.trim();
          renderLeft();
        } else if (e.target.closest('[data-act="apply"]')) {
          const out = JSON.parse(JSON.stringify(cur));
          if (typeof o.onApply === 'function') o.onApply(out);
          close(out);
        }
      });

      renderLeft();
      renderRight();
    });
  }

  window.CraftPalette10 = { ROLES, PRESETS, FONT_CHOICES, loadCustom, saveCustom, build10FromSimple, open };
})();
