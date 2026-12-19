/* ABDCraft · abd-ai: reads Adobe Illustrator files of the PostScript kind (Illustrator 3 to 8, and EPS saved that way, like
   CorelDRAW’s “Adobe Illustrator” export and most clip-art EPS), straight into SVG. No converter, no server.
   The art is a small set of operators after %%EndSetup:
     paths   x y m · x y l/L · x1 y1 x2 y2 x3 y3 c/C · v/V y/Y (shortened curves) · h/H close
     paint   f F fill · s S stroke · b B both · n N neither (lower case closes the path first)
     colour  c m y k k/K (CMYK fill / stroke) · g/G grey · r g b Xa/XA (RGB) · c m y k (name) tint x/X (custom colour)
     style   w width · j join · J cap · M miter · [..] p d dash · 0/1 XR fill rule
     groups  u … U group · *u … *U compound path (one shape with holes) · q … Q clip group · Lb … LB layers
   A DOS EPS (binary header C5 D0 D3 C6) is unwrapped first; PDF-compatible .ai files go to pdf.js instead (abd-fit). */
(function () {
  'use strict';
  // the PostScript text of a file: unwraps a DOS EPS; null when it isn't PostScript
  function psText(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xc5 && b[1] === 0xd0 && b[2] === 0xd3 && b[3] === 0xc6) { const dv = new DataView(buf), off = dv.getUint32(4, true), len = dv.getUint32(8, true); return new TextDecoder('latin1').decode(b.subarray(off, off + len)); }
    const head = new TextDecoder('latin1').decode(b.subarray(0, 4)); if (head.startsWith('%!PS') || head.startsWith('%!')) return new TextDecoder('latin1').decode(b);
    return null;
  }
  const isAI = (t) => /%%Creator:\s*Adobe Illustrator|%AI\d_|Adobe_Illustrator_AI|%AI5_FileFormat/i.test(t.slice(0, 20000)) || /%%EndSetup[\s\S]{0,4000}\b[\d.-]+ [\d.-]+ m\b/.test(t.slice(0, 400000));
  const hex = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  const cmyk = (c, m, y, k) => '#' + hex((1 - c) * (1 - k)) + hex((1 - m) * (1 - k)) + hex((1 - y) * (1 - k));
  const rgb = (r, g, b) => '#' + hex(r) + hex(g) + hex(b);
  const n3 = (v) => Math.round(v * 1000) / 1000;
  function toSvg(text) {
    const bbm = text.match(/%%HiResBoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/) || text.match(/%%BoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/);
    let [x1, y1, x2, y2] = bbm ? bbm.slice(1).map(Number) : [0, 0, 612, 792]; if (x2 <= x1 || y2 <= y1) [x1, y1, x2, y2] = [0, 0, 612, 792];
    const X = (x) => n3(x - x1), Y = (y) => n3(y2 - y);
    let s = text.indexOf('%%EndSetup'); s = s < 0 ? 0 : s + 10;
    let e = text.search(/%%PageTrailer|%%Trailer/); if (e < s) e = text.length;
    const body = text.slice(s, e).replace(/%%BeginData:[\s\S]*?%%EndData/g, '').replace(/%%BeginBinary:[\s\S]*?%%EndBinary/g, '');
    const lines = body.split(/\r\n|\r|\n/);
    const st = { fill: '#000000', stroke: '#000000', w: 1, join: 0, cap: 0, miter: 4, dash: '', rule: 'nonzero' };
    const out = []; let d = '', cx = 0, cy = 0, sx = 0, sy = 0, comp = 0, compD = '', nPaths = 0;
    const stack = [];   // open groups
    const emit = (s2) => { (stack.length ? stack[stack.length - 1].kids : out).push(s2); };
    const paintAttrs = (fill, stroke) => {
      let a = ` fill="${fill ? st.fill : 'none'}"`; if (fill && st.rule === 'evenodd') a += ' fill-rule="evenodd"';
      if (stroke) { a += ` stroke="${st.stroke}" stroke-width="${n3(st.w)}"`; if (st.join) a += ` stroke-linejoin="${['miter', 'round', 'bevel'][st.join]}"`; if (st.cap) a += ` stroke-linecap="${['butt', 'round', 'square'][st.cap]}"`; if (st.dash) a += ` stroke-dasharray="${st.dash}"`; }
      return a; };
    function paint(op) {
      const close = op === op.toLowerCase() && op !== 'F' ? 'Z' : '', fill = /[fFbB]/.test(op), stroke = /[sSbB]/.test(op);
      if (/[fbns]/.test(op) && d && !/Z$/.test(d)) d += 'Z'; else if (close && d && !/Z$/.test(d)) d += 'Z';
      if (comp) { compD += d; d = ''; if (fill || stroke) comp.paint = { fill, stroke }; return; }
      if (d && (fill || stroke)) { emit(`<path d="${d}"${paintAttrs(fill, stroke)}/>`); nPaths++; }
      d = '';
    }
    for (let li = 0; li < lines.length; li++) {
      const L = lines[li].trim(); if (!L || L[0] === '%') continue;
      if (/\(.*\)/.test(L) && !/\b[xX]$/.test(L)) continue;   // layer names, text: skipped
      const T = L.split(/\s+/), op = T[T.length - 1], v = T.slice(0, -1).map(Number);
      switch (op) {
        case 'm': if (d && !comp) { /* a move inside an open path: keep going (sub-path) */ } cx = sx = v[0]; cy = sy = v[1]; d += `M${X(cx)} ${Y(cy)}`; break;
        case 'l': case 'L': cx = v[0]; cy = v[1]; d += `L${X(cx)} ${Y(cy)}`; break;
        case 'c': case 'C': d += `C${X(v[0])} ${Y(v[1])} ${X(v[2])} ${Y(v[3])} ${X(v[4])} ${Y(v[5])}`; cx = v[4]; cy = v[5]; break;
        case 'v': case 'V': d += `C${X(cx)} ${Y(cy)} ${X(v[0])} ${Y(v[1])} ${X(v[2])} ${Y(v[3])}`; cx = v[2]; cy = v[3]; break;   // first control point = current point
        case 'y': case 'Y': d += `C${X(v[0])} ${Y(v[1])} ${X(v[2])} ${Y(v[3])} ${X(v[2])} ${Y(v[3])}`; cx = v[2]; cy = v[3]; break;   // second control point = end point
        case 'h': case 'H': if (d) d += 'Z'; cx = sx; cy = sy; break;
        case 'f': case 'F': case 's': case 'S': case 'b': case 'B': case 'n': case 'N': paint(op); break;
        case 'k': if (v.length >= 4) st.fill = cmyk(...v.slice(-4)); break;
        case 'K': if (v.length >= 4) st.stroke = cmyk(...v.slice(-4)); break;
        case 'g': if (v.length) st.fill = rgb(v[0], v[0], v[0]); break;
        case 'G': if (v.length) st.stroke = rgb(v[0], v[0], v[0]); break;
        case 'Xa': if (v.length >= 3) st.fill = rgb(...v.slice(-3)); break;
        case 'XA': if (v.length >= 3) st.stroke = rgb(...v.slice(-3)); break;
        case 'x': case 'X': { const m = L.match(/^([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+\(.*\)\s+([-\d.]+)/); if (m) { const t = +m[5], q = [1, 2, 3, 4].map((i) => +m[i] * t); if (op === 'x') st.fill = cmyk(...q); else st.stroke = cmyk(...q); } break; }
        case 'w': if (v.length) st.w = v[0]; break;
        case 'j': if (v.length) st.join = v[0] | 0; break;
        case 'J': if (v.length) st.cap = v[0] | 0; break;
        case 'XR': if (v.length) st.rule = v[0] ? 'evenodd' : 'nonzero'; break;
        case 'd': { const m = L.match(/\[([^\]]*)\]/); st.dash = m && m[1].trim() ? m[1].trim().split(/\s+/).join(' ') : ''; break; }
        case '*u': comp = { paint: null }; compD = ''; break;
        case '*U': if (comp) { const p = comp.paint; comp = 0; if (compD && p) { emit(`<path d="${compD}"${paintAttrs(p.fill, p.stroke)}/>`); nPaths++; } compD = ''; } break;
        case 'u': case 'q': stack.push({ kids: [] }); break;
        case 'U': case 'Q': if (stack.length) { const g = stack.pop(); if (g.kids.length) emit(`<g>${g.kids.join('')}</g>`); } break;
        case 'Lb': stack.push({ kids: [], layer: true }); break;
        case 'LB': if (stack.length) { const g = stack.pop(); if (g.kids.length) emit(`<g>${g.kids.join('')}</g>`); } break;
        default: break;   // XR handled; O, R, D, A, Ln, XW… (overprint, locking, names): nothing to draw
      }
    }
    while (stack.length) { const g = stack.pop(); if (g.kids.length) emit(`<g>${g.kids.join('')}</g>`); }
    const W = n3(x2 - x1), H = n3(y2 - y1);
    // a white rectangle the size of the page under everything is only the page (CorelDRAW adds one): drop it so the art can be picked
    const pageRect = (t) => { const m = t.match(/^((?:<g>)*)<path d="M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)(?:L[-\d.]+ [-\d.]+)?Z?" fill="#ffffff"(?: fill-rule="evenodd")?\/>/); if (!m) return null;
      const xs = [m[2], m[4], m[6], m[8]].map(Number), ys = [m[3], m[5], m[7], m[9]].map(Number), tol = Math.max(W, H) * 0.01;
      return Math.min(...xs) < tol && Math.max(...xs) > W - tol && Math.min(...ys) < tol && Math.max(...ys) > H - tol ? m : null; };
    if (out.length) { const m = pageRect(out[0]); if (m) { out[0] = m[1] + out[0].slice(m[0].length); nPaths--; } }
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${out.join('')}</svg>`, paths: nPaths };
  }
  window.ABD_ai = { psText, isAI, toSvg };
})();
