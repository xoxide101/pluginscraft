/* ABDCraft – SHAPE MAKER: border art made from formulas (geometry), ready to join.
   Three kinds, every one built so it fits the rest of ABDCraft:
   · Strips (one repeat unit, 200 × 100; top = the band’s outer edge): rules, wave, zigzag, steps, scallop, beads, chain, rope.
     Every line leaves the unit at the same height and slope it came in with, so repeats join smoothly and merge at the joins.
     Rails (the outer and inner lines) run end to end.
   · Corners (100 × 100, drawn for the top-left): the strip’s own rails turned round the corner (square, round, cut or
     stepped), with a centre-piece ornament at the bend: the matching corner for a strip.
   · Centre pieces (200 × 200): star, rosette, rose curve, spirograph, snowflake, medallion.
   Every setting is a zero-centred slider (0 = normal). The settings travel with the art (art.gen), so a made piece can be
   opened again and changed. Saved into the set “Made shapes” (★ in the art packs); centre pieces can also go to My pictures.
   A small whole frame (strip + corner + centre piece) shows the pieces together while you make them.
   window.ABD_geo = { open(kind, gen), make(gen) } */
'use strict';
(function () {
  const E = (t, a, ...c) => { const e = document.createElement(t); Object.entries(a || {}).forEach(([x, v]) => { if (v == null || v === false) return; x.startsWith('on') ? (e[x] = v) : e.setAttribute(x, v === true ? '' : v); }); c.flat().forEach((k) => k != null && e.append(k)); return e; };
  const r2 = (n) => Math.round(n * 100) / 100, P = (x, y) => r2(x) + ' ' + r2(y);
  const F = () => window.ABD_fit;

  // ------------------------------------------------------------------ drawing helpers
  // a smooth line through samples of y = f(x): Catmull-Rom turned into cubic curves. One sample is taken past each end, so the
  // slope at x0 and x1 is the true slope: two repeats meet with the same direction (no kink at the join).
  function smoothFn(f, x0, x1, n) {
    const h = (x1 - x0) / n, p = []; for (let i = -1; i <= n + 1; i++) { const x = x0 + i * h; p.push([x, f(x)]); }
    let d = 'M' + P(p[1][0], p[1][1]);
    for (let i = 1; i <= n; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], e = p[i + 2];
      d += 'C' + P(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6) + ' ' + P(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6) + ' ' + P(c[0], c[1]); }
    return d;
  }
  // the same for a closed loop of points (polar shapes)
  function smoothLoop(pts) {
    const n = pts.length, q = (i) => pts[(i + n) % n]; let d = 'M' + P(q(0)[0], q(0)[1]);
    for (let i = 0; i < n; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2);
      d += 'C' + P(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6) + ' ' + P(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6) + ' ' + P(c[0], c[1]); }
    return d + 'Z';
  }
  const poly = (pts, close) => 'M' + pts.map((p) => P(p[0], p[1])).join('L') + (close ? 'Z' : '');
  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${r2(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const solid = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const shape = (d, g, fill) => fill ? solid(d, g.col) : line(d, g.w, g.col);
  // a small seeded random (Park–Miller): the same seed always makes the same shape
  const rnd = (seed) => { let s = (Math.abs(Math.round(seed)) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  // ------------------------------------------------------------------ the families and their settings
  // each setting: [key, label, min, normal, max, tip, whole number?]
  const COMMON_STRIP = [['w', 'Line', 1.5, 6, 16, 'Line weight'], ['rails', 'Rails', 0, 1, 2, 'Rails along the band: 0 none, 1 an outer and an inner line, 2 double lines', 1], ['ri', 'Rail inset', 2, 8, 20, 'How far the rails sit in from the band’s edges']];
  const FAM = {
    seg: {
      rules: { l: 'Rules (plain lines)', tip: 'Straight lines along the band: a thick-and-thin or a multi-line rule', s: [['n', 'Lines', 1, 3, 7, 'How many lines', 1], ['spread', 'Spread', 10, 60, 90, 'How much of the band the lines use'], ['thick', 'Thick middle', 0, 1, 3, 'How much heavier the middle line is']] },
      wave: { l: 'Wave', tip: 'A smooth wave; several strands give a cable or guilloche', s: [['n', 'Waves', 1, 2, 6, 'Waves in one repeat', 1], ['amp', 'Height', 5, 22, 40, 'How high the wave swings'], ['strands', 'Strands', 1, 2, 4, 'Strands, each shifted along: 2 = a cable', 1]] },
      zigzag: { l: 'Zigzag', tip: 'Sharp teeth; filled it makes a sawtooth band', s: [['n', 'Teeth', 1, 4, 12, 'Teeth in one repeat', 1], ['amp', 'Depth', 5, 22, 40, 'How deep the teeth go'], ['strands', 'Rows', 1, 1, 3, 'Rows of zigzag, each a bit lower', 1]] },
      steps: { l: 'Steps (battlement)', tip: 'A square wave, like castle walls or a key pattern', s: [['n', 'Steps', 1, 3, 10, 'Steps in one repeat', 1], ['amp', 'Height', 5, 20, 40, 'How high the steps rise'], ['duty', 'Top width', 20, 50, 80, 'How wide the raised part is, in % of a step']] },
      scallop: { l: 'Scallop (lace)', tip: 'Round arches along a line; two rows make lace', s: [['n', 'Arches', 1, 4, 10, 'Arches in one repeat', 1], ['amp', 'Depth', 5, 20, 40, 'How deep each arch is'], ['rows', 'Rows', 1, 1, 2, 'One row of arches, or two facing rows (lace)', 1]] },
      beads: { l: 'Beads (pearls)', tip: 'Round beads along the band, big and small in turn', s: [['n', 'Beads', 1, 4, 12, 'Big beads in one repeat', 1], ['size', 'Size', 4, 14, 30, 'Bead size'], ['small', 'Small beads', 0, 50, 90, 'Size of the small beads between, in % of the big ones (0 = none)']] },
      chain: { l: 'Chain', tip: 'Oval links with edge-on links between, like a chain', s: [['n', 'Links', 1, 3, 8, 'Links in one repeat', 1], ['size', 'Link height', 8, 24, 40, 'How tall the links are'], ['gap', 'Gap', 4, 14, 30, 'Room for the edge-on link between']] },
      motif: { l: 'From one art (repeat it)', tip: 'Your source art repeated along the band, linked by a connector line, wave, vine or beads', src: 1, s: [['n', 'Copies', 1, 2, 5, 'Copies in one repeat', 1], ['size', 'Size', 20, 70, 100, 'How big each copy is, in % of the band'], ['turn', 'Turn', -180, 0, 180, 'Turn each copy, in degrees'], ['alt', 'Every other', 0, 0, 3, 'Every other copy: 0 the same, 1 mirrored, 2 upside down, 3 turned round', 1], ['link', 'Connector', 0, 1, 4, 'What links the copies (and runs end to end, so repeats merge): 0 none, 1 a line, 2 a wave, 3 a vine with curls, 4 beads', 1]] },
      rope: { l: 'Rope (twist)', tip: 'Twisted strands, like a rope or a cord', s: [['n', 'Twists', 1, 5, 14, 'Twists in one repeat', 1], ['amp', 'Thickness', 8, 24, 40, 'How thick the rope is'], ['slant', 'Slant', 10, 60, 95, 'How much each strand leans']] },
    },
    corner: {
      match: { l: 'Matching corner', tip: 'The strip’s rails turned round the corner, with an ornament at the bend', s: [['bend', 'Bend', 0, 0, 3, 'How the rails turn: 0 square, 1 round, 2 cut, 3 stepped', 1], ['bsize', 'Bend size', 10, 55, 100, 'How much of the corner the bend takes, in %: all lines bend round one centre, so they stay evenly spaced'], ['orn', 'Ornament', 0, 1, 4, 'At the bend: 0 none, 1 the centre piece, 2 a dot, 3 a diamond, 4 your source art', 1], ['oturn', 'Ornament turn', -180, -45, 180, 'Turn the ornament, in degrees (−45: its top points out to the corner)'], ['osize', 'Ornament size', 20, 55, 90, 'How big the ornament is, in % of the corner']] },
    },
    design: {
      star: { l: 'Star or polygon', tip: 'A star, or a polygon when the inner size is 100 %', s: [['n', 'Points', 3, 5, 24, 'Points', 1], ['inner', 'Inner size', 15, 45, 100, 'Inner corners, in % of the outer (100 = a polygon)'], ['round', 'Rounded', 0, 0, 100, 'How round the points are'], ['turn', 'Turn', -180, 0, 180, 'Turn it, in degrees']] },
      rosette: { l: 'Rosette (flower)', tip: 'Petals round a centre, in one or more layers', s: [['n', 'Petals', 3, 8, 24, 'Petals', 1], ['layers', 'Layers', 1, 2, 3, 'Layers of petals', 1], ['wide', 'Petal width', 20, 55, 95, 'How wide the petals are'], ['point', 'Pointed', 0, 50, 100, 'Round petals (0) to pointed ones (100)']] },
      rose: { l: 'Rose curve', tip: 'The rose curve r = cos(k θ) with k = top ÷ bottom: loops and petals in one line', s: [['n', 'Top', 1, 5, 11, 'The top number of k', 1], ['d', 'Bottom', 1, 3, 9, 'The bottom number of k', 1]] },
      spiro: { l: 'Spirograph', tip: 'A wheel rolling inside a ring (hypotrochoid), traced in one line', s: [['big', 'Ring teeth', 20, 60, 96, 'Teeth of the outer ring', 1], ['small', 'Wheel teeth', 5, 24, 60, 'Teeth of the rolling wheel', 1], ['hole', 'Pen hole', 10, 70, 100, 'Where the pen sits on the wheel, in %']] },
      snow: { l: 'Snowflake', tip: 'Arms with side branches; the seed makes each one different', s: [['n', 'Arms', 4, 6, 12, 'Arms', 1], ['br', 'Branches', 0, 3, 6, 'Side branches on each arm', 1], ['ang', 'Branch angle', 20, 50, 75, 'Angle of the branches, in degrees'], ['seed', 'Seed', 1, 7, 99, 'Change it for a different flake', 1]] },
      radial: { l: 'From one art (round)', tip: 'Your source art turned round a centre: a wreath, a rosette or a kaleidoscope from one piece', src: 1, s: [['n', 'Copies', 2, 8, 24, 'Copies round the centre', 1], ['rad', 'Distance', 0, 55, 100, 'How far from the centre, in %'], ['size', 'Size', 10, 38, 90, 'How big each copy is, in %'], ['face', 'Facing', -180, 0, 180, 'Which way each copy faces: 0 its top points outwards'], ['alt', 'Every other', 0, 0, 1, 'Every other copy mirrored (0 no, 1 yes)', 1], ['mid', 'Middle', 0, 0, 2, 'In the middle: 0 nothing, 1 a copy, 2 a ring line', 1]] },
      medallion: { l: 'Medallion', tip: 'Rings with beads and a star in the middle', s: [['rings', 'Rings', 1, 2, 4, 'Rings', 1], ['beads', 'Beads', 0, 16, 40, 'Beads round the outer ring (0 = none)', 1], ['n', 'Star points', 0, 8, 16, 'Points of the middle star (0 = none)', 1]] },
    },
  };
  FAM.deco = {
    tree: { l: 'Christmas tree', tip: 'Stacked tiers with baubles, a garland and a star on top', s: [['tiers', 'Tiers', 1, 3, 6, 'Layers of branches', 1], ['wide', 'Width', 40, 72, 100, 'How wide, in % of its height'], ['droop', 'Droop', 0, 40, 100, 'How much each tier’s edge hangs down'], ['balls', 'Baubles', 0, 9, 30, 'Baubles on the branches', 1], ['garland', 'Garland', 0, 1, 2, 'A garland swag on each tier (0 none)', 1], ['star', 'Star', 0, 1, 1, 'A star on top', 1], ['trunk', 'Trunk', 0, 12, 24, 'Trunk size (0 none)'], ['seed', 'Mix', 1, 5, 99, 'Change it to move the baubles', 1]] },
    snow: { l: 'Snowflake', tip: 'Arms with side branches round a crystal centre; the mix makes each one different', s: [['n', 'Arms', 4, 6, 12, 'Arms', 1], ['br', 'Branches', 0, 3, 6, 'Side branches on each arm', 1], ['ang', 'Branch angle', 25, 55, 80, 'Angle of the branches, in degrees'], ['crys', 'Crystal', 0, 18, 42, 'The crystal in the middle (0 none)'], ['tips', 'Tips', 0, 1, 2, 'Arm ends: plain, dots, diamonds', 1], ['seed', 'Mix', 1, 7, 99, 'Change it for a different flake', 1]] },
    wreath: { l: 'Wreath', tip: 'A ring of leaves in three rows, berry clusters and a bow', s: [['n', 'Leaves', 8, 22, 44, 'Leaves round each row', 1], ['rad', 'Size', 40, 62, 80, 'How big the ring is'], ['thick', 'Thickness', 10, 24, 36, 'How thick the ring is'], ['leaf', 'Leaf length', 40, 75, 110, 'How long the leaves are'], ['berries', 'Berries', 0, 8, 20, 'Berry clusters (0 none)', 1], ['bow', 'Bow', 0, 1, 1, 'A bow at the bottom', 1]] },
    bauble: { l: 'Bauble (ornament ball)', tip: 'A ball with bands, zigzags, dots or stars, a cap and a hook', s: [['size', 'Size', 50, 66, 80, 'How big the ball is'], ['bands', 'Bands', 0, 3, 6, 'Bands of pattern', 1], ['pat', 'Pattern', 0, 1, 3, 'Bands, zigzag, dots or stars', 1], ['shine', 'Shine', 0, 1, 1, 'A highlight (colour)', 1], ['cap', 'Cap', 0, 2, 2, 'None, a cap, a cap and a hook', 1]] },
    cane: { l: 'Candy cane', tip: 'A hooked cane with slanted stripes that follow it round the hook', s: [['hook', 'Hook', 20, 32, 46, 'How big the hook is'], ['thick', 'Thickness', 10, 20, 30, 'How thick the cane is'], ['stripes', 'Stripes', 3, 10, 22, 'Stripes', 1], ['slant', 'Slant', 0, 40, 70, 'How much the stripes lean'], ['two', 'Two colours', 0, 0, 1, 'A thin second stripe between', 1], ['tilt', 'Tilt', -35, 0, 35, 'Turn the cane'], ['shine', 'Shine', 0, 1, 1, 'A highlight (colour)', 1]] },
    star: { l: 'Christmas star', tip: 'A star with two-tone facets, rays between the points and a glow', s: [['n', 'Points', 4, 5, 12, 'Points', 1], ['inner', 'Inner size', 25, 42, 70, 'Inner corners, in % of the outer'], ['facets', 'Facets', 0, 1, 1, 'Two-tone facets (3D look)', 1], ['rays', 'Rays', 0, 1, 2, 'None, rays, rays and a glow', 1], ['round', 'Rounded', 0, 0, 60, 'Round points (without facets)']] },
    bell: { l: 'Bell', tip: 'A flared bell with bands, a clapper, a bow and holly', s: [['flare', 'Flare', 20, 50, 85, 'How wide the bell opens'], ['bands', 'Bands', 0, 1, 3, 'Bands round it', 1], ['clapper', 'Clapper', 0, 1, 1, 'The clapper under it', 1], ['bow', 'Bow', 0, 1, 1, 'A bow on top', 1], ['holly', 'Holly', 0, 0, 1, 'Holly leaves and berries on top', 1]] },
    holly: { l: 'Holly', tip: 'Spiky holly leaves fanned out with a berry cluster', s: [['n', 'Leaves', 1, 3, 5, 'Leaves', 1], ['spikes', 'Spikes', 2, 4, 7, 'Spikes on each side of a leaf', 1], ['spread', 'Fan', 20, 110, 200, 'How far the leaves fan out, in degrees'], ['len', 'Leaf length', 40, 66, 82, 'How long the leaves are'], ['berries', 'Berries', 0, 3, 7, 'Berries (0 none)', 1]] },
    gift: { l: 'Gift box', tip: 'A wrapped box with a lid, ribbons and a bow', s: [['wide', 'Width', 60, 100, 140, 'How wide, in %'], ['tall', 'Height', 40, 70, 110, 'How tall, in %'], ['lid', 'Lid', 0, 1, 1, 'A lid', 1], ['ribbon', 'Ribbon', 0, 2, 2, 'None, one band, a cross', 1], ['bow', 'Bow loops', 0, 2, 4, 'Bow loops (0 none)', 1]] },
  };
  const settingsOf = (kind, fam) => { const f = FAM[kind][fam]; return kind === 'seg' ? [...f.s, ...COMMON_STRIP] : kind === 'corner' ? f.s : kind === 'deco' ? [...f.s, ['w', 'Line', 1, 2.5, 7, 'Line weight: lines, and the outlines in black and white'], ['edge', 'Outline', 0, 1.2, 4, 'A darker outline round each colour (colour): 0 = none']] : [...f.s, ['w', 'Line', 1.5, 5, 14, 'Line weight']]; };

  // a gen: { kind, fam, v:{key: slider −100…100}, col, fill, name, seg:{fam,v} (corner: its strip), dz:{fam,v} (corner: its ornament) }
  const valOf = (spec, v) => { const [, , lo, mid, hi, , int] = spec; const t = Math.max(-100, Math.min(100, +v || 0)) / 100; const x = t < 0 ? mid + (mid - lo) * t : mid + (hi - mid) * t; return int ? Math.round(x) : x; };
  const vals = (kind, fam, v) => { const o = {}; settingsOf(kind, fam).forEach((s) => { o[s[0]] = valOf(s, (v || {})[s[0]]); }); return o; };

  // ------------------------------------------------------------------ the source art (one item: everything can be made from it)
  // a small leaf of our own, so the “from one art” shapes work before anything is picked
  const LEAF = { name: 'Leaf (built in)', vb: [0, 0, 100, 100], css: '', body: '<path d="M50 6C74 22 82 48 70 72 62 86 54 92 50 96 46 92 38 86 30 72 18 48 26 22 50 6Z" fill="#4c1d95"/><path d="M50 20V90M50 46 64 34M50 62 36 50M50 76 62 66" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' };
  let SRC = LEAF;
  // the source art at (cx, cy), its longest side = size, turned by rot degrees, mirrored (fx) or upside down (fy)
  function placeArt(src, cx, cy, size, rot = 0, fx = false, fy = false) { const b = src.box || src.vb, k = Array.isArray(size) ? Math.min(size[0] / b[2], size[1] / b[3]) : size / Math.max(b[2], b[3]);   // size: the longest side, or [room wide, room high]
    return `<g transform="translate(${r2(cx)} ${r2(cy)})${rot ? ` rotate(${r2(rot)})` : ''} scale(${r2(k * (fx ? -1 : 1))} ${r2(k * (fy ? -1 : 1))}) translate(${r2(-(b[0] + b[2] / 2))} ${r2(-(b[1] + b[3] / 2))})">${src.body}</g>`; }
  const srcOf = (g) => g.src || SRC;

  // ------------------------------------------------------------------ strips (unit 200 × 100; y 0 = outer edge)
  const UW = 200, UH = 100;
  function railsSvg(g, o) { if (!o.rails) return ''; const out = []; const y1 = o.ri, y2 = UH - o.ri; out.push(y1, y2); if (o.rails >= 2) out.push(y1 + o.w * 1.8, y2 - o.w * 1.8); return out.map((y) => line(`M0 ${r2(y)}H${UW}`, o.w * 0.8, g.col)).join(''); }
  function strip(g) {
    const o = vals('seg', g.fam, g.v), c = g.col, w = o.w, room = UH / 2 - o.ri - (o.rails ? o.w * (o.rails >= 2 ? 3 : 1.4) : 0); let b = '';
    const A = (a) => Math.max(2, Math.min(a, room - w / 2));
    switch (g.fam) {
      case 'rules': { const n = o.n, sp = (UH - 2 * o.ri) * o.spread / 100; for (let i = 0; i < n; i++) { const y = n === 1 ? UH / 2 : UH / 2 - sp / 2 + sp * i / (n - 1), mid = Math.abs(i - (n - 1) / 2) < 0.6; b += line(`M0 ${r2(y)}H${UW}`, w * (mid ? 1 + o.thick : 1) * 0.7, c); } return b + (o.rails ? railsSvg(g, o) : ''); }
      case 'wave': { const a = A(o.amp); for (let s = 0; s < o.strands; s++) { const ph = s * 2 * Math.PI / o.strands; b += line(smoothFn((x) => UH / 2 + a * Math.sin(2 * Math.PI * o.n * x / UW + ph), 0, UW, o.n * 8), w, c); } break; }
      case 'zigzag': { const a = A(o.amp), rows = o.strands; for (let r = 0; r < rows; r++) { const dy = (r - (rows - 1) / 2) * w * 2.4, pts = []; for (let i = 0; i <= 2 * o.n; i++) pts.push([i * UW / (2 * o.n), UH / 2 + dy + (i % 2 ? a : -a)]);
          b += g.fill && rows === 1 ? solid(poly([[0, UH / 2 + a], ...pts, [UW, UH / 2 + a]], true), c) : line(poly(pts), w, c); } break; }
      case 'steps': { const a = A(o.amp), st = UW / o.n, top = st * o.duty / 100, pts = [[0, UH / 2 + a]]; for (let i = 0; i < o.n; i++) { const x = i * st + (st - top) / 2; pts.push([x, UH / 2 + a], [x, UH / 2 - a], [x + top, UH / 2 - a], [x + top, UH / 2 + a]); } pts.push([UW, UH / 2 + a]);
        b += g.fill ? solid(poly(pts, true), c) : line(poly(pts), w, c); break; }
      case 'scallop': { const a = A(o.amp), st = UW / o.n; const row = (up) => { const yb = UH / 2 + (up ? a / 2 : -a / 2); let d = `M0 ${r2(yb)}`; for (let i = 0; i < o.n; i++) d += `A${r2(st / 2)} ${r2(a)} 0 0 ${up ? 1 : 0} ${r2((i + 1) * st)} ${r2(yb)}`; return d; };
        b += g.fill && o.rows === 1 ? solid(row(true) + `V${UH / 2 + a / 2}H0Z`, c) : line(row(true), w, c); if (o.rows >= 2) b += line(row(false), w, c); break; }
      case 'beads': { const st = UW / o.n, R = Math.min(o.size, room, st / 2 - 1); for (let i = 0; i < o.n; i++) { const x = (i + 0.25) * st, x2 = (i + 0.75) * st; b += shape(`M${P(x - R, UH / 2)}a${r2(R)} ${r2(R)} 0 1 0 ${r2(2 * R)} 0a${r2(R)} ${r2(R)} 0 1 0 ${r2(-2 * R)} 0Z`, g, true);
          const r = R * o.small / 100; if (r > 0.8) b += shape(`M${P(x2 - r, UH / 2)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-2 * r)} 0Z`, g, true); } break; }
      case 'chain': { const st = UW / o.n, ry = Math.min(o.size, room), rx = Math.max(4, st / 2 - o.gap / 2); for (let i = 0; i < o.n; i++) { const x = (i + 0.5) * st; b += line(`M${P(x - rx, UH / 2)}a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(2 * rx)} 0a${r2(rx)} ${r2(ry)} 0 1 0 ${r2(-2 * rx)} 0Z`, w, c); }
        const bar = (x0, x1) => solid(poly([[x0, UH / 2 - w * 0.9], [x1, UH / 2 - w * 0.9], [x1, UH / 2 + w * 0.9], [x0, UH / 2 + w * 0.9]], true), c);
        const half = o.gap / 2 + rx * 0.15; for (let i = 1; i < o.n; i++) b += bar(i * st - half, i * st + half); b += bar(0, half) + bar(UW - half, UW); break; }
      case 'motif': { const src = srcOf(g), st = UW / o.n, bh = UH - 2 * (o.rails ? o.ri + o.w * 2 : 4), turned = Math.abs(Math.round(o.turn / 90)) % 2 === 1, sz = turned ? [bh * o.size / 100, st * 0.94] : [st * 0.94 * o.size / 100, bh * o.size / 100], a = Math.max(4, room * 0.55);
        // the connector first (behind the copies): it runs end to end at the middle height, so the repeats join and merge
        if (o.link === 1) b += line(`M0 ${UH / 2}H${UW}`, w * 0.7, c);
        if (o.link === 2 || o.link === 3) { b += line(smoothFn((x) => UH / 2 + a * Math.sin(2 * Math.PI * o.n * x / UW), 0, UW, o.n * 8), w * 0.7, c);
          if (o.link === 3) for (let i = 0; i < o.n; i++) { const xc = (i + 0.75) * st, yc = UH / 2 - a, r = a * 0.32; b += line(`M${P(xc, yc)}c${r2(r)} ${r2(-r * 0.2)} ${r2(r * 1.2)} ${r2(r * 1.3)} ${r2(r * 0.2)} ${r2(r * 1.4)}s${r2(-r * 0.6)} ${r2(-r * 0.9)} ${r2(0)} ${r2(-r * 0.9)}`, w * 0.5, c); } }
        if (o.link === 4) { const m = o.n * 6; for (let i = 0; i < m; i++) b += solid(circ((i + 0.5) * UW / m, UH / 2, Math.max(1.2, w * 0.45)), c); }
        for (let i = 0; i < o.n; i++) { const odd = i % 2 === 1; b += placeArt(src, (i + 0.5) * st, UH / 2, sz, o.turn + (odd && o.alt === 3 ? 180 : 0), odd && o.alt === 1, odd && o.alt === 2); }
        break; }
      case 'rope': { const a = A(o.amp), st = UW / o.n, k = o.slant / 100; for (let i = 0; i < o.n; i++) { const x0 = i * st, x1 = x0 + st; b += line(`M${P(x0, UH / 2 - a)}C${P(x0 + st * k, UH / 2 - a)} ${P(x1 - st * k, UH / 2 + a)} ${P(x1, UH / 2 + a)}`, w, c); }
        b += line(`M0 ${r2(UH / 2 - a)}H${UW}`, w * 0.6, c) + line(`M0 ${r2(UH / 2 + a)}H${UW}`, w * 0.6, c); break; }
    }
    return b + railsSvg(g, o);
  }

  // the heights where a strip’s pattern lines leave its repeat (the same sums as strip(), at x = 0)
  function endsOf(fam, o) { const room = UH / 2 - o.ri - (o.rails ? o.w * (o.rails >= 2 ? 3 : 1.4) : 0), A = (a) => Math.max(2, Math.min(a, room - o.w / 2));
    switch (fam) {
      case 'rules': { const sp = (UH - 2 * o.ri) * o.spread / 100; return Array.from({ length: o.n }, (_, i) => (o.n === 1 ? UH / 2 : UH / 2 - sp / 2 + sp * i / (o.n - 1))); }
      case 'wave': return Array.from({ length: o.strands }, (_, s) => UH / 2 + A(o.amp) * Math.sin(s * 2 * Math.PI / o.strands));
      case 'zigzag': return Array.from({ length: o.strands }, (_, r) => UH / 2 + (r - (o.strands - 1) / 2) * o.w * 2.4 - A(o.amp));
      case 'steps': return [UH / 2 + A(o.amp)];
      case 'scallop': return [UH / 2 + A(o.amp) / 2].concat(o.rows >= 2 ? [UH / 2 - A(o.amp) / 2] : []);
      case 'rope': return [UH / 2 - A(o.amp), UH / 2 + A(o.amp)];
      case 'motif': return o.link >= 1 && o.link <= 3 ? [UH / 2] : [];
      default: return [];   // beads and chain: separate shapes, nothing runs through
    } }

  // ------------------------------------------------------------------ centre pieces (200 × 200, centre 100 100)
  const C0 = 100, RR = 92;
  function design(g, R = RR, cx = C0, cy = C0) {
    const o = vals('design', g.fam, g.v), w = o.w * R / RR; let b = '';
    const gw = { ...g, w };
    switch (g.fam) {
      case 'star': { const n = o.n, ri = R * o.inner / 100, t0 = (o.turn - 90) * Math.PI / 180, pts = [];
        for (let i = 0; i < 2 * n; i++) { const r = i % 2 ? ri : R - w, a = t0 + i * Math.PI / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        const pp = o.inner >= 99 ? pts.filter((_, i) => i % 2 === 0) : pts;
        const d = o.round > 0 ? roundPoly(pp, o.round / 100) : poly(pp, true); b += shape(d, gw, g.fill); break; }
      case 'rosette': { for (let L = o.layers; L >= 1; L--) { const rr = R * L / o.layers - w, n = o.n, wd = Math.PI / n * o.wide / 100, off = (L % 2 ? 0 : Math.PI / n);
          for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + off + i * 2 * Math.PI / n, tip = [cx + rr * Math.cos(a), cy + rr * Math.sin(a)], k = 0.55 + 0.4 * (1 - o.point / 100);
            const s1 = [cx + rr * k * Math.cos(a - wd), cy + rr * k * Math.sin(a - wd)], s2 = [cx + rr * k * Math.cos(a + wd), cy + rr * k * Math.sin(a + wd)], bl = o.point / 100;
            const t1 = [tip[0] + (s1[0] - tip[0]) * (1 - bl) * 0.5, tip[1] + (s1[1] - tip[1]) * (1 - bl) * 0.5], t2 = [tip[0] + (s2[0] - tip[0]) * (1 - bl) * 0.5, tip[1] + (s2[1] - tip[1]) * (1 - bl) * 0.5];
            const d = `M${P(cx, cy)}C${P(s1[0], s1[1])} ${P(t1[0], t1[1])} ${P(tip[0], tip[1])}C${P(t2[0], t2[1])} ${P(s2[0], s2[1])} ${P(cx, cy)}Z`;
            b += g.fill ? `<path d="${d}" fill="${g.col}" fill-opacity="${r2(0.45 + 0.55 * L / o.layers)}" stroke="#fff" stroke-width="${r2(w * 0.4)}"/>` : line(d, w, g.col); } }
        b += shape(circ(cx, cy, R * 0.12), gw, true); break; }
      case 'rose': { const n = o.n, d = o.d, k = n / d, turns = (n * d) % 2 ? d : 2 * d, N = Math.min(1600, 90 * turns), pts = [];
        for (let i = 0; i < N; i++) { const t = i / N * Math.PI * turns, r = (R - w) * Math.cos(k * t); pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
        b += line(smoothLoop(pts), w, g.col); break; }
      case 'spiro': { const Rb = o.big, rs = Math.min(o.small, Rb - 1), hole = rs * o.hole / 100, laps = rs / gcd(Rb, rs), N = Math.min(3000, Math.round(160 * laps)), sc = (R - w) / (Rb - rs + hole), pts = [];
        for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI * laps; pts.push([cx + sc * ((Rb - rs) * Math.cos(t) + hole * Math.cos((Rb - rs) / rs * t)), cy + sc * ((Rb - rs) * Math.sin(t) - hole * Math.sin((Rb - rs) / rs * t))]); }
        b += line(smoothLoop(pts), w, g.col); break; }
      case 'snow': { const r = rnd(o.seed * 7919), arm = []; const L = R - w, br = o.br, ang = o.ang * Math.PI / 180;
        arm.push(`M0 0L${r2(L)} 0`); for (let j = 1; j <= br; j++) { const at = L * (0.25 + 0.65 * j / (br + 1)) * (0.92 + 0.16 * r()), len = (L - at) * (0.45 + 0.4 * r()); arm.push(`M${r2(at)} 0l${r2(len * Math.cos(ang))} ${r2(len * Math.sin(ang))}M${r2(at)} 0l${r2(len * Math.cos(ang))} ${r2(-len * Math.sin(ang))}`); }
        const d = arm.join(''); for (let i = 0; i < o.n; i++) b += `<path transform="translate(${cx} ${cy}) rotate(${r2(-90 + i * 360 / o.n)})" d="${d}" fill="none" stroke="${g.col}" stroke-width="${r2(w)}" stroke-linecap="round"/>`;
        b += shape(circ(cx, cy, w * 1.4), gw, true); break; }
      case 'radial': { const src = srcOf(g), n = o.n, rr = (R - w) * o.rad / 100, sz = R * o.size / 100;
        if (o.mid === 2) b += line(circ(cx, cy, Math.max(w, rr)), w * 0.7, g.col);
        for (let i = 0; i < n; i++) { const a = -90 + i * 360 / n, t = a * Math.PI / 180; b += placeArt(src, cx + rr * Math.cos(t), cy + rr * Math.sin(t), sz, a + 90 + o.face, o.alt === 1 && i % 2 === 1); }
        if (o.mid === 1) b += placeArt(src, cx, cy, sz * 0.9, o.face); break; }
      case 'medallion': { for (let i = 0; i < o.rings; i++) b += line(circ(cx, cy, R - w - i * (R * 0.16)), w * (i ? 0.7 : 1), g.col);
        const rb = R - w - o.rings * R * 0.16 + R * 0.06; if (o.beads) { const br = Math.min(R * 0.05, Math.PI * rb / o.beads * 0.6); for (let i = 0; i < o.beads; i++) { const a = i * 2 * Math.PI / o.beads; b += solid(circ(cx + rb * Math.cos(a), cy + rb * Math.sin(a), br), g.col); } }
        if (o.n >= 3) { const rs = rb - R * 0.12, pts = []; for (let i = 0; i < 2 * o.n; i++) { const r = i % 2 ? rs * 0.45 : rs, a = -Math.PI / 2 + i * Math.PI / o.n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } b += shape(poly(pts, true), gw, g.fill); } break; }
    }
    return b;
  }
  const circ = (x, y, r) => `M${P(x - r, y)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-2 * r)} 0Z`;
  // a polygon with its corners rounded (k 0…1 of the shorter neighbouring side)
  function roundPoly(pts, k) { const n = pts.length; let d = ''; for (let i = 0; i < n; i++) { const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const t = k * 0.5, p1 = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t], p2 = [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t];
      d += (i ? 'L' : 'M') + P(p1[0], p1[1]) + 'Q' + P(b[0], b[1]) + ' ' + P(p2[0], p2[1]); } return d + 'Z'; }

  // ------------------------------------------------------------------ corners (100 × 100, top-left; legs leave at the right and the bottom)
  function corner(g) {
    const o = vals('corner', 'match', g.v), sg = g.seg || { fam: 'rules', v: {} }, so = vals('seg', sg.fam, sg.v), c = g.col, w = so.w;
    // the rails of the strip it belongs to (same heights, so they meet the strip’s rails)
    const ys = []; if (so.rails) { ys.push(so.ri, UH - so.ri); if (so.rails >= 2) ys.push(so.ri + so.w * 1.8, UH - so.ri - so.w * 1.8); }
    ys.push(...endsOf(sg.fam, so));   // where the pattern’s own lines leave the strip: they turn the corner too
    for (let i = ys.length - 1; i >= 0; i--) if (ys.findIndex((y) => Math.abs(y - ys[i]) < 0.5) < i) ys.splice(i, 1);
    let b = ''; const S = UH;   // the corner square is one band wide
    const d0 = ys.length ? Math.min(...ys) : 0, K = d0 + (S - d0) * o.bsize / 100;   // one centre (K, K) for every line: they stay parallel round the bend
    ys.forEach((d) => { const r = Math.max(0, K - d);   // this line’s bend size (0: a square turn)
      const wl = w * (sg.fam === 'rules' && Math.abs(d - UH / 2) < 1 ? 0.7 * (1 + so.thick) : 0.8);
      let p; if (!r || !o.bend) p = `M${P(d, S)}V${r2(d)}H${S}`;
      else if (o.bend === 1) p = `M${P(d, S)}V${r2(d + r)}A${r2(r)} ${r2(r)} 0 0 1 ${P(d + r, d)}H${S}`;
      else if (o.bend === 2) p = `M${P(d, S)}V${r2(d + r)}L${P(d + r, d)}H${S}`;
      else { const R = K - d0, t = d - d0;   // the outer line’s two steps, moved in by t (an offset staircase: every line parallel)
        p = t < R * 0.45 && d0 + R + t <= S - w ? `M${P(d, S)}V${r2(d0 + R + t)}H${r2(d0 + R / 2 + t)}V${r2(d0 + R / 2 + t)}H${r2(d0 + R + t)}V${r2(d)}H${S}` : `M${P(d, S)}V${r2(d)}H${S}`; }
      b += line(p, wl, c); });
    // the strip’s middle pattern stops short of the bend: an ornament sits there
    const os = S * o.osize / 100;
    if (o.orn === 4) b += placeArt(srcOf(g), S / 2, S / 2, os, o.oturn + 45 - 45);
    else if (o.orn === 1 && g.dz) b += design({ ...g.dz, col: c, fill: g.dz.fill }, os / 2, S / 2, S / 2);
    else if (o.orn === 2) b += solid(circ(S / 2, S / 2, os / 4), c);
    else if (o.orn === 3 || !b) b += solid(poly([[S / 2, S / 2 - os / 2.4], [S / 2 + os / 2.4, S / 2], [S / 2, S / 2 + os / 2.4], [S / 2 - os / 2.4, S / 2]], true), c);
    return b;
  }

  // ------------------------------------------------------------------ DECORATIONS (200 × 200): holiday and accent art from geometry,
  // in colour (each its own palette, with an optional darker outline), black and white (white fills, black lines: prints and
  // colours in) or one ink (one colour, white gaps). Snowflake, Christmas tree, wreath, bauble, candy cane, star, bell, holly, gift.
  const DECO_PAL = {
    snow: { main: '#2f7fc1', light: '#d6ecfb' }, tree: { main: '#1f7a3a', trunk: '#7a4a24', star: '#f2b705', ball: ['#d62828', '#f2b705', '#2a6fdb', '#e86fb0'], garland: '#e8b923' },
    wreath: { main: '#2d7d46', dark: '#1b5530', berry: '#c1121f', bow: '#c1121f' }, bauble: { main: '#c1121f', band: '#f2c14e', cap: '#b8902f' },
    cane: { main: '#ffffff', stripe: '#d62828', stripe2: '#2f9e44' }, star: { main: '#f2b705', dark: '#c98a00' },
    bell: { main: '#e0a526', dark: '#a86f0c', bow: '#c1121f', leaf: '#2d7d46', berry: '#c1121f' }, holly: { main: '#2d7d46', dark: '#1b5530', berry: '#c1121f' }, gift: { main: '#2a6fdb', ribbon: '#f2b705' },
  };
  // ---- shape plugins: a shape = construction geometry (base, hidden) + parts drawn bottom → top (stem, leaves, petals, centre…).
  // ABD_geo.addShape(id, { l, tip, s:[sliders], pal:{part:colour|[colours]|null}, mainPart, base(o, x), parts:[{ id, l, tip, draw(x, colour) }] })
  const SHAPES = {};
  // an integer hash of the seed (two multiply-xorshift rounds): nearby seeds land far apart, so a shape’s first choices do not repeat every few seeds
  const scramble = (n) => { let h = (Math.abs(Math.round(n)) % 4294967296) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) % 2147483646 + 1; };
  const colFor = (SH, g, id) => (g.pc || {})[id] || (id === SH.mainPart && g.colSet ? g.col : null) || SH.pal[id] || (g.colSet ? g.col : SH.pal[SH.mainPart]) || '#1d2330';
  const partOff = (g, p) => (g.off && p.id in g.off ? !!g.off[p.id] : !!p.off);   // a part can start hidden (off: true) until ticked
  // your own slider ranges (the Maths window): { family or plugin key: { slider: [min, normal, max] } }, kept in this browser
  const RANGES = (() => { try { return JSON.parse(localStorage.getItem('abdcraft-ranges')) || {}; } catch (e) { return {}; } })();
  function setRange(fam, key, mmm) { const S = FAM.deco[fam], def = SHAPES[fam]; if (!S) return; const k = (def && def.rangesKey) || fam, q = S.s.find((x) => x[0] === key); if (!q) return;
    if (mmm) { [q[2], q[3], q[4]] = mmm; (RANGES[k] = RANGES[k] || {})[key] = mmm; } else if (RANGES[k]) delete RANGES[k][key];
    try { localStorage.setItem('abdcraft-ranges', JSON.stringify(RANGES)); } catch (e) { /* private mode */ } }
  function addShape(id, def) { SHAPES[id] = def; const s = [...def.s];
    if (!s.some((q) => q[0] === 'wild')) s.push(['wild', 'Randomness', 0, 15, 100, 'How much each part varies (size, angle, place): 0 = all even']);
    if (!s.some((q) => q[0] === 'seed')) s.push(['seed', 'Mix', 1, 7, 99, 'Another random variety (the same Mix always gives the same one)', 1]);
    FAM.deco[id] = { l: def.l, tip: def.tip, s, grp: def.grp, pic: def.pic };
    const ov = RANGES[id] || (def.rangesKey && RANGES[def.rangesKey]); if (ov) s.forEach((q) => { if (ov[q[0]]) [q[2], q[3], q[4]] = ov[q[0]]; }); DECO_PAL[id] = { main: [].concat(def.pal[def.mainPart] || '#1d2330')[0] }; }
  const dk = (c, k = 0.58) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return '#333'; const n = parseInt(m[1], 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x * k).toString(16).padStart(2, '0')).join(''); };
  const hh = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const rp = (x, y, w, h) => `M${P(x, y)}h${r2(w)}v${r2(h)}h${r2(-w)}Z`;
  const starPts = (cx, cy, R, ri, n, t0 = -Math.PI / 2) => { const p = []; for (let i = 0; i < 2 * n; i++) { const r = i % 2 ? ri : R, a = t0 + i * Math.PI / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  // a holly leaf along +x: spiky edge (concave scallops between the points), length L, half width Wd, k spikes a side
  function hollyLeaf(L, Wd, k) { const wf = (t) => Wd * Math.pow(Math.sin(Math.PI * t), 0.8), q = []; for (let i = 0; i <= k; i++) { const t = i / k; q.push([L * t, i === 0 || i === k ? 0 : -wf(t)]); }
    const half = (sg) => q.slice(1).map((b, i) => { const a = q[i]; return `Q${P((a[0] + b[0]) / 2, sg * (a[1] + b[1]) / 2 * 0.35)} ${P(b[0], sg * b[1])}`; }).join('');
    const back = q.slice(0, -1).reverse().map((b, i) => { const a = q[q.length - 1 - i]; return `Q${P((a[0] + b[0]) / 2, -(a[1] + b[1]) / 2 * 0.35)} ${P(b[0], -b[1])}`; }).join('');
    return `M0 0${half(1)}${back}Z`; }
  const bowSvg = (F, x, y, s, c) => F(`M${P(x, y)}C${P(x - s * 1.1, y - s * 0.9)} ${P(x - s * 1.6, y + s * 0.1)} ${P(x - s * 1.1, y + s * 0.45)}C${P(x - s * 0.7, y + s * 0.75)} ${P(x - s * 0.25, y + s * 0.25)} ${P(x, y)}Z`, c)
    + F(`M${P(x, y)}C${P(x + s * 1.1, y - s * 0.9)} ${P(x + s * 1.6, y + s * 0.1)} ${P(x + s * 1.1, y + s * 0.45)}C${P(x + s * 0.7, y + s * 0.75)} ${P(x + s * 0.25, y + s * 0.25)} ${P(x, y)}Z`, c)
    + F(`M${P(x - s * 0.1, y)}L${P(x - s * 0.6, y + s * 1.5)}L${P(x - s * 0.3, y + s * 1.35)}L${P(x - s * 0.15, y + s * 1.6)}Z`, c) + F(`M${P(x + s * 0.1, y)}L${P(x + s * 0.6, y + s * 1.5)}L${P(x + s * 0.3, y + s * 1.35)}L${P(x + s * 0.15, y + s * 1.6)}Z`, c) + F(circ(x, y, s * 0.28), c);
  // light on a shape: a soft bump from its own outline, lit from the top left (diffuse shading + a specular highlight), in its own colours
  const lightDefs = (u, look) => { const real = look === 'real', k = real ? [0.55, 0.62, 1.1, 26, 3.2] : [0.45, 0.68, 0.75, 30, 2.4];
    return `<defs><filter id="${u}L" filterUnits="userSpaceOnUse" x="-30" y="-30" width="260" height="260" color-interpolation-filters="sRGB">`
      + `<feGaussianBlur in="SourceAlpha" stdDeviation="${k[4]}" result="b"/>`
      + `<feDiffuseLighting in="b" surfaceScale="${real ? 4 : 3}" diffuseConstant="1" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="${real ? 48 : 55}"/></feDiffuseLighting>`
      + `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="${k[0]}" k2="${k[1]}" result="sh"/>`
      + `<feSpecularLighting in="b" surfaceScale="${real ? 4 : 3}" specularConstant="${k[2]}" specularExponent="${k[3]}" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="${real ? 42 : 50}"/></feSpecularLighting>`
      + `<feComposite in="s" in2="SourceAlpha" operator="in" result="hl"/><feComposite in="sh" in2="hl" operator="arithmetic" k2="1" k3="${real ? 0.75 : 0.55}" result="o"/>`
      + `<feComposite in="o" in2="SourceAlpha" operator="in"/></filter>`
      + (real ? `<filter id="${u}S" filterUnits="userSpaceOnUse" x="-30" y="-30" width="260" height="260"><feDropShadow dx="2.5" dy="3.5" stdDeviation="3" flood-color="#000" flood-opacity=".32"/></filter>` : '') + '</defs>'; };
  function deco(g) {
    const o = vals('deco', g.fam, g.v), pal = DECO_PAL[g.fam] || { main: '#1d2330' }, mode = g.mode || 'colour', w = o.w, eg = o.edge, ink = g.col || '#1d2330', main = g.colSet ? g.col : pal.main, look = mode === 'colour' ? g.look || 'shaded' : 'flat', so = (x) => JSON.stringify(Object.entries(x || {}).sort()), uid = 'dk' + hh(g.fam + so(g.v) + (g.seed || '') + mode + main + look + so(g.pc) + so(g.off));   // sorted: the same recipe, the same drawing byte for byte
    const inkW = r2(Math.max(0.6, w * (look === 'shaded' ? 0.5 : 0.6))), inked = look === 'inked' || look === 'shaded';
    const F = (d, c, x = '') => (mode === 'bw' ? `<path d="${d}" fill="#fff" stroke="#111" stroke-width="${r2(w)}" stroke-linejoin="round"${x}/>` : mode === 'one' ? `<path d="${d}" fill="${ink}" stroke="#fff" stroke-width="${r2(Math.max(1, w * 0.7))}" stroke-linejoin="round"${x}/>`
      : `<path d="${d}" fill="${c}"${inked && c !== 'none' ? ` stroke="${dk(dk(dk(c)))}" stroke-width="${inkW}" stroke-linejoin="round"` : eg > 0.05 ? ` stroke="${dk(c)}" stroke-width="${r2(eg)}" stroke-linejoin="round"` : ''}${x}/>`);
    const L = (d, c, lw) => `<path d="${d}" fill="none" stroke="${mode === 'bw' ? '#111' : mode === 'one' ? ink : c}" stroke-width="${r2(lw == null ? w : lw)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    // details on top of a shape: in one ink they are white (ink on ink would not show)
    const L2 = (d, c, lw) => (mode === 'one' ? `<path d="${d}" fill="none" stroke="#fff" stroke-width="${r2(lw == null ? w : lw)}" stroke-linecap="round" stroke-linejoin="round"/>` : L(d, c, lw)), F2 = (d, c) => (mode === 'one' ? `<path d="${d}" fill="#fff"/>` : F(d, c));
    const D = (x, y, r, c) => F(circ(x, y, r), c), shine = (d) => (mode === 'colour' ? `<path d="${d}" fill="#fff" fill-opacity=".5"/>` : '');
    let b = '';
    const SH = SHAPES[g.fam];
    if (SH) { const seed = ((g.seed || 0) * 100 + (o.seed || 1)) * 7919,   // g.seed: a batch’s seed number (any size), o.seed: the Mix slider on top of it
       x = { o, w, mode, look, F, L, L2, F2, D, shine, lib: LIB, pos: g.v || {}, userCol: (id) => !!((g.pc || {})[id] || (id === SH.mainPart && g.colSet)) };
      // a colour you picked wins; then a colourway the shape chose (base may return geo.pal); then the shape’s own
      x.colOf = (id) => (g.pc || {})[id] || (id === SH.mainPart && g.colSet ? g.col : null) || (x.geo && x.geo.pal && x.geo.pal[id]) || colFor(SH, g, id);
      // g.trace (an array): every random number drawn and every choice made is written into it (the Maths window shows them)
      const T = Array.isArray(g.trace) ? g.trace : null, tr = (r, where) => (T ? () => { const v = r(); if (T.length < 4000) T.push({ t: 'r', where, v }); return v; } : r);
      x.note = T ? (name, val, why) => T.push({ t: 'c', name, val, why }) : () => {};
      if (T) T.push({ t: 'seed', batch: g.seed || 0, mix: o.seed || 1, seed, s0: (Math.abs(Math.round(seed)) % 2147483646) + 1 });
      x.r = tr(rnd(seed), 'base'); x.rs = tr(rnd(scramble(seed)), 'scrambled'); x.j = (k = 1) => (x.r() * 2 - 1) * (o.wild || 0) / 100 * k; x.uid = uid; x.geo = SH.base ? SH.base(o, x) : {};
      const lit = look === 'shaded' || look === 'real' ? ` filter="url(#${uid}L)"` : '';
      SH.parts.forEach((p, i) => { if (partOff(g, p) || (p.colourOnly && mode !== 'colour')) { if (T) T.push({ t: 'part', id: p.id, l: p.l, off: true }); return; } x.r = tr(rnd(seed + 101 * (i + 1)), p.id); x.uid = uid + p.id; const s = p.draw(x, x.colOf(p.id)); if (T) T.push({ t: 'part', id: p.id, l: p.l, seed: seed + 101 * (i + 1), bytes: (s || '').length, colour: x.colOf(p.id) }); if (s) b += `<g data-part="${p.id}"${p.colourOnly ? '' : lit}>${s}</g>`; });
      return lit ? lightDefs(uid, look) + (look === 'real' ? `<g filter="url(#${uid}S)">${b}</g>` : b) : b; }
    switch (g.fam) {
      case 'bauble': { const R = o.size, cx = 100, cy = 112, ball = circ(cx, cy, R); let pat = '';
        for (let i = 0; i < o.bands; i++) { const y = cy - R + 2 * R * (i + 1) / (o.bands + 1), h = R * 0.13;
          if (o.pat === 0) pat += F2(rp(cx - R, y - h / 2, 2 * R, h), pal.band);
          else if (o.pat === 1) { const pts = []; for (let x = cx - R, s = 0; x <= cx + R + 1; x += R / 5, s++) pts.push([x, y + (s % 2 ? h : -h) * 0.6]); pat += L2(poly(pts), pal.band, h * 0.45); }
          else if (o.pat === 2) { for (let x = cx - R + R / 6; x < cx + R; x += R / 3.2) pat += F2(circ(x, y, h * 0.42), pal.band); }
          else { for (let x = cx - R + R / 5; x < cx + R; x += R / 2.4) pat += F2(poly(starPts(x, y, h * 0.9, h * 0.4, 5), true), pal.band); } }
        b += F(ball, main) + `<clipPath id="${uid}"><path d="${ball}"/></clipPath><g clip-path="url(#${uid})">${pat}</g>`;
        if (mode !== 'one') b += `<path d="${ball}" fill="none" stroke="${mode === 'bw' ? '#111' : dk(main)}" stroke-width="${r2(mode === 'bw' ? w : Math.max(eg, 0.01))}"/>`;
        if (o.shine) b += shine(`M${P(cx - R * 0.62, cy - R * 0.1)}A${r2(R * 0.62)} ${r2(R * 0.62)} 0 0 1 ${P(cx - R * 0.05, cy - R * 0.68)}A${r2(R * 0.5)} ${r2(R * 0.5)} 0 0 0 ${P(cx - R * 0.62, cy - R * 0.1)}Z`);
        if (o.cap >= 1) { b += F(rp(cx - R * 0.2, cy - R - 12, R * 0.4, 14), pal.cap); b += L2(`M${P(cx - R * 0.12, cy - R - 10)}v10M${P(cx, cy - R - 10)}v10M${P(cx + R * 0.12, cy - R - 10)}v10`, dk(pal.cap), w * 0.5); }
        if (o.cap >= 2) b += L(circ(cx, cy - R - 19, 6), pal.cap, w * 1.1);
        break; }
      case 'cane': { const T = o.thick, Rh = o.hook, xs = 100 + Rh * 0.9, cl = `M${P(xs, 188)}V70A${r2(Rh)} ${r2(Rh)} 0 0 0 ${P(xs - 2 * Rh, 70)}v${r2(Rh * 0.55)}`, N = o.stripes, per = 220 / N, sw = per * 0.42, tn = Math.tan(o.slant * Math.PI / 180);
        const tube = (c, lw) => `<path d="${cl}" fill="none" stroke="${c}" stroke-width="${r2(lw)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        let st = ''; for (let k = -N; k < 2 * N; k++) { const y0 = k * per, c = o.two && k % 2 ? pal.stripe2 : pal.stripe, ww = o.two && k % 2 ? sw * 0.5 : sw;
          const d = poly([[-10, y0], [210, y0 - 220 * tn], [210, y0 - 220 * tn + ww], [-10, y0 + ww]], true); st += mode === 'one' ? `<path d="${d}" fill="#fff"/>` : F(d, c); }
        const base = mode === 'bw' ? tube('#111', T + 2 * w) + tube('#fff', T) : mode === 'one' ? tube(ink, T) : (eg > 0.05 ? tube(dk('#bbbbbb'), T + 2 * eg) : '') + tube(main, T);
        b += `<g transform="rotate(${r2(o.tilt)} 100 110)">${base}<mask id="${uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">${tube('#fff', mode === 'bw' ? T - w : T)}</mask><g mask="url(#${uid})">${st}</g>${mode === 'colour' && o.shine ? `<path d="${cl}" transform="translate(${r2(-T * 0.22)} 0)" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${r2(T * 0.16)}" stroke-linecap="round"/>` : ''}</g>`;
        break; }
      case 'star': { const n = o.n, R = 78, ri = R * o.inner / 100, pts = starPts(100, 104, R, ri, n);
        if (o.rays === 2 && mode === 'colour') b += `<circle cx="100" cy="104" r="${R * 1.08}" fill="${main}" fill-opacity=".16"/>`;
        if (o.rays >= 1) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / n; b += L(`M${P(100 + ri * 1.15 * Math.cos(a), 104 + ri * 1.15 * Math.sin(a))}L${P(100 + R * 1.02 * Math.cos(a), 104 + R * 1.02 * Math.sin(a))}`, pal.dark, w * 0.8); }
        if (o.facets) for (let i = 0; i < n; i++) { const tp = pts[2 * i], l = pts[(2 * i - 1 + 2 * n) % (2 * n)], rr = pts[2 * i + 1]; b += F(poly([[100, 104], l, tp], true), main) + F(poly([[100, 104], tp, rr], true), mode === 'colour' ? pal.dark : main); }
        else b += F(o.round > 0 ? roundPoly(pts, o.round / 100) : poly(pts, true), main);
        break; }
      case 'bell': { const fl = o.flare / 100, by = 150, bw = 44 + fl * 30, top = 36, hwAt = (y) => 30 + (bw - 30) * Math.pow(Math.max(0, (y - top - 46) / (by - top - 46)), 1.6);
        b += F(`M${P(100, top)}C${P(127, top)} ${P(130, top + 22)} ${P(130, top + 46)}C${P(130, by - 30)} ${P(100 + bw - 6, by - 12)} ${P(100 + bw, by)}L${P(100 - bw, by)}C${P(100 - bw + 6, by - 12)} ${P(70, by - 30)} ${P(70, top + 46)}C${P(70, top + 22)} ${P(73, top)} ${P(100, top)}Z`, main);
        for (let i = 0; i < o.bands; i++) { const y = top + 56 + (by - top - 66) * (i + 1) / (o.bands + 1); b += L2(`M${P(100 - hwAt(y) + 2, y)}H${r2(100 + hwAt(y) - 2)}`, pal.dark, w * 0.9); }
        b += F(roundPoly([[100 - bw - 4, by - 2], [100 + bw + 4, by - 2], [100 + bw + 4, by + 8], [100 - bw - 4, by + 8]], 0.5), pal.dark);
        if (o.clapper) b += D(100, by + 16, 9, pal.dark);
        b += shine(`M${P(84, top + 14)}C${P(76, top + 30)} ${P(76, top + 60)} ${P(80, top + 84)}L${P(86, top + 84)}C${P(84, top + 60)} ${P(84, top + 32)} ${P(90, top + 14)}Z`);
        if (o.holly) { const lf = hollyLeaf(34, 10, 4); b += `<g transform="translate(100 ${top + 2}) rotate(200)">${F(lf, pal.leaf)}</g><g transform="translate(100 ${top + 2}) rotate(-20)">${F(lf, pal.leaf)}</g>` + D(96, top - 2, 4.5, pal.berry) + D(104, top - 3, 4.5, pal.berry) + D(100, top + 4, 4.5, pal.berry); }
        if (o.bow) b += bowSvg(F, 100, top - 2, 14, pal.bow);
        break; }
      case 'holly': { const n = o.n, Ll = o.len * 1.15, lf = hollyLeaf(Ll, Ll * 0.3, o.spikes), cy = 112;
        for (let i = 0; i < n; i++) { const a = -90 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * o.spread) + (n === 1 ? 0 : 0); b += `<g transform="translate(100 ${cy}) rotate(${r2(a)})">${F(lf, i % 2 ? pal.dark : main)}${L2(`M4 0L${r2(Ll * 0.9)} 0`, mode === 'colour' ? dk(main, 0.5) : '#111', w * 0.55)}</g>`; }
        for (let j = 0; j < o.berries; j++) { const a = j * 2 * Math.PI / Math.max(1, o.berries) + 0.4, rr = o.berries > 1 ? 9 : 0, x = 100 + rr * Math.cos(a), y = cy + 6 + rr * Math.sin(a); b += D(x, y, 8, pal.berry) + shine(circ(x - 2.4, y - 2.4, 2)); }
        break; }
      case 'gift': { const wd = 120 * o.wide / 100, ht = 100 * o.tall / 100, x0 = 100 - wd / 2, y0 = 182 - ht, rw = Math.max(6, wd * 0.11);
        b += F(rp(x0, y0, wd, ht), main);
        if (o.ribbon >= 1) b += F(rp(100 - rw / 2, y0, rw, ht), pal.ribbon); if (o.ribbon >= 2) b += F(rp(x0, y0 + ht / 2 - rw / 2, wd, rw), pal.ribbon);
        if (o.lid) { b += F(rp(x0 - 6, y0 - 16, wd + 12, 18), mode === 'colour' ? dk(main, 0.85) : main); if (o.ribbon >= 1) b += F(rp(100 - rw / 2, y0 - 16, rw, 18), pal.ribbon); }
        const ky = y0 - (o.lid ? 16 : 0), s = 26; if (o.bow >= 1) { const n = o.bow + 1; for (let i = 0; i < n; i++) { const a = n === 1 ? 0 : -65 + 130 * i / (n - 1); b += `<g transform="translate(100 ${r2(ky)}) rotate(${r2(a)})">${F(`M0 0C${r2(-s * 0.7)} ${r2(-s * 0.15)} ${r2(-s * 0.6)} ${r2(-s)} 0 ${r2(-s)}C${r2(s * 0.6)} ${r2(-s)} ${r2(s * 0.7)} ${r2(-s * 0.15)} 0 0Z`, pal.ribbon)}</g>`; } b += D(100, ky, 6, pal.ribbon); }
        break; }
    }
    return b;
  }

  // ------------------------------------------------------------------ gen → art
  function make(g) {
    const a = g.kind === 'seg' ? { vb: [0, 0, UW, UH], body: strip(g) } : g.kind === 'corner' ? { vb: [0, 0, UH, UH], body: corner(g) } : g.kind === 'deco' ? { vb: [0, 0, 200, 200], body: deco(g) } : { vb: [0, 0, 200, 200], body: design(g) };
    const src = srcOf(g); a.css = ''; a.usesSrc = a.body.includes(src.body.slice(0, 60));
    if (a.usesSrc && src.css) a.body = `<style>${src.css}</style>` + a.body;   // the source art’s own styles travel inside it (one place, shown everywhere)
    return a;
  }
  const svgOf = (a, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}"${extra}>${a.body}</svg>`;

  // a little whole frame: strip on four sides, the corner at each bend, the centre piece in the middle
  function frameSvg(seg, cor, dz) {
    const W = 520, H = 360, bw = 38, k = bw / UH, cs = bw;   // band width on screen
    const tile = (len) => { const n = Math.max(1, Math.round(len / (UW * k))), ux = len / n; let s = ''; for (let i = 0; i < n; i++) s += `<g transform="translate(${r2(i * ux)} 0) scale(${r2(ux / UW)} ${r2(k)})">${seg.body}</g>`; return s; };
    const side = (len, t) => `<g transform="${t}">${tile(len)}</g>`;
    let s = side(W - 2 * cs, `translate(${cs} 0)`) + side(H - 2 * cs, `translate(${W} ${cs}) rotate(90)`) + side(W - 2 * cs, `translate(${W - cs} ${H}) rotate(180)`) + side(H - 2 * cs, `translate(0 ${H - cs}) rotate(270)`);
    const cg = `<g transform="scale(${r2(cs / UH)})">${cor.body}</g>`;
    s += `<g>${cg}</g><g transform="translate(${W} 0) rotate(90)">${cg}</g><g transform="translate(${W} ${H}) rotate(180)">${cg}</g><g transform="translate(0 ${H}) rotate(270)">${cg}</g>`;
    if (dz) { const d = 110; s += `<g transform="translate(${W / 2 - d / 2} ${H / 2 - d / 2}) scale(${d / 200})">${dz.body}</g>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${W + 12} ${H + 12}"><rect x="-6" y="-6" width="${W + 12}" height="${H + 12}" fill="#fff"/>${s}</svg>`;
  }

  // ------------------------------------------------------------------ remembered settings
  const KEY = 'abdcraft-geo';
  const mem = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const keep = (m) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* full */ } };
  const NICE = { seg: 'Strip', corner: 'Corner', design: 'Centre piece', deco: 'Decoration' };

  // ------------------------------------------------------------------ the window
  let W = null;
  function open(kind, gen, opts = {}) {   // opts.update(def): a saved piece being changed: “✓ Update it” puts the change back in its place
    if (W) close();
    const m = mem(), G = {   // the three pieces made together (they match: same colour, the corner uses the strip and the centre piece)
      seg: m.seg || { kind: 'seg', fam: 'wave', v: {}, col: '#4c1d95', fill: false },
      corner: m.corner || { kind: 'corner', fam: 'match', v: {}, col: '#4c1d95' },
      design: m.design || { kind: 'design', fam: 'rosette', v: {}, col: '#4c1d95', fill: true },
      deco: m.deco || { kind: 'deco', fam: 'tree', v: {}, col: '#1d2330', mode: 'colour' },
    };
    if (gen && G[gen.kind]) G[gen.kind] = JSON.parse(JSON.stringify(gen));
    SRC = (gen && gen.src) || m.src || LEAF;   // the one art the “from one art” shapes are made from
    let cur = (gen && gen.kind) || kind || m.at || 'seg', edited = null;   // edited: art changed by hand in the editor (the sliders start from the formula again)
    const st = E('style', {}, `.geo-bg{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9000;display:flex;align-items:center;justify-content:center}
      .geo{background:#fff;border-radius:10px;box-shadow:0 18px 50px rgba(0,0,0,.35);width:min(1080px,96vw);height:min(720px,94vh);display:flex;flex-direction:column;font:13px system-ui,sans-serif;color:#1f2937}
      .geo-h{display:flex;gap:6px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee;flex-wrap:wrap}.geo-b{flex:1;min-height:0;display:flex}
      .geo-l{width:320px;flex-shrink:0;overflow:auto;padding:10px 12px;border-right:1px solid #e3e6ee;display:flex;flex-direction:column;gap:7px}
      .geo-r{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto;background:#f6f7fb}
      .geo-tabs{display:flex;gap:2px;background:#eef0f6;border-radius:7px;padding:2px}.geo-tabs button{flex:1;border:0;background:none;padding:6px;border-radius:5px;cursor:pointer;font:600 12px system-ui}.geo-tabs button.on{background:#7c3aed;color:#fff}
      .geo-s{display:grid;grid-template-columns:82px 1fr 36px;gap:4px;align-items:center;font-size:12px;line-height:1.1;min-height:19px}.geo-s span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.geo-s input{width:100%;height:14px;margin:0}.geo-s b{font-weight:500;color:#6b7280;text-align:right;font-size:11.5px}
      .geo-fold{border:1px solid #e3e6ee;border-radius:6px;padding:2px 8px 5px}.geo-fold>summary{cursor:pointer;font:600 12px system-ui;color:#374151;padding:3px 0;user-select:none}.geo-fold:not([open]){padding-bottom:2px}
      .geo-fold label{font-size:12px;min-height:19px}.geo-fold input[type=color]{width:26px;height:16px;padding:0;border:1px solid #cbd2e1;border-radius:3px}.geo-fold input[type=checkbox]{margin:0}
      .geo-pv{background:#fff;border:1px solid #e3e6ee;border-radius:8px;display:flex;align-items:center;justify-content:center;padding:8px}.geo-pv svg{max-width:100%;max-height:100%}
      .geo-info{border-collapse:collapse;font-size:12px;width:100%}.geo-info th{text-align:left;color:#6b7280;font-weight:600;padding:3px 10px 3px 0;vertical-align:top;white-space:nowrap}.geo-info td{padding:3px 0;word-break:break-all}.geo-info code{font:11px Consolas,monospace;color:#5b21b6}
      .geo-ck{font-size:12px;color:#374151;margin:0;padding-left:16px}.geo-ck .ok::marker{content:'✓ ';color:#059669}.geo-ck .warn::marker{content:'! ';color:#d97706}
      .geo .btn{height:28px;padding:0 10px;border:1px solid #cbd2e1;border-radius:6px;background:#fff;cursor:pointer;font:13px system-ui}.geo .btn:hover{border-color:#7c3aed}.geo .pri{background:#7c3aed;color:#fff;border-color:#7c3aed}
      .geo select,.geo input[type=text]{height:28px;border:1px solid #cbd2e1;border-radius:6px;padding:0 6px;font:13px system-ui}.geo-tip{font-size:12px;color:#6b7280}`);
    const tabs = E('div', { class: 'geo-tabs', role: 'tablist' }), fam = E('select', { title: 'The kind of shape (each is made from a formula)' }), sliders = E('div', { style: 'display:flex;flex-direction:column;gap:1px' });
    const col = E('input', { type: 'color', title: 'Colour (the three pieces share it, so they match)' }), fill = E('label', { title: 'Filled shapes instead of outlines (where the shape allows it)', style: 'display:flex;gap:4px;align-items:center' }, E('input', { type: 'checkbox' }), 'Filled');
    const name = E('input', { type: 'text', title: 'Its name', style: 'flex:1' }), tip = E('div', { class: 'geo-tip' });
    // ONE ART: the item everything can be made from (strip: From one art; corner: Ornament 4; centre piece: From one art)
    const srcImg = E('img', { alt: '', style: 'width:42px;height:42px;object-fit:contain;background:#fff;border:1px solid #e3e6ee;border-radius:6px' }), srcName = E('span', { style: 'flex:1;font-size:12px' });
    const srcBtn = E('button', { class: 'btn', type: 'button', title: 'Pick the one art: a picture, a piece of one of your sets, or an SVG file', onclick: () => pickSrc() }, 'Change…');
    const allBtn = E('button', { class: 'btn', type: 'button', title: 'Make all three from the one art: the strip repeats it (linked by a line, wave, vine or beads: Connector), the corner carries it at the bend, the centre piece turns it round', onclick: () => {
      if (G.seg.fam !== 'motif') G.seg.v = { link: 34 }; G.seg.fam = 'motif'; if (G.design.fam !== 'radial') G.design.v = {}; G.corner.v = { ...(G.corner.v || {}), orn: 100 }; G.design.fam = 'radial'; edited = null; build(); say.textContent = 'All three are made from “' + (SRC.name || 'the art') + '” now: change any of them, then ＋ Add all three.'; } }, '✦ All from it');
    const srcRow = E('div', { title: 'The one art: the strip “From one art”, the corner’s Ornament 4 and the centre piece “From one art” are all made from it', style: 'display:flex;gap:6px;align-items:center;background:#f6f7fb;border:1px solid #e3e6ee;border-radius:8px;padding:5px' }, srcImg, E('div', { style: 'display:flex;flex-direction:column;flex:1' }, E('b', { style: 'font-size:11px;color:#6b7280' }, 'ONE ART'), srcName), E('div', { style: 'display:flex;flex-direction:column;gap:3px' }, srcBtn, allBtn));
    const showSrc = () => { srcImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(SRC.box || SRC.vb).join(' ')}">${SRC.css ? `<style>${SRC.css}</style>` : ''}${SRC.body}</svg>`); srcName.textContent = SRC.name || 'Art'; };
    async function setSrc(a) { let box = a.box && a.box.length === 4 ? a.box : null;
      if (!box) try { box = (await F().defaults({ kind: 'design', art: { vb: a.vb, css: a.css || '', body: a.body } })).box; } catch (e) { box = null; }   // its ink, not its empty canvas
      SRC = { name: String(a.name || 'Art').slice(0, 40), vb: a.vb, box: box || undefined, css: a.css || '', body: a.body }; edited = null; showSrc(); paint(); }
    function pickSrc() {
      const old = win.querySelector('.geo-pop'); if (old) { old.remove(); return; }
      const q = E('input', { type: 'search', placeholder: 'Search pictures and pieces', style: 'width:100%;height:28px;border:1px solid #cbd2e1;border-radius:6px;padding:0 6px' });
      const grid = E('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:5px;max-height:300px;overflow:auto;margin-top:6px' });
      const file = E('input', { type: 'file', accept: '.svg,image/svg+xml', style: 'display:none', onchange: async () => { const f = file.files[0]; if (!f) return; try { const a = F().svgToArt(await f.text(), 'src'); setSrc({ ...a, name: f.name.replace(/\.svg$/i, '') }); pop.remove(); } catch (e) { say.textContent = '✗ ' + e.message; } } });
      const pool = () => { const L = [];   // pieces of your sets first (drawn border art), then every drawing picture
        (ABD_packs.list() || []).forEach((x) => { const P = ABD_packs.get(x.id); (P && P.defs || []).forEach((d) => { if (d.art && d.art.body && !/<image\b/.test(d.art.body)) L.push({ name: d.name, group: P.name, art: { ...d.art, box: d.kind === 'seg' ? d.art.u : d.art.box } }); }); });
        Object.keys(ICONS).forEach((id) => { if (window.ABD_picEdit && ABD_picEdit.can(id)) L.push({ name: ICONS[id][0], group: 'Pictures', id }); }); return L; };
      const all = pool();
      const fill = () => { const t = q.value.trim().toLowerCase(), hits = all.filter((x) => !t || (x.name + ' ' + x.group).toLowerCase().includes(t)).slice(0, 120);
        grid.replaceChildren(...hits.map((x) => { const art = x.art || (() => { try { return F().svgToArt(ABD_picEdit.svgText(x.id), 'src'); } catch (e) { return null; } })(); if (!art) return '';
          const im = E('img', { alt: '', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${(art.box || art.vb).join(' ')}">${art.css ? `<style>${art.css}</style>` : ''}${art.body}</svg>`), style: 'width:100%;height:52px;object-fit:contain' });
          return E('button', { type: 'button', class: 'btn', title: `${x.name} (${x.group})`, style: 'height:auto;padding:4px;display:flex;flex-direction:column;align-items:center;gap:2px', onclick: () => { setSrc({ ...art, name: x.name }); pop.remove(); } }, im, E('span', { style: 'font-size:10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, x.name)); })); };
      q.oninput = fill;
      const pop = E('div', { class: 'geo-pop', style: 'position:absolute;left:12px;top:120px;width:340px;background:#fff;border:1px solid #cbd2e1;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:8px;z-index:5' },
        E('div', { style: 'display:flex;gap:6px;align-items:center;margin-bottom:6px' }, E('b', {}, 'Pick the one art'), E('span', { style: 'flex:1' }), E('button', { class: 'btn', type: 'button', title: 'An SVG file from this computer (pictures: bring them in with Import art first, they become SVG there)', onclick: () => file.click() }, 'SVG file…'), E('button', { class: 'btn', type: 'button', title: 'Back to the built-in leaf', onclick: () => { setSrc(LEAF); pop.remove(); } }, 'Leaf'), E('button', { class: 'btn', type: 'button', title: 'Close', onclick: () => pop.remove() }, '✕')),
        q, grid, file);
      win.style.position = 'relative'; win.append(pop); fill(); q.focus();
    }
    const big = E('div', { class: 'geo-pv', style: 'height:230px', title: 'The piece (a strip shows three repeats; the dashed lines are where one repeat ends)' }), small = E('div', { class: 'geo-pv', style: 'flex:1;min-height:200px', title: 'A whole little frame: the strip on four sides, the corner at each bend, the centre piece in the middle' });
    let pvTab = 'view', infoN = 0; const pvTabs = E('div', { role: 'tablist', style: 'display:flex;gap:4px;margin:-2px 0 -6px' }), pvB = (k, t) => E('button', { type: 'button', role: 'tab', class: 'btn', 'data-pv': k, title: t, style: 'padding:2px 10px;font-size:12px', onclick: () => { pvTab = k; paint(); } });
    const pvView = pvB('view', 'The decoration in each style, or a whole little frame for strips, corners and centre pieces'), pvInfo = pvB('info', 'What is on screen: its shape, seed and settings, its Recipe ID and Art ID (SHA-256) and its recipe code to make it again exactly'); pvInfo.textContent = 'ℹ Info'; pvTabs.append(pvView, pvInfo);
    async function infoOf() {   // the fingerprint of the piece on screen, the same as Kept and the sheets show
      const G2 = window.ABD_gen; if (!G2) return '<p>The Generate part is missing.</p>'; let gen, a;
      if (cur === 'deco') { gen = { kind: 'deco', ...JSON.parse(JSON.stringify(g())) }; delete gen.name; a = edited || make({ kind: 'deco', ...g() }); } else { const d = await defNow(); gen = d.art.gen; a = d.art; }
      if (edited) gen.edited = true; const k = G2.idsOf({ gen, css: a.css || '', body: a.body }), code = cur === 'deco' && !edited ? G2.codeOf(gen) : '';
      const sl = settingsOf(cur, gen.fam).map((s) => [s[1], (gen.v || {})[s[0]] || 0]), esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const row = (l, v, copy) => `<tr><th>${l}</th><td>${copy ? `<code>${esc(v)}</code> <button class="btn" data-copy="${esc(v)}" title="Copy it" style="padding:0 6px;font-size:11px">Copy</button>` : esc(v)}</td></tr>`;
      return `<table class="geo-info">${row('Shape', (FAM[cur][gen.fam] || {}).l || gen.fam)}${cur === 'deco' ? row('Seed', gen.seed ? gen.seed : 'none (Mix only)') + row('Look', gen.mode && gen.mode !== 'colour' ? { bw: 'Black and white', one: 'One ink' }[gen.mode] || gen.mode : 'Colour, ' + ({ flat: 'Flat', inked: 'Inked', shaded: 'Shaded', real: 'Realistic' }[gen.look || 'shaded'])) : ''}${edited ? row('Edited', 'by hand (the recipe makes the version before the hand edits)') : ''}
        ${row('Recipe ID', k.rid, 1)}${row('Art ID', k.aid, 1)}${code ? row('Recipe code', code, 1) : ''}${row('Settings', sl.filter(([, v]) => v).map(([l, v]) => `${l} ${v > 0 ? '+' : ''}${v}`).join(' · ') || 'all normal (0)')}</table>
        <p class="geo-tip">The Recipe ID says how it is made, the Art ID is this exact picture. The recipe code is the recipe itself: Generate › All kept… › Make again… draws it again exactly.</p>`; }
    const ck = E('ul', { class: 'geo-ck' }), say = E('span', { class: 'geo-tip', style: 'flex:1' });
    const tabB = {}; ['seg', 'corner', 'design', 'deco'].forEach((k) => { tabB[k] = E('button', { type: 'button', role: 'tab', title: { seg: 'A strip: one repeat unit, laid along the border', corner: 'The corner that matches the strip: its rails turned round the bend', design: 'A centre piece or accent (spots, the bend of a corner, the middle)', deco: 'Decorations: snowflakes, trees, wreaths, baubles, candy canes… in colour, black and white or one ink' }[k], onclick: () => { cur = k; edited = null; build(); } }, NICE[k]); tabs.append(tabB[k]); });
    const g = () => G[cur];
    // the shape's layers (top first, like the Layers panel): each on/off and its own colour
    const partsBox = E('div', { style: 'display:flex;flex-direction:column;gap:1px' });
    // a section that folds open and shut; which ones are open is kept in this browser
    const FOLD_KEY = 'abdcraft-geo-folds', folds = (() => { try { return JSON.parse(localStorage.getItem(FOLD_KEY)) || {}; } catch (e) { return {}; } })();
    function fold(id, label, body) { const d = E('details', { class: 'geo-fold', open: folds[id] !== false || null }, E('summary', { title: 'Click to fold or unfold ' + label.toLowerCase() }, label), body);
      d.addEventListener('toggle', () => { folds[id] = d.open; try { localStorage.setItem(FOLD_KEY, JSON.stringify(folds)); } catch (e) {} }); return d; }
    function partsUi() { const SH = cur === 'deco' && SHAPES[g().fam]; partsBox.style.display = SH ? 'flex' : 'none'; if (!SH) { partsBox.replaceChildren(); return; }
      const gg = g(), colourOn = (gg.mode || 'colour') === 'colour';
      const rows = SH.parts.slice().reverse().map((p) => { const on = E('input', { type: 'checkbox', title: 'Show or hide this layer' }); on.checked = !partOff(gg, p);
        on.onchange = () => { gg.off = { ...(gg.off || {}), [p.id]: !on.checked }; edited = null; paint(); };
        const c = E('input', { type: 'color', title: colourOn ? 'This layer’s colour' : 'Layer colours are used in Colour', style: 'width:28px;height:20px;padding:0;border:0;background:none' }); c.value = [].concat(colFor(SH, gg, p.id))[0]; c.disabled = !colourOn;
        c.oninput = () => { gg.pc = { ...(gg.pc || {}), [p.id]: c.value }; edited = null; paint(); };
        return E('label', { title: p.tip, style: 'display:flex;align-items:center;gap:6px;cursor:pointer' }, on, c, E('span', {}, p.l)); });
      const rs = E('button', { type: 'button', class: 'geo-mini', title: 'All layers back to the shape’s own colours, all shown', onclick: () => { delete gg.pc; delete gg.off; delete gg.colSet; edited = null; build(); } }, '↺');
      partsBox.replaceChildren(E('div', { style: 'display:flex;align-items:center;gap:6px;font-size:11.5px;color:#6b7280', title: 'The shape is stacked from these layers: the bottom one is drawn first' }, E('span', { style: 'flex:1' }, 'Top layer first'), rs), ...rows); }
    function build() {
      Object.entries(tabB).forEach(([k, b]) => { b.classList.toggle('on', k === cur); b.setAttribute('aria-selected', k === cur); });
      { const opt = ([k, f]) => E('option', { value: k, title: f.tip }, f.l), all = Object.entries(FAM[cur]), grps = [...new Set(all.map(([, f]) => f.grp).filter(Boolean))];   // the shapes first, then each group (Pictures: Holidays…)
        fam.replaceChildren(...all.filter(([, f]) => !f.grp).map(opt), ...grps.map((gr) => E('optgroup', { label: gr }, ...all.filter(([, f]) => f.grp === gr).map(opt)))); } fam.value = g().fam; fam.disabled = cur === 'corner' || null;
      col.value = cur === 'deco' && !g().colSet && g().mode !== 'one' ? (DECO_PAL[g().fam] || {}).main || '#1d2330' : g().col; fill.firstChild.checked = !!g().fill; fill.style.display = cur === 'corner' || cur === 'deco' ? 'none' : 'flex'; modeSel.style.display = cur === 'deco' ? '' : 'none'; modeSel.value = g().mode || 'colour'; lookSel.style.display = cur === 'deco' && (g().mode || 'colour') === 'colour' ? '' : 'none'; lookSel.value = g().look || 'shaded';
      col.title = cur === 'deco' ? (g().mode === 'one' ? 'The ink' : g().mode === 'bw' ? 'Not used in black and white' : 'Its main colour (the others are its own palette)') : 'The colour';
      name.value = g().name || autoName(); sliders.replaceChildren(...settingsOf(cur, g().fam).map(slider)); partsUi(); paint();
    }
    const autoName = () => (cur === 'corner' ? 'Corner for ' + FAM.seg[G.seg.fam].l.replace(/ \(.*/, '').toLowerCase() : FAM[cur][g().fam].l.replace(/ \(.*/, ''));
    function slider(s) {
      const [k, l, , , , t, int] = s, v = (g().v || {})[k] || 0, out = E('b', {}, fmt(valOf(s, v), int));
      const r = E('input', { type: 'range', min: -100, max: 100, step: 1, value: v, title: `${t}: 0 (the middle) = normal (${fmt(valOf(s, 0), int)}), − less, + more. Double-click: back to 0`,
        oninput: () => { g().v = { ...(g().v || {}), [k]: +r.value }; out.textContent = fmt(valOf(s, +r.value), int); edited = null; paint(); }, ondblclick: () => { r.value = 0; r.oninput(); } });
      return E('label', { class: 'geo-s', title: t }, E('span', {}, l), r, out);
    }
    const fmt = (x, int) => (int ? String(x) : String(Math.round(x * 10) / 10));
    fam.onchange = () => { if (cur === 'deco') keepGen(g()); g().fam = fam.value; g().v = {}; if (cur === 'deco') { delete g().colSet; delete g().pc; delete g().off; } edited = null; build(); };
    const lookSel = E('select', { title: 'Style in colour. Flat: plain colours. Inked: the black and white line art, coloured in. Shaded: inked, with light, shading and highlights. Realistic: light, highlights and a shadow, no ink lines', onchange: () => { g().look = lookSel.value; edited = null; build(); } },
      ...[['flat', 'Flat'], ['inked', 'Inked'], ['shaded', 'Shaded'], ['real', 'Realistic']].map(([v, l]) => E('option', { value: v }, l)));
    const modeSel = E('select', { title: 'Colour (its own palette), black and white (white fills, black lines: prints and colours in) or one ink (one colour with white gaps)', onchange: () => { g().mode = modeSel.value; edited = null; build(); } }, E('option', { value: 'colour' }, 'Colour'), E('option', { value: 'bw' }, 'Black and white'), E('option', { value: 'one' }, 'One ink'));
    col.oninput = () => { if (cur === 'deco') { G.deco.col = col.value; if (G.deco.mode !== 'one') G.deco.colSet = true; } else ['seg', 'corner', 'design'].forEach((k) => { G[k].col = col.value; }); edited = null; paint(); };
    fill.firstChild.onchange = () => { g().fill = fill.firstChild.checked; edited = null; paint(); };
    name.oninput = () => { g().name = name.value.slice(0, 40); };
    const surprise = E('button', { class: 'btn', type: 'button', title: 'A random shape of this kind (try again for another)', onclick: () => { const r = rnd(Date.now() % 100000); if (cur !== 'corner' && r() < 0.5) { const ks = Object.keys(FAM[cur]); g().fam = ks[Math.floor(r() * ks.length)]; }
      g().v = {}; settingsOf(cur, g().fam).forEach((s) => { if (!['w', 'ri'].includes(s[0])) g().v[s[0]] = Math.round((r() * 2 - 1) * 80); }); edited = null; build(); } }, '🎲 Surprise');
    const reset = E('button', { class: 'btn', type: 'button', title: 'Every slider back to 0 (normal)', onclick: () => { g().v = {}; edited = null; build(); } }, '↺ Normal');
    // TEN IDEAS: 10 shapes of this kind side by side to pick from. Click one to use it; ＋ Keep puts it in your set; ≈ More like this
    // makes 10 close to that one (the same family, the sliders nudged). Ten more: 10 new ones; ‹ Back: the 10 before
    let ideaHist = [], IDN = +(localStorage.getItem('abdcraft-ideas-n') || 10) || 10;   // how many ideas at once (chosen in the ideas window)
    const IDNS = [5, 10, 15, 20, 25, 50, 100, 200, 500, 1000];
    const SKIPV = ['w', 'ri'];
    function freshIdea(r, base) { if (cur === 'deco') {   // decorations: the same shape (a snowflake stays a snowflake): its own seeds, the settings around the ones on screen
        const near = base || g(), v = {}; settingsOf(cur, near.fam).forEach((s) => { const k = s[0], b = (near.v || {})[k] || 0; v[k] = SKIPV.includes(k) ? b : Math.max(-100, Math.min(100, Math.round(b + (r() * 2 - 1) * (base ? 25 : 45)))); });
        return { ...g(), ...near, v, seed: 1 + Math.floor(r() * 999999), name: '' }; }
      const fam0 = base ? base.fam : cur !== 'corner' && r() < 0.85 ? Object.keys(FAM[cur])[Math.floor(r() * Object.keys(FAM[cur]).length)] : g().fam, v = {};
      settingsOf(cur, fam0).forEach((s) => { const k = s[0], b = base ? (base.v || {})[k] || 0 : 0; if (SKIPV.includes(k)) { v[k] = base ? b : Math.round((r() * 2 - 1) * 35); return; } v[k] = Math.max(-100, Math.min(100, Math.round(base ? b + (r() * 2 - 1) * 32 : (r() * 2 - 1) * 85))); });
      return { ...g(), fam: fam0, v, fill: cur === 'corner' ? g().fill : base ? (r() < 0.12 ? !base.fill : !!base.fill) : r() < 0.3, name: '' }; }
    const ideaArt = (c) => make(cur === 'corner' ? { ...c, seg: G.seg, dz: G.design } : c);
    const ideaSvg = (a) => (cur === 'seg' ? `<svg viewBox="-3 -3 ${UW * 2 + 6} ${UH + 6}" style="width:100%;height:100%"><rect x="-3" y="-3" width="${UW * 2 + 6}" height="${UH + 6}" fill="#fff"/>${[0, 1].map((i) => `<g transform="translate(${i * UW} 0)">${a.body}</g>`).join('')}</svg>`
      : `<svg viewBox="${a.vb.map((x, i) => (i < 2 ? x - 4 : x + 8)).join(' ')}" style="width:100%;height:100%"><rect x="${a.vb[0] - 4}" y="${a.vb[1] - 4}" width="${a.vb[2] + 8}" height="${a.vb[3] + 8}" fill="#fff"/>${a.css ? `<style>${a.css}</style>` : ''}${a.body}</svg>`);
    function ideas(base) {
      const old = win.querySelector('.geo-ideas'); if (old) old.remove();
      const r = rnd(Date.now() % 2147483646), list = Array.from({ length: IDN }, (_, i) => (i === 0 && base ? JSON.parse(JSON.stringify(base)) : freshIdea(r, base)));
      if (base) list.base = true; ideaHist.push(list); show(list); }
    const ideaItems = (list) => list.map((c, i) => { let a; try { a = ideaArt(c); } catch (e) { return null; } const nm = FAM[cur][c.fam] ? FAM[cur][c.fam].l.replace(/ \(.*/, '') : c.fam || 'idea'; return ABD_gen.itemOf(a, `${nm} ${i + 1}`, { kind: cur, ...JSON.parse(JSON.stringify(c)) }); }).filter(Boolean);
    function show(list) {
      const old = win.querySelector('.geo-ideas'); if (old) old.remove();
      const grid = E('div', { style: `display:grid;grid-template-columns:repeat(auto-fill,minmax(${cur === 'seg' ? 210 : 150}px,1fr));gap:8px;overflow:auto;flex:1;align-content:start;padding:2px` });
      list.forEach((c, i) => { let a; try { a = ideaArt(c); } catch (e) { return; }
        const nm = FAM[cur][c.fam] ? FAM[cur][c.fam].l.replace(/ \(.*/, '') : c.fam;
        const use = () => { G[cur] = JSON.parse(JSON.stringify(c)); edited = null; pop.remove(); build(); say.textContent = `Using idea ${i + 1} (${nm}): change it with the sliders, then ＋ Add to my set.`; };
        const keepIt = async (ev) => { ev.stopPropagation(); await toKept(c, ev.target); };
        grid.append(E('div', { class: 'geo-idea', title: `Idea ${i + 1}: ${nm}${i === 0 && list.base ? ' (the one you liked)' : ''}. Click: use it`, onclick: use, style: 'border:1px solid #e3e6ee;border-radius:8px;padding:5px;cursor:pointer;display:flex;flex-direction:column;gap:4px;background:#fff;content-visibility:auto;contain-intrinsic-size:auto 180px' },
          E('div', { style: `height:${cur === 'seg' ? 70 : 120}px;background:#fafbfc;border-radius:4px;overflow:hidden` }), E('div', { style: 'display:flex;gap:4px;align-items:center;font-size:11px;flex-wrap:wrap' }, E('span', { title: 'Its number here and its seed (the same seed with the same settings makes it again exactly)', style: 'flex:1 1 100%;color:#4b5366;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0' }, `${i + 1}${cur === 'deco' && c.seed ? ' · seed ' + c.seed : '. ' + nm}`),
            E('button', { class: 'btn', type: 'button', title: 'Add this one to the Kept list (Generate › All kept…): look at it there with the others, pick, make a sheet or a pack', style: 'padding:1px 6px;font-size:11px;white-space:nowrap', 'data-kp': i, onclick: keepIt }, '＋ Kept'),
            E('button', { class: 'btn', type: 'button', title: 'More like this one (as many as chosen above): the same family, the settings nudged a little', style: 'padding:1px 6px;font-size:11px;white-space:nowrap', onclick: (ev) => { ev.stopPropagation(); ideas(c); } }, '≈ Like this'))));
        { const s = ideaSvg(a).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ style="width:100%;height:100%"| style="height:100%"/, ' width="100%" height="100%"');   // a picture, drawn once: hundreds scroll smoothly
          grid.lastChild.firstChild.innerHTML = `<img alt="" decoding="async" loading="lazy" style="width:100%;height:100%;object-fit:contain;display:block" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}">`; } });
      const pop = E('div', { class: 'geo-pop geo-ideas', role: 'dialog', 'aria-label': 'Ideas', style: 'position:absolute;left:12px;right:12px;top:52px;bottom:12px;background:#f6f7fb;border:1px solid #cbd2e1;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:10px;z-index:5;display:flex;flex-direction:column;gap:8px' },
        E('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap' }, E('b', {}, `Ideas: ${cur === 'deco' ? (FAM.deco[g().fam] || {}).l || 'decoration' : NICE[cur].toLowerCase()}`), E('label', { title: 'How many ideas at once (also for More like this)', style: 'display:flex;gap:4px;align-items:center;font-size:12px' }, 'How many', E('select', { onchange: (e) => { IDN = +e.target.value; try { localStorage.setItem('abdcraft-ideas-n', IDN); } catch (er) { /* private mode */ } ideas(list.base ? list[0] : undefined); } }, ...IDNS.map((n) => E('option', { value: n, selected: n === IDN || null }, n)))),
          E('span', { class: 'geo-tip', style: 'flex:1 1 100%;order:9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', title: 'Click one to use it · ＋ Kept adds it to the Kept list · ≈ More like this makes more close to it' }, 'Click one to use it · ＋ Kept adds it to the Kept list · ≈ More like this makes more close to it'),
          window.ABD_gen && ABD_gen.fmtBoxes ? ABD_gen.fmtBoxes() : '',
          E('button', { class: 'btn', type: 'button', title: 'Look at a sheet of the ideas shown here, then save it (SVG and the formats ticked)', onclick: () => ABD_gen.makeSheet(ideaItems(list), 'Sheet of these ideas') }, '📄 Make sheet'),
          E('button', { class: 'btn', type: 'button', title: 'Save a sheet of the ideas shown here straight away: SVG (with every recipe inside it) and the formats ticked', onclick: async (ev) => { const b = ev.currentTarget; b.disabled = true; const d = await ABD_gen.saveSheet(ideaItems(list)); b.disabled = false; b.textContent = `✓ ${d.join(', ')}`; } }, '⬇ Save sheet'),
          E('button', { class: 'btn', type: 'button', title: 'Add every idea shown here to the Kept list', onclick: async (ev) => { for (const b of grid.querySelectorAll('[data-kp]')) if (!b.disabled) await toKept(list[+b.dataset.kp], b); ev.target.textContent = '✓ All kept'; } }, '＋ All to Kept'),
          E('button', { class: 'btn', type: 'button', title: 'The ideas before these', disabled: ideaHist.length < 2 || null, onclick: () => { ideaHist.pop(); show(ideaHist[ideaHist.length - 1]); } }, '‹ Back'),
          E('button', { class: 'btn', type: 'button', title: 'New ideas (as many as chosen)', onclick: () => ideas() }, '🎲 More ideas'),
          E('button', { class: 'btn', type: 'button', title: 'Close the ideas (what you have stays as it is)', onclick: () => pop.remove() }, 'Close')), grid);
      win.style.position = 'relative'; win.append(pop); }
    const tenB = E('button', { class: 'btn', type: 'button', title: 'Ideas of this kind side by side (choose how many in the window): pick one, add the ones you like to the Kept list, or ask for more like one', onclick: () => { ideaHist = []; ideas(); } }, '🎲 Ideas');
    // ＋ Kept: into the Kept list (Generate › All kept…) on purpose, even untouched, to look at, choose from and put on sheets
    async function toKept(c, btn) { if (!window.ABD_gen) { say.textContent = 'The Generate part is missing.'; return; }
      if (cur === 'deco') await ABD_gen.keep(JSON.parse(JSON.stringify({ ...c, kind: undefined })), true);
      else { const was = G[cur], wasE = edited, wn = name.value; if (c !== was) { G[cur] = JSON.parse(JSON.stringify(c)); edited = null; name.value = ''; } try { await ABD_gen.keepDef(await defNow(), true); } finally { G[cur] = was; edited = wasE; name.value = wn; } }
      if (btn) { btn.textContent = '✓ Kept'; btn.disabled = true; } else say.textContent = `✓ In the Kept list (${ABD_gen.kept.length}): Generate › All kept… to look, pick and make a sheet.`; }

    function artNow() { const t = cur, gg = t === 'corner' ? { ...G.corner, seg: G.seg, dz: G.design } : g(); return edited || make(gg); }
    function paint() {
      const a = artNow(), cor = make({ ...G.corner, seg: G.seg, dz: G.design }), seg = cur === 'seg' && edited ? edited : make(G.seg), dz = cur === 'design' && edited ? edited : cur === 'deco' ? a : make(G.design);
      if (cur === 'seg') { big.innerHTML = `<svg viewBox="-4 -4 ${UW * 3 + 8} ${UH + 8}" style="width:100%;height:100%"><rect x="-4" y="-4" width="${UW * 3 + 8}" height="${UH + 8}" fill="#fff"/>${[0, 1, 2].map((i) => `<g transform="translate(${i * UW} 0)">${a.body}</g>`).join('')}<path d="M${UW} 0V${UH}M${UW * 2} 0V${UH}" stroke="#14b8a6" stroke-width="1" stroke-dasharray="4 4"/><rect width="${UW * 3}" height="${UH}" fill="none" stroke="#cbd2e1" stroke-dasharray="3 3"/></svg>`; }
      else big.innerHTML = `<svg viewBox="${cur === 'corner' ? '-6 -6 112 112' : '-6 -6 212 212'}" style="height:100%"><rect x="-6" y="-6" width="${cur === 'corner' ? 112 : 212}" height="${cur === 'corner' ? 112 : 212}" fill="#fff"/>${a.body}<rect width="${a.vb[2]}" height="${a.vb[3]}" fill="none" stroke="#cbd2e1" stroke-dasharray="3 3"/></svg>`;
      pvView.textContent = cur === 'deco' ? 'Styles' : 'Frame'; pvTabs.querySelectorAll('[data-pv]').forEach((b) => { const on = b.dataset.pv === pvTab; b.setAttribute('aria-selected', on); b.style.background = on ? '#ede9fe' : ''; b.style.borderColor = on ? '#7c3aed' : ''; });
      if (pvTab === 'info') { small.onclick = (e) => { const c = e.target.closest('[data-copy]'); if (c && navigator.clipboard) navigator.clipboard.writeText(c.dataset.copy).then(() => { c.textContent = '✓'; }, () => {}); }; small.title = ''; const my = ++infoN; infoOf().then((h) => { if (my === infoN && pvTab === 'info') small.innerHTML = `<div style="padding:8px 12px;overflow:auto;height:100%;box-sizing:border-box">${h}</div>`; }).catch((e) => { small.textContent = 'Info failed: ' + e.message; }); }
      else if (cur === 'deco') {   // a decoration has no frame: show it in each style instead (click one to use it)
        const gg = g(), now = gg.mode === 'colour' || !gg.mode ? 'c-' + (gg.look || 'shaded') : 'm-' + gg.mode;
        small.title = 'This decoration in each style: click one to use it';
        small.innerHTML = `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;height:100%;padding:8px;box-sizing:border-box">${[['c-flat', 'Flat'], ['c-inked', 'Inked'], ['c-shaded', 'Shaded'], ['c-real', 'Realistic'], ['m-bw', 'Black and white']].map(([k, l]) => {
          let b; try { b = edited ? a : make({ ...gg, mode: k[0] === 'm' ? k.slice(2) : 'colour', look: k[0] === 'c' ? k.slice(2) : gg.look }); } catch (e) { return ''; }
          return `<div data-sty="${k}" style="cursor:pointer;display:flex;flex-direction:column;border:1px solid ${k === now ? '#7c3aed' : '#e3e6ee'};box-shadow:${k === now ? '0 0 0 2px #ede9fe' : 'none'};border-radius:8px;background:#fff;padding:4px;min-height:0"><svg viewBox="${b.vb.map((x, i) => (i < 2 ? x - 4 : x + 8)).join(' ')}" style="flex:1;min-height:0;width:100%">${b.css ? `<style>${b.css}</style>` : ''}${b.body}</svg><span style="font:11px system-ui;color:${k === now ? '#5b21b6' : '#555'};text-align:center">${l}</span></div>`; }).join('')}</div>`;
        small.onclick = (e) => { const c = e.target.closest('[data-sty]'); if (!c) return; const k = c.dataset.sty; if (k[0] === 'm') g().mode = k.slice(2); else { g().mode = 'colour'; g().look = k.slice(2); } edited = null; build(); }; }
      else { small.onclick = null; small.title = 'A whole little frame: the strip on four sides, the corner and the centre piece'; small.innerHTML = frameSvg(cur === 'corner' && edited ? make(G.seg) : seg, cur === 'corner' && edited ? edited : cor, dz); }
      bAll.style.display = cur === 'deco' ? 'none' : '';
      tip.textContent = FAM[cur][g().fam].tip + (edited ? ' · edited by hand: moving a slider starts again from the formula' : '');
      check(a);
      keep({ ...G, at: cur, ...(SRC !== LEAF && SRC.body.length < 200000 ? { src: SRC } : {}) });
    }
    async function defNow() { const a = artNow(), d = { id: 'geo-' + Date.now().toString(36), name: name.value.trim() || autoName(), kind: cur === 'deco' ? 'design' : cur, art: { ...a } };
      Object.assign(d.art, await F().defaults(d)); if (cur === 'corner') d.art.for = 'tl';
      if (!edited && cur === 'seg') d.art.u = [0, 0, UW, UH]; if (!edited && cur === 'corner') d.art.box = [0, 0, UH, UH];   // made pieces keep their exact band (not the ink’s edges): strip and corner rails line up
      d.art.gen = JSON.parse(JSON.stringify(cur === 'corner' ? { ...G.corner, seg: G.seg, dz: G.design } : g())); if (edited) d.art.gen.edited = true; if (a.usesSrc) d.art.gen.src = SRC; delete d.art.usesSrc; return d; }
    let ckT = 0; function check(a) { clearTimeout(ckT); ckT = setTimeout(async () => { const L = []; try { const d = await defNow(), rec = window.ABD_repo ? ABD_repo.record(d) : null;
        const n = (a.body.match(/<path\b/g) || []).length; L.push(['ok', `vector (SVG), ${n} shape${n === 1 ? '' : 's'}, ${(svgOf(a).length / 1024).toFixed(1)} KB`]);
        if (rec && cur !== 'design' && cur !== 'deco') { const A = rec.ends ? rec.ends.a.length : 0, B = rec.ends ? rec.ends.b.length : 0; L.push(A && B ? ['ok', cur === 'seg' ? `${A} line${A === 1 ? '' : 's'} reach the start, ${B} the end: ready to merge at the joins (and the same slope both sides: smooth repeats)` : `${A} line${A === 1 ? '' : 's'} leave along one leg, ${B} along the other: they meet the strip’s rails`] : ['warn', cur === 'seg' ? 'no line runs end to end (separate shapes): it repeats fine, but nothing merges at the joins. Turn Rails on to link them' : 'no lines reach the legs: the corner won’t link to the strip (turn the strip’s Rails on)']); }
        if (rec) L.push(['ok', `${rec.anchors.length} anchors, ${cur === 'seg' ? 'repeat unit' : 'margin box'} set`]);
      } catch (e) { L.push(['warn', 'check failed: ' + e.message]); } ck.replaceChildren(...L.map(([k, t]) => E('li', { class: k }, t))); }, 120); }

    // keep it
    async function toSet(defs) { defs = defs || [await defNow()]; const id = 'made-shapes'; let p = null;
      try { if (ABD_packs.isLocal(id)) p = await ABD_packs.load(id); } catch (e) { p = null; }
      const items = p ? p.items.slice() : []; defs.forEach((d, i) => { const a = d.art; items.push({ id: 'g' + Date.now().toString(36) + i, n: d.name, cat: d.kind, vb: a.vb, box: a.box || a.vb, css: a.css, body: a.body, unit: a.u, for: a.for, gen: a.gen }); });
      await ABD_packs.saveSet({ id, name: 'Made shapes', src: 'Shape maker', made: (p && p.made) || new Date().toISOString(), items }); if (typeof refresh === 'function') refresh();
      say.textContent = `✓ ${defs.map((d) => '“' + d.name + '”').join(', ')} added to the set “Made shapes” (★ in the art packs; ${items.length} in it).`; }
    async function toSetAll() { const was = cur, wasE = edited, out = [];   // the strip, its corner and the centre piece: one matching family
      for (const k of ['seg', 'corner', 'design']) { cur = k; edited = k === was ? wasE : null; const d = await defNow(); const one = (k === 'seg' && G.seg.fam === 'motif') || (k === 'design' && G.design.fam === 'radial') || (k === 'corner' && (G.corner.v || {}).orn >= 100);
        if (!G[k].name) d.name = one ? `${SRC.name || 'Art'} ${{ seg: 'strip', corner: 'corner', design: 'centre' }[k]}` : k === 'corner' ? 'Corner for ' + FAM.seg[G.seg.fam].l.replace(/ \(.*/, '').toLowerCase() : FAM[k][G[k].fam].l.replace(/ \(.*/, ''); out.push(d); }
      cur = was; edited = wasE; await toSet(out); }
    async function toPics() { const a = artNow(); snap(); S.own = { ...(S.own || {}), ['my-' + Date.now().toString(36)]: [name.value.trim() || autoName(), 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(a))] }; if (typeof refresh === 'function') refresh(); say.textContent = '✓ Added to My pictures (place it on the page or flow it along the border).'; }
    async function toEditor() { const d = await defNow(); if (!window.ABD_vector) { say.textContent = 'The editor is missing.'; return; } ABD_vector.open(d, (art) => { edited = { vb: art.vb || d.art.vb, css: art.css || '', body: art.body }; paint(); }); }
    const bSet = E('button', { class: 'btn pri', type: 'button', title: 'Add it to your set “Made shapes” (★ in the art packs): use it on any border like other art', onclick: () => toSet() }, '＋ Add to my set');
    const bKept = E('button', { class: 'btn', type: 'button', title: 'Add it to the Kept list now (Generate › All kept…): look at it with the others, pick, make a sheet or a pack', onclick: () => toKept(cur === 'deco' ? g() : G[cur]) }, '＋ Kept list');
    const bAll = E('button', { class: 'btn', type: 'button', title: 'Add the strip, its corner and the centre piece together: a matching family in your set “Made shapes”', onclick: () => toSetAll() }, '＋ Add all three');
    const bPic = E('button', { class: 'btn', type: 'button', title: 'Add it to My pictures, to place on the page or flow along the border', onclick: toPics }, '＋ My pictures');
    const bEd = E('button', { class: 'btn', type: 'button', title: 'Change it by hand in the editor (its points and shapes)', onclick: toEditor }, '✎ Edit');
    const G_ = () => window.ABD_gen;
    const bSave = E('button', { class: 'btn', type: 'button', title: 'Save this one: SVG (the master, 2400 px) and the formats ticked in Save as (PNG, JPG, WebP)', onclick: async () => { if (!G_() || !G_().savePiece) { say.textContent = 'The Generate part is missing.'; return; } const d = await G_().savePiece(artNow(), name.value.trim() || autoName()); say.textContent = `✓ Saved: ${d.join(', ')}`; } }, '⬇ Save');
    const bSheet = E('button', { class: 'btn', type: 'button', title: 'Make a sheet of the Kept list (newest first, up to 100): look at it, then save it as SVG and the formats ticked', onclick: () => { if (G_() && G_().makeSheet) G_().makeSheet(G_().kept.slice(0, 100), 'Sheet of the Kept list'); } }, '📄 Sheet');
    const fmtRow = window.ABD_gen && ABD_gen.fmtBoxes ? ABD_gen.fmtBoxes() : '';
    const bg = E('div', { class: 'geo-bg' }), win = E('div', { class: 'geo', role: 'dialog', 'aria-label': 'Shape maker' });
    win.append(E('div', { class: 'geo-h' }, E('b', {}, 'Shape maker'), E('span', { class: 'geo-tip' }, 'border art from formulas: a strip, its matching corner and a centre piece'), E('span', { style: 'flex:1' }),
      E('button', { class: 'btn', type: 'button', title: 'Close (Esc); what you made is kept for next time', onclick: () => close() }, 'Close')),
      E('div', { class: 'geo-b' }, E('div', { class: 'geo-l' }, tabs, srcRow, E('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, fam, col, fill, modeSel, lookSel), E('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, tenB, surprise, reset), E('div', { style: 'display:flex;gap:6px;align-items:center' }, 'Name', name), tip, fold('layers', 'Layers and colours', partsBox), fold('sliders', 'Settings', sliders)),
        E('div', { class: 'geo-r' }, E('div', { class: 'geo-acts', style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end' }, say, fmtRow, bSave, bSheet, bEd, bKept, bPic, bAll, E('button', { class: 'btn', type: 'button', title: 'The maths of this one, step by step: recipe → SHA-256 → seed number → random numbers → choices → layers → SVG → Art ID; change any number and see it, sweep a slider, edit the rules and ranges', onclick: () => { if (cur === 'deco' && window.ABD_maths) ABD_maths.open({ kind: 'deco', ...JSON.parse(JSON.stringify(g())) }); } }, '🔬 Maths'), ...(opts.update ? [E('button', { class: 'btn pri', type: 'button', title: 'Put the change back into the piece you opened (it keeps its name and place)', onclick: async () => { const d = await defNow(); opts.update(d); say.textContent = '✓ Updated.'; } }, '✓ Update it')] : []), bSet), big, pvTabs, small, ck)));   // the actions on top, where the eye starts
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.vx-bg, .abd-vx')) { e.stopPropagation(); const ip = win.querySelector('.geo-ideas'); if (ip) { ip.remove(); return; } close(); } };
    bg.append(st, win); bg.onclick = (e) => { if (e.target === bg) close(); }; addEventListener('keydown', key, true); document.body.append(bg);
    ['seg', 'design', 'deco'].forEach((k) => { if (G[k] && FAM[k] && !FAM[k][G[k].fam]) G[k].fam = Object.keys(FAM[k])[0]; });   // a saved shape that no longer exists (renamed, or its plugin not loaded): start on the first one instead of failing
    W = { bg, key, get G() { return G; }, get cur() { return cur; }, set cur(k) { cur = k; build(); }, setSrc, made: () => defNow() }; showSrc(); build();
  }
  const keepGen = (g) => { try { if (window.ABD_gen && ABD_gen.keep) ABD_gen.keep(JSON.parse(JSON.stringify(g))); } catch (e) { /* keeping is a nicety */ } };
  function close() { if (!W) return; if (W.cur === 'deco') keepGen(W.G.deco); else if (window.ABD_gen && ABD_gen.keepDef) { const w = W; w.made().then((d) => ABD_gen.keepDef(d)).catch(() => { /* keeping is a nicety */ }); } removeEventListener('keydown', W.key, true); W.bg.remove(); W = null; }

  if (window.ABD && ABD.addCmd) {
    ABD.addCmd('shape.make', { l: 'Shape maker', i: 'nodes', tip: 'Make border art from formulas: a strip (wave, zigzag, beads, chain, rope…), its matching corner and a centre piece (star, rosette, spirograph, snowflake…), ready to join', run: () => open() });
    if (ABD.addMenuItem) ABD.addMenuItem('Insert', 'shape.make');
    ABD.addCmd('shape.deco', { l: 'Decoration', i: 'nodes', tip: 'Make decorations from geometry: snowflakes, Christmas trees, wreaths, baubles, candy canes, stars, bells, holly, gift boxes; in colour, black and white or one ink', run: () => open('deco') });
    if (ABD.addMenuItem) ABD.addMenuItem('Insert', 'shape.deco');
    if (ABD.addGroup) try { ABD.addGroup('pieces', 'Make', ['shape.make']); } catch (e) { /* no Segments ribbon */ }
  }
  const LIB = { r2, P, poly, circ, roundPoly, starPts, hollyLeaf, dk, rnd, smoothLoop };
  window.ABD_geo = { open, close, make, frameSvg, addShape, setRange, ranges: RANGES, rnd, valOf, current: () => (W && W.cur === 'deco' ? { kind: 'deco', ...JSON.parse(JSON.stringify(W.G.deco)) } : null), settingsOf: (kind, fam) => { try { return settingsOf(kind, fam); } catch (e) { return []; } }, lib: LIB, shapes: SHAPES, get W() { return W; } };
})();
