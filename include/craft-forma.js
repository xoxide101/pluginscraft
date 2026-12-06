/* CraftForma: the Forma modeling engine (wrong-nebula/forma, Rust → WebAssembly, GPL-3.0) for every Craft app.
   Master copy: pluginscraft/include (sync-includes.py). An app keeps three files side by side in its js/ folder:
     craft-forma.js          this file: examples, build(), the "Model by code" window
     craft-forma-engine.js   the engine's glue (window.Forma)          ┐ loaded only when first needed,
     craft-forma-wasm.js     the engine itself, base64 (about 2 MB)    ┘ by <script> (works as file://, no fetch)
   Use:
     const r = await CraftForma.build('part = box(1,1,1) | bevel(all, 0.1)');   // { ok, error, line, unit, parts, text }
     CraftForma.bytes(r, 'glb' | 'stl' | '3mf' | 'step' | 'obj' | 'png' | 'svg', part?)   then CraftForma.free(r)
     CraftForma.open({ app, title, code, insertLabel, onInsert: ({ glb, code, name, unit, parts }) => … })
   Models are solid and watertight by design: what comes out is ready to print. */
(function () {
  'use strict';
  if (window.CraftForma) return;
  const here = ((document.currentScript && document.currentScript.src) || '').replace(/[^/]*$/, '');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const EXAMPLES = [
    { id: 'flange', name: 'Mounting flange', about: 'A plate with a centre hole and four bolt holes',
      code: '# A steel mounting flange: a plate, a centre hole, four bolt holes\nflange = box(4, 2, 0.4)\n  | mat("brushed_steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)\n  | cut(cyl(0.5, 1.0))\n  | cut(cyl(0.25, 1.0), at=[(-1.4,-0.5,0), (-1.4,0.5,0), (1.4,-0.5,0), (1.4,0.5,0)])\nsection(flange, 0.0)\n' },
    { id: 'enclosure', name: 'Rounded box (enclosure)', about: 'A hollow box with rounded corners and an open top',
      code: '# A hollow enclosure: rounded vertical edges, 0.15 walls, open on top\nenclosure = box(3.0, 2.0, 1.0, z0=0)\n  | bevel(vertical, 0.2, segs=3)\n  | shell(0.15, open_top=true)\n  | mat("anodized_teal", color=(0.18, 0.56, 0.60), metallic=0.7, roughness=0.35)\n' },
    { id: 'gears', name: 'Two meshing gears (mm)', about: 'A pinion and a wheel that mesh, in millimetres',
      code: '# Two spur gears that mesh, in millimetres\nunits("mm")\nm = 2.0\nz1 = 12\nz2 = 24\nh = 8.0\ncd = m * (z1 + z2) / 2\ndef ring(n, r, z=0) = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for i in range(n)]\n_hole = cyl(2.5, h + 4)\npinion = gear(z1, module=m, h=h, bore=3, z0=0)\n  | mat("steel", color=(0.62, 0.68, 0.76), metallic=0.9, roughness=0.25)\nwheel = gear(z2, module=m, h=h, bore=4, z0=0)\n  | cut(_hole, at=ring(6, 13, h / 2))\n  | rot(0, 0, 180 / z2)\n  | move(cd, 0, 0)\n  | mat("brass", color=(0.82, 0.66, 0.28), metallic=0.88, roughness=0.28)\n' },
    { id: 'vase', name: 'Turned vase', about: 'A profile spun round like a lathe, then hollowed',
      code: '# A vase: a side profile (radius, height) spun round the Z axis, then hollowed\nvase = revolve([(0.0, 0.0), (0.6, 0.0), (0.8, 0.4), (0.7, 1.2), (0.45, 1.7), (0.55, 2.0), (0.0, 2.0)], segs=64)\n  | shell(0.06, open_top=true)\n  | mat("glaze", color=(0.30, 0.45, 0.75), metallic=0.1, roughness=0.2)\n' },
    { id: 'name', name: '3D name plate', about: 'Raised letters on a rounded base',
      code: '# A name plate: a rounded base with raised letters on top\nbase = box(3.2, 0.9, 0.12, z0=0)\n  | bevel(vertical, 0.12, segs=3)\n  | mat("walnut", color=(0.45, 0.30, 0.18), roughness=0.6)\nword = text3d("CRAFT", height=0.5, depth=0.08)\n  | on(base)\n  | mat("gold", color=(0.95, 0.78, 0.30), metallic=0.95, roughness=0.2)\n' },
    { id: 'crafttest', name: 'CraftTest: printer test (mm)', about: 'Our own 40 mm test piece: holes, pins, a bridge, overhangs, thin walls, a spike and a dome',
      code: "# CraftTest: our own 3D-printer test piece, 40 x 40 mm. Each feature checks one thing a printer can get wrong.\nunits(\"mm\")\n# round holes and pins use 64 sides: within 0.005 mm of a true circle (a printer holds about 0.1 mm)\n# the plate, corners rounded: first layer, elephant's foot\n_base = box(40, 40, 2, z0=0) | bevel(vertical, 2)\n# holes 3, 4, 5, 6 mm lying down: are they round, do their tops sag?\n_holes = box(28, 7, 10, z0=2) | move(-5, 15, 0)\n  | cut(cyl(1.5, 10, axis=y, segs=64), at=(-15, 15, 7))\n  | cut(cyl(2.0, 10, axis=y, segs=64), at=(-9.5, 15, 7))\n  | cut(cyl(2.5, 10, axis=y, segs=64), at=(-3, 15, 7))\n  | cut(cyl(3.0, 10, axis=y, segs=64), at=(4, 15, 7))\n# pins 2, 3, 4 mm: thin towers, stringing between them\n_pins = cyl(1.0, 10, segs=64, z0=2, at=(11, 15, 0)) | add(cyl(1.5, 10, segs=64, z0=2, at=(13.8, 15, 0))) | add(cyl(2.0, 10, segs=64, z0=2, at=(17.4, 15, 0)))\n# a bridge: two pillars and an 18 mm span with nothing under it\n_bridge = box(3, 6, 10, z0=2, at=(-17, 2, 0)) | add(box(3, 6, 10, z0=2, at=(3, 2, 0))) | add(box(23, 6, 1.6, z0=12, at=(-7, 2, 0)))\n# overhangs leaning out 30, 45 and 60 degrees\n_ov = extrude2d([(0, 0), (3, 0), (3 + 6 * tan(30 * pi / 180), 6), (0, 6)], 0, 3)\n  | add(extrude2d([(0, 0), (3, 0), (9, 6), (0, 6)], 4, 7))\n  | add(extrude2d([(0, 0), (3, 0), (3 + 6 * tan(60 * pi / 180), 6), (0, 6)], 8, 11))\n  | rot(90, 0, 0) | move(6.5, 8, 2)\n# thin walls 0.4, 0.8, 1.2 mm\n_walls = box(0.4, 8, 8, z0=2, at=(-17, -9, 0)) | add(box(0.8, 8, 8, z0=2, at=(-14, -9, 0))) | add(box(1.2, 8, 8, z0=2, at=(-10.5, -9, 0)))\n# a spike (does it cool, or melt?) and a dome (smooth curved top)\n_spike = cone(3.5, 0.3, 12, segs=64, z0=2, at=(-4, -9.5, 0))\n_dome = sphere(4.5, segs=48) | intersect(box(10, 10, 5, z0=0)) | move(11, -11, 2)\ntest = _base | add(_holes) | add(_pins) | add(_bridge) | add(_ov) | add(_walls) | add(_spike) | add(_dome)\n  | mat(\"pla_orange\", color=(0.95, 0.45, 0.10), roughness=0.5)\n# raised lettering (a second colour if your printer has one)\nlabel = font_text(\"CRAFT\", font=\"Anton\", height=5, depth=0.6, z0=2) | move(-5, -17, 0)\n  | mat(\"pla_white\", color=(0.95, 0.95, 0.95), roughness=0.5)\n" },
    { id: 'bolt', name: 'Bolt with a thread', about: 'A hex head and a screw thread',
      code: '# A bolt: a hexagon head on a threaded shank\nhead = cyl(0.5, 0.3, segs=6, z0=0)\n  | mat("zinc", color=(0.75, 0.77, 0.80), metallic=0.9, roughness=0.3)\nshank = thread(0.22, 0.28, 0.12, 12)\n  | rot(180, 0, 0)\n  | mat("zinc", color=(0.75, 0.77, 0.80), metallic=0.9, roughness=0.3)\n' },
  ];

  // ------------------------------------------------------------------ the engine, loaded once, on first use
  let enginePromise = null;
  const addScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src.split('/').pop() + ' (it should sit beside craft-forma.js)')); document.head.append(s); });
  function load() {
    if (!enginePromise) enginePromise = (async () => {
      if (!window.FORMA_WASM_B64) await addScript(here + 'craft-forma-wasm.js');
      if (!window.Forma) await addScript(here + 'craft-forma-engine.js');
      const bin = atob(window.FORMA_WASM_B64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return window.Forma.loadForma(bytes);
    })().catch((e) => { enginePromise = null; throw e; });
    return enginePromise;
  }

  // ------------------------------------------------------------------ real fonts: font_text("Hi", font="Anton", height=5, depth=0.6)
  // Forma's own text3d() is a blocky stroke font. font_text(...) is replaced, before Forma sees the code and on the same
  // line (so error line numbers stay right), by the letters' true outlines from a font file (opentype.js), each outline an
  // extrude2d with its holes. Letters are read one by one, so overlapping letters cannot cut holes in each other.
  // height = capital-letter height (model units), depth = thickness (z 0 → depth), spacing = extra gap in heights,
  // bold=true, align="center"|"left"|"right". The text is centred on x = 0, y = 0 (like text3d).
  // Fonts: the page's CRAFT_FONTS3D list (3DCraft's fonts/fonts3d.js and fonts/3d/*.js), or CraftForma.setFontLoader(fn).
  let fontLoader = null;
  const fontCache = new Map();
  function defaultFontLoader(family, bold) {
    const list = window.CRAFT_FONTS3D || [];
    if (!list.length) return Promise.reject(new Error('No fonts on this page for font_text (fonts/fonts3d.js)'));
    const key = (s) => String(s || '').toLowerCase().replace(/[\s_-]+/g, '');   // "Alfa Slab One" = "AlfaSlabOne"
    const row = family ? list.find(([f]) => key(f) === key(family)) : list[0];
    if (!row) return Promise.reject(new Error(`font_text: no font "${family}" here. Try one of: ${list.slice(0, 8).map(([f]) => f).join(', ')}… (CraftForma.fontNames() lists all ${list.length})`));
    if (!window.opentype) return Promise.reject(new Error('font_text needs opentype.js on the page'));
    const file = (bold && row[2]['700']) || row[2]['400'] || Object.values(row[2])[0];
    const data = () => (window.CRAFT_FONT_DATA || {})[file];
    const parse = () => { const s = atob(data()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return window.opentype.parse(u.buffer); };
    if (data()) return Promise.resolve(parse());
    return addScript('fonts/' + file.replace(/\.ttf$/, '.js')).then(() => { if (!data()) throw new Error('Font file empty: ' + file); return parse(); });
  }
  function getFont(family, bold) {
    const key = String(family || '').toLowerCase() + (bold ? '|b' : '');
    if (!fontCache.has(key)) fontCache.set(key, (fontLoader || defaultFontLoader)(family, bold).catch((e) => { fontCache.delete(key); throw e; }));
    return fontCache.get(key);
  }
  const fontNames = () => (window.CRAFT_FONTS3D || []).map(([f]) => f);
  // one glyph → closed contours [[x, y], …] in model units, y up
  function glyphContours(font, glyph, x0, k) {
    const out = [], q = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    const cub = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    let pts = null; try { glyph.getPath(0, 0, 72); pts = glyph.points; } catch (e) { pts = null; }
    if (pts && pts.length && pts.every((p) => isFinite(p.x) && isFinite(p.y))) {
      // TrueType: quadratic outlines straight from the points (on-curve / off-curve), y already up
      let start = 0;
      for (let i = 0; i < pts.length; i++) {
        if (!pts[i].lastPointOfContour) continue;
        const c = pts.slice(start, i + 1); start = i + 1;
        if (c.length < 2) continue;
        const P = (p) => [x0 + p.x * k, p.y * k], mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, onCurve: true });
        let s0 = c.findIndex((p) => p.onCurve), seq;
        if (s0 < 0) { seq = [mid(c[c.length - 1], c[0]), ...c]; } else seq = [...c.slice(s0), ...c.slice(0, s0)];
        // walk round once: an on-curve point is a corner; an off-curve point bends a curve towards it, ending at the next
        // on-curve point, or halfway to the next off-curve one (TrueType's implied point)
        const n = seq.length, poly = [P(seq[0])]; let cur = seq[0], j = 1;
        while (j <= n) {
          const p = seq[j % n];
          if (p.onCurve) { if (j < n) poly.push(P(p)); cur = p; j++; continue; }
          const nx = seq[(j + 1) % n], end = nx.onCurve ? nx : mid(p, nx);
          for (let t = 1; t <= 6; t++) poly.push([x0 + q(cur.x, p.x, end.x, t / 6) * k, q(cur.y, p.y, end.y, t / 6) * k]);
          cur = end; j += nx.onCurve ? 2 : 1;
        }
        out.push(poly);
      }
      return out;
    }
    // CFF and anything else: opentype's own path (y down: flipped)
    const cmds = glyph.getPath(x0 / k, 0, font.unitsPerEm).commands; let poly = null, cx = 0, cy = 0;
    const F = (x, y) => [x * k, -y * k];
    for (const c of cmds) {
      if (c.type === 'M') { if (poly && poly.length > 2) out.push(poly); poly = [F(c.x, c.y)]; cx = c.x; cy = c.y; }
      else if (c.type === 'L') { poly.push(F(c.x, c.y)); cx = c.x; cy = c.y; }
      else if (c.type === 'Q') { for (let t = 1; t <= 6; t++) poly.push(F(q(cx, c.x1, c.x, t / 6), q(cy, c.y1, c.y, t / 6))); cx = c.x; cy = c.y; }
      else if (c.type === 'C') { for (let t = 1; t <= 8; t++) poly.push(F(cub(cx, c.x1, c.x2, c.x, t / 8), cub(cy, c.y1, c.y2, c.y, t / 8))); cx = c.x; cy = c.y; }
      else if (c.type === 'Z') { if (poly && poly.length > 2) out.push(poly); poly = null; }
    }
    if (poly && poly.length > 2) out.push(poly);
    return out.filter((p) => p.every(([x, y]) => isFinite(x) && isFinite(y)));
  }
  const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
  const inside = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  function clean(p) {
    const o = [];
    for (const v of p) { const l = o[o.length - 1]; if (!l || Math.hypot(v[0] - l[0], v[1] - l[1]) > 1e-4) o.push(v); }
    while (o.length > 2 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= 1e-4) o.pop();
    return o.length > 2 && Math.abs(area(o)) > 1e-8 ? o : null;
  }
  // Douglas–Peucker on a closed ring: drop points within tol of the line through their neighbours (fewer slivers for
  // Forma's booleans, fewer triangles); the ring is cut at its two farthest-apart points first
  function simplify(p, tol) {
    if (p.length < 8) return p;
    const dpl = (pts) => {
      const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
      while (st.length) {
        const [a, b] = st.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
        let m = -1, md = tol;
        for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; m = i; } }
        if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
      }
      return pts.filter((q, i) => keep[i]);
    };
    let far = 0, fd = -1; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > fd) { fd = d; far = i; } }
    const r = dpl(p.slice(0, far + 1)).concat(dpl(p.slice(far).concat([p[0]])).slice(1, -1));
    return r.length >= 3 ? r : p;
  }
  // grow a polygon's filled side by d (d < 0 shrinks it); miters are clamped so sharp points don't shoot out
  function offsetPoly(p, d) {
    const n = p.length, s = area(p) > 0 ? 1 : -1, nrm = [];
    for (let i = 0; i < n; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n], l = Math.hypot(x2 - x1, y2 - y1) || 1; nrm.push([s * (y2 - y1) / l, -s * (x2 - x1) / l]); }
    return p.map(([x, y], i) => {
      const a = nrm[(i + n - 1) % n], b = nrm[i]; let mx = a[0] + b[0], my = a[1] + b[1]; const ml = Math.hypot(mx, my);
      if (ml < 1e-9) return [x + b[0] * d, y + b[1] * d];
      mx /= ml; my /= ml; const c = Math.max(mx * b[0] + my * b[1], 1 / 3);
      return [x + mx * d / c, y + my * d / c];
    });
  }
  // text → a Forma-Pipe expression (one line) of extrude2d solids joined with add()
  // Each letter's outlines are merged in 2D first (polygon-clipping): ink pieces joined, holes cut, then all letters
  // joined, so Forma only ever gets clean separate outlines. Joining overlapping pieces in 3D instead leaves their tops
  // in one plane, which Forma's booleans reject (Cinzel, Lobster, Merriweather all failed that way).
  function fontTextExpr(font, text, o = {}) {
    const PC = window.polygonClipping;
    const height = +o.height || 1, depth = +o.depth || height * 0.15, z0 = +o.z0 || 0, grow = height * 0.0005;
    const capU = (font.tables.os2 && font.tables.os2.sCapHeight) || font.ascender * 0.7, k = height / capU;
    let glyphs; try { glyphs = font.stringToGlyphs(String(text)); } catch (e) { glyphs = Array.from(String(text), (ch) => font.charToGlyph(ch)); }
    const ring = (p) => { const r = p.map(([a, b]) => [a, b]); r.push(r[0]); return r; };
    let all = [], x = 0;
    glyphs.forEach((g, i) => {
      const raw = glyphContours(font, g, x, k).map(clean).filter(Boolean);
      if (raw.length) {
        // winding: the biggest contour is ink; others wound the same way are ink, the other way holes. Ink grows and holes
        // shrink by a hair, so pieces that only touch at a corner (pixel fonts) join instead of meeting at a point.
        const big = raw.reduce((m, c) => Math.abs(area(c)) > Math.abs(area(m)) ? c : m), sg = Math.sign(area(big));
        const ink = [], holes = [];
        raw.forEach((c) => (Math.sign(area(c)) === sg ? ink : holes).push(offsetPoly(c, Math.sign(area(c)) === sg ? grow : -grow)));
        // ink sitting wholly inside a hole (the R in ®) goes back on after the holes are cut
        const islands = ink.filter((c) => holes.some((h) => inside(c[0], h) && Math.abs(area(h)) > Math.abs(area(c)) && c.every((p) => inside(p, h))));
        let shape = PC.union(...ink.filter((c) => !islands.includes(c)).map((c) => [ring(c)]));
        if (holes.length) shape = PC.difference(shape, ...holes.map((h) => [ring(h)]));
        if (islands.length) shape = PC.union(shape, ...islands.map((c) => [ring(c)]));
        all = all.length ? PC.union(all, shape) : shape;
      }
      x += (g.advanceWidth || 0) * k + (+o.spacing || 0) * height;
      if (i < glyphs.length - 1 && font.getKerningValue) x += font.getKerningValue(g, glyphs[i + 1]) * k;
    });
    // holes shrink by a hair so two holes (or a hole and the edge) meeting at one corner come apart (GreatVibes' "%");
    // slivers under about 1% of the height across are dropped (filled): no printer makes them anyway
    const minA = (height * 0.01) ** 2;
    // outlines that touch at one corner stay two shapes after a union; grown by a hair and joined again, they merge
    if (PC && all.length > 1) all = PC.union(...all.map((poly) => [ring(offsetPoly(clean(poly[0]) || poly[0].slice(0, -1), grow)), ...poly.slice(1)]));
    const tol = height * 0.0008, simp = (r) => { const c = clean(r); return c && clean(simplify(c, tol)); };
    const solids = all.map((poly) => ({ outer: simp(poly[0]), holes: poly.slice(1).map(simp).filter((h) => h && Math.abs(area(h)) > minA).map((h) => clean(offsetPoly(h, -grow))).filter(Boolean) })).filter((s) => s.outer);
    if (!solids.length) throw new Error(`font_text: no letters to draw in "${text}"`);
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
    solids.forEach((s) => s.outer.forEach(([a, b]) => { x1 = Math.min(x1, a); x2 = Math.max(x2, a); y1 = Math.min(y1, b); y2 = Math.max(y2, b); }));
    const dx = o.align === 'left' ? -x1 : o.align === 'right' ? -x2 : -(x1 + x2) / 2, dy = -(y1 + y2) / 2;
    const fmtP = (p) => '[' + p.map(([a, b]) => `(${+(a + dx).toFixed(4)}, ${+(b + dy).toFixed(4)})`).join(', ') + ']';
    // Holes: holes= is fast, but with two or more Forma's hole bridges can cross (AlfaSlabOne's "8"); cutting them out
    // with sub() fails on other letters (Merriweather's "B"). So for a shape with 2+ holes each way is tried on its own
    // in a scratch session (check) and the first solid one is kept: all in holes=, all by sub(), then a greedy mix.
    const body = (outer, hs) => `extrude2d(${fmtP(outer)}, ${z0}, ${z0 + depth}${hs.length ? ', holes=[' + hs.map(fmtP).join(', ') + ']' : ''})`;
    const cutter = (h) => `extrude2d(${fmtP(h)}, ${z0 - depth}, ${z0 + 2 * depth})`;
    const mix = (outer, inH, subH) => subH.length ? '(' + body(outer, inH) + subH.map((h) => ' | sub(' + cutter(h) + ')').join('') + ')' : body(outer, inH);
    const check = o.check || (() => true);
    // a shape no way works on is split down the middle of its holes and each side done again (cut holes become notches)
    const solidExpr = (outer, holes, lvl) => {
      const plain = body(outer, holes);
      if (holes.length < 2 && (check(plain) || lvl >= 4 || !PC)) return plain;
      if (holes.length < 2) return split(outer, holes, lvl, plain);
      const all = mix(outer, holes, []); if (check(all)) return all;
      const cut = mix(outer, [], holes); if (check(cut)) return cut;
      const keep = [];
      holes.forEach((h) => { if (check(body(outer, keep.concat([h])))) keep.push(h); });
      const greedy = mix(outer, keep, holes.filter((h) => !keep.includes(h)));
      if (check(greedy) || lvl >= 4 || !PC) return greedy;
      return split(outer, holes, lvl, greedy);
    };
    const split = (outer, holes, lvl, fallback) => {
      const ys = outer.map((p) => p[1]), xs = outer.map((p) => p[0]);
      const cx = holes.map((h) => h.reduce((t, p) => t + p[0], 0) / h.length).sort((p, q) => p - q);
      const c = cx.length ? cx[cx.length >> 1] : (Math.min(...xs) + Math.max(...xs)) / 2;
      const Y1 = Math.min(...ys) - 1, Y2 = Math.max(...ys) + 1, X1 = Math.min(...xs) - 1, X2 = Math.max(...xs) + 1;
      const shape = [ring(outer), ...holes.map(ring)];
      const halves = [[[X1, Y1], [c, Y1], [c, Y2], [X1, Y2], [X1, Y1]], [[c, Y1], [X2, Y1], [X2, Y2], [c, Y2], [c, Y1]]]
        .flatMap((r) => PC.intersection(shape, [r]))
        .map((poly) => ({ outer: clean(poly[0]), holes: poly.slice(1).map(clean).filter(Boolean) })).filter((q) => q.outer);
      if (halves.length < 2) return fallback;
      return '(' + halves.map((q, i) => (i ? ' | add(' : '') + solidExpr(q.outer, q.holes, lvl + 1) + (i ? ')' : '')).join('') + ')';
    };
    const parts = solids.map((q) => solidExpr(q.outer, q.holes, 0));
    return '(' + parts[0] + parts.slice(1).map((p) => ' | add(' + p + ')').join('') + ')';
  }
  const FONT_TEXT_HELP = [
    'font_text("TEXT", font="Anton", height=5, depth=0.6)   (added by the Craft apps, not in Forma itself)',
    '',
    'Letters from a real font, as one solid you can move, add, cut or colour like any other shape.',
    'Forma’s own text3d() is a simple stroke font; font_text uses the true outlines of the font file.',
    '',
    '  font="Anton"        a font from the list (spaces and capitals don’t matter: "alfaslabone" works)',
    '  height=5            height of a capital letter, in the model’s units',
    '  depth=0.6           thickness, from z0 upwards (default: 15% of the height)',
    '  z0=0                where the bottom of the letters sits',
    '  spacing=0.1         extra gap between letters, in letter heights (negative = tighter)',
    '  bold=true           the bold file, where the font has one',
    '  align="left"        left / center / right on x = 0 (default: centred, like text3d)',
    '',
    'Examples:',
    '  units("mm")',
    '  sign = font_text("OPEN", font="Bungee", height=12, depth=3) | mat("red", color=(0.8, 0.1, 0.1))',
    '  plate = box(60, 20, 2, z0=0) | cut(font_text("CRAFT", font="Anton", height=10, depth=4, z0=1))',
    '',
    'Overlapping strokes (script and serif fonts) are merged, holes are kept, and anything',
    'thinner than about 1% of the height is filled in. Text goes in "double quotes"; \\" for a quote.',
  ].join('\n');
  const FT_RE = /font_text\(\s*"((?:[^"\\]|\\.)*)"((?:\s*,\s*[a-z_][a-z0-9_]*\s*=\s*(?:"[^"]*"|[-+]?[\d.]+(?:e[-+]?\d+)?|true|false))*)\s*\)/gi;
  // check(expr): does this expression build a solid on its own? (a scratch session in the code's units)
  async function expandFontText(code, check) {
    if (!/font_text\(/.test(code)) return code;
    if (!window.polygonClipping) await addScript(here + 'craft-polyclip.js');
    const calls = [...code.matchAll(FT_RE)];
    if (!calls.length) throw new Error('font_text: write it as font_text("TEXT", font="Anton", height=5, depth=0.6)');
    const exprs = await Promise.all(calls.map(async (m) => {
      const o = {}; for (const a of m[2].matchAll(/([a-z_][a-z0-9_]*)\s*=\s*("([^"]*)"|[^,)\s]+)/gi)) o[a[1].toLowerCase()] = a[3] != null ? a[3] : a[2] === 'true' ? true : a[2] === 'false' ? false : +a[2];
      const font = await getFont(o.font, o.bold);
      if (check) o.check = check;
      return fontTextExpr(font, m[1].replace(/\\(.)/g, '$1'), o);
    }));
    let i = 0; return code.replace(FT_RE, () => exprs[i++]);
  }

  // ------------------------------------------------------------------ build: code → a result (keep it, ask it for files, free it)
  async function build(code, o = {}) {
    const engine = await load(), s = engine.createSession(), t0 = performance.now();
    try {
      const src = String(code || ''), um0 = src.match(/^\s*units\(\s*"(\w+)"\s*\)/m), opt = o.unit ? { unit: o.unit } : {};
      let scratch = null;
      const check = (expr) => {
        if (!scratch) scratch = engine.createSession();
        // an exported name (not _local: Forma only checks parts it exports)
        try { scratch.eval((um0 ? um0[0] + '\n' : '') + 'ftcheck = ' + expr, opt); const p = (scratch.inspect().parts || {}).ftcheck; return !!(p && p.watertight); } catch (e) { return false; }
      };
      // font_text: first as is; only if Forma turns that down is each letter shape checked on its own (slower, sure)
      let out;
      try { out = s.eval(await expandFontText(src), opt); }
      catch (e1) {
        if (!/font_text\(/.test(src)) throw e1;
        let expanded; try { expanded = await expandFontText(src, check); } finally { if (scratch && scratch.free) scratch.free(); }
        out = s.eval(expanded, opt);
      }
      const um = String(out.text || '').match(/unit=(\w+)/), info = s.inspect();
      return { ok: true, error: null, line: 0, unit: um ? um[1] : (o.unit || 'm'), parts: info.parts || {}, text: out.text, ms: performance.now() - t0, session: s };
    } catch (e) {
      if (s.free) s.free();
      const msg = String(e.message || e), m = msg.match(/line (\d+)/);
      return { ok: false, error: msg, line: m ? +m[1] : 0, unit: o.unit || 'm', parts: {}, text: '', ms: performance.now() - t0, session: null };
    }
  }
  function bytes(r, fmt = 'glb', part) {
    if (!r || !r.session) throw new Error('Nothing built');
    const s = r.session; fmt = String(fmt).replace(/^\./, '').toLowerCase();
    if (fmt === 'png') return s.exportScenePngBytes(part && +part ? +part : 800, 'iso');
    if (fmt === 'svg') return new TextEncoder().encode(s.exportSceneSvg());
    return part ? s.exportBytes(fmt, { part }) : s.exportSceneBytes(fmt);
  }
  const free = (r) => { if (r && r.session && r.session.free) { r.session.free(); r.session = null; } };
  const solidAll = (r) => Object.values(r.parts).every((p) => p.watertight);
  const fmtN = (n) => (n == null || !isFinite(n)) ? '–' : Math.abs(n) >= 1000 ? Math.round(n).toLocaleString() : (+n.toFixed(3)).toString();

  // ------------------------------------------------------------------ the "Model by code" window
  const CSS = `.cfm-bg{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9990;display:grid;place-items:center}
  .cfm{background:#1f2129;color:#e8e9ee;border:1px solid #3a3e4c;border-radius:12px;width:min(1100px,96vw);height:min(720px,92vh);display:flex;flex-direction:column;box-shadow:0 12px 50px rgba(0,0,0,.6);font:14px/1.45 "Segoe UI",system-ui,sans-serif}
  .cfm-h{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #3a3e4c}.cfm-h b{font-size:15px}.cfm-h .g{flex:1}
  .cfm-b{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);min-height:0}@media(max-width:760px){.cfm-b{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}.cfm-ed{border-right:0;border-bottom:1px solid #3a3e4c}}
  .cfm-ed{display:flex;flex-direction:column;min-height:0;border-right:1px solid #3a3e4c}
  .cfm-ed textarea{flex:1;border:0;resize:none;background:#17181e;color:#e8e9ee;font:13px/1.5 Consolas,"Cascadia Mono",monospace;padding:10px;outline:none;white-space:pre;tab-size:2}
  .cfm-err{background:#3b1517;color:#fecaca;padding:6px 10px;font:12.5px/1.4 Consolas,monospace;white-space:pre-wrap}
  .cfm-pv{display:flex;flex-direction:column;min-height:0;background:#2a2d36}.cfm-pic{flex:1;display:grid;place-items:center;min-height:0;padding:8px;position:relative;overflow:hidden}.cfm-pic img{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);object-fit:contain}
  .cfm-info{padding:8px 10px;font-size:12.5px;color:#9aa0b0;border-top:1px solid #3a3e4c;max-height:35%;overflow:auto}.cfm-info b{color:#e8e9ee}.cfm-ok{color:#4ade80}.cfm-bad{color:#f87171}
  .cfm-f{display:flex;gap:8px;align-items:center;padding:9px 12px;border-top:1px solid #3a3e4c}.cfm-f .g{flex:1}
  .cfm button,.cfm select{padding:5px 12px;border-radius:7px;border:1px solid #3a3e4c;background:#2a2d38;color:inherit;font:inherit;cursor:pointer}
  .cfm button.main{background:#e87d0d;border-color:#e87d0d;color:#111;font-weight:600}.cfm button:disabled{opacity:.5;cursor:default}`;
  function open(o = {}) {
    if (!document.getElementById('cfm-css')) { const st = document.createElement('style'); st.id = 'cfm-css'; st.textContent = CSS; document.head.append(st); }
    const bg = document.createElement('div'); bg.className = 'cfm-bg';
    bg.innerHTML = `<div class="cfm" role="dialog" aria-label="${esc(o.title || 'Model by code')}">
      <div class="cfm-h"><b>${esc(o.title || 'Model by code')}</b><span class="dim" style="color:#9aa0b0;font-size:12.5px">Forma-Pipe: a few lines make a solid model</span><span class="g"></span>
        <select class="cfm-ex" title="Start from a ready-made model"><option value="">Examples…</option>${EXAMPLES.map((x) => `<option value="${x.id}" title="${esc(x.about)}">${esc(x.name)}</option>`).join('')}</select>
        <button class="cfm-x" title="Close (Esc)">✕</button></div>
      <div class="cfm-b"><div class="cfm-ed"><textarea spellcheck="false" wrap="off" aria-label="Model code"></textarea><div class="cfm-err" hidden></div></div>
        <div class="cfm-pv"><div class="cfm-pic"><span style="color:#9aa0b0">Starting the Forma engine…</span></div><div class="cfm-info"></div></div></div>
      <div class="cfm-f"><span class="cfm-st" style="color:#9aa0b0;font-size:12.5px">Ctrl+Enter builds; it also builds a moment after you stop typing.</span><span class="g"></span>
        <button class="cfm-c">Cancel</button><button class="main cfm-go" disabled>${esc(o.insertLabel || 'Insert')}</button></div></div>`;
    document.body.append(bg);
    const q = (s) => bg.querySelector(s), ta = q('textarea');
    ta.value = o.code || EXAMPLES[0].code;
    let cur = null, picUrl = null, t = null, seq = 0;
    const close = () => { free(cur); if (picUrl) URL.revokeObjectURL(picUrl); bg.remove(); document.removeEventListener('keydown', key, true); };
    async function go() {
      const my = ++seq, r = await build(ta.value, { unit: o.unit });
      if (my !== seq) { free(r); return; }
      if (!r.ok) { free(r); q('.cfm-err').hidden = false; q('.cfm-err').textContent = r.error; q('.cfm-go').disabled = !cur; return; }
      free(cur); cur = r; q('.cfm-err').hidden = true;
      const names = Object.keys(r.parts);
      q('.cfm-go').disabled = !names.length;
      if (names.length) { if (picUrl) URL.revokeObjectURL(picUrl); picUrl = URL.createObjectURL(new Blob([bytes(r, 'png', 640)], { type: 'image/png' })); q('.cfm-pic').innerHTML = `<img alt="Preview" src="${picUrl}">`; }
      else q('.cfm-pic').innerHTML = '<span style="color:#9aa0b0">No parts yet: a line like <code>part = box(1, 1, 1)</code> makes one.</span>';
      q('.cfm-info').innerHTML = names.map((n) => { const p = r.parts[n]; return `<div><b>${esc(n)}</b> ${p.watertight ? '<span class="cfm-ok" title="Watertight: closed all round, ready to print">✓ solid</span>' : '<span class="cfm-bad" title="The skin has gaps: it may not print">✗ not closed</span>'} · ${p.size.map(fmtN).join(' × ')} ${esc(r.unit)} · ${p.tris.toLocaleString()} <span title="triangles">tris</span></div>`; }).join('') + (names.length ? `<div>built in ${fmtN(r.ms)} ms</div>` : '');
    }
    const later = () => { clearTimeout(t); t = setTimeout(go, 650); };
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); go(); } }
    document.addEventListener('keydown', key, true);
    ta.addEventListener('input', later);
    ta.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); later(); } });
    q('.cfm-ex').onchange = (e) => { const x = EXAMPLES.find((y) => y.id === e.target.value); e.target.value = ''; if (x) { ta.value = x.code; go(); } };
    q('.cfm-x').onclick = close; q('.cfm-c').onclick = close;
    bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
    q('.cfm-go').onclick = async () => {
      if (!cur) return;
      const pn = Object.keys(cur.parts), name = pn.length > 3 ? pn.slice(0, 2).join(', ') + ` and ${pn.length - 2} more` : pn.join(' + ') || 'model';
      const res = { glb: bytes(cur, 'glb'), code: ta.value, name, unit: cur.unit, parts: cur.parts, solid: solidAll(cur) };
      close();
      try { await (o.onInsert && o.onInsert(res)); } catch (e) { alert(e.message || e); }
    };
    load().then(go).catch((e) => { q('.cfm-pic').innerHTML = `<span class="cfm-bad">${esc(e.message || e)}</span>`; });
    setTimeout(() => ta.focus(), 30);
    return { close };
  }

  window.CraftForma = { EXAMPLES, load, build, bytes, free, open, solid: solidAll,
    expand: expandFontText, fontNames, fontTextHelp: FONT_TEXT_HELP, setFontLoader: (fn) => { fontLoader = fn; fontCache.clear(); } };
})();
