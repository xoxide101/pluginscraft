#!/usr/bin/env node
/* NetCraft probe — a small LAN helper for the things a web page cannot do.
 *
 * The page can already open TCP ports (through PluginsCraft), ask DNS over
 * HTTPS, and read RDAP. It cannot send an ICMP echo, an SNMP datagram or a
 * Wake-on-LAN packet. This tiny server does those, on the machine that can
 * reach the LAN. It has no dependencies: only Node built-ins.
 *
 *   node probe/probe.mjs            # http://127.0.0.1:7077
 *   PORT=8080 node probe/probe.mjs
 *
 * Safety: a host is checked against a plain address or host name pattern, and
 * every system tool runs with execFile and an argument array. No shell string
 * is ever built from input.
 */
import http from 'node:http';
import dgram from 'node:dgram';
import net from 'node:net';
import tls from 'node:tls';
import dns from 'node:dns';
import os from 'node:os';
import { execFile } from 'node:child_process';

const VERSION = '0.1';
const PORT = Number(process.env.PORT) || 7077;
const HOST_RE = /^[a-z0-9._:-]{1,253}$/i;
const MAC_RE = /^[0-9a-f]{2}(?:[:-]?[0-9a-f]{2}){5}$/i;
const isHost = (v) => typeof v === 'string' && HOST_RE.test(v) && !v.startsWith('-') && !v.includes('..');
const isIp = (v) => net.isIP(String(v || '')) !== 0;

function run(file, args, ms = 10000) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: ms, windowsHide: true, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ err, out: String(stdout || ''), errOut: String(stderr || '') });
    });
  });
}

async function has(file) {
  const probe = process.platform === 'win32' ? await run('where', [file], 3000) : await run('which', [file], 3000);
  return !probe.err && Boolean(probe.out.trim());
}

// ---------------------------------------------------------------- ping
// The system ping does the ICMP work with the rights it needs. We never pass a
// shell, so a host can never turn into an option or a second command.
async function ping(host, count) {
  if (!isHost(host)) return { ok: false, error: 'bad host' };
  const n = Math.max(1, Math.min(10, Number(count) || 4));
  const win = process.platform === 'win32';
  const args = win ? ['-n', String(n), '-w', '1000', host] : ['-c', String(n), '-W', '2', host];
  const r = await run('ping', args, 15000);
  const out = r.out || r.errOut;
  if (r.err && !r.out) return { ok: false, error: 'ping is not installed, or the system does not let it open a raw socket', out: out.trim().slice(0, 2000) };
  // Linux/macOS: "4 packets transmitted, 4 received, 0% packet loss" and
  // "rtt min/avg/max/mdev = 0.041/0.052/0.060/0.009 ms".
  const sent = /(\d+) packets? transmitted/i.exec(out)?.[1] ?? (win ? String(n) : '');
  const recv = /(\d+) (?:packets? )?received/i.exec(out)?.[1] ?? /Received = (\d+)/i.exec(out)?.[1] ?? '';
  const loss = /(\d+(?:\.\d+)?)% (?:packet )?loss/i.exec(out)?.[1] ?? '';
  const avg = /(?:rtt|round-trip)[^=]*=\s*[\d.]+\/([\d.]+)/i.exec(out)?.[1]
    ?? /Average = (\d+)ms/i.exec(out)?.[1] ?? '';
  const sentN = Number(sent) || 0;
  if (r.err && !sentN) {
    return { ok: false, error: 'ping could not run (a raw socket is not allowed on this host)', out: out.trim().slice(0, 2000) };
  }
  return {
    ok: true, host, sent: sentN, recv: Number(recv) || 0,
    loss: loss === '' ? (sent ? Math.round((1 - (Number(recv) || 0) / (Number(sent) || 1)) * 100) : null) : Number(loss),
    avgMs: avg === '' ? null : Number(avg), out: out.trim().slice(0, 4000),
  };
}

