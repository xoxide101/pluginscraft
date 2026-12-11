/* craft-needs.js: the "something this app needs is missing" warning for every Craft app (master: pluginscraft/include).
   When a part an app needs on the server (or on this computer) is not there or not answering, a bar at the top says
   WHAT is not working, WHAT it needs, and HOW to fix it. It goes away by itself when the part answers again.
     CraftNeeds.warn(id, { what, needs, fix, level })   what: the features that stop working; needs: the missing part;
                                                         fix: what to do; level: 'warn' (yellow, default) or 'down' (red)
     CraftNeeds.ok(id)                                   the part answers: its warning goes
     CraftNeeds.require(id, { what, needs, fix, check, every })   check: async () => true (fine) | false | 'why' (a string is shown);
                                                         run now and every `every` seconds (default 300); a warning on failure
     CraftNeeds.list()                                   what is missing right now (the same for people and agents)
     CraftNeeds.recheck()                                run every registered check again
   Each warning can be hidden for this visit (×); "Check again" runs its check. */
(function () {
  'use strict';
  if (window.CraftNeeds) return;
  const CSS = `.cneeds{position:fixed;bottom:34px;left:50%;transform:translateX(-50%);z-index:99980;max-width:min(920px,96vw);font:13px system-ui,Segoe UI,sans-serif;display:flex;flex-direction:column-reverse;gap:4px;padding-bottom:4px;pointer-events:none}
.cneeds-item{pointer-events:auto;display:flex;gap:10px;align-items:flex-start;padding:7px 10px;border-radius:7px;box-shadow:0 4px 16px rgba(0,0,0,.25);background:#fff4c2;color:#3d3100;border:1px solid #e6b800}
.cneeds-item.down{background:#ffe1e1;color:#5a0d0d;border-color:#d63939}
.cneeds-item b{font-weight:600}.cneeds-item .cneeds-txt{flex:1;line-height:1.4}.cneeds-item .cneeds-fix{opacity:.85}
.cneeds-item button{font:inherit;font-size:12px;padding:2px 8px;border-radius:5px;border:1px solid rgba(0,0,0,.3);background:rgba(255,255,255,.6);color:inherit;cursor:pointer;white-space:nowrap}
.cneeds-item button:hover{background:#fff}`;
  const items = new Map(), checks = new Map(), hidden = new Set();
  let box = null;
  const mountBox = () => {
    if (box && document.body.contains(box)) return box;
    if (!document.getElementById('cneeds-css')) { const s = document.createElement('style'); s.id = 'cneeds-css'; s.textContent = CSS; document.head.appendChild(s); }
    box = document.createElement('div'); box.className = 'cneeds'; box.setAttribute('role', 'alert'); document.body.appendChild(box); return box;
  };
  const draw = () => {
    if (!document.body) { document.addEventListener('DOMContentLoaded', draw, { once: true }); return; }
    const b = mountBox(); b.textContent = '';
    for (const [id, w] of items) {
      if (hidden.has(id)) continue;
      const row = document.createElement('div'); row.className = 'cneeds-item' + (w.level === 'down' ? ' down' : ''); row.dataset.id = id;
      const t = document.createElement('div'); t.className = 'cneeds-txt';
      const head = document.createElement('div'); head.innerHTML = '⚠ <b></b> <span></span>';
      head.querySelector('b').textContent = (w.what || 'Part of this app') + ' not working.';
      head.querySelector('span').textContent = w.needs ? 'Needs: ' + w.needs + (w.why ? ' (' + w.why + ')' : '') : (w.why || '');
      t.appendChild(head);
      if (w.fix) { const f = document.createElement('div'); f.className = 'cneeds-fix'; f.textContent = 'Fix: ' + w.fix; t.appendChild(f); }
      row.appendChild(t);
      if (checks.has(id)) { const again = document.createElement('button'); again.type = 'button'; again.textContent = 'Check again'; again.title = 'Ask again whether it answers now';
        again.onclick = () => { again.textContent = 'Checking…'; run(id); }; row.appendChild(again); }
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'Hide this warning for this visit (it still is not working)';
      x.onclick = () => { hidden.add(id); draw(); }; row.appendChild(x);
      b.appendChild(row);
    }
  };
  const warn = (id, w) => { const old = items.get(id); items.set(id, Object.assign({}, w)); if (!old || JSON.stringify(old) !== JSON.stringify(w)) { if (!old) hidden.delete(id); draw(); } };
  const ok = (id) => { if (items.delete(id)) draw(); };
  async function run(id) {
    const c = checks.get(id); if (!c) return;
    let r; try { r = await c.check(); } catch (e) { r = (e && e.message) || 'no answer'; }
    if (r === true) ok(id); else warn(id, { what: c.what, needs: c.needs, fix: c.fix, level: c.level, why: typeof r === 'string' ? r : '' });
    draw();
  }
  const require_ = (id, c) => {
    const old = checks.get(id); if (old && old.timer) clearInterval(old.timer);
    const e = Object.assign({}, c); checks.set(id, e); run(id);
    e.timer = setInterval(() => run(id), Math.max(30, c.every || 300) * 1000);
  };
  window.CraftNeeds = {
    warn, ok, require: require_,
    list: () => [...items].map(([id, w]) => Object.assign({ id }, w)),
    recheck: () => Promise.all([...checks.keys()].map(run)),
  };
})();
