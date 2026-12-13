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
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const VERSION = '0.7';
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

// ------------------------------------------------------------- nmap profiles (background jobs)
// Fixed profiles only: a page picks one by name and gives a private target; it never passes its own nmap arguments.
// Read-only information scripts (NSE "safe", no logins, nothing changed on the device), the Angry IP Scanner fetchers
// (NetBIOS, web detect) and much more: names, makers, models, versions, certificates, SNMP, UPnP, SMB, IPMI.
const NSE_INFO = ['banner', 'http-title', 'http-server-header', 'http-headers', 'http-generator', 'http-robots.txt', 'http-favicon',
  'ssl-cert', 'ssh-hostkey', 'ssh2-enum-algos', 'smb-os-discovery', 'smb2-security-mode', 'smb2-time', 'smb-protocols', 'nbstat',
  'snmp-sysdescr', 'snmp-info', 'snmp-interfaces', 'upnp-info', 'ipmi-version', 'rdp-ntlm-info', 'telnet-ntlm-info', 'ntp-info',
  'rpcinfo', 'nfs-showmount', 'afp-serverinfo', 'vnc-info', 'mysql-info', 'ms-sql-info', 'redis-info', 'memcached-info',
  'mongodb-info', 'dns-service-discovery', 'hnap-info'];