// --------------------------------------------------------------- trace
async function trace(host) {
  if (!isHost(host)) return { ok: false, error: 'bad host' };
  const win = process.platform === 'win32';
  const file = win ? 'tracert' : 'traceroute';
  const args = win ? ['-d', '-w', '1000', '-h', '12', host] : ['-n', '-w', '1', '-q', '1', '-m', '12', host];
  const r = await run(file, args, 30000);
  if (r.err && !r.out) return { ok: false, error: `${file} not installed` };
  const hops = (r.out || r.errOut).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { ok: true, host, hops: hops.slice(0, 20) };
}

// ----------------------------------------------------------------- dns
async function lookup(name, type) {
  if (!isHost(name)) return { ok: false, error: 'bad name' };
  const t = String(type || 'A').toUpperCase();
  try {
    if (t === 'PTR' || isIp(name)) {
      const rows = await dns.promises.reverse(name);
      return { ok: true, name, type: 'PTR', answers: rows };
    }
    const rows = await dns.promises.resolve(name, t);
    return { ok: true, name, type: t, answers: rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))) };
  } catch (e) {
    return { ok: false, error: e.code || e.message, answers: [] };
  }
}

// ---------------------------------------------------------------- SNMP v1
// A GET is a short BER document. We build it by hand, send it over UDP to port
// 161 and read one reply. No module, no root: a plain datagram socket.
const tlv = (tag, body) => Buffer.concat([Buffer.from([tag]), berLen(body.length), body]);
function berLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  let v = n;
  while (v > 0) { bytes.unshift(v & 0xff); v >>= 8; }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}
function berInt(n) {
  // Two's complement, shortest form. request-id is small and positive here.
  const bytes = [];
  let v = n;
  do { bytes.unshift(v & 0xff); v = Math.floor(v / 256); } while (v > 0);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, Buffer.from(bytes));
}
function berOid(text) {
  const parts = String(text).split('.').map(Number);
  if (parts.length < 2 || parts.some((p) => !Number.isInteger(p) || p < 0)) throw new Error('bad OID');
  const out = [40 * parts[0] + parts[1]];
  for (const p of parts.slice(2)) {
    const chunk = [p & 0x7f];
    let v = Math.floor(p / 128);
    while (v > 0) { chunk.unshift((v & 0x7f) | 0x80); v = Math.floor(v / 128); }
    out.push(...chunk);
  }
  return tlv(0x06, Buffer.from(out));
}
function snmpGet(host, community, oid, ms = 2000) {
  return new Promise((resolve) => {
    if (!isIp(host)) return resolve({ ok: false, error: 'SNMP needs a plain IPv4 or IPv6 address' });
    const reqId = Math.floor(Math.random() * 0x7fffffff);
    const varbind = tlv(0x30, Buffer.concat([berOid(oid), Buffer.from([0x05, 0x00])]));
    const pdu = tlv(0xa0, Buffer.concat([
      berInt(reqId), berInt(0), berInt(0), tlv(0x30, varbind),
    ]));
    const msg = tlv(0x30, Buffer.concat([
      berInt(0), tlv(0x04, Buffer.from(String(community || 'public'), 'utf8')), pdu,
    ]));
    const sock = dgram.createSocket(net.isIP(host) === 6 ? 'udp6' : 'udp4');
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { sock.close(); } catch { /* already closed */ }
      resolve(v);
    };
    const timer = setTimeout(() => finish({ ok: false, error: `no answer from ${host}:161 in ${ms} ms` }), ms);
    sock.on('error', (e) => finish({ ok: false, error: e.message }));
    sock.on('message', (buf) => {
      const tree = berRead(buf);
      // Walk to the value: message → PDU → varbinds → the one varbind.
      const pduNode = tree && tree.children && tree.children[2];
      const list = pduNode && pduNode.children && pduNode.children[3];
      const vb = list && list.children && list.children[0];
      const val = vb && vb.children && vb.children[1];
      if (!val) return finish({ ok: false, error: 'the answer is not an SNMP GET reply' });
      finish({ ok: true, host, oid, type: typeName(val.tag), value: val.text, raw: buf.toString('hex').slice(0, 400) });
    });
    try { sock.send(msg, 161, host); } catch (e) { finish({ ok: false, error: e.message }); }
  });
}
const SNMP_TYPES = {
  0x02: 'INTEGER', 0x04: 'OCTET STRING', 0x05: 'NULL', 0x06: 'OID',
  0x40: 'IpAddress', 0x41: 'Counter32', 0x42: 'Gauge32', 0x43: 'TimeTicks',
  0x44: 'Opaque', 0x46: 'Counter64',
};
const typeName = (tag) => SNMP_TYPES[tag] || `tag 0x${Number(tag).toString(16)}`;
const SNMP_DEFAULT = {
  sysDescr: '1.3.6.1.2.1.1.1.0',
  sysName: '1.3.6.1.2.1.1.5.0',
  sysUpTime: '1.3.6.1.2.1.1.3.0',
};

