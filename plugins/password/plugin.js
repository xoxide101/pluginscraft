/* Password maker: strong passwords and passphrases, made in this browser with its cryptographic random numbers (nothing is sent).
   run({ length: 20, kind: 'password' | 'phrase', words: 5, sets: 'aA1#', count: 1, start: 'any', end: 'any' }) → { value, values, bits }
   start / end: any · letter · lower · upper · digit · symbol (what the first / last character must be) */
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
  SETS: { a: 'abcdefghijkmnopqrstuvwxyz', A: 'ABCDEFGHJKLMNPQRSTUVWXYZ', 1: '23456789', '#': '!@#$%^&*-_=+?' },
  ENDS: { any: 'Any', letter: 'A letter', lower: 'Lowercase', upper: 'Uppercase', digit: 'A digit', symbol: 'A symbol' },
  rnd(n) { const a = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; },
  one(o) {
    const S = this.SETS, rnd = (n) => this.rnd(n);
    if (o.kind === 'phrase') {
      const w = Array.from({ length: Math.max(3, Math.min(12, o.words)) }, () => PW_WORDS[rnd(PW_WORDS.length)]);
      let v = w.join('-') + '-' + rnd(100);
      if (o.start === 'upper' || o.start === 'letter') v = v[0].toUpperCase() + v.slice(1);
      if (o.start === 'digit') v = rnd(10) + v; if (o.start === 'symbol') v = S['#'][rnd(S['#'].length)] + v;
      if (o.end === 'symbol') v += S['#'][rnd(S['#'].length)]; if (o.end === 'letter' || o.end === 'lower') v += S.a[rnd(S.a.length)]; if (o.end === 'upper') v += S.A[rnd(S.A.length)];
      return v;
    }
    const use = [...new Set(o.sets.split(''))].filter((k) => S[k]); if (!use.length) throw new Error('Choose at least one kind of character.');
    const all = use.map((k) => S[k]).join(''), n = Math.max(8, Math.min(128, o.length));
    const pool = { any: all, letter: S.a + S.A, lower: S.a, upper: S.A, digit: S[1], symbol: S['#'] };
    const pick = (s) => s[rnd(s.length)];
    const p = Array.from({ length: n }, () => pick(all));
    // the first and last as asked (even a kind not ticked: the rule of the system wins)
    if (o.start !== 'any') p[0] = pick(pool[o.start]); if (o.end !== 'any') p[n - 1] = pick(pool[o.end]);
    // one of each ticked kind somewhere in the middle (if the ends did not already give it)
    const free = []; for (let i = o.start === 'any' ? 0 : 1; i < (o.end === 'any' ? n : n - 1); i++) free.push(i);
    const kindOf = (c) => use.find((k) => S[k].includes(c));
    for (const k of use) {
      if (p.some((c) => S[k].includes(c))) continue;
      // a place whose character's kind is there more than once (so taking it away loses nothing)
      const spare = free.filter((i) => { const kk = kindOf(p[i]); return !kk || p.filter((c) => kindOf(c) === kk).length > 1; });
      if (!spare.length) break; const j = spare[rnd(spare.length)]; free.splice(free.indexOf(j), 1); p[j] = pick(S[k]);
    }
    return p.join('');
  },
  bits(o) {
    if (o.kind === 'phrase') return Math.round(Math.max(3, Math.min(12, o.words)) * Math.log2(PW_WORDS.length) + Math.log2(100));
    const all = [...new Set(o.sets.split(''))].map((k) => this.SETS[k] || '').join(''), n = Math.max(8, Math.min(128, o.length));
    const fixed = (o.start !== 'any') + (o.end !== 'any');   // (a fixed kind at an end gives a little less freedom there)
    return Math.round((n - fixed) * Math.log2(Math.max(2, all.length)) + fixed * Math.log2(10));
  },
  run(input) {
    const o = Object.assign({ length: 20, kind: 'password', words: 5, sets: 'aA1#', count: 1, start: 'any', end: 'any' }, input || {});
    const values = Array.from({ length: Math.max(1, Math.min(100, o.count | 0 || 1)) }, () => this.one(o));
    return { value: values[0], values, bits: this.bits(o) };
  },
  ui(el, input, api) {
    const E = api.el, num = (v, min, max, w) => E('input', { type: 'number', min, max, value: v, style: { width: w } });
    const len = num(20, 8, 128, '70px'), words = num(5, 3, 12, '60px'), count = num(1, 1, 100, '64px');
    const kind = E('select', null, E('option', { value: 'password' }, 'Password'), E('option', { value: 'phrase' }, 'Passphrase (words)'));
    const ends = () => E('select', null, Object.entries(this.ENDS).map(([k, l]) => E('option', { value: k }, l)));
    const start = ends(), end = ends();
    const t = {}; const sets = E('span', null, [['a', 'abc'], ['A', 'ABC'], ['1', '123'], ['#', '!@#']].map(([k, l]) => E('label', null, (t[k] = E('input', { type: 'checkbox', checked: true, onchange: () => go() })), ' ' + l + ' ')));
    const list = E('div', { style: { display: 'grid', gap: '4px', margin: '6px 0' } }), bits = E('span', { class: 'cpl-dim' });
    let last = [];
    const fmt = E('select', { title: 'How the list is copied or saved' }, E('option', { value: 'lines' }, 'one a line'), E('option', { value: 'numbered' }, 'numbered (1. …)'), E('option', { value: 'comma' }, 'comma-separated'));
    const asText = () => (fmt.value === 'numbered' ? last.map((v, i) => `${i + 1}. ${v}`).join('\n') : fmt.value === 'comma' ? last.join(', ') : last.join('\n'));
    const copyAll = () => api.copy(asText()).then((x) => api.toast(x ? `Copied ${last.length}` : 'Could not copy'));
    const saveAll = () => { const a = E('a', { href: URL.createObjectURL(new Blob([asText() + '\r\n'], { type: 'text/plain' })), download: `passwords-${last.length}.txt` }); a.click(); };
    const go = () => {
      try {
        const r = this.run({ kind: kind.value, length: +len.value, words: +words.value, count: +count.value, start: start.value, end: end.value, sets: Object.keys(t).filter((k) => t[k].checked).join('') });
        last = r.values;
        list.replaceChildren(...r.values.map((v) => E('div', { class: 'cpl-row', style: { margin: 0 } }, E('input', { type: 'text', readOnly: true, class: 'cpl-mono', value: v, style: { fontSize: r.values.length > 1 ? '13.5px' : '16px', flex: 1 }, onfocus: (e) => e.target.select() }),
          E('button', { title: 'Copy', onclick: () => api.copy(v).then((x) => api.toast(x ? 'Copied' : 'Could not copy')) }, '⧉'))));
        bits.textContent = `${r.bits} bits each · ${r.bits >= 100 ? 'very strong' : r.bits >= 75 ? 'strong' : r.bits >= 55 ? 'fair' : 'weak'}`; bits.className = r.bits >= 75 ? 'cpl-ok' : r.bits >= 55 ? 'cpl-warn' : 'cpl-bad';
      } catch (e) { list.replaceChildren(); last = []; bits.textContent = e.message; bits.className = 'cpl-bad'; }
    };
    const show = () => { const p = kind.value === 'phrase'; len.parentNode.style.display = p ? 'none' : ''; sets.style.display = p ? 'none' : ''; words.parentNode.style.display = p ? '' : 'none'; go(); };
    [len, words, count, kind, start, end].forEach((x) => x.addEventListener('input', show));
    el.append(E('div', { class: 'cpl-row' }, kind, E('label', null, 'Length ', len), E('label', null, 'Words ', words), E('label', null, 'How many ', count), sets),
      E('div', { class: 'cpl-row' }, E('label', null, 'Starts with ', start), E('label', null, 'Ends with ', end), E('span', { style: { marginLeft: 'auto' } }, E('button', { class: 'main', onclick: copyAll, title: 'Copy every one, in the format chosen' }, '⧉ Copy all'), ' ', fmt)), list,
      E('div', { class: 'cpl-row' }, E('button', { onclick: go }, '↻ Others'), E('button', { onclick: copyAll }, '⧉ Copy all'), E('button', { onclick: saveAll, title: 'Save the list as a text file' }, '⤓ Save as .txt'), bits),
      E('p', { class: 'cpl-dim' }, 'Made in this browser with its cryptographic random numbers: nothing is sent or kept. Starts / ends with: for systems with rules (a letter first, no symbol at the end…); a fixed kind at an end costs a little strength.'));
    show();
  },
});
