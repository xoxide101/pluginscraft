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
      code: "# CraftTest: our own 3D-printer test piece, 40 x 40 mm. Each feature checks one thing a printer can get wrong.\nunits(\"mm\")\n# round holes and pins use 64 sides: within 0.005 mm of a true circle (a printer holds about 0.1 mm)\n# the plate, corners rounded: first layer, elephant's foot\n_base = box(40, 40, 2, z0=0) | bevel(vertical, 2)\n# holes 3, 4, 5, 6 mm lying down: are they round, do their tops sag?\n_holes = box(28, 7, 10, z0=2) | move(-5, 15, 0)\n  | cut(cyl(1.5, 10, axis=y, segs=64), at=(-15, 15, 7))\n  | cut(cyl(2.0, 10, axis=y, segs=64), at=(-9.5, 15, 7))\n  | cut(cyl(2.5, 10, axis=y, segs=64), at=(-3, 15, 7))\n  | cut(cyl(3.0, 10, axis=y, segs=64), at=(4, 15, 7))\n# pins 2, 3, 4 mm: thin towers, stringing between them\n_pins = cyl(1.0, 10, segs=64, z0=2, at=(11, 15, 0)) | add(cyl(1.5, 10, segs=64, z0=2, at=(13.8, 15, 0))) | add(cyl(2.0, 10, segs=64, z0=2, at=(17.4, 15, 0)))\n# a bridge: two pillars and an 18 mm span with nothing under it\n_bridge = box(3, 6, 10, z0=2, at=(-17, 2, 0)) | add(box(3, 6, 10, z0=2, at=(3, 2, 0))) | add(box(23, 6, 1.6, z0=12, at=(-7, 2, 0)))\n# overhangs leaning out 30, 45 and 60 degrees\n_ov = extrude2d([(0, 0), (3, 0), (3 + 6 * tan(30 * pi / 180), 6), (0, 6)], 0, 3)\n  | add(extrude2d([(0, 0), (3, 0), (9, 6), (0, 6)], 4, 7))\n  | add(extrude2d([(0, 0), (3, 0), (3 + 6 * tan(60 * pi / 180), 6), (0, 6)], 8, 11))\n  | rot(90, 0, 0) | move(6.5, 8, 2)\n# thin walls 0.4, 0.8, 1.2 mm\n_walls = box(0.4, 8, 8, z0=2, at=(-17, -9, 0)) | add(box(0.8, 8, 8, z0=2, at=(-14, -9, 0))) | add(box(1.2, 8, 8, z0=2, at=(-10.5, -9, 0)))\n# a spike (does it cool, or melt?) and a dome (smooth curved top)\n_spike = cone(3.5, 0.3, 12, segs=64, z0=2, at=(-4, -9.5, 0))\n_dome = sphere(4.5, segs=48) | intersect(box(10, 10, 5, z0=0)) | move(11, -11, 2)\ntest = _base | add(_holes) | add(_pins) | add(_bridge) | add(_ov) | add(_walls) | add(_spike) | add(_dome)\n  | mat(\"pla_orange\", color=(0.95, 0.45, 0.10), roughness=0.5)\n# raised lettering (a second colour if your printer has one)\nlabel = text3d(\"CRAFT\", height=5, depth=0.6) | move(-5, -17, 0) | align_z0(2)\n  | mat(\"pla_white\", color=(0.95, 0.95, 0.95), roughness=0.5)\n" },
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

  // ------------------------------------------------------------------ build: code → a result (keep it, ask it for files, free it)
  async function build(code, o = {}) {
    const engine = await load(), s = engine.createSession(), t0 = performance.now();
    try {
      const out = s.eval(String(code || ''), o.unit ? { unit: o.unit } : {});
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

  window.CraftForma = { EXAMPLES, load, build, bytes, free, open, solid: solidAll };
})();