// A small BER reader: enough for an SNMP v1 reply.
function berRead(buf, at = 0) {
  if (at + 2 > buf.length) return null;
  const tag = buf[at];
  let p = at + 1;
  let len = buf[p++];
  if (len & 0x80) {
    const n = len & 0x7f;
    if (!n || p + n > buf.length) return null;
    len = 0;
    for (let i = 0; i < n; i += 1) len = len * 256 + buf[p++];
  }
  const end = p + len;
  if (end > buf.length) return null;
  const body = buf.subarray(p, end);
  const node = { tag, text: '', children: [] };
  const constructed = (tag & 0x20) !== 0;
  if (constructed) {
    let q = 0;
    while (q < body.length) {
      const child = berRead(body, q);
      if (!child) break;
      node.children.push(child);
      q = child.end;
    }
  } else if (tag === 0x04) node.text = body.toString('utf8');
  else if (tag === 0x06) node.text = oidText(body);
  else if (tag === 0x43 || tag === 0x41 || tag === 0x42) node.text = String(body.readUInt32BE(0));
  else if (tag === 0x40) node.text = [...body].join('.');
  else if (tag === 0x02) {
    let v = 0;
    for (const b of body) v = v * 256 + b;
    node.text = String(v);
  }
  node.end = end;
  return node;
}
function oidText(body) {
  if (!body.length) return '';
  const parts = [Math.floor(body[0] / 40), body[0] % 40];
  let v = 0;
  for (let i = 1; i < body.length; i += 1) {
    v = v * 128 + (body[i] & 0x7f);
    if (!(body[i] & 0x80)) { parts.push(v); v = 0; }
  }
  return parts.join('.');
}

// ---------------------------------------------------------------- Wake-on-LAN
// The magic packet: six 0xff bytes, then the MAC sixteen times. 102 bytes.
function magic(mac) {
  const hex = String(mac || '').replace(/[^0-9a-f]/gi, '');
  if (hex.length !== 12) return null;
  const body = Buffer.from(hex, 'hex');
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array.from({ length: 16 }, () => body)]);
}
function sendWol(packet, to) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket(net.isIP(to) === 6 ? 'udp6' : 'udp4');
    let done = false;
    const finish = (v) => { if (done) return; done = true; try { sock.close(); } catch { /* closed */ } resolve(v); };
    sock.once('error', (e) => finish({ ok: false, error: e.message, to }));
    sock.bind(() => {
      try { sock.setBroadcast(true); } catch { /* a unicast address needs no flag */ }
      sock.send(packet, 9, to, (e) => finish(e ? { ok: false, error: e.message, to } : { ok: true, to }));
    });
  });
}

