# GeoCraft — Mathematical Foundations, Engine Architecture & Craft Suite Plugin Specification

> **Studio:** GeoCraft (`http://192.168.43.8/craft/geocraft/`)
> **PluginsCraft Integration:** `pluginscraft/plugins/geocraft/plugin.js` (`id: "geocraft"`, group: `Generate content`)
> **Architecture:** 100% Offline, Zero-CDN, Pure Vanilla ES6 + SVG Vector Engine + Vendored MIT `perfect-freehand@1.2.3` + Shared `PluginsCraft` (`CraftColorTool`, `CraftMedia`, `CraftPlugins`)

---

## 1. Design Philosophy & Coordinate System

GeoCraft is a digital precision geometric drafting table, mathematical curve laboratory, natural-media *Shodō* calligraphy studio, and non-destructive visual filter compositor.

- **Baseline Artboard Resolution:** `1600 × 1600` vector units (doubled 1:1 baseline for fine geometric detail and high-DPI 2× `3200 × 3200` / 4× `6400 × 6400` raster exports).
- **Universal Default Line Weight:** `0.05` (`Hairline .05`) across every drawing tool, geometric generator, stencil, Spirograph track, fractal child, wave path, cut/trim segment, and external anchor beam unless explicitly changed by the user.
- **Zoom-Responsive Crisp Hairline Rendering (`js/abd-vector.js`):**
  For ultra-fine strokes ($0 < w < 1$) with `Crisp Hairline ✓` active, screen stroke width scales smoothly with viewBox zoom factor $u = \frac{\text{viewBox.width}}{\text{clientWidth}}$:
  $$w_{\text{screen}} = \max\!\left(w_{\text{floor}} \cdot \text{clamp}\!\left(\frac{0.84}{u^{0.55}},\, 0.84,\, 3.2\right),\; \frac{w_{\text{raw}}}{u}\right)$$
  where $w_{\text{floor}} = 0.44\text{ px}$ for $w_{\text{raw}} \le 0.05$, $0.58\text{ px}$ for $0.10$, $0.88\text{ px}$ for $0.25$, and $1.22\text{ px}$ for $0.50$. At Fit view, `0.05` lines render whisper-thin (`~0.37 px`); zooming to `300%` reveals crisp scaled micro-detail (`~0.89 px`).
- **100% Lossless Non-Destructive Layers:** Every object, hidden layer, lock state, Master/Child anchor hierarchy, and SHA-256 math recipe is retained intact in SVG `<metadata>` until the user intentionally flattens.

---

## 2. Mathematical Reference (Formulas & Generators)

### 2.1 Fundamental Periodic Waveforms (`js/geom-wave.js`, `js/geom-lab.js`)
Every wave supports full physical wave parameters: **Wavelength ($\lambda$)**, **Period ($p$)**, **Frequency ($\nu = 1/p$)**, **Propagation Speed ($s = \lambda \nu$)**, **Amplitude ($A$)**, **Phase Shift ($\phi$)**, **Nodes** (zero-crossings), and **Peaks/Troughs**:

| Waveform | Equation | Geometry |
| :--- | :--- | :--- |
| **Sine Wave** | $y(x) = A \sin\!\left(\frac{2\pi}{\lambda}x - \phi\right)$ | Smooth organic S-curve |
| **Square Wave** | $y(x) = A\,\operatorname{sgn}\!\left(\sin\!\left(\frac{2\pi}{\lambda}x - \phi\right)\right)$ | Flat crests/troughs, sharp vertical steps |
| **Triangle Wave** | $y(x) = \frac{2A}{\pi}\arcsin\!\left(\sin\!\left(\frac{2\pi}{\lambda}x - \phi\right)\right)$ | Linear symmetrical saw peaks |
| **Sawtooth Wave** | $y(x) = 2A\!\left(\frac{x}{\lambda} - \left\lfloor \frac{1}{2} + \frac{x}{\lambda} \right\rfloor\right)$ | Steady ramp with sharp vertical drop |

### 2.2 Polar & Parametric Geometric Curves (`js/geom-lab.js`)
- **Circle & Ellipse:** $x(t) = a\cos t,\; y(t) = b\sin t$
- **Rhodonea (Rose Curves):** $r(\theta) = R\cos(k\theta)$ ($k$ petals if odd, $2k$ petals if even)
- **Lissajous Figures:** $x(t) = A\sin(at + \delta),\; y(t) = B\sin(bt)$
- **Epitrochoid / Hypotrochoid (Spirograph):**
  $$x(t) = (R \pm r)\cos t \mp d\cos\!\left(\frac{R \pm r}{r}t\right), \quad y(t) = (R \pm r)\sin t - d\sin\!\left(\frac{R \pm r}{r}t\right)$$
