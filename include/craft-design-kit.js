/* 🎨 Craft Design Kit Plugin (craft-design-kit.js)
 * Universal drop-in plugin for EVERY Craft Suite app (PressCraft, WordCraft, GridCraft,
 * DeckCraft, BookSkins, DesignCraft, CraftFX):
 *   1. Enhanced Borders, Corners & Ornamental Frames (parametric SVG)
 *   2. Enhanced Table & Sheet Backgrounds (SVG + CSS patterns for tables, headers, zebra rows, sheets)
 *   3. Enhanced Clipart & Brush Accents (Sumi-e swashes, Copperplate flourishes, dividers, badges)
 *
 * Uses window.CraftColorTool for every color picker when present!
 *
 * API:
 *   CraftDesignKit.open({ tab: 'border' | 'background' | 'clipart', primary, accent, onInsert(item) })
 *     -> Promise<{ kind, id, title, svg, css, width, height } | null>
 *   CraftDesignKit.renderItem(kind, id, opts) -> { svg, css, width, height, title }
 *
 * 100% offline.
 */
(function () {
  'use strict';
  if (window.CraftDesignKit) return;

  const BORDERS = [
    { id: 'double-rule', name: 'Classic Double Rule' },
    { id: 'art-deco',    name: 'Art Deco Corner Frame' },
    { id: 'chamfer-box', name: 'Chamfered Tech Border' },
    { id: 'notched',     name: 'Notched Vintage Ticket' },
    { id: 'scallop',     name: 'Scalloped Certificate' },
    { id: 'stencil-cut', name: 'Laser Stencil Frame' },
    { id: 'medallion',      name: 'Corner Diamond Frame',    tags: 'diamond corner frame certificate' },
    { id: 'guilloche',      name: 'Wave Guilloché Border',   tags: 'wave guilloche certificate bank' },
    { id: 'vintage-corner', name: 'Victorian Filigree Frame',tags: 'vintage victorian filigree corner certificate' },
    { id: 'ticket-stub',    name: 'Perforated Ticket Frame', tags: 'ticket coupon voucher dashed promo' },
    { id: 'editorial-bar',  name: 'Editorial Masthead Frame',tags: 'editorial newsletter magazine publication' },
    { id: 'ribbon-frame',   name: 'Gala Corner Ribbon Frame',tags: 'gala ribbon corner award frame' }
  ];

  const BACKGROUNDS = [
    { id: 'ledger-zebra',    name: 'Table Ledger Zebra',         tags: 'table invoice ledger stripe' },
    { id: 'dot-grid',        name: 'Architect Dot Grid',         tags: 'grid dot planner architect' },
    { id: 'graph-sheet',     name: 'Fine Graph Sheet',           tags: 'graph grid math engineering' },
    { id: 'linen-paper',     name: 'Warm Linen Paper',           tags: 'linen paper stationery certificate' },
    { id: 'blueprint',       name: 'Blueprint Engineering',      tags: 'blueprint cad technical dark' },
    { id: 'header-grad',     name: 'Table Header Gradient',      tags: 'header gradient table banner' },
    { id: 'radial-aura',     name: 'Soft Radial Spotlight',      tags: 'spotlight radial glow poster' },
    { id: 'diag-stripe',     name: 'Diagonal Subtle Hatch',      tags: 'stripe diagonal hatch texture' },
    { id: 'parchment-cream', name: 'Certificate Parchment',      tags: 'parchment vellum certificate award' },
    { id: 'isometric-grid',  name: 'CAD Isometric 30° Grid',     tags: 'isometric cad 3d drafting grid' },
    { id: 'ruled-ledger',    name: 'Ruled Notebook Sheet',       tags: 'ruled notebook writing letterhead' },
    { id: 'corner-burst',    name: 'Promo Corner Sunburst',      tags: 'sunburst promo flyer poster' }
  ];

  const CLIPARTS = [
    { id: 'sumie-swash',     name: 'Sumi-e Underline Swoosh', tags: 'brush ink calligraphy swash' },
    { id: 'copper-flourish', name: 'Copperplate Flourish',    tags: 'brush calligraphy scroll flourish' },
    { id: 'chisel-slash',    name: 'Chisel Banner Slash',     tags: 'brush marker banner accent' },
    { id: 'star-divider',    name: 'Star & Rule Divider',     tags: 'divider star line rule' },
    { id: 'leaf-branch',     name: 'Botanical Leaf Accent',   tags: 'botanical nature leaf flourish' },
    { id: 'ribbon-badge',    name: 'Heraldic Ribbon Banner',  tags: 'ribbon banner badge title' },
    { id: 'diamond-rule',    name: 'Diamond Center Rule',     tags: 'divider diamond line rule' },
    { id: 'sparkle-pair',    name: 'Corner Sparkle Cluster',  tags: 'sparkle star corner accent' },
    { id: 'geo-rosette',     name: 'GeoCraft Spiro Rosette',  tags: 'geocraft spiro mandala rosette badge' },
    { id: 'geo-compass',     name: 'Drafting Compass Emblem', tags: 'geocraft compass technical badge' },
    { id: 'wax-seal',        name: 'Scalloped Wax Seal',      tags: 'seal stamp certificate vintage badge' },
    { id: 'scroll-frame',    name: 'Ornate Corner Scroll',    tags: 'scroll corner flourish vintage' },
    { id: 'laurel-wreath',   name: 'Laurel Wreath Crest',     tags: 'award certificate laurel wreath honor' },
    { id: 'ribbon-seal',     name: 'Award Ribbon Seal',       tags: 'award ribbon seal medal certificate' },
    { id: 'artdeco-divider', name: 'Art Deco Fan Divider',    tags: 'artdeco divider fan line geometric' },
    { id: 'paid-stamp',      name: 'Official Stamp Emblem',   tags: 'stamp seal receipt invoice official' }
  ];

  function renderBorder(id, c1, c2, sw, W, H) {
    const p = Math.max(8, sw * 2.5);
    let body = '';
    if (id === 'double-rule') {
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="${sw}"/>` +
             `<rect x="${p + sw * 2.4}" y="${p + sw * 2.4}" width="${W - (p + sw * 2.4) * 2}" height="${H - (p + sw * 2.4) * 2}" fill="none" stroke="${c2}" stroke-width="${Math.max(1, sw * 0.55)}"/>`;
    } else if (id === 'art-deco') {
      const k = Math.min(W, H) * 0.16;
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="${sw}"/>` +
             `<path d="M${p} ${p + k}H${p + k}V${p} M${W - p} ${p + k}H${W - p - k}V${p} M${p} ${H - p - k}H${p + k}V${H - p} M${W - p} ${H - p - k}H${W - p - k}V${H - p}" fill="none" stroke="${c2}" stroke-width="${sw * 1.15}"/>`;
    } else if (id === 'chamfer-box') {
      const k = Math.min(W, H) * 0.14;
      body = `<polygon points="${p + k},${p} ${W - p - k},${p} ${W - p},${p + k} ${W - p},${H - p - k} ${W - p - k},${H - p} ${p + k},${H - p} ${p},${H - p - k} ${p},${p + k}" fill="none" stroke="${c1}" stroke-width="${sw}" stroke-linejoin="miter"/>` +
             `<polygon points="${p + k + 6},${p + 6} ${W - p - k - 6},${p + 6} ${W - p - 6},${p + k + 6} ${W - p - 6},${H - p - k - 6} ${W - p - k - 6},${H - p - 6} ${p + k + 6},${H - p - 6} ${p + 6},${H - p - k - 6} ${p + 6},${p + k + 6}" fill="none" stroke="${c2}" stroke-width="${Math.max(1, sw * 0.5)}"/>`;
    } else if (id === 'notched') {
      const k = Math.min(W, H) * 0.12;
      body = `<path d="M${p + k},${p} H${W - p - k} A${k},${k} 0 0,0 ${W - p},${p + k} V${H - p - k} A${k},${k} 0 0,0 ${W - p - k},${H - p} H${p + k} A${k},${k} 0 0,0 ${p},${H - p - k} V${p + k} A${k},${k} 0 0,0 ${p + k},${p} Z" fill="none" stroke="${c1}" stroke-width="${sw}"/>`;
    } else if (id === 'scallop') {
      let d = '';
      const step = 20;
      for (let x = p; x < W - p - 4; x += step) d += `M${x},${p} Q${x + step / 2},${p - 8} ${Math.min(W - p, x + step)},${p} M${x},${H - p} Q${x + step / 2},${H - p + 8} ${Math.min(W - p, x + step)},${H - p} `;
      for (let y = p; y < H - p - 4; y += step) d += `M${p},${y} Q${p - 8},${y + step / 2} ${p},${Math.min(H - p, y + step)} M${W - p},${y} Q${W - p + 8},${y + step / 2} ${W - p},${Math.min(H - p, y + step)} `;
      body = `<path d="${d}" fill="none" stroke="${c1}" stroke-width="${sw}"/><rect x="${p + 6}" y="${p + 6}" width="${W - (p + 6) * 2}" height="${H - (p + 6) * 2}" fill="none" stroke="${c2}" stroke-width="${Math.max(1, sw * 0.5)}"/>`;
    } else if (id === 'stencil-cut') {
      const g = 18;
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="${sw * 1.4}" stroke-dasharray="${Math.round((W - p * 2) * 0.42)} ${g}"/>`;
    } else if (id === 'medallion') {
      const d = 10;
      const pts = [[p, p], [W - p, p], [W - p, H - p], [p, H - p]];
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="${sw}"/>` +
             pts.map(([x, y]) => `<polygon points="${x},${y - d} ${x + d},${y} ${x},${y + d} ${x - d},${y}" fill="${c2}" stroke="${c1}" stroke-width="1.2"/>`).join('');
    } else if (id === 'vintage-corner') {
      const k = Math.min(W, H) * 0.17;
      body = `<rect x="${p + 4}" y="${p + 4}" width="${W - (p + 4) * 2}" height="${H - (p + 4) * 2}" fill="none" stroke="${c1}" stroke-width="${sw}"/>` +
             `<rect x="${p + 9}" y="${p + 9}" width="${W - (p + 9) * 2}" height="${H - (p + 9) * 2}" fill="none" stroke="${c2}" stroke-width="${Math.max(1, sw * 0.45)}"/>` +
             `<path d="M${p} ${p + k} Q${p + k * 0.5} ${p + k * 0.5} ${p + k} ${p} M${W - p} ${p + k} Q${W - p - k * 0.5} ${p + k * 0.5} ${W - p - k} ${p} M${p} ${H - p - k} Q${p + k * 0.5} ${H - p - k * 0.5} ${p + k} ${H - p} M${W - p} ${H - p - k} Q${W - p - k * 0.5} ${H - p - k * 0.5} ${W - p - k} ${H - p}" fill="none" stroke="${c2}" stroke-width="${sw * 1.15}"/>`;
    } else if (id === 'ticket-stub') {
      const r = 12, cy = H / 2;
      body = `<path d="M${p} ${p} H${W - p} V${cy - r} A${r} ${r} 0 0 0 ${W - p} ${cy + r} V${H - p} H${p} V${cy + r} A${r} ${r} 0 0 0 ${p} ${cy - r} Z" fill="none" stroke="${c1}" stroke-width="${sw}" stroke-dasharray="6 4"/>` +
             `<line x1="${p + 10}" y1="${p + 8}" x2="${W - p - 10}" y2="${p + 8}" stroke="${c2}" stroke-width="1.2"/>` +
             `<line x1="${p + 10}" y1="${H - p - 8}" x2="${W - p - 10}" y2="${H - p - 8}" stroke="${c2}" stroke-width="1.2"/>`;
    } else if (id === 'editorial-bar') {
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${sw * 2.4}" fill="${c1}"/>` +
             `<rect x="${p}" y="${p + sw * 3.4}" width="${W - p * 2}" height="${Math.max(1, sw * 0.7)}" fill="${c2}"/>` +
             `<rect x="${p}" y="${H - p - sw * 2.4}" width="${W - p * 2}" height="${sw * 2.4}" fill="${c1}"/>` +
             `<line x1="${p}" y1="${p}" x2="${p}" y2="${H - p}" stroke="${c1}" stroke-width="0.9" opacity="0.4"/>` +
             `<line x1="${W - p}" y1="${p}" x2="${W - p}" y2="${H - p}" stroke="${c1}" stroke-width="0.9" opacity="0.4"/>`;
    } else if (id === 'ribbon-frame') {
      const k = Math.min(W, H) * 0.16;
      body = `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="${sw}"/>` +
             `<polygon points="${p},${p} ${p + k},${p} ${p},${p + k}" fill="${c2}"/>` +
             `<polygon points="${W - p},${p} ${W - p - k},${p} ${W - p},${p + k}" fill="${c2}"/>` +
             `<polygon points="${p},${H - p} ${p + k},${H - p} ${p},${H - p - k}" fill="${c2}"/>` +
             `<polygon points="${W - p},${H - p} ${W - p - k},${H - p} ${W - p},${H - p - k}" fill="${c2}"/>`;
    } else {
      let d1 = 'M', d2 = 'M';
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, x = p + t * (W - p * 2), dy = Math.sin(t * Math.PI * 10) * 5;
        d1 += `${x.toFixed(1)},${(p + dy).toFixed(1)} `;
        d2 += `${x.toFixed(1)},${(H - p - dy).toFixed(1)} `;
      }
      body = `<path d="${d1}" fill="none" stroke="${c1}" stroke-width="${sw}"/><path d="${d2}" fill="none" stroke="${c2}" stroke-width="${sw}"/>` +
             `<line x1="${p}" y1="${p}" x2="${p}" y2="${H - p}" stroke="${c1}" stroke-width="${sw}"/><line x1="${W - p}" y1="${p}" x2="${W - p}" y2="${H - p}" stroke="${c1}" stroke-width="${sw}"/>`;
    }
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`,
      css: '',
      width: W,
      height: H
    };
  }

  function renderBackground(id, c1, c2, W, H) {
    let body = '', css = '';
    if (id === 'ledger-zebra') {
      body = `<rect width="${W}" height="${H}" fill="#ffffff"/>` +
             Array.from({ length: Math.ceil(H / 28) }, (_, i) => i % 2 === 0 ? `<rect y="${i * 28}" width="${W}" height="14" fill="${c1}" opacity="0.14"/>` : '').join('') +
             `<rect width="${W}" height="24" fill="${c1}" opacity="0.88"/><line x1="0" y1="24" x2="${W}" y2="24" stroke="${c2}" stroke-width="2"/>`;
      css = `background: repeating-linear-gradient(180deg, ${c1}22 0 14px, transparent 14px 28px);`;
    } else if (id === 'dot-grid') {
      body = `<defs><pattern id="dk_dot" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1.4" fill="${c1}" opacity="0.42"/></pattern></defs><rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="${H}" fill="url(#dk_dot)"/>`;
      css = `background-color: #ffffff; background-image: radial-gradient(${c1}66 1.2px, transparent 1.2px); background-size: 18px 18px;`;
    } else if (id === 'graph-sheet') {
      body = `<defs><pattern id="dk_gr" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="${c1}" stroke-width="0.8" opacity="0.28"/></pattern></defs><rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="${H}" fill="url(#dk_gr)"/>`;
      css = `background-color: #ffffff; background-image: linear-gradient(${c1}38 1px, transparent 1px), linear-gradient(90deg, ${c1}38 1px, transparent 1px); background-size: 20px 20px;`;
    } else if (id === 'linen-paper') {
      body = `<defs><pattern id="dk_ln" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 6h12M6 0v12" stroke="${c2}" stroke-width="0.6" opacity="0.22"/></pattern></defs><rect width="${W}" height="${H}" fill="${c1}" opacity="0.16"/><rect width="${W}" height="${H}" fill="url(#dk_ln)"/>`;
      css = `background-color: ${c1}26; background-image: repeating-linear-gradient(0deg, ${c2}22 0 1px, transparent 1px 8px), repeating-linear-gradient(90deg, ${c2}22 0 1px, transparent 1px 8px);`;
    } else if (id === 'blueprint') {
      body = `<defs><pattern id="dk_bp" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#ffffff" stroke-width="0.7" opacity="0.28"/></pattern></defs><rect width="${W}" height="${H}" fill="${c1}"/><rect width="${W}" height="${H}" fill="url(#dk_bp)"/>`;
      css = `background-color: ${c1}; background-image: linear-gradient(rgba(255,255,255,.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.22) 1px, transparent 1px); background-size: 24px 24px;`;
    } else if (id === 'header-grad') {
      body = `<defs><linearGradient id="dk_hg" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="${W}" height="${H}" rx="6" fill="url(#dk_hg)"/>`;
      css = `background: linear-gradient(90deg, ${c1}, ${c2});`;
    } else if (id === 'radial-aura') {
      body = `<defs><radialGradient id="dk_ra" cx="50%" cy="50%" r="65%"><stop offset="0%" stop-color="${c2}" stop-opacity="0.45"/><stop offset="100%" stop-color="${c1}" stop-opacity="0.06"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#dk_ra)"/>`;
      css = `background: radial-gradient(circle at 50% 50%, ${c2}66, ${c1}11);`;
    } else if (id === 'parchment-cream') {
      body = `<defs><radialGradient id="dk_pc" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#fffdf8"/><stop offset="82%" stop-color="${c2}" stop-opacity="0.16"/><stop offset="100%" stop-color="${c1}" stop-opacity="0.24"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#dk_pc)"/>` +
             Array.from({ length: 5 }, (_, i) => `<path d="M0 ${24 + i * 32} Q${W * 0.25} ${12 + i * 32} ${W * 0.5} ${24 + i * 32} T${W} ${24 + i * 32}" fill="none" stroke="${c2}" stroke-width="0.8" opacity="0.2"/>`).join('');
      css = `background: radial-gradient(circle, #fffdf8 0%, ${c2}28 82%, ${c1}38 100%);`;
    } else if (id === 'isometric-grid') {
      body = `<defs><pattern id="dk_iso" width="32" height="18.5" patternUnits="userSpaceOnUse"><path d="M0 9.25 L16 0 L32 9.25 L16 18.5 Z" fill="none" stroke="${c1}" stroke-width="0.7" opacity="0.28"/></pattern></defs><rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="${H}" fill="url(#dk_iso)"/>`;
      css = `background-color: #ffffff; background-image: linear-gradient(30deg, ${c1}24 1px, transparent 1px), linear-gradient(150deg, ${c1}24 1px, transparent 1px); background-size: 28px 16px;`;
    } else if (id === 'ruled-ledger') {
      body = `<rect width="${W}" height="${H}" fill="#fffdf9"/>` +
             Array.from({ length: Math.ceil(H / 20) }, (_, i) => `<line x1="0" y1="${20 + i * 20}" x2="${W}" y2="${20 + i * 20}" stroke="${c1}" stroke-width="0.75" opacity="0.26"/>`).join('') +
             `<line x1="34" y1="0" x2="34" y2="${H}" stroke="${c2}" stroke-width="1.2" opacity="0.55"/>`;
      css = `background-color: #fffdf9; background-image: repeating-linear-gradient(180deg, transparent 0 19px, ${c1}33 19px 20px);`;
    } else if (id === 'corner-burst') {
      let rays = '';
      for (let i = 0; i < 10; i++) {
        const a1 = (i * 9) * Math.PI / 180, a2 = (i * 9 + 4.5) * Math.PI / 180;
        const R = Math.hypot(W, H);
        rays += `<polygon points="0,0 ${(Math.cos(a1) * R).toFixed(1)},${(Math.sin(a1) * R).toFixed(1)} ${(Math.cos(a2) * R).toFixed(1)},${(Math.sin(a2) * R).toFixed(1)}" fill="${i % 2 ? c2 : c1}" opacity="0.14"/>`;
      }
      body = `<rect width="${W}" height="${H}" fill="#ffffff"/>${rays}`;
      css = `background: repeating-conic-gradient(from 0deg at 0% 0%, ${c1}22 0 9deg, ${c2}18 9deg 18deg);`;
    } else {
      body = `<defs><pattern id="dk_dg" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="${c1}" stroke-width="2" opacity="0.24"/></pattern></defs><rect width="${W}" height="${H}" fill="#ffffff"/><rect width="${W}" height="${H}" fill="url(#dk_dg)"/>`;
      css = `background: repeating-linear-gradient(45deg, ${c1}26 0 2px, transparent 2px 12px);`;
    }
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`,
      css: css,
      width: W,
      height: H
    };
  }

  function renderClipart(id, c1, c2, W, H) {
    let body = '';
    const cy = H / 2, cx = W / 2;
    const BS = window.FontCraftBrushStudio;
    // Use our unified FontCraftBrushStudio engine for natural-media brush swashes & stamp trails!
    if (BS && (id === 'sumie-swash' || id === 'copper-flourish' || id === 'chisel-slash')) {
      const S = 4;
      const pts = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const x = 18 + t * (W - 36);
        const y = id === 'chisel-slash'
          ? (H - 18 - t * (H - 36))
          : (cy + Math.sin(t * Math.PI * 2) * (id === 'copper-flourish' ? 20 : 12));
        pts.push({ x: x * S, y: -y * S, p: 0.25 + 0.75 * Math.sin(t * Math.PI) });
      }
      const pk = id === 'sumie-swash' ? 'sumie' : (id === 'copper-flourish' ? 'copperplate' : 'chisel');
      const opt = BS.cleanOptions(Object.assign({}, BS.presetOptions(pk), { size: id === 'chisel-slash' ? 54 : 44, seed: 7 }));
      const contours = BS.strokeToContours(pts, false, opt);
      const ds = contours.filter((c) => c && c.length >= 3).map((c) => 'M' + c.map((q) => (q.x / S).toFixed(1) + ',' + (-q.y / S).toFixed(1)).join('L') + 'Z').join(' ');
      if (ds) body = `<path d="${ds}" fill="${c1}" fill-rule="nonzero"/>`;
    }
    if (!body) {
      if (id === 'sumie-swash') {
        body = `<path d="M20 ${cy + 10} C${W * 0.28} ${cy - 18}, ${W * 0.68} ${cy + 26}, ${W - 18} ${cy - 4} C${W * 0.66} ${cy + 14}, ${W * 0.28} ${cy - 4}, 20 ${cy + 14} Z" fill="${c1}"/>`;
      } else if (id === 'copper-flourish') {
        body = `<path d="M22 ${cy + 6} C${W * 0.24} ${cy - 28}, ${W * 0.44} ${cy + 28}, ${cx} ${cy} C${W * 0.56} ${cy - 28}, ${W * 0.76} ${cy + 28}, ${W - 22} ${cy - 6}" fill="none" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/>` +
               `<circle cx="${cx}" cy="${cy}" r="5" fill="${c2}"/>`;
      } else if (id === 'chisel-slash') {
        body = `<polygon points="24,${H - 22} ${W - 36},18 ${W - 18},28 42,${H - 12}" fill="${c1}"/><polygon points="36,${H - 12} ${W - 24},26 ${W - 16},32 46,${H - 6}" fill="${c2}" opacity="0.75"/>`;
      } else if (id === 'star-divider') {
        const st = (x, y, r) => {
          const pts = [];
          for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`); }
          return `<polygon points="${pts.join(' ')}" fill="${c2}" stroke="${c1}" stroke-width="1.2"/>`;
        };
        body = `<line x1="20" y1="${cy}" x2="${cx - 24}" y2="${cy}" stroke="${c1}" stroke-width="2.2"/><line x1="${cx + 24}" y1="${cy}" x2="${W - 20}" y2="${cy}" stroke="${c1}" stroke-width="2.2"/>` +
               st(cx, cy, 15) + st(cx - 34, cy, 7) + st(cx + 34, cy, 7);
      } else if (id === 'leaf-branch') {
        body = `<path d="M24 ${cy + 6} Q${cx} ${cy - 12} ${W - 24} ${cy + 4}" fill="none" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/>` +
               [0.24, 0.42, 0.60, 0.76].map((t, i) => {
                 const lx = 24 + t * (W - 48), dir = i % 2 === 0 ? -1 : 1;
                 return `<path d="M${lx} ${cy} Q${lx + 10} ${cy + dir * 22} ${lx + 24} ${cy + dir * 10} Q${lx + 12} ${cy + dir * 2} ${lx} ${cy} Z" fill="${i % 2 === 0 ? c1 : c2}"/>`;
               }).join('');
      } else if (id === 'ribbon-badge') {
        body = `<polygon points="18,${cy - 10} 56,${cy - 10} 56,${cy + 22} 18,${cy + 22} 32,${cy + 6}" fill="${c2}"/>` +
               `<polygon points="${W - 18},${cy - 10} ${W - 56},${cy - 10} ${W - 56},${cy + 22} ${W - 18},${cy + 22} ${W - 32},${cy + 6}" fill="${c2}"/>` +
               `<rect x="44" y="${cy - 20}" width="${W - 88}" height="36" rx="5" fill="${c1}"/>`;
      } else if (id === 'diamond-rule') {
        body = `<line x1="20" y1="${cy}" x2="${W - 20}" y2="${cy}" stroke="${c1}" stroke-width="2"/>` +
               `<polygon points="${cx},${cy - 14} ${cx + 18},${cy} ${cx},${cy + 14} ${cx - 18},${cy}" fill="${c2}" stroke="${c1}" stroke-width="2"/>`;
      } else if (id === 'geo-rosette') {
        let d = 'M';
        for (let i = 0; i <= 120; i++) {
          const t = (i / 120) * Math.PI * 2;
          const r = 28 + 14 * Math.cos(8 * t);
          d += `${(cx + Math.cos(t) * r).toFixed(1)},${(cy + Math.sin(t) * r).toFixed(1)} `;
        }
        body = `<path d="${d}Z" fill="none" stroke="${c1}" stroke-width="2.2"/><circle cx="${cx}" cy="${cy}" r="14" fill="${c2}" opacity="0.85"/><circle cx="${cx}" cy="${cy}" r="6" fill="${c1}"/>`;
      } else if (id === 'geo-compass') {
        body = `<circle cx="${cx}" cy="${cy}" r="36" fill="none" stroke="${c1}" stroke-width="2" stroke-dasharray="4 3"/>` +
               `<polygon points="${cx},${cy - 42} ${cx + 9},${cy} ${cx},${cy + 42} ${cx - 9},${cy}" fill="${c1}"/>` +
               `<polygon points="${cx - 42},${cy} ${cx},${cy - 9} ${cx + 42},${cy} ${cx},${cy + 9}" fill="${c2}"/>` +
               `<circle cx="${cx}" cy="${cy}" r="5" fill="#fff" stroke="${c1}" stroke-width="2"/>`;
      } else if (id === 'wax-seal') {
        let d = 'M';
        for (let i = 0; i <= 72; i++) {
          const t = (i / 72) * Math.PI * 2;
          const r = 34 + 4 * Math.sin(18 * t);
          d += `${(cx + Math.cos(t) * r).toFixed(1)},${(cy + Math.sin(t) * r).toFixed(1)} `;
        }
        body = `<path d="${d}Z" fill="${c1}"/><circle cx="${cx}" cy="${cy}" r="25" fill="none" stroke="${c2}" stroke-width="2.2"/>` +
               `<polygon points="${cx},${cy - 14} ${cx + 4},${cy - 4} ${cx + 14},${cy - 4} ${cx + 6},${cy + 3} ${cx + 9},${cy + 13} ${cx},${cy + 7} ${cx - 9},${cy + 13} ${cx - 6},${cy + 3} ${cx - 14},${cy - 4} ${cx - 4},${cy - 4}" fill="${c2}"/>`;
      } else if (id === 'scroll-frame') {
        body = `<path d="M24 ${cy + 24} C24 ${cy - 20}, 70 ${cy - 26}, ${cx} ${cy - 18} C${W - 70} ${cy - 26}, ${W - 24} ${cy - 20}, ${W - 24} ${cy + 24}" fill="none" stroke="${c1}" stroke-width="3" stroke-linecap="round"/>` +
               `<path d="M40 ${cy + 18} C44 ${cy - 8}, 86 ${cy - 14}, ${cx} ${cy - 8} C${W - 86} ${cy - 14}, ${W - 44} ${cy - 8}, ${W - 40} ${cy + 18}" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>` +
               `<circle cx="${cx}" cy="${cy - 18}" r="5" fill="${c2}" stroke="${c1}" stroke-width="1.5"/>`;
      } else if (id === 'laurel-wreath') {
        let leaves = '';
        for (let i = 0; i < 7; i++) {
          const a = -0.35 + i * 0.34;
          const lx = cx - 42 * Math.cos(a), ly = cy + 28 * Math.sin(a);
          const rx = cx + 42 * Math.cos(a), ry = ly;
          leaves += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="9" ry="4" transform="rotate(${(-55 + i * 16).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})" fill="${i % 2 ? c2 : c1}"/>`;
          leaves += `<ellipse cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" rx="9" ry="4" transform="rotate(${(55 - i * 16).toFixed(0)} ${rx.toFixed(1)} ${ry.toFixed(1)})" fill="${i % 2 ? c2 : c1}"/>`;
        }
        body = `<path d="M${cx - 10} ${cy + 36} Q${cx - 52} ${cy + 14} ${cx - 34} ${cy - 28}" fill="none" stroke="${c1}" stroke-width="2.2"/>` +
               `<path d="M${cx + 10} ${cy + 36} Q${cx + 52} ${cy + 14} ${cx + 34} ${cy - 28}" fill="none" stroke="${c1}" stroke-width="2.2"/>` +
               leaves +
               `<polygon points="${cx},${cy - 40} ${cx + 4},${cy - 30} ${cx + 14},${cy - 30} ${cx + 6},${cy - 23} ${cx + 9},${cy - 13} ${cx},${cy - 19} ${cx - 9},${cy - 13} ${cx - 6},${cy - 23} ${cx - 14},${cy - 30} ${cx - 4},${cy - 30}" fill="${c2}"/>`;
      } else if (id === 'ribbon-seal') {
        let d = 'M';
        for (let i = 0; i <= 48; i++) {
          const t = (i / 48) * Math.PI * 2, r = 27 + 4 * Math.sin(16 * t);
          d += `${(cx + Math.cos(t) * r).toFixed(1)},${(cy - 12 + Math.sin(t) * r).toFixed(1)} `;
        }
        body = `<polygon points="${cx - 16},${cy + 6} ${cx - 4},${cy + 6} ${cx - 8},${cy + 46} ${cx - 16},${cy + 36} ${cx - 24},${cy + 46}" fill="${c2}"/>` +
               `<polygon points="${cx + 4},${cy + 6} ${cx + 16},${cy + 6} ${cx + 24},${cy + 46} ${cx + 16},${cy + 36} ${cx + 8},${cy + 46}" fill="${c2}"/>` +
               `<path d="${d}Z" fill="${c1}"/><circle cx="${cx}" cy="${cy - 12}" r="18" fill="none" stroke="${c2}" stroke-width="2.2"/>` +
               `<circle cx="${cx}" cy="${cy - 12}" r="8" fill="${c2}"/>`;
      } else if (id === 'artdeco-divider') {
        let rays = '';
        for (let i = -3; i <= 3; i++) {
          const ang = (i * 18 - 90) * Math.PI / 180;
          rays += `<line x1="${cx}" y1="${cy + 12}" x2="${(cx + Math.cos(ang) * 32).toFixed(1)}" y2="${(cy + 12 + Math.sin(ang) * 32).toFixed(1)}" stroke="${i % 2 ? c2 : c1}" stroke-width="2"/>`;
        }
        body = `<line x1="20" y1="${cy + 12}" x2="${W - 20}" y2="${cy + 12}" stroke="${c1}" stroke-width="2.2"/>` +
               `<line x1="36" y1="${cy + 17}" x2="${W - 36}" y2="${cy + 17}" stroke="${c2}" stroke-width="1"/>` +
               rays + `<path d="M${cx - 22} ${cy + 12} A22 22 0 0 1 ${cx + 22} ${cy + 12} Z" fill="${c1}" opacity="0.18"/>`;
      } else if (id === 'paid-stamp') {
        body = `<circle cx="${cx}" cy="${cy}" r="36" fill="none" stroke="${c1}" stroke-width="3.2"/>` +
               `<circle cx="${cx}" cy="${cy}" r="29" fill="none" stroke="${c2}" stroke-width="1.4" stroke-dasharray="4 3"/>` +
               `<rect x="${cx - 46}" y="${cy - 11}" width="92" height="22" rx="4" fill="${c1}"/>` +
               `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="11.5" font-weight="800" letter-spacing="2">OFFICIAL</text>`;
      } else {
        const sp = (x, y, r, col) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="${col}"/>`;
        body = sp(cx, cy, 24, c1) + sp(cx - 42, cy - 12, 12, c2) + sp(cx + 42, cy + 12, 14, c2) + sp(cx + 26, cy - 22, 8, c1);
      }
    }
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`,
      css: '',
      width: W,
      height: H
    };
  }

  function renderItem(kind, id, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const c1 = o.primary || '#1e3a8a';
    const c2 = o.accent || '#f59e0b';
    const sw = Number(o.strokeW) || 3;
    if (kind === 'fineart' && window.CraftArtFoundry) {
      return window.CraftArtFoundry.renderFineArt(id, { primary: c1, accent: c2, width: o.width || 320, height: o.height || 200 });
    }
    if (kind === 'border') return Object.assign({ kind, id, title: (BORDERS.find((x) => x.id === id) || {}).name || id }, renderBorder(id, c1, c2, sw, o.width || 320, o.height || 180));
    if (kind === 'background') return Object.assign({ kind, id, title: (BACKGROUNDS.find((x) => x.id === id) || {}).name || id }, renderBackground(id, c1, c2, o.width || 320, o.height || 180));
    return Object.assign({ kind: 'clipart', id, title: (CLIPARTS.find((x) => x.id === id) || {}).name || id }, renderClipart(id, c1, c2, o.width || 320, o.height || 110));
  }

  function ensureStyle() {
    if (document.getElementById('craft-design-kit-css')) return;
    const s = document.createElement('style');
    s.id = 'craft-design-kit-css';
    s.textContent = `
      .cdk-ov{position:fixed;inset:0;z-index:99985;background:rgba(15,23,42,.52);display:flex;align-items:center;justify-content:center;padding:16px;font:13px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a}
      .cdk-box{width:min(820px,96vw);max-height:86vh;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 20px 50px rgba(15,23,42,.3);display:flex;flex-direction:column;overflow:hidden}
      .cdk-hd{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0}
      .cdk-hd b{font-size:14px;color:#1e3a8a;margin-right:auto}
      .cdk-tabs{display:flex;gap:6px;padding:8px 14px;border-bottom:1px solid #e2e8f0;background:#fff;align-items:center;flex-wrap:wrap}
      .cdk-tab{padding:4px 12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;font-weight:600;color:#334155}
      .cdk-tab.on{background:#2563eb;color:#fff;border-color:#2563eb}
      .cdk-sw{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:#475569;margin-left:auto}
      .cdk-chip{width:24px;height:22px;border:1px solid #94a3b8;border-radius:4px;cursor:pointer;padding:0}
      .cdk-grid{flex:1;overflow:auto;padding:12px 14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;align-content:start}
      .cdk-card{border:1px solid #e2e8f0;border-radius:8px;padding:8px;background:#fff;display:flex;flex-direction:column;gap:6px;cursor:pointer}
      .cdk-card:hover{border-color:#2563eb;box-shadow:0 2px 10px rgba(37,99,235,.12)}
      .cdk-pv{height:96px;border:1px solid #f1f5f9;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:repeating-conic-gradient(#f8fafc 0% 25%,#ffffff 0% 50%) 50%/12px 12px}
      .cdk-pv svg{max-width:96%;max-height:90%;display:block}
      .cdk-name{font-size:12px;font-weight:600;color:#0f172a;display:flex;justify-content:space-between;align-items:center}
      .cdk-btn{font:11px system-ui;padding:3px 8px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;cursor:pointer;color:#1e293b}
      .cdk-btn:hover{border-color:#2563eb;color:#2563eb}
    `;
    document.head.appendChild(s);
  }

  function open(opts) {
    ensureStyle();
    const o = opts && typeof opts === 'object' ? opts : {};
    let tab = o.tab || 'border';
    let c1 = o.primary || '#1e3a8a';
    let c2 = o.accent || '#f59e0b';
    let sw = Number(o.strokeW) || 3;
    let curQ = '';
    const placeCfg = {
      sizePct: Number(o.sizePct) || (tab === 'clipart' ? 36 : 92),
      dpi: Number(o.dpi) || 300,
      mode: o.mode || (tab === 'background' ? 'back' : 'free')
    };

    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'cdk-ov';
      const placeHtml = o.showPlacement ? `
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 14px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;font-size:11.5px;align-items:center;color:#334155">
            <b>Insert Layer:</b>
            <label style="display:inline-flex;align-items:center;gap:4px">Size
              <select class="cdk-p-size" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="25">25% (Badge)</option>
                <option value="38"${placeCfg.sizePct <= 45 ? ' selected' : ''}>38% (Accent)</option>
                <option value="55">55% (Medium)</option>
                <option value="92"${placeCfg.sizePct > 55 ? ' selected' : ''}>92% (Full Page)</option>
              </select>
            </label>
            <label style="display:inline-flex;align-items:center;gap:4px">Print DPI
              <select class="cdk-p-dpi" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="150">150 DPI (Draft)</option>
                <option value="300" selected>300 DPI (Print)</option>
                <option value="600">600 DPI (Press)</option>
                <option value="1200">1200 DPI (Ultra)</option>
                <option value="2400">2400 DPI (Photo/Plate)</option>
              </select>
            </label>
            <label style="display:inline-flex;align-items:center;gap:4px">Placement
              <select class="cdk-p-mode" style="font:inherit;padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">
                <option value="free" selected>Free Layer (Over · No Wrap)</option>
                <option value="behind">Behind Selected Layer</option>
                <option value="inside">Clip Inside Selected Shape</option>
                <option value="exclude">Exclude / Wrap Text Around</option>
                <option value="back">Send to Page Background</option>
              </select>
            </label>
          </div>` : '';
      ov.innerHTML = `
        <div class="cdk-box" role="dialog" aria-label="Craft Design Kit">
          <div class="cdk-hd">
            <b>🎨 Craft Design Kit · Borders, Sheet Backgrounds &amp; Clipart</b>
            <button type="button" class="cdk-btn" data-act="close">✕ Close</button>
          </div>
          ${placeHtml}
          <div class="cdk-tabs">
            <button type="button" class="cdk-tab${tab === 'border' ? ' on' : ''}" data-tab="border">🖼 Borders &amp; Corners</button>
            <button type="button" class="cdk-tab${tab === 'background' ? ' on' : ''}" data-tab="background">📊 Table &amp; Sheet Backgrounds</button>
            <button type="button" class="cdk-tab${tab === 'clipart' ? ' on' : ''}" data-tab="clipart">✨ Clipart &amp; Brush Accents</button>
            ${window.CraftArtFoundry ? `<button type="button" class="cdk-tab${tab === 'fineart' ? ' on' : ''}" data-tab="fineart">🏛 Fine Print &amp; Guilloché</button>` : ''}
            <span class="cdk-sw">
              <input type="search" class="cdk-q" placeholder="Filter kit…" style="padding:3px 7px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-size:11.5px;width:110px">
              <button type="button" class="cdk-btn cdk-go" style="background:#2563eb;color:#fff;border-color:#1d4ed8;font-weight:700" title="Pull up ONLY matching items">▶ Go</button>
              <label style="display:inline-flex;align-items:center;gap:3px" title="Border / Line Weight">W<input type="range" class="cdk-w" min="1" max="9" step="0.5" value="${sw}" style="width:52px"></label>
              <span>Primary</span><button type="button" class="cdk-chip" data-col="c1" style="background:${c1}" title="Pick Primary Color (Craft Color Tool)"></button>
              <span>Accent</span><button type="button" class="cdk-chip" data-col="c2" style="background:${c2}" title="Pick Accent Color (Craft Color Tool)"></button>
            </span>
          </div>
          <div class="cdk-grid"></div>
        </div>
      `;
      document.body.appendChild(ov);
      const grid = ov.querySelector('.cdk-grid');

      function close(val) {
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(val || null);
      }
      function onKey(e) { if (e.key === 'Escape') close(null); }
      document.addEventListener('keydown', onKey);

      function paint() {
        grid.innerHTML = '';
        const q = curQ.toLowerCase();
        const rawList = tab === 'border' ? BORDERS
          : (tab === 'background' ? BACKGROUNDS
          : (tab === 'fineart' && window.CraftArtFoundry ? window.CraftArtFoundry.FINE_ARTS : CLIPARTS));
        const list = q ? rawList.filter((it) => (it.name + ' ' + it.id + ' ' + (it.tags || '')).toLowerCase().includes(q)) : rawList;
        if (!list.length) {
          grid.innerHTML = '<div style="grid-column:1/-1;padding:24px;text-align:center;color:#64748b">No matching Design Kit items.</div>';
          return;
        }
        for (const item of list) {
          const out = renderItem(tab, item.id, { primary: c1, accent: c2, strokeW: sw });
          out.craftMeta = { app: 'designkit', tab, id: item.id, primary: c1, accent: c2, strokeW: sw };
          const card = document.createElement('div');
          card.className = 'cdk-card';
          card.innerHTML = `
            <div class="cdk-pv">${out.svg}</div>
            <div class="cdk-name"><span>${item.name}</span><button type="button" class="cdk-btn">Insert</button></div>
          `;
          card.addEventListener('click', () => {
            if (window.CraftBus && typeof window.CraftBus.send === 'function') {
              window.CraftBus.send(out.kind, { title: out.title, svg: out.svg, css: out.css, width: out.width, height: out.height, craftMeta: out.craftMeta, from: 'Design Kit' });
            }
            if (typeof o.onInsert === 'function') o.onInsert(out, Object.assign({}, placeCfg));
            close(out);
          });
          grid.appendChild(card);
        }
      }

      const qInp = ov.querySelector('.cdk-q');
      const goBtn = ov.querySelector('.cdk-go');
      const wInp = ov.querySelector('.cdk-w');
      const pSize = ov.querySelector('.cdk-p-size');
      const pDpi = ov.querySelector('.cdk-p-dpi');
      const pMode = ov.querySelector('.cdk-p-mode');
      if (pSize) pSize.addEventListener('change', () => { placeCfg.sizePct = Number(pSize.value) || 38; });
      if (pDpi) pDpi.addEventListener('change', () => { placeCfg.dpi = Number(pDpi.value) || 300; });
      if (pMode) pMode.addEventListener('change', () => { placeCfg.mode = pMode.value || 'free'; });
      const runGo = () => { curQ = (qInp ? qInp.value : '').trim(); paint(); };
      if (qInp) {
        qInp.addEventListener('input', runGo);
        qInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runGo(); } });
      }
      if (goBtn) goBtn.addEventListener('click', runGo);
      if (wInp) wInp.addEventListener('input', () => { sw = Number(wInp.value) || 3; paint(); });

      ov.querySelectorAll('.cdk-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          tab = btn.dataset.tab;
          ov.querySelectorAll('.cdk-tab').forEach((b) => b.classList.toggle('on', b === btn));
          paint();
        });
      });

      ov.querySelectorAll('.cdk-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const which = chip.dataset.col;
          const cur = which === 'c1' ? c1 : c2;
          if (window.CraftColorTool && typeof window.CraftColorTool.open === 'function') {
            window.CraftColorTool.open({
              value: cur,
              onChange: (col) => {
                if (!col || !col.hex) return;
                if (which === 'c1') c1 = col.hex; else c2 = col.hex;
                chip.style.background = col.hex;
                paint();
              }
            }).then((picked) => {
              if (!picked || !picked.hex) return;
              if (which === 'c1') c1 = picked.hex; else c2 = picked.hex;
              chip.style.background = picked.hex;
              paint();
            });
          }
        });
      });

      ov.addEventListener('click', (e) => {
        if (e.target === ov || e.target.closest('[data-act="close"]')) close(null);
      });
      paint();
    });
  }

  window.CraftDesignKit = { open, renderItem, BORDERS, BACKGROUNDS, CLIPARTS };
})();