async function wol(mac, broadcast) {
  const packet = magic(mac);
  if (!packet) return { ok: false, error: 'a MAC needs six hex pairs' };
  // The global broadcast comes first. Some hosts block it, so a directed
  // broadcast on each local address is tried next.
  const tries = [isIp(broadcast) ? broadcast : '255.255.255.255'];
  for (const a of Object.values(os.networkInterfaces()).flat()) {
    if (!a || a.family !== 'IPv4' || !a.address || !a.netmask) continue;
    const ip = a.address.split('.').map(Number);
    const mask = a.netmask.split('.').map(Number);
    if (ip.length !== 4 || mask.length !== 4) continue;
    tries.push(ip.map((n, i) => ((n & mask[i]) | (~mask[i] & 255))).join('.'));
  }
  let last = null;
  for (const to of [...new Set(tries)]) {
    const r = await sendWol(packet, to);
    if (r.ok) return { ok: true, sent: true, bytes: packet.length, mac, broadcast: to };
    last = r;
  }
  return { ok: false, error: `${last ? last.error : 'send failed'} (this host blocks broadcast packets)`, bytes: packet.length, mac };
}

// ---------------------------------------------------------------- TCP test
function tcp(host, port, ms = 3000) {
  return new Promise((resolve) => {
    if (!isHost(host)) return resolve({ ok: false, error: 'bad host' });
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1 || p > 65535) return resolve({ ok: false, error: 'bad port' });
    const started = Date.now();
    const sock = net.connect({ host, port: p });
    let done = false;
    const finish = (v) => { if (done) return; done = true; sock.destroy(); resolve(v); };
    sock.setTimeout(ms);
    sock.once('connect', () => finish({ ok: true, host, port: p, open: true, ms: Date.now() - started }));
    sock.once('timeout', () => finish({ ok: true, host, port: p, open: false, ms: ms, error: 'timeout' }));
    sock.once('error', (e) => finish({ ok: true, host, port: p, open: false, ms: Date.now() - started, error: e.code || e.message }));
  });
}

// ------------------------------------------------------- the six checks
// HTTP: one GET, with its code, time and size. Node follows the redirects and
// reports the last URL, so a 302 is a pass and the page can see where it went.
async function httpGet(raw, ms = 8000) {
  let u;
  try { u = new URL(String(raw)); } catch { return { ok: false, error: 'bad URL' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'only http or https' };
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), ms);
  const started = Date.now();
  try {
    const r = await fetch(u, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': 'netcraft-probe' } });
    const body = await r.text();
    return {
      ok: true, url: u.href, final: r.url, status: r.status, ms: Date.now() - started,
      type: r.headers.get('content-type') || '', server: r.headers.get('server') || '',
      bytes: Buffer.byteLength(body), redirect: r.url && r.url !== u.href,
    };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? `timeout after ${ms} ms` : (e.cause && e.cause.code) || e.message };
  } finally { clearTimeout(stop); }
}

// TLS: the handshake and the certificate. A self-signed certificate is not a
// failure of reachability: the answer says authorized:false and the page shows
// it as a warning.
function tlsInfo(host, port = 443, ms = 6000) {
  return new Promise((resolve) => {
    if (!isHost(host)) return resolve({ ok: false, error: 'bad host' });
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1 || p > 65535) return resolve({ ok: false, error: 'bad port' });
    const started = Date.now();
    let done = false;
    const finish = (v) => { if (done) return; done = true; try { sock.destroy(); } catch { /* closed */ } resolve(v); };
    const sock = tls.connect({ host, port: p, servername: net.isIP(host) ? undefined : host, rejectUnauthorized: false, timeout: ms }, () => {
      const c = sock.getPeerCertificate() || {};
      const sub = c.subject || {};
      const iss = c.issuer || {};
      const until = c.valid_to ? Date.parse(c.valid_to) : NaN;
      finish({
        ok: true, host, port: p, ms: Date.now() - started,
        protocol: sock.getProtocol(), cipher: (sock.getCipher() || {}).name || '',
        authorized: sock.authorized === true,
        subject: sub.CN || Object.values(sub)[0] || '',
        issuer: iss.CN || iss.O || '',
        validTo: c.valid_to || '',
        daysLeft: Number.isFinite(until) ? Math.floor((until - Date.now()) / 86400000) : null,
      });
    });
    sock.once('timeout', () => finish({ ok: false, error: `timeout after ${ms} ms` }));
    sock.once('error', (e) => finish({ ok: false, error: e.code || e.message }));
  });
}

