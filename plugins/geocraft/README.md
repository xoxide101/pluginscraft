# ◈ GeoCraft Plugin (`plugins/geocraft/`)

**GeoCraft** is registered in **PluginsCraft** (`plugins/catalog.js`, `id: "geocraft"`, group: `Generate content`) as both a full-page studio (`../geocraft/index.html`) and an inline **Shared Asset Picker** usable by every Craft Suite application.

## Features Available to Other Craft Apps
- **Borders & Corners** (`→ ABDCraft` → `localStorage['abdcraft-borders']` & `craft-geocraft-assets`)
- **Backgrounds & Seamless Tiles** (`craft-geocraft-assets`, role: `Background`)
- **Artwork & Clipart** (`→ PressCraft` → `craft-geocraft-clipart-handoff` & `craft-geocraft-assets`)
- **Editable Multi-Layer Vector Designs** (lossless SVG with `<metadata id="geocraft-layers">`, `<metadata id="geocraft-recipes">`, `<metadata id="geocraft-math-md">`, and `<g id="gc-visual-filters">`)
- **Shared User Palettes** (custom GeoCraft gradients automatically sync into `craft-colour-palettes` for `CraftColorTool`)
- **Universal User Shapes** (`craft-geocraft-shapes`)

## Programmatic Plugin API
```js
// Open GeoCraft Asset Picker dialog inside any Craft app
CraftPlugins.open('geocraft');

// Query saved GeoCraft assets programmatically by role
const res = await CraftPlugins.run('geocraft', { role: 'Border' });
// res -> { assets: [...], shapes: [...], gradients: [...] }
```

## Full Math & Engine Documentation
See [GEOCRAFT-PLUGIN-ARCHITECTURE.md](../../docs/GEOCRAFT-PLUGIN-ARCHITECTURE.md) (synced with `geocraft/docs/GEOCRAFT-MATH-AND-ARCHITECTURE.md`) for complete mathematical formulas, kinematics, SHA-256 hashing, and module architecture.
