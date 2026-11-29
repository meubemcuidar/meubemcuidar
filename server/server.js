'use strict';
// Servidor do Zumbi Quest. Roda igual no Windows e no Linux (Node 18+).
// 1) Entrega os arquivos do jogo (index.html, game.js, lib/, icon.svg, manifest).
// 2) Repassa mensagens entre o host de cada sala e os outros jogadores (WebSocket em /ws).
// 3) Lista as salas abertas em /zq-rooms, pra "Partida Rápida" achar gente sozinha.
//    A partida continua rodando no aparelho do host; o servidor só entrega as mensagens.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = path.resolve(__dirname, '..');
const MAX_PLAYERS = 5;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
// só estes caminhos saem pra fora: nada de server/, deploy/ ou .git/
const ALLOW = /^(index\.html|game\.js|icon\.svg|manifest\.webmanifest|favicon\.ico|lib\/[\w.-]+\.js)$/;

function serve(req, res) {
  const url = decodeURIComponent(req.url.split('?')[0]);

  if (url === '/zq-server') return json(res, { relay: true, rooms: rooms.size, max: MAX_PLAYERS });
  if (url === '/zq-rooms') return json(res, { rooms: openRooms() });

  const rel = (url === '/' ? 'index.html' : url.replace(/^\/+/, '')).replace(/\\/g, '/');
  if (!ALLOW.test(rel)) { res.writeHead(404); return res.end('404'); }
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('403'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}
function json(res, obj) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}
const server = http.createServer(serve);

// code -> { host, peers: Map<cid, ws>, players, started, pub, at }
const rooms = new Map();
let nextCid = 1;
// salas que ainda aceitam gente, da mais cheia pra mais vazia (assim o grupo se junta numa só)
function openRooms() {
  const out = [];
  for (const [code, r] of rooms) {
    if (r.started || !r.pub || r.players >= MAX_PLAYERS) continue;
    out.push({ code, players: r.players, age: Math.round((Date.now() - r.at) / 1000) });
  }
  return out.sort((a, b) => b.players - a.players || a.code.localeCompare(b.code));
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };

wss.on('connection', ws => {
  ws.missed = 0;
  ws.on('pong', () => { ws.missed = 0; });
  ws.on('message', () => { ws.missed = 0; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.op === 'host') {
      const code = String(m.code || '').toUpperCase().slice(0, 6);
      if (!/^[A-Z0-9]{4,6}$/.test(code) || rooms.has(code) || ws.room) { send(ws, { op: 'taken' }); return; }
      rooms.set(code, { host: ws, peers: new Map(), players: 1, started: false, pub: m.pub !== false, at: Date.now() });
      ws.room = code; ws.isHost = true;
      send(ws, { op: 'hosted', code });
      log('sala criada', code, m.pub === false ? '(privada)' : '(publica)');
    } else if (m.op === 'meta' && ws.isHost) {
      const r = rooms.get(ws.room); if (!r) return;
      if (typeof m.n === 'number') r.players = Math.max(1, Math.min(MAX_PLAYERS, m.n | 0));
      if (typeof m.started === 'boolean') r.started = m.started;
      if (typeof m.pub === 'boolean') r.pub = m.pub;
    } else if (m.op === 'find') {
      send(ws, { op: 'rooms', rooms: openRooms() });
    } else if (m.op === 'join') {
      const code = String(m.code || '').toUpperCase().slice(0, 6), r = rooms.get(code);
      if (!r || ws.room) { send(ws, { op: 'nf' }); return; }
      if (r.started) { send(ws, { op: 'busy' }); return; }
      if (r.peers.size >= MAX_PLAYERS - 1) { send(ws, { op: 'full' }); return; }
      ws.cid = nextCid++; ws.room = code; r.peers.set(ws.cid, ws);
      send(ws, { op: 'joined' }); send(r.host, { op: 'peer', cid: ws.cid });
    } else if (m.op === 'd') {
      const r = rooms.get(ws.room); if (!r) return;
      if (ws.isHost) send(r.peers.get(m.cid), JSON.stringify({ op: 'd', d: m.d }));
      else send(r.host, JSON.stringify({ op: 'd', cid: ws.cid, d: m.d }));
    } else if (m.op === 'b' && ws.isHost) {
      const r = rooms.get(ws.room); if (!r) return;
      const out = JSON.stringify({ op: 'd', d: m.d });
      for (const p of r.peers.values()) send(p, out);
    } else if (m.op === 'kick' && ws.isHost) {
      const r = rooms.get(ws.room), p = r && r.peers.get(m.cid);
      if (p) p.close();
    }
  });
  ws.on('close', () => {
    const r = rooms.get(ws.room); if (!r) return;
    if (ws.isHost) {
      for (const p of r.peers.values()) { send(p, { op: 'closed' }); p.close(); }
      rooms.delete(ws.room); log('sala fechada', ws.room);
    } else if (r.peers.delete(ws.cid)) send(r.host, { op: 'left', cid: ws.cid });
  });
});
// derruba conexões mortas (celular que perdeu sinal), mas com folga:
// um celular com a tela apagada ou o navegador em segundo plano demora pra responder,
// então só cai depois de ~45s sem dar sinal de vida.
setInterval(() => {
  for (const ws of wss.clients) {
    ws.missed = (ws.missed || 0) + 1;
    if (ws.missed > 3) { ws.terminate(); continue; }
    try { ws.ping(); } catch (e) { }
  }
}, 15000);

function log(...a) { console.log(new Date().toISOString(), ...a); }
function lanIPs() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) {
    if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  }
  return out;
}
server.listen(PORT, HOST, () => {
  log(`Zumbi Quest no ar (${os.platform()}), porta ${PORT}`);
  console.log(`  neste computador: http://localhost:${PORT}`);
  for (const ip of lanIPs()) console.log(`  no celular (mesmo Wi-Fi): http://${ip}:${PORT}`);
  console.log(`  teste: http://localhost:${PORT}/zq-server`);
});
