/* 🎨 Colour reference: a swatch book of colour chips, like the printers' colour cards: the web colours and the Craft palette, in families,
   each chip with its name, HTML name, HEX, RGB, CMYK and HSL. A click opens the viewer: the colour large, its codes with copy buttons,
   lighter/darker and greyer/stronger strips, colours that go with it; ‹ › or the arrow keys move through the book.
   A picker: Pick this colour hands it to input.onPick and to the page as the 'craft-color' event. (From the old color.html, kept as original-color.html.) */
(function () {
  const PAL = [["Basic", "Red", "#FF0000"], ["Basic", "Green", "#00FF00"], ["Basic", "Blue", "#0000FF"], ["Basic", "Yellow", "#FFFF00"], ["Basic", "Magenta", "#FF00FF"], ["Basic", "Cyan", "#00FFFF"], ["Grayscale", "Black", "#000000"], ["Grayscale", "Dark Gray", "#1A1A1A"], ["Grayscale", "Gray", "#2A2A2A"], ["Grayscale", "Medium Gray", "#555555"], ["Grayscale", "Light Gray", "#AAAAAA"], ["Grayscale", "White", "#FFFFFF"], ["UI", "Deep Indigo", "#1A1A2E"], ["UI", "Dark Blue", "#16213E"], ["UI", "Steel Blue", "#0F3460"], ["UI", "Purple Rose", "#53354A"], ["UI", "Crimson Purple", "#903749"], ["UI", "Soft Red", "#E84545"], ["Status", "Status OK", "#4CFF4C"], ["Status", "Status Down", "#FF4C4C"], ["Status", "Status Unknown", "#AAAAAA"]];
  const WEB = 'AliceBlue F0F8FF AntiqueWhite FAEBD7 Aqua 00FFFF Aquamarine 7FFFD4 Azure F0FFFF Beige F5F5DC Bisque FFE4C4 Black 000000 BlanchedAlmond FFEBCD Blue 0000FF BlueViolet 8A2BE2 Brown A52A2A BurlyWood DEB887 CadetBlue 5F9EA0 Chartreuse 7FFF00 Chocolate D2691E Coral FF7F50 CornflowerBlue 6495ED Cornsilk FFF8DC Crimson DC143C Cyan 00FFFF DarkBlue 00008B DarkCyan 008B8B DarkGoldenrod B8860B DarkGray A9A9A9 DarkGreen 006400 DarkKhaki BDB76B DarkMagenta 8B008B DarkOliveGreen 556B2F DarkOrange FF8C00 DarkOrchid 9932CC DarkRed 8B0000 DarkSalmon E9967A DarkSeaGreen 8FBC8F DarkSlateBlue 483D8B DarkSlateGray 2F4F4F DarkTurquoise 00CED1 DarkViolet 9400D3 DeepPink FF1493 DeepSkyBlue 00BFFF DimGray 696969 DodgerBlue 1E90FF FireBrick B22222 FloralWhite FFFAF0 ForestGreen 228B22 Fuchsia FF00FF Gainsboro DCDCDC GhostWhite F8F8FF Gold FFD700 Goldenrod DAA520 Gray 808080 Green 008000 GreenYellow ADFF2F Honeydew F0FFF0 HotPink FF69B4 IndianRed CD5C5C Indigo 4B0082 Ivory FFFFF0 Khaki F0E68C Lavender E6E6FA LavenderBlush FFF0F5 LawnGreen 7CFC00 LemonChiffon FFFACD LightBlue ADD8E6 LightCoral F08080 LightCyan E0FFFF LightGoldenrodYellow FAFAD2 LightGray D3D3D3 LightGreen 90EE90 LightPink FFB6C1 LightSalmon FFA07A LightSeaGreen 20B2AA LightSkyBlue 87CEFA LightSlateGray 778899 LightSteelBlue B0C4DE LightYellow FFFFE0 Lime 00FF00 LimeGreen 32CD32 Linen FAF0E6 Magenta FF00FF Maroon 800000 MediumAquamarine 66CDAA MediumBlue 0000CD MediumOrchid BA55D3 MediumPurple 9370DB MediumSeaGreen 3CB371 MediumSlateBlue 7B68EE MediumSpringGreen 00FA9A MediumTurquoise 48D1CC MediumVioletRed C71585 MidnightBlue 191970 MintCream F5FFFA MistyRose FFE4E1 Moccasin FFE4B5 NavajoWhite FFDEAD Navy 000080 OldLace FDF5E6 Olive 808000 OliveDrab 6B8E23 Orange FFA500 OrangeRed FF4500 Orchid DA70D6 PaleGoldenrod EEE8AA PaleGreen 98FB98 PaleTurquoise AFEEEE PaleVioletRed DB7093 PapayaWhip FFEFD5 PeachPuff FFDAB9 Peru CD853F Pink FFC0CB Plum DDA0DD PowderBlue B0E0E6 Purple 800080 RebeccaPurple 663399 Red FF0000 RosyBrown BC8F8F RoyalBlue 4169E1 SaddleBrown 8B4513 Salmon FA8072 SandyBrown F4A460 SeaGreen 2E8B57 SeaShell FFF5EE Sienna A0522D Silver C0C0C0 SkyBlue 87CEEB SlateBlue 6A5ACD SlateGray 708090 Snow FFFAFA SpringGreen 00FF7F SteelBlue 4682B4 Tan D2B48C Teal 008080 Thistle D8BFD8 Tomato FF6347 Turquoise 40E0D0 Violet EE82EE Wheat F5DEB3 White FFFFFF WhiteSmoke F5F5F5 Yellow FFFF00 YellowGreen 9ACD32';   // the web (CSS / HTML) colour names (grey spellings left out)
  const loadMedia = (api) => window.CraftMedia ? Promise.resolve() : new Promise((ok) => { const s = document.createElement('script'); s.src = api.base + 'craft-colors.js'; s.onload = s.onerror = () => ok(); document.head.append(s); });   // (the art media: the shared craft-colors.js)
  const C = window.CraftColor = window.CraftColor || makeColor();
  CraftPlugins.define({
    id: 'colors',
    async run(input) { const rgb = C.parse(input && (input.value ?? input)); if (!rgb) throw new Error('Not a colour: try #22D3EE or 34, 211, 238'); return C.info(rgb); },
    async ui(el, input, api) {   // a swatch book: a chip per colour (the colour, then a label strip with its name, HTML name, HEX, RGB, CMYK, HSL); a click opens the viewer
      await loadMedia(api); const MEDIA = (window.CraftMedia && window.CraftMedia.sets) || [];
      const E = api.el, bar = C.pickBar(E, api, input);
      const nice = (n) => n.replace(/([a-z])([A-Z])/g, '$1 $2');
      const web = WEB.split(' ').reduce((acc, v, i, s) => (i % 2 ? acc : acc.concat([[nice(v), '#' + s[i + 1], v.toLowerCase()]])), []);
      const craft = (window.CraftColorPalette || PAL).map(([g, n, h]) => [n, h.toUpperCase(), '', 'Craft: ' + g]);
      const FAM = ['Reds', 'Pinks', 'Oranges', 'Browns', 'Yellows', 'Greens', 'Cyans', 'Blues', 'Purples', 'Whites', 'Greys and blacks'];
      const hsl = (h) => C.rgb2hsl(...C.hex2rgb(h));
      const family = (h) => { const [H, S, L] = hsl(h);
        if (S < 14 || (S < 25 && (L < 20 || L > 85))) return L > 88 ? 'Whites' : 'Greys and blacks';
        if (L > 92) return 'Whites';
        if (H >= 15 && H < 45 && L < 60 && S < 75) return 'Browns';
        if (H < 12 || H >= 345) return 'Reds'; if (H >= 300) return 'Pinks'; if (H < 42) return 'Oranges'; if (H < 66) return 'Yellows';
        if (H < 165) return 'Greens'; if (H < 196) return 'Cyans'; if (H < 255) return 'Blues'; return 'Purples'; };
      const hsl2hex = (h, s, l) => { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, A = s * Math.min(l, 1 - l), f = (n) => l - A * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return C.rgb2hex(f(0) * 255, f(8) * 255, f(4) * 255); };
      const near = (hex) => { let best = null, bd = 1e9; const [r, g, b] = C.hex2rgb(hex); for (const w of web) { const [x, y, z] = C.hex2rgb(w[1]), d = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2; if (d < bd) { bd = d; best = w; } } return best; };
      const copy = (v) => navigator.clipboard.writeText(v).then(() => api.toast && api.toast('Copied ' + v), () => {});
      let shown = [];   // the colours on screen, in order: the viewer moves through these
      // ---- the Craft guides: our own numbered books, laid out like the printers' guides (solids, process CMYK, pastels and neons, metallics)
      const cmyk2hex = (c, m, y, k) => C.rgb2hex(255 * (1 - c / 100) * (1 - k / 100), 255 * (1 - m / 100) * (1 - k / 100), 255 * (1 - y / 100) * (1 - k / 100));
      const HUES = ['Red', 'Vermilion', 'Orange', 'Amber', 'Yellow', 'Lime', 'Green', 'Emerald', 'Teal', 'Cyan', 'Sky', 'Azure', 'Blue', 'Indigo', 'Violet', 'Purple', 'Magenta', 'Rose'];
      const guides = {
        solids: () => { const out = [], TONES = [[95, 28], [92, 38], [88, 48], [82, 58], [72, 68], [62, 78], [52, 87]];
          HUES.forEach((hn, i) => { const h = i * 20; TONES.forEach(([s, l], j) => out.push(['CS ' + (100 + i * 10) + '-' + (j + 1), hsl2hex(h, s, l), '', hn + ' \u00b7 CS ' + (100 + i * 10), {}])); });
          [[0, 'White'], [8, ''], [20, ''], [35, ''], [50, ''], [65, ''], [80, ''], [92, 'Black']].forEach(([k], j) => out.push(['CS 900-' + (j + 1), cmyk2hex(0, 0, 0, k), '', 'Neutrals \u00b7 CS 900', { cmyk: [0, 0, 0, k] }]));
          [[10, 12, 18], [22, 25, 34], [36, 38, 48], [50, 52, 62]].forEach(([c, m, y], j) => out.push(['CS 910-' + (j + 1), cmyk2hex(c * .4, m * .45, y * .6, c * .9), '', 'Warm greys \u00b7 CS 910', {}]));
          [[12, 0, 4], [24, 4, 8], [36, 10, 12], [48, 18, 16]].forEach(([c, m, y], j) => out.push(['CS 920-' + (j + 1), cmyk2hex(c * .5, m, y, c * .9), '', 'Cool greys \u00b7 CS 920', {}]));
          return out; },
        process: () => { const out = [], L = [0, 25, 50, 75, 100];
          for (const k of [0, 30, 60]) for (const c of L) for (const m of L) for (const y of L) { if (k && (c + m + y) === 0) continue;
            out.push(['CP ' + [c, m, y, k].map((v) => String(v).padStart(2, '0')).join('\u00b7'), cmyk2hex(c, m, y, k), '', k ? k + '% black' : 'No black', { cmyk: [c, m, y, k] }]); }
          return out; },
        pastneon: () => { const out = [];
          HUES.forEach((hn, i) => { out.push(['CPN P' + String(i * 2 + 1).padStart(2, '0'), hsl2hex(i * 20, 78, 86), '', 'Pastels', {}]); out.push(['CPN P' + String(i * 2 + 2).padStart(2, '0'), hsl2hex(i * 20, 70, 78), '', 'Pastels', {}]); });
          [[0, 'Red'], [14, 'Coral'], [28, 'Orange'], [48, 'Yellow'], [75, 'Chartreuse'], [110, 'Green'], [150, 'Mint'], [180, 'Aqua'], [200, 'Blue'], [275, 'Purple'], [300, 'Magenta'], [325, 'Pink']]
            .forEach(([h, n], i) => out.push(['CPN N' + String(i + 1).padStart(2, '0') + ' ' + n, hsl2hex(h, 100, h > 40 && h < 190 ? 52 : 57), '', 'Neons (a screen can only hint at the glow)', { neon: true }]));
          return out; },
        metal: () => { const B = [['Gold', '#C9A43A'], ['Pale gold', '#D8C27A'], ['Antique gold', '#A8862F'], ['Silver', '#B8BCC2'], ['Bright silver', '#D5D9DE'], ['Gunmetal', '#5C6168'], ['Pewter', '#8E9092'], ['Copper', '#B8693E'], ['Bronze', '#9A6B35'], ['Brass', '#B5A042'], ['Rose gold', '#C98E82'], ['Champagne', '#D9C4A0']];
          const out = B.map(([n, h], i) => ['CM ' + (800 + i * 5) + ' ' + n, h, '', 'Metals', { metal: true }]);
          HUES.forEach((hn, i) => { if (i % 2) return; out.push(['CM ' + (900 + i * 5) + ' ' + hn, hsl2hex(i * 20, 45, 52), '', 'Tinted metallics', { metal: true }]); });
          return out; },
        ...Object.fromEntries(MEDIA.map((m) => ['media:' + m.id, () => m.colours.map(([n, h]) => [n, h.toUpperCase(), '', m.icon + ' ' + m.name + ': ' + m.about, { media: m.id }])])),
        mine: () => mine().map((s) => [s.name, s.hex, '', 'My swatches', { mine: true, note: s.note || '' }])
      };
      const MINE = 'craft-my-swatches';
      const mine = () => { try { return JSON.parse(localStorage.getItem(MINE)) || []; } catch (e) { return []; } };
      const saveMine = (l) => { try { localStorage.setItem(MINE, JSON.stringify(l)); } catch (e) { api.toast && api.toast('This browser will not keep it (private window?)'); } };
      const addMine = (name, hex, note) => { const l = mine().filter((s) => !(s.name === name && s.hex === hex)); l.push({ name, hex, note: note || '' }); saveMine(l); };
      // ---- the paper: coated as is, uncoated (ink sinks into the paper: softer, a little lighter), bridge (the solid next to its CMYK process build)
      const paperOf = (hex) => { const P = paper && paper.value; if (P !== 'uncoated') return hex; const [r, g, b] = C.hex2rgb(hex), m = (r + g + b) / 3, d = (v) => v + (m - v) * 0.18, pw = [244, 241, 234]; return C.rgb2hex(...[d(r), d(g), d(b)].map((v, i) => v + (pw[i] - v) * 0.12)); };
      const processOf = (hex, cm) => { const [c, m, y, k] = (cm || C.rgb2cmyk(...C.hex2rgb(hex))).map((v) => Math.round(v / 5) * 5), [r, g, b] = C.hex2rgb(cmyk2hex(c, m, y, k)), mm = (r + g + b) / 3; return C.rgb2hex(...[r, g, b].map((v) => (v + (mm - v) * 0.12) * 0.97)); };
      const face = (hex, o) => { o = o || {}; if (o.media && window.CraftMedia) return window.CraftMedia.css(hex, o.media); const h = paperOf(hex);
        if (o.metal) return { background: `linear-gradient(135deg, ${shade(h, -.35)} 0%, ${shade(h, .45)} 28%, ${h} 46%, ${shade(h, -.25)} 62%, ${shade(h, .35)} 82%, ${shade(h, -.3)} 100%)` };
        if (o.neon) return { background: `radial-gradient(circle at 50% 45%, ${shade(h, .35)}, ${h} 62%)`, boxShadow: `inset 0 0 22px ${shade(h, .5)}` };
        return { background: h }; };
      const shade = (hex, f) => { const [r, g, b] = C.hex2rgb(hex), to = f > 0 ? 255 : 0, a = Math.abs(f); return C.rgb2hex(r + (to - r) * a, g + (to - g) * a, b + (to - b) * a); };
      let paper = null;
      const chip = (x, i) => { const [name, hex, html, , o] = x, c = C.info(C.hex2rgb(hex)), ink = (o && o.cmyk) || c.cmyk, row = (k, v) => E('div', { style: { display: 'flex', gap: '6px' } }, E('span', { style: { width: '34px', opacity: '.55' } }, k), E('span', null, v));
        return E('button', { title: name + ' ' + hex + ': click to view', class: 'ccard', onclick: () => view(i) },
          paper && paper.value === 'bridge' ? E('div', { style: { height: '92px', display: 'flex', borderBottom: '1px solid rgba(0,0,0,.12)' } }, E('div', { style: Object.assign({ flex: '1' }, face(hex, o)), title: 'solid' }), E('div', { style: { flex: '1', background: processOf(hex, o && o.cmyk) }, title: 'process (CMYK build)' }))
            : E('div', { style: Object.assign({ height: '92px', borderBottom: '1px solid rgba(0,0,0,.12)' }, face(hex, o)) }),
          E('div', { style: { padding: '7px 9px 8px', background: '#fbfbf7', color: '#1d1d1f', textAlign: 'left' } },
            E('div', { style: { fontWeight: '800', fontSize: '12.5px', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, name),
            E('div', { style: { font: '10.5px/1.45 ui-monospace, Consolas, monospace' } },
              row('HTML', html || '-'), row('HEX', c.hex), row('RGB', c.rgb.join(' ')), row('CMYK', ink.join(' ')), row('HSL', c.hsl[0] + '\u00b0 ' + c.hsl[1] + '% ' + c.hsl[2] + '%')))); };
      const st = E('style', null, `.ccard{display:block;padding:0;border:1px solid rgba(127,127,127,.35);border-radius:10px;overflow:hidden;cursor:pointer;background:#fbfbf7;font:inherit;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .12s, box-shadow .12s}
        .ccard:hover{transform:translateY(-3px);box-shadow:0 8px 18px rgba(0,0,0,.35)} .cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:10px}
        .cview{position:fixed;inset:0;z-index:99999;background:rgba(5,8,12,.78);display:flex;align-items:center;justify-content:center;padding:16px}
        .cview[hidden]{display:none}
        .cview .box{background:#fbfbf7;color:#1d1d1f;border-radius:16px;overflow:hidden;width:min(820px,100%);max-height:100%;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.6)}
        .cview .big{height:min(34vh,260px);position:relative} .cview .nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.85);font-size:24px;cursor:pointer;color:#111;box-shadow:0 2px 8px rgba(0,0,0,.3)}
        .cview .info{display:grid;grid-template-columns:1fr auto;gap:4px 14px;font:13px/1.5 ui-monospace,Consolas,monospace;align-items:center}
        .cview .info button,.cview .tools button{font:12px system-ui,sans-serif;padding:3px 10px;border-radius:7px;border:1px solid #c9c9c2;background:#fff;cursor:pointer;color:#111}
        .cview .strip{display:flex;border-radius:9px;overflow:hidden;border:1px solid #ddd} .cview .strip div{flex:1;height:40px;cursor:pointer;position:relative} .cview .strip div:hover{outline:2px solid #111;outline-offset:-2px;z-index:1}
        .cview h4{margin:12px 0 6px;font:700 12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#666}`);
      // ---- the viewer: one colour large, its codes, its tints and shades, colours that go with it; ‹ › (or the arrow keys) move through the book
      let vi = -1; const ov = E('div', { class: 'cview', hidden: true });
      ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
      function close() { ov.hidden = true; vi = -1; }
      function view(i, adhoc) {
        if (!adhoc) { vi = (i + shown.length) % shown.length; }
        const [name, hex, html, fam, o] = adhoc || shown[vi], c = C.info(C.hex2rgb(hex)), [H, S, L] = c.hsl, dark = L < 55, ink = (o && o.cmyk) || c.cmyk;
        const strip = (list) => E('div', { class: 'strip' }, ...list.map((h) => E('div', { title: h + (near(h) ? ' (closest web colour: ' + near(h)[0] + ')' : ''), style: { background: h }, onclick: () => { const w = near(h); view(0, [w && w[1] === h ? w[0] : h, h, w && w[1] === h ? w[2] : '', 'Shade of ' + name]); } })));
        const tints = [92, 82, 72, 62, 52, 42, 32, 22, 12].map((l) => hsl2hex(H, S, l));
        const sats = [10, 25, 40, 55, 70, 85, 100].map((s) => hsl2hex(H, s, L));
        const goes = [['Complement', 180], ['Split', 150], ['Split', 210], ['Triad', 120], ['Triad', 240], ['Next door', 30], ['Next door', 330]].map(([k, d]) => hsl2hex((H + d) % 360, S, L));
        const rows = [['HTML', html || '(no HTML name)', html], ['HEX', c.hex, c.hex], ['RGB', c.rgb.join(', '), 'rgb(' + c.rgb.join(', ') + ')'], ['CMYK', ink.join('%, ') + '%' + (o && o.cmyk ? '  (the ink recipe)' : ''), 'cmyk(' + ink.join('%, ') + '%)'], ['HSL', H + '\u00b0, ' + S + '%, ' + L + '%', 'hsl(' + H + ', ' + S + '%, ' + L + '%)']];
        const w = near(hex);
        ov.replaceChildren(E('div', { class: 'box' },
          E('div', { class: 'big', style: face(hex, o) },
            E('button', { class: 'nav', style: { left: '12px' }, title: 'Previous colour (\u2190)', onclick: () => view(vi - 1), hidden: !!adhoc && vi < 0 }, '\u2039'),
            E('button', { class: 'nav', style: { right: '12px' }, title: 'Next colour (\u2192)', onclick: () => view(vi + 1), hidden: !!adhoc && vi < 0 }, '\u203a'),
            E('button', { class: 'nav', style: { top: '30px', right: '12px', width: '34px', height: '34px', fontSize: '18px' }, title: 'Close (Esc)', onclick: close }, '\u2715'),
            E('div', { style: { position: 'absolute', left: '18px', bottom: '14px', color: dark ? '#fff' : '#111', font: '800 26px system-ui,sans-serif', textShadow: dark ? '0 1px 3px rgba(0,0,0,.5)' : 'none' } }, name,
              E('div', { style: { font: '600 12px system-ui,sans-serif', opacity: '.8' } }, (fam || '') + (vi >= 0 && !adhoc ? '  \u00b7  ' + (vi + 1) + ' of ' + shown.length : '')))),
          E('div', { style: { padding: '14px 18px 18px' } },
            E('div', { class: 'info' }, ...rows.flatMap(([k, v, cp]) => [E('div', null, E('span', { style: { display: 'inline-block', width: '52px', color: '#777' } }, k), E('b', null, v)), cp ? E('button', { onclick: () => copy(cp) }, '\u29c9 Copy') : E('span')])),
            !html && w ? E('div', { style: { font: '12px system-ui,sans-serif', color: '#666', marginTop: '6px' } }, 'Closest web colour: ', E('a', { href: '#', style: { color: '#0a58ca' }, onclick: (e) => { e.preventDefault(); view(0, [...w, family(w[1])]); } }, w[0] + ' ' + w[1])) : '',
            E('h4', null, 'Lighter to darker (click one to view it)'), strip(tints),
            E('h4', null, 'Greyer to stronger'), strip(sats),
            E('h4', null, 'Goes with: complement, split, triad, next door'), strip(goes),
            E('div', { class: 'tools', style: { display: 'flex', gap: '8px', marginTop: '14px', justifyContent: 'flex-end' } },
              o && o.mine ? E('button', { onclick: () => { saveMine(mine().filter((s) => !(s.name === name && s.hex === hex))); close(); draw(); } }, '\ud83d\uddd1 Remove from My swatches')
                : E('button', { onclick: () => { addMine(name, c.hex, fam); api.toast && api.toast('Added to My swatches'); } }, '\uff0b Add to My swatches'),
              E('button', { onclick: () => { bar.show(c.rgb, name); close(); } }, '\u2714 Pick this colour'), E('button', { onclick: close }, 'Close')))));
        ov.hidden = false; if (adhoc) vi = -1;
      }
      document.addEventListener('keydown', (e) => { if (ov.hidden || !document.contains(ov)) return;
        if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (vi >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); view(vi + (e.key === 'ArrowRight' ? 1 : -1)); } }, true);
      // ---- the book
      const q = E('input', { class: 'cpl-input', placeholder: 'Find by name or HEX, or type any colour: #22D3EE or 34, 211, 238', style: { flex: '1', minWidth: '200px' } });
      const set = E('select', { class: 'cpl-input', style: { width: 'auto' }, title: 'Which book' },
        E('optgroup', { label: 'Named colours' }, ...[['web', 'Web colours (' + web.length + ')'], ['craft', 'Craft palette (21)'], ['all', 'Web + Craft']].map(([v, tx]) => E('option', { value: v }, tx))),
        E('optgroup', { label: 'Craft guides (our own numbering)' }, ...[['solids', 'Craft Solids (formula-style)'], ['process', 'Craft Process (CMYK builds)'], ['pastneon', 'Pastels & Neons'], ['metal', 'Metallics']].map(([v, tx]) => E('option', { value: v }, tx))),
        E('optgroup', { label: 'Art media' }, ...MEDIA.map((m) => E('option', { value: 'media:' + m.id }, m.icon + ' ' + m.name + ' (' + m.colours.length + ')'))),
        E('optgroup', { label: 'Yours' }, E('option', { value: 'mine' }, 'My swatches')));
      paper = E('select', { class: 'cpl-input', style: { width: 'auto' }, title: 'How the chips are shown' }, ...[['coated', 'Paper: coated'], ['uncoated', 'Paper: uncoated'], ['bridge', 'Bridge: solid | process']].map(([v, tx]) => E('option', { value: v }, tx)));
      const mineBar = E('div', { style: { display: 'none', gap: '8px', flexWrap: 'wrap', alignItems: 'center', margin: '0 0 8px', padding: '8px', border: '1px dashed rgba(127,127,127,.45)', borderRadius: '10px' } });
      const mName = E('input', { class: 'cpl-input', placeholder: 'Name or number (from your own guide)', style: { flex: '1', minWidth: '160px' } });
      const mCol = E('input', { class: 'cpl-input', placeholder: 'Colour: #HEX or R G B', style: { width: '170px' } });
      const mNote = E('input', { class: 'cpl-input', placeholder: 'Note (guide, paper, job)', style: { flex: '1', minWidth: '140px' } });
      const mAdd = E('button', { class: 'cpl-btn', onclick: () => { const rgb = C.parse(mCol.value); if (!mName.value.trim() || !rgb) return api.toast && api.toast('A name and a colour, please'); addMine(mName.value.trim(), C.info(rgb).hex, mNote.value.trim()); mName.value = mCol.value = ''; draw(); } }, '\uff0b Add');
      const mOut = E('button', { class: 'cpl-btn', title: 'Save My swatches as a file', onclick: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(mine(), null, 1)], { type: 'application/json' })); a.download = 'my-swatches.json'; a.click(); } }, '\u2b07 Save as file');
      const mFile = E('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: async () => { try { const l = JSON.parse(await mFile.files[0].text()); if (!Array.isArray(l)) throw 0; const have = mine(); for (const s of l) if (s && s.name && C.parse(s.hex)) have.push({ name: String(s.name), hex: C.info(C.parse(s.hex)).hex, note: String(s.note || '') }); saveMine(have); draw(); } catch (e) { api.toast && api.toast('Not a My swatches file'); } mFile.value = ''; } });
      const mIn = E('button', { class: 'cpl-btn', title: 'Add swatches from a file', onclick: () => mFile.click() }, '\u2b06 Load file');
      mineBar.append(mName, mCol, mNote, mAdd, mOut, mIn, mFile, E('div', { style: { width: '100%', fontSize: '11.5px', opacity: '.7' } }, 'Kept in this browser. Type in the colours you use from your own guides (any name or number) to keep them here with their codes.'));
      const big = E('select', { class: 'cpl-input', style: { width: 'auto' }, title: 'Chip size' }, ...[['138', 'Chips: normal'], ['104', 'Chips: small (see more)'], ['180', 'Chips: large']].map(([v, tx]) => E('option', { value: v }, tx)));
      const slide = E('button', { class: 'cpl-btn', title: 'Look through the colours one at a time (\u2190 \u2192)' }, '\u25b6 View one by one');
      const book = E('div'), count = E('div', { style: { fontSize: '12px', opacity: '.7', margin: '0 2px 8px' } });
      function draw() {
        const f = q.value.trim().toLowerCase().replace(/\s+/g, ''), which = set.value;
        const guide = guides[which]; mineBar.style.display = which === 'mine' ? 'flex' : 'none';
        let list = guide ? guide() : (which === 'craft' ? [] : web.map((x) => [...x, family(x[1])])).concat(which === 'web' ? [] : craft);
        if (f) list = list.filter(([n, h, html]) => n.toLowerCase().replace(/\s+/g, '').includes(f) || h.toLowerCase().includes(f.replace('#', '')) || (html || '').includes(f));
        const groups = new Map(); for (const x of list) { if (!groups.has(x[3])) groups.set(x[3], []); groups.get(x[3]).push(x); }
        const order = guide ? [...groups.keys()] : [...groups.keys()].sort((p, r) => (FAM.indexOf(p) + 1 || 99) - (FAM.indexOf(r) + 1 || 99) || p.localeCompare(r));
        if (!guide) for (const g of order) groups.get(g).sort((p, r) => hsl(r[1])[2] - hsl(p[1])[2]);   // (light to dark in each family; the guides keep their own order)
        shown = order.flatMap((g) => groups.get(g)); let k = 0;
        count.textContent = list.length + ' colour' + (list.length === 1 ? '' : 's') + ' \u00b7 click a chip to view it large \u00b7 ' + (guide && which !== 'mine' && !which.startsWith('media:') ? 'Craft guides use our own numbers: close in spirit to the printers\u2019 guides, not their licensed colours; ' : '') + 'screen colours and plain CMYK, not a print-press proof';
        book.style.setProperty('--chip', big.value + 'px');
        book.replaceChildren(...order.map((g) => E('div', { style: { marginBottom: '16px' } }, E('div', { style: { fontWeight: '700', margin: '4px 2px 8px', opacity: '.85' } }, g + ' \u00b7 ' + groups.get(g).length), E('div', { class: 'cgrid', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(' + big.value + 'px,1fr))' } }, ...groups.get(g).map((x) => chip(x, k++))))));
      }
      q.addEventListener('input', () => { const rgb = C.parse(q.value); if (rgb) bar.show(rgb); draw(); }); set.onchange = draw; big.onchange = draw; paper.onchange = draw;
      slide.onclick = () => { if (shown.length) view(0); };
      el.append(st, bar, E('div', { style: { display: 'flex', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' } }, q, set, paper, big, slide), mineBar, count, book); document.body.append(ov); draw();
      const start = C.parse(input && input.value); if (start) { q.value = input.value; bar.show(start); }
    }
  });
  // the colour helpers both colour tools share (window.CraftColor)
  function makeColor() {
    const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
    const rgb2cmyk = (r, g, b) => { const R = r / 255, G = g / 255, B = b / 255, k = 1 - Math.max(R, G, B); if (k >= 1) return [0, 0, 0, 100]; return [(1 - R - k) / (1 - k), (1 - G - k) / (1 - k), (1 - B - k) / (1 - k), k].map((v) => Math.round(v * 100)); };
    const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; };
    const parse = (v) => { v = String(v || '').trim(); let m = v.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i); if (m) return hex2rgb(m[1]); m = v.match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})/); return m ? [+m[1], +m[2], +m[3]].map((x) => Math.min(255, x)) : null; };
    const info = (rgb) => { const [r, g, b] = rgb; return { hex: rgb2hex(r, g, b), rgb: [r, g, b], cmyk: rgb2cmyk(r, g, b), hsl: rgb2hsl(r, g, b) }; };
    function pickBar(E, api, input) {   // the colour big, its codes, copy buttons; a pick goes to whoever asked (input.onPick) and to the page (craft-color)
      const sw = E('div', { style: { width: '64px', height: '64px', borderRadius: '12px', border: '1px solid rgba(127,127,127,.4)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), 0 6px 14px rgba(0,0,0,.35)', flex: '0 0 auto', background: 'repeating-conic-gradient(#3333 0 25%, transparent 0 50%) 0 0 / 12px 12px' } });
      const codes = E('div', { style: { font: '13px ui-monospace, Consolas, monospace', lineHeight: '1.6', flex: '1', minWidth: '0' } }, 'Click a colour to pick it.');
      const btns = E('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } });
      const bar = E('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', padding: '10px', borderRadius: '12px', border: '1px solid rgba(127,127,127,.3)', marginBottom: '10px' } }, sw, codes, btns);
      const copy = (t) => navigator.clipboard.writeText(t).then(() => api.toast && api.toast('Copied ' + t), () => {});
      bar.show = (rgb, name) => { const c = info(rgb); sw.style.background = c.hex;
        codes.replaceChildren(...(name ? [E('b', null, name), E('br')] : []), 'HEX ', E('b', null, c.hex), E('br'), 'RGB ' + c.rgb.join(', '), E('br'), 'CMYK ' + c.cmyk.join('%, ') + '%', E('br'), `HSL ${c.hsl[0]}°, ${c.hsl[1]}%, ${c.hsl[2]}%`);
        btns.replaceChildren(...[['HEX', c.hex], ['RGB', `rgb(${c.rgb.join(', ')})`], ['HSL', `hsl(${c.hsl[0]}, ${c.hsl[1]}%, ${c.hsl[2]}%)`]].map(([k, v]) => E('button', { class: 'cpl-btn', style: { fontSize: '11.5px', padding: '2px 8px' }, onclick: () => copy(v) }, '⧉ ' + k)));
        if (input && typeof input.onPick === 'function') input.onPick(c); window.dispatchEvent(new CustomEvent('craft-color', { detail: c })); return c; };
      return bar;
    }
    return { hex2rgb, rgb2hex, rgb2cmyk, rgb2hsl, parse, info, pickBar };
  }
})();
