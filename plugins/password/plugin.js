/* Password maker: strong passwords and passphrases, made in this browser with its cryptographic random numbers (nothing is sent).
   run({ length: 20, kind: 'password' | 'phrase', words: 5, sets: 'aA1#' }) → { value, bits } */
const PW_WORDS = ('acorn amber anchor apple arrow aspen atlas badge bamboo banjo barley beacon berry birch bison blanket blossom bonfire boulder bramble '
  + 'breeze bridge brook bucket buffalo cabin cactus camel candle canyon carbon cargo castle cedar cello chalk cherry chimney cider cinder citrus clover cobalt '
  + 'comet copper coral cotton cricket crystal dagger daisy delta desert dolphin domino dragon drift eagle echo ember emerald falcon feather fennel fern '
  + 'fiddle flint forest fossil fountain fox galaxy garnet geyser ginger glacier granite gravel harbor harvest hazel heron hickory honey horizon husky iceberg '
  + 'indigo iris ivory jasper juniper kayak kettle kiwi lagoon lantern larch lemon lilac linen lotus lumber magnet mango maple marble meadow meteor mint '
  + 'mosaic moss nectar nickel nutmeg oasis ocean olive onyx orbit orchid otter oyster paddle panda papaya parrot pebble pepper pine planet plum polar '
  + 'poppy prairie quartz quill rabbit radish raven reef ribbon river robin rocket ruby saffron salmon sapphire satin scarlet shadow shell sierra silver '
  + 'sparrow spruce squall summit sunset swallow tango thistle thunder tiger timber topaz tulip tundra turtle umber valley velvet violet walnut walrus '
  + 'willow winter wizard yarrow zephyr zinc').split(' ');
CraftPlugins.define({
  id: 'password',
  run(input) {
    const o = Object.assign({ length: 20, kind: 'password', words: 5, sets: 'aA1#' }, input || {});
    const rnd = (n) => { const a = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
    if (o.kind === 'phrase') { const w = Array.from({ length: Math.max(3, Math.min(12, o.words)) }, () => PW_WORDS[rnd(PW_WORDS.length)]); return { value: w.join('-') + '-' + rnd(100), bits: Math.round(w.length * Math.log2(PW_WORDS.length) + Math.log2(100)) }; }
    const sets = { a: 'abcdefghijkmnopqrstuvwxyz', A: 'ABCDEFGHJKLMNPQRSTUVWXYZ', 1: '23456789', '#': '!@#$%^&*-_=+?' }, use = [...new Set(o.sets.split(''))].map((k) => sets[k]).filter(Boolean);
    if (!use.length) throw new Error('Choose at least one kind of character.');
    const all = use.join(''), n = Math.max(8, Math.min(128, o.length));
    const p = use.map((s) => s[rnd(s.length)]); while (p.length < n) p.push(all[rnd(all.length)]);
    for (let i = p.length - 1; i > 0; i--) { const j = rnd(i + 1); [p[i], p[j]] = [p[j], p[i]]; }   // (one of each kind, at a random place)
    return { value: p.join(''), bits: Math.round(n * Math.log2(all.length)) };
  },
  ui(el, input, api) {
    const E = api.el, len = E('input', { type: 'number', min: 8, max: 128, value: 20, style: { width: '80px' } }), words = E('input', { type: 'number', min: 3, max: 12, value: 5, style: { width: '70px' } });
    const kind = E('select', null, E('option', { value: 'password' }, 'Password'), E('option', { value: 'phrase' }, 'Passphrase (words)'));
    const t = {}; const sets = E('span', null, [['a', 'abc'], ['A', 'ABC'], ['1', '123'], ['#', '!@#']].map(([k, l]) => E('label', null, (t[k] = E('input', { type: 'checkbox', checked: true, onchange: () => go() })), ' ' + l + ' ')));
    const out = E('input', { type: 'text', readOnly: true, class: 'cpl-mono', style: { fontSize: '16px' } }), bits = E('span', { class: 'cpl-dim' });
    const go = () => { try { const r = this.run({ kind: kind.value, length: +len.value, words: +words.value, sets: Object.keys(t).filter((k) => t[k].checked).join('') }); out.value = r.value; bits.textContent = `${r.bits} bits · ${r.bits >= 100 ? 'very strong' : r.bits >= 75 ? 'strong' : r.bits >= 55 ? 'fair' : 'weak'}`; bits.className = r.bits >= 75 ? 'cpl-ok' : r.bits >= 55 ? 'cpl-warn' : 'cpl-bad'; } catch (e) { out.value = ''; bits.textContent = e.message; } };
    const show = () => { const p = kind.value === 'phrase'; len.parentNode.style.display = p ? 'none' : ''; sets.style.display = p ? 'none' : ''; words.parentNode.style.display = p ? '' : 'none'; go(); };
    [len, words, kind].forEach((x) => x.addEventListener('input', show));
    el.append(E('div', { class: 'cpl-row' }, kind, E('label', null, 'Length ', len), E('label', null, 'Words ', words), sets), out,
      E('div', { class: 'cpl-row' }, E('button', { class: 'main', onclick: go }, '↻ Another'), E('button', { onclick: () => api.copy(out.value).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, 'Copy'), bits),
      E('p', { class: 'cpl-dim' }, 'Made in this browser with its cryptographic random numbers: nothing is sent or kept.'));
    show();
  },
});
