/* 🔗 Universal ABDFG Craft Suite Bar Plugin (craft-abdg-bar.js)
 * Docks Vault Fonts (CraftFontPicker), Design Kit (Borders, Table/Sheet Backgrounds,
 * BrushStudio Clipart), and Craft Suite Hub (CraftBus) directly onto the top Craft bar
 * (#chbar) of WordCraft, GridCraft, DeckCraft, PdfCraft, and any ArtCraft host-bar app!
 *
 * Uses window.CraftInserts.picture(blob, opts) when available to insert 300 DPI crisp
 * vector artwork straight into the app's document/sheet, or copies SVG/PNG to clipboard.
 * 100% offline. */
(function () {
  'use strict';
  if (window.CraftABDGBar) return;

  const PLUG = '../pluginscraft/include/';
  const loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => res();
      s.onerror = () => rej(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  async function ensurePlugins() {
    await Promise.all([
      window.CraftMedia ? Promise.resolve() : loadScript(PLUG + 'craft-colors.js?v=1').catch(() => {}),
      window.CraftColorTool ? Promise.resolve() : loadScript(PLUG + 'craft-color-tool.js?v=1').catch(() => {}),
      window.FontCraftBrushStudio ? Promise.resolve() : loadScript('../fontcraft/js/brushstudio.js?v=3').catch(() => {}),
      window.CraftBus ? Promise.resolve() : loadScript(PLUG + 'craft-suite-bus.js?v=3').catch(() => {}),
      window.CraftFontPicker ? Promise.resolve() : loadScript(PLUG + 'craft-font-picker.js?v=3').catch(() => {}),
      window.CraftPalette10 ? Promise.resolve() : loadScript(PLUG + 'craft-palette10.js?v=3').catch(() => {}),
      window.CraftArtFoundry ? Promise.resolve() : loadScript(PLUG + 'craft-art-foundry.js?v=2').catch(() => {}),
      window.CraftDesignKit ? Promise.resolve() : loadScript(PLUG + 'craft-design-kit.js?v=7').catch(() => {})
    ]);
  }

  function say(msg) {
    const el = document.getElementById('chb-msg');
    if (el) { el.textContent = msg; el.classList.remove('bad'); }
    if (window.CraftTrace) window.CraftTrace('ABDFG', msg);
  }

  function svgToPngBlob(svgText, dpi) {
    return new Promise((resolve) => {
      const mult = Math.max(1.5, Math.min(8, (Number(dpi) || 300) / 96));
      const mW = /\bwidth="([\d.]+)(?:px)?"/i.exec(svgText);
      const mH = /\bheight="([\d.]+)(?:px)?"/i.exec(svgText);
      const w0 = mW ? (parseFloat(mW[1]) || 480) : 480;
      const h0 = mH ? (parseFloat(mH[1]) || 240) : 240;
      const w = Math.round(w0 * mult), h = Math.round(h0 * mult);
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          c.toBlob((blob) => resolve(blob || new Blob([svgText], { type: 'image/svg+xml' })), 'image/png');
        } catch (e) {
          resolve(new Blob([svgText], { type: 'image/svg+xml' }));
        }
      };
      img.onerror = () => resolve(new Blob([svgText], { type: 'image/svg+xml' }));
      img.src = url;
    });
  }

  async function placeSvgInHostApp(svgText, opts) {
    const o = opts || {};
    const title = o.title || 'Craft Artwork';
    const blob = await svgToPngBlob(svgText, o.dpi || 300);
    if (window.CraftInserts && typeof window.CraftInserts.picture === 'function') {
      try {
        await window.CraftInserts.picture(blob, {
          name: title + '.png',
          behind: o.mode === 'behind' || o.mode === 'back',
          fullPage: !!o.fullPage
        });
        say('Inserted "' + title + '" (' + (o.dpi || 300) + ' DPI) via CraftInserts!');
        return true;
      } catch (e) { /* fall through to clipboard */ }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(svgText).catch(() => {});
    }
    say('Copied "' + title + '" SVG to clipboard (Ctrl+V to paste)!');
    return true;
  }

  function mountBar() {
    const chbar = document.getElementById('chbar');
    if (!chbar || document.getElementById('chb-abdg-vfonts')) return;

    if (!document.getElementById('chb-abdg-ico-style')) {
      const st = document.createElement('style');
      st.id = 'chb-abdg-ico-style';
      st.textContent = `
        #chbar button.chb-abdg-btn {
          display: inline-flex; align-items: center; gap: 5px;
          vertical-align: middle; line-height: 1.2;
        }
        #chbar button.chb-abdg-btn svg {
          width: 13px; height: 13px; flex-shrink: 0; stroke: currentColor;
          fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
        }
        #chbar button.chb-abdg-btn .chb-cnt {
          display: inline-flex; align-items: center; justify-content: center;
          min-width: 16px; height: 15px; padding: 0 4px; border-radius: 999px;
          font-size: 9.5px; font-weight: 700;
          background: rgba(13,148,136,0.22); color: inherit;
        }
      `;
      document.head.appendChild(st);
    }

    const ICO = {
      fonts: '<svg viewBox="0 0 16 16"><path d="M3 13L7 3h2l4 10"/><path d="M4.6 9.5h6.8"/></svg>',
      kit: '<svg viewBox="0 0 16 16"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.8"/><rect x="4.8" y="4.8" width="6.4" height="6.4" rx="0.8"/></svg>',
      pal: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><circle cx="6" cy="6.2" r="1" fill="currentColor" stroke="none"/><circle cx="9.8" cy="5.8" r="1" fill="currentColor" stroke="none"/><circle cx="10.8" cy="9.2" r="1" fill="currentColor" stroke="none"/><circle cx="6.2" cy="10" r="1" fill="currentColor" stroke="none"/></svg>',
      hub: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.2"/><circle cx="3" cy="4" r="1.4"/><circle cx="13" cy="4" r="1.4"/><circle cx="8" cy="13.5" r="1.4"/><path d="M4.2 5l2.2 1.7M11.8 5L9.6 6.7M8 10.2v1.9"/></svg>'
    };

    const mkBtn = (id, ico, label, title, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.className = 'chb-abdg-btn';
      b.innerHTML = `${ico}<span>${label}</span>`;
      b.title = title;
      b.addEventListener('click', onClick);
      return b;
    };

    const busCount = () => {
      try {
        const arr = JSON.parse(localStorage.getItem('craft-suite-bus-v1') || '[]');
        return Array.isArray(arr) ? arr.length : 0;
      } catch (e) { return 0; }
    };

    const bFonts = mkBtn('chb-abdg-vfonts', ICO.fonts, 'Vault Fonts', 'Browse 208,500+ NAS Font Vault & 18 AI-Built Fonts (CraftFontPicker)', async () => {
      await ensurePlugins();
      if (!window.CraftFontPicker) return say('CraftFontPicker unavailable');
      window.CraftFontPicker.open({
        onPick: (font) => {
          if (!font) return;
          window.CraftFontPicker.injectFontFace(font);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(font.name).catch(() => {});
          }
          say('Selected Vault Font "' + font.name + '" (loaded & copied name)!');
        }
      });
    });

    const bKit = mkBtn('chb-abdg-dkit', ICO.kit, 'Design Kit', 'Insert Enhanced Borders, Table/Sheet Backgrounds, Fine Print & Guilloché Art (150–2400 DPI)', async () => {
      await ensurePlugins();
      if (!window.CraftDesignKit) return say('CraftDesignKit unavailable');
      const isGrid = /gridcraft/i.test(document.title);
      window.CraftDesignKit.open({
        tab: isGrid ? 'background' : 'border',
        showPlacement: true,
        onInsert: (item, place) => {
          if (!item || !item.svg) return;
          const p = place || {};
          placeSvgInHostApp(item.svg, {
            title: item.title,
            dpi: Number(p.dpi) || 300,
            fullPage: item.kind === 'border' || item.kind === 'background',
            mode: p.mode || (item.kind === 'background' ? 'back' : 'free')
          });
        }
      });
    });

    const bPal = mkBtn('chb-abdg-pal10', ICO.pal, '10-Color Palettes', 'Open Unified 10-Color Semantic Palette & Dual-Font Studio (synced across all Craft apps)', async () => {
      await ensurePlugins();
      if (!window.CraftPalette10) return say('CraftPalette10 unavailable');
      window.CraftPalette10.open({
        onApply: (pal) => {
          if (!pal) return;
          if (navigator.clipboard && navigator.clipboard.writeText && pal.colors) {
            navigator.clipboard.writeText(Object.values(pal.colors).join(', ')).catch(() => {});
          }
          say('Active 10-Color Palette set to "' + pal.name + '" (synced across Craft Suite)!');
        }
      });
    });

    const bHub = mkBtn('chb-abdg-hub', ICO.hub, `Craft Hub <span class="chb-cnt">${busCount()}</span>`, 'Open Craft Suite Shared Asset Hub (CraftFX, FontCraft, Design Kit)', async () => {
      await ensurePlugins();
      if (!window.CraftBus) return say('CraftBus unavailable');
      window.CraftBus.openHub({
        filter: 'all',
        showPlacement: true,
        sizePct: 38,
        dpi: 300,
        mode: 'free',
        onUse: (it, place) => {
          if (!it) return;
          if (it.svg) {
            placeSvgInHostApp(it.svg, Object.assign({ title: it.title }, place || {}));
          } else if (it.kind === 'font' && window.CraftFontPicker) {
            window.CraftFontPicker.injectFontFace(it);
            say('Loaded shared font "' + it.title + '" from Craft Hub!');
          }
        }
      });
    });

    const msgEl = document.getElementById('chb-msg');
    if (msgEl) {
      chbar.insertBefore(bFonts, msgEl);
      chbar.insertBefore(bKit, msgEl);
      chbar.insertBefore(bPal, msgEl);
      chbar.insertBefore(bHub, msgEl);
    } else {
      chbar.append(bFonts, bKit, bPal, bHub);
    }

    const refresh = () => {
      const cnt = bHub.querySelector('.chb-cnt');
      if (cnt) cnt.textContent = String(busCount());
    };
    window.addEventListener('storage', (e) => { if (e.key === 'craft-suite-bus-v1') refresh(); });
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('craft-suite-bus');
        bc.onmessage = refresh;
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBar);
  else mountBar();
  setTimeout(mountBar, 500);

  window.CraftABDGBar = { mountBar, ensurePlugins, placeSvgInHostApp };
})();
