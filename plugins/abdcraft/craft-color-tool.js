/* 🎨 Craft colour tool (craft-color-tool.js): one colour picker for every Craft app.
   Three choices, each one the app can tell it or the person can pick:
     visual    how you pick: rings (triangle, square), wheels, squares, spectrums, by channel, sliders, an Office-style menu,
               a honeycomb, a paint grid, named swatches, harmonies, five-colour schemes, from a picture or the screen
     palette   which colours: 'auto' (the visual's own), web names, standard, the Craft theme, the screen-depth palettes,
               the art media (craft-colors.js), My swatches, recent (the last ten used), slots 0-9, the Temp tray,
               your own saved palettes (Temp › Save as palette…), a picture's colours, a harmony, or your own list
     bits      the colour depth everything snaps to: true colour, 65,536 … 16, 4, 2
   A field visual (a square, a wheel...) snaps to the palette when one is chosen; a set visual (the menu, honeycomb, grid,
   swatches) lays the palette out.
     CraftColorTool.mount(el, { visual, palette, bits, visuals, palettes, bitsList, lock, value, alpha, auto, theme, colours,
                                more, remember, onChange(c), onPick(c) }) → { get, set, setVisual, setPalette, setBits, destroy }
     CraftColorTool.open(opts) (opts.into: an element the window goes in, e.g. a modal <dialog>; Esc closes only this window) → Promise of the picked colour ({ rgb, hex, a, css, hsv, hsl, cmyk, name } or { auto: true }), or null
     CraftColorTool.visuals, .palettes(), .bits, .snap(rgb, paletteId, bitsId), .register(id, { name, group, kind, make(area, T) })
   extras: true (White on black, Black on white) or [{ id, label, text, back }]: pairs that set the text and its background together
   (cells, highlights, labels); the pick then carries { extra, text, back }.
   lists (visuals, palettes, bitsList, lock) can be arrays or 'a,b,c'; lock: which choosers to hide ('visual', 'palette', 'bits'). */