const EVERY_PORTS = 'U:53,67,69,123,137,161,500,623,1900,5353,5683,T:1-1024,1433,1521,1883,2049,2375,3000,3306,3389,5000,5001,5432,5900,6379,8000-8100,8123,8443,8888,9000,9090,9100,9200,10000,11211,27017,32400';
const NMAP_PROFILES = {
  discover: { label: 'Who is there (ping sweep)', args: ['-sn', '-PR', '-PE', '-PS22,80,443'], max: 22, ms: 300000 },
  quick: { label: 'Quick ports (top 100)', args: ['-sS', '-T4', '--top-ports', '100'], max: 24, ms: 300000 },
  ports: { label: 'Common ports (top 1000)', args: ['-sS', '-T4', '--top-ports', '1000'], max: 24, ms: 600000 },
  all: { label: 'Every TCP port (1–65535)', args: ['-sS', '-T4', '-p-'], max: 28, ms: 1200000 },
  services: { label: 'Services and versions', args: ['-sS', '-sV', '-T4', '--top-ports', '1000'], max: 26, ms: 900000 },
  os: { label: 'Operating system guess', args: ['-sS', '-O', '--osscan-guess', '-T4', '--top-ports', '100'], max: 26, ms: 600000 },
  udp: { label: 'UDP (top 50)', args: ['-sU', '-sV', '--version-light', '-T4', '--top-ports', '50'], max: 28, ms: 900000 },
  info: { label: 'Information scripts (names, makers, certificates, SNMP, UPnP, SMB…)', args: ['-sS', '-sV', '-T4', '--top-ports', '1000', '--script', NSE_INFO.join(',')], max: 28, ms: 1200000 },
  everything: { label: 'Everything about one device', args: ['-sS', '-sU', '-sV', '-O', '--osscan-guess', '--traceroute', '-T4', '-p', EVERY_PORTS, '--script', NSE_INFO.join(',')], max: 32, ms: 1800000 },
};
const NMAP_DIR = process.env.PROBE_DATA ? path.join(process.env.PROBE_DATA, 'nmap') : '/app/data/nmap';
const jobs = new Map();
const cut = (t, n) => (String(t || '').length > n ? `${String(t).slice(0, n)}…` : String(t || ''));
function parseNmapFull(xml) {
  const tag = (block, name) => new RegExp(`<${name}\\b[^>]*>`, 'i').exec(block)?.[0] || '';
  const scriptsOf = (block) => { const out = []; const re = /<script\b([^>]*?)(?:\/>|>([\s\S]*?)<\/script>)/gi; let m;
    while ((m = re.exec(block))) out.push({ id: xmlAttr(`<s ${m[1]}>`, 'id'), output: cut(xmlAttr(`<s ${m[1]}>`, 'output'), 6000) }); return out; };
  const hosts = []; const hostRe = /<host\b[^>]*>([\s\S]*?)<\/host>/gi; let m;
  while ((m = hostRe.exec(xml))) {
    const b = m[1]; const h = { ip: '', mac: '', vendor: '', names: [], status: xmlAttr(tag(b, 'status'), 'state'), reason: xmlAttr(tag(b, 'status'), 'reason'), ports: [], extra: [], os: [], scripts: [], trace: [] };
    let a; const ar = /<address\b[^>]*>/gi; while ((a = ar.exec(b))) { const t = xmlAttr(a[0], 'addrtype'); if (t === 'mac') { h.mac = xmlAttr(a[0], 'addr'); h.vendor = xmlAttr(a[0], 'vendor'); } else if (!h.ip) h.ip = xmlAttr(a[0], 'addr'); }
    const nr = /<hostname\b[^>]*>/gi; while ((a = nr.exec(b))) h.names.push(xmlAttr(a[0], 'name'));
    const pr = /<port\b([^>]*)>([\s\S]*?)<\/port>/gi; let p;
    while ((p = pr.exec(b))) { const st = tag(p[2], 'state'); const sv = tag(p[2], 'service'); const cpes = [...p[2].matchAll(/<cpe>([^<]*)<\/cpe>/gi)].map((x) => x[1]);
      h.ports.push({ port: Number(xmlAttr(`<p ${p[1]}>`, 'portid')), proto: xmlAttr(`<p ${p[1]}>`, 'protocol'), state: xmlAttr(st, 'state'), reason: xmlAttr(st, 'reason'),
        service: xmlAttr(sv, 'name'), product: xmlAttr(sv, 'product'), version: xmlAttr(sv, 'version'), extrainfo: xmlAttr(sv, 'extrainfo'), devicetype: xmlAttr(sv, 'devicetype'),
        ostype: xmlAttr(sv, 'ostype'), tunnel: xmlAttr(sv, 'tunnel'), method: xmlAttr(sv, 'method'), cpe: cpes, scripts: scriptsOf(p[2]) }); }
    const er = /<extraports\b[^>]*>/gi; while ((a = er.exec(b))) h.extra.push({ state: xmlAttr(a[0], 'state'), count: Number(xmlAttr(a[0], 'count')) });
    const or = /<osmatch\b([^>]*)>([\s\S]*?)<\/osmatch>/gi; let o;
    while ((o = or.exec(b))) { const c = tag(o[2], 'osclass'); h.os.push({ name: xmlAttr(`<o ${o[1]}>`, 'name'), accuracy: Number(xmlAttr(`<o ${o[1]}>`, 'accuracy')), type: xmlAttr(c, 'type'), vendor: xmlAttr(c, 'vendor'), family: xmlAttr(c, 'osfamily'), gen: xmlAttr(c, 'osgen') }); }
    h.os = h.os.slice(0, 5);
    const up = tag(b, 'uptime'); if (up) h.uptime = { seconds: Number(xmlAttr(up, 'seconds')), since: xmlAttr(up, 'lastboot') };
    const di = tag(b, 'distance'); if (di) h.hops = Number(xmlAttr(di, 'value'));
    const hs = /<hostscript>([\s\S]*?)<\/hostscript>/i.exec(b); if (hs) h.scripts = scriptsOf(hs[1]);
    const tr = /<hop\b[^>]*>/gi; while ((a = tr.exec(b))) h.trace.push({ ttl: Number(xmlAttr(a[0], 'ttl')), ip: xmlAttr(a[0], 'ipaddr'), rtt: Number(xmlAttr(a[0], 'rtt')), host: xmlAttr(a[0], 'host') });
    hosts.push(h);
  }
  const fin = tag(xml, 'finished'); const hs = tag(xml, 'hosts');
  return { hosts, summary: xmlAttr(fin, 'summary'), elapsed: Number(xmlAttr(fin, 'elapsed')), up: Number(xmlAttr(hs, 'up')), down: Number(xmlAttr(hs, 'down')), version: xmlAttr(tag(xml, 'nmaprun'), 'version') };
}
function nmapStart(target, profile) {
  const t = String(target || '').trim(); const P = NMAP_PROFILES[profile];
  if (!P) return { ok: false, error: `no such profile: ${profile}` };
  if (!privateRange(t)) return { ok: false, error: 'only a private address or range' };
  const bits = t.includes('/') ? Number(t.split('/')[1]) : 32;
  if (bits < P.max) return { ok: false, error: `“${P.label}” takes a range of /${P.max} or smaller (${2 ** (32 - P.max)} addresses at most)` };
  const running = [...jobs.values()].filter((j) => j.state === 'running').length; if (running >= 2) return { ok: false, error: 'two nmap runs are going already: wait for one' };
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const job = { id, target: t, profile, label: P.label, state: 'running', started: Date.now(), percent: 0, task: '', xml: '', err: '' };
  jobs.set(id, job); for (const k of [...jobs.keys()].slice(0, Math.max(0, jobs.size - 30))) jobs.delete(k);
  const child = spawn('nmap', ['-oX', '-', '--stats-every', '5s', ...P.args, t], { windowsHide: true });
  const timer = setTimeout(() => { job.err = 'took too long: stopped'; child.kill('SIGTERM'); }, P.ms);
  child.stdout.on('data', (d) => { job.xml += d; const tp = [...String(d).matchAll(/<taskprogress\b[^>]*>/gi)].pop(); if (tp) { job.percent = Number(xmlAttr(tp[0], 'percent')) || job.percent; job.task = xmlAttr(tp[0], 'task'); } });
  child.stderr.on('data', (d) => { job.err = cut(job.err + d, 2000); });
  child.on('error', (e) => { job.state = 'failed'; job.err = e.code === 'ENOENT' ? 'nmap is not installed on this computer' : e.message; clearTimeout(timer); });
  child.on('close', () => {
    clearTimeout(timer); if (job.state === 'failed') return;
    const r = /<nmaprun\b/i.test(job.xml) ? parseNmapFull(job.xml) : null;
    job.state = r ? 'done' : 'failed'; job.percent = 100; job.took = Date.now() - job.started; job.result = r; job.xml = '';
    if (r) try { fs.mkdirSync(NMAP_DIR, { recursive: true }); try { fs.chmodSync(NMAP_DIR, 0o777); } catch { /* */ } fs.writeFileSync(path.join(NMAP_DIR, `${id}.json`), JSON.stringify({ id, target: t, profile, label: P.label, started: job.started, took: job.took, ...r })); } catch { /* not kept: still answered */ }
  });
  return { ok: true, id };
}
const jobView = (j, full) => ({ id: j.id, target: j.target, profile: j.profile, label: j.label, state: j.state, started: j.started, took: j.took || Date.now() - j.started,
  percent: j.percent, task: j.task, error: j.state === 'failed' ? (j.err || 'nmap gave no answer') : '', hosts: j.result ? j.result.hosts.length : 0, ...(full && j.result ? { result: j.result } : {}) });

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

