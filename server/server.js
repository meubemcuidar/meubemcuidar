'use strict';
// Servidor do Zumbi Quest.
// 1) Entrega os arquivos do jogo (index.html, game.js, lib/).
// 2) Repassa mensagens entre o host de cada sala e os outros jogadores (WebSocket em /ws).
//    O jogo continua rodando no celular do host; o servidor só entrega as mensagens.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = path.resolve(__dirname, '..');
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/game.js': 'game.js', '/lib/peerjs.min.js': 'lib/peerjs.min.js' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/zq-server') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ relay: true, rooms: rooms.size })); return; }
  const f = FILES[url];
  if (!f) { res.writeHead(404); res.end('404'); return; }
  fs.readFile(path.join(ROOT, f), (err, data) => {
    if (err) { res.writeHead(500); res.end('erro'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)], 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// code -> { host: ws, peers: Map<cid, ws> }
const rooms = new Map();
let nextCid = 1;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };

wss.on('connection', ws => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.op === 'host') {
      const code = String(m.code || '').toUpperCase().slice(0, 6);
      if (!/^[A-Z0-9]{4,6}$/.test(code) || rooms.has(code) || ws.room) { send(ws, { op: 'taken' }); return; }
      rooms.set(code, { host: ws, peers: new Map() }); ws.room = code; ws.isHost = true;
      send(ws, { op: 'hosted', code });
      log('sala criada', code);
    } else if (m.op === 'join') {
      const code = String(m.code || '').toUpperCase().slice(0, 6), r = rooms.get(code);
      if (!r || ws.room) { send(ws, { op: 'nf' }); return; }
      if (r.peers.size >= 8) { send(ws, { op: 'full' }); return; }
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
// derruba conexões mortas (celular que perdeu sinal)
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch (e) { } } }, 10000);

function log(...a) { console.log(new Date().toISOString(), ...a); }
server.listen(PORT, HOST, () => log(`Zumbi Quest no ar: http://${HOST}:${PORT}`));