(function () {
  if (window.CraftColorTool) return;
  // ---------------------------------------------------------------- colour maths
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const hsv2rgb = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; }; return [f(5), f(3), f(1)]; };
  const rgb2hsv = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); let h = 0; if (d) h = 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4); return [h, mx ? d / mx : 0, mx]; };
  const hsl2rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; }; return [f(0), f(8), f(4)]; };
  const hsv2hsl = (h, s, v) => { const l = v * (1 - s / 2); return [h, l <= 0 || l >= 1 ? 0 : (v - l) / Math.min(l, 1 - l), l]; };
  const hsl2hsv = (h, s, l) => { const v = l + s * Math.min(l, 1 - l); return [h, v ? 2 * (1 - l / v) : 0, v]; };
  const rgb2hsl = (rgb) => hsv2hsl(...rgb2hsv(rgb));
  const R = (rgb) => rgb.map((v) => Math.round(cl(v, 0, 255)));
  const hex = (rgb) => '#' + R(rgb).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const hx = (s) => { s = String(s).replace('#', ''); if (s.length === 3) s = s.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(s.substr(i, 2), 16)); };
  const cmyk = (rgb) => { const [r, g, b] = rgb.map((v) => v / 255), k = 1 - Math.max(r, g, b); return k >= 0.9999 ? [0, 0, 0, 100] : [r, g, b].map((v) => Math.round((1 - v - k) / (1 - k) * 100)).concat(Math.round(k * 100)); };
  const cmyk2rgb = (c, m, y, k) => [c, m, y].map((v) => 255 * (1 - v / 100) * (1 - k / 100));
  let ctx2;
  function parse(t) {   // → { rgb, a } or null: #RGB #RRGGBB #RRGGBBAA, "r g b", rgb() hsl() names, cmyk(c, m, y, k), hsb(h, s, b)
    if (Array.isArray(t)) return { rgb: R(t), a: 1 };
    t = String(t == null ? '' : t).trim(); if (!t) return null; let m;
    if ((m = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i))) { const s = m[1]; return { rgb: hx(s.slice(0, s.length === 3 ? 3 : 6)), a: s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1 }; }
    if ((m = t.match(/^cmyk\(?\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?\s*\)?$/i))) return { rgb: R(cmyk2rgb(+m[1], +m[2], +m[3], +m[4])), a: 1 };
    if ((m = t.match(/^hs[bv]\(?\s*([\d.]+)°?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?\s*\)?$/i))) return { rgb: R(hsv2rgb(+m[1] % 360, cl(+m[2] / 100), cl(+m[3] / 100))), a: 1 };
    if ((m = t.match(/^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+)(%?))?$/))) return { rgb: R([+m[1], +m[2], +m[3]]), a: m[4] == null ? 1 : cl(m[5] ? +m[4] / 100 : +m[4]) };
    ctx2 = ctx2 || document.createElement('canvas').getContext('2d');
    ctx2.fillStyle = '#010203'; ctx2.fillStyle = t; const f = String(ctx2.fillStyle);
    if (f === '#010203') return null;
    if (f[0] === '#') return { rgb: hx(f), a: 1 };
    const n = f.match(/[\d.]+/g); return n ? { rgb: R(n.slice(0, 3).map(Number)), a: n[3] == null ? 1 : +n[3] } : null;
  }
  const dist = (a, b) => { const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; };
  function nearest(rgb, list) { let best = list[0], bd = Infinity; for (const c of list) { const d = dist(rgb, c); if (d < bd) { bd = d; best = c; } } return best; }
  const ls = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* (private window) */ } };
  const listOf = (v) => v == null || v === '' ? null : Array.isArray(v) ? v.map(String) : String(v).split(',').map((s) => s.trim()).filter(Boolean);

  // ---------------------------------------------------------------- the colour depths (bits)
  const lv = (n) => Array.from({ length: n }, (_, i) => Math.round(i * 255 / (n - 1)));
  const cube = (a, b, c) => { const out = []; for (const r of lv(a)) for (const g of lv(b)) for (const x of lv(c)) out.push([r, g, x]); return out; };
  const VGA16 = ['000000', '800000', '008000', '808000', '000080', '800080', '008080', 'C0C0C0', '808080', 'FF0000', '00FF00', 'FFFF00', '0000FF', 'FF00FF', '00FFFF', 'FFFFFF'].map(hx);
  const XTERM = (() => { const L = [0, 95, 135, 175, 215, 255], out = VGA16.slice(); for (const r of L) for (const g of L) for (const b of L) out.push([r, g, b]); for (let i = 0; i < 24; i++) { const v = 8 + i * 10; out.push([v, v, v]); } return out; })();
  const BITS = [
    { id: 'true', name: 'True colour (16.7 million, 24-bit)' },
    { id: '65536', name: '65,536 colours (16-bit, 5-6-5)', ch: [5, 6, 5] },
    { id: '32768', name: '32,768 colours (15-bit, 5-5-5)', ch: [5, 5, 5] },
    { id: '4096', name: '4,096 colours (12-bit: Amiga, STE)', ch: [4, 4, 4] },
    { id: '1024', name: '1,024 colours (10-bit, 3-4-3)', ch: [3, 4, 3] },
    { id: '512', name: '512 colours (9-bit: Atari ST)', ch: [3, 3, 3] },
    { id: '256', name: '256 colours (8-bit, xterm)', pal: () => XTERM },
    { id: '256rgb', name: '256 colours (8-bit, 3-3-2)', ch: [3, 3, 2] },
    { id: '216', name: '216 colours (web-safe)', pal: () => cube(6, 6, 6) },
    { id: '64', name: '64 colours (6-bit, EGA)', ch: [2, 2, 2] },
    { id: '16', name: '16 colours (4-bit, VGA)', pal: () => VGA16 },
    { id: '8', name: '8 colours (3-bit)', ch: [1, 1, 1] },
    { id: '4', name: '4 colours (CGA)', pal: () => ['000000', '55FFFF', 'FF55FF', 'FFFFFF'].map(hx) },
    { id: '2', name: '2 colours (black and white)', pal: () => [[0, 0, 0], [255, 255, 255]] }];
  const bitsOf = (id) => BITS.find((b) => b.id === String(id)) || BITS[0];
  function bitsSnap(rgb, id) {
    const b = bitsOf(id); rgb = R(rgb);
    if (b.ch) return rgb.map((v, i) => { const n = (1 << b.ch[i]) - 1; return Math.round(Math.round(v / 255 * n) * 255 / n); });
    if (b.pal) return nearest(rgb, b.list || (b.list = b.pal()));
    return rgb;
  }

  // ---------------------------------------------------------------- the palettes
  const WEB = 'AliceBlue AntiqueWhite Aqua Aquamarine Azure Beige Bisque Black BlanchedAlmond Blue BlueViolet Brown BurlyWood CadetBlue Chartreuse Chocolate Coral CornflowerBlue Cornsilk Crimson DarkBlue DarkCyan DarkGoldenRod DarkGray DarkGreen DarkKhaki DarkMagenta DarkOliveGreen DarkOrange DarkOrchid DarkRed DarkSalmon DarkSeaGreen DarkSlateBlue DarkSlateGray DarkTurquoise DarkViolet DeepPink DeepSkyBlue DimGray DodgerBlue FireBrick FloralWhite ForestGreen Gainsboro GhostWhite Gold GoldenRod Gray Green GreenYellow HoneyDew HotPink IndianRed Indigo Ivory Khaki Lavender LavenderBlush LawnGreen LemonChiffon LightBlue LightCoral LightCyan LightGoldenRodYellow LightGray LightGreen LightPink LightSalmon LightSeaGreen LightSkyBlue LightSlateGray LightSteelBlue LightYellow Lime LimeGreen Linen Magenta Maroon MediumAquaMarine MediumBlue MediumOrchid MediumPurple MediumSeaGreen MediumSlateBlue MediumSpringGreen MediumTurquoise MediumVioletRed MidnightBlue MintCream MistyRose Moccasin NavajoWhite Navy OldLace Olive OliveDrab Orange OrangeRed Orchid PaleGoldenRod PaleGreen PaleTurquoise PaleVioletRed PapayaWhip PeachPuff Peru Pink Plum PowderBlue Purple RebeccaPurple Red RosyBrown RoyalBlue SaddleBrown Salmon SandyBrown SeaGreen SeaShell Sienna Silver SkyBlue SlateBlue SlateGray Snow SpringGreen SteelBlue Tan Teal Thistle Tomato Turquoise Violet Wheat White WhiteSmoke Yellow YellowGreen'.split(' ');
  const nice = (n) => n.replace(/([a-z])([A-Z])/g, '$1 $2');
  let webList = null;
  const STANDARD = [['Dark red', 'C00000'], ['Red', 'FF0000'], ['Orange', 'FFC000'], ['Yellow', 'FFFF00'], ['Light green', '92D050'], ['Green', '00B050'], ['Light blue', '00B0F0'], ['Blue', '0070C0'], ['Dark blue', '002060'], ['Purple', '7030A0']].map(([n, h]) => [n, hx(h)]);
  const THEME = [['Paper', 'FFFFFF'], ['Ink', '1B1F27'], ['Linen', 'E8E4DA'], ['Slate', '2E4057'], ['Craft cyan', '22D3EE'], ['Ember', 'F97316'], ['Stone', 'A3A3A3'], ['Sun', 'FACC15'], ['Sky', '3B82F6'], ['Leaf', '22C55E']].map(([n, h]) => [n, hx(h)]);
  const SCHEMES = [['Harbour dusk', '1B2A41 324A5F 0C1821 CCC9DC F2A65A'], ['Citrus crate', 'F9A03F F6D743 9BC53D 3E8E41 2F4858'], ['Rust and sage', '8C3B2B C96B3C E9C46A A3B18A 52796F'], ['Night market', '2B193D 6B2D5C F0386B FF8552 F5D491'],
    ['Glacier', 'E0FBFC C2DFE3 9DB4C0 5C6B73 253237'], ['Berry jam', '4A0E2E 8E1C50 C73E6B F08A8A FFD6C9'], ['Meadow', '386641 6A994E A7C957 F2E8CF BC4749'], ['Old paper', 'F4EBD9 E3D5B8 C2A878 7F6A4D 3B3024'],
    ['Arcade', '0D0221 261447 FF3864 2DE2E6 F6019D'], ['Terracotta', '6F1D1B BB9457 432818 99582A FFE6A7'], ['Lagoon', '006D77 83C5BE EDF6F9 FFDDD2 E29578'], ['Ink and gold', '0B0C10 1F2833 C5C6C7 C9A227 E8D07A'],
    ['Spring rain', 'CDE7B0 A3BFA8 7286A0 59594A F4F1DE'], ['Campfire', '2D1E2F 7A2E3B D1495B EDAE49 F7E1A0'], ['Deep sea', '03045E 023E8A 0077B6 00B4D8 90E0EF'], ['Lavender field', '3C1F5C 6D4C8A A88BC7 D6C6E8 F3EEF8'],
    ['Pumpkin pie', '3A2618 754043 C97C5D E9B872 FBE7C6'], ['Mint chip', '1D3125 2F5D50 5FA88B B8E0D2 F1FAF6'], ['Neon sign', '120E2B FF2E88 FFB800 00F0FF 9D4EDD'], ['Desert road', '4E3B31 A26B4C D9A066 EED6A8 7A8B8C'],
    ['Blueprint', '0A2540 13406B 2E6CA4 8DB7E0 E8F1FA'], ['Cherry blossom', '5E2B3A B5495B F28FA0 FBC7D0 FFF0F3'], ['Forest floor', '1F2A1D 3E4E2C 6B7F3A A69F5D D9CBA0'], ['Retro diner', 'D7263D F46036 2E294E 1B998B C5D86D']]
    .map(([n, s]) => ({ name: n, colours: s.split(' ').map(hx) }));
  const GREYS = [['White', 255], ['Grey 5%', 242], ['Grey 15%', 217], ['Grey 25%', 191], ['Grey 35%', 166], ['Grey 50%', 128], ['Grey 65%', 89], ['Grey 75%', 64], ['Grey 85%', 38], ['Black', 0]].map(([n, v]) => [n, [v, v, v]]);
  const withGreys = (l, mode) => { if (mode === 'few' && l.filter((x) => x[1][0] === x[1][1] && x[1][1] === x[1][2]).length >= 5) return l;   // ('few': only when it has under 5 greys of its own: the small screen palettes)
    const have = new Set(l.map((x) => hex(x[1]))); return l.concat(GREYS.filter((g) => !have.has(hex(g[1])))); };   // (every palette gets white, greys and black)
  const PAIRS = [{ id: 'white-on-black', label: 'White on black', text: '#FFFFFF', back: '#000000' }, { id: 'black-on-white', label: 'Black on white', text: '#000000', back: '#FFFFFF' }];
  const RECENT = 'craft-colour-recent', MINE = 'craft-my-swatches', FAVS = 'craft-colour-schemes', IMGPAL = 'craft-colour-picture', LASTSCHEME = 'craft-colour-scheme';
  const SLOTS = 'craft-colour-slots', TEMP = 'craft-colour-temp', PALS = 'craft-colour-palettes', RECENT_MAX = 10;
  // Recent: only colours you used (OK, or kept a moment), the last ten. Slots 0-9: ten places you fill yourself.
  // Temp: a tray while you build a set; Save as palette… makes it one of your own palettes (in the palette list, Yours).
  const addRecent = (h) => { if (!h) return; const l = (ls(RECENT, []) || []).filter((x) => x !== h); l.unshift(h); lsSet(RECENT, l.slice(0, RECENT_MAX)); };
  const slots = () => { const s = ls(SLOTS, []) || []; return Array.from({ length: 10 }, (_, i) => (s[i] && parse(s[i]) ? s[i] : null)); };
  const userPals = () => (ls(PALS, []) || []).filter((p) => p && p.name && Array.isArray(p.colours));
  const named = (list, prefix) => list.map((rgb, i) => [(prefix || '') + hex(rgb), rgb]);
  function palettes(o) {   // [{ id, name, group, list() → [[name, rgb]] | null }]
    const P = [{ id: 'auto', name: 'The visual’s own colours', group: 'Any', list: () => null },
      { id: 'web', name: 'Web colours (' + WEB.length + ' names)', group: 'Named', greys: true, list: () => webList || (webList = WEB.map((n) => [nice(n), parse(n).rgb])) },
      { id: 'standard', name: 'Standard colours (10)', group: 'Named', greys: true, list: () => STANDARD },
      { id: 'theme', name: 'Craft theme (10)', group: 'Named', greys: true, list: () => THEME }];
    for (const b of BITS) if (b.pal || (b.ch && b.ch.reduce((s, x) => s + x, 0) <= 9)) P.push({ id: 'bits:' + b.id, name: b.name.replace(/ \(.*?\)/, '') + ' (' + b.name.match(/\((.*)\)/)[1] + ')', group: 'Screen colours', greys: 'few', list: () => named(b.pal ? b.pal() : cube(...b.ch.map((c) => 1 << c))) });
    const M = window.CraftMedia; if (M && M.sets) for (const m of M.sets) P.push({ id: 'media:' + m.id, name: (m.icon ? m.icon + ' ' : '') + m.name + ' (' + m.colours.length + ')', group: 'Art media', greys: true, media: m.id, list: () => m.colours.map(([n, h]) => [n, hx(h)]) });
    P.push({ id: 'mine', name: 'My swatches', group: 'Yours', list: () => (ls(MINE, []) || []).filter((s) => s && parse(s.hex)).map((s) => [s.name || s.hex, parse(s.hex).rgb]) },
      { id: 'recent', name: 'Recent colours', group: 'Yours', list: () => (ls(RECENT, []) || []).slice(0, RECENT_MAX).map((h) => [h, hx(h)]) },
      { id: 'slots', name: 'Slots 0-9', group: 'Yours', list: () => slots().map((h, i) => (h ? ['Slot ' + i + '  ' + h, hx(h)] : null)).filter(Boolean) },
      { id: 'temp', name: 'Temp (the tray)', group: 'Yours', list: () => (ls(TEMP, []) || []).map((h) => [h, hx(h)]) },
      ...userPals().map((p) => ({ id: 'user:' + p.name, name: '★ ' + p.name + ' (' + p.colours.length + ')', group: 'Yours', user: p.name, list: () => { const q = userPals().find((x) => x.name === p.name); return q ? q.colours.filter((h) => parse(h)).map((h, i) => [p.name + ' ' + (i + 1) + '  ' + h, hx(h)]) : []; } })),
      { id: 'picture', name: 'From the last picture', group: 'Yours', greys: true, list: () => (ls(IMGPAL, []) || []).map((h) => [h, hx(h)]) },
      { id: 'scheme', name: 'The last harmony or scheme', group: 'Yours', greys: true, list: () => { const s = ls(LASTSCHEME, null); return s ? s.colours.map((h, i) => [s.name + ' ' + (i + 1), hx(h)]) : []; } });
    if (o && o.colours) P.push({ id: 'custom', name: o.coloursName || 'This app’s colours', group: 'Yours', greys: o.greys !== false, list: () => o.colours.map((c, i) => Array.isArray(c) && typeof c[0] === 'string' ? [c[0], parse(c[1]).rgb] : [typeof c === 'string' ? c : 'Colour ' + (i + 1), parse(c).rgb]) });
    return P;
  }

  // ---------------------------------------------------------------- little building parts
  let cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true; const s = document.createElement('style');
    s.textContent = `.cct{font:13px system-ui,sans-serif;display:grid;gap:8px;max-width:560px;color:inherit}
.cct select,.cct input[type=text],.cct input[type=number]{background:rgba(127,127,127,.12);color:inherit;border:1px solid rgba(127,127,127,.4);border-radius:7px;padding:4px 6px;font:inherit;min-width:0}
.cct select option,.cct select optgroup{background:#1d1f26;color:#e8e8ea}
.cct-top{display:flex;gap:6px;flex-wrap:wrap}.cct-top select{flex:1 1 150px}
.cct-area{display:grid;gap:8px;justify-items:center;min-height:100px}
.cct-wrap{position:relative;touch-action:none;user-select:none;max-width:100%}.cct-wrap canvas{display:block;width:100%;height:100%;border-radius:6px;cursor:crosshair}
.cct-mk{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #000,inset 0 0 0 1px #000;pointer-events:none;box-sizing:border-box}
.cct-mk.sub{width:10px;height:10px;margin:-5px 0 0 -5px;opacity:.85}
.cct-bm{position:absolute;top:-3px;bottom:-3px;width:7px;margin-left:-3.5px;border:2px solid #fff;border-radius:3px;box-shadow:0 0 0 1px #000;pointer-events:none;box-sizing:border-box}
.cct-bmv{position:absolute;left:-3px;right:-3px;height:7px;margin-top:-3.5px;border:2px solid #fff;border-radius:3px;box-shadow:0 0 0 1px #000;pointer-events:none;box-sizing:border-box}
.cct-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.cct-lbl{font-size:11.5px;opacity:.7;align-self:start}
.cct-chips{display:flex;flex-wrap:wrap;gap:4px}
.cct-chip{width:20px;height:20px;border-radius:5px;border:1px solid rgba(127,127,127,.5);cursor:pointer;padding:0;flex:none}
.cct-chip.on{outline:2px solid #22d3ee;outline-offset:1px}
.cct-slot{width:24px;height:24px;font:600 11px system-ui,sans-serif;display:flex;align-items:center;justify-content:center}
.cct-slot.empty{background:repeating-linear-gradient(45deg,transparent 0 4px,rgba(127,127,127,.18) 4px 6px);color:inherit;opacity:.75;border-style:dashed}
.cct-btn{background:rgba(127,127,127,.14);color:inherit;border:1px solid rgba(127,127,127,.4);border-radius:7px;padding:4px 9px;cursor:pointer;font:inherit}
.cct-btn.on{border-color:#22d3ee;color:#22d3ee}
.cct-check{background:conic-gradient(#bbb 25%,#fff 0 50%,#bbb 0 75%,#fff 0) 0 0/10px 10px}
.cct-now{width:46px;height:30px;border-radius:7px;border:1px solid rgba(127,127,127,.5);overflow:hidden;display:flex}
.cct-now>i{flex:1}
.cct-menu{width:min(280px,100%);display:grid;gap:4px}
.cct-menu h4{margin:6px 0 2px;font:600 12px system-ui,sans-serif;opacity:.8;padding:3px 6px;background:rgba(127,127,127,.15);border-radius:4px}
.cct-menu .cols{display:grid;grid-template-columns:repeat(10,1fr);gap:2px 4px}
.cct-menu .cols .cct-chip{width:100%;height:auto;aspect-ratio:1;border-radius:2px}
.cct-sl{display:grid;grid-template-columns:18px 1fr 58px;gap:6px;align-items:center;width:min(300px,100%)}
.cct-sl input[type=range]{-webkit-appearance:none;appearance:none;height:14px;border-radius:7px;border:1px solid rgba(127,127,127,.45);margin:0}
.cct-sl input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:18px;border-radius:4px;background:#fff;border:2px solid #333}
.cct-sl input[type=range]::-moz-range-thumb{width:10px;height:16px;border-radius:4px;background:#fff;border:2px solid #333}
.cct-num{display:grid;grid-template-columns:auto 62px auto;gap:4px 6px;align-items:center;font-size:12px}
.cct-scheme{display:flex;flex-direction:column;border-radius:8px;overflow:hidden;border:1px solid rgba(127,127,127,.35);cursor:pointer}
.cct-scheme.on{outline:2px solid #22d3ee}
.cct-scheme .st{display:flex;height:34px}.cct-scheme .st i{flex:1}
.cct-scheme .nm{display:flex;justify-content:space-between;font-size:11.5px;padding:3px 6px;background:rgba(127,127,127,.12)}
.cct-dlg{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center}
.cct-card{background:#1b1d24;color:#e8e8ea;border-radius:14px;padding:12px;box-shadow:0 20px 60px rgba(0,0,0,.5);max-height:94vh;overflow:auto;width:min(560px,94vw);box-sizing:border-box}
@media (prefers-color-scheme: light){.cct-card{background:#fbfbf8;color:#1d1f26}.cct select option,.cct select optgroup{background:#fff;color:#1d1f26}}`;
    document.head.append(s);
  }
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function box(W, H) { const wrap = mk('div', 'cct-wrap'); wrap.style.width = W + 'px'; wrap.style.aspectRatio = W + ' / ' + H; const cv = mk('canvas'); cv.width = W; cv.height = H; wrap.append(cv); return { wrap, cv, ctx: cv.getContext('2d', { willReadFrequently: true }), W, H }; }
  function marker(b, cls) { const m = mk('div', cls || 'cct-mk'); b.wrap.append(m); return (x, y) => { if (x != null) m.style.left = (x / b.W * 100) + '%'; if (y != null) m.style.top = (y / b.H * 100) + '%'; return m; }; }
  function paint(b, fn, T) { const w = b.W, h = b.H, img = b.ctx.createImageData(w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x + 0.5, y + 0.5); if (!c) continue; const s = T.fast(c), i = (y * w + x) * 4; d[i] = s[0]; d[i + 1] = s[1]; d[i + 2] = s[2]; d[i + 3] = 255; } b.ctx.putImageData(img, 0, 0); }
  function drag(b, fn, T) {
    b.wrap.addEventListener('pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); try { b.wrap.setPointerCapture(e.pointerId); } catch (x) { /* (no capture) */ }
      const at = (ev, ph) => { const r = b.wrap.getBoundingClientRect(); fn((ev.clientX - r.left) * b.W / r.width, (ev.clientY - r.top) * b.H / r.height, ph); };
      at(e, 'down'); const mv = (ev) => at(ev, 'move');
      const up = () => { b.wrap.removeEventListener('pointermove', mv); b.wrap.removeEventListener('pointerup', up); b.wrap.removeEventListener('pointercancel', up); T.pick(); };
      b.wrap.addEventListener('pointermove', mv); b.wrap.addEventListener('pointerup', up); b.wrap.addEventListener('pointercancel', up);
    });
  }
  function chip(T, rgb, name, cls) { const b = mk('button', 'cct-chip' + (cls ? ' ' + cls : '')); b.type = 'button'; const s = T.show(rgb), h = hex(s); b.style.background = h; b.title = (name && name !== h ? name + '  ' : '') + h; b.dataset.hex = h; if (h === T.hex()) b.classList.add('on'); b.onclick = () => T.setRGB(rgb, 'pick', name); return b; }
  const markOn = (root, T) => { const h = T.hex(); root.querySelectorAll('[data-hex]').forEach((c) => c.classList.toggle('on', c.dataset.hex === h)); };
  const MODEL = {
    hsv: { get: (T) => T.hsv.slice(), rgb: (v) => hsv2rgb(v[0], v[1], v[2]), set: (T, v, how) => T.setHSV(v[0], v[1], v[2], how), max: [360, 1, 1] },
    hsl: { get: (T) => hsv2hsl(...T.hsv), rgb: (v) => hsl2rgb(v[0], v[1], v[2]), set: (T, v, how) => { const [h, s, w] = hsl2hsv(v[0], v[1], v[2]); T.setHSV(h, w > 0 ? s : T.hsv[1], w, how); }, max: [360, 1, 1] },
    rgb: { get: (T) => T.raw().slice(), rgb: (v) => v, set: (T, v, how) => T.setRGB(v, how), max: [255, 255, 255] } };

  // ---------------------------------------------------------------- the visuals
  // a square: two channels across and down, one along the bar (beside it when vert)
  function plane(m, ix, iy, ib, vert) {
    return (area, T) => {
      const M = MODEL[m], W = 240, H = 200, f = box(W, H), bar = vert ? box(18, H) : box(W, 16), fm = marker(f), bm = marker(bar, vert ? 'cct-bmv' : 'cct-bm');
      if (vert) { const row = mk('div', 'cct-row'); row.style.flexWrap = 'nowrap'; row.style.alignItems = 'stretch'; f.wrap.style.flex = '0 1 240px'; bar.wrap.style.width = '18px'; bar.wrap.style.flex = 'none'; row.append(f.wrap, bar.wrap); area.append(row); } else area.append(f.wrap, bar.wrap);
      const pure = ib === 0 && m !== 'rgb'; let key = null, bkey = null;
      drag(f, (x, y) => { const v = M.get(T); v[ix] = cl(x / W) * M.max[ix]; v[iy] = (1 - cl(y / H)) * M.max[iy]; M.set(T, v, 'live'); }, T);
      drag(bar, (x, y) => { const v = M.get(T), t = vert ? 1 - cl(y / H) : cl(x / W); v[ib] = t * M.max[ib]; M.set(T, v, 'live'); }, T);
      return { update(full) {
        const v = M.get(T), k = v[ib].toFixed(4) + (ib ? '' : '|' + v.join());
        if (full || k !== key) { key = k; paint(f, (x, y) => { const u = v.slice(); u[ix] = x / W * M.max[ix]; u[iy] = (1 - y / H) * M.max[iy]; return M.rgb(u); }, T); }
        const bk = pure ? 'p' : v[ix].toFixed(4) + '|' + v[iy].toFixed(4);
        if (full || bk !== bkey) { bkey = bk; paint(bar, (x, y) => { const u = pure ? [0, 1, m === 'hsl' ? 0.5 : 1] : v.slice(); u[ib] = (vert ? 1 - y / H : x / bar.W) * M.max[ib]; return M.rgb(u); }, T); }
        fm(v[ix] / M.max[ix] * W, (1 - v[iy] / M.max[iy]) * H);
        if (vert) bm(null, (1 - v[ib] / M.max[ib]) * H); else bm(v[ib] / M.max[ib] * W);
      } };
    };
  }
  // a wheel: hue round it, saturation (white middle) or brightness (dark middle) out from the middle, the other one on the bar
  function disc(rc, bc) {
    return (area, T) => {
      const D = 220, f = box(D, D), bar = box(D, 16), fm = marker(f), bm = marker(bar, 'cct-bm'), c = D / 2, Rr = D / 2 - 1; area.append(f.wrap, bar.wrap);
      const polar = (x, y) => [((Math.atan2(y - c, x - c) * 180 / Math.PI) + 360) % 360, Math.hypot(x - c, y - c) / Rr]; let key = null;
      drag(f, (x, y) => { const [h, r] = polar(x, y), v = T.hsv.slice(); v[0] = h; v[rc] = cl(r); T.setHSV(v[0], v[1], v[2], 'live'); }, T);
      drag(bar, (x) => { const v = T.hsv.slice(); v[bc] = cl(x / D); T.setHSV(v[0], v[1], v[2], 'live'); }, T);
      return { f, c, Rr, update(full) {
        const v = T.hsv, k = v[bc].toFixed(4);
        if (full || k !== key) { key = k; paint(f, (x, y) => { const [h, r] = polar(x, y); if (r > 1) return null; const u = [h, 0, 0]; u[rc] = r; u[bc] = v[bc]; return hsv2rgb(u[0], u[1], u[2]); }, T); }
        paint(bar, (x) => { const u = v.slice(); u[bc] = x / D; return hsv2rgb(u[0], u[1], u[2]); }, T);
        const a = v[0] * Math.PI / 180; fm(c + Math.cos(a) * v[rc] * Rr, c + Math.sin(a) * v[rc] * Rr); bm(v[bc] * D);
      } };
    };
  }
  // a hue ring round a triangle (hue, white, black), a square (saturation × brightness) or a light square (HSL)
  function ring(inner) {
    return (area, T) => {
      const D = 240, c = D / 2, Ro = c - 1, Ri = Ro * 0.8, f = box(D, D), rm = marker(f), im = marker(f); area.append(f.wrap);
      const rt = Ri - 4, q = rt / Math.SQRT2, rad = Math.PI / 180; let key = null, mode = 'ring';
      const tri = (h) => [0, 120, 240].map((d) => [c + rt * Math.cos((h + d) * rad), c + rt * Math.sin((h + d) * rad)]);
      const bary = (P, [A, B, C]) => { const v0 = [B[0] - A[0], B[1] - A[1]], v1 = [C[0] - A[0], C[1] - A[1]], v2 = [P[0] - A[0], P[1] - A[1]], d = v0[0] * v1[1] - v1[0] * v0[1], b = (v2[0] * v1[1] - v1[0] * v2[1]) / d, g = (v0[0] * v2[1] - v2[0] * v0[1]) / d; return [1 - b - g, b, g]; };
      const hsl = inner === 'sl';
      drag(f, (x, y, ph) => {
        const r = Math.hypot(x - c, y - c), h = ((Math.atan2(y - c, x - c) / rad) + 360) % 360;
        if (ph === 'down') mode = r >= Ri - 2 ? 'ring' : 'in';
        const v = T.hsv.slice();
        if (mode === 'ring') return T.setHSV(h, v[1], v[2], 'live');
        if (inner === 'tri') { let w = bary([x, y], tri(v[0])).map((k) => Math.max(0, k)); const s = w[0] + w[1] + w[2]; w = w.map((k) => k / s); const val = w[0] + w[1]; return T.setHSV(v[0], val ? w[0] / val : v[1], val, 'live'); }
        const u = cl((x - (c - q)) / (2 * q)), t = 1 - cl((y - (c - q)) / (2 * q));
        if (hsl) { const [hh, ss, vv] = hsl2hsv(v[0], u, t); return T.setHSV(hh, vv > 0 ? ss : v[1], vv, 'live'); }
        T.setHSV(v[0], u, t, 'live');
      }, T);
      return { update(full) {
        const v = T.hsv, k = v[0].toFixed(3), hue = hsv2rgb(v[0], 1, 1);
        if (full || k !== key) { key = k; const tr = tri(v[0]);
          paint(f, (x, y) => {
            const r = Math.hypot(x - c, y - c);
            if (r <= Ro && r >= Ri) return hsv2rgb(((Math.atan2(y - c, x - c) / rad) + 360) % 360, 1, 1);
            if (inner === 'tri') { const w = bary([x, y], tr); if (w[0] < -0.01 || w[1] < -0.01 || w[2] < -0.01) return null; return hue.map((ch) => ch * w[0] + 255 * w[1]); }
            if (Math.abs(x - c) > q || Math.abs(y - c) > q) return null;
            const u = (x - (c - q)) / (2 * q), t = 1 - (y - (c - q)) / (2 * q);
            return hsl ? hsl2rgb(v[0], u, t) : hsv2rgb(v[0], u, t);
          }, T); }
        rm(c + Math.cos(v[0] * rad) * (Ri + Ro) / 2, c + Math.sin(v[0] * rad) * (Ri + Ro) / 2);
        if (inner === 'tri') { const [A, B, C] = tri(v[0]), wH = v[1] * v[2], wW = v[2] - wH, wB = 1 - v[2]; im(A[0] * wH + B[0] * wW + C[0] * wB, A[1] * wH + B[1] * wW + C[1] * wB); }
        else if (hsl) { const [, s, l] = hsv2hsl(...v); im(c - q + s * 2 * q, c - q + (1 - l) * 2 * q); }
        else im(c - q + v[1] * 2 * q, c - q + (1 - v[2]) * 2 * q);
      } };
    };
  }
  // the numbers (and sliders): H S B, R G B, C M Y K, #hex
  const CHS = [['H', 'hsv', 0, 360, '°'], ['S', 'hsv', 1, 100, '%'], ['B', 'hsv', 2, 100, '%'], ['R', 'rgb', 0, 255, ''], ['G', 'rgb', 1, 255, ''], ['B', 'rgb', 2, 255, ''], ['C', 'cmyk', 0, 100, '%'], ['M', 'cmyk', 1, 100, '%'], ['Y', 'cmyk', 2, 100, '%'], ['K', 'cmyk', 3, 100, '%']];
  const chGet = (T, [, m, i]) => m === 'hsv' ? (i ? T.hsv[i] * 100 : T.hsv[0]) : m === 'rgb' ? T.raw()[i] : cmyk(T.raw())[i];
  const chWith = (T, [, m, i], val) => { if (m === 'hsv') { const v = T.hsv.slice(); v[i] = i ? val / 100 : val; return { hsv: v }; } if (m === 'rgb') { const v = T.raw().slice(); v[i] = val; return { rgb: v }; } const k = cmyk(T.raw()); k[i] = val; return { rgb: cmyk2rgb(...k) }; };
  const chSet = (T, ch, val, how) => { const r = chWith(T, ch, val); if (r.hsv) T.setHSV(r.hsv[0], r.hsv[1], r.hsv[2], how); else T.setRGB(r.rgb, how); };
  const chRGB = (T, ch, val) => { const r = chWith(T, ch, val); return r.hsv ? hsv2rgb(...r.hsv) : r.rgb; };
  function numbers(T, wrapCls) {
    const el = mk('div', wrapCls || 'cct-num'), ins = [];
    for (const ch of CHS) { const lab = mk('span', null, ch[0] + ':'), inp = mk('input'); inp.type = 'number'; inp.min = 0; inp.max = ch[3]; inp.onchange = () => chSet(T, ch, cl(+inp.value || 0, 0, ch[3]), 'pick'); ins.push([ch, inp]); el.append(lab, inp, mk('span', null, ch[4])); }
    const hl = mk('span', null, '#'), hi = mk('input'); hi.type = 'text'; hi.onchange = () => { const p = parse(hi.value); if (p) T.setRGB(p.rgb, 'pick'); }; el.append(hl, hi, mk('span'));
    return { el, update() { for (const [ch, inp] of ins) if (document.activeElement !== inp) inp.value = Math.round(chGet(T, ch)); if (document.activeElement !== hi) hi.value = T.hex().slice(1); } };
  }
  function channelVis(area, T) {   // pick the channel the bar runs (H S B R G B); the square shows the other two; the numbers beside
    const MAP = { H: ['hsv', 1, 2, 0], S: ['hsv', 0, 2, 1], B: ['hsv', 0, 1, 2], R: ['rgb', 2, 1, 0], G: ['rgb', 2, 0, 1], b: ['rgb', 0, 1, 2] };
    let which = ls('craft-colour-channel', 'S'); if (!MAP[which]) which = 'S';
    const radios = mk('div', 'cct-row'), host = mk('div', 'cct-area'), nums = numbers(T); let inner = null;
    const build = () => { host.replaceChildren(); const [m, a, b, c] = MAP[which]; inner = plane(m, a, b, c, true)(host, T); inner.update(true); radios.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.k === which)); };
    for (const k of Object.keys(MAP)) { const btn = mk('button', 'cct-btn', k === 'b' ? 'B (blue)' : k === 'B' ? 'B (bright)' : k); btn.type = 'button'; btn.dataset.k = k; btn.title = 'The bar runs ' + { H: 'hue', S: 'saturation', B: 'brightness', R: 'red', G: 'green', b: 'blue' }[k]; btn.onclick = () => { which = k; lsSet('craft-colour-channel', k); build(); }; radios.append(btn); }
    const row = mk('div', 'cct-row'); row.style.alignItems = 'flex-start'; row.style.justifyContent = 'center'; row.append(host, nums.el); area.append(radios, row); build();
    return { update(full) { inner.update(full); nums.update(); } };
  }
  function sliders(area, T) {
    const rows = [], el = mk('div', 'cct-sl');
    const grad = (ch) => 'linear-gradient(90deg,' + [0, 1, 2, 3, 4, 5, 6].map((k) => hex(T.show(chRGB(T, ch, ch[3] * k / 6)))).join(',') + ')';
    for (const ch of CHS) {
      const r = mk('input'); r.type = 'range'; r.min = 0; r.max = ch[3]; r.step = 1; const n = mk('input'); n.type = 'number'; n.min = 0; n.max = ch[3];
      r.oninput = () => chSet(T, ch, +r.value, 'live'); r.onchange = () => T.pick(); n.onchange = () => chSet(T, ch, cl(+n.value || 0, 0, ch[3]), 'pick');
      el.append(mk('b', null, ch[0]), r, n); rows.push([ch, r, n]);
    }
    let ar = null, an = null;
    if (T.alphaOn) { ar = mk('input'); ar.type = 'range'; ar.min = 0; ar.max = 100; an = mk('input'); an.type = 'number'; an.min = 0; an.max = 100; ar.oninput = () => T.setA(+ar.value / 100, 'live'); ar.onchange = () => T.pick(); an.onchange = () => T.setA(cl(+an.value / 100), 'pick'); el.append(mk('b', null, 'A'), ar, an); }
    area.append(el);
    return { update() {
      for (const [ch, r, n] of rows) { const v = Math.round(chGet(T, ch)); if (document.activeElement !== r) r.value = v; if (document.activeElement !== n) n.value = v; r.style.background = grad(ch); }
      if (ar) { const v = Math.round(T.a * 100); if (document.activeElement !== ar) ar.value = v; if (document.activeElement !== an) an.value = v; ar.style.background = 'linear-gradient(90deg,transparent,' + T.hex() + '),conic-gradient(#bbb 25%,#fff 0 50%,#bbb 0 75%,#fff 0) 0 0/10px 10px'; }
    } };
  }
  // Office-style: Automatic, the theme with its lighter and darker steps, the standard colours, recent, More colours…
  const steps = (rgb) => { const [h, s, l] = rgb2hsl(rgb), lt = (p) => hsl2rgb(h, s, l + (1 - l) * p), dk = (p) => hsl2rgb(h, s, l * (1 - p));
    return l < 0.2 ? [[lt(0.5), 'lighter 50%'], [lt(0.35), 'lighter 35%'], [lt(0.25), 'lighter 25%'], [lt(0.15), 'lighter 15%'], [lt(0.05), 'lighter 5%']]
      : l > 0.8 ? [[dk(0.05), 'darker 5%'], [dk(0.15), 'darker 15%'], [dk(0.25), 'darker 25%'], [dk(0.35), 'darker 35%'], [dk(0.5), 'darker 50%']]
        : [[lt(0.8), 'lighter 80%'], [lt(0.6), 'lighter 60%'], [lt(0.4), 'lighter 40%'], [dk(0.25), 'darker 25%'], [dk(0.5), 'darker 50%']]; };
  function office(area, T) {
    const list = T.listRaw(), base = list || (T.o.theme ? T.o.theme.map((c, i) => [Array.isArray(c) ? c[0] : 'Theme ' + (i + 1), parse(Array.isArray(c) ? c[1] : c).rgb]) : THEME);
    const el = mk('div', 'cct-menu'), cols = () => mk('div', 'cols');
    if (T.o.auto !== false) { const ar = parse(T.o.auto || '#000000').rgb, b = mk('button', 'cct-btn'); b.type = 'button'; b.style.cssText = 'display:flex;gap:8px;align-items:center;text-align:left'; const sw = mk('i'); sw.style.cssText = 'width:16px;height:16px;border:1px solid rgba(127,127,127,.6);background:' + hex(ar); b.append(sw, document.createTextNode(T.o.autoLabel || 'Automatic')); b.onclick = () => T.auto(ar); el.append(b); }
    const ex = T.o.extras === true ? PAIRS : Array.isArray(T.o.extras) ? T.o.extras : [];
    if (ex.length) { const r = mk('div', 'cct-row'); for (const x of ex) { const b = mk('button', 'cct-btn'); b.type = 'button'; b.title = x.label + ': the text and the background together'; b.style.cssText = 'display:flex;gap:7px;align-items:center;flex:1';
        const s = mk('span', null, 'Aa'); s.style.cssText = `background:${x.back};color:${x.text};font-weight:700;padding:1px 6px;border-radius:3px;border:1px solid rgba(127,127,127,.6)`; b.append(s, document.createTextNode(x.label)); b.onclick = () => T.extra(x); r.append(b); } el.append(r); }
    el.append(mk('h4', null, list ? T.palName() : 'Theme colours'));
    if (base.length <= 12) {
      const top = cols(), sub = cols(); top.style.gridTemplateColumns = sub.style.gridTemplateColumns = 'repeat(' + base.length + ',1fr)';
      for (const [n, rgb] of base) top.append(chip(T, rgb, n));
      for (let k = 0; k < 5; k++) for (const [n, rgb] of base) { const [c, w] = steps(rgb)[k]; sub.append(chip(T, c, n + ', ' + w)); }
      sub.style.marginTop = '4px'; el.append(top, sub);
    } else { const g = cols(); for (const [n, rgb] of base) g.append(chip(T, rgb, n)); el.append(g); }
    if (!list || T.palId() !== 'standard') { el.append(mk('h4', null, 'Standard colours')); const s = cols(); for (const [n, rgb] of STANDARD) s.append(chip(T, rgb, n)); el.append(s); }
    { el.append(mk('h4', null, 'Greys')); const g = cols(); for (const [n, rgb] of GREYS) g.append(chip(T, rgb, n)); el.append(g); }
    const rec = (ls(RECENT, []) || []).slice(0, 10); if (rec.length) { el.append(mk('h4', null, 'Recent colours')); const r = cols(); for (const h of rec) r.append(chip(T, hx(h), h)); el.append(r); }
    if (T.canMore()) { const m = mk('button', 'cct-btn', '🎨 More colours…'); m.type = 'button'; m.style.textAlign = 'left'; m.onclick = () => T.more(); el.append(m); }
    area.append(el); return { update() { markOn(el, T); } };
  }
  // a honeycomb: light in the middle, darker to the edge, hue round it (or the palette laid out the same way), greys under it
  function hexagon(area, T) {
    const NS = 'http://www.w3.org/2000/svg', S = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
    const list = T.list(); let cells = [], N;
    const ringCells = (k) => { if (!k) return [[0, 0]]; const out = []; let q = k, r = -k; for (const [dq, dr] of [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]]) for (let i = 0; i < k; i++) { out.push([q, r]); q += dq; r += dr; } return out; };
    if (!list) { N = 6; for (let k = 0; k <= N; k++) for (const [q, r] of ringCells(k)) { const px = q + r / 2, py = r * 0.866, h = ((Math.atan2(py, px) * 180 / Math.PI) + 330) % 360; cells.push({ q, r, rgb: k ? hsl2rgb(h, 1, 1 - 0.74 * k / N) : [255, 255, 255], name: '' }); } }
    else {
      const cs = list.slice().sort((a, b) => rgb2hsl(b[1])[2] - rgb2hsl(a[1])[2]); N = 0; while (1 + 3 * N * (N + 1) < cs.length) N++;
      let at = 0; for (let k = 0; k <= N && at < cs.length; k++) { const rc = ringCells(k), take = cs.slice(at, at + rc.length); at += take.length;
        const ang = ([q, r]) => ((Math.atan2(r * 0.866, q + r / 2) * 180 / Math.PI) + 330) % 360; const slots = rc.slice().sort((a, b) => ang(a) - ang(b)), byHue = take.slice().sort((a, b) => rgb2hsv(a[1])[0] - rgb2hsv(b[1])[0]);
        byHue.forEach((c, i) => { const [q, r] = slots[Math.floor(i * slots.length / byHue.length)]; cells.push({ q, r, rgb: c[1], name: c[0] }); }); }
    }
    const s = 228 / ((2 * N + 1) * Math.sqrt(3)), w = Math.sqrt(3) * s, grey = list ? [] : Array.from({ length: 13 }, (_, i) => [255 - Math.round(i * 255 / 12), 'Grey ' + Math.round(100 - i * 100 / 12) + '%']);
    const H = (2 * N + 1) * 1.5 * s + (grey.length ? 2 * w : 0) + 8, svg = S('svg', { viewBox: `${-114} ${-(N + 0.7) * 1.5 * s} 228 ${H}`, width: 240, style: 'max-width:100%;display:block;touch-action:manipulation' });
    const pts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 180 * (60 * i - 30); return (cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2); }).join(' ');
    const polys = []; const add = (cx, cy, rgb, name) => { const h = hex(T.show(rgb)), p = S('polygon', { points: pts(cx, cy, s * 0.98), fill: h, stroke: 'rgba(0,0,0,.15)', 'stroke-width': 0.5, style: 'cursor:pointer' }, svg); S('title', {}, p).textContent = (name ? name + '  ' : '') + h; p.dataset.hex = h; p.onclick = () => T.setRGB(rgb, 'pick', name); polys.push(p); };
    for (const c of cells) add(w * (c.q + c.r / 2), 1.5 * s * c.r, c.rgb, c.name);
    if (grey.length) { const y0 = (N + 1) * 1.5 * s + 4; grey.forEach(([v, n], i) => add(-w * 6 + i * w, y0 + (i % 2) * 0.75 * s, [v, v, v], n)); }
    area.append(svg);
    return { update() { const h = T.hex(); for (const p of polys) { const on = p.dataset.hex === h; p.setAttribute('stroke', on ? '#fff' : 'rgba(0,0,0,.15)'); p.setAttribute('stroke-width', on ? 2.5 : 0.5); if (on) svg.append(p); } } };
  }
  // a paint grid: hues down, pale … deep … bright across, greys under it (or the palette as a grid)
  function grid(area, T) {
    const list = T.list(), el = mk('div'), TONES = [[0.55, 0.92], [0.5, 0.84], [0.45, 0.74], [0.4, 0.62], [0.42, 0.5], [0.5, 0.38], [0.6, 0.27], [0.8, 0.22], [1, 0.3], [1, 0.4], [1, 0.5], [1, 0.62], [1, 0.75]];
    let cells;
    if (!list) { cells = []; for (let r = 0; r < 14; r++) for (const [s, l] of TONES) { const h = (r * 360 / 14 + 340) % 360; cells.push([hsl2rgb(h, s, l), '']); } for (let i = 0; i < 13; i++) { const v = 255 - Math.round(i * 255 / 12); cells.push([[v, v, v], 'Grey']); } }
    else cells = list.map(([n, rgb]) => [rgb, n]);
    const cols = list ? Math.min(16, Math.max(6, Math.ceil(Math.sqrt(cells.length * 1.4)))) : 13;
    el.style.cssText = `display:grid;grid-template-columns:repeat(${cols},1fr);gap:${list ? 3 : 1}px;width:min(${list ? 300 : 260}px,100%)`;
    cells.forEach(([rgb, n], i) => { const c = chip(T, rgb, n); c.style.width = '100%'; c.style.height = 'auto'; c.style.aspectRatio = '1'; c.style.borderRadius = list ? '4px' : '1px'; if (!list && i >= 14 * 13) c.style.marginTop = '6px'; el.append(c); });
    area.append(el); return { update() { markOn(el, T); } };
  }
  // swatches with their names (the palette; on 'auto' the web colours), with a search
  function swatches(area, T) {
    const list = T.list() || palettes().find((p) => p.id === 'web').list(), q = mk('input'); q.type = 'text'; q.placeholder = 'Find a colour by name or #hex'; q.style.width = 'min(300px,100%)';
    const big = list.length > 80, el = mk('div');   // (rows keep their size: the list scrolls instead of squeezing the swatches to lines)
    el.style.cssText = `display:grid;grid-template-columns:repeat(auto-fill,minmax(${big ? 62 : 74}px,1fr));grid-auto-rows:max-content;align-content:start;gap:${big ? 4 : 6}px;width:100%;max-height:340px;min-height:120px;flex:1 1 auto;overflow:auto`;
    const media = T.palMedia();
    const draw = () => { el.replaceChildren(); const t = q.value.trim().toLowerCase();
      for (const [n, rgb] of list) { const h = hex(T.show(rgb)); if (t && !(n.toLowerCase().includes(t) || h.toLowerCase().includes(t))) continue;
        const c = mk('button'); c.type = 'button'; c.dataset.hex = h; c.title = n + '  ' + h; c.style.cssText = 'padding:0;border:1px solid rgba(127,127,127,.4);border-radius:8px;overflow:hidden;cursor:pointer;background:none;color:inherit;font:11px system-ui,sans-serif;text-align:left';
        const face = mk('div'); face.style.height = big ? '30px' : '40px'; if (media && window.CraftMedia && window.CraftMedia.swatch) window.CraftMedia.swatch(face, h, media); else face.style.background = h;
        const nm = mk('div', null, n); nm.style.cssText = 'padding:3px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(127,127,127,.12)';
        c.append(face, nm); c.onclick = () => T.setRGB(rgb, 'pick', n); el.append(c); }
      markOn(el, T); };
    q.oninput = draw; area.append(q, el); draw();
    return { update() { el.querySelectorAll('[data-hex]').forEach((c) => { c.style.outline = c.dataset.hex === T.hex() ? '2px solid #22d3ee' : ''; }); } };
  }
  // harmony: the wheel with the colours that go with yours, by a rule
  const RULES = { complementary: [0, 180], analogous: [-30, 0, 30], 'analogous (5)': [-40, -20, 0, 20, 40], triadic: [0, 120, 240], 'split complementary': [0, 150, 210], tetradic: [0, 60, 180, 240], square: [0, 90, 180, 270], monochrome: 'mono', shades: 'shades' };
  function harmonyOf(hsv, rule) {
    const [h, s, v] = hsv, r = RULES[rule] || RULES.complementary;
    if (r === 'mono') return [1, 0.75, 0.5, 0.3, 0.15].map((k) => hsv2rgb(h, s * k, v));
    if (r === 'shades') return [1, 0.8, 0.6, 0.4, 0.22].map((k) => hsv2rgb(h, s, v * k));
    return r.map((a) => hsv2rgb((h + a + 360) % 360, s, v));
  }
  function harmonyVis(area, T) {
    let rule = ls('craft-colour-rule', 'complementary'); if (!RULES[rule]) rule = 'complementary';
    const sel = mk('select'); for (const k of Object.keys(RULES)) { const o = mk('option', null, k[0].toUpperCase() + k.slice(1)); o.value = k; o.selected = k === rule; sel.append(o); }
    sel.onchange = () => { rule = sel.value; lsSet('craft-colour-rule', rule); up(true); };
    area.append(sel); const inner = disc(1, 2)(area, T), subs = [], strip = mk('div', 'cct-row'), btns = mk('div', 'cct-row');
    const keep = mk('button', 'cct-btn', '★ Keep as a scheme'), use = mk('button', 'cct-btn', 'Use as the palette'); keep.type = use.type = 'button';
    const cur = () => harmonyOf(T.hsv, rule).map((c) => hex(T.show(c)));
    keep.onclick = () => { const f = ls(FAVS, []) || []; f.unshift({ name: 'Harmony: ' + rule + ' ' + T.hex(), colours: cur() }); lsSet(FAVS, f.slice(0, 200)); T.toast('Kept with your schemes (★ in Colour schemes)'); };
    use.onclick = () => { lsSet(LASTSCHEME, { name: rule, colours: cur() }); T.usePalette('scheme'); };
    btns.append(keep, use); area.append(strip, btns);
    function up(full) {
      inner.update(full); const cs = harmonyOf(T.hsv, rule), hs = cs.map((c) => rgb2hsv(c));
      while (subs.length < cs.length) { const m = mk('div', 'cct-mk sub'); inner.f.wrap.append(m); subs.push(m); }
      subs.forEach((m, i) => { m.style.display = i < cs.length ? '' : 'none'; if (i >= cs.length) return; const [h, s] = hs[i], a = h * Math.PI / 180; m.style.left = ((inner.c + Math.cos(a) * s * inner.Rr) / inner.f.W * 100) + '%'; m.style.top = ((inner.c + Math.sin(a) * s * inner.Rr) / inner.f.H * 100) + '%'; });
      strip.replaceChildren(...cs.map((c, i) => { const b = chip(T, c, rule + ' ' + (i + 1)); b.style.width = '40px'; b.style.height = '32px'; return b; }));
    }
    return { update: up };
  }
  // five-colour schemes: ours, from your colour, random, by hue, the ones you kept
  const WORDS1 = 'Quiet Bright Velvet Paper Copper Morning Midnight Salt Honey Cloud Ember Moss Tin Coral Amber Frost Dusty Lucky Sunday Harbour'.split(' '), WORDS2 = 'garden kite lantern harbour orchard parade meadow street ribbon tide ladder market voyage river quilt canyon'.split(' ');
  function randomScheme() {
    const rules = ['analogous (5)', 'triadic', 'split complementary', 'monochrome', 'tetradic', 'complementary'], rule = rules[Math.floor(Math.random() * rules.length)], h = Math.random() * 360;
    let cs = harmonyOf([h, 0.35 + Math.random() * 0.55, 0.45 + Math.random() * 0.5], rule);
    while (cs.length < 5) { const [hh, ss, vv] = rgb2hsv(cs[cs.length % 2]); cs.push(hsv2rgb(hh, ss * 0.35, Math.min(1, vv * 1.25 + 0.1))); }
    cs = cs.slice(0, 5).map((c, i) => { const [hh, ss, vv] = rgb2hsv(c); return hsv2rgb(hh, cl(ss * (0.6 + 0.5 * ((i * 37) % 5) / 4)), cl(vv * (0.55 + 0.45 * ((i * 53) % 5) / 4) + (i === 4 ? 0.2 : 0))); });
    return { name: WORDS1[Math.floor(Math.random() * WORDS1.length)] + ' ' + WORDS2[Math.floor(Math.random() * WORDS2.length)], colours: cs.map(R) };
  }
  function schemesVis(area, T) {
    let tab = ls('craft-colour-scheme-tab', 'top'), random = Array.from({ length: 12 }, randomScheme), chosen = null;
    const tabs = mk('div', 'cct-row'), listEl = mk('div'), big = mk('div', 'cct-row'), btns = mk('div', 'cct-row');
    listEl.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;width:100%;max-height:300px;overflow:auto';
    const TABS = [['top', 'Ours'], ['yours', 'From your colour'], ['random', 'Random'], ['hue', 'By hue'], ['kept', '★ Kept']];
    const fav = () => (ls(FAVS, []) || []).map((s) => ({ name: s.name, colours: s.colours.map(hx) }));
    const items = () => tab === 'top' ? SCHEMES : tab === 'random' ? random : tab === 'kept' ? fav()
      : tab === 'hue' ? SCHEMES.slice().sort((a, b) => rgb2hsv(a.colours[2])[0] - rgb2hsv(b.colours[2])[0])
        : Object.keys(RULES).map((r) => { let cs = harmonyOf(T.hsv, r); while (cs.length < 5) cs = cs.concat(harmonyOf([T.hsv[0], T.hsv[1] * 0.4, Math.min(1, T.hsv[2] + 0.25)], r)); return { name: 'Your colour: ' + r, colours: cs.slice(0, 5).map(R) }; });
    const pickScheme = (s) => { chosen = s; lsSet(LASTSCHEME, { name: s.name, colours: s.colours.map(hex) }); big.replaceChildren(...s.colours.map((c, i) => { const b = chip(T, c, s.name + ' ' + (i + 1)); b.style.width = '44px'; b.style.height = '36px'; return b; })); draw(); };
    function draw() {
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab)); listEl.replaceChildren();
      const its = items(); if (!its.length) listEl.append(mk('div', 'cct-lbl', 'Nothing kept yet: ★ a scheme (or Keep a harmony) to see it here.'));
      for (const s of its) { const card = mk('div', 'cct-scheme' + (chosen && chosen.name === s.name ? ' on' : '')), st = mk('div', 'st'), nm = mk('div', 'nm');
        for (const c of s.colours) { const i = mk('i'); i.style.background = hex(T.show(c)); i.title = hex(T.show(c)); st.append(i); }
        const star = mk('span', null, fav().some((f) => f.name === s.name) ? '★' : '☆'); star.style.cursor = 'pointer'; star.title = 'Keep / forget this scheme';
        star.onclick = (e) => { e.stopPropagation(); let f = ls(FAVS, []) || []; if (f.some((x) => x.name === s.name)) f = f.filter((x) => x.name !== s.name); else f.unshift({ name: s.name, colours: s.colours.map(hex) }); lsSet(FAVS, f.slice(0, 200)); draw(); };
        nm.append(mk('span', null, s.name), star); card.append(st, nm); card.onclick = () => pickScheme(s); listEl.append(card); }
    }
    for (const [t, n] of TABS) { const b = mk('button', 'cct-btn', n); b.type = 'button'; b.dataset.t = t; b.onclick = () => { if (t === 'random' && tab === 'random') random = Array.from({ length: 12 }, randomScheme); tab = t; lsSet('craft-colour-scheme-tab', t); draw(); }; tabs.append(b); }
    const use = mk('button', 'cct-btn', 'Use the chosen scheme as the palette'); use.type = 'button'; use.onclick = () => { if (chosen) T.usePalette('scheme'); else T.toast('Choose a scheme first'); };
    const more = mk('button', 'cct-btn', '🎲 More random'); more.type = 'button'; more.onclick = () => { random = Array.from({ length: 12 }, randomScheme); tab = 'random'; draw(); };
    btns.append(use, more); area.append(tabs, listEl, mk('div', 'cct-lbl', 'Click a scheme, then a colour in it:'), big, btns); draw();
    return { update() { markOn(big, T); if (tab === 'yours') draw(); } };
  }
  // from a picture (open, paste or drop one; point at it) or anywhere on the screen
  function medianCut(px, n) {
    let boxes = [px];
    while (boxes.length < n) { let bi = -1, bw = -1, bc = 0;
      boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } if (hi - lo > bw) { bw = hi - lo; bi = i; bc = c; } } });
      if (bi < 0) break; const b = boxes[bi].sort((x, y) => x[bc] - y[bc]), m = b.length >> 1; boxes.splice(bi, 1, b.slice(0, m), b.slice(m)); }
    return boxes.filter((b) => b.length).sort((a, b) => b.length - a.length).map((b) => R([0, 1, 2].map((c) => b.reduce((s, p) => s + p[c], 0) / b.length)));
  }
  function imageVis(area, T) {
    const f = box(240, 180), chips = mk('div', 'cct-chips'), row = mk('div', 'cct-row'), fileIn = mk('input'); fileIn.type = 'file'; fileIn.accept = 'image/*'; fileIn.style.display = 'none';
    const open = mk('button', 'cct-btn', '📂 Open a picture'); open.type = 'button'; open.onclick = () => fileIn.click();
    row.append(open, fileIn);
    if (window.EyeDropper) { const eye = mk('button', 'cct-btn', '💧 Pick from the screen'); eye.type = 'button'; eye.onclick = async () => { try { const r = await new window.EyeDropper().open(); const p = parse(r.sRGBHex); if (p) T.setRGB(p.rgb, 'pick'); } catch (e) { /* (cancelled) */ } }; row.append(eye); }
    const use = mk('button', 'cct-btn', 'Use its colours as the palette'); use.type = 'button'; use.onclick = () => T.usePalette('picture'); row.append(use);
    f.ctx.fillStyle = 'rgba(127,127,127,.15)'; f.ctx.fillRect(0, 0, 240, 180); f.ctx.fillStyle = '#999'; f.ctx.font = '13px system-ui'; f.ctx.textAlign = 'center'; f.ctx.fillText('Open, paste or drop a picture here', 120, 92);
    let has = false;
    const showPal = () => chips.replaceChildren(...(ls(IMGPAL, []) || []).map((h) => chip(T, hx(h), h)));
    function load(file) { if (!file || !/^image\//.test(file.type)) return; const img = new Image(); img.onload = () => {
      const sc = Math.min(240 / img.width, 180 / img.height); f.ctx.clearRect(0, 0, 240, 180); f.ctx.drawImage(img, (240 - img.width * sc) / 2, (180 - img.height * sc) / 2, img.width * sc, img.height * sc); has = true;
      const d = f.ctx.getImageData(0, 0, 240, 180).data, px = []; for (let i = 0; i < d.length; i += 4 * 3) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
      lsSet(IMGPAL, medianCut(px, 10).map(hex)); showPal(); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(file); }
    fileIn.onchange = () => load(fileIn.files[0]);
    f.wrap.addEventListener('dragover', (e) => e.preventDefault()); f.wrap.addEventListener('drop', (e) => { e.preventDefault(); load(e.dataTransfer.files[0]); });
    const paste = (e) => { if (!area.isConnected) return document.removeEventListener('paste', paste); const it = [...(e.clipboardData ? e.clipboardData.items : [])].find((x) => x.type.startsWith('image/')); if (it) load(it.getAsFile()); };
    document.addEventListener('paste', paste);
    drag(f, (x, y) => { if (!has) return; const d = f.ctx.getImageData(Math.max(0, Math.min(239, x | 0)), Math.max(0, Math.min(179, y | 0)), 1, 1).data; if (d[3] > 0) T.setRGB([d[0], d[1], d[2]], 'live'); }, T);
    area.append(row, f.wrap, mk('div', 'cct-lbl', 'Its main colours:'), chips); showPal();
    return { update() { markOn(chips, T); } };
  }
  const VIS = [
    { id: 'triangle', name: 'Ring and triangle', group: 'Wheels and rings', make: ring('tri') },
    { id: 'ring-square', name: 'Ring and square', group: 'Wheels and rings', make: ring('sv') },
    { id: 'ring-light', name: 'Ring and light square (HSL)', group: 'Wheels and rings', make: ring('sl') },
    { id: 'wheel', name: 'Colour wheel (white middle)', group: 'Wheels and rings', make: disc(1, 2) },
    { id: 'wheel-dark', name: 'Colour wheel (dark middle)', group: 'Wheels and rings', make: disc(2, 1) },
    { id: 'square', name: 'Square and hue bar', group: 'Squares and spectrums', make: plane('hsv', 1, 2, 0) },
    { id: 'square-light', name: 'Light square (HSL) and hue bar', group: 'Squares and spectrums', make: plane('hsl', 1, 2, 0) },
    { id: 'spectrum', name: 'Spectrum to dark', group: 'Squares and spectrums', make: plane('hsv', 0, 2, 1) },
    { id: 'spectrum-light', name: 'Spectrum to white', group: 'Squares and spectrums', make: plane('hsv', 0, 1, 2) },
    { id: 'channel', name: 'By channel, with numbers (H S B R G B)', group: 'Numbers', make: channelVis },
    { id: 'sliders', name: 'Sliders (HSB, RGB, CMYK)', group: 'Numbers', make: sliders },
    { id: 'office', name: 'Menu: theme, standard, recent', group: 'Sets', kind: 'set', make: office },
    { id: 'hexagon', name: 'Honeycomb', group: 'Sets', kind: 'set', make: hexagon },
    { id: 'grid', name: 'Paint grid', group: 'Sets', kind: 'set', make: grid },
    { id: 'swatches', name: 'Swatches with names', group: 'Sets', kind: 'set', make: swatches },
    { id: 'harmony', name: 'Harmony (complementary, triads…)', group: 'Ideas', make: harmonyVis },
    { id: 'schemes', name: 'Colour schemes (five colours)', group: 'Ideas', kind: 'free', make: schemesVis },
    { id: 'image', name: 'From a picture or the screen', group: 'Ideas', kind: 'free', make: imageVis }];
  const register = (id, d) => { const i = VIS.findIndex((v) => v.id === id); const v = Object.assign({ id, group: 'More', kind: 'free' }, d); if (i >= 0) VIS[i] = v; else VIS.push(v); };

  // ---------------------------------------------------------------- the tool
  function mount(el, o) {
    o = Object.assign({}, o || {}); css();
    const keep = o.remember === false ? {} : (ls('craft-colour-tool', {}) || {}), save = (k, v) => { if (o.remember === false) return; const s = ls('craft-colour-tool', {}) || {}; s[k] = v; lsSet('craft-colour-tool', s); };
    const allowV = listOf(o.visuals), allowP = listOf(o.palettes), allowB = listOf(o.bitsList), lock = listOf(o.lock) || [];
    const visList = () => VIS.filter((v) => !allowV || allowV.includes(v.id));
    const palList = () => palettes(o).filter((p) => !allowP || allowP.includes(p.id) || (p.id === 'custom' && o.colours));
    const bitList = () => BITS.filter((b) => !allowB || allowB.includes(b.id));
    const first = (ok, ...c) => c.find((x) => x != null && ok(String(x)));
    let visual = first((x) => visList().some((v) => v.id === x), o.visual, keep.visual) || (visList()[0] || VIS[0]).id;
    let palette = first((x) => palList().some((p) => p.id === x), o.palette, o.colours ? 'custom' : null, keep.palette) || (palList()[0] || { id: 'auto' }).id;
    let bits = first((x) => bitList().some((b) => b.id === x), o.bits, keep.bits) || (bitList()[0] || BITS[0]).id;
    let H = 210, S = 0.6, V = 0.78, A = 1, EX = null, NM = '', cur = null, inst = null, palRGB = null, cache = new Map();
    const p0 = parse(o.value); if (p0) { const [h, s, v] = rgb2hsv(p0.rgb); H = h; S = s; V = v; EX = p0.rgb; A = p0.a; }
    const kind = () => (cur && cur.kind) || 'field', usePal = () => kind() === 'field' && palRGB && palRGB.length;
    function snap(rgb) { let c = R(rgb); if (usePal()) c = nearest(c, palRGB); if (bits !== 'true') c = bitsSnap(c, bits); return c; }
    function fast(c) { if (!usePal() && bits === 'true') return c; const k = ((c[0] | 0) >> 2) << 12 | ((c[1] | 0) >> 2) << 6 | ((c[2] | 0) >> 2); let r = cache.get(k); if (!r) { r = snap(c); cache.set(k, r); } return r; }
    const raw = () => EX || hsv2rgb(H, S, V);
    function info() { const rgb = snap(raw()), [h, s, v] = rgb2hsv(rgb), [, s2, l] = rgb2hsl(rgb), hx6 = hex(rgb), a = Math.round(A * 100) / 100;
      return { rgb, hex: hx6, a, css: a < 1 ? `rgba(${rgb.join(', ')}, ${a})` : hx6, hsv: [Math.round(h), Math.round(s * 100), Math.round(v * 100)], hsl: [Math.round(h), Math.round(s2 * 100), Math.round(l * 100)], cmyk: cmyk(rgb), name: NM || undefined, visual, palette, bits }; }
    // the parts round it
    const root = mk('div', 'cct'), top = mk('div', 'cct-top'), area = mk('div', 'cct-area'), foot = mk('div'); foot.style.cssText = 'display:grid;gap:6px';
    const selV = mk('select'), selP = mk('select'), selB = mk('select'); selV.title = 'How you pick'; selP.title = 'Which colours'; selB.title = 'The colour depth everything snaps to';
    const fill = (sel, items, curId, label) => { sel.replaceChildren(); const groups = {}; for (const it of items) { const g = it.group || ''; let og = groups[g]; if (!og) { og = groups[g] = g ? mk('optgroup') : sel; if (g) { og.label = g; sel.append(og); } } const op = mk('option', null, (label || '') + it.name); op.value = it.id; op.selected = it.id === curId; og.append(op); } };
    const fillAll = () => { fill(selV, visList(), visual); fill(selP, palList(), palette); fill(selB, bitList(), bits); selP.disabled = kind() === 'free'; selP.title = selP.disabled ? 'This visual has its own colours' : 'Which colours'; };
    selV.onchange = () => { save('visual', selV.value); setVisual(selV.value); }; selP.onchange = () => { save('palette', selP.value); setPalette(selP.value); }; selB.onchange = () => { save('bits', selB.value); setBits(selB.value); };
    if (!lock.includes('visual') && visList().length > 1) top.append(selV); if (!lock.includes('palette') && palList().length > 1) top.append(selP); if (!lock.includes('bits') && bitList().length > 1) top.append(selB);
    // the foot: was / now, the code (in a format), alpha, My swatches, recent
    const nowBox = mk('div', 'cct-now cct-check'), wasI = mk('i'), nowI = mk('i'); nowBox.append(wasI, nowI); nowBox.title = 'Was (left: click to go back) and now';
    let was = snap(raw()), wasA = A; wasI.style.cursor = 'pointer'; wasI.onclick = () => { EX = was; const [h, s, v] = rgb2hsv(was); H = h; S = s; V = v; A = wasA; changed('pick'); };
    const fmt = mk('select'); for (const [k, n] of [['hex', 'Hex'], ['rgb', 'RGB'], ['hsl', 'HSL'], ['hsb', 'HSB'], ['cmyk', 'CMYK']]) { const op = mk('option', null, n); op.value = k; fmt.append(op); } fmt.value = keep.format || 'hex'; fmt.style.width = 'auto';
    const code = mk('input'); code.type = 'text'; code.style.cssText = 'flex:1;min-width:110px;font-family:ui-monospace,Consolas,monospace';
    const copy = mk('button', 'cct-btn', '📋'); copy.type = 'button'; copy.title = 'Copy';
    const fmtText = () => { const c = info(), a = c.a < 1; return { hex: c.hex + (a ? Math.round(c.a * 255).toString(16).padStart(2, '0').toUpperCase() : ''), rgb: a ? `rgba(${c.rgb.join(', ')}, ${c.a})` : `rgb(${c.rgb.join(', ')})`, hsl: `hsl(${c.hsl[0]}, ${c.hsl[1]}%, ${c.hsl[2]}%${a ? ', ' + c.a : ''})`, hsb: `hsb(${c.hsv[0]}, ${c.hsv[1]}%, ${c.hsv[2]}%)`, cmyk: `cmyk(${c.cmyk.join('%, ')}%)` }[fmt.value]; };
    fmt.onchange = () => { save('format', fmt.value); paintFoot(); };
    code.onchange = () => { const p = parse(code.value); if (p) { A = p.a; T.setRGB(p.rgb, 'pick'); } else toast('Not a colour: try #22D3EE, 34 211 238, hsl(190, 85%, 53%), cmyk(86, 11, 0, 7) or coral'); };
    copy.onclick = () => { try { navigator.clipboard.writeText(code.value); toast('Copied ' + code.value); } catch (e) { code.select(); } };
    const r1 = mk('div', 'cct-row'); r1.append(nowBox, fmt, code, copy);
    const alphaOn = o.alpha !== false; let aR = null, aN = null;
    if (alphaOn) { aR = mk('input'); aR.type = 'range'; aR.min = 0; aR.max = 100; aR.style.cssText = 'flex:1;-webkit-appearance:none;appearance:none;height:12px;border-radius:6px;border:1px solid rgba(127,127,127,.45)'; aN = mk('input'); aN.type = 'number'; aN.min = 0; aN.max = 100; aN.style.width = '58px';
      aR.oninput = () => T.setA(+aR.value / 100, 'live'); aR.onchange = () => T.pick(); aN.onchange = () => T.setA(cl(+aN.value / 100), 'pick');
      const r2 = mk('div', 'cct-row'); r2.append(mk('span', 'cct-lbl', 'Opacity'), aR, aN, mk('span', 'cct-lbl', '%')); foot.append(r1, r2); } else foot.append(r1);
    const mineRow = mk('div', 'cct-row'), mineChips = mk('div', 'cct-chips'), add = mk('button', 'cct-btn', '+ Add'); add.type = 'button'; add.title = 'Add this colour to My swatches (right-click a swatch to take it off)';
    add.onclick = () => { const c = info(), l = (ls(MINE, []) || []).filter((s) => s.hex !== c.hex); l.push({ name: NM || c.hex, hex: c.hex, note: '' }); lsSet(MINE, l); paintFoot(); };
    mineRow.append(mk('span', 'cct-lbl', 'My swatches:'), mineChips, add);
    const recRow = mk('div', 'cct-row'), recChips = mk('div', 'cct-chips'); recRow.append(mk('span', 'cct-lbl', 'Recent:'), recChips);
    const slotRow = mk('div', 'cct-row'), slotChips = mk('div', 'cct-chips'); slotRow.append(mk('span', 'cct-lbl', 'Slots:'), slotChips);
    slotRow.title = 'Click a slot to use it (an empty one keeps this colour). Right-click: put this colour there. Shift+right-click: empty it. Keys 0-9 use a slot, Shift+0-9 fills it';
    const tempRow = mk('div', 'cct-row'), tempChips = mk('div', 'cct-chips'), tAdd = mk('button', 'cct-btn', '+ Temp'), tSave = mk('button', 'cct-btn', 'Save as palette…'), tClear = mk('button', 'cct-btn', 'Clear');
    tAdd.type = tSave.type = tClear.type = 'button'; tAdd.title = 'Put this colour in the tray (right-click a tray colour to take it out)'; tSave.title = 'Keep the tray as one of your palettes (in the palette list under Yours)';
    tempRow.append(mk('span', 'cct-lbl', 'Temp:'), tempChips, tAdd, tSave, tClear);
    tAdd.onclick = () => { const l = ls(TEMP, []) || []; if (!l.includes(info().hex)) l.push(info().hex); lsSet(TEMP, l.slice(-64)); paintFoot(); };
    tClear.onclick = () => { if ((ls(TEMP, []) || []).length && !confirm('Empty the Temp tray?')) return; lsSet(TEMP, []); paintFoot(); };
    tSave.onclick = () => saveTemp();
    function saveTemp(asName) {
      const l = ls(TEMP, []) || []; if (!l.length) return toast('The tray is empty: + Temp puts colours in it');
      let n = asName || prompt('A name for this palette', 'My palette ' + (userPals().length + 1)); if (!n) return; n = n.trim().slice(0, 60); if (!n) return;
      const all = userPals(), had = all.some((p) => p.name === n); if (had && !asName && !confirm('“' + n + '” is there already. Put the tray in its place?')) return;
      lsSet(PALS, [...all.filter((p) => p.name !== n), { name: n, colours: l.slice(), made: new Date().toISOString() }]);
      toast('Saved: ' + n + ' (' + l.length + ' colours), in the palette list under Yours'); refreshPals('user:' + n);
    }
    function refreshPals(id) { fill(selP, palList(), id || palette); if (id) { save('palette', id); setPalette(id); } palTools(); }
    // your own palettes: edit in the tray, or delete (beside the palette list when one of yours is chosen)
    const pEdit = mk('button', 'cct-btn', '✎'), pDel = mk('button', 'cct-btn', '🗑'); pEdit.type = pDel.type = 'button';
    pEdit.title = 'Put this palette in the Temp tray to change it, then Save as palette… with the same name'; pDel.title = 'Delete this palette of yours';
    const userOf = () => (palList().find((p) => p.id === palette) || {}).user;
    pEdit.onclick = () => { const u = userOf(), p = userPals().find((x) => x.name === u); if (!p) return; lsSet(TEMP, p.colours.slice()); paintFoot(); toast('“' + u + '” is in the Temp tray: change it, then Save as palette… with the same name'); };
    pDel.onclick = () => { const u = userOf(); if (!u || !confirm('Delete your palette “' + u + '”?')) return; lsSet(PALS, userPals().filter((p) => p.name !== u)); refreshPals('auto'); toast('Deleted: ' + u); };
    function palTools() { const u = !!userOf() && !lock.includes('palette'); pEdit.style.display = pDel.style.display = u ? '' : 'none'; }
    if (!lock.includes('palette')) top.append(pEdit, pDel);
    function slotUse(i, store) {
      const s = slots();
      if (store || !s[i]) { s[i] = info().hex; lsSet(SLOTS, s); paintFoot(); return toast('Slot ' + i + ': ' + s[i]); }
      const p = parse(s[i]); if (p) T.setRGB(p.rgb, 'pick', 'Slot ' + i);
    }
    if (o.saved !== false) foot.append(slotRow, tempRow, mineRow, recRow);
    root.append(top, area, foot); el.append(root);
    let toastT = 0; const tip = mk('div', 'cct-lbl'); tip.style.minHeight = '14px'; foot.append(tip);
    function toast(t) { tip.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { tip.textContent = ''; }, 3500); if (o.toast) o.toast(t); }
    function paintFoot() {
      const c = info(); wasI.style.background = hex(was); wasI.style.opacity = wasA; nowI.style.background = c.hex; nowI.style.opacity = A; if (document.activeElement !== code) code.value = fmtText();
      if (aR) { const v = Math.round(A * 100); if (document.activeElement !== aR) aR.value = v; if (document.activeElement !== aN) aN.value = v; aR.style.background = 'linear-gradient(90deg,transparent,' + c.hex + '),conic-gradient(#bbb 25%,#fff 0 50%,#bbb 0 75%,#fff 0) 0 0/10px 10px'; }
      if (o.saved !== false) {
        mineChips.replaceChildren(...(ls(MINE, []) || []).filter((s) => s && parse(s.hex)).slice(-24).map((s) => { const b = chip(T, parse(s.hex).rgb, s.name); b.oncontextmenu = (e) => { e.preventDefault(); lsSet(MINE, (ls(MINE, []) || []).filter((x) => !(x.hex === s.hex && x.name === s.name))); paintFoot(); }; return b; }));
        recChips.replaceChildren(...(ls(RECENT, []) || []).slice(0, RECENT_MAX).map((h) => chip(T, hx(h), h)));
        slotChips.replaceChildren(...slots().map((h, i) => {
          const b = h ? chip(T, hx(h), 'Slot ' + i) : mk('button', 'cct-chip empty'); b.type = 'button'; b.classList.add('cct-slot'); b.textContent = i;
          if (h) { const p = hx(h); b.style.color = (p[0] * 299 + p[1] * 587 + p[2] * 114) / 1000 > 140 ? '#000' : '#fff'; b.title = 'Slot ' + i + '  ' + h; } else b.title = 'Slot ' + i + ' (empty): click to keep this colour here';
          b.onclick = () => slotUse(i, false);
          b.oncontextmenu = (e) => { e.preventDefault(); if (e.shiftKey) { const s = slots(); s[i] = null; lsSet(SLOTS, s); paintFoot(); } else slotUse(i, true); };
          return b; }));
        tempChips.replaceChildren(...(ls(TEMP, []) || []).filter((h) => parse(h)).map((h) => { const b = chip(T, hx(h), h); b.oncontextmenu = (e) => { e.preventDefault(); lsSet(TEMP, (ls(TEMP, []) || []).filter((x) => x !== h)); paintFoot(); }; return b; }));
        tSave.disabled = tClear.disabled = !tempChips.children.length; tSave.style.opacity = tClear.style.opacity = tSave.disabled ? '.5' : '';
        recRow.style.display = recChips.children.length ? '' : 'none';
      }
    }
    function changed(how) {
      if (inst) inst.update(false); paintFoot();
      const c = info(); if (o.onChange) o.onChange(c);
      if (how === 'pick') { clearTimeout(recT); recT = setTimeout(() => { addRecent(info().hex); paintFoot(); }, 2500); if (o.onPick) o.onPick(c); paintFoot(); }
    }
    let recT = 0;
    const T = {
      o, alphaOn, get hsv() { return [H, S, V]; }, get a() { return A; },
      raw, rgb: () => snap(raw()), hex: () => hex(snap(raw())), show: (rgb) => (bits === 'true' ? R(rgb) : bitsSnap(rgb, bits)), fast, toast,
      setHSV(h, s, v, how) { H = ((h % 360) + 360) % 360; S = cl(s); V = cl(v); EX = null; NM = ''; changed(how); },
      setRGB(rgb, how, name) { rgb = R(rgb); const [h, s, v] = rgb2hsv(rgb); if (s > 0.0001 && v > 0.0001) H = h; if (v > 0.0001) S = s; V = v; EX = rgb; NM = name || ''; changed(how); },
      setA(a, how) { A = cl(a); changed(how); }, pick: () => changed('pick'),
      list: () => { if (palette === 'auto') return null; const p = palList().find((x) => x.id === palette); if (!p) return null; const l = p.list() || []; return p.greys ? withGreys(l, p.greys) : l; },
      listRaw: () => (palette === 'auto' ? null : (palList().find((p) => p.id === palette) || { list: () => null }).list()), palId: () => palette,
      palName: () => (palList().find((p) => p.id === palette) || { name: '' }).name, palMedia: () => (palList().find((p) => p.id === palette) || {}).media,
      usePalette(id) { if (!palList().some((p) => p.id === id)) return toast('That palette is not offered here'); save('palette', id); fill(selP, palList(), id); setPalette(id); toast('Palette: ' + T.palName()); },
      canMore: () => visList().some((v) => (v.kind || 'field') === 'field'), more() { const m = first((x) => visList().some((v) => v.id === x && (v.kind || 'field') === 'field'), o.more, keep.more, 'square', 'triangle') || visList().find((v) => (v.kind || 'field') === 'field').id; setVisual(m); if (o.onMore) o.onMore(m); },
      auto(rgb) { const c = Object.assign(info(), { auto: true, rgb: R(rgb), hex: hex(rgb), css: 'auto' }); if (o.onPick) o.onPick(c); },
      extra(x) { const c = Object.assign(info(), { extra: x.id, text: x.text, back: x.back, rgb: parse(x.back).rgb, hex: hex(parse(x.back).rgb), css: x.back }); if (o.onPick) o.onPick(c); }
    };
    function setVisual(id) { const v = VIS.find((x) => x.id === id); if (!v) return; visual = id; cur = v; cache = new Map(); area.replaceChildren(); inst = v.make(area, T) || { update() {} }; selV.value = id; selP.disabled = kind() === 'free'; inst.update(true); paintFoot(); }
    function setPalette(id) { palette = id; setTimeout(palTools); const p = palList().find((x) => x.id === id); palRGB = id === 'auto' || !p ? null : (p.greys ? withGreys(p.list() || [], p.greys) : (p.list() || [])).map((x) => x[1]); cache = new Map(); selP.value = id; if (cur) setVisual(visual); }
    function setBits(id) { bits = bitOf(id); cache = new Map(); selB.value = bits; if (cur) setVisual(visual); else paintFoot(); }
    const bitOf = (id) => bitsOf(id).id;
    fillAll(); setPalette(palette); setVisual(visual); was = snap(raw());
    palTools();
    return { slot: slotUse, used(h) { clearTimeout(recT); addRecent(h || info().hex); }, get: info, set(v) { const p = parse(v); if (p) { A = p.a; T.setRGB(p.rgb, 'set'); } }, setVisual, setPalette, setBits, el: root, destroy() { root.remove(); } };
  }
  // ---------------------------------------------------------------- the tool in a window: a Promise of the picked colour, or null
  function open(opts) {
    opts = opts || {};
    return new Promise((done) => {
      css(); const back = mk('div', 'cct-dlg'), card = mk('div', 'cct-card'); back.append(card); (opts.into && opts.into.isConnected ? opts.into : document.body).append(back);   // into: a modal dialog that asks (the page behind it is inert)
      if (opts.anchor && opts.anchor.getBoundingClientRect) { const r = opts.anchor.getBoundingClientRect(); back.style.background = 'transparent'; back.style.display = 'block'; card.style.position = 'fixed'; card.style.left = Math.max(8, Math.min(innerWidth - 300, r.left)) + 'px'; card.style.top = Math.min(innerHeight - 200, r.bottom + 4) + 'px'; card.style.width = 'auto'; card.style.maxWidth = 'min(560px,94vw)'; }
      let last = null, fin = false; const end = (v) => { if (fin) return; fin = true; if (v && t && !v.auto && !v.extra) t.used(v.hex); back.remove(); removeEventListener('keydown', key, true); done(v); };
      const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); return; }
        const m = /^Digit(\d)$/.exec(e.code); if (m && t && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) { e.preventDefault(); e.stopPropagation(); t.slot(+m[1], e.shiftKey); } };
      addEventListener('keydown', key, true);
      back.addEventListener('pointerdown', (e) => { if (e.target === back) end(null); });
      if (opts.keepFocus !== false) card.addEventListener('mousedown', (e) => { if (!e.target.closest('input,select,textarea')) e.preventDefault(); });   // (the text being edited keeps its selection)
      let t = null; const quick = () => t && (VIS.find((v) => v.id === t.get().visual) || {}).kind === 'set';
      t = mount(card, Object.assign({}, opts, { onChange: (c) => { last = c; if (opts.onChange) opts.onChange(c); }, onPick: (c) => { last = c; if (c.auto || c.extra || (opts.closeOnPick !== false && quick())) end(c); } }));
      last = t.get();
      const place = () => { if (!opts.anchor || !opts.anchor.getBoundingClientRect) return; const r = opts.anchor.getBoundingClientRect(), hh = card.offsetHeight, ww = card.offsetWidth;   // (below the button; above it, or as high as fits, when there is no room)
        let top = r.bottom + 4; if (top + hh > innerHeight - 8) top = r.top - hh - 4 >= 8 ? r.top - hh - 4 : Math.max(8, innerHeight - hh - 8);
        card.style.top = top + 'px'; card.style.left = Math.max(8, Math.min(innerWidth - ww - 8, r.left)) + 'px'; };
      new ResizeObserver(place).observe(card);
      const row = mk('div', 'cct-row'); row.style.justifyContent = 'flex-end'; row.style.marginTop = '8px';
      const cancel = mk('button', 'cct-btn', 'Cancel'), ok = mk('button', 'cct-btn on', 'OK'); cancel.type = ok.type = 'button'; cancel.onclick = () => end(null); ok.onclick = () => end(last); row.append(cancel, ok); card.append(row);
    });
  }
  // ---------------------------------------------------------------- every <input type="color"> on the page: the tool opens instead of the
  // browser's own box. The input keeps its value and sends the same events (input while you pick, change at the end; Cancel puts the
  // old colour back), so an app's own code needs no change. data-native keeps the browser's box; data-visual, data-palette, data-bits,
  // data-extras tell the tool what to use. window.CRAFT_COLOR_NATIVE = true before this file: no take-over on that page.
  function upgrade(root) {
    const one = (i) => {
      if (i.dataset.cct || 'native' in i.dataset) return; i.dataset.cct = '1';
      const send = (v, kind) => { if (i.value === v) return; i.value = v; i.dispatchEvent(new Event(kind, { bubbles: true })); };
      const go = async (e) => {
        e.preventDefault(); if (i.disabled || i.readOnly) return; const was = i.value; let live = was;
        const c = await open({ anchor: i, value: was, alpha: false, remember: true, visual: i.dataset.visual, palette: i.dataset.palette, bits: i.dataset.bits, extras: i.dataset.extras === 'true' ? true : undefined,
          onChange: (x) => { const v = x.hex.toLowerCase(); if (v !== live) { live = v; send(v, 'input'); } } });
        if (!c || c.auto) { if (live !== was) { i.value = was; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } return; }
        const v = (c.extra ? c.back : c.hex).toLowerCase(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
      };
      i.addEventListener('click', go); i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    };
    const r = root || document; if (r.matches && r.matches('input[type=color]')) one(r); if (r.querySelectorAll) r.querySelectorAll('input[type=color]').forEach(one);
  }
  if (!window.CRAFT_COLOR_NATIVE && typeof MutationObserver !== 'undefined') {
    const run = () => { upgrade(document); new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === 'INPUT' || n.querySelector)) upgrade(n); }).observe(document.documentElement, { childList: true, subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }
  window.CraftColorTool = { v: 1, upgrade, pairs: PAIRS, greys: GREYS.map(([n, c]) => [n, hex(c)]), mount, open, register, get visuals() { return VIS.map((v) => ({ id: v.id, name: v.name, group: v.group, kind: v.kind || 'field' })); }, palettes: (o) => palettes(o).map((p) => ({ id: p.id, name: p.name, group: p.group })), bits: BITS.map((b) => ({ id: b.id, name: b.name })),
    snap: (rgb, pal, b) => { let c = R(parse(rgb).rgb); const p = pal && pal !== 'auto' ? palettes().find((x) => x.id === pal) : null; if (p) c = nearest(c, p.list().map((x) => x[1])); return b && b !== 'true' ? bitsSnap(c, b) : c; }, parse, hex, harmony: (c, rule) => harmonyOf(rgb2hsv(parse(c).rgb), rule).map(hex) };
})();