// ── SSH reader (POST /sshread, only from this server's own API: a local key header, never through the page passthrough).
// One fixed, read-only script over SSH (password via the environment, or a private key in a 0600 temp file removed after);
// the host key is learned on first use and checked after (data/.ssh-known). Returns the raw sections; the API parses them.
const SSH_SCRIPT = [
  'export LC_ALL=C PATH=/usr/sbin:/usr/bin:/sbin:/bin:$PATH',
  'echo @@dmi; for f in sys_vendor product_name product_version product_serial product_uuid board_vendor board_name board_serial bios_vendor bios_version bios_date chassis_vendor chassis_type chassis_serial; do printf "%s=" $f; cat /sys/class/dmi/id/$f 2>/dev/null || echo; done',
  'echo @@os; cat /etc/os-release 2>/dev/null',
  'echo @@uname; uname -srm',
  'echo @@hostname; hostname 2>/dev/null || cat /etc/hostname',
  'echo @@uptime; cat /proc/uptime',
  'echo @@cpu; grep -m1 "model name" /proc/cpuinfo; grep -c ^processor /proc/cpuinfo; grep -m1 "physical id" /proc/cpuinfo >/dev/null && grep "physical id" /proc/cpuinfo | sort -u | wc -l',
  'echo @@mem; grep -E "^(MemTotal|MemAvailable|SwapTotal):" /proc/meminfo',
  'echo @@disks; lsblk -dnb -o NAME,SIZE,ROTA,TRAN,MODEL,SERIAL 2>/dev/null || cat /proc/partitions',
  "echo @@df; df -kP 2>/dev/null | awk 'NR>1 && $1 !~ /^(tmpfs|devtmpfs|overlay|shm|none|udev|cgroup|squashfs|efivarfs)/' | head -40",
  "echo @@dt; [ -r /proc/device-tree/model ] && { tr -d '\\000' < /proc/device-tree/model; echo; tr -d '\\000' < /proc/device-tree/serial-number 2>/dev/null; echo; }",
  'echo @@virt; systemd-detect-virt 2>/dev/null; [ -f /proc/1/cgroup ] && grep -qa -e docker -e lxc /proc/1/cgroup && echo container',
  'echo @@pve; pveversion 2>/dev/null',
  // the containers (read-only list): Docker in the PATH, else QNAP Container Station's or Synology Container Manager's own copy
  'echo @@docker; D=$(command -v docker 2>/dev/null); for p in /share/*/.qpkg/container-station/bin/docker /var/packages/ContainerManager/target/usr/bin/docker /var/packages/Docker/target/usr/bin/docker /usr/local/bin/docker; do [ -z "$D" ] && [ -x "$p" ] && D=$p; done; if [ -n "$D" ]; then $D ps -a --format "{{json .}}" 2>/dev/null || sudo -n $D ps -a --format "{{json .}}" 2>/dev/null || echo "@@nodocker"; fi | head -300',
  'echo @@dmidecode; if [ "$(id -u)" = 0 ]; then dmidecode -t 0,1,2,3,4,17 2>/dev/null | head -600; else sudo -n dmidecode -t 0,1,2,3,4,17 2>/dev/null | head -600; fi',
  'echo @@end',
].join('\n');
// ── Config backup (POST /sshconfig, local key only): one fixed, read-only way to print a device's settings per kind.
// linux: a POSIX script (OpenWrt uci, Proxmox, Debian/Ubuntu network, firewall, web server settings; never /etc/shadow or keys);
// the others: the device's own show/export command as the one remote command (routers and switches have no sh).
const CONFIG_LINUX = [
  'export LC_ALL=C PATH=/usr/sbin:/usr/bin:/sbin:/bin:$PATH',
  'f() { for x in "$@"; do [ -f "$x" ] && [ -r "$x" ] && { echo "@@file $x"; head -c 300000 "$x"; echo; }; done; }',
  'command -v uci >/dev/null 2>&1 && { echo "@@file uci export"; uci export 2>/dev/null; }',
  'f /etc/hostname /etc/hosts /etc/resolv.conf /etc/network/interfaces /etc/network/interfaces.d/* /etc/netplan/*.yaml /etc/dnsmasq.conf /etc/dnsmasq.d/*.conf /etc/fstab /etc/exports /etc/samba/smb.conf /etc/crontab /etc/sysctl.conf',
  'f /etc/pve/storage.cfg /etc/pve/datacenter.cfg /etc/pve/corosync.conf /etc/pve/firewall/cluster.fw /etc/pve/nodes/*/host.fw /etc/pve/nodes/*/qemu-server/*.conf /etc/pve/nodes/*/lxc/*.conf',
  'f /etc/nginx/nginx.conf /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf /etc/caddy/Caddyfile /etc/docker/daemon.json',
  'command -v nft >/dev/null 2>&1 && { echo "@@file nft list ruleset"; nft list ruleset 2>/dev/null; }',
  'echo @@end',
].join('\n');
const CONFIG_CMDS = {
  mikrotik: '/export terse',                       // RouterOS (v7 hides secrets by default)
  cisco: 'show running-config',                     // IOS / IOS-XE / NX-OS, also many look-alikes (Ruckus, Aruba OS-S, TP-Link Omada CLI)
  vyos: '/opt/vyatta/bin/vyatta-op-cmd-wrapper show configuration commands',   // VyOS, EdgeRouter
  junos: 'show configuration | display set | no-more',
  fortigate: 'show',
};
async function sshConfig(o) {
  const profile = String(o.profile || 'linux');
  if (profile !== 'linux' && !CONFIG_CMDS[profile]) throw new Error('no such kind of device');
  return sshRead(o, profile === 'linux' ? { script: CONFIG_LINUX } : { command: CONFIG_CMDS[profile] });
}
function localKey() { try { return fs.readFileSync('/app/data/.probe-local', 'utf8').trim(); } catch { return ''; } }
function readJsonBody(req, max = 65536) {
  return new Promise((ok, no) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > max) { no(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch { no(new Error('bad JSON')); } }); req.on('error', no); });
}
async function sshRead(o, how = { script: SSH_SCRIPT }) {
  const host = String(o.host || ''), user = String(o.user || ''), port = Number(o.port) || 22, secret = String(o.secret || '');
  if (!privateRange(host)) throw new Error('only a private address');
  if (!/^[a-z_][a-z0-9_.-]{0,31}$/i.test(user)) throw new Error('a plain user name');
  if (!secret) throw new Error('no password or key');
  const known = '/app/data/.ssh-known'; let keyFile = '';
  const args = ['-o', 'BatchMode=' + (secret.startsWith('-----BEGIN') ? 'yes' : 'no'), '-o', 'StrictHostKeyChecking=accept-new', '-o', `UserKnownHostsFile=${known}`,
    '-o', 'ConnectTimeout=8', '-o', 'ServerAliveInterval=10', '-o', 'NumberOfPasswordPrompts=1', '-o', 'LogLevel=ERROR', '-p', String(port)];
  let cmd = 'ssh', env = { ...process.env };
  if (secret.startsWith('-----BEGIN')) { keyFile = `/tmp/k-${process.pid}-${Date.now()}`; fs.writeFileSync(keyFile, secret.replace(/\r/g, '').trimEnd() + '\n', { mode: 0o600 }); args.push('-i', keyFile, '-o', 'PreferredAuthentications=publickey'); }
  else { cmd = 'sshpass'; args.unshift('-e', 'ssh'); env.SSHPASS = secret; args.push('-o', 'PreferredAuthentications=password,keyboard-interactive', '-o', 'PubkeyAuthentication=no'); }
  args.push(`${user}@${host}`, how.command || 'sh -s');
  try {
    return await new Promise((ok, no) => {
      const c = spawn(cmd, args, { env, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
      const t = setTimeout(() => c.kill('SIGKILL'), 60000);
      c.stdout.on('data', (d) => { if (out.length < (how.command || how.script !== SSH_SCRIPT ? 3000000 : 400000)) out += d; }); c.stderr.on('data', (d) => { if (err.length < 4000) err += d; });
      c.on('close', (code) => { clearTimeout(t);
        if (how.command) return code === 0 && out.trim() ? ok({ ok: true, host, at: Math.floor(Date.now() / 1000), text: out }) : no(new Error(code === 5 || /denied|Permission/i.test(err) ? 'the login was refused' : (err.trim().split('\n').pop() || (out.trim() ? `ssh ended (${code})` : 'the device printed nothing')).slice(0, 300)));
        if (!out.includes('@@end')) return no(new Error(code === 5 || /denied|Permission/i.test(err) ? 'the login was refused' : /REMOTE HOST IDENTIFICATION|Host key verification/i.test(err) ? 'the host key changed since the first read (a new machine, or someone in between): check it, then press “Forget key” on this login' : (err.trim().split('\n').pop() || `ssh ended (${code})`)));
        const sec = {}; let cur = ''; for (const line of out.split('\n')) { const m = /^@@([a-z]+)$/.exec(line.trim()); if (m) { cur = m[1]; sec[cur] = ''; } else if (cur) sec[cur] += line + '\n'; }
        ok({ ok: true, host, at: Math.floor(Date.now() / 1000), sections: how.script === SSH_SCRIPT ? sec : {}, ...(how.script === SSH_SCRIPT ? {} : { text: out }) }); });
      c.stdin.end(how.command ? '' : how.script + '\n');
    });
  } finally { if (keyFile) try { fs.unlinkSync(keyFile); } catch {} }
}

// ── Windows reader (POST /wmiread, local key only): daemon/wmiread.py, fixed WQL SELECT queries with Impacket; the login on stdin.
async function wmiRead(o) {
  const host = String(o.host || ''); if (!privateRange(host)) throw new Error('only a private address');
  const user = String(o.user || ''); if (!/^[\w.@\\-]{1,80}$/.test(user)) throw new Error('a plain user name (or DOMAIN\\user)');
  if (!o.secret) throw new Error('no password');
  const py = path.join(path.dirname(new URL(import.meta.url).pathname), 'wmiread.py'); if (!fs.existsSync(py)) throw new Error('the Windows reader (wmiread.py) is missing beside the probe');
  return await new Promise((ok, no) => {
    const c = spawn('python3', [py], { stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
    const t = setTimeout(() => c.kill('SIGKILL'), 95000);
    c.stdout.on('data', (d) => { if (out.length < 3000000) out += d; }); c.stderr.on('data', (d) => { if (err.length < 4000) err += d; });
    c.on('close', () => { clearTimeout(t); try { ok(JSON.parse(out)); } catch { no(new Error((err.trim().split('\n').pop() || 'the Windows reader gave no answer').slice(0, 300))); } });
    c.stdin.end(JSON.stringify({ host, user, secret: String(o.secret) }));
  });
}

// ── IPMI reader (POST /ipmiread, local key only): ipmitool over the LAN (lanplus, then plain lan), read-only commands only
//    (FRU, management board info, its network, chassis power, sensors). The password goes in by environment (-E), never on the command line.
async function ipmiRead(o) {
  const host = String(o.host || ''); if (!privateRange(host)) throw new Error('only a private address');
  const user = String(o.user || ''); if (!/^[\w.@-]{0,32}$/.test(user)) throw new Error('a plain user name');
  if (!o.secret) throw new Error('no password');
  const run = (iface, args) => new Promise((ok) => execFile('ipmitool', ['-I', iface, '-H', host, '-U', user, '-E', '-N', '3', '-R', '2', ...args],
    { timeout: 25000, maxBuffer: 2000000, env: { ...process.env, IPMI_PASSWORD: String(o.secret) } }, (e, out, err) => ok({ e, out: String(out || ''), err: String(err || '') })));
  let iface = 'lanplus', first = await run(iface, ['mc', 'info']);
  if (first.e) { const b = await run('lan', ['mc', 'info']); if (!b.e) { iface = 'lan'; first = b; } }
  if (first.e) { const m = (first.err || first.out).trim().split('\n').pop() || 'no answer';
    throw new Error(/password|auth|RAKP|privilege/i.test(m) ? 'the board refused the login (' + m.slice(0, 120) + ')' : /timeout|unable to establish|no response/i.test(m) ? 'no IPMI answer (UDP 623): is IPMI over LAN on in the board settings?' : m.slice(0, 200)); }
  const out = { ok: true, iface, mc: first.out };
  for (const [k, a] of [['fru', ['fru', 'print']], ['lan', ['lan', 'print']], ['chassis', ['chassis', 'status']], ['sdr', ['sdr', 'elist', 'full']]]) {
    const r = await run(iface, a); out[k] = r.out.slice(0, 400000); }
  return out;
}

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
  if (req.method === 'POST' && url.pathname === '/sshread') {   // the server's API only (local key); the page passthrough is GET-only
    const k = localKey(); if (!k || req.headers['x-craft-local'] !== k) return json(res, 403, { ok: false, error: 'not from here' });
    try { return json(res, 200, await sshRead(await readJsonBody(req))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && url.pathname === '/sshconfig') {   // config backup: fixed read-only commands (the server's API only)
    const k = localKey(); if (!k || req.headers['x-craft-local'] !== k) return json(res, 403, { ok: false, error: 'not from here' });
    try { return json(res, 200, await sshConfig(await readJsonBody(req))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && url.pathname === '/sshforget') {   // forget one host key learned on a first read (ssh-keygen -R)
    const k = localKey(); if (!k || req.headers['x-craft-local'] !== k) return json(res, 403, { ok: false, error: 'not from here' });
    try { const o = await readJsonBody(req); const host = String(o.host || ''); const port = Number(o.port) || 22; if (!privateRange(host)) throw new Error('only a private address');
      await new Promise((ok) => execFile('ssh-keygen', ['-R', port === 22 ? host : `[${host}]:${port}`, '-f', '/app/data/.ssh-known'], { timeout: 10000 }, () => ok()));
      try { fs.unlinkSync('/app/data/.ssh-known.old'); } catch {}
      return json(res, 200, { ok: true, said: 'Forgotten: the next read learns its key again' }); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && url.pathname === '/ipmiread') {
    const k = localKey(); if (!k || req.headers['x-craft-local'] !== k) return json(res, 403, { ok: false, error: 'not from here' });
    try { return json(res, 200, await ipmiRead(await readJsonBody(req))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
  }
  if (req.method === 'POST' && url.pathname === '/wmiread') {
    const k = localKey(); if (!k || req.headers['x-craft-local'] !== k) return json(res, 403, { ok: false, error: 'not from here' });
    try { return json(res, 200, await wmiRead(await readJsonBody(req))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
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
      case '/nmap':
        return json(res, 200, nmapStart(q.get('target') || '', q.get('profile') || 'quick'));
      case '/nmapjob': {
        const j = jobs.get(String(q.get('id') || '')); return j ? json(res, 200, { ok: true, ...jobView(j, true) }) : json(res, 404, { ok: false, error: 'no such run (the probe keeps the last 30 while it runs)' }); }
      case '/nmapjobs':
        return json(res, 200, { ok: true, jobs: [...jobs.values()].reverse().map((j) => jobView(j, false)), profiles: Object.entries(NMAP_PROFILES).map(([k, v]) => ({ id: k, label: v.label, max: v.max })) });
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