- **Gielis Superformula:**
  $$r(\theta) = \left(\left|\frac{\cos(m\theta/4)}{a}\right|^{n_2} + \left|\frac{\sin(m\theta/4)}{b}\right|^{n_3}\right)^{-1/n_1}$$
- **Currency Guilloché Rosette:** Concentric harmonic phase-modulated bank-note weave:
  $$r_k(\theta) = R_0 + A_1\sin(f_1\theta + \phi_k) + A_2\cos(f_2\theta - 2\phi_k)$$
- **Diatom / Radiolarian Cell & Phyllotaxis Golden Lattice:**
  $$\theta_n = n \cdot 137.507764^\circ \quad \left(\frac{360^\circ}{\varphi^2}\right), \qquad r_n = c\sqrt{n}$$

### 2.3 Tactile Spirograph & Grooved Rolling Kinematics (`js/geom-tools.js`)
- Supports **Inside**, **Outside**, and **Center-Path** toothed roll modes across arbitrary outer frames (Oval, Square, Hex, Star, User Stencil, or any selected canvas path).
- Tooth profiles (`Triangle`, `Square`, `Sine`, `Sawtooth`) with configurable **Pitch**, **Depth**, **Width %**, **Pattern** (All / Every 2nd / Every $N$th), and **One-Side Groove** selection.
- Inner gears (`Round`, `Cross`, `Football`, `Pick`, or custom Stencils) with interactive **Gear Map** & **Outer Frame Map** for multi-pen placement and live preview.

### 2.4 Recursive Object-Follows-Object Geometric Fractaling (`js/geom-fractal.js`)
- Any vector object can follow the perimeter of any host object along Frenet-Serret frames $(\mathbf{T}(s), \mathbf{N}(s))$:
  $$\mathbf{P}_k = \mathbf{C}(s_k) + d_{\text{offset}}\,\mathbf{N}(s_k), \quad \theta_k = \operatorname{atan2}(T_y(s_k), T_x(s_k)) + \alpha_{\text{lean}}$$
- Every generated child generation can immediately act as the host for the next generation, creating recursive multi-generation geometric fractals while keeping every node editable.

### 2.5 Natural Media, *Shodō* Calligraphy & Shape-Blend Strokes (`js/geom-brush.js`)
Three switchable vector stroke engines (all output 100% scalable SVG paths):
1. **✦ Perfect-Freehand (`js/vendor/perfect-freehand.js`, MIT v1.2.3):** Velocity-simulated pressure outlines with `size`, `thinning`, `smoothing`, `streamline`, and custom start/end tapers.
2. **✒ Angle-Roll & Traditional *Shodō* Calligraphy:**
   - Models physical nib rotation from **Entry Attack ($\theta_{\text{in}}$)** → **Peak Broad Belly ($\theta_{\text{peak}}$)** → **Exit Return ($\theta_{\text{out}}$)**.
   - Three traditional *Shodō* phases: ***Kihitsu*** (reverse-entry serif tuck), ***Sōhitsu*** (body roll & side-tilt graphite flank), and ***Shūhitsu*** (*Tome* stop / *Hane* upward flick / *Harai* sweeping taper).
   - **Dipped-Quill Ink Flow Depletion:** Single unbroken SVG `<path>` with native SVG `<linearGradient>` `stop-opacity` fade (`Dip % → Dry %`) coupled with proportional width thinning — zero band seams.
   - **2-Sided Flow-Edge Splatter:** Deterministic seeded micro-droplets distributed along both leading and trailing stroke edges.
3. **◈ BYOB Shape-Blend Stroke:** Interpolates **Start Shape A → End Shape B** (built-in or any saved **User Shape**) along the stroke spine with continuous radius, twist, and color morphing.
4. **Live Symmetry *Shodō* Kaleidoscope:** When `✳ Symmetry` (`H`, `V`, `Quad`, `6×`, `8×`, `12×`) is active, freehand strokes preview live across all symmetry axes and commit all mirrored paths as editable SVGs.

