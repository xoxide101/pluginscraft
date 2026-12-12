// NetCraft's agent receiver (craft-net): machines running an inventory agent push what they are made of here.
// Speaks GLPI Agent / FusionInventory: the native JSON protocol (contact → inventory) and the older OCS-style XML one
// (PROLOG → INVENTORY), plain or zlib / gzip compressed, answering in the same way it was asked.
// Point an agent at it:  glpi-agent --server http://<this server>:7080/ --force
// Only private addresses may push; an optional login (data/agents-settings.json {user, pass}, HTTP Basic) can be required.
// Each inventory lands in data/agent-inbox/ (owned by the web user); tasks/agents.php files it under its device.
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
const PORT = Number(process.env.CRAFT_INVENTORY_PORT) || 7080;
const D = '/app/data', INBOX = path.join(D, 'agent-inbox'), WEB_UID = 99;
fs.mkdirSync(INBOX, { recursive: true }); try { fs.chownSync(INBOX, WEB_UID, 0); fs.chmodSync(INBOX, 0o770); } catch {}
const ME = new URL(import.meta.url).pathname; const SUM = fs.statSync(ME).mtimeMs;
setInterval(() => { try { if (fs.statSync(ME).mtimeMs !== SUM) { console.log('new code: starting again'); process.exit(0); } } catch {} }, 10000);
const isPrivate = (a) => { a = String(a || '').replace(/^::ffff:/, ''); return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.)/.test(a) || a === '::1' || /^f[cd]/i.test(a) || /^fe80:/i.test(a); };
const settings = () => { try { return JSON.parse(fs.readFileSync(path.join(D, 'agents-settings.json'), 'utf8')); } catch { return {}; } };
let seen = 0;
function unpack(buf, type) {
  type = String(type || '').toLowerCase();
  try { if (type.includes('zlib')) return { text: zlib.inflateSync(buf).toString('utf8'), how: 'zlib' }; if (type.includes('gzip')) return { text: zlib.gunzipSync(buf).toString('utf8'), how: 'gzip' }; } catch {}
  if (buf[0] === 0x78) { try { return { text: zlib.inflateSync(buf).toString('utf8'), how: 'zlib' }; } catch {} }
  if (buf[0] === 0x1f && buf[1] === 0x8b) { try { return { text: zlib.gunzipSync(buf).toString('utf8'), how: 'gzip' }; } catch {} }
  return { text: buf.toString('utf8'), how: 'plain' };
}
function reply(res, how, body, json) {
  const b = Buffer.from(body, 'utf8');
  if (how === 'zlib') { res.writeHead(200, { 'content-type': 'application/x-compress-zlib' }); return res.end(zlib.deflateSync(b)); }
  if (how === 'gzip') { res.writeHead(200, { 'content-type': 'application/x-compress-gzip' }); return res.end(zlib.gzipSync(b)); }
  res.writeHead(200, { 'content-type': json ? 'application/json' : 'application/xml' }); res.end(b);
}
function keep(kind, deviceid, from, text) {
  const id = String(deviceid || 'unknown').replace(/[^\w.-]+/g, '_').slice(0, 80) || 'unknown';
  const f = path.join(INBOX, `${Date.now()}-${id}.${kind}`); const tmp = `${f}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ at: Math.floor(Date.now() / 1000), from, deviceid: String(deviceid || ''), kind, body: text }));
  try { fs.chownSync(tmp, WEB_UID, 0); } catch {} fs.renameSync(tmp, f);
  const all = fs.readdirSync(INBOX).filter((x) => !x.endsWith('.tmp')).sort(); for (const old of all.slice(0, Math.max(0, all.length - 500))) try { fs.unlinkSync(path.join(INBOX, old)); } catch {}
}
const server = http.createServer((req, res) => {
  const from = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  if (!isPrivate(from)) { res.writeHead(403); return res.end(); }
  const s = settings();
  if (s.user && s.pass) { const want = 'Basic ' + Buffer.from(`${s.user}:${s.pass}`).toString('base64');
    if (req.headers.authorization !== want) { res.writeHead(401, { 'www-authenticate': 'Basic realm="NetCraft agents"' }); return res.end(); } }
  if (req.method === 'GET') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, name: 'netcraft-agents', seen })); }
  if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
  const chunks = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > 64 * 1024 * 1024) { res.writeHead(413); res.end(); req.destroy(); } else chunks.push(c); });
  req.on('end', () => {
    try {
      const { text, how } = unpack(Buffer.concat(chunks), req.headers['content-type']); const t = text.trimStart();
      if (t.startsWith('{')) {   // the native JSON protocol
        const m = JSON.parse(t); const act = String(m.action || '').toLowerCase();
        if (act === 'contact') return reply(res, how, JSON.stringify({ status: 'ok', expiration: 24 }), true);
        if (act === 'inventory' || m.content) { keep('json', m.deviceid || req.headers['glpi-agent-id'], from, t); seen++; console.log(`${new Date().toISOString()} inventory (json) from ${from}`); return reply(res, how, JSON.stringify({ status: 'ok' }), true); }
        return reply(res, how, JSON.stringify({ status: 'ok', expiration: 24 }), true);
      }
      if (t.startsWith('<')) {   // the OCS-style XML protocol
        const q = (/<QUERY>\s*([A-Z_]+)\s*<\/QUERY>/i.exec(t) || [])[1] || ''; const dev = (/<DEVICEID>\s*([^<]+)<\/DEVICEID>/i.exec(t) || [])[1] || '';
        if (/^PROLOG$/i.test(q)) return reply(res, how, '<?xml version="1.0" encoding="UTF-8" ?>\n<REPLY><RESPONSE>SEND</RESPONSE><PROLOG_FREQ>24</PROLOG_FREQ></REPLY>\n');
        if (/^INVENTORY$/i.test(q)) { keep('xml', dev, from, t); seen++; console.log(`${new Date().toISOString()} inventory (xml) from ${from}`); return reply(res, how, '<?xml version="1.0" encoding="UTF-8" ?>\n<REPLY></REPLY>\n'); }
        return reply(res, how, '<?xml version="1.0" encoding="UTF-8" ?>\n<REPLY></REPLY>\n');
      }
      res.writeHead(400); res.end();
    } catch (e) { console.log(`bad request from ${from}: ${e.message}`); res.writeHead(400); res.end(); }
  });
});
server.listen(PORT, '0.0.0.0', () => console.log(`${new Date().toISOString()} agents: listening on ${PORT}`));