// SSH: the first line of the banner, which most servers send before any key.
function sshBanner(host, port = 22, ms = 4000) {
  return new Promise((resolve) => {
    if (!isHost(host)) return resolve({ ok: false, error: 'bad host' });
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1 || p > 65535) return resolve({ ok: false, error: 'bad port' });
    const started = Date.now();
    const sock = net.connect({ host, port: p });
    let text = '';
    let done = false;
    const finish = (v) => { if (done) return; done = true; try { sock.destroy(); } catch { /* closed */ } resolve(v); };
    sock.setTimeout(ms);
    sock.on('data', (chunk) => {
      text += chunk.toString('utf8');
      if (text.includes('\n') || text.length >= 255) {
        finish({ ok: true, host, port: p, ms: Date.now() - started, banner: text.split(/\r?\n/)[0].trim().slice(0, 120) });
      }
    });
    sock.once('connect', () => { if (text) finish({ ok: true, host, port: p, ms: Date.now() - started, banner: text.split(/\r?\n/)[0].trim() }); });
    sock.once('timeout', () => finish({ ok: text.length > 0, host, port: p, ms, banner: text.split(/\r?\n/)[0].trim(), error: text ? undefined : 'timeout: no banner' }));
    sock.once('error', (e) => finish({ ok: false, error: e.code || e.message }));
    sock.once('close', () => { if (!done) finish({ ok: false, error: 'closed before a banner' }); });
  });
}

// Prometheus: a GET of /metrics, and a count of the lines that carry a value.
async function promScrape(raw, ms = 8000) {
  let u;
  try { u = new URL(String(raw)); } catch { return { ok: false, error: 'bad URL' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'only http or https' };
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), ms);
  const started = Date.now();
  try {
    const r = await fetch(u, { signal: ctl.signal, headers: { accept: 'text/plain', 'user-agent': 'netcraft-probe' } });
    const body = await r.text();
    const lines = body.split('\n').map((l) => l.trim());
    // A metric line is "name 12" or "name{label="x"} 12". An HTML page has
    // many lines but none of them look like this, so it is not a scrape.
    const metric = /^[a-zA-Z_:][a-zA-Z0-9_:]*(\{[^}]*\})?\s+[-+0-9.eE]+/;
    const metrics = lines.filter((l) => metric.test(l)).length;
    const prom = /^#\s*(HELP|TYPE)\s/m.test(body) || metrics > 0;
    return { ok: true, url: u.href, status: r.status, ms: Date.now() - started, bytes: Buffer.byteLength(body), metrics, prom, type: r.headers.get('content-type') || '' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? `timeout after ${ms} ms` : (e.cause && e.cause.code) || e.message };
  } finally { clearTimeout(stop); }
}

// Prometheus: one instant query, read on this machine. A browser is often
// blocked by CORS, and Prometheus is usually on the LAN.
async function promQuery(base, query, ms = 12000) {
  let b;
  try { b = new URL(String(base)); } catch { return { ok: false, error: 'bad Prometheus address' }; }
  if (b.protocol !== 'http:' && b.protocol !== 'https:') return { ok: false, error: 'only http or https' };
  if (!String(query || '').trim()) return { ok: false, error: 'no query' };
  const u = new URL('/api/v1/query', b);
  u.searchParams.set('query', String(query));
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(u, { signal: ctl.signal, headers: { accept: 'application/json', 'user-agent': 'netcraft-probe' } });
    const body = await r.text();
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}`, body: body.slice(0, 400) };
    return { ok: true, ...JSON.parse(body) };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? `timeout after ${ms} ms` : (e.cause && e.cause.code) || e.message };
  } finally { clearTimeout(stop); }
}

// Prometheus targets: which exporters this Prometheus scrapes, and their
// health. The YMatrix setup uses matrixdb_exporter on 9273, node_exporter on
// 9100 and gate_exporter on 9275; this call shows each one.
async function promTargets(base, ms = 12000) {
  let b;
  try { b = new URL(String(base)); } catch { return { ok: false, error: 'bad Prometheus address' }; }
  if (b.protocol !== 'http:' && b.protocol !== 'https:') return { ok: false, error: 'only http or https' };
  const u = new URL('/api/v1/targets', b);
  u.searchParams.set('state', 'active');
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(u, { signal: ctl.signal, headers: { accept: 'application/json', 'user-agent': 'netcraft-probe' } });
    const body = await r.text();
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}`, body: body.slice(0, 400) };
    return { ok: true, ...JSON.parse(body) };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? `timeout after ${ms} ms` : (e.cause && e.cause.code) || e.message };
  } finally { clearTimeout(stop); }
}

