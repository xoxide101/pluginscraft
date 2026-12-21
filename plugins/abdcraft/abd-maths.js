/* ABDCraft: 🔬 Maths. One generated piece, every step from recipe to picture, with the real numbers in each formula:
     1 the recipe (what you set)        → 2 the recipe code and the Recipe ID (SHA-256 of the recipe)
     3 slider positions → values        → 4 the seed number          → 5 the random numbers (Park–Miller)
     6 the choices the seed made        → 7 the layers drawn          → 8 the SVG and its Art ID (SHA-256), made twice to check
   Change any number on the left and every step follows. Sweep one setting to see how it behaves. Edit the slider ranges
   and the rules (kept in this browser; ↺ puts the shipped ones back). “Save .md” writes all of it as a Markdown file.
   The same maths is written down in MATHS.md. */
(function () {
  'use strict';
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) { if (v == null || v === false) continue; if (n.startsWith('on')) e[n] = v; else if (n === 'style') e.style.cssText = v; else e.setAttribute(n, v === true ? '' : v); } k.flat(9).forEach((c) => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
  const MOD = 2147483647, MUL = 16807, PRIME = 7919, PART = 101;
  const f4 = (v) => (Number.isInteger(v) ? String(v) : (+v).toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
  const clone = (o) => JSON.parse(JSON.stringify(o || {}));

  // everything about one recipe, worked out step by step (no drawing on screen: used by the window and by .md files)
  function work(g0) {
    const G = window.ABD_gen, geo = window.ABD_geo, g = clone(g0); g.kind = 'deco'; delete g.trace; delete g.name;
    const fam = geo.shapes[g.fam], S = geo.settingsOf('deco', g.fam), out = { g, fam, S };
    out.code = G.codeOf(g); out.canon = G.canon(G.recipeOf({ gen: g })); out.rid = G.sha256(out.canon);
    out.vals = S.map((s) => { const [k, l, mn, nm, mx, tip, int] = s, v = Math.max(-100, Math.min(100, +(g.v || {})[k] || 0)), t = v / 100, raw = t < 0 ? nm + (nm - mn) * t : nm + (mx - nm) * t, val = int ? Math.round(raw) : raw;
      const how = v === 0 ? `0 → normal = ${f4(nm)}` : t < 0 ? `${f4(nm)} + (${f4(nm)} − ${f4(mn)}) × ${f4(t)} = ${f4(raw)}` : `${f4(nm)} + (${f4(mx)} − ${f4(nm)}) × ${f4(t)} = ${f4(raw)}`;
      return { k, l, mn, nm, mx, tip, int: !!int, v, val, how: how + (int && raw !== val ? ` → whole number ${val}` : '') }; });
    const trace = []; const a = geo.make({ ...g, trace }); out.trace = trace;
    out.svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}">${a.css ? `<style>${a.css}</style>` : ''}${a.body}</svg>`;
    out.aid = G.sha256((a.css || '') + a.body); const again = geo.make(clone(g)); out.aid2 = G.sha256((again.css || '') + again.body); out.bytes = a.body.length;
    out.seed = trace.find((t) => t.t === 'seed'); out.choices = trace.filter((t) => t.t === 'c'); out.parts = trace.filter((t) => t.t === 'part');
    out.draws = {}; trace.filter((t) => t.t === 'r').forEach((t) => (out.draws[t.where] = out.draws[t.where] || []).push(t.v));
    return out; }

  // the steps, as Markdown (Save .md, and the pack’s info files)
  function mdOf(g0, name) { const w = work(g0), s = w.seed || {};
    const L = [`# The maths of ${name || (w.fam && w.fam.l) || w.g.fam}`, '', `Shape family \`${w.g.fam}\` (${(w.fam && w.fam.l) || ''}) · look ${w.g.mode && w.g.mode !== 'colour' ? w.g.mode : w.g.look || 'shaded'} · made by ABDCraft`, '',
      '## 1. The recipe', '', 'What was set: the family, the batch seed, the look and each slider’s position (−100 … 0 … +100; 0 = normal).', '', '```json', JSON.stringify(w.g, null, 1), '```', '',
      '## 2. Recipe code and Recipe ID', '', `Recipe code: \`${w.code}\``, '', 'Recipe ID = SHA-256 of the recipe written canonically (keys sorted, no spaces):', '', '```', w.canon, '```', '', `Recipe ID: \`${w.rid}\``, '',
      '## 3. Slider positions → values', '', 'value = normal + (max − normal) × t when t ≥ 0, normal + (normal − min) × t when t < 0, where t = position ÷ 100; whole-number sliders are rounded.', '',
      '| Slider | Position | min · normal · max | Value | Working |', '|---|---|---|---|---|', ...w.vals.map((q) => `| ${q.l} (\`${q.k}\`) | ${q.v} | ${f4(q.mn)} · ${f4(q.nm)} · ${f4(q.mx)} | ${f4(q.val)} | ${q.how} |`), '',
      '## 4. The seed number', '', `seed = (batch seed × 100 + Mix) × ${PRIME} = (${s.batch} × 100 + ${s.mix}) × ${PRIME} = ${s.seed}`, '', `start state s₀ = seed mod 2147483646 + 1 = ${s.s0}`, '',
      '## 5. The random numbers', '', `Park–Miller: s ← s × ${MUL} mod ${MOD}; r = s ÷ ${MOD} (0 < r < 1). The base stream starts at the seed; layer i (1, 2, …) starts at seed + ${PART} × i, so changing one layer never moves another.`, '',
      ...Object.entries(w.draws).map(([k, v]) => `- ${k}: ${v.length} numbers; first ${Math.min(6, v.length)}: ${v.slice(0, 6).map((x) => x.toFixed(4)).join(', ')}`), '',
      '## 6. The choices', '', ...(w.choices.length ? w.choices.map((c) => `- **${c.name}** = ${c.val}: ${c.why}`) : ['(this shape writes its choices into its drawing directly)']), '',
      '## 7. The layers', '', '| Layer | Stream seed | Colour | SVG bytes |', '|---|---|---|---|', ...w.parts.map((p) => `| ${p.l} (\`${p.id}\`) | ${p.off ? 'off' : p.seed} | ${p.colour || ''} | ${p.off ? '' : p.bytes} |`), '',
      '## 8. The picture and its Art ID', '', `${w.bytes} bytes of SVG. Art ID = SHA-256 of the SVG: \`${w.aid}\``, '', `Made a second time: \`${w.aid2}\` ${w.aid === w.aid2 ? '✓ the same (the maths is repeatable)' : '✗ different'}`, ''];
    return L.join('\n'); }

  let win = null;
  function open(g0) {
    if (!window.ABD_gen || !window.ABD_geo) return; close(); let g = clone(g0 || { kind: 'deco', fam: Object.keys(ABD_geo.shapes)[0], v: {}, mode: 'colour', look: 'shaded' }); g.v = g.v || {};
    const bg = E('div', { class: 'abd-mx-bg', style: 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9300;display:flex;align-items:center;justify-content:center' });
    const box = E('div', { role: 'dialog', 'aria-label': 'Maths', style: 'background:#fff;border-radius:10px;width:min(1180px,97vw);height:min(820px,95vh);display:flex;flex-direction:column;font:13px system-ui;box-shadow:0 18px 50px rgba(0,0,0,.35)' });
    const left = E('div', { style: 'flex:1 1 260px;max-width:380px;padding:10px 12px;border-right:1px solid #e3e6ee;background:#fafbfd;display:flex;flex-direction:column;gap:6px;box-sizing:border-box' });
    const right = E('div', { style: 'flex:100 1 420px;min-width:0;padding:10px 16px 20px;box-sizing:border-box' });
    const mono = 'font:11.5px/1.45 Consolas,monospace', H = (n, t, tip) => E('h3', { title: tip || '', style: 'margin:14px 0 6px;font:600 14px system-ui;color:#4c1d95' }, `${n}. ${t}`);
    const say = E('span', { style: 'flex:1;color:#666;font-size:12px' });
    const head = E('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid #e3e6ee' }, E('b', { style: 'font-size:15px' }, '🔬 Maths'), say,
      E('button', { class: 'btn', type: 'button', title: 'Open these settings in the Shape maker', onclick: () => { const gg = clone(g); close(); ABD_geo.open('deco', gg); } }, 'Open in Shape maker'),
      E('button', { class: 'btn', type: 'button', title: 'Copy every step as Markdown', onclick: () => navigator.clipboard && navigator.clipboard.writeText(mdOf(g)).then(() => { say.textContent = '✓ Copied as Markdown'; }) }, 'Copy'),
      E('button', { class: 'btn', type: 'button', title: 'Save every step as a Markdown (.md) file', onclick: () => { const a = E('a', { href: URL.createObjectURL(new Blob([mdOf(g)], { type: 'text/markdown' })), download: `maths-${g.fam}-${g.seed || 0}.md` }); document.body.append(a); a.click(); a.remove(); } }, 'Save .md'),
      E('button', { class: 'btn', type: 'button', title: 'Close (Esc)', onclick: () => close() }, 'Close'));
    box.append(head, E('div', { style: 'flex:1;display:flex;flex-wrap:wrap;align-items:flex-start;min-height:0;overflow:auto' }, left, right)); bg.append(box);
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', key, true); bg.onclick = (e) => { if (e.target === bg) close(); };
    document.body.append(bg); win = { bg, key };

    // ------------------------------------------------ the left side: the inputs (change any, everything follows)
    const num = (val, on, tip, w = 70) => E('input', { type: 'number', value: val, title: tip, style: `width:${w}px;padding:1px 4px`, onchange: (e) => on(+e.target.value) });
    const pickF = E('select', { title: 'The shape family', style: 'width:100%', onchange: (e) => { g.fam = e.target.value; g.v = {}; draw(); } }, ...Object.entries(ABD_geo.shapes).map(([k, f]) => E('option', { value: k, selected: k === g.fam || null }, `${f.l}${f.pic ? ' (picture)' : ''}`)));
    function inputs() { const S = ABD_geo.settingsOf('deco', g.fam);
      left.replaceChildren(E('div', { style: 'font:600 12px system-ui;color:#374151' }, 'What you set (change any)'), pickF,
        E('label', { style: 'display:flex;gap:6px;align-items:center', title: 'The batch seed: a whole number (Generate gives each piece of a batch its own)' }, 'Batch seed', num(g.seed || 0, (v) => { g.seed = Math.max(0, Math.round(v)) || undefined; draw(); }, 'Batch seed', 110)),
        E('label', { style: 'display:flex;gap:6px;align-items:center' }, 'Look', E('select', { onchange: (e) => { const v = e.target.value; if (v === 'bw' || v === 'one') g.mode = v; else { g.mode = 'colour'; g.look = v; } draw(); } },
          ...[['flat', 'Flat'], ['inked', 'Inked'], ['shaded', 'Shaded'], ['real', 'Realistic'], ['bw', 'Black and white'], ['one', 'One ink']].map(([v, l]) => E('option', { value: v, selected: (g.mode === v || (g.mode !== 'bw' && g.mode !== 'one' && (g.look || 'shaded') === v)) || null }, l)))),
        E('div', { style: 'font:600 12px system-ui;color:#374151;margin-top:6px' }, 'Slider positions (−100 … 0 … +100)'),
        ...S.map((s) => { const [k, l, , , , tip] = s, v = g.v[k] || 0;
          return E('label', { title: tip, style: 'display:grid;grid-template-columns:1fr 110px 44px;gap:4px;align-items:center' }, E('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, l),
            E('input', { type: 'range', min: -100, max: 100, value: v, oninput: (e) => { g.v[k] = +e.target.value; if (!g.v[k]) delete g.v[k]; e.target.nextSibling.value = e.target.value; draw(true); } }),
            num(v, (x) => { g.v[k] = Math.max(-100, Math.min(100, Math.round(x))); if (!g.v[k]) delete g.v[k]; draw(); }, l, 44)); })); }

    // ------------------------------------------------ the right side: the steps
    let t0 = 0;
    function draw(quick) { if (quick) { clearTimeout(t0); t0 = setTimeout(() => draw(), 90); return; } let w; try { w = work(g); } catch (e) { right.replaceChildren(E('p', {}, 'This one cannot be worked out: ' + e.message)); return; }
      if (pickF.value !== g.fam) { pickF.value = g.fam; } if (left.childElementCount < 3 || left.dataset.fam !== g.fam) { inputs(); left.dataset.fam = g.fam; }
      const s = w.seed || {}, pic = E('div', { style: 'width:220px;height:220px;flex:none;border:1px solid #e3e6ee;border-radius:8px;background:#fff' }); pic.innerHTML = w.svg.replace('<svg ', '<svg width="100%" height="100%" ');
      const codeIn = E('input', { type: 'text', value: w.code, title: 'Paste a recipe code (ABD1:…) and press Enter to work it out', style: `${mono};width:100%;padding:3px 6px`, onkeydown: (e) => { if (e.key === 'Enter') { const n = ABD_gen.fromCode(e.target.value); if (n) { g = n; inputs(); draw(); } else say.textContent = 'That is not a recipe code (ABD1:family:seed:…).'; } } });
      const rangeCell = (q) => { const ed = (i) => E('input', { type: 'number', value: [q.mn, q.nm, q.mx][i], step: 'any', title: `Change the ${['min', 'normal', 'max'][i]} of “${q.l}” (kept in this browser; changes what every recipe of this family draws)`, style: 'width:52px;padding:0 2px', onchange: (e) => { const m = [q.mn, q.nm, q.mx]; m[i] = +e.target.value; if (!(m[0] <= m[1] && m[1] <= m[2])) { say.textContent = 'min ≤ normal ≤ max, please'; return; } ABD_geo.setRange(g.fam, q.k, m); say.textContent = `✓ ${q.l}: ${m.join(' · ')} (kept in this browser)`; draw(); } });
        return E('td', { style: 'white-space:nowrap' }, ed(0), ' ', ed(1), ' ', ed(2)); };
      const td = (t, st = '') => E('td', { style: st }, t), tbl = (head2, rows) => E('table', { style: 'border-collapse:collapse;width:100%;font-size:12px', class: 'abd-mx-t' }, E('tr', {}, ...head2.map((h) => E('th', { style: 'text-align:left;border-bottom:1px solid #d9dde7;padding:3px 6px;color:#374151' }, h))), ...rows);
      const R = (...c) => E('tr', { style: 'border-bottom:1px solid #f0f1f5' }, ...c);
      const stream = (k, v) => E('div', { style: mono }, E('b', {}, `${k}: `), `${v.length} numbers · `, v.slice(0, 8).map((x) => x.toFixed(4)).join('  '), v.length > 8 ? '  …' : '');
      const SH = ABD_geo.shapes[g.fam], rules = SH && SH.rules;
      right.replaceChildren(
        E('div', { style: 'display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start' }, pic, E('div', { style: 'flex:1 1 280px;min-width:0' },
          H(1, 'The recipe', 'What was set: family, batch seed, look, slider positions'), E('pre', { style: `${mono};background:#f6f7fb;padding:6px 8px;border-radius:6px;margin:0;white-space:pre-wrap;max-height:120px;overflow:auto` }, JSON.stringify(w.g)),
          H(2, 'Recipe code and Recipe ID', 'The code is short and readable; the ID is the SHA-256 fingerprint of the whole recipe'), codeIn,
          E('div', { style: `${mono};margin-top:4px;color:#555;word-break:break-all` }, 'SHA-256( ', E('span', { style: 'color:#111' }, w.canon), ' )'),
          E('div', { style: `${mono};margin-top:2px` }, '= Recipe ID ', E('b', { style: 'color:#7c3aed' }, w.rid)))),
        H(3, 'Slider positions → values', 'Zero-centred: 0 = normal; −100 = min; +100 = max; in between, straight lines'),
        E('div', { style: `${mono};color:#555;margin-bottom:4px` }, 't = position ÷ 100;  value = normal + (max − normal)·t  if t ≥ 0,  normal + (normal − min)·t  if t < 0;  whole-number sliders rounded. min · normal · max can be changed here.'),
        tbl(['Slider', 'Position', 'min · normal · max', 'Value', 'Working'], w.vals.map((q) => R(td(`${q.l} (${q.k})`), td(String(q.v), 'text-align:right'), rangeCell(q), td(f4(q.val), 'font-weight:600'), td(q.how, mono)))),
        E('div', { style: 'margin-top:4px' }, E('button', { class: 'btn', type: 'button', title: 'Put this family’s shipped slider ranges back', onclick: () => { w.vals.forEach((q) => ABD_geo.setRange(g.fam, q.k, null)); say.textContent = 'Shipped ranges come back when the page is opened again.'; } }, '↺ Shipped ranges (on reload)')),
        H(4, 'The seed number', 'Every random choice comes from this one number'),
        E('div', { style: mono }, `seed = (batch seed × 100 + Mix) × ${PRIME} = (${s.batch} × 100 + ${s.mix}) × ${PRIME} = `, E('b', {}, String(s.seed))),
        E('div', { style: mono }, `start  s₀ = seed mod 2147483646 + 1 = ${s.s0}`),
        H(5, 'The random numbers', 'Park–Miller (“minimal standard”) generator: the same seed always gives the same numbers'),
        E('div', { style: `${mono};color:#555` }, `s ← s × ${MUL} mod ${MOD};   r = s ÷ ${MOD}   (0 < r < 1).   Layer i starts at seed + ${PART}·i, so one layer never moves another.`),
        ...Object.entries(w.draws).map(([k, v]) => stream(k, v)),
        H(6, 'The choices', 'What the seed (or a slider) decided; shapes that write these down show them here'),
        ...(w.choices.length ? w.choices.map((c) => E('div', { style: mono }, E('b', {}, `${c.name} = ${c.val}`), `   ${c.why}`)) : [E('div', { style: 'color:#777' }, 'This shape uses its random numbers straight in its drawing (sizes, angles, places): see step 5.')]),
        H(7, 'The layers', 'Each layer is drawn from its own random stream'),
        tbl(['Layer', 'Stream seed', 'Colour', 'SVG bytes'], w.parts.map((p) => R(td(`${p.l} (${p.id})`), td(p.off ? 'off' : String(p.seed), mono), td(p.colour ? E('span', {}, E('span', { style: `display:inline-block;width:10px;height:10px;border:1px solid #999;background:${p.colour};margin-right:4px` }), p.colour) : ''), td(p.off ? '' : String(p.bytes), 'text-align:right')))),
        H(8, 'The picture and its Art ID', 'Art ID = SHA-256 of the SVG; made twice to check that the same recipe gives the same picture'),
        E('div', { style: mono }, `${w.bytes} bytes of SVG → Art ID `, E('b', { style: 'color:#7c3aed' }, w.aid)),
        E('div', { style: `${mono};color:${w.aid === w.aid2 ? '#15803d' : '#b91c1c'}` }, `made again → ${w.aid2}  ${w.aid === w.aid2 ? '✓ the same: repeatable' : '✗ different'}`),
        sweepUi(), ...(rules ? [rulesUi(SH)] : []));
      say.textContent = `${(SH && SH.l) || g.fam} · seed ${s.seed}`; }

    // ------------------------------------------------ try it: one setting across its range, side by side
    const SW = { k: 'seed', from: -100, to: 100, n: 9 };
    function sweepUi() { const S = ABD_geo.settingsOf('deco', g.fam), strip = E('div', { style: 'display:flex;gap:6px;overflow:auto;padding:6px 0' });
      const run = () => { strip.replaceChildren(); for (let i = 0; i < SW.n; i++) { const t = SW.n === 1 ? SW.from : SW.from + (SW.to - SW.from) * i / (SW.n - 1), gg = clone(g); gg.v = gg.v || {};
          if (SW.k === '@batch') gg.seed = Math.max(0, Math.round((g.seed || 0) + i)); else gg.v[SW.k] = Math.round(t);
          let svg = ''; try { const a = ABD_geo.make(gg); svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.vb.join(' ')}" width="100%" height="100%">${a.body}</svg>`; } catch (e) { svg = ''; }
          const c = E('button', { type: 'button', title: 'Use this one', style: 'flex:none;width:96px;border:1px solid #d9dde7;border-radius:6px;background:#fff;padding:3px;cursor:pointer', onclick: () => { g = gg; inputs(); draw(); } }, E('div', { style: 'height:86px' }), E('div', { style: 'font:10.5px Consolas,monospace;color:#555' }, SW.k === '@batch' ? `batch seed ${gg.seed}` : `${(S.find((q) => q[0] === SW.k) || [0, SW.k])[1]} ${Math.round(t)}`));
          c.firstChild.innerHTML = svg; strip.append(c); } };
      const sel = E('select', { onchange: (e) => { SW.k = e.target.value; run(); } }, E('option', { value: '@batch', selected: SW.k === '@batch' || null }, 'Batch seed (+1 each)'), ...S.map((s) => E('option', { value: s[0], selected: SW.k === s[0] || null }, s[1])));
      const box2 = E('div', {}, H(9, 'Try it: one setting across its range', 'See how one setting behaves: the others stay as they are'),
        E('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, 'Setting', sel, 'from', num(SW.from, (v) => { SW.from = v; run(); }, 'From (position)', 56), 'to', num(SW.to, (v) => { SW.to = v; run(); }, 'To (position)', 56), 'in', num(SW.n, (v) => { SW.n = Math.max(1, Math.min(24, Math.round(v))); run(); }, 'How many steps', 46), 'steps'), strip);
      setTimeout(run); return box2; }

    // ------------------------------------------------ the rules a shape plugin picks by (when it has them)
    function rulesUi(SH) { const ta = E('textarea', { rows: 8, spellcheck: 'false', style: `${mono};width:100%;box-sizing:border-box`, title: 'The rules as JSON: change a number and press Apply' }, JSON.stringify(SH.rules, null, 1)), msg = E('span', { style: 'color:#555;font-size:12px' });
      const save = () => { try { localStorage.setItem('abdcraft-rules-' + SH.rulesKey, JSON.stringify(SH.rules)); } catch (e) { /* private mode */ } };
      return E('div', {}, H(10, `The rules (${SH.rulesKey})`, 'How the seed picks the settings left at 0: weights, chances, sizes. Shared by every family of this plugin; kept in this browser'),
        E('div', { style: 'color:#555;font-size:12px;margin-bottom:4px' }, 'Weights are out of their total ([50, 25, 25] = half, a quarter, a quarter); a single number between 0 and 1 is a chance. Apply redraws everything.'), ta,
        E('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:4px' },
          E('button', { class: 'btn pri', type: 'button', onclick: () => { try { const n = JSON.parse(ta.value); Object.keys(SH.rules).forEach((k) => delete SH.rules[k]); Object.assign(SH.rules, n); save(); msg.textContent = '✓ Applied (kept in this browser)'; draw(); } catch (e) { msg.textContent = 'Not valid JSON: ' + e.message; } } }, 'Apply'),
          E('button', { class: 'btn', type: 'button', title: 'Put the shipped rules back', onclick: () => { Object.keys(SH.rules).forEach((k) => delete SH.rules[k]); Object.assign(SH.rules, clone(SH.rules0)); try { localStorage.removeItem('abdcraft-rules-' + SH.rulesKey); } catch (e) { /* */ } draw(); } }, '↺ Shipped rules'), msg)); }

    inputs(); left.dataset.fam = g.fam; draw(); }
  function close() { if (!win) return; removeEventListener('keydown', win.key, true); win.bg.remove(); win = null; }
  window.ABD_maths = { open, close, work, mdOf };
})();
