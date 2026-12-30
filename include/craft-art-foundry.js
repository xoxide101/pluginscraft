/* 🏛 Craft Art Foundry (craft-art-foundry.js)
 * High-craft procedural vector illustration & fine-print engraving engine for the entire Craft Suite
 * (PressCraft, CraftFX, DesignCraft, WordCraft, DeckCraft, FontCraft).
 *
 * Methods:
 *   1. Guilloché Banknote Security Rosette (nested hypotrochoid + epitrochoid moiré linework)
 *   2. 3D Embossed Gold/Metallic Foil Seal (radial specular sheen, fluted scallop, pleated silk tails)
 *   3. Art Nouveau Botanical Corner Vine (layered cubic Bezier stems, veined leaves & gilded buds)
 *   4. Baroque Heraldic Shield & Scroll Crest (quartered shield, acanthus mantling & unfurled banner)
 *   5. Engraved Woodblock Sunburst Horizon (woodcut mountain ridges, sun rays & stippled clouds)
 *   6. Architectural Art Deco Archway (stepped ziggurat columns, sunburst fan & geometric keystone)
 *   7. Illuminated Manuscript Frame (gilded corner medallions, vine tracery & drop-cap cartouche)
 *   8. Celestial Astrolabe & Compass Rose (graduated degree ring, ecliptic arcs, 16-point rose & stars)
 *   9. Seigaiha Woodblock Wave Panel (traditional concentric Japanese wave pattern with gold crests)
 *  10. Botanical Laurel & Silk Ribbon Medallion (layered dual-tone foliage, berries & pleated scroll)
 *
 * 100% offline. Every artwork scales crisply to 300 / 600 / 1200 DPI print resolution.
 */