// ------------------------------------------------------------- nmap sweep
// A discovery sweep needs nmap, which the page cannot run. The guard below
// allows a private IPv4 range only: this tool is for a LAN, not the internet.
function privateRange(text) {
  const s = String(text || '').trim();
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(s);
  if (!m) return false;
  const o = m.slice(1, 5).map(Number);
  if (o.some((n) => n > 255)) return false;
  const prefix = m[5] === undefined ? 32 : Number(m[5]);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  const ip = ((o[0] * 16777216) + (o[1] * 65536) + (o[2] * 256) + o[3]) >>> 0;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const net = (ip & mask) >>> 0;
  const inside = (base, bits) => {
    const bm = (0xffffffff << (32 - bits)) >>> 0;
    return (net & bm) === (base & bm);
  };
  return inside(0x0a000000, 8) || inside(0xac100000, 12)
    || inside(0xc0a80000, 16) || inside(0x7f000000, 8);
}

const xmlDecode = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&amp;/g, '&');

function xmlAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(String(tag || ''));
  return m ? xmlDecode(m[1] !== undefined ? m[1] : m[2]) : '';
}

// The same shape the page parses: ip, hostname, mac, vendor, open ports.
function parseNmap(xml) {
  if (!/<nmaprun\b/i.test(xml)) return { ok: false, hosts: [], error: 'this is not an nmap XML answer' };
  const hosts = [];
  const hostRe = /<host\b[^>]*>([\s\S]*?)<\/host>/gi;
  let m;
  while ((m = hostRe.exec(xml))) {
    const block = m[1];
    const status = (xmlAttr(/<status\b[^>]*>/i.exec(block)?.[0] || '', 'state') || 'unknown').toLowerCase();
    let ip = ''; let mac = ''; let vendor = '';
    const addrRe = /<address\b[^>]*>/gi;
    let a;
    while ((a = addrRe.exec(block))) {
      const type = (xmlAttr(a[0], 'addrtype') || '').toLowerCase();
      if ((type === 'ipv4' || type === 'ipv6') && !ip) ip = xmlAttr(a[0], 'addr');
      if (type === 'mac' && !mac) { mac = xmlAttr(a[0], 'addr'); vendor = xmlAttr(a[0], 'vendor'); }
    }
    const hostname = xmlAttr(/<hostname\b[^>]*>/i.exec(block)?.[0] || '', 'name');
    const ports = [];
    const portRe = /<port\b([^>]*)>([\s\S]*?)<\/port>/gi;
    let p;
    while ((p = portRe.exec(block))) {
      const port = Number(xmlAttr(`<port ${p[1]}>`, 'portid'));
      if (!Number.isInteger(port) || port < 1 || port > 65535) continue;
      const state = (xmlAttr(/<state\b[^>]*>/i.exec(p[2])?.[0] || '', 'state') || '').toLowerCase();
      if (state !== 'open' && state !== 'open|filtered') continue;
      const svc = /<service\b[^>]*>/i.exec(p[2])?.[0] || '';
      ports.push({ port, service: xmlAttr(svc, 'name'), product: xmlAttr(svc, 'product') });
    }
    ports.sort((x, y) => x.port - y.port);
    hosts.push({ ip, hostname, mac, vendor, ports, status, os: xmlAttr(/<osmatch\b[^>]*>/i.exec(block)?.[0] || '', 'name') });
  }
  return { ok: true, hosts, error: '' };
}