### 2.6 Non-Destructive Multi-Layer Visual Filters (`js/geom-filters.js`, `js/geom-styles.js`)
- Up to **4 stackable filter layers** rendered above untouched base vector art (`#gc-filter-layers`), with instant sync on drag/scale/edit (`pointermove`, `pointerup`, keyboard nudge).
- **18 WLED Palettes + Unlimited User Custom Gradients** (`2–8` stops picked via `CraftColorTool`).
- **5 Scopes:** `▲ Contact Shapes` (spatial hash grid testing proximity to lines), `∿ Follow Line` (1–3 parallel echo rows with breathing Size Pulse), `◩ Inverse Cutout`, `∿ Line Band`, and `▭ Full Artboard`.
- **13 Built-In Shapes + All Saved User Shapes (`user:<id>`) + `Aa Letters / Glyphs`** with 5 orientation modes (`Rotate`, `Horiz`, `Vert`, `H+V`, `Chaos`) and **Per-Layer Targeting** (`layer:0`, `layer:1`, `All`, `Odd`, `Even`, `Selected`).

### 2.7 Deterministic SHA-256 Recipe & Art ID Hashing (`js/geom-recipe.js`, `js/geom-export.js`)
Every generated object carries:
- **`rid` (Recipe Hash):** SHA-256 of canonical `{ app, kind, formula, params }`.
- **`aid` (Art Hash):** SHA-256 of canonical SVG path geometry `d`.
- **Paired `.svg` + `.md` Export:** Every exported `.svg` embeds `<metadata id="geocraft-recipes">`, `<metadata id="geocraft-layers">` (lossless unflattened state), `<metadata id="geocraft-math-md">`, and `<g id="gc-visual-filters">` (when active), automatically paired with a companion `<name>.md` mathematical specification.

---

## 3. PluginsCraft Integration & Cross-App Shared Storage Contract

GeoCraft integrates natively with **PluginsCraft** (`http://192.168.43.8/craft/pluginscraft/`) in both directions:

### 3.1 Plugins Used *Inside* GeoCraft
- **`js/vendor/craft-colors.js` (`window.CraftColor`, `window.CraftMedia`)** — 10 physical art media palettes (Highlighter, Neon, Crayon, Watercolour, Soft Pastel, Marker, Coloured Pencil, Chalk, Oil Paint, Ink).
- **`js/vendor/craft-color-tool.js` (`window.CraftColorTool`)** — Universal Craft Colour Picker modal (rings, wheels, honeycomb, harmonies, 5-colour schemes, `My swatches`, `Slots 0–9`, `Temp tray`, `★ Saved Palettes`).
- **`js/vendor/craft-plugins.js` (`window.CraftPlugins`)** with `window.CraftPluginsBase = '../pluginscraft/'` — powers the **`🧩 Plugins`** top-bar menu (`Colour Picker`, `Colour Hive`, `Colour Reference`, `Clip Art Library`, `ABDCraft Borders`, `Hashes`).

### 3.2 GeoCraft Exposed *As* a PluginsCraft Plugin
- **Plugin Definition:** `pluginscraft/plugins/geocraft/plugin.js`
- **Catalog Card:** `pluginscraft/plugins/catalog.js` (`id: 'geocraft'`, group: `'Generate content'`)
- **Capabilities:**
  - Opens full-page GeoCraft Studio (`../geocraft/index.html`) OR renders an inline **GeoCraft Asset Picker** inside any Craft app via `CraftPlugins.open('geocraft')` / `CraftPlugins.run('geocraft', { role })`.
  - Lists all saved **Borders, Backgrounds, Artwork, Designs, User Shapes, and Custom Gradients** with instant SVG thumbnails and 1-click `📋 SVG`, `⬇ SVG`, and `⬇ MD`.

### 3.3 Shared `localStorage` Keys (Same-Origin Craft Suite Bus)