(function () {
  'use strict';
  if (window.CraftArtFoundry) return;

  const FINE_ARTS = [
    { id: 'guilloche-rosette', name: 'Banknote Guilloché Rosette',    tags: 'guilloche security banknote diploma certificate mandala' },
    { id: 'foil-seal-3d',      name: '3D Embossed Foil & Silk Seal',  tags: 'foil gold seal award ribbon certificate 3d' },
    { id: 'nouveau-vine',      name: 'Art Nouveau Botanical Corner',  tags: 'art nouveau botanical vine corner filigree frame' },
    { id: 'heraldic-crest',    name: 'Baroque Heraldic Shield Crest', tags: 'heraldic crest shield banner coat of arms award' },
    { id: 'woodblock-horizon', name: 'Engraved Woodblock Horizon',    tags: 'woodblock engraving mountain sun poster landscape' },
    { id: 'deco-archway',      name: 'Art Deco Grand Archway',        tags: 'art deco arch poster architecture gala frame' },
    { id: 'illuminated-frame', name: 'Illuminated Manuscript Border', tags: 'illuminated medieval manuscript book border gold' },
    { id: 'celestial-astro',   name: 'Celestial Astrolabe Compass',   tags: 'astrolabe compass astronomy calendar vintage map' },
    { id: 'seigaiha-panel',    name: 'Seigaiha Woodblock Waves',      tags: 'japanese wave seigaiha pattern woodblock background' },
    { id: 'botanical-medal',   name: 'Botanical Wreath & Silk Scroll',tags: 'wreath laurel ribbon wedding certificate invitation' },
    { id: 'bauhaus-poster',    name: 'Bauhaus Constructivist Art',    tags: 'bauhaus swiss modern geometric poster exhibition' },
    { id: 'stained-glass',     name: 'Gothic Rose Window Mandala',    tags: 'gothic stained glass rose window mandala cathedral' },
    { id: 'ukiyoe-fuji',       name: 'Ukiyo-e Wave & Mountain Print', tags: 'ukiyoe japanese woodblock wave mountain poster' },
    { id: 'botanical-etching', name: 'Copperplate Botanical Plate',   tags: 'botanical etching engraving fern floral vintage' },
    { id: 'celtic-knot',       name: 'Celtic Interlace Medallion',    tags: 'celtic knot interlace heritage certificate seal' },
    { id: 'deco-skyline',      name: 'Art Deco Metropolis Skyline',   tags: 'art deco skyline city searchlights poster newsletter' }
  ];

  function uid(prefix) {
    return (prefix || 'caf') + '_' + Math.random().toString(36).slice(2, 7);
  }

  function hypotrochoidPath(cx, cy, R, r, d, steps) {
    const pts = [];
    const n = steps || 360;
    const laps = 3;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2 * laps;
      const x = cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      pts.push((i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1));
    }
    return pts.join(' ') + ' Z';
  }

  function renderGuillocheRosette(c1, c2, W, H) {
    const cx = W / 2, cy = H / 2, rad = Math.min(W, H) * 0.44;
    const gId = uid('gr');
    let waves = '';
    // 6 nested phase-shifted guilloché rings creating authentic security-print moiré
    for (let k = 0; k < 6; k++) {
      const phase = (k / 6) * Math.PI;
      const amp = rad * (0.065 + (k % 2) * 0.025);
      const baseR = rad * (0.86 - k * 0.065);
      let d = 'M';
      const N = 240;
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2;
        const rr = baseR + amp * Math.sin(18 * t + phase) + (amp * 0.35) * Math.cos(36 * t - phase);
        d += `${(cx + Math.cos(t) * rr).toFixed(1)},${(cy + Math.sin(t) * rr).toFixed(1)} `;
      }
      waves += `<path d="${d}Z" fill="none" stroke="${k % 2 ? c2 : c1}" stroke-width="${(1.15 - k * 0.08).toFixed(2)}" opacity="${(0.88 - k * 0.07).toFixed(2)}"/>`;
    }
    // Inner lathe spirograph weave
    const innerWeave = hypotrochoidPath(cx, cy, rad * 0.42, rad * 0.12, rad * 0.22, 320);
    let ticks = '';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r1 = rad * 0.94, r2 = rad * (i % 3 === 0 ? 1.0 : 0.97);
      ticks += `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * r2).toFixed(1)}" y2="${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="${c1}" stroke-width="${i % 3 === 0 ? 1.4 : 0.7}"/>`;
    }
    return `<defs><radialGradient id="${gId}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${c2}" stop-opacity="0.22"/><stop offset="70%" stop-color="${c1}" stop-opacity="0.06"/><stop offset="100%" stop-color="${c1}" stop-opacity="0"/></radialGradient></defs>` +
      `<circle cx="${cx}" cy="${cy}" r="${rad.toFixed(1)}" fill="url(#${gId})"/>` +
      ticks + waves +
      `<path d="${innerWeave}" fill="none" stroke="${c1}" stroke-width="0.95" opacity="0.82"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(rad * 0.24).toFixed(1)}" fill="#ffffff" stroke="${c1}" stroke-width="1.6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(rad * 0.19).toFixed(1)}" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="2.5 2"/>` +
      `<polygon points="${cx},${cy - rad * 0.12} ${cx + rad * 0.035},${cy - rad * 0.035} ${cx + rad * 0.12},${cy} ${cx + rad * 0.035},${cy + rad * 0.035} ${cx},${cy + rad * 0.12} ${cx - rad * 0.035},${cy + rad * 0.035} ${cx - rad * 0.12},${cy} ${cx - rad * 0.035},${cy - rad * 0.035}" fill="${c2}" stroke="${c1}" stroke-width="0.8"/>`;
  }

  function renderFoilSeal3D(c1, c2, W, H) {
    const cx = W / 2, cy = H * 0.41, rad = Math.min(W, H) * 0.34;
    const gGold = uid('fg'), gSheen = uid('fs'), gRib = uid('fr');
    let tooth = 'M';
    const N = 96;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      const r = rad * (1.0 + 0.095 * Math.sin(24 * t));
      tooth += `${(cx + Math.cos(t) * r).toFixed(1)},${(cy + Math.sin(t) * r).toFixed(1)} `;
    }
    let bead = '';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      bead += `<circle cx="${(cx + Math.cos(a) * rad * 0.78).toFixed(1)}" cy="${(cy + Math.sin(a) * rad * 0.78).toFixed(1)}" r="2" fill="#fffbeb" opacity="0.85"/>`;
    }
    // Pleated silk swallowtail ribbons
    const ribY = cy + rad * 0.55;
    const ribH = H * 0.40;
    const ribbons =
      `<polygon points="${cx - rad * 0.62},${ribY} ${cx - rad * 0.08},${ribY} ${cx - rad * 0.22},${ribY + ribH} ${cx - rad * 0.42},${ribY + ribH * 0.78} ${cx - rad * 0.68},${ribY + ribH}" fill="url(#${gRib})" stroke="${c1}" stroke-width="1"/>` +
      `<polygon points="${cx + rad * 0.08},${ribY} ${cx + rad * 0.62},${ribY} ${cx + rad * 0.68},${ribY + ribH} ${cx + rad * 0.42},${ribY + ribH * 0.78} ${cx + rad * 0.22},${ribY + ribH}" fill="url(#${gRib})" stroke="${c1}" stroke-width="1"/>` +
      `<line x1="${cx - rad * 0.35}" y1="${ribY}" x2="${cx - rad * 0.45}" y2="${ribY + ribH * 0.74}" stroke="#ffffff" stroke-width="1.2" opacity="0.45"/>` +
      `<line x1="${cx + rad * 0.35}" y1="${ribY}" x2="${cx + rad * 0.45}" y2="${ribY + ribH * 0.74}" stroke="#ffffff" stroke-width="1.2" opacity="0.45"/>`;
    return `<defs>` +
      `<linearGradient id="${gGold}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef3c7"/><stop offset="28%" stop-color="${c2}"/><stop offset="62%" stop-color="${c1}"/><stop offset="88%" stop-color="${c2}"/><stop offset="100%" stop-color="#fef08a"/></linearGradient>` +
      `<radialGradient id="${gSheen}" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/><stop offset="45%" stop-color="${c2}" stop-opacity="0.18"/><stop offset="100%" stop-color="#0f172a" stop-opacity="0.32"/></radialGradient>` +
      `<linearGradient id="${gRib}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${c1}"/><stop offset="45%" stop-color="${c2}"/><stop offset="100%" stop-color="${c1}"/></linearGradient>` +
      `</defs>` +
      ribbons +
      `<path d="${tooth}Z" fill="#0f172a" opacity="0.22" transform="translate(2.5,3.5)"/>` +
      `<path d="${tooth}Z" fill="url(#${gGold})" stroke="${c1}" stroke-width="1.3"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(rad * 0.86).toFixed(1)}" fill="url(#${gSheen})" stroke="#fef3c7" stroke-width="1.4"/>` +
      bead +
      `<circle cx="${cx}" cy="${cy}" r="${(rad * 0.64).toFixed(1)}" fill="none" stroke="${c1}" stroke-width="1.6"/>` +
      `<polygon points="${cx},${cy - rad * 0.42} ${cx + rad * 0.11},${cy - rad * 0.12} ${cx + rad * 0.42},${cy - rad * 0.12} ${cx + rad * 0.17},${cy + rad * 0.08} ${cx + rad * 0.27},${cy + rad * 0.38} ${cx},${cy + rad * 0.20} ${cx - rad * 0.27},${cy + rad * 0.38} ${cx - rad * 0.17},${cy + rad * 0.08} ${cx - rad * 0.42},${cy - rad * 0.12} ${cx - rad * 0.11},${cy - rad * 0.12}" fill="#fffbeb" stroke="${c1}" stroke-width="1.1"/>`;
  }

  function renderNouveauVine(c1, c2, W, H) {
    const p = 14;
    const corner = (tx, ty, sx, sy) => `<g transform="translate(${tx},${ty}) scale(${sx},${sy})">
      <path d="M0,74 C4,42 18,16 52,8 C66,5 78,4 94,4" fill="none" stroke="${c1}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M6,64 C14,34 32,18 68,14" fill="none" stroke="${c2}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M12,48 C2,34 10,16 26,18 C22,32 18,40 12,48 Z" fill="${c1}" opacity="0.88"/>
      <path d="M28,24 C28,8 46,2 56,14 C44,20 36,22 28,24 Z" fill="${c2}" opacity="0.92"/>
      <path d="M48,14 C56,2 76,2 84,12 C72,16 60,16 48,14 Z" fill="${c1}" opacity="0.82"/>
      <path d="M18,58 C6,54 2,68 12,76 C18,68 18,64 18,58 Z" fill="${c2}" opacity="0.85"/>
      <circle cx="8" cy="8" r="5" fill="${c2}" stroke="${c1}" stroke-width="1.4"/>
      <circle cx="24" cy="36" r="2.6" fill="${c2}"/>
      <circle cx="44" cy="24" r="2.4" fill="${c2}"/>
    </g>`;
    return `<rect x="${p + 6}" y="${p + 6}" width="${W - (p + 6) * 2}" height="${H - (p + 6) * 2}" fill="none" stroke="${c1}" stroke-width="1.4" opacity="0.72"/>` +
      `<rect x="${p + 12}" y="${p + 12}" width="${W - (p + 12) * 2}" height="${H - (p + 12) * 2}" fill="none" stroke="${c2}" stroke-width="0.75" opacity="0.85"/>` +
      corner(p, p, 1, 1) + corner(W - p, p, -1, 1) + corner(p, H - p, 1, -1) + corner(W - p, H - p, -1, -1);
  }

  function renderHeraldicCrest(c1, c2, W, H) {
    const cx = W / 2, cy = H * 0.44, sw = Math.min(W, H) * 0.34, sh = sw * 1.15;
    const gId = uid('hc');
    // Acanthus mantling curls left & right
    const mantling = (dir) => `<g transform="translate(${cx},${cy}) scale(${dir},1)">
      <path d="M${sw * 0.55},${-sh * 0.32} C${sw * 1.25},${-sh * 0.52} ${sw * 1.38},${-sh * 0.05} ${sw * 0.92},${sh * 0.14} C${sw * 1.26},${sh * 0.24} ${sw * 1.05},${sh * 0.62} ${sw * 0.48},${sh * 0.48}" fill="none" stroke="${c2}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M${sw * 0.62},${-sh * 0.18} C${sw * 1.08},${-sh * 0.28} ${sw * 1.12},${sh * 0.06} ${sw * 0.72},${sh * 0.18}" fill="none" stroke="${c1}" stroke-width="1.6"/>
      <circle cx="${sw * 1.08}" cy="${-sh * 0.28}" r="3.5" fill="${c2}"/>
    </g>`;
    // Quartered Shield
    const shieldPath = `M${cx - sw * 0.55},${cy - sh * 0.48} H${cx + sw * 0.55} V${cy + sh * 0.05} C${cx + sw * 0.55},${cy + sh * 0.42} ${cx + sw * 0.2},${cy + sh * 0.56} ${cx},${cy + sh * 0.64} C${cx - sw * 0.2},${cy + sh * 0.56} ${cx - sw * 0.55},${cy + sh * 0.42} ${cx - sw * 0.55},${cy + sh * 0.05} Z`;
    const bannerY = cy + sh * 0.72;
    return `<defs><linearGradient id="${gId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs>` +
      mantling(1) + mantling(-1) +
      // Crown / Coronet above shield
      `<polygon points="${cx - sw * 0.36},${cy - sh * 0.54} ${cx - sw * 0.42},${cy - sh * 0.76} ${cx - sw * 0.18},${cy - sh * 0.64} ${cx},${cy - sh * 0.84} ${cx + sw * 0.18},${cy - sh * 0.64} ${cx + sw * 0.42},${cy - sh * 0.76} ${cx + sw * 0.36},${cy - sh * 0.54}" fill="${c2}" stroke="${c1}" stroke-width="1.3"/>` +
      `<path d="${shieldPath}" fill="url(#${gId})" stroke="${c2}" stroke-width="2.6"/>` +
      `<line x1="${cx}" y1="${cy - sh * 0.46}" x2="${cx}" y2="${cy + sh * 0.60}" stroke="${c2}" stroke-width="1.6"/>` +
      `<line x1="${cx - sw * 0.52}" y1="${cy + sh * 0.02}" x2="${cx + sw * 0.52}" y2="${cy + sh * 0.02}" stroke="${c2}" stroke-width="1.6"/>` +
      `<circle cx="${cx - sw * 0.25}" cy="${cy - sh * 0.22}" r="6" fill="${c2}"/>` +
      `<circle cx="${cx + sw * 0.25}" cy="${cy + sh * 0.26}" r="6" fill="${c2}"/>` +
      // Unfurled Motto Ribbon Banner
      `<path d="M${cx - sw * 1.1},${bannerY + 6} Q${cx},${bannerY - 12} ${cx + sw * 1.1},${bannerY + 6} L${cx + sw * 0.98},${bannerY + 24} Q${cx},${bannerY + 8} ${cx - sw * 0.98},${bannerY + 24} Z" fill="${c2}" stroke="${c1}" stroke-width="1.4"/>`;
  }

  function renderWoodblockHorizon(c1, c2, W, H) {
    const cx = W / 2, sunY = H * 0.44, sunR = Math.min(W, H) * 0.22;
    const gSky = uid('ws');
    let rays = '';
    for (let i = 0; i < 19; i++) {
      const a = Math.PI + (i / 18) * Math.PI;
      rays += `<line x1="${cx}" y1="${sunY}" x2="${(cx + Math.cos(a) * W * 0.65).toFixed(1)}" y2="${(sunY + Math.sin(a) * H * 0.65).toFixed(1)}" stroke="${c2}" stroke-width="${i % 2 ? 1.8 : 0.9}" opacity="0.55"/>`;
    }
    let water = '';
    for (let i = 0; i < 7; i++) {
      const wy = H * 0.72 + i * (H * 0.038);
      const ww = W * (0.64 - i * 0.07);
      water += `<line x1="${(cx - ww / 2).toFixed(1)}" y1="${wy.toFixed(1)}" x2="${(cx + ww / 2).toFixed(1)}" y2="${wy.toFixed(1)}" stroke="${i % 2 ? c2 : '#ffffff'}" stroke-width="1.6" opacity="0.65"/>`;
    }
    return `<defs><linearGradient id="${gSky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c1}" stop-opacity="0.18"/><stop offset="100%" stop-color="${c2}" stop-opacity="0.32"/></linearGradient><clipPath id="${gSky}_c"><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="6"/></clipPath></defs>` +
      `<g clip-path="url(#${gSky}_c)">` +
      `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="url(#${gSky})"/>` +
      rays +
      `<circle cx="${cx}" cy="${sunY}" r="${sunR.toFixed(1)}" fill="${c2}" stroke="${c1}" stroke-width="1.5"/>` +
      `<path d="M10,${H * 0.68} L${W * 0.24},${H * 0.42} L${W * 0.44},${H * 0.60} L${W * 0.66},${H * 0.36} L${W * 0.86},${H * 0.56} L${W - 10},${H * 0.48} V${H - 10} H10 Z" fill="${c1}" opacity="0.78"/>` +
      `<path d="M10,${H * 0.72} Q${W * 0.3},${H * 0.58} ${W * 0.52},${H * 0.68} T${W - 10},${H * 0.64} V${H - 10} H10 Z" fill="${c1}"/>` +
      water +
      `</g><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="6" fill="none" stroke="${c1}" stroke-width="2.4"/>`;
  }

  function renderDecoArchway(c1, c2, W, H) {
    const p = 14, cx = W / 2;
    let fan = '';
    for (let i = -4; i <= 4; i++) {
      const a = (-90 + i * 16) * Math.PI / 180;
      fan += `<line x1="${cx}" y1="${p + 36}" x2="${(cx + Math.cos(a) * 32).toFixed(1)}" y2="${(p + 36 + Math.sin(a) * 32).toFixed(1)}" stroke="${c2}" stroke-width="1.8"/>`;
    }
    return `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="2.5"/>` +
      `<path d="M${p + 10},${H - p - 10} V${p + 44} H${p + 28} V${p + 24} H${p + 46} V${p + 10} H${W - p - 46} V${p + 24} H${W - p - 28} V${p + 44} H${W - p - 10} V${H - p - 10} Z" fill="none" stroke="${c2}" stroke-width="2"/>` +
      `<line x1="${p + 22}" y1="${p + 44}" x2="${p + 22}" y2="${H - p - 18}" stroke="${c1}" stroke-width="1.2" opacity="0.6"/>` +
      `<line x1="${W - p - 22}" y1="${p + 44}" x2="${W - p - 22}" y2="${H - p - 18}" stroke="${c1}" stroke-width="1.2" opacity="0.6"/>` +
      fan +
      `<polygon points="${cx},${p + 4} ${cx + 12},${p + 16} ${cx},${p + 28} ${cx - 12},${p + 16}" fill="${c1}" stroke="${c2}" stroke-width="1.5"/>`;
  }

  function renderIlluminatedFrame(c1, c2, W, H) {
    const p = 12;
    const med = (x, y) => `<g><circle cx="${x}" cy="${y}" r="11" fill="${c2}" stroke="${c1}" stroke-width="1.8"/><circle cx="${x}" cy="${y}" r="6" fill="#fffbeb" stroke="${c1}" stroke-width="1"/><circle cx="${x}" cy="${y}" r="2.5" fill="${c1}"/></g>`;
    let lattice = '';
    for (let x = p + 22; x < W - p - 22; x += 18) {
      lattice += `<polygon points="${x},${p + 5} ${x + 5},${p + 10} ${x},${p + 15} ${x - 5},${p + 10}" fill="${c2}" opacity="0.75"/>` +
                 `<polygon points="${x},${H - p - 15} ${x + 5},${H - p - 10} ${x},${H - p - 5} ${x - 5},${H - p - 10}" fill="${c2}" opacity="0.75"/>`;
    }
    return `<rect x="${p}" y="${p}" width="${W - p * 2}" height="${H - p * 2}" fill="none" stroke="${c1}" stroke-width="2.6"/>` +
      `<rect x="${p + 10}" y="${p + 10}" width="${W - (p + 10) * 2}" height="${H - (p + 10) * 2}" fill="none" stroke="${c2}" stroke-width="1.4"/>` +
      `<rect x="${p + 18}" y="${p + 18}" width="${W - (p + 18) * 2}" height="${H - (p + 18) * 2}" fill="none" stroke="${c1}" stroke-width="1.2"/>` +
      lattice +
      med(p + 10, p + 10) + med(W - p - 10, p + 10) + med(p + 10, H - p - 10) + med(W - p - 10, H - p - 10);
  }

  function renderCelestialAstrolabe(c1, c2, W, H) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.43;
    let deg = '';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r1 = R * (i % 4 === 0 ? 0.86 : 0.92), r2 = R;
      deg += `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * r2).toFixed(1)}" y2="${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="${i % 4 === 0 ? c2 : c1}" stroke-width="${i % 4 === 0 ? 1.6 : 0.8}"/>`;
    }
    // 8-point mariner's star + off-center ecliptic orbit ring
    const star8 = (rLong, rShort, col) => {
      let pts = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 === 0 ? rLong : rShort;
        pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="${col}" stroke="${c1}" stroke-width="0.9"/>`;
    };
    return `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="none" stroke="${c1}" stroke-width="2.2"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.84).toFixed(1)}" fill="none" stroke="${c2}" stroke-width="1.2"/>` +
      `<circle cx="${(cx + R * 0.14).toFixed(1)}" cy="${(cy - R * 0.12).toFixed(1)}" r="${(R * 0.62).toFixed(1)}" fill="none" stroke="${c1}" stroke-width="1.1" stroke-dasharray="4 3"/>` +
      `<ellipse cx="${cx}" cy="${cy}" rx="${(R * 0.84).toFixed(1)}" ry="${(R * 0.36).toFixed(1)}" transform="rotate(-24 ${cx} ${cy})" fill="none" stroke="${c2}" stroke-width="1.2" opacity="0.8"/>` +
      deg +
      star8(R * 0.66, R * 0.14, c1) +
      star8(R * 0.44, R * 0.10, c2) +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.11).toFixed(1)}" fill="#fffbeb" stroke="${c1}" stroke-width="1.6"/>`;
  }

  function renderSeigaihaPanel(c1, c2, W, H) {
    const pId = uid('sg');
    return `<defs><pattern id="${pId}" width="40" height="20" patternUnits="userSpaceOnUse">` +
      `<circle cx="20" cy="20" r="19" fill="#fffdf9" stroke="${c1}" stroke-width="1.3"/>` +
      `<circle cx="20" cy="20" r="14" fill="none" stroke="${c2}" stroke-width="1"/>` +
      `<circle cx="20" cy="20" r="9" fill="none" stroke="${c1}" stroke-width="1.1"/>` +
      `<circle cx="20" cy="20" r="4" fill="${c2}" opacity="0.7"/>` +
      `<circle cx="0" cy="10" r="19" fill="#fffdf9" stroke="${c1}" stroke-width="1.3"/>` +
      `<circle cx="0" cy="10" r="14" fill="none" stroke="${c2}" stroke-width="1"/>` +
      `<circle cx="0" cy="10" r="9" fill="none" stroke="${c1}" stroke-width="1.1"/>` +
      `<circle cx="40" cy="10" r="19" fill="#fffdf9" stroke="${c1}" stroke-width="1.3"/>` +
      `<circle cx="40" cy="10" r="14" fill="none" stroke="${c2}" stroke-width="1"/>` +
      `<circle cx="40" cy="10" r="9" fill="none" stroke="${c1}" stroke-width="1.1"/>` +
      `</pattern></defs><rect width="${W}" height="${H}" fill="url(#${pId})"/><rect x="3" y="3" width="${W - 6}" height="${H - 6}" fill="none" stroke="${c1}" stroke-width="2"/>`;
  }

  function renderBotanicalMedal(c1, c2, W, H) {
    const cx = W / 2, cy = H * 0.45, R = Math.min(W, H) * 0.36;
    let leaves = '';
    for (let i = 0; i < 11; i++) {
      const a = -0.65 + i * 0.25;
      const lx = cx - R * Math.cos(a), ly = cy + R * Math.sin(a) * 0.85;
      const rx = cx + R * Math.cos(a), ry = ly;
      leaves += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="10" ry="4.2" transform="rotate(${(-70 + i * 15).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})" fill="${i % 2 ? c2 : c1}"/>`;
      leaves += `<ellipse cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" rx="10" ry="4.2" transform="rotate(${(70 - i * 15).toFixed(0)} ${rx.toFixed(1)} ${ry.toFixed(1)})" fill="${i % 2 ? c2 : c1}"/>`;
      if (i % 3 === 1) {
        leaves += `<circle cx="${(lx + 6).toFixed(1)}" cy="${(ly - 5).toFixed(1)}" r="2.6" fill="${c2}"/>`;
        leaves += `<circle cx="${(rx - 6).toFixed(1)}" cy="${(ry - 5).toFixed(1)}" r="2.6" fill="${c2}"/>`;
      }
    }
    const ry = cy + R * 0.72;
    return `<circle cx="${cx}" cy="${cy}" r="${(R * 0.82).toFixed(1)}" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="3 3"/>` +
      leaves +
      `<path d="M${cx - R * 1.15},${ry} Q${cx},${ry - 14} ${cx + R * 1.15},${ry} L${cx + R * 1.0},${ry + 20} Q${cx},${ry + 6} ${cx - R * 1.0},${ry + 20} Z" fill="${c1}" stroke="${c2}" stroke-width="1.4"/>`;
  }

  function renderBauhausPoster(c1, c2, W, H) {
    const gId = uid('bh');
    return `<defs><clipPath id="${gId}"><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4"/></clipPath></defs>` +
      `<g clip-path="url(#${gId})">` +
      `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="#f5f0e6"/>` +
      // Asymmetric Swiss/Bauhaus composition
      `<path d="M8,${H * 0.62} A${W * 0.42},${W * 0.42} 0 0,1 ${W * 0.56},${H - 8} L8,${H - 8} Z" fill="${c1}"/>` +
      `<circle cx="${W * 0.64}" cy="${H * 0.36}" r="${(Math.min(W, H) * 0.28).toFixed(1)}" fill="${c2}" opacity="0.92"/>` +
      `<circle cx="${W * 0.64}" cy="${H * 0.36}" r="${(Math.min(W, H) * 0.14).toFixed(1)}" fill="#0f172a"/>` +
      `<polygon points="${W * 0.14},${H * 0.16} ${W * 0.44},${H * 0.16} ${W * 0.28},${H * 0.52}" fill="#0f172a"/>` +
      `<rect x="${W * 0.12}" y="${H * 0.54}" width="${W * 0.76}" height="8" fill="#0f172a"/>` +
      `<rect x="${W * 0.52}" y="${H * 0.12}" width="6" height="${H * 0.76}" fill="${c1}" opacity="0.85"/>` +
      `<line x1="${W * 0.14}" y1="${H * 0.24}" x2="${W * 0.86}" y2="${H * 0.82}" stroke="${c2}" stroke-width="3.2"/>` +
      `</g><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4" fill="none" stroke="#0f172a" stroke-width="2.4"/>`;
  }

  function renderStainedGlass(c1, c2, W, H) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.44;
    let petals = '';
    for (let i = 0; i < 12; i++) {
      const a1 = (i / 12) * Math.PI * 2, a2 = ((i + 1) / 12) * Math.PI * 2, am = (a1 + a2) / 2;
      const x1 = cx + Math.cos(a1) * R * 0.92, y1 = cy + Math.sin(a1) * R * 0.92;
      const x2 = cx + Math.cos(a2) * R * 0.92, y2 = cy + Math.sin(a2) * R * 0.92;
      const xm = cx + Math.cos(am) * R * 0.62, ym = cy + Math.sin(am) * R * 0.62;
      petals += `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${(R * 0.92).toFixed(1)},${(R * 0.92).toFixed(1)} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${i % 2 ? c1 : c2}" opacity="${i % 2 ? 0.86 : 0.78}" stroke="#0f172a" stroke-width="2.2"/>`;
      petals += `<circle cx="${xm.toFixed(1)}" cy="${ym.toFixed(1)}" r="${(R * 0.11).toFixed(1)}" fill="${i % 2 ? c2 : '#fffbeb'}" stroke="#0f172a" stroke-width="1.8"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="#0f172a"/>` +
      petals +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.34).toFixed(1)}" fill="#fffbeb" stroke="#0f172a" stroke-width="2.6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.22).toFixed(1)}" fill="${c1}" stroke="#0f172a" stroke-width="2"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.10).toFixed(1)}" fill="${c2}" stroke="#0f172a" stroke-width="1.4"/>`;
  }

  function renderUkiyoeFuji(c1, c2, W, H) {
    const gId = uid('uk');
    return `<defs><clipPath id="${gId}"><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4"/></clipPath>` +
      `<linearGradient id="${gId}_s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0.45"/></linearGradient></defs>` +
      `<g clip-path="url(#${gId})">` +
      `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="url(#${gId}_s)"/>` +
      // Sun disc + red artist hanko seal
      `<circle cx="${W * 0.78}" cy="${H * 0.26}" r="${(Math.min(W, H) * 0.11).toFixed(1)}" fill="${c2}" opacity="0.9"/>` +
      `<rect x="${W - 42}" y="20" width="20" height="32" rx="2" fill="#b91c1c" opacity="0.88"/><line x1="${W - 32}" y1="25" x2="${W - 32}" y2="47" stroke="#fef2f2" stroke-width="1.5"/><line x1="${W - 38}" y1="36" x2="${W - 26}" y2="36" stroke="#fef2f2" stroke-width="1.5"/>` +
      // Distant volcanic peak with snow cap
      `<path d="M${W * 0.34},${H * 0.78} Q${W * 0.56},${H * 0.52} ${W * 0.64},${H * 0.36} Q${W * 0.72},${H * 0.52} ${W * 0.94},${H * 0.78} Z" fill="${c1}"/>` +
      `<path d="M${W * 0.57},${H * 0.49} Q${W * 0.64},${H * 0.36} ${W * 0.71},${H * 0.49} L${W * 0.67},${H * 0.46} L${W * 0.64},${H * 0.52} L${W * 0.61},${H * 0.46} Z" fill="#ffffff"/>` +
      // Cresting stylized wave
      `<path d="M8,${H * 0.64} C${W * 0.18},${H * 0.24} ${W * 0.46},${H * 0.24} ${W * 0.52},${H * 0.44} C${W * 0.42},${H * 0.42} ${W * 0.34},${H * 0.54} ${W * 0.42},${H * 0.68} C${W * 0.58},${H * 0.58} ${W * 0.76},${H * 0.62} ${W - 8},${H * 0.72} V${H - 8} H8 Z" fill="${c1}" stroke="#0f172a" stroke-width="1.6"/>` +
      `<path d="M${W * 0.18},${H * 0.42} C${W * 0.28},${H * 0.28} ${W * 0.44},${H * 0.28} ${W * 0.52},${H * 0.44}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>` +
      `<path d="M${W * 0.10},${H * 0.76} Q${W * 0.34},${H * 0.64} ${W * 0.58},${H * 0.78} T${W - 12},${H * 0.80}" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.72"/>` +
      `</g><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4" fill="none" stroke="${c1}" stroke-width="2.4"/>`;
  }

  function renderBotanicalEtching(c1, c2, W, H) {
    const cx = W / 2;
    let fronds = '';
    for (let i = 0; i < 8; i++) {
      const y = H * 0.84 - i * (H * 0.082);
      const len = (W * 0.26) * (1 - i * 0.08);
      fronds += `<path d="M${cx},${y.toFixed(1)} Q${(cx - len * 0.55).toFixed(1)},${(y - 16).toFixed(1)} ${(cx - len).toFixed(1)},${(y - 6).toFixed(1)} Q${(cx - len * 0.5).toFixed(1)},${(y + 6).toFixed(1)} ${cx},${y.toFixed(1)} Z" fill="${i % 2 ? c1 : c2}" opacity="0.86"/>` +
                `<path d="M${cx},${y.toFixed(1)} Q${(cx + len * 0.55).toFixed(1)},${(y - 16).toFixed(1)} ${(cx + len).toFixed(1)},${(y - 6).toFixed(1)} Q${(cx + len * 0.5).toFixed(1)},${(y + 6).toFixed(1)} ${cx},${y.toFixed(1)} Z" fill="${i % 2 ? c1 : c2}" opacity="0.86"/>` +
                `<line x1="${cx}" y1="${y.toFixed(1)}" x2="${(cx - len * 0.85).toFixed(1)}" y2="${(y - 6).toFixed(1)}" stroke="#fffdf9" stroke-width="0.9"/>` +
                `<line x1="${cx}" y1="${y.toFixed(1)}" x2="${(cx + len * 0.85).toFixed(1)}" y2="${(y - 6).toFixed(1)}" stroke="#fffdf9" stroke-width="0.9"/>`;
    }
    return `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="#fffdf8" stroke="${c1}" stroke-width="1.6"/>` +
      `<rect x="17" y="17" width="${W - 34}" height="${H - 34}" fill="none" stroke="${c2}" stroke-width="0.8"/>` +
      `<path d="M${cx},${H * 0.88} Q${cx - 3},${H * 0.5} ${cx},${H * 0.16}" fill="none" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/>` +
      fronds +
      `<circle cx="${cx}" cy="${H * 0.15}" r="7" fill="${c2}" stroke="${c1}" stroke-width="1.3"/>`;
  }

  function renderCelticKnot(c1, c2, W, H) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.42;
    let braids = '';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const ox = cx + Math.cos(a) * R * 0.34, oy = cy + Math.sin(a) * R * 0.34;
      braids += `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${(R * 0.46).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="11"/>` +
                `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${(R * 0.46).toFixed(1)}" fill="none" stroke="${i % 2 ? c2 : c1}" stroke-width="6.5"/>` +
                `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${(R * 0.46).toFixed(1)}" fill="none" stroke="#fffbeb" stroke-width="1.3" stroke-dasharray="6 4"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="none" stroke="${c1}" stroke-width="6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" fill="none" stroke="${c2}" stroke-width="1.6" stroke-dasharray="8 4"/>` +
      braids +
      `<circle cx="${cx}" cy="${cy}" r="${(R * 0.16).toFixed(1)}" fill="${c2}" stroke="${c1}" stroke-width="2"/>`;
  }

  function renderDecoSkyline(c1, c2, W, H) {
    const gId = uid('ds');
    return `<defs><clipPath id="${gId}"><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4"/></clipPath></defs>` +
      `<g clip-path="url(#${gId})">` +
      `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="#0f172a"/>` +
      // Searchlight beams
      `<polygon points="${W * 0.18},${H - 8} ${W * 0.46},8 ${W * 0.58},8" fill="${c2}" opacity="0.16"/>` +
      `<polygon points="${W * 0.82},${H - 8} ${W * 0.42},8 ${W * 0.54},8" fill="${c2}" opacity="0.16"/>` +
      `<circle cx="${W / 2}" cy="${H * 0.34}" r="${(Math.min(W, H) * 0.24).toFixed(1)}" fill="none" stroke="${c2}" stroke-width="1.2" opacity="0.45"/>` +
      // Stepped Art Deco skyscrapers
      `<rect x="${W * 0.08}" y="${H * 0.54}" width="${W * 0.14}" height="${H * 0.44}" fill="${c1}" stroke="${c2}" stroke-width="1"/>` +
      `<rect x="${W * 0.24}" y="${H * 0.38}" width="${W * 0.16}" height="${H * 0.60}" fill="${c1}" stroke="${c2}" stroke-width="1.2"/>` +
      `<polygon points="${W * 0.42},${H - 8} ${W * 0.42},${H * 0.34} ${W * 0.45},${H * 0.34} ${W * 0.45},${H * 0.24} ${W * 0.48},${H * 0.24} ${W * 0.50},${H * 0.12} ${W * 0.52},${H * 0.24} ${W * 0.55},${H * 0.24} ${W * 0.55},${H * 0.34} ${W * 0.58},${H * 0.34} ${W * 0.58},${H - 8}" fill="${c2}" stroke="#fffbeb" stroke-width="1.2"/>` +
      `<rect x="${W * 0.60}" y="${H * 0.42}" width="${W * 0.16}" height="${H * 0.56}" fill="${c1}" stroke="${c2}" stroke-width="1.2"/>` +
      `<rect x="${W * 0.78}" y="${H * 0.56}" width="${W * 0.14}" height="${H * 0.42}" fill="${c1}" stroke="${c2}" stroke-width="1"/>` +
      // Vertical lit window strips
      `<line x1="${W * 0.50}" y1="${H * 0.26}" x2="${W * 0.50}" y2="${H * 0.90}" stroke="#0f172a" stroke-width="2.2"/>` +
      `<line x1="${W * 0.32}" y1="${H * 0.44}" x2="${W * 0.32}" y2="${H * 0.90}" stroke="${c2}" stroke-width="1.6" stroke-dasharray="4 4"/>` +
      `<line x1="${W * 0.68}" y1="${H * 0.48}" x2="${W * 0.68}" y2="${H * 0.90}" stroke="${c2}" stroke-width="1.6" stroke-dasharray="4 4"/>` +
      `</g><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="4" fill="none" stroke="${c2}" stroke-width="2.2"/>`;
  }

  function renderFineArt(id, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const c1 = o.primary || '#1e3a8a';
    const c2 = o.accent || '#d97706';
    const W = o.width || 320;
    const H = o.height || 200;
    let body = '';
    if (id === 'guilloche-rosette') body = renderGuillocheRosette(c1, c2, W, H);
    else if (id === 'foil-seal-3d') body = renderFoilSeal3D(c1, c2, W, H);
    else if (id === 'nouveau-vine') body = renderNouveauVine(c1, c2, W, H);
    else if (id === 'heraldic-crest') body = renderHeraldicCrest(c1, c2, W, H);
    else if (id === 'woodblock-horizon') body = renderWoodblockHorizon(c1, c2, W, H);
    else if (id === 'deco-archway') body = renderDecoArchway(c1, c2, W, H);
    else if (id === 'illuminated-frame') body = renderIlluminatedFrame(c1, c2, W, H);
    else if (id === 'celestial-astro') body = renderCelestialAstrolabe(c1, c2, W, H);
    else if (id === 'seigaiha-panel') body = renderSeigaihaPanel(c1, c2, W, H);
    else if (id === 'bauhaus-poster') body = renderBauhausPoster(c1, c2, W, H);
    else if (id === 'stained-glass') body = renderStainedGlass(c1, c2, W, H);
    else if (id === 'ukiyoe-fuji') body = renderUkiyoeFuji(c1, c2, W, H);
    else if (id === 'botanical-etching') body = renderBotanicalEtching(c1, c2, W, H);
    else if (id === 'celtic-knot') body = renderCelticKnot(c1, c2, W, H);
    else if (id === 'deco-skyline') body = renderDecoSkyline(c1, c2, W, H);
    else body = renderBotanicalMedal(c1, c2, W, H);

    const item = FINE_ARTS.find((x) => x.id === id) || { name: id };
    return {
      kind: 'fineart',
      id: id,
      title: item.name,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`,
      css: '',
      width: W,
      height: H
    };
  }

  window.CraftArtFoundry = { FINE_ARTS, renderFineArt };
})();
