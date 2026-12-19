/* craft-colors.js: the Craft colours, one master for every app (pluginscraft/include; copied into apps by craft-deploy/sync-includes.py).
   window.CraftColor  the helpers: hex2rgb, rgb2hex, rgb2cmyk, rgb2hsl, parse, info
   window.CraftMedia  the art media: highlighter, neon, crayon, watercolour, soft pastel, marker, coloured pencil, chalk, oil paint, ink.
     .sets             [{ id, name, icon, about, look: { alpha, blend, texture, glow, edge, paper }, colours: [[name, hex], ...] }]
                       look tells a brush how the medium lays down: alpha (how much shows through), blend (canvas globalCompositeOperation:
                       'multiply' for see-through inks), texture ('wax', 'grain', 'chalk', 'bloom', 'sheen', 'none'), glow (px), edge ('soft',
                       'hard', 'ragged'), paper (the surface it looks best on)
     .get(id)          one set;  .swatch(el, hex, setId)  paints el (a div) to look like that medium;  .css(hex, setId)  the same as a style object
   The colour names are our own (plain words), not any maker's. */
(function () {
  if (window.CraftMedia && window.CraftMedia.v >= 1) return;
  const hex2rgb = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const rgb2cmyk = (r, g, b) => { const R = r / 255, G = g / 255, B = b / 255, k = 1 - Math.max(R, G, B); if (k >= 1) return [0, 0, 0, 100]; return [(1 - R - k) / (1 - k), (1 - G - k) / (1 - k), (1 - B - k) / (1 - k), k].map((v) => Math.round(v * 100)); };
  const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; };
  const parse = (v) => { v = String(v || '').trim(); let m = v.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i); if (m) return hex2rgb(m[1]); m = v.match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})/); return m ? [+m[1], +m[2], +m[3]].map((x) => Math.min(255, x)) : null; };
  const info = (rgb) => { const [r, g, b] = rgb; return { hex: rgb2hex(r, g, b), rgb: [r, g, b], cmyk: rgb2cmyk(r, g, b), hsl: rgb2hsl(r, g, b) }; };
  window.CraftColor = Object.assign(window.CraftColor || {}, { hex2rgb, rgb2hex, rgb2cmyk, rgb2hsl, parse, info });

  const mix = (hex, to, f) => { const a = hex2rgb(hex), b = hex2rgb(to); return rgb2hex(...a.map((v, i) => v + (b[i] - v) * f)); };
  const L = (s) => s.split('|').map((p) => { const i = p.lastIndexOf(' '); return [p.slice(0, i), '#' + p.slice(i + 1)]; });
  const SETS = [
    { id: 'highlighter', name: 'Highlighter', icon: '🖍', about: 'See-through fluorescent ink over text: it multiplies with what is under it',
      look: { alpha: 0.45, blend: 'multiply', texture: 'none', glow: 0, edge: 'hard', paper: '#FFFFFF' },
      colours: L('Yellow FFF200|Lemon F4FF3A|Green 7DFF4A|Mint 52FFB8|Aqua 4AF0FF|Blue 5CB8FF|Violet B98CFF|Pink FF6EC7|Rose FF5C8A|Orange FFA62B|Peach FFC48A|Grey C8C8C8') },
    { id: 'neon', name: 'Neon', icon: '💡', about: 'Glowing tube colours: bright, with a halo (best on a dark ground)',
      look: { alpha: 1, blend: 'lighter', texture: 'none', glow: 14, edge: 'soft', paper: '#0B0D14' },
      colours: L('Hot pink FF2EAD|Magenta FF29F4|Purple B026FF|Electric blue 2E6BFF|Ice blue 2EE8FF|Aqua 29FFD5|Lime 9DFF29|Green 39FF14|Yellow FFF01F|Orange FF8C1A|Red FF2E3A|White FFF8F0') },
    { id: 'crayon', name: 'Crayon', icon: '🖍', about: 'Wax crayon: solid colour with the paper grain showing through the wax',
      look: { alpha: 0.9, blend: 'source-over', texture: 'wax', glow: 0, edge: 'ragged', paper: '#FFFDF6' },
      colours: L('Red D6372E|Scarlet E64A2E|Orange F07F2E|Apricot F4B183|Yellow F5D33A|Golden yellow E9B92F|Lime green 8CC63F|Green 3E9B4F|Pine green 22694A|Sky blue 6EC3E8|Blue 2F6DB5|Navy 26346E|Violet 7A4FA3|Lilac B79CD6|Pink EE8CB5|Magenta C0367F|Brown 7A4A2B|Tan C9955F|Peach F2C29B|Black 2A2A2A|Grey 8C8C8C|White F7F5EF|Gold B8963E|Silver A9ADB3') },
    { id: 'watercolour', name: 'Watercolour', icon: '🎨', about: 'Thin washes: see-through, darker at the edges where the water dried, soft blooms',
      look: { alpha: 0.55, blend: 'multiply', texture: 'bloom', glow: 0, edge: 'soft', paper: '#FBF8F1' },
      colours: L('Lemon yellow F3E15B|Gamboge E8A93A|Cadmium orange E9742F|Vermilion D9432F|Crimson B8263F|Rose madder D9657E|Quinacridone violet 9C3A73|Ultramarine 3B4FB0|Cobalt blue 3D6FC0|Cerulean 3C95C6|Phthalo blue 1E4E8C|Turquoise 2F9E9A|Sap green 5E8C31|Hooker green 2F6B45|Yellow ochre C7943E|Raw sienna B9783A|Burnt sienna 9B4A2A|Burnt umber 5E3B26|Sepia 4E3A2A|Payne grey 3F4A57|Neutral tint 4C4A52|Lavender 9C8FC9') },
    { id: 'pastel', name: 'Soft pastel', icon: '🌸', about: 'Chalky soft pastels: light, powdery, the paper texture catches the colour',
      look: { alpha: 0.85, blend: 'source-over', texture: 'chalk', glow: 0, edge: 'ragged', paper: '#F3EEE3' },
      colours: L('Blush F6C6C8|Rose pink F3A9B9|Coral F6AE97|Apricot F8CBA0|Butter F8E7A4|Lemon F5F0A8|Pistachio CFE6B0|Mint B8E5CC|Sea green A6D8CF|Powder blue B5D5EE|Periwinkle B8BEF0|Lavender CDB9EA|Lilac DDB6E4|Mauve D3A9C0|Sand E6D3B3|Stone CFC8BC|Dove grey D8D8D8|Cream F8F2DE') },
    { id: 'marker', name: 'Marker', icon: '🖊', about: 'Alcohol markers: strong see-through colour, darker where strokes overlap',
      look: { alpha: 0.82, blend: 'multiply', texture: 'none', glow: 0, edge: 'hard', paper: '#FFFFFF' },
      colours: L('Red E5242C|Vermilion EE4B2B|Orange F7851F|Yellow FFD21F|Yellow green A6CE39|Green 2EA84A|Teal 00938F|Cyan 00A7D8|Blue 1F5FBF|Ultramarine 2C3E9E|Violet 6B3FA0|Pink EF5A9B|Wine 8E2344|Brown 7B4B2A|Skin F2C6A0|Warm grey A39B92|Cool grey 8E979F|Black 1E1E1E') },
    { id: 'pencil', name: 'Coloured pencil', icon: '✏', about: 'Coloured pencils: fine grain lines, builds up in layers',
      look: { alpha: 0.7, blend: 'multiply', texture: 'grain', glow: 0, edge: 'ragged', paper: '#FFFFFF' },
      colours: L('Canary yellow F6D43A|Sunburst E9A23B|Orange E7702E|Scarlet CF3B2F|Crimson A92B3B|Pink E58AA9|Purple 6F4B9A|Violet 8E6CC2|Indigo 2F3A7A|Blue 2E64B0|Light blue 7EB8E0|Turquoise 2BA3A5|Grass green 4F9A3A|Olive 7C7E36|Dark green 2B5B3A|Ochre C28D3E|Brown 6E4630|Black 2B2B2B') },
    { id: 'chalk', name: 'Chalk', icon: '🧑‍🏫', about: 'Chalk on a board: dusty, broken strokes on a dark ground',
      look: { alpha: 0.88, blend: 'source-over', texture: 'chalk', glow: 0, edge: 'ragged', paper: '#2E3B33' },
      colours: L('White F4F4F0|Yellow F5E38A|Orange F5B680|Pink F5A9C3|Red EE8A85|Blue 9CCBF0|Green A9E0A0|Purple C7B2EA') },
    { id: 'oil', name: 'Oil paint', icon: '🖼', about: 'Oil paint: rich, opaque colour with a raised, glossy brush ridge',
      look: { alpha: 1, blend: 'source-over', texture: 'sheen', glow: 0, edge: 'hard', paper: '#E9E2D4' },
      colours: L('Titanium white F5F3EC|Cadmium yellow F2C21B|Naples yellow F0D58A|Cadmium red C8281E|Alizarin crimson 8E1A2B|Burnt sienna 8C3F22|Raw umber 5A4630|Yellow ochre BF8C3A|Viridian 22705E|Sap green 4E6E2A|Cerulean blue 2A7AB8|Ultramarine blue 233A8F|Prussian blue 1C2C46|Dioxazine purple 4A2A6E|Ivory black 222020|Flesh tint E7B898') },
    { id: 'ink', name: 'Ink', icon: '🖋', about: 'Drawing inks: deep, flat colour that dries with a slight sheen',
      look: { alpha: 0.95, blend: 'multiply', texture: 'none', glow: 0, edge: 'hard', paper: '#FFFFFF' },
      colours: L('Black 151515|Sepia 5A3E2B|Indigo 22265A|Blue 1E3F99|Red 9E1B22|Green 1F5E3A|Violet 4C2A6B|Brown 4A2E1E') }
  ];
  // the textures (small SVG noise, drawn once)
  const noise = (freq, oct, op, dark) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${dark ? 0 : 1} 0 0 0 0 ${dark ? 0 : 1} 0 0 0 0 ${dark ? 0 : 1} 0 0 0 ${op} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)}")`;
  const TEX = {
    wax: noise(0.9, 2, 0.55, false), chalk: noise(0.55, 3, 0.75, false), grain: 'repeating-linear-gradient(115deg, rgba(255,255,255,.38) 0 1px, transparent 1px 4px)',
    bloom: noise(0.012, 2, 0.35, true)
  };
  function css(hex, id) {
    const s = SETS.find((x) => x.id === id), k = s ? s.look : { texture: 'none' }, paper = k.paper || '#FFFFFF', st = {};
    const seen = k.blend === 'multiply' ? mix(paper, hex, k.alpha) : hex;   // (see-through inks: the colour on the paper)
    switch (k.texture) {
      case 'wax': st.background = `${TEX.wax}, linear-gradient(${seen}, ${seen})`; st.backgroundColor = paper; break;
      case 'chalk': st.background = `${TEX.chalk}, ${paper === '#2E3B33' ? `linear-gradient(${mix(paper, hex, .85)}, ${mix(paper, hex, .85)})` : `linear-gradient(${mix(paper, hex, .9)}, ${mix(paper, hex, .9)})`}`; break;
      case 'grain': st.background = `${TEX.grain}, linear-gradient(${seen}, ${seen})`; break;
      case 'bloom': st.background = `radial-gradient(ellipse at 35% 40%, ${mix(paper, hex, k.alpha * .7)} 0%, ${seen} 55%, ${mix(seen, '#000000', .18)} 92%), ${TEX.bloom}`; st.backgroundBlendMode = 'multiply'; break;
      case 'sheen': st.background = `linear-gradient(160deg, ${mix(hex, '#FFFFFF', .28)} 0%, ${hex} 30%, ${mix(hex, '#000000', .12)} 55%, ${mix(hex, '#FFFFFF', .18)} 70%, ${mix(hex, '#000000', .2)} 100%)`; break;
      default: st.background = seen;
    }
    if (id === 'highlighter') st.background = `linear-gradient(transparent 22%, ${seen} 22% 78%, transparent 78%), ${paper}`;
    if (k.glow) { st.background = `radial-gradient(ellipse at 50% 50%, ${mix(hex, '#FFFFFF', .55)} 0%, ${hex} 22%, ${mix(paper, hex, .35)} 55%, ${paper} 85%)`; st.boxShadow = `inset 0 0 ${k.glow}px ${hex}`; }
    return st;
  }
  function swatch(el, hex, id) { Object.assign(el.style, css(hex, id)); return el; }
  window.CraftMedia = { v: 1, sets: SETS, get: (id) => SETS.find((x) => x.id === id), css, swatch, mix };
})();