| Key | Producer / Consumers | Purpose |
| :--- | :--- | :--- |
| `craft-geocraft-assets` | GeoCraft → PluginsCraft, PressCraft, WordCraft, DesignCraft | Saved lossless SVG + MD + Recipe Hash assets tagged by role (`Border`, `Background`, `Artwork`, `Design`) |
| `craft-geocraft-shapes` | GeoCraft Universal Shape Vault | Normalized `[-1..1]` user shapes usable in Canvas, Stencils, Visual Filters, and Shape-Blend Strokes |
| `craft-geocraft-gradients` | GeoCraft Custom Gradient Studio | Multi-stop (`2–8`) user gradients for Visual Filters, Fills, and Strokes |
| `craft-geocraft-styles` | GeoCraft Style Recipes | Complete saved styling presets (Line Weight + Colors + Brush + Filter Stack) |
| `craft-colour-palettes` | Shared across ALL Craft apps | Auto-synced `GeoCraft · <name>` palettes visible in `CraftColorTool` everywhere |
| `abdcraft-borders` | GeoCraft `→ ABDCraft` → ABDCraft | Direct border & medallion handoff with SVG, `vb`, `artId`, and math `.md` |
| `craft-geocraft-clipart-handoff` | GeoCraft `→ PressCraft` → ClipArt / PressCraft | Shared clipart & vector plate handoff |

---

## 4. Module Inventory (`C:\Users\raver\geocraft\js\`)

| Module | Responsibility |
| :--- | :--- |
| `abd-vector.js` | Core SVG vector document model, zoom-responsive `.05` hairline renderer, Bézier node editor, Pathfinder, undo/redo |
| `geom-lab.js` | Main Studio shell, 5-tab ribbon (`Draw & Media`, `Gears`, `Drafting`, `Cut`, `Shape Lab`), 15-tab Shape Lab drawer, `0.05` Line Weight dialog, `👁 View` switchboard |
| `geom-recipe.js` | Deterministic SHA-256 Recipe & Art ID hashing + canonical math metadata builder |
| `geom-rulers.js` | High-contrast silver/grey drafting rulers, movable `⊕ 0,0` origin, px/in/mm/cm/pt units |
| `geom-tools.js` | Virtual Protractor, Compass, Dividers, Ruler, Set Square, Wheel Pen, Discs, and Tactile Spirograph with Gear/Frame maps |
| `geom-cut.js` | Intersection-aware Segment Snip, Trim, Weld, Parallel Offset, and Live Paint (`Fill Space`) |
| `geom-vector-pro.js` | Magic Wand selection, Boolean XOR Fill Layers, Precision Vector Hatching & Concentric Contours |
| `geom-wave.js` | Waveform Path-Follow (Sine/Square/Triangle/Sawtooth/Scallop/Guilloché) + live draggable chain points + Wave Extrapolation |
| `geom-anchors.js` | External center-inline measured anchor points (outside shape/artboard) for unconfined orbits & beams |
| `geom-brush.js` | 3-engine natural-media & *Shodō* calligraphy studio (`Freehand`, `Angle-Roll`, `BYOB Shape Blend`), 2-sided splatter, seamless gradient ink flow, Live Symmetry Kaleidoscope |
| `geom-symmetry.js` | Live Multi-Axis Symmetry & Kaleidoscope Mirror (`H`, `V`, `Quad`, `6×`, `8×`, `12×`) |
| `geom-stencils.js` | 16 built-in + custom drafting stencils, symmetry points, Outside/Orientation/Lean placement, Spiral Track |
| `geom-fractal.js` | Recursive Object-Follows-Object geometric fractaling across unlimited generations |
| `geom-filters.js` | Non-destructive 4-layer stackable Visual Filter Engine (18 WLED palettes + user gradients, 13 shapes + user shapes + letters, per-layer targeting, instant shape-edit sync) |
| `geom-styles.js` | `CraftColorTool` bridge, multi-stop Custom Gradient Builder, Saved Style Recipes, and `🧩 Plugins` menu |
| `geom-shapes.js` | Universal User Shape Vault (`Shape`, `Stencil`, `Border Unit`, `Corner`, `Tile / Pattern`, `Brush Tip`) |
| `geom-export.js` | Lossless SVG+MD, 1×–4× PNG/JPG, Tight Clipart Crop, non-destructive Visual Filter layer export |
| `geom-bridge.js` | Live WLED Phase Animation, Looping Animated SVG, 3s WebM Video Recorder, and 1-click `→ ABDCraft` / `→ PressCraft` / `🧩 Plugin Lib` bridges |
| `geom-pin.js`, `geom-transform.js`, `geom-math-inspector.js` | Brass Pin Pivot rotation, Illustrator Transform/Skew/Distort, and floating Page/Object/Segment Live Math Inspector |
| `vendor/perfect-freehand.js`, `craft-colors.js`, `craft-color-tool.js`, `craft-plugins.js` | Offline vendored libraries & PluginsCraft shared includes |
