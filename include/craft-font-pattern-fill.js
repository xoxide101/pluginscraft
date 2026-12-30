/* craft-font-pattern-fill.js — Shared Craft Suite Font Pattern & Square Overlay Studio
 * Draw custom repeatable font fill patterns with a full Pen Tool Kit + 9-Point Square Overlay Effects
 * (corners, edges, center) and apply directly to live fonts in PressCraft or any Craft app.
 * 100% offline-capable, zero external dependencies. */
(function () {
  'use strict';
  if (window.CraftFontPatternFill) return;

  const STORE_KEY = 'craft_drawn_font_patterns_v1';
  const TILE_SIZE = 240;

  const ANCHORS = [
    { id: 'tl', label: 'Top-Left',      short: '↖', ax: 0,   ay: 0   },
    { id: 'tc', label: 'Top-Center',    short: '↑', ax: 0.5, ay: 0   },
    { id: 'tr', label: 'Top-Right',     short: '↗', ax: 1,   ay: 0   },
    { id: 'ml', label: 'Middle-Left',   short: '←', ax: 0,   ay: 0.5 },
    { id: 'mc', label: 'Center',        short: '●', ax: 0.5, ay: 0.5 },
    { id: 'mr', label: 'Middle-Right',  short: '→', ax: 1,   ay: 0.5 },
    { id: 'bl', label: 'Bottom-Left',   short: '↙', ax: 0,   ay: 1   },
    { id: 'bc', label: 'Bottom-Center', short: '↓', ax: 0.5, ay: 1   },
    { id: 'br', label: 'Bottom-Right',  short: '↘', ax: 1,   ay: 1   },
  ];

  const EFFECTS = [
    { id: 'corner-glow', name: 'Anchor Glow' },
    { id: 'sheen',       name: 'Directional Sheen' },
    { id: 'spotlight',   name: 'Radial Spotlight' },
    { id: 'edge-shadow', name: 'Anchor Shadow / Vignette' },
    { id: 'split',       name: 'Diagonal / Edge Split' },
    { id: 'halftone',    name: 'Halftone Dot Fade' },
    { id: 'duotone',     name: 'Duotone Wash' },
    { id: 'none',        name: 'None (Pattern Only)' },
  ];

  const TOOLS = [
    { id: 'pen',    name: 'Pen',    icon: 'M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z' },
    { id: 'brush',  name: 'Brush',  icon: 'M18.4 2.6a2.1 2.1 0 0 1 3 3L11 16l-4 1 1-4Z M7 17c-2 0-3 1.5-3 3.5C5.5 20.5 8 20 8.5 18' },
    { id: 'line',   name: 'Line',   icon: 'M4 20L20 4' },
    { id: 'dots',   name: 'Dots',   icon: 'M6 7h.01M12 12h.01M18 17h.01M17 7h.01M7 17h.01' },
    { id: 'hash',   name: 'Hash',   icon: 'M4 14L14 4M4 20L20 4M10 20L20 10' },
    { id: 'circle', name: 'Ring',   icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z' },
    { id: 'star',   name: 'Star',   icon: 'M12 2l2.9 6.3L22 9.2l-5 4.8 1.2 7L12 17.7 5.8 21 7 14 2 9.2l7.1-.9Z' },
    { id: 'square', name: 'Square', icon: 'M4 4h16v16H4Z' },
    { id: 'spray',  name: 'Spray',  icon: 'M12 12h.01M9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 6h.01M18 12h.01M6 12h.01M12 18h.01' },
    { id: 'move',   name: 'Move',   icon: 'M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3' },
  ];

  const SIDE_TOOLS = [
    { id: 'select', name: 'Select', title: 'Box Select (drag area to constrain Fill, Erase, or Paint)', icon: 'M4 4h4M10 4h4M16 4h4v4M20 10v4M20 16v4h-4M14 20h-4M8 20H4v-4M4 14v-4' },
    { id: 'wand',   name: 'Wand',   title: 'Magic Wand (click any color region to select it)', icon: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5' },
    { id: 'fill',   name: 'Fill',   title: 'Bucket Fill (fills clicked region or active selection)', icon: 'M19 11l-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11ZM5 2l5 5M2 13h15M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z' },
    { id: 'eraser', name: 'Erase',  title: 'Eraser (erases on active layer; constrained if selected)', icon: 'M20 20H7l-4-4a2 2 0 0 1 0-2.8l9.2-9.2a2 2 0 0 1 2.8 0l5.6 5.6a2 2 0 0 1 0 2.8L13 20' },
  ];

  function getPaletteSwatches() {
    const fallback = ['#0f172a', '#077568', '#d97706', '#dc2626', '#2563eb', '#7c3aed', '#059669', '#f59e0b', '#e2e8f0', '#ffffff'];
    try {
      if (window.CraftPalette10 && typeof window.CraftPalette10.loadCustom === 'function') {
        const saved = window.CraftPalette10.loadCustom();
        if (saved && saved.length && saved[0].colors) {
          const cols = Object.values(saved[0].colors).filter((c) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c));
          if (cols.length >= 4) return cols.slice(0, 10);
        }
      }
    } catch (_) { /* ignore */ }
    return fallback;
  }

  function loadSavedPatterns() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function savePatternsList(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 24))); } catch (_) { /* quota */ }
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '#ffffff').replace('#', '').trim();
    let r = 255, g = 255, b = 255;
    if (h.length === 3) {
      r = parseInt(h[0] + h[0], 16); g = parseInt(h[1] + h[1], 16); b = parseInt(h[2] + h[2], 16);
    } else if (h.length >= 6) {
      r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
    }
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
  }

  function getAnchorCoords(anchorId, w, h) {
    const a = ANCHORS.find((x) => x.id === anchorId) || ANCHORS[0];
    return { x: a.ax * w, y: a.ay * h, ax: a.ax, ay: a.ay };
  }

  /* Paint the square overlay effect onto ctx over rect (0, 0, w, h) anchored at cfg.anchor */
  function drawSquareOverlayEffect(ctx, w, h, cfg) {
    const eff = cfg.overlayEffect || 'none';
    const op = Math.max(0, Math.min(1, (Number(cfg.overlayOpacity) || 0) / 100));
    if (eff === 'none' || op <= 0.001) return;

    const spread = Math.max(0.15, Math.min(2.2, (Number(cfg.overlaySpread) || 75) / 100));
    const col = cfg.overlayColor || '#fbbf24';
    const anc = getAnchorCoords(cfg.anchor || 'tl', w, h);
    const diag = Math.hypot(w, h);
    const rad = Math.max(24, diag * 0.55 * spread);

    ctx.save();
    ctx.globalCompositeOperation = cfg.overlayBlend || 'source-over';

    if (eff === 'corner-glow') {
      const g = ctx.createRadialGradient(anc.x, anc.y, 0, anc.x, anc.y, rad);
      g.addColorStop(0, hexToRgba(col, op));
      g.addColorStop(0.5, hexToRgba(col, op * 0.45));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (eff === 'spotlight') {
      const g = ctx.createRadialGradient(anc.x, anc.y, rad * 0.08, anc.x, anc.y, rad);
      g.addColorStop(0, hexToRgba('#ffffff', op * 0.65));
      g.addColorStop(0.45, hexToRgba(col, op * 0.12));
      g.addColorStop(1, hexToRgba(col, op * 0.9));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (eff === 'edge-shadow') {
      const g = ctx.createRadialGradient(anc.x, anc.y, 0, anc.x, anc.y, rad);
      g.addColorStop(0, hexToRgba(col, op * 0.92));
      g.addColorStop(0.55, hexToRgba(col, op * 0.35));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (eff === 'sheen') {
      const oppX = w - anc.x;
      const oppY = h - anc.y;
      const dx = (oppX - anc.x) || w * 0.7;
      const dy = (oppY - anc.y) || h * 0.7;
      const g = ctx.createLinearGradient(anc.x, anc.y, anc.x + dx * spread, anc.y + dy * spread);
      g.addColorStop(0, hexToRgba(col, op * 0.95));
      g.addColorStop(0.32, hexToRgba('#ffffff', op * 0.6));
      g.addColorStop(0.62, hexToRgba(col, op * 0.18));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (eff === 'split') {
      const oppX = w - anc.x;
      const oppY = h - anc.y;
      const dx = (oppX - anc.x) || w;
      const dy = (oppY - anc.y) || h;
      const cut = Math.max(0.12, Math.min(0.88, 0.5 * spread));
      const g = ctx.createLinearGradient(anc.x, anc.y, anc.x + dx, anc.y + dy);
      g.addColorStop(0, hexToRgba(col, op));
      g.addColorStop(Math.max(0, cut - 0.015), hexToRgba(col, op));
      g.addColorStop(Math.min(1, cut + 0.015), hexToRgba(col, 0));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (eff === 'halftone') {
      const step = Math.max(8, Math.round(Math.min(w, h) / 22));
      ctx.fillStyle = hexToRgba(col, op);
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const d = Math.hypot(x - anc.x, y - anc.y) / rad;
          const t = Math.max(0, 1 - d);
          if (t > 0.04) {
            ctx.beginPath();
            ctx.arc(x, y, step * 0.46 * t, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (eff === 'duotone') {
      const oppX = w - anc.x;
      const oppY = h - anc.y;
      const g = ctx.createLinearGradient(anc.x, anc.y, oppX || w, oppY || h);
      g.addColorStop(0, hexToRgba(col, op));
      g.addColorStop(Math.min(1, spread), hexToRgba(col, op * 0.08));
      g.addColorStop(1, hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* Build a composite canvas of size (w x h) filled with the tiled drawn pattern
   * aligned to cfg.anchor + the Square Overlay Effect from cfg.anchor. */
  function buildCompositeCanvas(tileCanvas, w, h, cfg) {
    const cw = Math.max(64, Math.min(2400, Math.round(w || 480)));
    const ch = Math.max(40, Math.min(2400, Math.round(h || 160)));
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const ctx = out.getContext('2d');

    if (!cfg.transparentBase) {
      ctx.fillStyle = cfg.baseColor || '#1e293b';
      ctx.fillRect(0, 0, cw, ch);
    }

    const pat = ctx.createPattern(tileCanvas, 'repeat');
    if (pat) {
      const sc = Math.max(0.2, Math.min(4, (Number(cfg.scale) || 100) / 100));
      const ang = ((Number(cfg.angle) || 0) * Math.PI) / 180;
      const anc = getAnchorCoords(cfg.anchor || 'tl', cw, ch);
      const ox = anc.x + (Number(cfg.offsetX) || 0);
      const oy = anc.y + (Number(cfg.offsetY) || 0);

      ctx.save();
      ctx.translate(ox, oy);
      if (ang) ctx.rotate(ang);
      ctx.scale(sc, sc);
      ctx.fillStyle = pat;
      // Paint a generous bounding rect around the transformed origin so rotated tiles cover 100%
      const pad = Math.ceil((cw + ch) / sc) + TILE_SIZE;
      ctx.fillRect(-pad, -pad, pad * 2, pad * 2);
      ctx.restore();
    }

    drawSquareOverlayEffect(ctx, cw, ch, cfg);
    return out;
  }

  /* Draw one of 8 built-in starter patterns onto the 240x240 drawing canvas */
  function paintStarterPreset(ctx, presetId, swatches) {
    const S = TILE_SIZE;
    const c1 = swatches[1] || '#077568';
    const c2 = swatches[2] || '#d97706';
    const c3 = swatches[3] || '#dc2626';
    const c4 = swatches[4] || '#2563eb';
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (presetId === 'gold-hatch') {
      ctx.strokeStyle = c2;
      ctx.lineWidth = 5;
      for (let i = -S; i < S * 2; i += 24) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      }
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      for (let i = -S + 10; i < S * 2; i += 24) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      }
    } else if (presetId === 'polka') {
      const cols = [c2, c1, c3, '#fde68a', c4];
      const step = 40;
      let idx = 0;
      for (let y = 20; y < S; y += step) {
        for (let x = 20; x < S; x += step) {
          const shift = ((Math.floor(y / step) % 2) * step) / 2;
          ctx.fillStyle = cols[idx++ % cols.length];
          ctx.beginPath();
          ctx.arc((x + shift) % S, y, 9 + (idx % 3) * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (presetId === 'crosshatch') {
      ctx.strokeStyle = c1;
      ctx.lineWidth = 3;
      for (let i = -S; i < S * 2; i += 20) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
      }
    } else if (presetId === 'art-deco') {
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2.5;
      const rStep = 60;
      for (let row = 0; row <= 4; row++) {
        for (let col = -1; col <= 5; col++) {
          const cx = col * rStep + (row % 2 ? rStep / 2 : 0);
          const cy = row * (rStep * 0.75);
          for (let r = 12; r <= 36; r += 10) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    } else if (presetId === 'stripes') {
      const cols = [c1, c2, c4, '#f59e0b'];
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = hexToRgba(cols[i % cols.length], 0.72);
        ctx.fillRect(0, i * 30, S, 18);
      }
    } else if (presetId === 'botanical') {
      ctx.strokeStyle = c1;
      ctx.lineWidth = 2.5;
      for (let y = 30; y < S; y += 60) {
        for (let x = 30; x < S; x += 60) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(((x + y) % 120 === 0 ? 0.5 : -0.5));
          ctx.fillStyle = hexToRgba(c1, 0.85);
          ctx.beginPath(); ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = c2;
          ctx.beginPath(); ctx.arc(16, -8, 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    } else if (presetId === 'marble') {
      ctx.strokeStyle = hexToRgba(c2, 0.78);
      ctx.lineWidth = 3;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        let y = (k * 42) % S;
        ctx.moveTo(0, y);
        for (let x = 20; x <= S; x += 20) {
          y += Math.sin(x * 0.06 + k * 1.4) * 11;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba('#ffffff', 0.45);
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        let y = 18 + k * 56;
        ctx.moveTo(0, y);
        for (let x = 24; x <= S; x += 24) {
          y += Math.cos(x * 0.05 + k) * 9;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (presetId === 'checker') {
      const cell = 30;
      for (let y = 0; y < S; y += cell) {
        for (let x = 0; x < S; x += cell) {
          if (((x / cell) + (y / cell)) % 2 === 0) {
            ctx.fillStyle = hexToRgba(c2, 0.85);
            ctx.fillRect(x, y, cell, cell);
          } else {
            ctx.fillStyle = hexToRgba(c1, 0.45);
            ctx.fillRect(x + 6, y + 6, cell - 12, cell - 12);
          }
        }
      }
    }
    ctx.restore();
  }

  function injectStyles() {
    if (document.getElementById('cfpf-style')) return;
    const st = document.createElement('style');
    st.id = 'cfpf-style';
    st.textContent = `
      .cfpf-back{position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.62);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;font:12px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .cfpf-dlg{width:min(980px,96vw);max-height:92vh;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 24px 60px rgba(15,23,42,.35);display:flex;flex-direction:column;overflow:hidden}
      .cfpf-hdr{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f172a;color:#f8fafc;border-bottom:1px solid #1e293b}
      .cfpf-hdr h3{margin:0;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px}
      .cfpf-hdr .cfpf-sub{font-size:11px;color:#94a3b8;font-weight:500}
      .cfpf-close{margin-left:auto;background:transparent;border:1px solid rgba(255,255,255,.22);color:#fff;width:26px;height:26px;border-radius:6px;cursor:pointer;font-size:15px;line-height:1}
      .cfpf-close:hover{background:rgba(255,255,255,.14)}
      .cfpf-body{display:grid;grid-template-columns:346px 1fr;gap:14px;padding:14px;overflow:auto;flex:1;background:#f8fafc}
      @media(max-width:860px){.cfpf-body{grid-template-columns:1fr}}
      .cfpf-card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px}
      .cfpf-sec-title{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#475569;display:flex;align-items:center;justify-content:space-between}
      .cfpf-tools{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
      .cfpf-tool{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:5px 2px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;color:#334155;cursor:pointer;font-size:10px;font-weight:700}
      .cfpf-layers{display:flex;align-items:center;gap:4px;padding:4px 6px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:7px}
      .cfpf-lbtn{width:26px;height:24px;border:1px solid #94a3b8;border-radius:5px;background:#fff;color:#1e293b;font:800 11px/1 system-ui,sans-serif;cursor:pointer;padding:0;display:inline-flex;align-items:center;justify-content:center}
      .cfpf-lbtn:hover{border-color:#077568;color:#077568}
      .cfpf-lbtn.on{background:#077568;border-color:#077568;color:#fff}
      .cfpf-lbtn.hid{opacity:.42;border-style:dashed;text-decoration:line-through}
      .cfpf-tool svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      .cfpf-tool:hover{border-color:#077568;color:#077568;background:#f0fdfa}
      .cfpf-tool.on{background:#077568;border-color:#077568;color:#fff}
      .cfpf-pad-row{display:flex;align-items:flex-start;justify-content:center;gap:6px}
      .cfpf-side-tools{display:flex;flex-direction:column;gap:4px;width:40px;flex:none}
      .cfpf-side-tools .cfpf-tool{width:40px;padding:5px 2px;font-size:9px}
      .cfpf-side-tools .cfpf-sel-act{height:24px;padding:0;font-size:9px;font-weight:800}
      .cfpf-pad-wrap{position:relative;width:276px;height:276px;padding:18px;box-sizing:border-box;border-radius:9px;border:1.5px dashed #94a3b8;background:#e2e8f0;cursor:crosshair;touch-action:none;user-select:none;flex:none}
      .cfpf-pad-wrap::before{content:'Start outside & draw in';position:absolute;top:2px;left:0;right:0;text-align:center;font-size:9px;font-weight:700;color:#64748b;letter-spacing:.03em;pointer-events:none}
      .cfpf-pad-wrap canvas#cfpf-pad{display:block;width:240px;height:240px;pointer-events:none;border:1.5px solid #475569;box-sizing:border-box;background:repeating-conic-gradient(#e2e8f0 0 25%,#fff 0 50%) 0 0/16px 16px;box-shadow:0 2px 8px rgba(15,23,42,.12)}
      .cfpf-pad-wrap canvas#cfpf-sel-cv{position:absolute;left:18px;top:18px;width:240px;height:240px;pointer-events:none}
      .cfpf-warp-bar{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
      .cfpf-warp-bar .cfpf-btn{height:23px;padding:0 6px;font-size:10px}
      .cfpf-warp-svg{position:absolute;inset:0;width:276px;height:276px;pointer-events:none;display:none}
      .cfpf-warp-svg.on{display:block;pointer-events:auto}
      .cfpf-warp-svg .cfpf-wh{cursor:grab}
      .cfpf-warp-svg .cfpf-wh:active{cursor:grabbing}
      .cfpf-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .cfpf-row label{font-size:11px;font-weight:600;color:#334155;min-width:54px}
      .cfpf-row input[type=range]{flex:1;min-width:70px;accent-color:#077568}
      .cfpf-row select,.cfpf-row input[type=text],.cfpf-row input[type=number]{height:26px;padding:0 6px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;background:#fff;color:#0f172a}
      .cfpf-row input[type=color]{width:28px;height:24px;padding:1px;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;background:#fff}
      .cfpf-swatches{display:flex;gap:4px;flex-wrap:wrap}
      .cfpf-sw{width:19px;height:19px;border-radius:4px;border:1px solid rgba(15,23,42,.25);cursor:pointer;padding:0}
      .cfpf-sw.on{outline:2px solid #077568;outline-offset:1px}
      .cfpf-presets{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
      .cfpf-btn{height:26px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#1e293b;font:600 11px/1 system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}
      .cfpf-btn:hover{border-color:#077568;color:#077568;background:#f0fdfa}
      .cfpf-btn.pri{background:#077568;border-color:#077568;color:#fff}
      .cfpf-btn.pri:hover{background:#0d9488;border-color:#0d9488;color:#fff}
      .cfpf-right{display:flex;flex-direction:column;gap:12px}
      .cfpf-preview-box{position:relative;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff}
      .cfpf-preview-box.dark{background:#0f172a}
      .cfpf-preview-box.checker{background:repeating-conic-gradient(#e2e8f0 0 25%,#f8fafc 0 50%) 0 0/16px 16px}
      .cfpf-preview-box canvas{display:block;width:100%;height:175px}
      .cfpf-overlay-grid{display:grid;grid-template-columns:132px 1fr;gap:12px;align-items:start}
      @media(max-width:600px){.cfpf-overlay-grid{grid-template-columns:1fr}}
      .cfpf-anchor-sq{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;width:124px;height:124px;padding:6px;border-radius:10px;border:2px solid #cbd5e1;background:linear-gradient(135deg,#f8fafc,#e2e8f0);position:relative}
      .cfpf-anc{border:1px solid #94a3b8;border-radius:6px;background:#fff;color:#334155;font-size:13px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .12s}
      .cfpf-anc:hover{border-color:#077568;color:#077568;background:#f0fdfa}
      .cfpf-anc.on{background:#077568;border-color:#077568;color:#fff;box-shadow:0 2px 6px rgba(7,117,104,.35)}
      .cfpf-saved{display:flex;gap:6px;flex-wrap:wrap;max-height:76px;overflow:auto}
      .cfpf-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 6px 3px 3px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;cursor:pointer;font-size:11px;font-weight:600}
      .cfpf-chip img{width:24px;height:24px;border-radius:4px;border:1px solid #cbd5e1;object-fit:cover}
      .cfpf-chip:hover{border-color:#077568;background:#f0fdfa}
      .cfpf-ftr{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 14px;background:#fff;border-top:1px solid #e2e8f0}
      .cfpf-ftr .cfpf-grow{flex:1}
      .cfpf-hud{position:fixed;z-index:2147482900;width:308px;background:#ffffff;border:1px solid #94a3b8;border-radius:10px;box-shadow:0 16px 40px rgba(15,23,42,.28);font:11px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;overflow:hidden}
      .cfpf-hud-hdr{display:flex;align-items:center;gap:6px;padding:7px 10px;background:#0f172a;color:#f8fafc;cursor:move;user-select:none}
      .cfpf-hud-hdr strong{font-size:11.5px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .cfpf-hud-tog{height:22px;padding:0 8px;border-radius:999px;border:1px solid rgba(255,255,255,.28);font:700 10px/1 system-ui,sans-serif;cursor:pointer;background:#334155;color:#cbd5e1}
      .cfpf-hud-tog.on{background:#10b981;border-color:#10b981;color:#fff}
      .cfpf-hud-x{width:22px;height:22px;border-radius:5px;border:1px solid rgba(255,255,255,.22);background:transparent;color:#fff;cursor:pointer;font-size:14px;line-height:1}
      .cfpf-hud-body{padding:9px 10px;display:flex;flex-direction:column;gap:7px;background:#f8fafc}
      .cfpf-hud-top{display:grid;grid-template-columns:86px 1fr;gap:8px;align-items:center}
      .cfpf-hud-sq{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;width:84px;height:84px;padding:4px;border-radius:8px;border:1.5px solid #cbd5e1;background:#e2e8f0}
      .cfpf-hud-sq button{border:1px solid #94a3b8;border-radius:4px;background:#fff;color:#334155;font-size:11px;font-weight:800;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}
      .cfpf-hud-sq button.on{background:#077568;border-color:#077568;color:#fff}
      .cfpf-hud-ftr{display:flex;align-items:center;gap:5px;padding:7px 10px;background:#fff;border-top:1px solid #e2e8f0}
    `;
    document.head.appendChild(st);
  }

  function open(opts) {
    injectStyles();
    const prev = document.getElementById('cfpf-modal');
    if (prev) prev.remove();

    const o = opts || {};
    const init = o.initialState && typeof o.initialState === 'object' ? o.initialState : null;
    const icfg = (init && init.cfg) || {};
    const swatches = getPaletteSwatches();
    const cfg = {
      tool: 'pen',
      penColor: swatches[2] || '#d97706',
      penSize: 8,
      penOpacity: 100,
      baseColor: icfg.baseColor || swatches[0] || '#0f172a',
      transparentBase: !!icfg.transparentBase,
      tileWrap: true,
      symmetry: 'none',
      anchor: icfg.anchor || o.anchor || 'tl',
      overlayEffect: icfg.overlayEffect || o.overlayEffect || 'corner-glow',
      overlayColor: icfg.overlayColor || o.overlayColor || '#fde68a',
      overlayOpacity: icfg.overlayOpacity != null ? icfg.overlayOpacity : (o.overlayOpacity != null ? o.overlayOpacity : 62),
      overlaySpread: icfg.overlaySpread != null ? icfg.overlaySpread : (o.overlaySpread != null ? o.overlaySpread : 85),
      overlayBlend: icfg.overlayBlend || o.overlayBlend || 'screen',
      scale: icfg.scale != null ? icfg.scale : (o.scale != null ? o.scale : 100),
      angle: icfg.angle != null ? icfg.angle : (o.angle != null ? o.angle : 0),
      offsetX: icfg.offsetX != null ? icfg.offsetX : (o.offsetX != null ? o.offsetX : 0),
      offsetY: icfg.offsetY != null ? icfg.offsetY : (o.offsetY != null ? o.offsetY : 0),
      warpQuad: icfg.warpQuad ? JSON.parse(JSON.stringify(icfg.warpQuad)) : {
        tl: [0, 0], tr: [TILE_SIZE, 0], br: [TILE_SIZE, TILE_SIZE], bl: [0, TILE_SIZE],
        bendT: 0, bendR: 0, bendB: 0, bendL: 0,
      },
      sampleText: (o.sampleText || 'Pattern Typography').slice(0, 40),
      fontFamily: o.fontFamily || 'Georgia, serif',
      previewBg: 'light',
      previewOutline: true,
    };

    const back = document.createElement('div');
    back.id = 'cfpf-modal';
    back.className = 'cfpf-back';
    back.innerHTML = `
      <div class="cfpf-dlg" role="dialog" aria-label="Font Pattern & Square Overlay Studio">
        <div class="cfpf-hdr">
          <h3>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><rect x="3" y="3" width="7" height="7" rx="1"/></svg>
            Font Pattern &amp; Square Overlay Studio
            <span class="cfpf-sub">Draw repeatable fills with Pen Kit + 9-Point Corner/Center Overlay Effects</span>
          </h3>
          <button type="button" class="cfpf-close" title="Close">×</button>
        </div>

        <div class="cfpf-body">
          <!-- LEFT: PEN TOOL KIT & TILE DRAWING PAD -->
          <div class="cfpf-card">
            <div class="cfpf-sec-title">
              <span>1 · Pen Tool Kit</span>
              <span style="display:flex;gap:4px">
                <button type="button" class="cfpf-btn" id="cfpf-undo" title="Undo stroke">Undo</button>
                <button type="button" class="cfpf-btn" id="cfpf-clear" title="Clear drawing">Clear</button>
              </span>
            </div>

            <div class="cfpf-tools" id="cfpf-tools">
              ${TOOLS.map((t) => `<button type="button" class="cfpf-tool${t.id === cfg.tool ? ' on' : ''}" data-tool="${t.id}" title="${t.name}"><svg viewBox="0 0 24 24"><path d="${t.icon}"/></svg>${t.name}</button>`).join('')}
            </div>

            <div class="cfpf-layers" id="cfpf-layers" title="Click 1–5 to draw on a layer; right-click or use Hide to toggle visibility">
              <span style="font-size:10px;font-weight:800;color:#475569;text-transform:uppercase">Layer</span>
              ${[1, 2, 3, 4, 5].map((n, idx) => `<button type="button" class="cfpf-lbtn${idx === 0 ? ' on' : ''}" data-layer="${idx}" title="Layer ${n} (Right-click to hide/show)">${n}</button>`).join('')}
              <button type="button" class="cfpf-btn" id="cfpf-lvis" style="margin-left:auto;height:24px;padding:0 6px;font-size:10px" title="Toggle active layer visibility">Show</button>
            </div>

            <div class="cfpf-warp-bar">
              <button type="button" class="cfpf-btn" id="cfpf-warp-tog" title="Drag corners flush to edges or bend edges to shape stripes">Corners / Shape</button>
              <button type="button" class="cfpf-btn" id="cfpf-warp-hw" title="Slight horizontal stripe wave">H-Wave</button>
              <button type="button" class="cfpf-btn" id="cfpf-warp-vw" title="Slight vertical stripe wave">V-Wave</button>
              <button type="button" class="cfpf-btn" id="cfpf-warp-flush" title="Snap all 4 corners flush to tile edges">Flush</button>
              <button type="button" class="cfpf-btn" id="cfpf-warp-rst" title="Reset corners &amp; curves">Reset</button>
            </div>

            <div class="cfpf-pad-row">
              <div class="cfpf-side-tools" id="cfpf-side-tools" title="Selection &amp; Fill Basics">
                ${SIDE_TOOLS.map((t) => `<button type="button" class="cfpf-tool${t.id === cfg.tool ? ' on' : ''}" data-tool="${t.id}" title="${t.title}"><svg viewBox="0 0 24 24"><path d="${t.icon}"/></svg>${t.name}</button>`).join('')}
                <button type="button" class="cfpf-btn cfpf-sel-act" id="cfpf-del-sel" title="Erase pixels inside selection" disabled>Del</button>
                <button type="button" class="cfpf-btn cfpf-sel-act" id="cfpf-desel" title="Clear selection (Esc)" disabled>None</button>
              </div>
              <div class="cfpf-pad-wrap" id="cfpf-pad-wrap" title="Click inside or in the outer margin to draw into the tile">
                <canvas id="cfpf-pad" width="${TILE_SIZE}" height="${TILE_SIZE}"></canvas>
                <canvas id="cfpf-sel-cv" width="${TILE_SIZE}" height="${TILE_SIZE}"></canvas>
                <svg id="cfpf-warp-svg" class="cfpf-warp-svg" viewBox="0 0 276 276"></svg>
              </div>
            </div>

            <div class="cfpf-row">
              <label>Pen</label>
              <input type="color" id="cfpf-pen-col" value="${cfg.penColor}">
              <button type="button" class="cfpf-btn" id="cfpf-color-plugin" style="height:24px;padding:0 6px;font-size:10px" title="Open Craft Color Plugin (Wheel, Harmonies, Art Media, CMYK, Eyedropper)">Color Tool</button>
              <input type="range" id="cfpf-pen-sz" min="1" max="36" value="${cfg.penSize}" title="Pen Size">
              <span id="cfpf-pen-sz-o" style="min-width:26px;font-size:10px;font-weight:700">${cfg.penSize}px</span>
            </div>

            <div class="cfpf-swatches" id="cfpf-swatches" title="Palette Swatches">
              ${swatches.map((c, i) => `<button type="button" class="cfpf-sw${c === cfg.penColor ? ' on' : ''}" data-col="${c}" style="background:${c}" title="${c}"></button>`).join('')}
            </div>

            <div class="cfpf-row">
              <label>Base</label>
              <input type="color" id="cfpf-base-col" value="${cfg.baseColor}">
              <label style="min-width:auto;display:inline-flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="cfpf-base-tr"> Clear BG</label>
              <label style="min-width:auto;display:inline-flex;align-items:center;gap:4px;cursor:pointer;margin-left:auto"><input type="checkbox" id="cfpf-wrap" checked> Seamless</label>
            </div>

            <div class="cfpf-row">
              <label>Symmetry</label>
              <select id="cfpf-sym" style="flex:1">
                <option value="none">Off</option>
                <option value="x">Mirror Left / Right</option>
                <option value="y">Mirror Top / Bottom</option>
                <option value="quad">4-Way Quad Kaleidoscope</option>
              </select>
            </div>

            <div class="cfpf-sec-title" style="margin-top:2px"><span>Starter Patterns (Draw Over Anytime)</span></div>
            <div class="cfpf-presets">
              <button type="button" class="cfpf-btn" data-pre="blank" title="Start with a blank canvas on the active layer">Blank</button>
              <button type="button" class="cfpf-btn" data-pre="gold-hatch">Hatch</button>
              <button type="button" class="cfpf-btn" data-pre="polka">Dots</button>
              <button type="button" class="cfpf-btn" data-pre="crosshatch">Cross</button>
              <button type="button" class="cfpf-btn" data-pre="art-deco">Deco</button>
              <button type="button" class="cfpf-btn" data-pre="stripes">Stripes</button>
              <button type="button" class="cfpf-btn" data-pre="botanical">Leaves</button>
              <button type="button" class="cfpf-btn" data-pre="marble">Marble</button>
              <button type="button" class="cfpf-btn" data-pre="checker">Grid</button>
            </div>
          </div>

          <!-- RIGHT: LIVE FONT PREVIEW + 9-POINT SQUARE OVERLAY + SAVED -->
          <div class="cfpf-right">
            <div class="cfpf-card">
              <div class="cfpf-sec-title">
                <span>2 · Live Font Preview</span>
                <span style="display:flex;gap:4px;align-items:center">
                  <input type="text" id="cfpf-sample" value="${cfg.sampleText.replace(/"/g, '&quot;')}" style="width:185px;height:24px;padding:0 6px;border:1px solid #cbd5e1;border-radius:5px;font-size:11px" placeholder="Preview text...">
                  <button type="button" class="cfpf-btn" id="cfpf-bg-tog" title="Switch preview backdrop">Light / Dark</button>
                </span>
              </div>
              <div class="cfpf-preview-box" id="cfpf-preview-box">
                <canvas id="cfpf-preview" width="640" height="175"></canvas>
              </div>
            </div>

            <div class="cfpf-card">
              <div class="cfpf-sec-title">
                <span>3 · Square Overlay Alignment &amp; Effect</span>
                <span id="cfpf-anc-lbl" style="color:#077568;font-weight:700">Anchor: Top-Left</span>
              </div>
              <div class="cfpf-overlay-grid">
                <div>
                  <div class="cfpf-anchor-sq" id="cfpf-anchor-sq" title="Click any corner, edge, or center to align the square overlay &amp; pattern">
                    ${ANCHORS.map((a) => `<button type="button" class="cfpf-anc${a.id === cfg.anchor ? ' on' : ''}" data-anc="${a.id}" title="${a.label}">${a.short}</button>`).join('')}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:7px">
                  <div class="cfpf-row">
                    <label>Effect</label>
                    <select id="cfpf-eff" style="flex:1">
                      ${EFFECTS.map((e) => `<option value="${e.id}"${e.id === cfg.overlayEffect ? ' selected' : ''}>${e.name}</option>`).join('')}
                    </select>
                    <input type="color" id="cfpf-ov-col" value="${cfg.overlayColor}" title="Overlay Effect Color">
                  </div>
                  <div class="cfpf-row">
                    <label>Strength</label>
                    <input type="range" id="cfpf-ov-op" min="0" max="100" value="${cfg.overlayOpacity}">
                    <span id="cfpf-ov-op-o" style="min-width:30px;font-size:10px;font-weight:700">${cfg.overlayOpacity}%</span>
                    <label style="min-width:44px">Spread</label>
                    <input type="range" id="cfpf-ov-sp" min="20" max="160" value="${cfg.overlaySpread}">
                    <span id="cfpf-ov-sp-o" style="min-width:30px;font-size:10px;font-weight:700">${cfg.overlaySpread}%</span>
                  </div>
                  <div class="cfpf-row">
                    <label>Blend</label>
                    <select id="cfpf-ov-blend" style="width:110px">
                      <option value="screen" selected>Screen (Glow)</option>
                      <option value="source-over">Normal</option>
                      <option value="overlay">Overlay</option>
                      <option value="multiply">Multiply</option>
                      <option value="color-dodge">Color Dodge</option>
                    </select>
                    <label style="min-width:38px">Scale</label>
                    <input type="range" id="cfpf-scale" min="25" max="300" value="${cfg.scale}">
                    <span id="cfpf-scale-o" style="min-width:34px;font-size:10px;font-weight:700">${cfg.scale}%</span>
                  </div>
                  <div class="cfpf-row">
                    <label>Angle</label>
                    <input type="range" id="cfpf-angle" min="-180" max="180" value="${cfg.angle}">
                    <span id="cfpf-angle-o" style="min-width:32px;font-size:10px;font-weight:700">${cfg.angle}°</span>
                    <label style="min-width:38px">Offset</label>
                    <input type="number" id="cfpf-ox" value="${cfg.offsetX}" min="-120" max="120" style="width:50px" title="Offset X">
                    <input type="number" id="cfpf-oy" value="${cfg.offsetY}" min="-120" max="120" style="width:50px" title="Offset Y">
                  </div>
                </div>
              </div>
            </div>

            <div class="cfpf-card">
              <div class="cfpf-sec-title">
                <span>4 · Saved Custom Font Patterns</span>
                <span style="display:flex;gap:5px">
                  <button type="button" class="cfpf-btn" id="cfpf-save-pat">+ Save Pattern</button>
                  <button type="button" class="cfpf-btn" id="cfpf-send-hub">Send to Hub</button>
                </span>
              </div>
              <div class="cfpf-saved" id="cfpf-saved"></div>
            </div>
          </div>
        </div>

        <div class="cfpf-ftr">
          <label style="font-size:11px;font-weight:700;color:#334155">Apply To:</label>
          <select id="cfpf-scope" style="height:28px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-weight:600">
            <option value="selected">Selected Text / Shape</option>
            <option value="headlines">All Headlines on Page</option>
            <option value="all-text">All Text on Page</option>
          </select>
          <span class="cfpf-grow"></span>
          <button type="button" class="cfpf-btn" id="cfpf-cancel">Cancel</button>
          <button type="button" class="cfpf-btn pri" id="cfpf-apply" style="height:30px;padding:0 14px;font-size:12px">Apply Pattern to Font</button>
        </div>
      </div>
    `;
    document.body.appendChild(back);

    const padWrap = back.querySelector('#cfpf-pad-wrap');
    const pad = back.querySelector('#cfpf-pad');
    const selCv = back.querySelector('#cfpf-sel-cv');
    const selCtx = selCv.getContext('2d');
    const warpSvg = back.querySelector('#cfpf-warp-svg');
    const pctx = pad.getContext('2d');
    const prevCv = back.querySelector('#cfpf-preview');
    const prctx = prevCv.getContext('2d');
    const undoStack = [];
    const PAD_GUTTER = 18;
    let warpEditMode = false;
    let selMask = null; // Uint8Array(TILE_SIZE * TILE_SIZE) when Select or Magic Wand is active
    let strokeBaseSnap = null; // snapshot before stroke so drawing clips strictly inside selMask

    function hexToRgbTuple(hex) {
      const h = String(hex || '#000000').replace('#', '').trim();
      if (h.length === 3) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
      return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
    }

    function renderSelectionOverlay() {
      selCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      const delBtn = back.querySelector('#cfpf-del-sel');
      const desBtn = back.querySelector('#cfpf-desel');
      const hasSel = !!selMask;
      if (delBtn) delBtn.disabled = !hasSel;
      if (desBtn) desBtn.disabled = !hasSel;
      if (!selMask) return;
      const img = selCtx.createImageData(TILE_SIZE, TILE_SIZE);
      const d = img.data;
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
          const idx = y * TILE_SIZE + x;
          if (!selMask[idx]) continue;
          const isEdge = (x === 0 || x === TILE_SIZE - 1 || y === 0 || y === TILE_SIZE - 1
            || !selMask[idx - 1] || !selMask[idx + 1] || !selMask[idx - TILE_SIZE] || !selMask[idx + TILE_SIZE]);
          const o4 = idx * 4;
          if (isEdge) {
            const dash = ((x + y) >> 2) & 1;
            d[o4] = dash ? 255 : 7;
            d[o4 + 1] = dash ? 255 : 117;
            d[o4 + 2] = dash ? 255 : 104;
            d[o4 + 3] = 245;
          } else {
            d[o4] = 13; d[o4 + 1] = 148; d[o4 + 2] = 136; d[o4 + 3] = 54;
          }
        }
      }
      selCtx.putImageData(img, 0, 0);
    }

    function clearSelection() {
      selMask = null;
      renderSelectionOverlay();
    }

    function floodRegionMask(srcImageData, sx, sy, tol) {
      const ix = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(sx)));
      const iy = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(sy)));
      const d = srcImageData.data;
      const startO = (iy * TILE_SIZE + ix) * 4;
      const r0 = d[startO], g0 = d[startO + 1], b0 = d[startO + 2], a0 = d[startO + 3];
      const mask = new Uint8Array(TILE_SIZE * TILE_SIZE);
      const stack = [ix, iy];
      const t = tol != null ? tol : 38;
      while (stack.length) {
        const y = stack.pop();
        const x = stack.pop();
        if (x < 0 || x >= TILE_SIZE || y < 0 || y >= TILE_SIZE) continue;
        const idx = y * TILE_SIZE + x;
        if (mask[idx]) continue;
        const o4 = idx * 4;
        const diff = Math.abs(d[o4] - r0) + Math.abs(d[o4 + 1] - g0) + Math.abs(d[o4 + 2] - b0) + Math.abs(d[o4 + 3] - a0);
        if (diff > t * 3) continue;
        mask[idx] = 1;
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
      }
      return mask;
    }

    function applyFillWithMask(mask, hexColor) {
      const lctx = curCtx();
      const [r, g, b] = hexToRgbTuple(hexColor);
      const img = lctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      const d = img.data;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const o4 = i * 4;
        d[o4] = r; d[o4 + 1] = g; d[o4 + 2] = b; d[o4 + 3] = 255;
      }
      lctx.putImageData(img, 0, 0);
    }

    function clipActiveLayerToSelection() {
      if (!selMask || !strokeBaseSnap) return;
      const lctx = curCtx();
      const curImg = lctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      const cd = curImg.data;
      const bd = strokeBaseSnap.data;
      for (let i = 0; i < selMask.length; i++) {
        if (selMask[i]) continue;
        const o4 = i * 4;
        cd[o4] = bd[o4]; cd[o4 + 1] = bd[o4 + 1]; cd[o4 + 2] = bd[o4 + 2]; cd[o4 + 3] = bd[o4 + 3];
      }
      lctx.putImageData(curImg, 0, 0);
    }

    function isWarpIdentity(wq) {
      if (!wq) return true;
      return wq.tl[0] === 0 && wq.tl[1] === 0
        && wq.tr[0] === TILE_SIZE && wq.tr[1] === 0
        && wq.br[0] === TILE_SIZE && wq.br[1] === TILE_SIZE
        && wq.bl[0] === 0 && wq.bl[1] === TILE_SIZE
        && !wq.bendT && !wq.bendR && !wq.bendB && !wq.bendL;
    }

    function evalWarpPoint(u, v, wq) {
      // Bilinear corner interpolation + quadratic edge curves (Coons-style smooth bow)
      const xTop = wq.tl[0] * (1 - u) + wq.tr[0] * u;
      const yTop = wq.tl[1] * (1 - u) + wq.tr[1] * u + 4 * u * (1 - u) * (wq.bendT || 0);
      const xBot = wq.bl[0] * (1 - u) + wq.br[0] * u;
      const yBot = wq.bl[1] * (1 - u) + wq.br[1] * u + 4 * u * (1 - u) * (wq.bendB || 0);
      const x = xTop * (1 - v) + xBot * v
        + 4 * v * (1 - v) * ((wq.bendL || 0) * (1 - u) + (wq.bendR || 0) * u);
      const y = yTop * (1 - v) + yBot * v;
      return [x, y];
    }

    function drawTexturedTri(ctx, img, x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
      const denom = (u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1));
      if (Math.abs(denom) < 1e-4) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.clip();
      const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
      const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
      const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
      const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
      const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
      const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;
      ctx.transform(a, b, c, d, e, f);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }

    function drawWarpedMesh(srcCanvas, dstCtx, wq) {
      const N = 12;
      const step = TILE_SIZE / N;
      const grid = [];
      for (let j = 0; j <= N; j++) {
        const row = [];
        for (let i = 0; i <= N; i++) {
          row.push(evalWarpPoint(i / N, j / N, wq));
        }
        grid.push(row);
      }
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const p00 = grid[j][i], p10 = grid[j][i + 1], p01 = grid[j + 1][i], p11 = grid[j + 1][i + 1];
          const u0 = i * step, v0 = j * step, u1 = u0 + step, v1 = v0 + step;
          drawTexturedTri(dstCtx, srcCanvas, p00[0], p00[1], p10[0], p10[1], p11[0], p11[1], u0, v0, u1, v0, u1, v1);
          drawTexturedTri(dstCtx, srcCanvas, p00[0], p00[1], p11[0], p11[1], p01[0], p01[1], u0, v0, u1, v1, u0, v1);
        }
      }
    }

    function renderWarpHandles() {
      if (!warpSvg) return;
      warpSvg.classList.toggle('on', warpEditMode);
      if (!warpEditMode) return;
      const wq = cfg.warpQuad;
      const g = PAD_GUTTER;
      const pt = (p) => [p[0] + g, p[1] + g];
      const tl = pt(wq.tl), tr = pt(wq.tr), br = pt(wq.br), bl = pt(wq.bl);
      const topM = pt(evalWarpPoint(0.5, 0, wq));
      const rightM = pt(evalWarpPoint(1, 0.5, wq));
      const botM = pt(evalWarpPoint(0.5, 1, wq));
      const leftM = pt(evalWarpPoint(0, 0.5, wq));
      const pathD = `M${tl[0]},${tl[1]} Q${(tl[0] + tr[0]) / 2},${(tl[1] + tr[1]) / 2 + (wq.bendT || 0) * 2} ${tr[0]},${tr[1]} `
        + `Q${(tr[0] + br[0]) / 2 + (wq.bendR || 0) * 2},${(tr[1] + br[1]) / 2} ${br[0]},${br[1]} `
        + `Q${(br[0] + bl[0]) / 2},${(br[1] + bl[1]) / 2 + (wq.bendB || 0) * 2} ${bl[0]},${bl[1]} `
        + `Q${(bl[0] + tl[0]) / 2 + (wq.bendL || 0) * 2},${(bl[1] + tl[1]) / 2} ${tl[0]},${tl[1]} Z`;
      warpSvg.innerHTML = `
        <path d="${pathD}" fill="rgba(7,117,104,0.06)" stroke="#077568" stroke-width="1.6" stroke-dasharray="4 3"/>
        <circle class="cfpf-wh" data-wh="tl" cx="${tl[0]}" cy="${tl[1]}" r="6.5" fill="#077568" stroke="#fff" stroke-width="2"><title>Top-Left corner (Double-click to snap flush)</title></circle>
        <circle class="cfpf-wh" data-wh="tr" cx="${tr[0]}" cy="${tr[1]}" r="6.5" fill="#077568" stroke="#fff" stroke-width="2"><title>Top-Right corner (Double-click to snap flush)</title></circle>
        <circle class="cfpf-wh" data-wh="br" cx="${br[0]}" cy="${br[1]}" r="6.5" fill="#077568" stroke="#fff" stroke-width="2"><title>Bottom-Right corner (Double-click to snap flush)</title></circle>
        <circle class="cfpf-wh" data-wh="bl" cx="${bl[0]}" cy="${bl[1]}" r="6.5" fill="#077568" stroke="#fff" stroke-width="2"><title>Bottom-Left corner (Double-click to snap flush)</title></circle>
        <rect class="cfpf-wh" data-wh="bendT" x="${topM[0] - 5}" y="${topM[1] - 5}" width="10" height="10" rx="2" fill="#f59e0b" stroke="#fff" stroke-width="1.6"><title>Drag up/down to curve top edge</title></rect>
        <rect class="cfpf-wh" data-wh="bendR" x="${rightM[0] - 5}" y="${rightM[1] - 5}" width="10" height="10" rx="2" fill="#f59e0b" stroke="#fff" stroke-width="1.6"><title>Drag left/right to curve right edge</title></rect>
        <rect class="cfpf-wh" data-wh="bendB" x="${botM[0] - 5}" y="${botM[1] - 5}" width="10" height="10" rx="2" fill="#f59e0b" stroke="#fff" stroke-width="1.6"><title>Drag up/down to curve bottom edge</title></rect>
        <rect class="cfpf-wh" data-wh="bendL" x="${leftM[0] - 5}" y="${leftM[1] - 5}" width="10" height="10" rx="2" fill="#f59e0b" stroke="#fff" stroke-width="1.6"><title>Drag left/right to curve left edge</title></rect>
      `;
    }

    // 5 independent transparent layers (1..5) composited onto drawLayer
    const drawLayer = document.createElement('canvas');
    drawLayer.width = TILE_SIZE;
    drawLayer.height = TILE_SIZE;
    const dctx = drawLayer.getContext('2d');

    const layers = [0, 1, 2, 3, 4].map(() => {
      const c = document.createElement('canvas');
      c.width = TILE_SIZE;
      c.height = TILE_SIZE;
      return { canvas: c, ctx: c.getContext('2d'), visible: true, opacity: 100 };
    });
    let activeLayer = 0;
    const curCtx = () => layers[activeLayer].ctx;

    function syncLayerButtons() {
      back.querySelectorAll('.cfpf-lbtn').forEach((b) => {
        const i = Number(b.dataset.layer);
        b.classList.toggle('on', i === activeLayer);
        b.classList.toggle('hid', !layers[i].visible);
      });
      const vb = back.querySelector('#cfpf-lvis');
      if (vb) vb.textContent = layers[activeLayer].visible ? 'Hide' : 'Show';
    }

    function pushUndo() {
      try {
        undoStack.push({ idx: activeLayer, img: curCtx().getImageData(0, 0, TILE_SIZE, TILE_SIZE) });
        if (undoStack.length > 25) undoStack.shift();
      } catch (_) { /* ignore */ }
    }

    function compositeLayers() {
      dctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      layers.forEach((l) => {
        if (!l.visible) return;
        dctx.save();
        dctx.globalAlpha = Math.max(0, Math.min(1, (l.opacity || 100) / 100));
        dctx.drawImage(l.canvas, 0, 0);
        dctx.restore();
      });
    }

    function renderPad() {
      compositeLayers();
      pctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      if (!cfg.transparentBase) {
        pctx.fillStyle = cfg.baseColor;
        pctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      }
      if (isWarpIdentity(cfg.warpQuad)) {
        pctx.drawImage(drawLayer, 0, 0);
      } else {
        drawWarpedMesh(drawLayer, pctx, cfg.warpQuad);
      }
      renderWarpHandles();
    }

    function renderPreview() {
      const W = prevCv.width, H = prevCv.height;
      prctx.clearRect(0, 0, W, H);

      const comp = buildCompositeCanvas(pad, W, H, cfg);
      const txt = (cfg.sampleText || 'Pattern Typography').trim() || 'Pattern Typography';

      prctx.save();
      let fSize = 84;
      prctx.font = `900 ${fSize}px ${cfg.fontFamily || 'Georgia, serif'}`;
      while (fSize > 26 && prctx.measureText(txt).width > W - 36) {
        fSize -= 4;
        prctx.font = `900 ${fSize}px ${cfg.fontFamily || 'Georgia, serif'}`;
      }
      prctx.textAlign = 'center';
      prctx.textBaseline = 'middle';

      // Subtle shadow for legibility
      prctx.save();
      prctx.shadowColor = 'rgba(15,23,42,0.28)';
      prctx.shadowBlur = 10;
      prctx.shadowOffsetY = 4;
      const pat = prctx.createPattern(comp, 'no-repeat');
      prctx.fillStyle = pat || cfg.baseColor;
      prctx.fillText(txt, W / 2, H / 2 + 2);
      prctx.restore();

      if (cfg.previewOutline) {
        prctx.lineWidth = 1.6;
        prctx.strokeStyle = cfg.previewBg === 'dark' ? 'rgba(255,255,255,0.45)' : 'rgba(15,23,42,0.38)';
        prctx.strokeText(txt, W / 2, H / 2 + 2);
      }

      // Draw subtle corner/anchor indicator badge on preview frame
      const anc = getAnchorCoords(cfg.anchor, W - 20, H - 20);
      prctx.strokeStyle = 'rgba(7,117,104,0.35)';
      prctx.setLineDash([4, 4]);
      prctx.strokeRect(10, 10, W - 20, H - 20);
      prctx.setLineDash([]);
      prctx.fillStyle = '#077568';
      prctx.beginPath();
      prctx.arc(10 + anc.x, 10 + anc.y, 5, 0, Math.PI * 2);
      prctx.fill();
      prctx.strokeStyle = '#fff';
      prctx.lineWidth = 1.5;
      prctx.stroke();
      prctx.restore();
    }

    function refreshAll() {
      renderPad();
      renderPreview();
    }

    // Seed with existing object's drawn pattern if editing in-place, otherwise starter pattern
    const initMeta = ANCHORS.find((a) => a.id === cfg.anchor) || ANCHORS[0];
    back.querySelector('#cfpf-anc-lbl').textContent = 'Anchor: ' + initMeta.label;
    back.querySelector('#cfpf-base-tr').checked = !!cfg.transparentBase;
    back.querySelector('#cfpf-ov-blend').value = cfg.overlayBlend || 'screen';
    if (init && Array.isArray(init.layersDataUrls) && init.layersDataUrls.length) {
      init.layersDataUrls.slice(0, 5).forEach((url, idx) => {
        if (init.layerMeta && init.layerMeta[idx]) {
          layers[idx].visible = init.layerMeta[idx].visible !== false;
          layers[idx].opacity = init.layerMeta[idx].opacity != null ? init.layerMeta[idx].opacity : 100;
        }
        if (!url) return;
        const im = new Image();
        im.onload = () => {
          layers[idx].ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
          layers[idx].ctx.drawImage(im, 0, 0, TILE_SIZE, TILE_SIZE);
          refreshAll();
        };
        im.src = url;
      });
    } else if (init && (init.drawDataUrl || init.tileDataUrl)) {
      const im = new Image();
      im.onload = () => {
        layers[0].ctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        layers[0].ctx.drawImage(im, 0, 0, TILE_SIZE, TILE_SIZE);
        refreshAll();
      };
      im.src = init.drawDataUrl || init.tileDataUrl;
    } else {
      paintStarterPreset(layers[0].ctx, 'gold-hatch', swatches);
    }
    syncLayerButtons();
    refreshAll();

    // Helper: invoke a draw fn across symmetry mirrors + seamless wrap offsets
    function withTileAndSymmetry(x, y, fn) {
      const pts = [[x, y]];
      if (cfg.symmetry === 'x' || cfg.symmetry === 'quad') pts.push([TILE_SIZE - x, y]);
      if (cfg.symmetry === 'y' || cfg.symmetry === 'quad') pts.push([x, TILE_SIZE - y]);
      if (cfg.symmetry === 'quad') pts.push([TILE_SIZE - x, TILE_SIZE - y]);

      const offs = cfg.tileWrap ? [-TILE_SIZE, 0, TILE_SIZE] : [0];
      pts.forEach(([px, py]) => {
        offs.forEach((ox) => {
          offs.forEach((oy) => fn(px + ox, py + oy));
        });
      });
    }

    function drawStar(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rr = i % 2 === 0 ? r : r * 0.44;
        const sx = cx + Math.cos(a) * rr;
        const sy = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Interactive Pen Drawing on pad
    let drawing = false;
    let startX = 0, startY = 0, lastX = 0, lastY = 0;
    let snapBeforeDrag = null;

    function getPadPos(ev) {
      const r = pad.getBoundingClientRect();
      return {
        x: ((ev.clientX - r.left) / r.width) * TILE_SIZE,
        y: ((ev.clientY - r.top) / r.height) * TILE_SIZE,
      };
    }

    function stampAt(x, y, x0, y0) {
      const sz = Number(cfg.penSize) || 8;
      const lctx = curCtx();
      lctx.save();
      lctx.globalCompositeOperation = cfg.tool === 'eraser' ? 'destination-out' : 'source-over';
      lctx.strokeStyle = cfg.penColor;
      lctx.fillStyle = cfg.penColor;
      lctx.lineWidth = sz;
      lctx.lineCap = 'round';
      lctx.lineJoin = 'round';

      if (cfg.tool === 'pen' || cfg.tool === 'eraser') {
        const dx = x - x0, dy = y - y0;
        withTileAndSymmetry(x0, y0, (tx, ty) => {
          const sx = (tx === x0 || Math.abs(tx - x0) === TILE_SIZE) ? dx : -dx;
          const sy = (ty === y0 || Math.abs(ty - y0) === TILE_SIZE) ? dy : -dy;
          lctx.beginPath();
          lctx.moveTo(tx, ty);
          lctx.lineTo(tx + sx, ty + sy);
          lctx.stroke();
        });
      } else if (cfg.tool === 'brush') {
        // Soft painterly brush with feathered glow edge
        const dx = x - x0, dy = y - y0;
        lctx.lineWidth = sz * 1.15;
        lctx.globalAlpha = 0.52;
        lctx.shadowColor = cfg.penColor;
        lctx.shadowBlur = Math.max(4, sz * 0.75);
        withTileAndSymmetry(x0, y0, (tx, ty) => {
          const sx = (tx === x0 || Math.abs(tx - x0) === TILE_SIZE) ? dx : -dx;
          const sy = (ty === y0 || Math.abs(ty - y0) === TILE_SIZE) ? dy : -dy;
          lctx.beginPath();
          lctx.moveTo(tx, ty);
          lctx.lineTo(tx + sx, ty + sy);
          lctx.stroke();
        });
      } else if (cfg.tool === 'dots') {
        withTileAndSymmetry(x, y, (tx, ty) => {
          lctx.beginPath();
          lctx.arc(tx, ty, sz * 0.65, 0, Math.PI * 2);
          lctx.fill();
        });
      } else if (cfg.tool === 'hash') {
        const gap = Math.max(4, sz * 1.4);
        lctx.lineWidth = Math.max(1.5, sz * 0.38);
        const dx = x - x0, dy = y - y0;
        [-gap, 0, gap].forEach((off) => {
          withTileAndSymmetry(x0 + off, y0 - off * 0.5, (tx, ty) => {
            lctx.beginPath();
            lctx.moveTo(tx, ty);
            lctx.lineTo(tx + dx, ty + dy);
            lctx.stroke();
          });
        });
      } else if (cfg.tool === 'star') {
        withTileAndSymmetry(x, y, (tx, ty) => drawStar(lctx, tx, ty, sz * 1.35));
      } else if (cfg.tool === 'spray') {
        const count = Math.max(6, Math.round(sz * 1.2));
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rr = Math.random() * sz * 1.8;
          const px = x + Math.cos(ang) * rr;
          const py = y + Math.sin(ang) * rr;
          withTileAndSymmetry(px, py, (tx, ty) => {
            lctx.fillRect(tx, ty, 1.8, 1.8);
          });
        }
      }
      lctx.restore();
    }

    padWrap.addEventListener('pointerdown', (ev) => {
      if (warpEditMode) return;
      ev.preventDefault();
      padWrap.setPointerCapture(ev.pointerId);
      const p = getPadPos(ev);
      startX = lastX = p.x;
      startY = lastY = p.y;

      // Magic Wand: flood-select connected color region from composited tile
      if (cfg.tool === 'wand') {
        const compImg = pctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        selMask = floodRegionMask(compImg, p.x, p.y, 38);
        renderSelectionOverlay();
        return;
      }

      // Paint Bucket Fill: fills active selection mask OR flood-fills clicked region on active layer
      if (cfg.tool === 'fill') {
        if (!layers[activeLayer].visible) { layers[activeLayer].visible = true; syncLayerButtons(); }
        pushUndo();
        if (selMask) {
          applyFillWithMask(selMask, cfg.penColor);
        } else {
          const srcImg = pctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
          const m = floodRegionMask(srcImg, p.x, p.y, 38);
          applyFillWithMask(m, cfg.penColor);
        }
        refreshAll();
        return;
      }

      // Box Select: drag rectangular marquee
      if (cfg.tool === 'select') {
        drawing = true;
        selMask = new Uint8Array(TILE_SIZE * TILE_SIZE);
        renderSelectionOverlay();
        return;
      }

      if (!layers[activeLayer].visible) { layers[activeLayer].visible = true; syncLayerButtons(); }
      pushUndo();
      drawing = true;
      strokeBaseSnap = selMask ? curCtx().getImageData(0, 0, TILE_SIZE, TILE_SIZE) : null;
      if (cfg.tool === 'line' || cfg.tool === 'circle' || cfg.tool === 'square' || cfg.tool === 'move') {
        snapBeforeDrag = curCtx().getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      } else {
        stampAt(p.x, p.y, p.x, p.y);
        clipActiveLayerToSelection();
        refreshAll();
      }
    });

    padWrap.addEventListener('pointermove', (ev) => {
      if (!drawing || warpEditMode) return;
      const p = getPadPos(ev);

      if (cfg.tool === 'select') {
        const x0 = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(Math.min(startX, p.x))));
        const y0 = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(Math.min(startY, p.y))));
        const x1 = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(Math.max(startX, p.x))));
        const y1 = Math.max(0, Math.min(TILE_SIZE - 1, Math.round(Math.max(startY, p.y))));
        selMask = new Uint8Array(TILE_SIZE * TILE_SIZE);
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) selMask[y * TILE_SIZE + x] = 1;
        }
        renderSelectionOverlay();
        return;
      }

      const lctx = curCtx();
      if (cfg.tool === 'move' && snapBeforeDrag) {
        const dx = Math.round(p.x - startX);
        const dy = Math.round(p.y - startY);
        const tmp = document.createElement('canvas');
        tmp.width = TILE_SIZE; tmp.height = TILE_SIZE;
        tmp.getContext('2d').putImageData(snapBeforeDrag, 0, 0);
        lctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        const offs = cfg.tileWrap ? [-TILE_SIZE, 0, TILE_SIZE] : [0];
        offs.forEach((ox) => offs.forEach((oy) => lctx.drawImage(tmp, dx + ox, dy + oy)));
      } else if (cfg.tool === 'line' && snapBeforeDrag) {
        lctx.putImageData(snapBeforeDrag, 0, 0);
        lctx.save();
        lctx.strokeStyle = cfg.penColor;
        lctx.lineWidth = Number(cfg.penSize) || 6;
        lctx.lineCap = 'round';
        const dx = p.x - startX, dy = p.y - startY;
        withTileAndSymmetry(startX, startY, (tx, ty) => {
          lctx.beginPath(); lctx.moveTo(tx, ty); lctx.lineTo(tx + dx, ty + dy); lctx.stroke();
        });
        lctx.restore();
        clipActiveLayerToSelection();
      } else if (cfg.tool === 'circle' && snapBeforeDrag) {
        lctx.putImageData(snapBeforeDrag, 0, 0);
        const r = Math.hypot(p.x - startX, p.y - startY);
        lctx.save();
        lctx.strokeStyle = cfg.penColor;
        lctx.lineWidth = Math.max(1.5, (Number(cfg.penSize) || 6) * 0.65);
        withTileAndSymmetry(startX, startY, (tx, ty) => {
          lctx.beginPath(); lctx.arc(tx, ty, r, 0, Math.PI * 2); lctx.stroke();
        });
        lctx.restore();
        clipActiveLayerToSelection();
      } else if (cfg.tool === 'square' && snapBeforeDrag) {
        lctx.putImageData(snapBeforeDrag, 0, 0);
        const w = p.x - startX, h = p.y - startY;
        lctx.save();
        lctx.strokeStyle = cfg.penColor;
        lctx.fillStyle = cfg.penColor;
        lctx.lineWidth = Math.max(1.5, (Number(cfg.penSize) || 6) * 0.65);
        withTileAndSymmetry(startX, startY, (tx, ty) => {
          if (ev.shiftKey) lctx.fillRect(tx, ty, w, h);
          else lctx.strokeRect(tx, ty, w, h);
        });
        lctx.restore();
        clipActiveLayerToSelection();
      } else {
        if (cfg.tool === 'dots' && Math.hypot(p.x - lastX, p.y - lastY) < Math.max(8, cfg.penSize * 1.4)) return;
        if (cfg.tool === 'star' && Math.hypot(p.x - lastX, p.y - lastY) < Math.max(14, cfg.penSize * 2.2)) return;
        stampAt(p.x, p.y, lastX, lastY);
        clipActiveLayerToSelection();
        lastX = p.x; lastY = p.y;
      }
      refreshAll();
    });

    const endDraw = () => {
      if (drawing && cfg.tool === 'select' && selMask) {
        let count = 0;
        for (let i = 0; i < selMask.length; i++) if (selMask[i]) { count = 1; break; }
        if (!count) clearSelection();
      }
      drawing = false; snapBeforeDrag = null; strokeBaseSnap = null;
    };
    padWrap.addEventListener('pointerup', endDraw);
    padWrap.addEventListener('pointercancel', endDraw);

    // Interactive Corner & Edge Curve Dragging on warpSvg
    let dragHandle = null;
    warpSvg.addEventListener('pointerdown', (ev) => {
      const h = ev.target.closest('[data-wh]');
      if (!h) return;
      ev.preventDefault();
      ev.stopPropagation();
      dragHandle = h.dataset.wh;
      warpSvg.setPointerCapture(ev.pointerId);
    });
    warpSvg.addEventListener('pointermove', (ev) => {
      if (!dragHandle) return;
      const p = getPadPos(ev);
      const clamp = (v) => Math.max(-24, Math.min(TILE_SIZE + 24, Math.round(v)));
      const wq = cfg.warpQuad;
      if (dragHandle === 'tl' || dragHandle === 'tr' || dragHandle === 'br' || dragHandle === 'bl') {
        // Gentle magnetic snap within 6px of exact tile edges (0 or TILE_SIZE)
        let cx = clamp(p.x), cy = clamp(p.y);
        if (Math.abs(cx) <= 6) cx = 0; else if (Math.abs(cx - TILE_SIZE) <= 6) cx = TILE_SIZE;
        if (Math.abs(cy) <= 6) cy = 0; else if (Math.abs(cy - TILE_SIZE) <= 6) cy = TILE_SIZE;
        wq[dragHandle] = [cx, cy];
      } else if (dragHandle === 'bendT') {
        wq.bendT = Math.max(-60, Math.min(60, Math.round(p.y - (wq.tl[1] + wq.tr[1]) / 2)));
      } else if (dragHandle === 'bendB') {
        wq.bendB = Math.max(-60, Math.min(60, Math.round(p.y - (wq.bl[1] + wq.br[1]) / 2)));
      } else if (dragHandle === 'bendL') {
        wq.bendL = Math.max(-60, Math.min(60, Math.round(p.x - (wq.tl[0] + wq.bl[0]) / 2)));
      } else if (dragHandle === 'bendR') {
        wq.bendR = Math.max(-60, Math.min(60, Math.round(p.x - (wq.tr[0] + wq.br[0]) / 2)));
      }
      refreshAll();
    });
    warpSvg.addEventListener('pointerup', () => { dragHandle = null; });
    warpSvg.addEventListener('dblclick', (ev) => {
      const h = ev.target.closest('[data-wh]');
      if (!h) return;
      const k = h.dataset.wh;
      const wq = cfg.warpQuad;
      if (k === 'tl') wq.tl = [0, 0];
      else if (k === 'tr') wq.tr = [TILE_SIZE, 0];
      else if (k === 'br') wq.br = [TILE_SIZE, TILE_SIZE];
      else if (k === 'bl') wq.bl = [0, TILE_SIZE];
      else if (k in wq) wq[k] = 0;
      refreshAll();
    });

    const warpTogBtn = back.querySelector('#cfpf-warp-tog');
    warpTogBtn.addEventListener('click', () => {
      warpEditMode = !warpEditMode;
      warpTogBtn.classList.toggle('pri', warpEditMode);
      renderWarpHandles();
    });
    back.querySelector('#cfpf-warp-hw').addEventListener('click', () => {
      cfg.warpQuad = { tl: [0, 0], tr: [TILE_SIZE, 0], br: [TILE_SIZE, TILE_SIZE], bl: [0, TILE_SIZE], bendT: 22, bendB: 22, bendL: 0, bendR: 0 };
      warpEditMode = true; warpTogBtn.classList.add('pri');
      refreshAll();
    });
    back.querySelector('#cfpf-warp-vw').addEventListener('click', () => {
      cfg.warpQuad = { tl: [0, 0], tr: [TILE_SIZE, 0], br: [TILE_SIZE, TILE_SIZE], bl: [0, TILE_SIZE], bendT: 0, bendB: 0, bendL: 22, bendR: 22 };
      warpEditMode = true; warpTogBtn.classList.add('pri');
      refreshAll();
    });
    back.querySelector('#cfpf-warp-flush').addEventListener('click', () => {
      cfg.warpQuad.tl = [0, 0];
      cfg.warpQuad.tr = [TILE_SIZE, 0];
      cfg.warpQuad.br = [TILE_SIZE, TILE_SIZE];
      cfg.warpQuad.bl = [0, TILE_SIZE];
      refreshAll();
    });
    back.querySelector('#cfpf-warp-rst').addEventListener('click', () => {
      cfg.warpQuad = { tl: [0, 0], tr: [TILE_SIZE, 0], br: [TILE_SIZE, TILE_SIZE], bl: [0, TILE_SIZE], bendT: 0, bendB: 0, bendL: 0, bendR: 0 };
      refreshAll();
    });

    // Wire UI controls (both top drawing tools & left-side Select/Wand/Fill/Erase dock)
    const selectToolByBtn = (btn) => {
      if (!btn) return;
      cfg.tool = btn.dataset.tool;
      if (warpEditMode) { warpEditMode = false; warpTogBtn.classList.remove('pri'); renderWarpHandles(); }
      back.querySelectorAll('.cfpf-tool[data-tool]').forEach((b) => b.classList.toggle('on', b === btn));
    };
    back.querySelector('#cfpf-tools').addEventListener('click', (e) => selectToolByBtn(e.target.closest('[data-tool]')));
    back.querySelector('#cfpf-side-tools').addEventListener('click', (e) => {
      const tb = e.target.closest('[data-tool]');
      if (tb) { selectToolByBtn(tb); return; }
      if (e.target.closest('#cfpf-desel')) { clearSelection(); return; }
      if (e.target.closest('#cfpf-del-sel') && selMask) {
        pushUndo();
        const lctx = curCtx();
        const img = lctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        const d = img.data;
        for (let i = 0; i < selMask.length; i++) if (selMask[i]) d[i * 4 + 3] = 0;
        lctx.putImageData(img, 0, 0);
        refreshAll();
      }
    });

    // Wire 1..5 Layer Bar
    const layersEl = back.querySelector('#cfpf-layers');
    layersEl.addEventListener('click', (e) => {
      const lb = e.target.closest('[data-layer]');
      if (lb) {
        activeLayer = Number(lb.dataset.layer);
        syncLayerButtons();
        return;
      }
      if (e.target.closest('#cfpf-lvis')) {
        layers[activeLayer].visible = !layers[activeLayer].visible;
        syncLayerButtons();
        refreshAll();
      }
    });
    layersEl.addEventListener('contextmenu', (e) => {
      const lb = e.target.closest('[data-layer]');
      if (!lb) return;
      e.preventDefault();
      const idx = Number(lb.dataset.layer);
      layers[idx].visible = !layers[idx].visible;
      syncLayerButtons();
      refreshAll();
    });

    back.querySelector('#cfpf-undo').addEventListener('click', () => {
      const item = undoStack.pop();
      if (item && layers[item.idx]) {
        layers[item.idx].ctx.putImageData(item.img, 0, 0);
        refreshAll();
      }
    });
    back.querySelector('#cfpf-clear').addEventListener('click', () => {
      pushUndo();
      curCtx().clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      refreshAll();
    });

    const penColEl = back.querySelector('#cfpf-pen-col');
    penColEl.addEventListener('input', () => { cfg.penColor = penColEl.value; });
    if (window.CraftColorTool && typeof window.CraftColorTool.upgrade === 'function') {
      window.CraftColorTool.upgrade(back);
    }
    const colPluginBtn = back.querySelector('#cfpf-color-plugin');
    if (colPluginBtn) {
      colPluginBtn.addEventListener('click', async () => {
        if (!window.CraftColorTool || typeof window.CraftColorTool.open !== 'function') {
          penColEl.click();
          return;
        }
        const picked = await window.CraftColorTool.open({
          anchor: colPluginBtn,
          value: cfg.penColor,
          alpha: false,
          remember: true,
          onChange: (c) => {
            if (c && c.hex) {
              cfg.penColor = c.hex.toLowerCase();
              penColEl.value = cfg.penColor;
            }
          }
        });
        if (picked && picked.hex) {
          cfg.penColor = picked.hex.toLowerCase();
          penColEl.value = cfg.penColor;
        }
      });
    }
    back.querySelector('#cfpf-swatches').addEventListener('click', (e) => {
      const sw = e.target.closest('[data-col]');
      if (!sw) return;
      cfg.penColor = sw.dataset.col;
      penColEl.value = cfg.penColor;
      back.querySelectorAll('.cfpf-sw').forEach((b) => b.classList.toggle('on', b === sw));
    });

    const bindVal = (sel, key, outSel, suffix) => {
      const el = back.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        cfg[key] = el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number' ? Number(el.value) : el.value);
        if (outSel) {
          const out = back.querySelector(outSel);
          if (out) out.textContent = String(cfg[key]) + (suffix || '');
        }
        refreshAll();
      });
    };
    bindVal('#cfpf-pen-sz', 'penSize', '#cfpf-pen-sz-o', 'px');
    bindVal('#cfpf-base-col', 'baseColor');
    bindVal('#cfpf-base-tr', 'transparentBase');
    bindVal('#cfpf-wrap', 'tileWrap');
    bindVal('#cfpf-sym', 'symmetry');
    bindVal('#cfpf-sample', 'sampleText');
    bindVal('#cfpf-eff', 'overlayEffect');
    bindVal('#cfpf-ov-col', 'overlayColor');
    bindVal('#cfpf-ov-op', 'overlayOpacity', '#cfpf-ov-op-o', '%');
    bindVal('#cfpf-ov-sp', 'overlaySpread', '#cfpf-ov-sp-o', '%');
    bindVal('#cfpf-ov-blend', 'overlayBlend');
    bindVal('#cfpf-scale', 'scale', '#cfpf-scale-o', '%');
    bindVal('#cfpf-angle', 'angle', '#cfpf-angle-o', '°');
    bindVal('#cfpf-ox', 'offsetX');
    bindVal('#cfpf-oy', 'offsetY');

    // Starter pattern presets (paint onto active layer; "blank" clears cleanly)
    back.querySelectorAll('[data-pre]').forEach((b) => {
      b.addEventListener('click', () => {
        pushUndo();
        if (b.dataset.pre === 'blank') curCtx().clearRect(0, 0, TILE_SIZE, TILE_SIZE);
        else paintStarterPreset(curCtx(), b.dataset.pre, swatches);
        refreshAll();
      });
    });

    // 9-Point Square Overlay Anchor Grid
    back.querySelector('#cfpf-anchor-sq').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-anc]');
      if (!btn) return;
      cfg.anchor = btn.dataset.anc;
      const meta = ANCHORS.find((a) => a.id === cfg.anchor) || ANCHORS[0];
      back.querySelector('#cfpf-anc-lbl').textContent = 'Anchor: ' + meta.label;
      back.querySelectorAll('.cfpf-anc').forEach((b) => b.classList.toggle('on', b === btn));
      refreshAll();
    });

    // Preview backdrop toggle
    back.querySelector('#cfpf-bg-tog').addEventListener('click', () => {
      const order = ['light', 'dark', 'checker'];
      cfg.previewBg = order[(order.indexOf(cfg.previewBg) + 1) % order.length];
      const box = back.querySelector('#cfpf-preview-box');
      box.classList.toggle('dark', cfg.previewBg === 'dark');
      box.classList.toggle('checker', cfg.previewBg === 'checker');
      renderPreview();
    });

    // Saved patterns shelf
    function renderSaved() {
      const wrap = back.querySelector('#cfpf-saved');
      const list = loadSavedPatterns();
      if (!list.length) {
        wrap.innerHTML = '<span style="font-size:11px;color:#64748b">No saved patterns yet — draw your pattern above and click "+ Save Pattern".</span>';
        return;
      }
      wrap.innerHTML = list.map((it, idx) => `
        <span class="cfpf-chip" data-idx="${idx}" title="Click to load pattern">
          <img src="${it.tileUrl}" alt="">
          <span>${it.name || ('Pattern ' + (idx + 1))}</span>
        </span>
      `).join('');
      wrap.querySelectorAll('.cfpf-chip').forEach((ch) => {
        ch.addEventListener('click', () => {
          const it = list[Number(ch.dataset.idx)];
          if (!it) return;
          const im = new Image();
          im.onload = () => {
            pushUndo();
            curCtx().clearRect(0, 0, TILE_SIZE, TILE_SIZE);
            curCtx().drawImage(im, 0, 0, TILE_SIZE, TILE_SIZE);
            if (it.cfg) {
              Object.assign(cfg, it.cfg);
              back.querySelector('#cfpf-base-col').value = cfg.baseColor;
              back.querySelector('#cfpf-eff').value = cfg.overlayEffect;
              back.querySelector('#cfpf-ov-col').value = cfg.overlayColor;
              back.querySelector('#cfpf-ov-op').value = cfg.overlayOpacity;
              back.querySelector('#cfpf-ov-op-o').textContent = cfg.overlayOpacity + '%';
              back.querySelector('#cfpf-ov-sp').value = cfg.overlaySpread;
              back.querySelector('#cfpf-ov-sp-o').textContent = cfg.overlaySpread + '%';
              back.querySelector('#cfpf-scale').value = cfg.scale;
              back.querySelector('#cfpf-scale-o').textContent = cfg.scale + '%';
              back.querySelectorAll('.cfpf-anc').forEach((b) => b.classList.toggle('on', b.dataset.anc === cfg.anchor));
              const meta = ANCHORS.find((a) => a.id === cfg.anchor) || ANCHORS[0];
              back.querySelector('#cfpf-anc-lbl').textContent = 'Anchor: ' + meta.label;
            }
            refreshAll();
          };
          im.src = it.drawUrl || it.tileUrl;
        });
      });
    }
    renderSaved();

    back.querySelector('#cfpf-save-pat').addEventListener('click', () => {
      const list = loadSavedPatterns();
      const meta = ANCHORS.find((a) => a.id === cfg.anchor) || ANCHORS[0];
      list.unshift({
        id: 'pat_' + Date.now().toString(36),
        name: `${meta.short} ${cfg.overlayEffect === 'none' ? 'Drawn' : cfg.overlayEffect} #${list.length + 1}`,
        tileUrl: pad.toDataURL('image/png'),
        drawUrl: drawLayer.toDataURL('image/png'),
        cfg: {
          baseColor: cfg.baseColor, transparentBase: cfg.transparentBase,
          anchor: cfg.anchor, overlayEffect: cfg.overlayEffect,
          overlayColor: cfg.overlayColor, overlayOpacity: cfg.overlayOpacity,
          overlaySpread: cfg.overlaySpread, overlayBlend: cfg.overlayBlend,
          scale: cfg.scale, angle: cfg.angle, offsetX: cfg.offsetX, offsetY: cfg.offsetY,
        }
      });
      savePatternsList(list);
      renderSaved();
    });

    back.querySelector('#cfpf-send-hub').addEventListener('click', () => {
      const tileUrl = pad.toDataURL('image/png');
      if (window.CraftBus && typeof window.CraftBus.send === 'function') {
        window.CraftBus.send({
          kind: 'font-pattern',
          source: 'FontPatternStudio',
          title: 'Drawn Font Pattern (' + cfg.anchor.toUpperCase() + ')',
          png: tileUrl,
          width: TILE_SIZE,
          height: TILE_SIZE
        });
        if (typeof window.toast === 'function') window.toast('Sent drawn pattern to Craft Hub!');
      } else {
        if (typeof window.toast === 'function') window.toast('Saved to local pattern library.');
      }
    });

    const onKeyDown = (e) => {
      // Let CraftColorTool handle Escape first if it is open on top
      if (document.querySelector('.cct-dlg')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (selMask) {
          clearSelection();
          return;
        }
        if (warpEditMode) {
          warpEditMode = false;
          warpTogBtn.classList.remove('pri');
          renderWarpHandles();
          return;
        }
        closeDlg();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'd' && selMask) {
        e.preventDefault();
        clearSelection();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selMask && !(e.target && e.target.closest && e.target.closest('input,textarea,select'))) {
        e.preventDefault();
        pushUndo();
        const lctx = curCtx();
        const img = lctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        const d = img.data;
        for (let i = 0; i < selMask.length; i++) if (selMask[i]) d[i * 4 + 3] = 0;
        lctx.putImageData(img, 0, 0);
        refreshAll();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    const closeDlg = () => {
      window.removeEventListener('keydown', onKeyDown, true);
      back.remove();
    };
    back.querySelector('.cfpf-close').addEventListener('click', closeDlg);
    back.querySelector('#cfpf-cancel').addEventListener('click', closeDlg);
    back.addEventListener('click', (e) => { if (e.target === back) closeDlg(); });

    back.querySelector('#cfpf-apply').addEventListener('click', () => {
      compositeLayers();
      const scope = back.querySelector('#cfpf-scope').value;
      const result = {
        scope,
        tileCanvas: pad,
        tileDataUrl: pad.toDataURL('image/png'),
        drawDataUrl: drawLayer.toDataURL('image/png'),
        layersDataUrls: layers.map((l) => l.canvas.toDataURL('image/png')),
        layerMeta: layers.map((l) => ({ visible: l.visible, opacity: l.opacity })),
        cfg: Object.assign({}, cfg),
        buildCompositeForSize: (w, h) => buildCompositeCanvas(pad, w, h, cfg),
        toFabricPattern: (targetObj) => {
          if (!window.fabric) return null;
          const tw = Math.max(80, Math.round((targetObj && targetObj.width) || 380));
          const th = Math.max(44, Math.round((targetObj && targetObj.height) || 110));
          const comp = buildCompositeCanvas(pad, tw, th, cfg);
          return new window.fabric.Pattern({
            source: comp,
            repeat: 'no-repeat',
          });
        },
      };
      if (typeof o.onApply === 'function') o.onApply(result);
      closeDlg();
    });
  }

  /* In-memory decoded image cache so live inline overlay edits re-render in <2ms */
  const _imgCache = new Map();
  function loadTileImage(url, cb) {
    if (!url) return cb(null);
    const cached = _imgCache.get(url);
    if (cached && cached.complete) return cb(cached);
    const im = new Image();
    im.onload = () => { _imgCache.set(url, im); cb(im); };
    im.onerror = () => cb(null);
    im.src = url;
  }

  function rebuildFabricPattern(targetObj, state, cb) {
    if (!window.fabric || !targetObj || !state) return cb && cb(null);
    const useBakedTile = !!state.tileDataUrl;
    const srcUrl = state.tileDataUrl || state.drawDataUrl;
    loadTileImage(srcUrl, (im) => {
      const tile = document.createElement('canvas');
      tile.width = TILE_SIZE;
      tile.height = TILE_SIZE;
      const tctx = tile.getContext('2d');
      const cfg = state.cfg || {};
      if (!useBakedTile && !cfg.transparentBase) {
        tctx.fillStyle = cfg.baseColor || '#0f172a';
        tctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      }
      if (im) tctx.drawImage(im, 0, 0, TILE_SIZE, TILE_SIZE);
      const tw = Math.max(80, Math.round(targetObj.width || 380));
      const th = Math.max(44, Math.round(targetObj.height || 110));
      const comp = buildCompositeCanvas(tile, tw, th, cfg);
      const pat = new window.fabric.Pattern({ source: comp, repeat: 'no-repeat' });
      if (typeof cb === 'function') cb(pat);
    });
  }

  /* Compact, draggable Live Inline Overlay Editor HUD right over the workspace */
  function openInlineOverlayHud(opts) {
    injectStyles();
    const prev = document.getElementById('cfpf-inline-hud');
    if (prev) prev.remove();
    const o = opts || {};
    const state = o.state;
    if (!state || !state.cfg) return null;
    const cfg = state.cfg;

    const hud = document.createElement('div');
    hud.id = 'cfpf-inline-hud';
    hud.className = 'cfpf-hud';
    const sx = Math.max(16, Math.min(window.innerWidth - 324, Number(o.x) || (window.innerWidth - 340)));
    const sy = Math.max(54, Math.min(window.innerHeight - 310, Number(o.y) || 96));
    hud.style.left = sx + 'px';
    hud.style.top = sy + 'px';

    hud.innerHTML = `
      <div class="cfpf-hud-hdr" id="cfpf-hud-drag">
        <strong>Overlay Editor (Live)</strong>
        <button type="button" class="cfpf-hud-tog${state.enabled !== false ? ' on' : ''}" id="cfpf-hud-tog">${state.enabled !== false ? 'ON' : 'OFF'}</button>
        <button type="button" class="cfpf-hud-x" id="cfpf-hud-x" title="Close">×</button>
      </div>
      <div class="cfpf-hud-body">
        <div class="cfpf-hud-top">
          <div class="cfpf-hud-sq" id="cfpf-hud-sq" title="Click corner, edge, or center">
            ${ANCHORS.map((a) => `<button type="button" class="${a.id === cfg.anchor ? 'on' : ''}" data-anc="${a.id}" title="${a.label}">${a.short}</button>`).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:5px">
            <div class="cfpf-row">
              <select id="cfpf-hud-eff" style="flex:1;height:24px">
                ${EFFECTS.map((e) => `<option value="${e.id}"${e.id === cfg.overlayEffect ? ' selected' : ''}>${e.name}</option>`).join('')}
              </select>
              <input type="color" id="cfpf-hud-col" value="${cfg.overlayColor || '#fde68a'}" title="Overlay Color">
            </div>
            <div class="cfpf-row">
              <label style="min-width:42px">Blend</label>
              <select id="cfpf-hud-blend" style="flex:1;height:24px">
                <option value="screen"${cfg.overlayBlend === 'screen' ? ' selected' : ''}>Screen</option>
                <option value="source-over"${cfg.overlayBlend === 'source-over' ? ' selected' : ''}>Normal</option>
                <option value="overlay"${cfg.overlayBlend === 'overlay' ? ' selected' : ''}>Overlay</option>
                <option value="multiply"${cfg.overlayBlend === 'multiply' ? ' selected' : ''}>Multiply</option>
                <option value="color-dodge"${cfg.overlayBlend === 'color-dodge' ? ' selected' : ''}>Dodge</option>
              </select>
            </div>
          </div>
        </div>
        <div class="cfpf-row">
          <label style="min-width:46px">Strength</label>
          <input type="range" id="cfpf-hud-op" min="0" max="100" value="${cfg.overlayOpacity != null ? cfg.overlayOpacity : 62}">
          <span id="cfpf-hud-op-o" style="min-width:28px;font-weight:700">${cfg.overlayOpacity != null ? cfg.overlayOpacity : 62}%</span>
        </div>
        <div class="cfpf-row">
          <label style="min-width:46px">Spread</label>
          <input type="range" id="cfpf-hud-sp" min="20" max="160" value="${cfg.overlaySpread != null ? cfg.overlaySpread : 85}">
          <span id="cfpf-hud-sp-o" style="min-width:28px;font-weight:700">${cfg.overlaySpread != null ? cfg.overlaySpread : 85}%</span>
        </div>
        <div class="cfpf-row">
          <label style="min-width:46px">Scale</label>
          <input type="range" id="cfpf-hud-sc" min="25" max="300" value="${cfg.scale != null ? cfg.scale : 100}">
          <span id="cfpf-hud-sc-o" style="min-width:30px;font-weight:700">${cfg.scale != null ? cfg.scale : 100}%</span>
        </div>
        <div class="cfpf-row">
          <label style="min-width:46px">Angle</label>
          <input type="range" id="cfpf-hud-ang" min="-180" max="180" value="${cfg.angle != null ? cfg.angle : 0}">
          <span id="cfpf-hud-ang-o" style="min-width:30px;font-weight:700">${cfg.angle != null ? cfg.angle : 0}°</span>
        </div>
      </div>
      <div class="cfpf-hud-ftr">
        <button type="button" class="cfpf-btn pri" id="cfpf-hud-pen" style="flex:1">Edit Pen Pattern…</button>
        <button type="button" class="cfpf-btn" id="cfpf-hud-rm">Remove</button>
      </div>
    `;
    document.body.appendChild(hud);
    if (window.CraftColorTool && typeof window.CraftColorTool.upgrade === 'function') {
      window.CraftColorTool.upgrade(hud);
    }

    const emitChange = () => { if (typeof o.onChange === 'function') o.onChange(state); };

    // Draggable header
    const hdr = hud.querySelector('#cfpf-hud-drag');
    let drag = null;
    hdr.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      drag = { dx: e.clientX - hud.offsetLeft, dy: e.clientY - hud.offsetTop };
      hdr.setPointerCapture(e.pointerId);
    });
    hdr.addEventListener('pointermove', (e) => {
      if (!drag) return;
      hud.style.left = Math.max(8, Math.min(window.innerWidth - 316, e.clientX - drag.dx)) + 'px';
      hud.style.top = Math.max(40, Math.min(window.innerHeight - 80, e.clientY - drag.dy)) + 'px';
    });
    hdr.addEventListener('pointerup', () => { drag = null; });

    const togBtn = hud.querySelector('#cfpf-hud-tog');
    togBtn.addEventListener('click', () => {
      state.enabled = state.enabled === false;
      togBtn.classList.toggle('on', state.enabled);
      togBtn.textContent = state.enabled ? 'ON' : 'OFF';
      if (typeof o.onToggle === 'function') o.onToggle(state.enabled);
    });

    hud.querySelector('#cfpf-hud-sq').addEventListener('click', (e) => {
      const b = e.target.closest('[data-anc]');
      if (!b) return;
      cfg.anchor = b.dataset.anc;
      hud.querySelectorAll('#cfpf-hud-sq button').forEach((x) => x.classList.toggle('on', x === b));
      state.enabled = true; togBtn.classList.add('on'); togBtn.textContent = 'ON';
      emitChange();
    });

    const wire = (sel, key, outSel, suf) => {
      const el = hud.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        cfg[key] = (el.type === 'range') ? Number(el.value) : el.value;
        if (outSel) { const out = hud.querySelector(outSel); if (out) out.textContent = String(cfg[key]) + (suf || ''); }
        state.enabled = true; togBtn.classList.add('on'); togBtn.textContent = 'ON';
        emitChange();
      });
    };
    wire('#cfpf-hud-eff', 'overlayEffect');
    wire('#cfpf-hud-col', 'overlayColor');
    wire('#cfpf-hud-blend', 'overlayBlend');
    wire('#cfpf-hud-op', 'overlayOpacity', '#cfpf-hud-op-o', '%');
    wire('#cfpf-hud-sp', 'overlaySpread', '#cfpf-hud-sp-o', '%');
    wire('#cfpf-hud-sc', 'scale', '#cfpf-hud-sc-o', '%');
    wire('#cfpf-hud-ang', 'angle', '#cfpf-hud-ang-o', '°');

    const closeHud = () => {
      window.removeEventListener('keydown', onHudKey, true);
      hud.remove();
    };
    const onHudKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('.cct-dlg')) {
        e.preventDefault();
        e.stopPropagation();
        closeHud();
      }
    };
    window.addEventListener('keydown', onHudKey, true);

    hud.querySelector('#cfpf-hud-pen').addEventListener('click', () => {
      closeHud();
      if (typeof o.onOpenFull === 'function') o.onOpenFull();
    });
    hud.querySelector('#cfpf-hud-rm').addEventListener('click', () => {
      closeHud();
      if (typeof o.onRemove === 'function') o.onRemove();
    });
    hud.querySelector('#cfpf-hud-x').addEventListener('click', closeHud);
    return hud;
  }

  window.CraftFontPatternFill = {
    open,
    openInlineOverlayHud,
    rebuildFabricPattern,
    ANCHORS,
    EFFECTS,
    buildCompositeCanvas,
    drawSquareOverlayEffect,
    loadSavedPatterns,
  };
})();