// A connect scan does not need a raw socket. 4 MB is room for a /24's XML.
function runCapture(file, args, ms = 120000) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: ms, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ err, out: String(stdout || ''), errOut: String(stderr || '') });
    });
  });
}

async function sweep(range) {
  const r = String(range || '').trim();
  if (!privateRange(r)) return { ok: false, error: 'only a private range' };
  const res = await runCapture('nmap', ['-oX', '-', '-sT', '-T3', '--top-ports', '200', r]);
  if (res.err && res.err.code === 'ENOENT') return { ok: false, error: 'nmap is not installed on this computer' };
  if (!res.out.trim()) {
    return { ok: false, error: (res.err && res.err.message) || res.errOut.trim().slice(0, 300) || 'nmap gave no answer' };
  }
  const p = parseNmap(res.out);
  return {
    ok: p.ok, range: r, hosts: p.hosts,
    error: p.error || (res.err ? String(res.err.message || '').slice(0, 200) : ''),
  };
}

// ---------------------------------------------------------------- HTTP shell
function addresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a && a.address && !a.internal) out.push(`${a.address}/${a.family}`);
  }
  return out;
}

const json = (res, code, obj) => {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
  });
  res.end(body);
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const q = url.searchParams;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-max-age': '600',
    });
    return res.end();
  }
  if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'only GET' });
  try {
    switch (url.pathname) {
      case '/health':
        return json(res, 200, {
          ok: true, name: 'netcraft-probe', version: VERSION, host: os.hostname(),
          platform: `${process.platform} ${process.arch}`, node: process.version,
          addresses: addresses(), tools: { ping: await has('ping'), traceroute: await has(process.platform === 'win32' ? 'tracert' : 'traceroute') },
        });
      case '/ping':
        return json(res, 200, await ping(q.get('host') || '', q.get('count') || 4));
      case '/trace':
        return json(res, 200, await trace(q.get('host') || ''));
      case '/dns':
        return json(res, 200, await lookup(q.get('name') || '', q.get('type') || 'A'));
      case '/snmp': {
        const oid = String(q.get('oid') || SNMP_DEFAULT.sysDescr);
        if (!/^[0-9.]{3,120}$/.test(oid)) return json(res, 400, { ok: false, error: 'bad OID' });
        return json(res, 200, await snmpGet(q.get('host') || '', q.get('community') || 'public', oid));
      }
      case '/wol':
        return json(res, 200, await wol(q.get('mac') || '', q.get('broadcast') || '255.255.255.255'));
      case '/tcp':
        return json(res, 200, await tcp(q.get('host') || '', q.get('port') || 80));
      case '/http':
        return json(res, 200, await httpGet(q.get('url') || ''));
      case '/tls':
        return json(res, 200, await tlsInfo(q.get('host') || '', q.get('port') || 443));
      case '/ssh':
        return json(res, 200, await sshBanner(q.get('host') || '', q.get('port') || 22));
      case '/prom':
        return json(res, 200, await promScrape(q.get('url') || ''));
      case '/promquery':
        return json(res, 200, await promQuery(q.get('base') || '', q.get('query') || ''));
      case '/promtargets':
        return json(res, 200, await promTargets(q.get('base') || ''));
      case '/sweep':
        return json(res, 200, await sweep(q.get('range') || ''));
      case '/oids':
        return json(res, 200, { ok: true, oids: SNMP_DEFAULT });
      default:
        return json(res, 404, { ok: false, error: `no such path: ${url.pathname}` });
    }
  } catch (e) {
    return json(res, 500, { ok: false, error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`netcraft-probe ${VERSION} on http://127.0.0.1:${PORT}`);
  console.log('Endpoints: /health /ping /trace /dns /snmp /wol /tcp /http /tls /ssh /prom /promquery /promtargets /sweep /oids');
});
