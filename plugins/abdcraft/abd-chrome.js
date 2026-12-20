// ABDCraft's own bars, after PressCraft's: the heading bar (quick tools, the design's name, Search commands), the menu
// bar (File, Edit, View, Insert, Format, Help), the ribbon (Home, Border, Pictures, Page, View) and the status bar.
// Every button, menu item and search result comes from one list of commands (CMD), so they always agree; the same
// list is window.ABD.run(id) for anything that drives ABDCraft by code.
(() => {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const KEY = 'abdcraft-chrome';
  let UI = { tab: 'home', collapsed: false };
  try { Object.assign(UI, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* blocked */ }
  const keepUI = () => { try { localStorage.setItem(KEY, JSON.stringify(UI)); } catch { /* blocked */ } };

  // ---- line icons (24 × 24, drawn with the text colour)
  const P = {
    new: 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6', copy: 'M8 8h11v13H8zM5 16V3h11', rename: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    del: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
    dfile: 'M6 3h8l4 4v14H6zM14 3v4h4M12 10v7M9 14l3 3 3-3', dopen: 'M3 7h6l2 2h10v10H3zM12 17v-6M9 13l3-3 3 3',
    svg: 'M4 4h16v16H4zM8 15l2-6 2 6M15 9h2.5M15 9v6h2.5v-3', pdf: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h2a1.5 1.5 0 010 3H9v-5M9 18v-2',
    img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1 1 0 100-.01', use: 'M6 9V3h12v6M6 17H4v-7h16v7h-2M7 14h10v7H7z', reset: 'M4 12a8 8 0 108-8H8M8 4L5 7l3 3',
    page: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4', lines: 'M4 6h16M4 12h16M4 18h16', shape: 'M3 12c3-6 6 6 9 0s6 6 9 0', spots: 'M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z',
    flow: 'M4 17c4 0 4-10 8-10s4 10 8 10M6 17h.01M12 7h.01M18 17h.01', pics: 'M4 5h16v14H4zM8 10a2 2 0 100-.01M4 17l5-4 4 3 3-2 4 3', file: 'M6 3h8l4 4v14H6zM12 11v6M9 14l3-3 3 3',
    zin: 'M10 4a6 6 0 100 12 6 6 0 000-12zM20 20l-5.6-5.6M10 7v6M7 10h6', zout: 'M10 4a6 6 0 100 12 6 6 0 000-12zM20 20l-5.6-5.6M7 10h6', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    one: 'M4 4h16v16H4zM11 9l2-1v8', panel: 'M3 4h18v16H3zM9 4v16', bw: 'M12 3a9 9 0 100 18zM12 3a9 9 0 110 18', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
    help: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01', keys: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M7 14h10', search: 'M10 4a6 6 0 100 12 6 6 0 000-12zM20 20l-5.6-5.6',
    info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.5', dpi: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  };
  const ico = (k, sz = 18) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k] || P.page}"/></svg>`;
  const E = (t, a, ...kids) => { const e = document.createElement(t); for (const k in a || {}) { const v = a[k]; if (v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x != null)); return e; };

  // ---- what ABDCraft can do
  const press = (title) => { const b = document.querySelector(`#p-design button[title="${title}"]`); if (b) b.click(); };
  const has = (n) => typeof window[n] === 'function' || (() => { try { return typeof eval(n) === 'function'; } catch { return false; } })();
  const call = (n, ...a) => { try { const f = eval(n); if (typeof f === 'function') return f(...a); } catch (e) { console.warn('ABDCraft:', n, e); } };
  const V = () => window.ABD_view;
  const P_ = window.ABD_panels;
  const setS = (k, v) => { call('snap'); S[k] = v; call('refresh'); };
  const openBorder = (t) => { P_ && P_.open('border'); call('setOptTab', t); };
  const openPics = (t) => { P_ && P_.open('info'); if (window.ABD_infoTab) ABD_infoTab('anchors'); call('setTab', t); };
  const CMD = {
    'design.new': { l: 'New design', i: 'new', tip: 'A new design, starting from this theme', run: () => press('A new design, starting from this theme') },
    'design.copy': { l: 'Copy design', i: 'copy', tip: 'A copy of this design to change', run: () => press('A copy of this design to change') },
    'design.rename': { l: 'Rename…', i: 'rename', tip: 'Give this design a name', run: () => press('Give this design a name') },
    'design.delete': { l: 'Delete design', i: 'del', tip: 'Delete this design now (no asking: Undo brings it back for a little while)', run: () => press('Delete this design') },
    'file.save': { l: 'Save design file', i: 'dfile', tip: 'The whole design as one file (.abd.json), to keep, share or hand to Claude', run: () => call('saveDesignFile') },
    'file.open': { l: 'Open design file…', i: 'dopen', tip: 'Open a design file (.abd.json): the design comes back exactly', run: () => call('openDesignFile') },
    'save.svg': { l: 'Save as SVG', i: 'svg', tip: 'Vector: sharp at any size, at the paper’s real size', run: () => call('saveSvg') },
    'save.pdf': { l: 'Save as PDF', i: 'pdf', tip: 'A PDF the paper’s size', run: () => call('saveOut', 'pdf') },
    'save.png': { l: 'Save as image', i: 'img', tip: 'A PNG at the design’s DPI (it keeps its DPI, so it prints at the paper’s size)', run: () => call('saveOut', 'png') },
    'use': { l: 'Use on the printout', i: 'use', tip: 'Print with this border', run: () => { const b = $('#useCur'); if (b) b.click(); }, dis: () => !$('#useCur') },
    'undo': { l: 'Undo', i: 'undo', key: 'Ctrl+Z', tip: 'Undo the last change', run: () => call('undo') },
    'redo': { l: 'Redo', i: 'redo', key: 'Ctrl+Y', tip: 'Redo what was undone', run: () => call('redo') },
    'reset': { l: 'All back to theme', i: 'reset', tip: 'Every setting and picture back to the theme’s (placed pictures stay)', run: () => call('resetAll') },
    'b.page': { l: 'Page settings', i: 'page', tip: 'Paper, size and fit', run: () => openBorder('page') },
    'b.lines': { l: 'Lines', i: 'lines', tip: 'Line set, colours, weight', run: () => openBorder('lines') },
    'b.shape': { l: 'Shape', i: 'shape', tip: 'Straight, waves, scallops… how many and how deep', run: () => openBorder('shape') },
    'b.spots': { l: 'Spots', i: 'spots', tip: 'The pictures at the corners, centres and off-centres', run: () => openBorder('spots') },
    'b.flow': { l: 'Flow', i: 'flow', tip: 'Pictures flowing along the border', run: () => openBorder('flow') },
    'bw': { l: 'Black and white', i: 'bw', tip: 'Line art: black and white only', run: () => setS('bw', !S.bw), on: () => !!S.bw },
    'pts': { l: 'Show the 16 spots', i: 'eye', tip: 'Show the 16 spots (C1, M1, O1…)', run: () => setS('showPts', !S.showPts), on: () => !!S.showPts },
    'p.spots': { l: 'Spots (16 anchor points)', i: 'spots', tip: 'Anchor points: the 16 spots (corners, centres, off-centres)', run: () => openPics('spots') },
    'p.flow': { l: 'Flowing along', i: 'flow', tip: 'Anchor points: pictures taking turns along the border', run: () => openPics('flow') },
    'p.placed': { l: 'Placed', i: 'pics', tip: 'Anchor points: pictures placed anywhere on the page', run: () => openPics('placed') },
    'p.file': { l: 'Picture file…', i: 'file', tip: 'A picture file from this computer: kept in this design', run: () => { P_ && P_.open('pictures'); P_ && P_.tab && P_.tab('pictures', 'pics'); const b = document.querySelector('#pick button[title^="A picture file"]'); if (b) b.click(); } },
    'z.in': { l: 'Zoom in', i: 'zin', key: 'Ctrl+=', tip: 'Zoom in', run: () => V().step(1) },
    'z.out': { l: 'Zoom out', i: 'zout', key: 'Ctrl+-', tip: 'Zoom out', run: () => V().step(-1) },
    'z.fit': { l: 'Fit the page', i: 'fit', key: 'Ctrl+0', tip: 'The whole page on the screen', run: () => V().fit(), on: () => V().fitted },
    'z.one': { l: 'Actual size (100%)', i: 'one', key: 'Ctrl+1', tip: '100%: an inch on the page is an inch on a normal screen', run: () => V().zoom(1) },
    'pn.design': { l: 'Design (Design & save)', i: 'panel', tip: 'The Design tab of the Design & save panel', run: () => { P_ && P_.open('file'); P_ && P_.tab && P_.tab('file', 'design'); }, on: () => panelOpen('file') },
    'pn.border': { l: 'Settings panel', i: 'panel', tip: 'Show or shrink the Settings panel (page, lines, shape, spots, flow, text)', run: () => togglePanel('border'), on: () => panelOpen('border') },
    'pn.save': { l: 'Save & print (Design & save)', i: 'panel', tip: 'The Save & print tab of the Design & save panel', run: () => { P_ && P_.open('file'); P_ && P_.tab && P_.tab('file', 'save'); }, on: () => panelOpen('file') },
    'pn.anchors': { l: 'Anchor points (in Info)', i: 'panel', tip: 'The Anchor points tab of the Info panel', run: () => { P_ && P_.open('info'); if (window.ABD_infoTab) ABD_infoTab('anchors'); }, on: () => panelOpen('info') && !!(window.ABD_measure && ABD_measure.state.tab === 'anchors') },
    'pn.pictures': { l: 'Pictures panel', i: 'panel', tip: 'Show or shrink the Pictures panel', run: () => togglePanel('pictures'), on: () => panelOpen('pictures') },
    'pn.reset': { l: 'Panels back to where they started', i: 'reset', tip: 'Every panel back to its own side, open', run: () => P_ && P_.reset() },
    'ribbon': { l: 'Show the ribbon', i: 'panel', tip: 'Show or hide the ribbon (double-click a ribbon tab does the same)', run: () => { UI.collapsed = !UI.collapsed; keepUI(); paintRibbon(); }, on: () => !UI.collapsed },
    'view.preview': { l: 'Preview: hide all lines', i: 'eye', key: '\\', tip: 'Preview: see the page as it prints (WYSIWYG): every guide, measurement, anchor, zone and selection line hidden. Click again to bring them back', on: () => !!window.ABD_preview,
      run: () => { window.ABD_preview = !window.ABD_preview; document.body.classList.toggle('abd-preview', window.ABD_preview); if (typeof draw === 'function') draw(); } },
    'search': { l: 'Search commands', i: 'search', key: 'Alt+Q', tip: 'Find any command by name', run: () => sIn.focus() },
    'help.keys': { l: 'Keyboard shortcuts', i: 'keys', tip: 'The keys ABDCraft knows', run: () => showKeys() },
    'help.about': { l: 'About ABDCraft', i: 'help', tip: 'Art Border Design Craft', run: () => alert('ABDCraft – Art Border Design Craft\n\nParametric borders at full DPI (150 to 2400).\nEverything is kept in this browser as you work.') },
  };
  const panelOpen = (id) => { const l = P_ && P_.list().find((p) => p.id === id); return !!(l && l.open); };
  const togglePanel = (id) => P_ && P_.open(id, !panelOpen(id));
  // the DPIs, units and papers are commands too (so the search finds them)
  (V() ? V().DPIS : []).forEach((d) => { CMD['dpi.' + d] = { l: d + ' DPI', i: 'dpi', tip: `Work at ${d} dots an inch`, run: () => V().setDpi(d), on: () => V().dpi === d }; });
  (V() ? V().units() : []).forEach(([k, n]) => { CMD['unit.' + k] = { l: 'Units: ' + n, i: 'ruler', tip: 'Rulers and sizes in ' + n.toLowerCase(), run: () => V().setUnit(k), on: () => V().unit === k }; });
  Object.keys(PAPERS).forEach((k) => { CMD['paper.' + k] = { l: 'Paper: ' + (PAPER_NAMES[k] || k), i: 'page', tip: 'Use this paper', run: () => setS('paper', k), on: () => S.paper === k }; });
  CMD['orient.portrait'] = { l: 'Portrait', i: 'page', tip: 'Upright', run: () => setS('orient', 'portrait'), on: () => S.orient === 'portrait' };
  CMD['orient.landscape'] = { l: 'Landscape', i: 'page', tip: 'Turned on its side', run: () => setS('orient', 'landscape'), on: () => S.orient === 'landscape' };
  Object.entries(THEMES).forEach(([k, t]) => { CMD['theme.' + k] = { l: 'Theme: ' + t.name, i: 'shape', tip: 'Start from this theme', run: () => { call('snap'); call('applyTheme', k); call('refresh'); }, on: () => S.theme === k }; });
  const run = (id) => { const c = CMD[id]; if (!c || (c.dis && c.dis())) return false; c.run(); setTimeout(update, 0); return true; };

  // ---- the menus
  const MENUS = [
    ['File', ['design.new', 'design.copy', 'design.rename', 'design.delete', '-', 'file.open', 'file.save', '-', 'save.svg', 'save.pdf', 'save.png', '-', 'use']],
    ['Edit', ['undo', 'redo', '-', 'reset']],
    ['View', ['z.in', 'z.out', 'z.fit', 'z.one', '-', ['Units', () => Object.keys(CMD).filter((k) => k.startsWith('unit.'))], '-', 'pn.design', 'pn.border', 'pn.save', 'pn.anchors', 'pn.pictures', 'pn.reset', '-', 'ribbon']],
    ['Insert', ['p.file', 'pn.pictures', '-', 'p.spots', 'p.flow', 'p.placed']],
    ['Format', [['Theme', () => Object.keys(CMD).filter((k) => k.startsWith('theme.'))], ['Paper', () => Object.keys(CMD).filter((k) => k.startsWith('paper.'))], 'orient.portrait', 'orient.landscape',
      ['DPI', () => Object.keys(CMD).filter((k) => k.startsWith('dpi.'))], '-', 'b.page', 'b.lines', 'b.shape', 'b.spots', 'b.flow', '-', 'bw', 'pts']],
    ['Help', ['search', 'help.keys', '-', 'help.about']],
  ];

  // ---- the ribbon: tabs → groups → buttons (big: icon over label; small: icon beside label)
  const RIBBON = [
    ['home', 'Home', [['Design', ['design.new:big', 'design.copy', 'design.rename', 'design.delete']], ['History', ['undo', 'redo', 'reset']],
      ['Theme', ['@theme']], ['Save', ['save.svg', 'save.pdf', 'save.png']], ['Print', ['use:big']]]],
    ['border', 'Border', [['Settings', ['b.page:big', 'b.lines:big', 'b.shape:big', 'b.spots:big', 'b.flow:big', 'b.text:big']], ['Look', ['bw', 'pts']], ['Theme', ['@theme']]]],
    ['pictures', 'Pictures', [['Anchor points', ['p.spots:big', 'p.flow:big', 'p.placed:big']], ['Pictures', ['pn.pictures:big', 'p.file:big']], ['Clip art', ['c.import:big', 'c.export:big']]]],
    ['page', 'Page', [['Paper', ['@paper', 'orient.portrait', 'orient.landscape']], ['Resolution', ['@dpi']], ['Measure', ['@unit', 'm.show', 'pn.info']]]],
    ['view', 'View', [['Zoom', ['z.in:big', 'z.out:big', 'z.fit', 'z.one']], ['Panels', ['pn.design', 'pn.border', 'pn.save', 'pn.anchors', 'pn.pictures', 'pn.reset']], ['Ribbon', ['ribbon']]]],
  ];

  const css = `
  #abd-top { flex: none; background: #fff; border-bottom: 1px solid #d6dbe3; font: 13px system-ui, "Segoe UI", sans-serif; }
  #abd-top button { font: inherit; }
  .atb { display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 8px; background: #2b313b; color: #e8ecf2; }
  .atb .mark { font: 800 12px system-ui; letter-spacing: .06em; padding: 4px 7px; border-radius: 6px; color: #fff; background: linear-gradient(135deg, #8e4ec6, #2453c7); }
  .atb .q { display: flex; gap: 1px; } .atb .q button, .atb .chip { border: 0; background: none; color: inherit; padding: 5px; border-radius: 5px; cursor: pointer; display: grid; place-items: center; }
  .atb .q button:hover { background: rgba(255,255,255,.12); } .atb .sep { width: 1px; height: 18px; background: #4a525e; margin: 0 4px; }
  .atb .ttl { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .atb .ttl small { font-weight: 400; color: #aab3c0; margin-left: 8px; }
  .atb .sp { flex: 1; }
  .asrch { position: relative; width: min(340px, 30vw); } .asrch input { width: 100%; height: 26px; border-radius: 6px; border: 1px solid #4a525e; background: #3a414c; color: #fff; padding: 0 56px 0 28px; font: inherit; outline: none; }
  .asrch input:focus { background: #fff; color: #1d2330; border-color: #8ab0ff; } .asrch .si { position: absolute; left: 7px; top: 4px; color: #aab3c0; pointer-events: none; }
  .asrch kbd { position: absolute; right: 7px; top: 5px; font: 11px system-ui; color: #aab3c0; }
  .asrch .res { position: absolute; top: 30px; left: 0; right: 0; background: #fff; color: #1d2330; border: 1px solid #c9cedb; border-radius: 8px; box-shadow: 0 8px 26px rgba(0,0,0,.25); padding: 4px; z-index: 90; max-height: 60vh; overflow: auto; }
  .atb .chip { white-space: nowrap; font-size: 11.5px; padding: 3px 8px; border: 1px solid #4a525e; } .atb .chip:hover { background: rgba(255,255,255,.12); }
  .amb { display: flex; align-items: center; gap: 0; height: 28px; padding: 0 4px; background: #f3f5f8; border-bottom: 1px solid #e1e5eb; }
  .amb > button { border: 0; background: none; padding: 4px 10px; border-radius: 5px; cursor: pointer; color: #1d2330; }
  .amb > button:hover, .amb > button.open { background: #dfe6f3; } .amb .sp { flex: 1; }
  .amb .rbt { display: flex; gap: 2px; } .amb .rbt button { border: 0; background: none; padding: 4px 12px; cursor: pointer; color: #3b4352; border-bottom: 2px solid transparent; }
  .amb .rbt button[aria-selected="true"] { color: #2453c7; border-bottom-color: #2453c7; font-weight: 600; } .amb .rbt button:hover { background: #e6ebf4; }
  .arb { display: flex; align-items: stretch; height: 94px; background: #f7f8fa; border-bottom: 1px solid #d9dde4; position: relative; }
  .arb-in { flex: 1; min-width: 0; display: flex; align-items: stretch; padding: 3px 4px 0; overflow: hidden; scroll-behavior: smooth; }
  .arb-sc { flex: none; width: 20px; border: 0; background: #e3e7ee; color: #2b313b; cursor: pointer; font: 700 18px system-ui; padding: 0; display: none; }
  .arb-sc:hover { background: #dfe6f3; color: #2453c7; } .arb-sc[disabled] { opacity: .3; cursor: default; background: #eceef2; } .arb.over .arb-sc { display: block; }
  .arb-sc.l { border-right: 1px solid #d9dde4; } .arb-sc.r { border-left: 1px solid #d9dde4; }
  .arb.collapsed { display: none; }
  .agrp { flex: none; display: flex; flex-direction: column; border-right: 1px solid #dde1e7; padding: 0 7px; }
  .agrp .gb { flex: 1; display: flex; align-items: flex-start; gap: 2px; }
  .agrp .col { display: flex; flex-direction: column; gap: 1px; justify-content: flex-start; } .agrp .col > * { height: 23px; min-height: 0; box-sizing: border-box; margin: 0 !important; }
  .arb-in input[type=number], .arb-in input[type=text], .arb-in select { height: 21px; box-sizing: border-box; padding-top: 0; padding-bottom: 0; }
  .arb-in input[type=color] { height: 20px; }
  .agrp .gl { font-size: 10.5px; color: #7a8294; text-align: center; padding: 1px 0 3px; white-space: nowrap; }
  .rbtn { border: 1px solid transparent; background: none; border-radius: 4px; cursor: pointer; color: #1d2330; display: flex; align-items: center; gap: 5px; padding: 1px 6px; height: 21px; white-space: nowrap; font-size: 12px !important; }
  .rbtn svg { color: #3b4352; flex: none; } .rbtn.on svg { color: #173a91; }
  .rbtn:hover { background: #e6ebf4; border-color: #c9d5ec; } .rbtn.on { background: #dbe6fd; border-color: #9fb9ef; color: #173a91; }
  .rbtn.big { flex-direction: column; justify-content: center; padding: 3px 5px; min-width: 50px; height: 69px; gap: 3px; } .rbtn.big span { font-size: 11.5px; }
  .rbtn[disabled] { opacity: .4; cursor: default; }
  .agrp select { font: 12px system-ui; padding: 3px 4px; border: 1px solid #c9cedb; border-radius: 5px; max-width: 190px; margin: 2px 0; }
  /* DPI and units live in the status bar, compact */
  #abd-status .dbar { display: flex; align-items: center; gap: 8px; height: auto; padding: 0; margin: 0; border: 0; background: none; color: inherit; font: inherit; flex: none; }
  #abd-status .dbar label { display: flex; align-items: center; gap: 4px; margin: 0; } #abd-status .dbar label span { opacity: .8; font-size: 11px; }
  #abd-status .dbar select { height: 20px; font: 11.5px system-ui; padding: 0 2px; border-radius: 4px; border: 1px solid rgba(255,255,255,.28); background: rgba(255,255,255,.1); color: #fff; max-width: 118px; }
  #abd-status .dbar select option { color: #1d2330; background: #fff; }
  #abd-status .dbar > label:nth-of-type(3), #abd-status .dbar > button, #abd-status .dbar .dinfo, #abd-status .dbar .dread { display: none; }
  .amenu { position: fixed; z-index: 95; background: #fff; border: 1px solid #c9cedb; border-radius: 8px; box-shadow: 0 8px 26px rgba(0,0,0,.22); padding: 4px; min-width: 230px; font: 12.5px system-ui, "Segoe UI", sans-serif; }
  .amenu .mi { display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-radius: 5px; cursor: pointer; color: #1d2330; outline: none; position: relative; }
  .amenu .mi:hover, .amenu .mi:focus { background: #eef3fe; } .amenu .mi.dis { opacity: .45; cursor: default; background: none; }
  .amenu .mi .k { margin-left: auto; color: #8a93a5; font-size: 11px; padding-left: 16px; } .amenu .mi .ck { width: 14px; color: #2453c7; }
  .amenu .mi .ic { color: #4b5366; display: grid; } .amenu hr { border: 0; border-top: 1px solid #e3e7ee; margin: 3px 4px; }
  #abd-status { flex: none; display: flex; align-items: center; gap: 14px; height: 26px; padding: 0 10px; background: #3b3f8f; color: #eef0ff; font: 12px system-ui, "Segoe UI", sans-serif; white-space: nowrap; overflow: hidden; }
  #abd-status .it { opacity: .92; } #abd-status b { font-weight: 600; } #abd-status .sp { flex: 1; }
  #abd-status .ptr { font: 11.5px ui-monospace, Consolas, monospace; opacity: .9; }
  #abd-status button { border: 0; background: none; color: inherit; cursor: pointer; padding: 1px 6px; border-radius: 4px; font: inherit; } #abd-status button:hover { background: rgba(255,255,255,.16); }
  #abd-status .spg { display: flex; align-items: center; gap: 4px; } #abd-status .ssel { height: 20px; font: 11.5px system-ui; padding: 0 2px; border-radius: 4px; border: 1px solid rgba(255,255,255,.28); background: rgba(255,255,255,.1); color: #fff; max-width: 150px; }
  #abd-status .ssel option { color: #1d2330; background: #fff; } #abd-status .sbtn { display: flex; align-items: center; gap: 4px; } #abd-status .sbtn.on { background: rgba(255,255,255,.22); }
  #abd-status input[type=range] { flex: none; width: 120px; accent-color: #c7d2fe; } #abd-status .zp { min-width: 40px; text-align: right; }
  #p-design h1 { display: none; }
  #stage .dread { display: none; }
  #stage { grid-template-rows: minmax(0, 1fr) !important; }`;
  document.head.append(E('style', {}, css + `
  .atb .pvtop { display: inline-flex; align-items: center; gap: 5px; margin-left: 8px; height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid rgba(255,255,255,.35); background: transparent; color: #fff; font: 600 12px system-ui, "Segoe UI", sans-serif; cursor: pointer; }
  .atb .pvtop:hover { background: rgba(255,255,255,.14); }
  .atb .pvtop.on, #abd-status .abd-pv.on { background: #ffd43b; color: #1d2330; border-color: #ffd43b; }`));

  // ---- the heading bar
  const qb = (id) => { const c = CMD[id]; return E('button', { type: 'button', title: c.tip + (c.key ? ` (${c.key})` : ''), 'aria-label': c.l, html: ico(c.i, 16), onclick: () => run(id) }); };
  const sIn = E('input', { type: 'search', placeholder: 'Search commands', 'aria-label': 'Search commands', title: 'Find any command by name (Alt+Q)' });
  const sRes = E('div', { class: 'res', hidden: '' });
  const ttl = E('div', { class: 'ttl' });
  const dpiChip = E('button', { class: 'chip', type: 'button', title: 'The design’s DPI: click to change it (in the status bar)', onclick: () => { const d = document.querySelector('#abd-status .dbar select'); if (d) { d.focus(); if (d.showPicker) try { d.showPicker(); } catch { /* needs a click */ } } } });
  // Preview (WYSIWYG): one click hides every line that never prints, again brings them back; beside the search and in the status bar
  const pvBtn = (cls) => { const b = E('button', { type: 'button', class: cls + ' abd-pv', title: 'Preview: see the page as it prints, every guide and line hidden (\\). Click again to show them', 'aria-label': 'Preview: hide all lines', onclick: () => run('view.preview') });
    b.innerHTML = ico('eye', 15) + '<span>Preview</span>'; return b; };
  const pvTop = pvBtn('pvtop');
  const tb = E('div', { class: 'atb' },
    E('span', { class: 'mark', title: 'ABDCraft – Art Border Design Craft' }, 'ABD'),
    E('div', { class: 'q' }, qb('undo'), qb('redo'), qb('save.svg'), qb('save.png'), qb('save.pdf')), E('span', { class: 'sep' }),
    ttl, E('span', { class: 'sp' }),
    E('div', { class: 'asrch' }, E('span', { class: 'si', html: ico('search', 16) }), sIn, E('kbd', {}, 'Alt+Q'), sRes), pvTop,
    E('span', { class: 'sp' }), dpiChip, qb('help.keys'));

  // ---- the menu bar + the ribbon tabs
  let menuEl = null, menuBtn = null;
  const closeM = () => { if (menuEl) menuEl.remove(); menuEl = null; if (menuBtn) menuBtn.classList.remove('open'); menuBtn = null; };
  function menuItems(list, box) {
    list.forEach((it) => {
      if (it === '-') { box.append(E('hr')); return; }
      if (Array.isArray(it)) {   // a sub-list, opened beside
        const [label, ids] = it;
        const mi = E('div', { class: 'mi', tabindex: '-1', title: label }, E('span', { class: 'ck' }), E('span', { class: 'ic', html: ico('page', 15) }), label, E('span', { class: 'k' }, '▸'));
        const open = () => { box.querySelectorAll(':scope > .amenu').forEach((m) => m.remove()); const r = mi.getBoundingClientRect(); const sub = E('div', { class: 'amenu' }); menuItems(ids(), sub); box.append(sub);
          sub.style.left = Math.min(r.right + 2, innerWidth - 250) + 'px'; sub.style.top = Math.min(r.top - 4, innerHeight - sub.offsetHeight - 8) + 'px'; };
        mi.addEventListener('mouseenter', open); mi.addEventListener('click', open); box.append(mi); return;
      }
      const c = CMD[it]; if (!c) return; const dis = c.dis && c.dis();
      box.append(E('div', { class: 'mi' + (dis ? ' dis' : ''), tabindex: '-1', title: c.tip, onclick: (e) => { e.stopPropagation(); if (dis) return; closeM(); run(it); } },
        E('span', { class: 'ck' }, c.on && c.on() ? '✓' : ''), E('span', { class: 'ic', html: ico(c.i, 15) }), c.l, c.key ? E('span', { class: 'k' }, c.key) : null));
    });
  }
  function openMenu(btn, list) {
    closeM(); menuBtn = btn; btn.classList.add('open');
    menuEl = E('div', { class: 'amenu', role: 'menu' }); menuItems(list, menuEl); document.body.append(menuEl);
    const r = btn.getBoundingClientRect(); menuEl.style.left = r.left + 'px'; menuEl.style.top = r.bottom + 2 + 'px';
  }
  const mb = E('div', { class: 'amb', role: 'menubar' });
  MENUS.forEach(([name, list]) => {
    const b = E('button', { type: 'button', title: name + ' menu' }, name);
    b.addEventListener('click', (e) => { e.stopPropagation(); if (menuBtn === b) closeM(); else openMenu(b, list); });
    b.addEventListener('mouseenter', () => { if (menuEl && menuBtn !== b) openMenu(b, list); });
    mb.append(b);
  });
  const rtabs = E('div', { class: 'rbt', role: 'tablist', title: 'The ribbon (double-click a tab to hide or show it)' });
  RIBBON.forEach(([k, name]) => rtabs.append(E('button', { type: 'button', role: 'tab', 'data-rt': k, title: `${name} ribbon`,
    onclick: () => { UI.tab = k; if (UI.collapsed) UI.collapsed = false; keepUI(); paintRibbon(); }, ondblclick: () => { UI.collapsed = !UI.collapsed; keepUI(); paintRibbon(); } }, name)));
  mb.append(E('span', { class: 'sp' }), rtabs, E('button', { type: 'button', title: 'Show or hide the ribbon', onclick: () => run('ribbon'), id: 'abd-rtog' }, '▴'));
  addEventListener('click', (e) => { if (menuEl && !menuEl.contains(e.target)) closeM(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuEl) { closeM(); } });

  // ---- the ribbon body
  const rin = E('div', { class: 'arb-in' });
  const scr = (d) => { rin.scrollBy({ left: d * Math.max(120, rin.clientWidth * 0.6) }); };
  const scL = E('button', { type: 'button', class: 'arb-sc l', title: 'Scroll the ribbon left', onclick: () => scr(-1) }, '‹'), scR = E('button', { type: 'button', class: 'arb-sc r', title: 'Scroll the ribbon right', onclick: () => scr(1) }, '›');
  const rb = E('div', { class: 'arb' }, scL, rin, scR);
  const scrollers = () => { const over = rin.scrollWidth > rin.clientWidth + 1; rb.classList.toggle('over', over); scL.disabled = rin.scrollLeft <= 1; scR.disabled = rin.scrollLeft + rin.clientWidth >= rin.scrollWidth - 1; };
  rin.addEventListener('scroll', scrollers); addEventListener('resize', () => requestAnimationFrame(scrollers));
  rin.addEventListener('wheel', (e) => { if (rin.scrollWidth <= rin.clientWidth || e.ctrlKey) return; e.preventDefault(); rin.scrollBy({ left: (e.deltaY || e.deltaX) > 0 ? 80 : -80, behavior: 'auto' }); }, { passive: false });
  const sel = (opts, cur, onch, tip) => { const s = E('select', { title: tip, onchange: () => onch(s.value) }, opts.map(([v, l]) => E('option', { value: v, ...(String(cur) === String(v) ? { selected: '' } : {}) }, l))); return s; };
  const CTL = {}, HOOKS = [];   // controls and refreshers other parts add (window.ABD.addCtl / onUpdate)
  function rbtn(spec) {
    if (CTL[spec]) return CTL[spec]();
    if (spec === '@theme') return sel(Object.entries(THEMES).map(([k, t]) => [k, t.name]), S.theme, (v) => run('theme.' + v), 'The theme this design starts from');
    if (spec === '@paper') return sel(Object.keys(PAPERS).map((k) => [k, PAPER_NAMES[k] || k]), S.paper, (v) => run('paper.' + v), 'The paper');
    if (spec === '@dpi') return E('div', { class: 'col' }, E('div', { class: 'gb' }, V().DPIS.map((d) => rbtn('dpi.' + d))));
    if (spec === '@unit') return sel(V().units(), V().unit, (v) => run('unit.' + v), 'The rulers’ unit, and every size in the panels');
    const [id, kind] = spec.split(':'), c = CMD[id]; if (!c) return null;
    const b = E('button', { type: 'button', class: 'rbtn' + (kind === 'big' ? ' big' : '') + (c.on && c.on() ? ' on' : ''), title: c.tip + (c.key ? ` (${c.key})` : ''), 'data-cmd': id,
      html: ico(c.i, kind === 'big' ? 24 : 16) + `<span>${c.l.replace(/^(Units|Paper|Theme): /, '')}</span>`, onclick: () => run(id) });
    if (c.dis && c.dis()) b.disabled = true; return b;
  }
  function paintRibbon() {
    rtabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rt === UI.tab && !UI.collapsed)));
    rb.classList.toggle('collapsed', !!UI.collapsed); $('#abd-rtog').textContent = UI.collapsed ? '▾' : '▴';
    rin.innerHTML = ''; rin.scrollLeft = 0; const t = RIBBON.find((r) => r[0] === UI.tab) || RIBBON[0];
    t[2].forEach(([gname, items]) => {
      const smalls = [], gb = E('div', { class: 'gb' });
      const flush = () => { if (smalls.length) { for (let i = 0; i < smalls.length; i += 3) gb.append(E('div', { class: 'col' }, smalls.slice(i, i + 3))); smalls.length = 0; } };
      items.forEach((sp) => { const el = rbtn(sp); if (!el) return; if (el.classList && el.classList.contains('big')) { flush(); gb.append(el); } else smalls.push(el); }); flush();
      rin.append(E('div', { class: 'agrp' }, gb, E('div', { class: 'gl' }, gname)));
    });
    requestAnimationFrame(scrollers);   // the ribbon keeps one height: the page does not move
  }

  // ---- the status bar
  const st = { name: E('b'), paper: E('span', { class: 'it', title: 'The paper' }), dpi: E('span', { class: 'it', title: 'The page in pixels at the design’s DPI' }), ptr: E('span', { class: 'ptr', title: 'Where the pointer is on the page' }) };
  const zr = E('input', { type: 'range', min: '0', max: '100', title: 'Zoom', 'aria-label': 'Zoom' }), zp = E('span', { class: 'zp' });
  const Z0 = Math.log(0.1), Z1 = Math.log(16); const toR = (k) => Math.round((Math.log(k) - Z0) / (Z1 - Z0) * 100), fromR = (r) => Math.exp(Z0 + (Z1 - Z0) * r / 100);
  zr.addEventListener('input', () => { V().zoom(+fromR(+zr.value).toFixed(3)); });
  // the page, like Office's status bar: paper, turned, DPI, units, size; then the pointer; then guides, Info and zoom
  const pSel = E('select', { class: 'ssel', title: 'The paper', 'aria-label': 'Paper', onchange: () => run('paper.' + pSel.value) }, Object.keys(PAPERS).map((k) => E('option', { value: k }, PAPER_NAMES[k] || k)));
  const oBtn = E('button', { type: 'button', class: 'sbtn', title: 'Portrait or landscape: click to turn the page', onclick: () => run(S.orient === 'landscape' ? 'orient.portrait' : 'orient.landscape') });
  const pvBot = pvBtn('sbtn');
  const gBtn = E('button', { type: 'button', class: 'sbtn', title: 'Guides & measurements on the page (Ctrl+;)', onclick: () => run('m.show') });
  const iBtn = E('button', { type: 'button', class: 'sbtn', title: 'The Info panel: anchor points, object, page, what is shown', onclick: () => run('pn.info') });
  st.paper = E('span', { class: 'spg' }, pSel, oBtn);
  const status = E('footer', { id: 'abd-status' }, st.name, st.paper, st.dpi, E('span', { class: 'sp' }), st.ptr, E('span', { class: 'sp' }), pvBot, gBtn, iBtn,
    E('button', { type: 'button', title: 'Zoom out (Ctrl+−)', onclick: () => run('z.out') }, '−'), zr, E('button', { type: 'button', title: 'Zoom in (Ctrl+=)', onclick: () => run('z.in') }, '+'), zp,
    E('button', { type: 'button', title: 'Fit the page (Ctrl+0)', onclick: () => run('z.fit') }, 'Fit'));

  // ---- put it all in
  const top = E('header', { id: 'abd-top' }, tb, mb, rb);
  const main = $('#abd-main') || $('#stage');
  main.parentNode.insertBefore(top, main); main.after(status);
  const dbar = $('#dbar'); if (dbar) status.insertBefore(dbar, st.dpi);
  gBtn.innerHTML = ico('ruler', 15) + '<span>Guides</span>'; iBtn.innerHTML = ico('info', 15) + '<span>Info</span>';   // DPI and units, compact in the status bar

  function update() {
    const nm = (typeof design !== 'undefined' && design && design.name) || 'Border';
    ttl.innerHTML = ''; ttl.append(document.createTextNode(nm + ' – ABDCraft'), E('small', {}, 'Kept in this browser'));
    document.title = nm + ' – ABDCraft';
    st.name.textContent = nm; pSel.value = S.paper; const land = S.orient === 'landscape'; oBtn.innerHTML = `<svg width="${land ? 16 : 12}" height="${land ? 12 : 16}" viewBox="0 0 ${land ? 16 : 12} ${land ? 12 : 16}"><rect x="1" y="1" width="${land ? 14 : 10}" height="${land ? 10 : 14}" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span>${land ? 'Landscape' : 'Portrait'}</span>`;
    gBtn.classList.toggle('on', !!(CMD['m.show'] && CMD['m.show'].on()));
    for (const b of [pvTop, pvBot]) { b.classList.toggle('on', !!window.ABD_preview); b.setAttribute('aria-pressed', String(!!window.ABD_preview)); }
    const inf = V() ? V().info() : ''; const px = (inf.match(/[\d,]+ × [\d,]+ px/) || [''])[0];
    st.dpi.textContent = px; dpiChip.textContent = `${V() ? V().dpi : 300} DPI`;
    if (V()) { const k = V().k; zr.value = toR(k); zp.textContent = Math.round(k * 100) + '%'; }
    rb.querySelectorAll('[data-cmd]').forEach((b) => { const c = CMD[b.dataset.cmd]; b.classList.toggle('on', !!(c.on && c.on())); b.disabled = !!(c.dis && c.dis()); });
    HOOKS.forEach((f) => { try { f(); } catch (e) { console.warn('ABDCraft:', e); } });
    rb.querySelectorAll('select').forEach((s) => { const t = s.title; if (t.startsWith('The theme')) s.value = S.theme; else if (t === 'The paper') s.value = S.paper; else if (t.startsWith('The rulers')) s.value = V().unit; });
  }
  const prevAfter = window.ABD_after;
  window.ABD_after = () => { if (prevAfter) prevAfter(); update(); };
  const v = $('#view'); const dr = () => $('#stage .dread');
  if (v) { v.addEventListener('pointermove', () => { const d = dr(); if (d) st.ptr.textContent = d.textContent; }); v.addEventListener('pointerleave', () => { st.ptr.textContent = ''; }); }

  // ---- Search commands
  function search() {
    const q = sIn.value.trim().toLowerCase(); sRes.innerHTML = '';
    if (!q) { sRes.hidden = true; return; }
    const hits = Object.entries(CMD).filter(([, c]) => (c.l + ' ' + c.tip).toLowerCase().includes(q)).slice(0, 14);
    sRes.hidden = false;
    if (!hits.length) { sRes.append(E('div', { class: 'mi dis' }, 'Nothing by that name')); return; }
    menuItems(hits.map(([id]) => id), sRes);
    sRes.querySelectorAll('.mi').forEach((m) => m.addEventListener('click', () => { sIn.value = ''; sRes.hidden = true; sIn.blur(); }));
    sRes.querySelector('.mi').classList.add('first');
  }
  sRes.className = 'res amenu'; sRes.style.position = 'absolute';
  sIn.addEventListener('input', search);
  sIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const f = sRes.querySelector('.mi:not(.dis)'); if (f) f.click(); }
    else if (e.key === 'Escape') { sIn.value = ''; search(); sIn.blur(); }
    else if (e.key === 'ArrowDown') { const f = sRes.querySelector('.mi'); if (f) { e.preventDefault(); f.focus(); } }
  });
  sRes.addEventListener('keydown', (e) => { const its = [...sRes.querySelectorAll('.mi')], i = its.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = its[i + (e.key === 'ArrowDown' ? 1 : -1)]; (n || sIn).focus(); } else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); its[i].click(); } });
  sIn.addEventListener('blur', () => setTimeout(() => { if (!sRes.contains(document.activeElement)) sRes.hidden = true; }, 150));

  // ---- keys
  addEventListener('keydown', (e) => {
    const inField = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range';
    if (e.altKey && e.key.toLowerCase() === 'q') { e.preventDefault(); sIn.focus(); sIn.select(); return; }
    if (!(e.ctrlKey || e.metaKey) || inField) return;
    const k = e.key;
    if (k === '=' || k === '+') { e.preventDefault(); run('z.in'); } else if (k === '-') { e.preventDefault(); run('z.out'); }
    else if (k === '0') { e.preventDefault(); run('z.fit'); } else if (k === '1') { e.preventDefault(); run('z.one'); }
  });
  function showKeys() {
    alert(['Ctrl+Z  Undo', 'Ctrl+Y  Redo', 'Ctrl+=  Zoom in', 'Ctrl+−  Zoom out', 'Ctrl+0  Fit the page', 'Ctrl+1  Actual size', 'Ctrl+wheel  Zoom where you point', 'Alt+Q  Search commands',
      '', 'Panels: drag a title bar to move it; let go at the left or right edge to snap it; ▁ shrinks it to a tab.'].join('\n'));
  }

  window.ABD = { run, commands: () => Object.entries(CMD).map(([id, c]) => ({ id, label: c.l, tip: c.tip, key: c.key || '' })),
    // for other parts of ABDCraft: their own commands, ribbon tabs, menu items, ribbon controls, and a refresher
    addCmd: (id, def) => { CMD[id] = def; }, ico: (k, sz) => ico(k, sz), icons: P,
    addTab: (key, name, groups, after) => { const i = RIBBON.findIndex((r) => r[0] === after); RIBBON.splice(i >= 0 ? i + 1 : RIBBON.length, 0, [key, name, groups]);
      const b = E('button', { type: 'button', role: 'tab', 'data-rt': key, title: `${name} ribbon`, onclick: () => { UI.tab = key; UI.collapsed = false; keepUI(); paintRibbon(); }, ondblclick: () => { UI.collapsed = !UI.collapsed; keepUI(); paintRibbon(); } }, name);
      const nb = rtabs.querySelector(`[data-rt="${after}"]`); if (nb) nb.after(b); else rtabs.append(b); paintRibbon(); },
    addMenuItem: (menu, id, at) => { const m = MENUS.find((x) => x[0] === menu); if (m) m[1].splice(at == null ? m[1].length : at, 0, id); },
    addGroup: (tab, name, ids, at) => { const r = RIBBON.find((x) => x[0] === tab); if (r && !r[2].some((g) => g[0] === name)) { if (at != null) r[2].splice(at, 0, [name, ids]); else r[2].push([name, ids]); paintRibbon(); } },   // at: where in the tab (0 = first)
    addCtl: (name, fn) => { CTL[name] = fn; }, onUpdate: (f) => HOOKS.push(f), update: () => update(), repaint: () => { paintRibbon(); update(); },
    get tab() { return UI.tab; } };
  paintRibbon(); update();
  void has;
})();
