'use strict';
/* =========================================================
   ZUMBI QUEST — sobrevivência top-down, co-op até 5 jogadores
   ========================================================= */
const T = 32, MW = 64, MH = 44, GAME_TIME = 300, STEP = 1 / 60;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function hex(c) { c = c.replace('#', ''); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
function shade(c, a) { const [r, g, b] = hex(c); const f = v => clamp(v + a, 0, 255) | 0; return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join(''); }

/* ===================== DADOS ===================== */
const WEAPONS = {
  pistola: { name: 'Pistola', type: 'gun', dmg: 28, cd: .26, spread: .04, mag: 12, reserve: Infinity, reload: 1.0, speed: 860, range: 520 },
  fuzil: { name: 'Fuzil', type: 'gun', dmg: 22, cd: .095, spread: .075, mag: 30, reserve: 180, reload: 1.6, speed: 1000, range: 650 },
  escopeta: { name: 'Escopeta', type: 'gun', dmg: 17, cd: .72, spread: .3, mag: 6, reserve: 42, reload: 1.9, speed: 820, range: 330, pellets: 7 },
  shuriken: { name: 'Shuriken', type: 'gun', dmg: 32, cd: .28, spread: .02, mag: 8, reserve: 64, reload: .9, speed: 700, range: 460, pierce: 2, proj: 1 },
  besta: { name: 'Besta', type: 'gun', dmg: 70, cd: .7, spread: .01, mag: 1, reserve: 40, reload: .55, speed: 900, range: 620, pierce: 4, proj: 2 },
  faca: { name: 'Faca', type: 'melee', dmg: 42, cd: .2, range: 42, arc: 2.0, kb: 120 },
  espada: { name: 'Espada', type: 'melee', dmg: 68, cd: .42, range: 62, arc: 2.7, kb: 280 },
};
const WKEYS = Object.keys(WEAPONS);

const CHARS = [
  {
    key: 'rex', name: 'Sgt. Rex', role: 'Soldado', spec: 'Poder de fogo: +50% munição',
    weapons: ['fuzil', 'pistola'], hp: 120, spd: 150, armor: 0, med: 1, gren: 2,
    ability: 'Rajada Total', abDesc: '6s atirando 2x mais rápido, sem gastar munição', abCd: 25,
    stats: [.6, .55, .85],
    pal: { skin: '#f2c49a', hair: '#4a3220', shirt: '#5f7d3c', shirt2: '#3e5426', pants: '#4a5a30', boots: '#2a2620', eye: '#1a1020', hat: 'helmet', hatCol: '#53702f' }
  },
  {
    key: 'kaya', name: 'Kaya', role: 'Ninja', spec: 'Velocidade: mais rápida e golpes críticos',
    weapons: ['faca', 'shuriken'], hp: 90, spd: 195, armor: 0, med: 1, gren: 1,
    ability: 'Investida Sombria', abDesc: 'avança cortando todos no caminho (fica invencível)', abCd: 7,
    stats: [.4, 1, .7],
    pal: { skin: '#f0c8a0', hair: '#1a1a2a', shirt: '#2c2c40', shirt2: '#1a1a28', pants: '#24243a', boots: '#141420', eye: '#1a1020', hat: 'band', hatCol: '#d03030', mask: true }
  },
  {
    key: 'bruno', name: 'Sir Bruno', role: 'Cavaleiro', spec: 'Resistência: muita vida e armadura',
    weapons: ['espada', 'besta'], hp: 220, spd: 135, armor: .35, med: 1, gren: 1,
    ability: 'Giro de Aço', abDesc: 'golpe giratório 360° que arremessa os zumbis', abCd: 9,
    stats: [1, .4, .9],
    pal: { skin: '#e8b890', hair: '#6a4a2a', shirt: '#a8b0c0', shirt2: '#707888', pants: '#606878', boots: '#404450', eye: '#1a1020', hat: 'knight', hatCol: '#c8d0dc' }
  },
  {
    key: 'lia', name: 'Dra. Lia', role: 'Médica', spec: 'Cura: kits curam o dobro e revive rápido',
    weapons: ['pistola', 'faca'], hp: 100, spd: 158, armor: 0, med: 3, gren: 1,
    ability: 'Aura de Cura', abDesc: 'cura 60 de todos por perto e levanta caídos', abCd: 18,
    stats: [.5, .65, .45],
    pal: { skin: '#f6d0b0', hair: '#c4602c', shirt: '#f2f2f2', shirt2: '#c8c8d0', pants: '#4a6aa0', boots: '#2a2a3a', eye: '#1a1020', hat: 'cap', hatCol: '#ffffff', long: true, cross: true }
  },
  {
    key: 'tonho', name: 'Tonho', role: 'Engenheiro', spec: 'Explosivos: granadas maiores, começa com 4',
    weapons: ['escopeta', 'pistola'], hp: 115, spd: 145, armor: .1, med: 1, gren: 4,
    ability: 'Torreta', abDesc: 'instala uma torreta automática por 15s', abCd: 24,
    stats: [.65, .5, 1],
    pal: { skin: '#c08860', hair: '#2a1a10', shirt: '#e88a20', shirt2: '#b06010', pants: '#3a5a90', boots: '#3a2a1a', eye: '#1a1020', hat: 'hard', hatCol: '#f2c420' }
  },
];

const ZTYPES = [
  { name: 'Zumbi', hp: 60, spd: 44, r: 11, cr: 11, dmg: 10, scale: 1, atk: 1.0 },
  { name: 'Corredor', hp: 34, spd: 96, r: 10, cr: 10, dmg: 7, scale: .95, atk: .8 },
  { name: 'Brutamonte', hp: 330, spd: 34, r: 18, cr: 13, dmg: 24, scale: 1.5, atk: 1.4 },
  { name: 'Abominação', hp: 3200, spd: 40, r: 28, cr: 14, dmg: 36, scale: 2.3, atk: 1.2 },
];
const PICK = ['med', 'gren', 'ammo'];

/* 5 waves dentro dos 5 minutos: 1 minuto cada, cada uma mais forte que a anterior.
   w = chance de cada tipo [zumbi, corredor, brutamonte]; burst = horda que entra junto com a wave. */
const WAVE_COUNT = 5, WAVE_TIME = GAME_TIME / WAVE_COUNT;
const WAVES = [
  { name: 'Os Primeiros', desc: 'Zumbis lentos chegando aos poucos.', interval: 2.2, batch: 1, w: [1, 0, 0], burst: 4, hpm: 1.0, boss: false },
  { name: 'Corredores', desc: 'Entram os corredores: fracos, mas rápidos.', interval: 1.7, batch: 1, w: [.68, .32, 0], burst: 7, hpm: 1.1, boss: false },
  { name: 'Brutamontes', desc: 'Zumbis grandes que aguentam muito tiro.', interval: 1.3, batch: 1, w: [.55, .33, .12], burst: 10, hpm: 1.2, boss: false },
  { name: 'O Cerco', desc: 'Horda vindo de todos os lados sem parar.', interval: 1.0, batch: 2, w: [.44, .38, .18], burst: 13, hpm: 1.35, boss: false },
  { name: 'Abominação', desc: 'O chefão entra junto com a horda final.', interval: .85, batch: 2, w: [.4, .36, .24], burst: 16, hpm: 1.5, boss: true },
];

/* ===================== MAPA ===================== */
const TG = 0, TD = 1, TR = 2, TF = 3, TW = 4, TRF = 5, TT = 6, TWA = 7, TC = 8, TCAR = 9, TFE = 10, TBR = 11;
const SOLIDT = [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1];
const SHOTBLK = [0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1];
let MAP = null;

function genMap(seed) {
  const R = mulberry32(seed), N = MW * MH, m = new Uint8Array(N), v = new Uint8Array(N);
  for (let i = 0; i < N; i++) v[i] = R() * 256 | 0;
  const inb = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
  const g = (x, y) => inb(x, y) ? m[y * MW + x] : TT;
  const s = (x, y, t, vv) => { if (inb(x, y)) { m[y * MW + x] = t; if (vv !== undefined) v[y * MW + x] = vv; } };
  const ri = (a, b) => a + (R() * (b - a + 1) | 0);
  const cx = MW >> 1, cy = MH >> 1, ry = cy - 1, rx = cx - 1;
  // terra
  for (let k = 0; k < 16; k++) { const x = ri(3, MW - 4), y = ri(3, MH - 4), r = ri(2, 4); for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + R() * 3) s(x + xx, y + yy, TD); }
  // praça
  for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 7; x <= cx + 7; x++) s(x, y, TF);
  // estradas
  for (let x = 0; x < MW; x++) for (let k = 0; k < 3; k++) s(x, ry + k, TR);
  for (let y = 0; y < MH; y++) for (let k = 0; k < 3; k++) s(rx + k, y, TR);
  // floresta da borda
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if ((x < 2 || y < 2 || x >= MW - 2 || y >= MH - 2) && g(x, y) !== TR) s(x, y, TT);
  const spawns = [];
  // trilhas pela floresta
  const gapsX = [ri(6, rx - 8), ri(rx + 8, MW - 8)], gapsY = [ri(5, ry - 6), ri(ry + 8, MH - 7)];
  for (const gx of gapsX) { for (let y = 0; y < 5; y++) { s(gx, y, TD); s(gx + 1, y, TD); s(gx, MH - 1 - y, TD); s(gx + 1, MH - 1 - y, TD); } spawns.push([gx + 1, 1], [gx + 1, MH - 2]); }
  for (const gy of gapsY) { for (let x = 0; x < 5; x++) { s(x, gy, TD); s(x, gy + 1, TD); s(MW - 1 - x, gy, TD); s(MW - 1 - x, gy + 1, TD); } spawns.push([1, gy + 1], [MW - 2, gy + 1]); }
  spawns.push([1, ry + 1], [MW - 2, ry + 1], [rx + 1, 1], [rx + 1, MH - 2]);
  const free = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = g(x, y); if (t !== TG && t !== TD) return false; } return true; };
  // casas
  let houses = 0;
  for (let a = 0; a < 400 && houses < 16; a++) {
    const w = ri(4, 7), h = ri(5, 7), x = ri(3, MW - w - 4), y = ri(3, MH - h - 4);
    if (!free(x - 1, y - 1, x + w, y + h)) continue;
    const col = houses % 4;
    if (R() < .3) { // ruína aberta
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        const edge = xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1;
        s(xx, yy, edge ? TW : TF, edge ? 0 : undefined);
      }
      // aberturas
      s(x + (w >> 1), y + h - 1, TF); s(x + (w >> 1) - 1, y + h - 1, TF);
      if (R() < .6) s(x, y + (h >> 1), TF); if (R() < .6) s(x + w - 1, y + (h >> 1), TF);
      if (R() < .5) s(x + 1 + (R() * (w - 2) | 0), y, TF);
      if (R() < .7) s(x + 1, y + 1, TC, 0);
    } else {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        if (yy < y + h - 2) s(xx, yy, TRF, col + (yy === y ? 8 : 0));
        else s(xx, yy, TW, (yy === y + h - 1 && xx === x + (w >> 1)) ? 2 : ((xx - x) % 2 === 1 && yy === y + h - 2 ? 1 : 0));
      }
    }
    houses++;
  }
  // carros abandonados
  for (let k = 0; k < 9; k++) {
    if (R() < .5) { const x = ri(3, MW - 5), y = ry + (R() < .5 ? 0 : 2); if (Math.abs(x - cx) < 9) continue; if (g(x, y) === TR && g(x + 1, y) === TR) { s(x, y, TCAR, 0); s(x + 1, y, TCAR, 1); } }
    else { const y = ri(3, MH - 5), x = rx + (R() < .5 ? 0 : 1); if (Math.abs(y - cy) < 7) continue; if (g(x, y) === TR && g(x + 1, y) === TR) { s(x, y, TCAR, 0); s(x + 1, y, TCAR, 1); } }
  }
  // lagos
  for (let k = 0; k < 2; k++) {
    const x = ri(8, MW - 9), y = ri(6, MH - 7), rw = ri(2, 4), rh = ri(2, 3);
    if (!free(x - rw - 1, y - rh - 1, x + rw + 1, y + rh + 1)) continue;
    for (let yy = -rh; yy <= rh; yy++) for (let xx = -rw; xx <= rw; xx++) if ((xx * xx) / (rw * rw) + (yy * yy) / (rh * rh) <= 1.05) s(x + xx, y + yy, TWA);
  }
  // árvores
  for (let k = 0; k < 140; k++) {
    const x = ri(3, MW - 4), y = ri(3, MH - 4);
    if (Math.abs(x - cx) < 9 && Math.abs(y - cy) < 7) continue;
    if ((g(x, y) === TG || g(x, y) === TD) && free(x - 1, y - 1, x + 1, y + 1) || (g(x, y) === TG && R() < .3)) s(x, y, TT);
  }
  // caixas, barris, cercas
  for (let k = 0; k < 45; k++) {
    const x = ri(3, MW - 4), y = ri(3, MH - 4);
    if (Math.abs(x - cx) < 8 && Math.abs(y - cy) < 6) continue;
    if (free(x - 1, y - 1, x + 1, y + 1)) s(x, y, R() < .5 ? TC : TBR, R() * 4 | 0);
  }
  for (let k = 0; k < 10; k++) {
    const x = ri(4, MW - 10), y = ri(4, MH - 5), len = ri(3, 6);
    if (Math.abs(y - cy) < 7 && Math.abs(x - cx) < 14) continue;
    if (free(x - 1, y - 1, x + len, y + 1)) for (let i = 0; i < len; i++) s(x + i, y, TFE);
  }
  // decoração da praça
  s(cx - 5, cy - 3, TBR, 1); s(cx + 5, cy + 3, TC, 0);
  // conectividade
  const reach = new Uint8Array(N), q = [cy * MW + cx]; reach[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i % MW, y = i / MW | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = ny * MW + nx; if (!reach[j] && !SOLIDT[m[j]]) { reach[j] = 1; q.push(j); } } }
  const walk = [];
  for (let i = 0; i < N; i++) { if (!SOLIDT[m[i]] && !reach[i]) m[i] = (m[i] === TF ? TC : TT); if (!SOLIDT[m[i]]) walk.push(i); }
  const starts = [[0, 0], [-40, 20], [40, 20], [-40, -30], [40, -30]].map(([dx, dy]) => ({ x: cx * T + T / 2 + dx, y: cy * T + T / 2 + dy }));
  return { seed, m, v, spawns: spawns.filter(([x, y]) => !SOLIDT[m[y * MW + x]]).map(([x, y]) => ({ x: x * T + T / 2, y: y * T + T / 2 })), starts, walk, cx, cy, rx, ry };
}
function tileAt(tx, ty) { return (tx < 0 || ty < 0 || tx >= MW || ty >= MH) ? TT : MAP.m[ty * MW + tx]; }
function solidT(tx, ty) { return SOLIDT[tileAt(tx, ty)]; }
function shotBlk(x, y) { return SHOTBLK[tileAt(Math.floor(x / T), Math.floor(y / T))]; }
function hitsCircle(x, y, r) {
  const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T), y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidT(tx, ty)) {
    const px = clamp(x, tx * T, tx * T + T), py = clamp(y, ty * T, ty * T + T);
    if ((x - px) ** 2 + (y - py) ** 2 < r * r) return true;
  }
  return false;
}
function moveCircle(e, dx, dy) {
  const r = e.cr || e.r, steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6) || 1; dx /= steps; dy /= steps;
  for (let i = 0; i < steps; i++) {
    if (!hitsCircle(e.x + dx, e.y, r)) e.x += dx;
    else if (dy === 0) { if (!hitsCircle(e.x + dx, e.y - 2, r)) { e.x += dx; e.y -= 2; } else if (!hitsCircle(e.x + dx, e.y + 2, r)) { e.x += dx; e.y += 2; } }
    if (!hitsCircle(e.x, e.y + dy, r)) e.y += dy;
    else if (dx === 0) { if (!hitsCircle(e.x - 2, e.y + dy, r)) { e.y += dy; e.x -= 2; } else if (!hitsCircle(e.x + 2, e.y + dy, r)) { e.y += dy; e.x += 2; } }
  }
}
function los(ax, ay, bx, by, shots) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 10);
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n;
    if (shots ? shotBlk(x, y) : solidT(Math.floor(x / T), Math.floor(y / T))) return false;
  }
  return true;
}
function buildFlow(targets) {
  const N = MW * MH, d = new Uint16Array(N).fill(65535), q = new Int32Array(N); let h = 0, t = 0;
  for (const p of targets) { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) continue; const i = ty * MW + tx; if (d[i]) { d[i] = 0; q[t++] = i; } }
  while (h < t) {
    const i = q[h++], x = i % MW, y = i / MW | 0, nd = d[i] + 1;
    if (x > 0 && d[i - 1] > nd && !SOLIDT[MAP.m[i - 1]]) { d[i - 1] = nd; q[t++] = i - 1; }
    if (x < MW - 1 && d[i + 1] > nd && !SOLIDT[MAP.m[i + 1]]) { d[i + 1] = nd; q[t++] = i + 1; }
    if (y > 0 && d[i - MW] > nd && !SOLIDT[MAP.m[i - MW]]) { d[i - MW] = nd; q[t++] = i - MW; }
    if (y < MH - 1 && d[i + MW] > nd && !SOLIDT[MAP.m[i + MW]]) { d[i + MW] = nd; q[t++] = i + MW; }
  }
  return d;
}
function flowDir(flow, x, y) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T), here = flow[ty * MW + tx];
  if (here === 65535 || here === undefined) return null;
  let best = here, bx = 0, by = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue; const nx = tx + dx, ny = ty + dy;
    if (solidT(nx, ny)) continue;
    if (dx && dy && (solidT(tx + dx, ty) || solidT(tx, ty + dy))) continue;
    const v = flow[ny * MW + nx] - (dx && dy ? .4 : 0);
    if (v < best) { best = v; bx = dx; by = dy; }
  }
  if (!bx && !by) return null;
  const gx = (tx + bx) * T + T / 2, gy = (ty + by) * T + T / 2, l = Math.hypot(gx - x, gy - y) || 1;
  return [(gx - x) / l, (gy - y) / l];
}

/* ===================== ARTE (pixel art procedural) ===================== */
function drawHuman(g, d, f, p) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const sw = f === 1 ? 1 : f === 2 ? -1 : 0;
  const L = (x, lift) => { R(x, 14 - lift, 3, 2, p.pants); R(x, 16 - lift, 3, 1, p.boots); };
  const big = p.brute;
  if (d === 0 || d === 3) {
    L(4, f === 1 ? 1 : 0); L(9, f === 2 ? 1 : 0);
    if (p.long && d === 3) R(2, 4, 12, 7, p.hair);
    R(big ? 3 : 4, 9, big ? 10 : 8, 5, p.shirt); R(big ? 3 : 4, 13, big ? 10 : 8, 1, p.shirt2);
    if (p.cross && d === 0) { R(7, 10, 2, 3, '#d82020'); R(6, 11, 4, 1, '#d82020'); }
    if (p.zombie) { R(5, 12, 2, 1, p.skin); R(9, 10, 1, 2, '#7a1010'); }
    if (p.zombie && d === 0) { R(big ? 1 : 2, 9 + (f === 1 ? 1 : 0), 2, 6, p.skin); R(big ? 13 : 12, 9 + (f === 2 ? 1 : 0), 2, 6, p.skin); }
    else {
      const a = d === 0 ? sw : -sw;
      R(2, 10 + a, 2, 4, p.shirt); R(2, 14 + a, 2, 1, p.skin);
      R(12, 10 - a, 2, 4, p.shirt); R(12, 14 - a, 2, 1, p.skin);
    }
    if (d === 0) {
      R(3, 1, 10, 8, p.skin);
      R(3, 1, 10, 3, p.hair); R(3, 4, 1, 3, p.hair); R(12, 4, 1, 3, p.hair); R(4, 4, 2, 1, p.hair); R(9, 4, 3, 1, p.hair);
      if (p.long) { R(2, 3, 2, 8, p.hair); R(12, 3, 2, 8, p.hair); }
      R(5, 5, 1, 2, p.eye); R(10, 5, 1, 2, p.eye);
      if (!p.zombie) { R(4, 7, 1, 1, shade(p.skin, -25)); R(11, 7, 1, 1, shade(p.skin, -25)); }
      if (p.zombie) { R(6, 7, 4, 1, '#4a1818'); R(7, 8, 1, 1, '#eee'); }
      if (p.mask) R(4, 6, 8, 3, p.shirt);
    } else {
      R(3, 1, 10, 8, p.hair);
      if (p.zombie) R(5, 3, 2, 2, shade(p.hair, 25));
    }
  } else { // lado (direita)
    if (f === 0) { L(5, 0); L(8, 0); } else if (f === 1) { L(4, 0); L(9, 1); } else { L(5, 1); L(8, 0); }
    if (p.long) R(3, 4, 3, 7, p.hair);
    R(5, 9, 6, 5, p.shirt); R(5, 13, 6, 1, p.shirt2);
    if (p.cross) { R(9, 10, 1, 3, '#d82020'); }
    if (p.zombie) { R(6, 10, 1, 2, '#7a1010'); R(8, 10 + (f === 1 ? 1 : 0), 7, 2, p.skin); }
    else { R(7 + sw, 10, 2, 4, p.shirt2); R(7 + sw, 14, 2, 1, p.skin); }
    R(4, 1, 9, 8, p.skin);
    R(4, 1, 9, 3, p.hair); R(4, 4, 3, 3, p.hair); R(11, 4, 2, 1, p.hair);
    if (p.long) R(3, 3, 2, 7, p.hair);
    R(10, 5, 1, 2, p.eye);
    if (p.zombie) R(10, 7, 2, 1, '#4a1818');
    if (p.mask) R(8, 6, 5, 3, p.shirt);
  }
  // chapéus
  const hc = p.hatCol, hd = hc ? shade(hc, -45) : 0;
  if (p.hat === 'helmet') {
    if (d === 2) { R(3, 0, 10, 4, hc); R(3, 3, 11, 1, hd); R(5, 1, 2, 1, shade(hc, 30)); }
    else { R(2, 0, 12, 4, hc); R(2, 3, 12, 1, hd); R(4, 1, 2, 1, shade(hc, 30)); }
  } else if (p.hat === 'band') {
    if (d === 2) { R(4, 3, 9, 1, hc); R(2, 3, 2, 1, hc); R(1, 4, 2, 1, hc); }
    else { R(3, 3, 10, 1, hc); if (d === 3) { R(7, 4, 1, 3, hc); R(8, 4, 1, 4, hc); } }
  } else if (p.hat === 'knight') {
    if (d === 2) { R(4, 0, 9, 5, hc); R(4, 5, 3, 3, hc); R(9, 5, 4, 1, hd); R(7, 0, 2, 1, '#d02828'); }
    else if (d === 0) { R(3, 0, 10, 5, hc); R(3, 5, 1, 3, hc); R(12, 5, 1, 3, hc); R(3, 4, 10, 1, hd); R(7, 0, 2, 1, '#d02828'); }
    else { R(3, 0, 10, 8, hc); R(3, 7, 10, 1, hd); R(7, 0, 2, 5, '#d02828'); }
  } else if (p.hat === 'cap') {
    if (d === 2) { R(4, 0, 9, 3, hc); R(7, 1, 2, 1, '#d82020'); }
    else { R(3, 0, 10, 3, hc); if (d === 0) { R(7, 0, 2, 3, '#d82020'); R(6, 1, 4, 1, '#d82020'); } }
  } else if (p.hat === 'hard') {
    if (d === 2) { R(4, 0, 9, 3, hc); R(4, 3, 11, 1, hd); }
    else { R(3, 0, 10, 3, hc); R(1, 3, 14, 1, hd); R(7, 0, 2, 3, shade(hc, 25)); }
  }
}
function outline(c, col) {
  const g = c.getContext('2d'), W = c.width, H = c.height, id = g.getImageData(0, 0, W, H), d = id.data, a = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  const [r, gg, b] = hex(col);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (a[i]) continue;
    if ((x > 0 && a[i - 1]) || (x < W - 1 && a[i + 1]) || (y > 0 && a[i - W]) || (y < H - 1 && a[i + W])) { d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
  }
  g.putImageData(id, 0, 0);
}
function makeSheet(p) {
  const cw = 18, ch = 20, c = document.createElement('canvas'); c.width = cw * 3; c.height = ch * 4; const g = c.getContext('2d');
  for (let d = 0; d < 4; d++) for (let f = 0; f < 3; f++) {
    g.save(); g.translate(f * cw + 1, d * ch + 1);
    if (d === 1) { g.translate(16, 0); g.scale(-1, 1); drawHuman(g, 2, f, p); } else drawHuman(g, d, f, p);
    g.restore();
  }
  outline(c, p.outline || '#1a1020');
  const b = document.createElement('canvas'); b.width = c.width * 2; b.height = c.height * 2;
  const bg = b.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, b.width, b.height);
  // versão "flash" branca (dano)
  const w = document.createElement('canvas'); w.width = b.width; w.height = b.height; const wg = w.getContext('2d');
  wg.drawImage(b, 0, 0); wg.globalCompositeOperation = 'source-atop'; wg.fillStyle = '#fff'; wg.fillRect(0, 0, w.width, w.height);
  b.flash = w;
  return b;
}
const SHEETS = {};
const ZSHEETS = [[], [], [], []];
function buildSprites() {
  for (const c of CHARS) SHEETS[c.key] = makeSheet(c.pal);
  const shirts = ['#6a5a8a', '#8a4a3a', '#3a6a7a', '#7a7a4a', '#5a5a5a'];
  for (const s of shirts) ZSHEETS[0].push(makeSheet({ skin: '#8fb06e', hair: '#3a4a2a', shirt: s, shirt2: shade(s, -30), pants: '#4a4038', boots: '#2a2420', eye: '#ff2a2a', zombie: true }));
  for (const s of ['#8a2a2a', '#4a4a6a']) ZSHEETS[1].push(makeSheet({ skin: '#b0907a', hair: '#2a1a1a', shirt: s, shirt2: shade(s, -30), pants: '#3a3030', boots: '#1a1a1a', eye: '#ffee30', zombie: true }));
  ZSHEETS[2].push(makeSheet({ skin: '#8a7aa0', hair: '#3a2a4a', shirt: '#4a3a3a', shirt2: '#2a2020', pants: '#3a3448', boots: '#1a1a22', eye: '#ff2a2a', zombie: true, brute: true }));
  ZSHEETS[3].push(makeSheet({ skin: '#a04848', hair: '#4a1414', shirt: '#3a1a1a', shirt2: '#200a0a', pants: '#2a1414', boots: '#120808', eye: '#ffff40', zombie: true, brute: true }));
}

/* ---------- pintura do mapa ---------- */
let groundC = null, overC = null, miniC = null;
function paintMap(M) {
  const gc = document.createElement('canvas'); gc.width = MW * T; gc.height = MH * T; const g = gc.getContext('2d');
  const oc = document.createElement('canvas'); oc.width = MW * T; oc.height = MH * T; const o = oc.getContext('2d');
  const R = mulberry32(M.seed ^ 0x5bd1e995);
  const P = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const ri = n => R() * n | 0;
  const at = (x, y) => tileAt(x, y);
  // copas de árvores
  const canopy = [];
  for (let k = 0; k < 3; k++) {
    const c = document.createElement('canvas'); c.width = 44; c.height = 40; const cg = c.getContext('2d');
    const cols = [['#2e6a2e', '#3f8a38', '#5aa84a', '#1f4a22'], ['#356e2a', '#4a8e34', '#6aae48', '#24502a'], ['#2a5e3a', '#3a7e4a', '#56a060', '#1a4028']][k];
    for (let y = 0; y < 20; y++) for (let x = 0; x < 22; x++) {
      const dx = x - 10.5, dy = y - 9.5, bump = Math.sin(x * 1.3 + k) * 1.2 + Math.cos(y * 1.1 + k * 2) * 1.2;
      if (dx * dx + dy * dy * 1.15 > (10 + bump * .6) ** 2) continue;
      let col = cols[1]; const l = -dx * .5 - dy * .7 + (R() - .5) * 4;
      if (l > 4) col = cols[2]; else if (l < -4) col = cols[0];
      if (dx * dx + dy * dy * 1.15 > 8.5 ** 2 && dy > 0) col = cols[3];
      P(cg, x * 2, y * 2, 2, 2, col);
    }
    canopy.push(c);
  }
  const base = (t) => t === TR || t === TCAR ? 'road' : t === TD ? 'dirt' : t === TF ? 'floor' : t === TWA ? 'water' : 'grass';
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = at(x, y), X = x * T, Y = y * T, vv = M.v[y * MW + x], b = base(t);
    if (b === 'grass') {
      P(g, X, Y, T, T, '#5a9a48');
      for (let k = 0; k < 9; k++) P(g, X + ri(16) * 2, Y + ri(16) * 2, 2, 2, k % 2 ? '#4d8a3d' : '#69ad56');
      if (R() < .25) { const bx = X + ri(12) * 2, by = Y + ri(12) * 2; P(g, bx, by, 2, 4, '#3f7a32'); P(g, bx + 4, by + 2, 2, 4, '#3f7a32'); }
      if (R() < .05) { const fx = X + 6 + ri(8) * 2, fy = Y + 6 + ri(8) * 2, fc = ['#f4e04d', '#f06aa0', '#fff'][ri(3)]; P(g, fx - 2, fy, 6, 2, fc); P(g, fx, fy - 2, 2, 6, fc); P(g, fx, fy, 2, 2, '#c84'); }
    } else if (b === 'dirt') {
      P(g, X, Y, T, T, '#a8824e');
      for (let k = 0; k < 10; k++) P(g, X + ri(16) * 2, Y + ri(16) * 2, 2, 2, k % 3 ? '#94703f' : '#bc9662');
      if (R() < .3) P(g, X + ri(14) * 2, Y + ri(14) * 2, 4, 2, '#8a7a6a');
    } else if (b === 'road') {
      P(g, X, Y, T, T, '#4a4a52');
      for (let k = 0; k < 8; k++) P(g, X + ri(16) * 2, Y + ri(16) * 2, 2, 2, k % 2 ? '#55555e' : '#3f3f47');
      if (R() < .08) { P(g, X + 8, Y + 10, 10, 2, '#333'); P(g, X + 16, Y + 12, 8, 2, '#333'); }
      const hr = y >= M.ry && y <= M.ry + 2, vr = x >= M.rx && x <= M.rx + 2;
      if (hr && !vr) { if (y === M.ry) P(g, X, Y, T, 2, '#8a8a8a'); if (y === M.ry + 2) P(g, X, Y + 30, T, 2, '#8a8a8a'); if (y === M.ry + 1 && x % 2 === 0) P(g, X + 4, Y + 15, 24, 3, '#d8c040'); }
      if (vr && !hr) { if (x === M.rx) P(g, X, Y, 2, T, '#8a8a8a'); if (x === M.rx + 2) P(g, X + 30, Y, 2, T, '#8a8a8a'); if (x === M.rx + 1 && y % 2 === 0) P(g, X + 15, Y + 4, 3, 24, '#d8c040'); }
    } else if (b === 'floor') {
      P(g, X, Y, T, T, '#b4ac9c');
      P(g, X, Y + 15, T, 2, '#958d7e'); P(g, X + ((y % 2) ? 0 : 15), Y, 2, 15, '#958d7e'); P(g, X + ((y % 2) ? 15 : 0), Y + 17, 2, 15, '#958d7e');
      for (let k = 0; k < 4; k++) P(g, X + ri(16) * 2, Y + ri(16) * 2, 2, 2, '#c8c0b0');
      if (R() < .1) P(g, X + ri(12) * 2, Y + ri(12) * 2, 6, 4, '#5a8a40');
    } else if (b === 'water') {
      P(g, X, Y, T, T, '#3a78c8');
      for (let k = 0; k < 3; k++) P(g, X + ri(12) * 2, Y + ri(14) * 2, 8, 2, '#6aa0e8');
      if (at(x, y - 1) !== TWA) { P(g, X, Y, T, 6, '#d2bc7a'); P(g, X, Y + 6, T, 2, '#2a5a9a'); }
      if (at(x, y + 1) !== TWA) P(g, X, Y + 28, T, 4, '#d2bc7a');
      if (at(x - 1, y) !== TWA) P(g, X, Y, 4, T, '#d2bc7a');
      if (at(x + 1, y) !== TWA) P(g, X + 28, Y, 4, T, '#d2bc7a');
    }
    // objetos
    if (t === TT) {
      P(g, X + 6, Y + 26, 20, 6, 'rgba(0,0,0,.25)');
      P(g, X + 12, Y + 16, 8, 14, '#6a4424'); P(g, X + 12, Y + 16, 2, 14, '#7e5630'); P(g, X + 18, Y + 16, 2, 14, '#4e3018');
      o.drawImage(canopy[vv % 3], X - 6, Y - 22);
    } else if (t === TRF) {
      const pal = [['#b8443a', '#8a2e26', '#d0645a'], ['#3a62b8', '#2a468a', '#5a82d0'], ['#4a8a4a', '#2e6a2e', '#6aaa64'], ['#8a6a3a', '#6a4a22', '#aa8a5a']][vv & 3];
      P(g, X, Y, T, T, pal[0]);
      for (let r = 0; r < 4; r++) { P(g, X, Y + r * 8 + 6, T, 2, pal[1]); P(g, X + ((r + y) % 2 ? 4 : 12), Y + r * 8, 2, 6, pal[1]); P(g, X + ((r + y) % 2 ? 20 : 28), Y + r * 8, 2, 6, pal[1]); P(g, X, Y + r * 8, T, 1, pal[2]); }
      if (vv & 8) { P(g, X, Y, T, 4, pal[2]); P(g, X, Y + 4, T, 2, pal[1]); }
      if (at(x, y + 1) === TW) P(g, X, Y + 28, T, 4, 'rgba(0,0,0,.35)');
      if (at(x - 1, y) !== TRF) P(g, X, Y, 2, T, pal[1]);
      if (at(x + 1, y) !== TRF) P(g, X + 30, Y, 2, T, pal[1]);
    } else if (t === TW) {
      P(g, X, Y, T, T, '#a8744e');
      for (let r = 0; r < 4; r++) { P(g, X, Y + r * 8 + 7, T, 1, '#7a4a32'); const off = r % 2 ? 0 : 8; P(g, X + off, Y + r * 8, 1, 7, '#7a4a32'); P(g, X + off + 16, Y + r * 8, 1, 7, '#7a4a32'); }
      P(g, X, Y, T, 2, '#c8946a');
      if (vv === 1) { P(g, X + 7, Y + 7, 18, 16, '#e8dcc0'); P(g, X + 9, Y + 9, 14, 12, '#2a3a5a'); P(g, X + 15, Y + 9, 2, 12, '#e8dcc0'); P(g, X + 9, Y + 14, 14, 2, '#e8dcc0'); P(g, X + 10, Y + 10, 4, 3, '#5a7aaa'); }
      if (vv === 2) { P(g, X + 7, Y + 4, 18, 28, '#3a2210'); P(g, X + 9, Y + 6, 14, 26, '#6a3e1c'); P(g, X + 19, Y + 18, 3, 3, '#e0c040'); P(g, X + 9, Y + 13, 14, 2, '#5a3418'); }
      if (at(x, y - 1) !== TW && at(x, y - 1) !== TRF) { P(g, X, Y, T, 4, '#8a5a3a'); if (R() < .4) P(g, X + ri(10) * 2, Y + 4, 6, 4, '#4a8a3a'); }
      if (R() < .2) P(g, X + ri(12) * 2, Y + 10 + ri(6) * 2, 2, 6, '#5a3020');
    } else if (t === TC) {
      P(g, X + 4, Y + 26, 26, 5, 'rgba(0,0,0,.25)');
      P(g, X + 3, Y + 3, 26, 25, '#8a5a2a'); P(g, X + 3, Y + 3, 26, 3, '#b07a40'); P(g, X + 3, Y + 25, 26, 3, '#5a3814');
      P(g, X + 5, Y + 12, 22, 2, '#6a4018'); P(g, X + 5, Y + 19, 22, 2, '#6a4018'); P(g, X + 3, Y + 3, 3, 25, '#6a4018'); P(g, X + 26, Y + 3, 3, 25, '#6a4018');
    } else if (t === TBR) {
      const bc = ['#3a6a8a', '#b83a2a', '#4a7a3a', '#7a7a7a'][vv & 3];
      P(g, X + 7, Y + 27, 20, 4, 'rgba(0,0,0,.25)');
      P(g, X + 8, Y + 4, 16, 24, bc); P(g, X + 6, Y + 7, 20, 18, bc); P(g, X + 6, Y + 9, 20, 2, shade(bc, -40)); P(g, X + 6, Y + 20, 20, 2, shade(bc, -40));
      P(g, X + 10, Y + 4, 12, 3, shade(bc, 40)); P(g, X + 9, Y + 8, 2, 14, shade(bc, 30));
      if ((vv & 3) === 1) { P(g, X + 13, Y + 13, 6, 5, '#ffd020'); P(g, X + 15, Y + 14, 2, 3, '#000'); }
    } else if (t === TFE) {
      P(g, X, Y + 12, T, 3, '#a87848'); P(g, X, Y + 20, T, 3, '#a87848'); P(g, X, Y + 23, T, 1, '#6a4a28');
      P(g, X + 3, Y + 7, 5, 20, '#8a6038'); P(g, X + 24, Y + 7, 5, 20, '#8a6038'); P(g, X + 3, Y + 7, 5, 2, '#c09060'); P(g, X + 24, Y + 7, 5, 2, '#c09060');
    } else if (t === TCAR && vv === 0) {
      const cc = ['#8a3a2a', '#3a5a8a', '#6a6a3a', '#5a5a5a', '#8a6a2a'][(x * 7 + y * 3) % 5];
      P(g, X + 4, Y + 26, 58, 5, 'rgba(0,0,0,.3)');
      P(g, X + 2, Y + 8, 60, 18, cc); P(g, X + 6, Y + 5, 52, 24, cc);
      P(g, X + 18, Y + 7, 26, 20, shade(cc, -30)); P(g, X + 20, Y + 9, 8, 16, '#1a2a3a'); P(g, X + 34, Y + 9, 8, 16, '#2a3a4a'); P(g, X + 22, Y + 11, 3, 6, '#5a7a9a');
      P(g, X + 2, Y + 10, 3, 4, '#ffe080'); P(g, X + 2, Y + 20, 3, 4, '#ffe080'); P(g, X + 59, Y + 10, 3, 4, '#c02020'); P(g, X + 59, Y + 20, 3, 4, '#c02020');
      P(g, X + 10, Y + 3, 8, 3, '#1a1a1a'); P(g, X + 46, Y + 3, 8, 3, '#1a1a1a'); P(g, X + 10, Y + 28, 8, 3, '#1a1a1a'); P(g, X + 46, Y + 28, 8, 3, '#1a1a1a');
      P(g, X + 48, Y + 12, 6, 4, '#5a2a10'); P(g, X + 8, Y + 18, 5, 3, '#5a2a10');
    }
    if ((b === 'road' || b === 'grass' || b === 'floor') && t !== TCAR && R() < .03) splat(g, X + 16, Y + 16, 10, .45);
  }
  groundC = gc; overC = oc;
  // minimapa
  miniC = document.createElement('canvas'); miniC.width = MW * 2; miniC.height = MH * 2; const mg = miniC.getContext('2d');
  const MC = ['#5a9a48', '#a8824e', '#55555e', '#b4ac9c', '#9a6a4a', '#b8443a', '#2e6a2e', '#3a78c8', '#8a5a2a', '#7a4a4a', '#a87848', '#3a6a8a'];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { mg.fillStyle = MC[at(x, y)]; mg.fillRect(x * 2, y * 2, 2, 2); }
}
function splat(g, x, y, r, a = .6) {
  g.globalAlpha = a;
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#6a1010' : '#8a1414'; const s = (2 + Math.random() * r / 2.5 | 0) * 2; g.fillRect((x + rnd(-r, r)) & ~1, (y + rnd(-r, r) * .7) & ~1, s, s * .7 + 2 & ~1); }
  g.globalAlpha = 1;
}

/* ===================== ÁUDIO ===================== */
let AC = null, master = null, noiseBuf = null, muted = false;
const OPT = { vib: true }; // opções do jogador (aba Opções)
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .45; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function noise(dur, freq, q, vol, type = 'lowpass', sweep) {
  const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function tone(freq, dur, vol, type = 'square', slide, delay = 0) {
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05);
}
const SFX = {
  pistola: v => { noise(.12, 2600, 1, .45 * v); tone(200, .07, .15 * v, 'square', 60); },
  fuzil: v => { noise(.07, 3200, 1, .32 * v); tone(160, .05, .12 * v, 'square', 70); },
  escopeta: v => { noise(.32, 1400, .7, .7 * v); tone(100, .14, .25 * v, 'sawtooth', 40); },
  shuriken: v => noise(.1, 5000, 3, .22 * v, 'bandpass', 2000),
  besta: v => { noise(.12, 1500, 4, .3 * v, 'bandpass', 500); tone(260, .07, .1 * v, 'triangle', 120); },
  faca: v => noise(.12, 1200, 2, .3 * v, 'bandpass', 4000),
  espada: v => { noise(.2, 700, 2, .4 * v, 'bandpass', 3500); tone(800, .1, .05 * v, 'triangle', 1400); },
  turret: v => { noise(.05, 3800, 1, .2 * v); },
  hit: v => noise(.05, 900, 1, .18 * v),
  zdie: v => tone(150 + rnd(40), .35, .14 * v, 'sawtooth', 50),
  groan: v => { tone(80 + rnd(50), .7, .06 * v, 'sawtooth', 55); },
  boom: v => { noise(.9, 700, .5, .9 * v, 'lowpass', 60); tone(70, .6, .4 * v, 'sine', 25); },
  hurt: v => tone(320, .16, .22 * v, 'square', 110),
  pick: v => { tone(660, .07, .12 * v); tone(990, .1, .12 * v, 'square', null, .07); },
  heal: v => { tone(520, .1, .12 * v, 'triangle'); tone(660, .1, .12 * v, 'triangle', null, .1); tone(880, .18, .12 * v, 'triangle', null, .2); },
  ability: v => { tone(300, .25, .15 * v, 'square', 900); },
  alarm: v => { tone(440, .2, .15 * v, 'square'); tone(330, .3, .15 * v, 'square', null, .22); },
  swap: v => tone(420, .04, .08 * v, 'square', 600),
  empty: v => tone(900, .03, .06 * v, 'square'),
  win: v => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, .15, 'square', null, i * .15)); },
  lose: v => { [392, 330, 262, 196].forEach((f, i) => tone(f, .35, .15, 'triangle', null, i * .22)); },
  down: v => tone(500, .6, .18, 'sawtooth', 80),
};
let sndCount = 0;
function sfx(name, x, y) {
  if (!AC || muted || !SFX[name]) return;
  let v = 1;
  if (x !== undefined) { const d = Math.hypot(x - CAM.cx, y - CAM.cy); v = clamp(1.15 - d / 650, 0, 1); if (v <= .02) return; }
  if (sndCount > 14) return; sndCount++;
  try { SFX[name](v); } catch (e) { }
}
// música (loop chiptune sombrio)
let musicT = 0, musicStep = 0;
const BASS = [45, 45, 52, 45, 48, 48, 43, 43, 45, 45, 52, 45, 41, 41, 40, 40];
function musicTick(dt, intensity) {
  if (!AC || muted) return; musicT -= dt; if (musicT > 0) return;
  musicT += 60 / (100 + intensity * 50) / 2;
  const n = BASS[(musicStep >> 1) % 16], f = 440 * Math.pow(2, (n - 69) / 12);
  if (musicStep % 2 === 0) tone(f, .22, .06, 'triangle');
  if (intensity > .3 && musicStep % 4 === 2) noise(.04, 6000, 1, .03, 'highpass');
  if (intensity > .6 && musicStep % 8 === 4) tone(f * 4, .1, .02, 'square');
  musicStep++;
}

/* ===================== SIMULAÇÃO (host) ===================== */
let S = null;
function newSim(seed, roster) {
  MAP = genMap(seed);
  S = {
    seed, t: 0, state: 'play', nid: 1, players: [], zombies: [], bullets: [], grenades: [], pickups: [], turrets: [],
    fxL: [], fxN: [], spawnT: 3, wave: -1, supplyT: 35, flowT: 0, flow: null, botFlowT: 0, botFlow: null, kills: 0, groanT: 2,
    n: roster.length,
  };
  roster.forEach((r, i) => S.players.push(makePlayer(r, MAP.starts[i % 5])));
}
function makePlayer(r, sp) {
  const c = CHARS[r.char];
  return {
    id: r.pid, name: r.name, ci: r.char, bot: !!r.bot, x: sp.x, y: sp.y, r: 11, hp: c.hp, maxHp: c.hp, aim: Math.PI / 2, moving: false,
    w: 0, weapons: c.weapons.map(k => { const W = WEAPONS[k]; return { k, mag: W.mag || 0, res: W.reserve === Infinity ? Infinity : Math.round((W.reserve || 0) * (c.key === 'rex' ? 1.5 : 1)), rl: 0 }; }),
    cd: 0, med: c.med, gren: c.gren, abT: 3, buff: 0, downed: false, downT: 0, rev: 0, dead: false, kills: 0, inv: 0, hurtT: 0, atkT: 9, dashT: 0,
    input: { mx: 0, my: 0, aa: 0, aim: false, fire: false, sw: 0, med: 0, gren: 0, ab: 0, rl: 0 }, last: null, bs: {},
  };
}
function fx(e) { S.fxL.push(e); S.fxN.push(e); }
function alive(p) { return !p.dead && !p.downed; }
function announce(txt, col) { fx(['a', txt, col || '#ffe066']); }

function stepSim(dt) {
  if (S.state !== 'play') { S.endT = (S.endT || 0) + dt; updBullets(dt); updParticlesSim(dt); return; }
  S.t += dt;
  const ps = S.players;
  // fluxo de navegação dos zumbis
  S.flowT -= dt;
  if (S.flowT <= 0) { S.flowT = .35; const tg = ps.filter(alive); S.flow = buildFlow(tg.length ? tg : ps.filter(p => !p.dead)); }
  S.botFlowT -= dt;
  if (S.botFlowT <= 0) { S.botFlowT = .5; const ld = leader(); S.leader = ld; S.botFlow = ld ? buildFlow([ld]) : null; }
  for (const p of ps) { if (p.bot) botThink(p, dt); updPlayer(p, dt); }
  updZombies(dt);
  updBullets(dt);
  updParticlesSim(dt);
  director(dt);
  // fim de jogo
  if (!ps.some(alive)) { S.state = 'lose'; S.endT = 0; fx(['end', 0]); }
  else if (S.t >= GAME_TIME) {
    S.state = 'win'; S.endT = 0;
    for (const z of S.zombies) fx(['d', z.x | 0, z.y | 0, z.type]);
    S.zombies.length = 0; fx(['end', 1]);
  }
}
function updParticlesSim(dt) {
  // granadas
  for (let i = S.grenades.length - 1; i >= 0; i--) {
    const g = S.grenades[i]; g.t -= dt;
    const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
    if (shotBlk(nx, g.y)) g.vx *= -.5; else g.x = nx;
    if (shotBlk(g.x, ny)) g.vy *= -.5; else g.y = ny;
    const fr = Math.exp(-2.5 * dt); g.vx *= fr; g.vy *= fr;
    if (g.t <= 0) { explode(g.x, g.y, g.big ? 125 : 95, g.big ? 190 : 150, g.owner); S.grenades.splice(i, 1); }
  }
  // torretas
  for (let i = S.turrets.length - 1; i >= 0; i--) {
    const u = S.turrets[i]; u.t -= dt; u.cd -= dt;
    if (u.t <= 0) { S.turrets.splice(i, 1); fx(['s', u.x | 0, u.y | 0]); continue; }
    let best = null, bd = 330 * 330;
    for (const z of S.zombies) { const d = (z.x - u.x) ** 2 + (z.y - u.y) ** 2; if (d < bd && los(u.x, u.y, z.x, z.y, true)) { bd = d; best = z; } }
    if (best) {
      const ta = Math.atan2(best.y - u.y, best.x - u.x); u.a += clamp(angDiff(u.a, ta), -10 * dt, 10 * dt);
      if (u.cd <= 0 && Math.abs(angDiff(u.a, ta)) < .3) { u.cd = .13; spawnBullet(u.x + Math.cos(u.a) * 14, u.y - 6 + Math.sin(u.a) * 14, u.a + rnd(-.05, .05), 900, 15, 400, u.owner, 0, 0); fx(['f', u.x | 0, (u.y - 6) | 0, +u.a.toFixed(2), 'turret']); }
    }
  }
  // itens no chão
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const k = S.pickups[i]; k.t -= dt;
    if (k.t <= 0) { S.pickups.splice(i, 1); continue; }
    for (const p of S.players) {
      if (!alive(p) || (p.x - k.x) ** 2 + (p.y - k.y) ** 2 > 26 * 26) continue;
      if (k.k === 0 && p.med >= 5) continue; if (k.k === 1 && p.gren >= 6) continue;
      if (k.k === 0) p.med++; else if (k.k === 1) p.gren++;
      else { const c = CHARS[p.ci]; for (const W of p.weapons) { const wd = WEAPONS[W.k]; if (W.res !== Infinity) W.res = Math.max(W.res, Math.round(wd.reserve * (c.key === 'rex' ? 1.5 : 1) * .6)); } }
      fx(['p', p.id, k.k, k.x | 0, k.y | 0]); S.pickups.splice(i, 1); break;
    }
  }
}
function leader() {
  const h = S.players.filter(p => !p.bot && alive(p));
  if (h.length) return h[0];
  return S.players.find(alive) || null;
}
function director(dt) {
  const n = S.n, maxZ = 34 + 9 * n;
  // a wave troca a cada minuto: 5 waves nos 5 minutos de partida
  const wi = Math.min(WAVE_COUNT - 1, Math.floor(S.t / WAVE_TIME));
  if (wi !== S.wave) { S.wave = wi; startWave(wi, maxZ); }
  const wv = WAVES[S.wave];
  S.spawnT -= dt; S.supplyT -= dt; S.groanT -= dt;
  if (S.groanT <= 0 && S.zombies.length) { S.groanT = rnd(1.5, 3.5); const z = S.zombies[Math.random() * S.zombies.length | 0]; fx(['g', z.x | 0, z.y | 0]); }
  if (S.spawnT <= 0) {
    S.spawnT = Math.max(.3, wv.interval / (.5 + .3 * n));
    for (let i = 0; i < wv.batch && S.zombies.length < maxZ; i++) spawnZombie(pickType());
  }
  if (S.supplyT <= 0) {
    S.supplyT = 40; const ld = S.players.filter(alive);
    if (ld.length) {
      const p = ld[Math.random() * ld.length | 0];
      for (let k = 0; k < 3; k++) {
        for (let a = 0; a < 30; a++) {
          const x = p.x + rnd(-200, 200), y = p.y + rnd(-160, 160);
          if (!hitsCircle(x, y, 12)) { S.pickups.push({ id: S.nid++, x, y, k: k === 2 ? 2 : Math.random() < .5 ? 0 : 1, t: 40 }); break; }
        }
      }
      announce('📦 Suprimentos caíram perto de ' + p.name + '!', '#80ff80');
    }
  }
}
function startWave(i, maxZ) {
  const wv = WAVES[i], n = S.n;
  announce('⚠ WAVE ' + (i + 1) + '/' + WAVE_COUNT + ' — ' + wv.name.toUpperCase() + ' ⚠', i >= 3 ? '#ff4040' : '#ff6060');
  fx(['al']);
  const cnt = wv.burst + 3 * (n - 1), sp = MAP.spawns[Math.random() * MAP.spawns.length | 0];
  for (let k = 0; k < cnt && S.zombies.length < maxZ + 25; k++) spawnZombie(pickType(), Math.random() < .7 ? sp : null);
  if (wv.boss) {
    announce('☠ A ABOMINAÇÃO CHEGOU! ☠', '#ff4040');
    spawnZombie(3);
    if (n >= 3) spawnZombie(2);
    if (n >= 4) spawnZombie(2);
  }
}
function pickType() {
  const w = WAVES[Math.max(0, S.wave)].w;
  let r = Math.random();
  for (let i = 0; i < w.length; i++) { if (r < w[i]) return i; r -= w[i]; }
  return 0;
}
function spawnZombie(type, at) {
  let pos = null;
  const al = S.players.filter(p => !p.dead);
  const farEnough = (x, y, d) => al.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 > d * d);
  if (at) pos = { x: at.x + rnd(-24, 24), y: at.y + rnd(-24, 24) };
  else {
    const cands = MAP.spawns.filter(s => farEnough(s.x, s.y, 380));
    if (cands.length && Math.random() < .65) { const s = cands[Math.random() * cands.length | 0]; pos = { x: s.x + rnd(-14, 14), y: s.y + rnd(-14, 14) }; }
    else for (let a = 0; a < 40; a++) {
      const i = MAP.walk[Math.random() * MAP.walk.length | 0], x = (i % MW) * T + T / 2, y = (i / MW | 0) * T + T / 2;
      if (farEnough(x, y, 520)) { pos = { x, y }; break; }
    }
  }
  if (!pos) return;
  const zt = ZTYPES[type], hpm = (1 + .2 * (S.n - 1)) * WAVES[Math.max(0, S.wave)].hpm;
  const z = { id: S.nid++, type, x: pos.x, y: pos.y, hp: zt.hp * hpm, maxHp: zt.hp * hpm, spd: zt.spd * rnd(.85, 1.15), r: zt.r, cr: zt.cr, dmg: zt.dmg, atk: 0, kx: 0, ky: 0, dir: 0, fl: 0, sw: 0, v: Math.random() * 5 | 0, stuck: 0 };
  if (hitsCircle(z.x, z.y, z.cr)) { z.x = pos.x; z.y = pos.y; if (hitsCircle(z.x, z.y, z.cr)) return; }
  S.zombies.push(z);
}
function damagePlayer(p, dmg) {
  if (p.inv > 0 || !alive(p)) return;
  const c = CHARS[p.ci];
  p.hp -= dmg * (1 - c.armor); p.hurtT = .25; p.inv = .1;
  fx(['h', p.id, p.x | 0, p.y | 0]);
  if (p.hp <= 0) {
    p.hp = 0; p.downed = true; p.downT = 25; p.rev = 0;
    announce(p.name + ' caiu! Ajude!', '#ff8080'); fx(['dn', p.id]);
  }
}
function revive(p, frac) {
  p.downed = false; p.hp = Math.round(p.maxHp * frac); p.rev = 0; p.inv = 1.5;
  announce(p.name + ' levantou!', '#80ff80'); fx(['hl', p.x | 0, p.y | 0]);
}
function hurtZombie(z, dmg, owner, ang, kb) {
  z.hp -= dmg; z.fl = .08;
  const kf = z.type >= 2 ? .25 : 1;
  z.kx += Math.cos(ang) * kb * kf; z.ky += Math.sin(ang) * kb * kf;
  fx(['b', z.x | 0, (z.y - 6) | 0, dmg | 0]);
  if (z.hp <= 0 && !z.dead) {
    z.dead = true; S.kills++;
    const p = S.players.find(q => q.id === owner); if (p) p.kills++;
    fx(['d', z.x | 0, z.y | 0, z.type]);
    const r = Math.random(), boost = z.type >= 2 ? 3 : 1;
    let k = -1;
    if (r < .06 * boost) k = 0; else if (r < .1 * boost) k = 1; else if (r < .19 * boost) k = 2;
    if (z.type === 3) { for (let i = 0; i < 6; i++) S.pickups.push({ id: S.nid++, x: z.x + rnd(-30, 30), y: z.y + rnd(-30, 30), k: i % 3, t: 40 }); }
    else if (k >= 0) S.pickups.push({ id: S.nid++, x: z.x, y: z.y, k, t: 25 });
  }
}
function explode(x, y, rad, dmg, owner) {
  fx(['x', x | 0, y | 0, rad]);
  for (const z of S.zombies) {
    const d = Math.hypot(z.x - x, z.y - y);
    if (d < rad + z.r) hurtZombie(z, dmg * (1 - .6 * d / (rad + z.r)), owner, Math.atan2(z.y - y, z.x - x), 380);
  }
  S.zombies = S.zombies.filter(z => !z.dead);
}
function spawnBullet(x, y, a, speed, dmg, range, owner, pierce, kind) {
  S.bullets.push({ id: S.nid++, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, life: range / speed, owner, pierce, kind, hit: [] });
}
function startReload(p) {
  const W = p.weapons[p.w], wd = WEAPONS[W.k];
  if (wd.type !== 'gun' || W.rl > 0 || W.mag >= wd.mag || W.res <= 0) return;
  W.rl = wd.reload;
}
function updPlayer(p, dt) {
  const c = CHARS[p.ci], inp = p.input;
  if (!p.last) p.last = { sw: inp.sw, med: inp.med, gren: inp.gren, ab: inp.ab, rl: inp.rl };
  if (p.dead) return;
  if (p.downed) {
    p.downT -= dt;
    if (p.downT <= 0) { p.dead = true; p.downed = false; announce(p.name + ' morreu...', '#ff6060'); fx(['dd', p.id]); return; }
    let rv = null;
    for (const q of S.players) if (q !== p && alive(q) && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 50 * 50) { rv = q; if (CHARS[q.ci].key === 'lia') break; }
    if (rv) { p.rev += dt * (CHARS[rv.ci].key === 'lia' ? 2 : 1); if (p.rev >= 3) revive(p, .4); }
    else p.rev = Math.max(0, p.rev - dt * .5);
    p.last = { sw: inp.sw, med: inp.med, gren: inp.gren, ab: inp.ab, rl: inp.rl };
    return;
  }
  p.cd -= dt; p.abT -= dt; p.buff -= dt; p.inv -= dt; p.atkT += dt; p.hurtT -= dt;
  // movimento
  let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (p.dashT > 0) {
    p.dashT -= dt; const sp = 900 * dt, ox = p.x, oy = p.y;
    moveCircle(p, Math.cos(p.dashA) * sp, Math.sin(p.dashA) * sp);
    for (const z of S.zombies) if (!p.bs[z.id] && (z.x - p.x) ** 2 + (z.y - p.y) ** 2 < (z.r + 26) ** 2) { p.bs[z.id] = 1; hurtZombie(z, 90, p.id, p.dashA, 200); }
    if (Math.hypot(p.x - ox, p.y - oy) < sp * .3) p.dashT = 0;
  } else if (ml > .1) {
    const sp = c.spd * (p.buff > 0 && c.key === 'kaya' ? 1.3 : 1);
    moveCircle(p, mx * sp * dt, my * sp * dt); p.moving = true;
  } else p.moving = false;
  // empurra zumbis pra fora do jogador
  if (inp.aim) p.aim = inp.aa; else if (ml > .1) p.aim = Math.atan2(my, mx);
  // ações
  const L = p.last;
  if (inp.sw !== L.sw) { L.sw = inp.sw; p.w = (p.w + 1) % p.weapons.length; p.weapons[p.w].rl = 0; p.cd = Math.max(p.cd, .15); fx(['sw', p.id]); }
  if (inp.rl !== L.rl) { L.rl = inp.rl; startReload(p); }
  if (inp.med !== L.med) { L.med = inp.med; useMed(p); }
  if (inp.gren !== L.gren) { L.gren = inp.gren; throwGren(p); }
  if (inp.ab !== L.ab) { L.ab = inp.ab; useAbility(p); }
  const W = p.weapons[p.w], wd = WEAPONS[W.k];
  if (W.rl > 0) {
    W.rl -= dt;
    if (W.rl <= 0) { W.rl = 0; const take = Math.min(wd.mag - W.mag, W.res); W.mag += take; if (W.res !== Infinity) W.res -= take; }
  }
  if (inp.fire && p.cd <= 0 && W.rl <= 0 && p.dashT <= 0) attack(p, W, wd);
}
function attack(p, W, wd) {
  const c = CHARS[p.ci], rapid = p.buff > 0 && c.key === 'rex';
  if (wd.type === 'melee') {
    p.cd = wd.cd; p.atkT = 0;
    const range = wd.range;
    for (const z of S.zombies) {
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d > range + z.r) continue;
      const a = Math.atan2(z.y - p.y, z.x - p.x);
      if (Math.abs(angDiff(p.aim, a)) < wd.arc / 2 || d < z.r + 10) {
        const crit = c.key === 'kaya' && Math.random() < .3;
        hurtZombie(z, wd.dmg * (crit ? 2.2 : 1) * (c.key === 'bruno' ? 1.15 : 1), p.id, a, wd.kb);
      }
    }
    S.zombies = S.zombies.filter(z => !z.dead);
    fx(['m', p.x | 0, p.y | 0, +p.aim.toFixed(2), range, +wd.arc.toFixed(2), W.k]);
    return;
  }
  if (W.mag <= 0 && !rapid) { if (W.res > 0) startReload(p); else { p.cd = .3; fx(['e', p.id]); } return; }
  if (!rapid) W.mag--;
  p.cd = wd.cd * (rapid ? .5 : 1); p.atkT = 0;
  const n = wd.pellets || 1, ox = p.x + Math.cos(p.aim) * 16, oy = p.y - 4 + Math.sin(p.aim) * 16;
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? p.aim + (i / (n - 1) - .5) * wd.spread + rnd(-.03, .03) : p.aim + rnd(-wd.spread, wd.spread);
    spawnBullet(ox, oy, a, wd.speed * (n > 1 ? rnd(.9, 1.1) : 1), wd.dmg, wd.range * (n > 1 ? rnd(.8, 1.1) : 1), p.id, wd.pierce || 0, wd.proj || 0);
  }
  fx(['f', ox | 0, oy | 0, +p.aim.toFixed(2), W.k]);
  if (W.mag <= 0 && !rapid) startReload(p);
}
function useMed(p) {
  const c = CHARS[p.ci];
  if (p.med <= 0 || p.hp >= p.maxHp) return;
  p.med--; p.hp = Math.min(p.maxHp, p.hp + (c.key === 'lia' ? 110 : 60));
  fx(['hl', p.x | 0, p.y | 0]);
}
function throwGren(p) {
  if (p.gren <= 0) return;
  p.gren--; const big = CHARS[p.ci].key === 'tonho';
  S.grenades.push({ id: S.nid++, x: p.x, y: p.y - 6, vx: Math.cos(p.aim) * 430, vy: Math.sin(p.aim) * 430, t: .95, owner: p.id, big });
  fx(['sw', p.id]);
}
function useAbility(p) {
  if (p.abT > 0) return;
  const c = CHARS[p.ci]; p.abT = c.abCd;
  fx(['ab', p.id, p.x | 0, p.y | 0, c.key]);
  if (c.key === 'rex') { p.buff = 6; announce(p.name + ': RAJADA TOTAL!', '#ffd040'); }
  else if (c.key === 'kaya') { p.dashT = .2; p.dashA = p.aim; p.inv = .5; p.bs = {}; }
  else if (c.key === 'bruno') {
    for (const z of S.zombies) { const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < 92 + z.r) hurtZombie(z, 95, p.id, Math.atan2(z.y - p.y, z.x - p.x), 520); }
    S.zombies = S.zombies.filter(z => !z.dead); p.inv = .4;
  } else if (c.key === 'lia') {
    for (const q of S.players) {
      if (q.dead || (q.x - p.x) ** 2 + (q.y - p.y) ** 2 > 170 * 170) continue;
      if (q.downed) revive(q, .5); else { q.hp = Math.min(q.maxHp, q.hp + 60); fx(['hl', q.x | 0, q.y | 0]); }
    }
  } else if (c.key === 'tonho') {
    S.turrets.push({ id: S.nid++, x: p.x, y: p.y + 4, a: p.aim, t: 15, cd: 0, owner: p.id });
  }
}
function updZombies(dt) {
  if (S.zombies.some(z => z.dead)) S.zombies = S.zombies.filter(z => !z.dead);
  const ps = S.players, zs = S.zombies;
  const targets = ps.filter(alive), fallback = ps.filter(p => p.downed);
  for (const z of zs) {
    z.atk -= dt; z.fl -= dt; z.sw -= dt;
    let tgt = null, bd = 1e12;
    for (const p of (targets.length ? targets : fallback)) { const d = (p.x - z.x) ** 2 + (p.y - z.y) ** 2; if (d < bd) { bd = d; tgt = p; } }
    let dx = 0, dy = 0;
    const zt = ZTYPES[z.type];
    if (tgt) {
      const d = Math.sqrt(bd);
      if (d < z.r + tgt.r + 5) {
        if (z.atk <= 0) { z.atk = zt.atk; z.sw = .3; if (alive(tgt)) damagePlayer(tgt, z.dmg); }
      } else if (d < 120 && los(z.x, z.y, tgt.x, tgt.y)) { dx = (tgt.x - z.x) / d; dy = (tgt.y - z.y) / d; }
      else {
        const f = S.flow && flowDir(S.flow, z.x, z.y);
        if (f) { dx = f[0]; dy = f[1]; } else { dx = (tgt.x - z.x) / d; dy = (tgt.y - z.y) / d; }
      }
    }
    const ox = z.x, oy = z.y;
    const kd = Math.exp(-9 * dt);
    moveCircle(z, dx * z.spd * dt + z.kx * dt, dy * z.spd * dt + z.ky * dt);
    z.kx *= kd; z.ky *= kd;
    const mvx = z.x - ox, mvy = z.y - oy;
    if (Math.abs(dx) + Math.abs(dy) > .1) z.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : (dy > 0 ? 0 : 3);
    if (Math.abs(dx) + Math.abs(dy) > .1 && Math.abs(mvx) + Math.abs(mvy) < z.spd * dt * .2) { z.stuck += dt; if (z.stuck > .6) { z.kx += rnd(-80, 80); z.ky += rnd(-80, 80); z.stuck = 0; } } else z.stuck = 0;
  }
  // separação (hash espacial)
  const cell = 48, grid = new Map();
  for (const z of zs) { const k = (Math.floor(z.x / cell) << 12) | Math.floor(z.y / cell); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(z); }
  for (const z of zs) {
    const gx = Math.floor(z.x / cell), gy = Math.floor(z.y / cell);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const a = grid.get(((gx + ox) << 12) | (gy + oy)); if (!a) continue;
      for (const o of a) {
        if (o === z || o.id < z.id) continue;
        const ddx = o.x - z.x, ddy = o.y - z.y, d2 = ddx * ddx + ddy * ddy, rr = (z.r + o.r) * .85;
        if (d2 < rr * rr && d2 > .01) {
          const d = Math.sqrt(d2), push = (rr - d) / 2, nx = ddx / d * push, ny = ddy / d * push;
          const wz = z.type >= 2 ? .2 : 1, wo = o.type >= 2 ? .2 : 1;
          moveCircle(z, -nx * wz, -ny * wz); moveCircle(o, nx * wo, ny * wo);
        }
      }
    }
  }
  for (const p of ps) {
    if (p.dead) continue;
    for (const z of zs) {
      const ddx = p.x - z.x, ddy = p.y - z.y, d2 = ddx * ddx + ddy * ddy, rr = z.r + p.r;
      if (d2 < rr * rr && d2 > .01) { const d = Math.sqrt(d2), push = rr - d; moveCircle(z, -ddx / d * push * .7, -ddy / d * push * .7); if (!p.downed) moveCircle(p, ddx / d * push * .3, ddy / d * push * .3); }
    }
  }
}
function updBullets(dt) {
  const bs = S.bullets;
  for (let i = bs.length - 1; i >= 0; i--) {
    const b = bs[i]; b.life -= dt;
    let dead = b.life <= 0;
    const steps = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 8);
    for (let s = 0; s < steps && !dead; s++) {
      b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
      if (shotBlk(b.x, b.y)) { dead = true; fx(['s', b.x | 0, b.y | 0]); break; }
      for (const z of S.zombies) {
        if (z.dead || b.hit.includes(z.id)) continue;
        if ((z.x - b.x) ** 2 + (z.y - 4 - b.y) ** 2 < (z.r + 3) ** 2) {
          b.hit.push(z.id);
          hurtZombie(z, b.dmg, b.owner, Math.atan2(b.vy, b.vx), b.kind === 2 ? 160 : 70);
          if (b.pierce > 0) { b.pierce--; b.dmg *= .8; } else { dead = true; break; }
        }
      }
    }
    if (dead) bs.splice(i, 1);
  }
  if (S.zombies.some(z => z.dead)) S.zombies = S.zombies.filter(z => !z.dead);
}

/* ---------- IA dos bots ---------- */
function botThink(p, dt) {
  const inp = p.input, c = CHARS[p.ci];
  p.bt = p.bt || { sw: 0, med: 0, gren: 0, ab: 0, jit: 0, jx: 0, jy: 0, lx: p.x, ly: p.y, st: 0 };
  const B = p.bt;
  B.sw -= dt; B.med -= dt; B.gren -= dt; B.ab -= dt; B.jit -= dt;
  inp.fire = false; inp.aim = false; inp.mx = 0; inp.my = 0;
  if (!alive(p)) return;
  let nz = null, nd = 1e9, near = 0;
  for (const z of S.zombies) { const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < 140) near++; if (d < nd) { nd = d; nz = z; } }
  // escolha de arma
  const melee = p.weapons.map(W => WEAPONS[W.k].type === 'melee');
  const W = p.weapons[p.w], wd = WEAPONS[W.k];
  let want = p.w;
  if (c.key === 'kaya' || c.key === 'bruno') { want = (nz && nd < 120) || !p.weapons.some((w, i) => !melee[i] && (w.mag > 0 || w.res > 0)) ? melee.indexOf(true) : melee.indexOf(false); }
  else if (melee.some(m => m)) { want = melee.indexOf(false); if (p.weapons[want].mag === 0 && p.weapons[want].res === 0) want = melee.indexOf(true); }
  else if (W.mag === 0 && W.res === 0) want = (p.w + 1) % p.weapons.length;
  if (want !== p.w && want >= 0 && B.sw <= 0) { inp.sw++; B.sw = .8; }
  // cura
  if (p.hp < p.maxHp * .4 && p.med > 0 && B.med <= 0) { inp.med++; B.med = 2; }
  // habilidade
  if (p.abT <= 0 && B.ab <= 0) {
    let use = false;
    if (c.key === 'lia') use = S.players.some(q => !q.dead && (q.downed || q.hp < q.maxHp * .5) && Math.hypot(q.x - p.x, q.y - p.y) < 160);
    else if (c.key === 'tonho') use = near >= 3 || (nz && nd < 220 && S.zombies.length > 12);
    else if (c.key === 'bruno') use = near >= 4 && nd < 80;
    else if (c.key === 'rex') use = near >= 4 || (nz && nz.type >= 2 && nd < 300);
    else if (c.key === 'kaya') use = nz && nd < 150 && nd > 40;
    if (use) { if (nz) { inp.aim = true; inp.aa = Math.atan2(nz.y - p.y, nz.x - p.x); } inp.ab++; B.ab = 1; }
  }
  // granada
  if (nz && p.gren > 0 && B.gren <= 0 && nd < 300 && nd > 90) {
    let cnt = 0; for (const z of S.zombies) if ((z.x - nz.x) ** 2 + (z.y - nz.y) ** 2 < 100 * 100) cnt++;
    if (cnt >= 6 || nz.type === 3) { inp.aim = true; inp.aa = Math.atan2(nz.y - p.y, nz.x - p.x); inp.gren++; B.gren = 4; }
  }
  const cur = WEAPONS[p.weapons[p.w].k];
  const reach = cur.type === 'melee' ? cur.range + (nz ? nz.r : 0) : cur.range * .85;
  if (nz && nd < reach && los(p.x, p.y, nz.x, nz.y, true)) {
    inp.aim = true; inp.aa = Math.atan2(nz.y - p.y, nz.x - p.x) + rnd(-.05, .05); inp.fire = true;
  }
  // movimento
  let tx = null, ty = null, flee = false;
  const down = S.players.find(q => q.downed && Math.hypot(q.x - p.x, q.y - p.y) < 500);
  const tough = c.key === 'bruno' || c.key === 'kaya';
  if (down && !(nz && nd < 50 && !tough)) { tx = down.x; ty = down.y; if (Math.hypot(tx - p.x, ty - p.y) < 30) tx = null; }
  else if (nz && nd < (tough ? (p.hp < p.maxHp * .3 ? 120 : 0) : 130)) flee = true;
  else if (tough && nz && nd < 260 && p.hp > p.maxHp * .3 && (!S.leader || S.leader === p || Math.hypot(nz.x - S.leader.x, nz.y - S.leader.y) < 230)) { tx = nz.x; ty = nz.y; }
  else if (S.leader && S.leader !== p && Math.hypot(S.leader.x - p.x, S.leader.y - p.y) > 110) { tx = S.leader.x; ty = S.leader.y; }
  let mx = 0, my = 0;
  if (flee) {
    let fx_ = 0, fy_ = 0;
    for (const z of S.zombies) { const d = Math.hypot(z.x - p.x, z.y - p.y); if (d < 200 && d > 0) { fx_ -= (z.x - p.x) / d / d; fy_ -= (z.y - p.y) / d / d; } }
    const l = Math.hypot(fx_, fy_) || 1; mx = fx_ / l; my = fy_ / l;
    if (hitsCircle(p.x + mx * 20, p.y + my * 20, p.r)) { const a = Math.atan2(my, mx) + (p.id % 2 ? 1.3 : -1.3); mx = Math.cos(a); my = Math.sin(a); }
  } else if (tx !== null) {
    const d = Math.hypot(tx - p.x, ty - p.y);
    if (S.leader && tx === S.leader.x && S.botFlow) { const f = flowDir(S.botFlow, p.x, p.y); if (f && !(d < 140 && los(p.x, p.y, tx, ty))) { mx = f[0]; my = f[1]; } else { mx = (tx - p.x) / d; my = (ty - p.y) / d; } }
    else { const fl = d > 100 && !los(p.x, p.y, tx, ty) ? flowDir(buildFlowCached(tx, ty), p.x, p.y) : null; if (fl) { mx = fl[0]; my = fl[1]; } else { mx = (tx - p.x) / d; my = (ty - p.y) / d; } }
  }
  // anti-travamento
  B.st += dt;
  if (B.st > .5) { const mv = Math.hypot(p.x - B.lx, p.y - B.ly); if ((mx || my) && mv < 8) { B.jit = .5; const a = rnd(Math.PI * 2); B.jx = Math.cos(a); B.jy = Math.sin(a); } B.lx = p.x; B.ly = p.y; B.st = 0; }
  if (B.jit > 0) { mx = B.jx; my = B.jy; }
  inp.mx = mx; inp.my = my;
}
const flowCache = new Map();
function buildFlowCached(x, y) {
  const k = Math.floor(x / T) + ',' + Math.floor(y / T);
  let e = flowCache.get(k);
  if (!e || S.t - e.t > 2) { e = { t: S.t, f: buildFlow([{ x, y }]) }; flowCache.set(k, e); if (flowCache.size > 20) flowCache.delete(flowCache.keys().next().value); }
  return e.f;
}

/* ---------- snapshot ---------- */
function makeSnap() {
  return {
    t: 's', tm: Math.round(S.t * 100) / 100, st: S.state, k: S.kills, wv: S.wave,
    p: S.players.map(p => {
      const W = p.weapons[p.w], wd = WEAPONS[W.k];
      const fl = (p.moving ? 1 : 0) | (p.downed ? 2 : 0) | (p.dead ? 4 : 0) | (p.hurtT > 0 ? 8 : 0) | (p.inv > 0 && !p.downed ? 16 : 0) | (p.buff > 0 ? 32 : 0) | (p.dashT > 0 ? 64 : 0);
      return [p.id, Math.round(p.x), Math.round(p.y), Math.round(p.aim * 100), fl, Math.ceil(p.hp), p.maxHp, p.w, W.mag, W.res === Infinity ? -1 : W.res, W.rl > 0 ? Math.ceil(100 - W.rl / wd.reload * 100) : 0, p.med, p.gren, Math.max(0, Math.ceil(p.abT)), p.kills, Math.min(99, Math.round(p.atkT * 100)), p.downed ? Math.ceil(p.downT) : 0, Math.round(p.rev / 3 * 100), p.bot ? 1 : 0];
    }),
    z: S.zombies.map(z => [z.id, Math.round(z.x), Math.round(z.y), z.type, Math.round(z.hp / z.maxHp * 100), z.dir, (z.fl > 0 ? 1 : 0) | (z.sw > 0 ? 2 : 0), z.v]),
    b: S.bullets.map(b => [b.id, Math.round(b.x), Math.round(b.y), Math.round(Math.atan2(b.vy, b.vx) * 100), b.kind]),
    g: S.grenades.map(g => [g.id, Math.round(g.x), Math.round(g.y)]),
    i: S.pickups.map(k => [k.id, Math.round(k.x), Math.round(k.y), k.k, Math.ceil(k.t)]),
    u: S.turrets.map(u => [u.id, Math.round(u.x), Math.round(u.y), Math.round(u.a * 100), Math.ceil(u.t)]),
  };
}
function decodeSnap(s) {
  return {
    tm: s.tm, st: s.st, k: s.k, wv: s.wv | 0,
    p: s.p.map(a => ({ id: a[0], x: a[1], y: a[2], aim: a[3] / 100, moving: !!(a[4] & 1), downed: !!(a[4] & 2), dead: !!(a[4] & 4), hurt: !!(a[4] & 8), inv: !!(a[4] & 16), buff: !!(a[4] & 32), dash: !!(a[4] & 64), hp: a[5], maxHp: a[6], w: a[7], mag: a[8], res: a[9], rlp: a[10], med: a[11], gren: a[12], abT: a[13], kills: a[14], atk: a[15] / 100, downT: a[16], rev: a[17], bot: !!a[18] })),
    z: s.z.map(a => ({ id: a[0], x: a[1], y: a[2], type: a[3], hp: a[4], dir: a[5], fl: a[6] & 1, sw: a[6] & 2, v: a[7] })),
    b: s.b.map(a => ({ id: a[0], x: a[1], y: a[2], a: a[3] / 100, kind: a[4] })),
    g: s.g.map(a => ({ id: a[0], x: a[1], y: a[2] })),
    i: s.i.map(a => ({ id: a[0], x: a[1], y: a[2], k: a[3], t: a[4] })),
    u: s.u.map(a => ({ id: a[0], x: a[1], y: a[2], a: a[3] / 100, t: a[4] })),
  };
}

/* ===================== REDE (PeerJS / WebRTC) ===================== */
const PREFIX = 'zumbiquest5m-';
const NET = { role: 'solo', peer: null, conns: [], conn: null, myPid: 1, code: '', lobby: [], bots: 4, inGame: false, snaps: [], sendT: 0, roster: [], pub: true, quick: false, quickT: 0 };
const MIN_ONLINE = 2; // multiplayer só começa com 2 jogadores de verdade
function peerOpts() {
  const q = new URLSearchParams(location.search), o = { debug: 1 };
  if (q.get('peerhost')) { o.host = q.get('peerhost'); o.port = +(q.get('peerport') || 9000); o.path = q.get('peerpath') || '/'; o.secure = q.get('peersecure') === '1'; }
  return o;
}
// Servidor próprio (VPS/PC): se o jogo foi aberto pelo server/server.js, usa WebSocket em vez de PeerJS
let RELAY = false, SRV = null;
fetch('zq-server', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { RELAY = !!(j && j.relay); SRV = j; srvUI(); }).catch(() => { srvUI(); });
function relayOpen() { return new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + location.pathname.replace(/[^/]*$/, '') + 'ws'); }
function rsend(ws, m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
function acceptConn(conn) {
  if (NET.inGame) { conn.send({ t: 'deny', r: 'Partida em andamento' }); setTimeout(() => conn.close(), 500); return; }
  if (NET.lobby.length >= 5) { conn.send({ t: 'deny', r: 'Sala cheia' }); setTimeout(() => conn.close(), 500); return; }
  NET.conns.push(conn);
}
function hostCreateRelay(pub) {
  const q = NET.quick;
  netReset(); NET.role = 'host'; NET.code = randCode(); NET.pub = pub !== false; NET.quick = q;
  NET.lobby = [{ pid: 1, name: myName(), char: selChar, conn: null }];
  showLobby(); $('lobStatus').textContent = 'Criando sala...';
  const ws = relayOpen(); NET.relay = ws; const byCid = new Map();
  ws.onopen = () => rsend(ws, { op: 'host', code: NET.code, pub: NET.pub });
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (_) { return; }
    if (m.op === 'hosted') { $('lobStatus').textContent = 'Sala pronta! Esperando amigos...'; renderLobby(); }
    else if (m.op === 'taken') { NET.code = randCode(); $('roomCode').textContent = NET.code; rsend(ws, { op: 'host', code: NET.code, pub: NET.pub }); }
    else if (m.op === 'peer') {
      const c = { cid: m.cid, open: true, send: d => rsend(ws, { op: 'd', cid: m.cid, d }), close: () => { c.open = false; rsend(ws, { op: 'kick', cid: m.cid }); } };
      byCid.set(m.cid, c); acceptConn(c);
    } else if (m.op === 'd') { const c = byCid.get(m.cid); if (c) hostData(c, m.d); }
    else if (m.op === 'left') { const c = byCid.get(m.cid); if (c) { c.open = false; byCid.delete(m.cid); hostDrop(c); } }
  };
  ws.onclose = () => { if (NET.relay === ws) $('lobStatus').textContent = 'Conexão com o servidor caiu. Volte e crie a sala de novo.'; };
}
function clientJoinRelay(code) {
  const q = NET.quick;
  netReset(); NET.role = 'client'; NET.code = code; NET.myPid = 0; NET.quick = q;
  $('menuStatus').textContent = 'Conectando na sala ' + code + '...';
  const ws = relayOpen(); NET.relay = ws;
  ws.onopen = () => rsend(ws, { op: 'join', code });
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch (_) { return; }
    if (m.op === 'joined') { NET.conn = { open: true, send: d => rsend(ws, { op: 'd', d }), close: () => ws.close() }; NET.conn.send({ t: 'hello', name: myName(), char: selChar }); }
    else if (m.op === 'nf') { $('menuStatus').textContent = NET.quick ? '' : 'Sala ' + code + ' não encontrada. Confere o código?'; netReset(); }
    else if (m.op === 'busy') { $('menuStatus').textContent = NET.quick ? '' : 'Essa sala já começou a partida.'; netReset(); }
    else if (m.op === 'full') { $('menuStatus').textContent = NET.quick ? '' : 'Sala cheia.'; netReset(); }
    else if (m.op === 'd') clientData(m.d);
    else if (m.op === 'closed') { if (NET.role === 'client') leaveToMenu('O host fechou a sala.'); }
  };
  ws.onclose = () => { if (NET.relay === ws && NET.role === 'client') leaveToMenu(mode === 'game' ? 'Conexão com o servidor caiu.' : ''); };
}
function netReset() {
  try { if (NET.relay) { const r = NET.relay; NET.relay = null; r.close(); } } catch (e) { }
  try { NET.conns.forEach(c => c.close()); } catch (e) { }
  try { NET.conn && NET.conn.close(); } catch (e) { }
  try { NET.peer && NET.peer.destroy(); } catch (e) { }
  Object.assign(NET, { role: 'solo', peer: null, conns: [], conn: null, myPid: 1, code: '', lobby: [], inGame: false, snaps: [] });
}
function randCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.random() * A.length | 0]; return s; }

/* ---------- avisa o servidor quantos estão na sala (pra Partida Rápida achar) ---------- */
function sendMeta() {
  if (NET.role !== 'host' || !NET.relay) return;
  rsend(NET.relay, { op: 'meta', n: NET.lobby.length, started: !!NET.inGame, pub: !!NET.pub });
}

/* ---------- PARTIDA RÁPIDA: procura sala aberta; se não achar, abre uma e continua procurando ---------- */
function setQuick(txt, on) {
  const b = $('quickBox'); if (!b) return;
  b.classList.toggle('on', on !== false);
  $('quickStatus').textContent = txt;
}
function stopQuick() {
  NET.quick = false;
  if (NET.quickT) { clearInterval(NET.quickT); NET.quickT = 0; }
  const b = $('quickBox'); if (b) b.classList.remove('on');
}
function quickMatch() {
  if (!RELAY) { $('menuStatus').textContent = 'A partida rápida precisa do servidor do jogo. Use "Criar sala privada" e passe o código.'; return; }
  audioInit(); stopQuick(); netReset();
  NET.quick = true;
  setQuick('Procurando jogadores...', true);
  quickTick();
  NET.quickT = setInterval(quickTick, 3000);
}
function quickTick() {
  if (!NET.quick) return;
  fetch('zq-rooms', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!NET.quick) return;
    if (!j) { setQuick('Servidor não respondeu. Tentando de novo...'); return; }
    const list = (j.rooms || []).filter(r => r.code !== NET.code);
    if (NET.role === 'client') { stopQuick(); return; }
    if (NET.role === 'host') {
      if (NET.lobby.length >= MIN_ONLINE) { stopQuick(); return; }
      // dois jogadores procurando ao mesmo tempo acabariam em salas separadas:
      // quem tem o código "maior" desiste da sua e entra na do outro
      const other = list.find(r => r.players > NET.lobby.length || (r.players >= 1 && r.code < NET.code));
      if (other) { setQuick('Achei a sala ' + other.code + '. Entrando...'); clientJoinRelay(other.code); return; }
      setQuick('Sala ' + NET.code + ' aberta. Esperando alguém entrar (' + NET.lobby.length + '/' + MIN_ONLINE + ')...');
      $('lobSearchTxt').textContent = 'Procurando jogadores... (' + NET.lobby.length + '/' + MIN_ONLINE + ')';
      return;
    }
    if (list.length) { setQuick('Entrando na sala ' + list[0].code + '...'); clientJoinRelay(list[0].code); return; }
    setQuick('Ninguém online agora. Abrindo uma sala e esperando...');
    hostCreateRelay(true);
  }).catch(() => { if (NET.quick) setQuick('Sem conexão com o servidor. Tentando de novo...'); });
}

function hostCreate(pub) {
  if (RELAY) return hostCreateRelay(pub);
  if (typeof Peer === 'undefined') { $('menuStatus').textContent = 'Erro: biblioteca de rede não carregou.'; return; }
  netReset(); NET.role = 'host'; NET.code = randCode(); NET.pub = pub !== false;
  NET.lobby = [{ pid: 1, name: myName(), char: selChar, conn: null }];
  showLobby();
  $('lobStatus').textContent = 'Criando sala...';
  const peer = new Peer(PREFIX + NET.code, peerOpts()); NET.peer = peer;
  peer.on('open', () => { $('lobStatus').textContent = 'Sala pronta! Esperando amigos...'; renderLobby(); });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { netReset(); hostCreate(); return; }
    $('lobStatus').textContent = 'Erro de rede: ' + e.type;
  });
  peer.on('disconnected', () => { setTimeout(() => { try { if (NET.peer === peer && !peer.destroyed) peer.reconnect(); } catch (e) { } }, 2000); });
  peer.on('connection', conn => {
    conn.on('open', () => acceptConn(conn));
    conn.on('data', d => hostData(conn, d));
    conn.on('close', () => hostDrop(conn));
    conn.on('error', () => hostDrop(conn));
  });
}
function hostData(conn, d) {
  if (!d || typeof d !== 'object') return;
  conn.lastSeen = performance.now();
  if (d.t === 'hello') {
    if (NET.lobby.find(l => l.conn === conn)) return;
    const pid = Math.max(...NET.lobby.map(l => l.pid), 1) + 1;
    NET.lobby.push({ pid, name: String(d.name || 'AMIGO').slice(0, 10).toUpperCase(), char: clamp(d.char | 0, 0, 4), conn });
    conn.send({ t: 'welcome', pid, code: NET.code });
    renderLobby(); broadcastLobby(); sfx('pick');
  } else if (d.t === 'pick') {
    const l = NET.lobby.find(l => l.conn === conn); if (l) { l.char = clamp(d.char | 0, 0, 4); renderLobby(); broadcastLobby(); }
  } else if (d.t === 'in' && S && NET.inGame) {
    const l = NET.lobby.find(l => l.conn === conn); if (!l) return;
    const p = S.players.find(p => p.id === l.pid); if (!p || p.bot) return;
    const i = d.i; p.input = { mx: clamp(+i.mx || 0, -1, 1), my: clamp(+i.my || 0, -1, 1), aa: +i.aa || 0, aim: !!i.aim, fire: !!i.fire, sw: i.sw | 0, med: i.med | 0, gren: i.gren | 0, ab: i.ab | 0, rl: i.rl | 0 };
  }
}
function hostDrop(conn) {
  NET.conns = NET.conns.filter(c => c !== conn);
  const l = NET.lobby.find(l => l.conn === conn); if (!l) return;
  NET.lobby = NET.lobby.filter(x => x !== l);
  if (S && NET.inGame) { const p = S.players.find(p => p.id === l.pid); if (p) { p.bot = true; p.name = p.name + '🤖'; announce(l.name + ' saiu — um bot assumiu', '#ffb060'); } }
  renderLobby(); broadcastLobby();
}
function broadcast(m) { if (NET.relay && NET.role === 'host') { rsend(NET.relay, { op: 'b', d: m }); return; } for (const c of NET.conns) if (c.open) { try { c.send(m); } catch (e) { } } }
function broadcastLobby() { broadcast({ t: 'lobby', list: NET.lobby.map(l => ({ pid: l.pid, name: l.name, char: l.char })), bots: NET.bots }); sendMeta(); }
function clientJoin(code) {
  if (!RELAY && typeof Peer === 'undefined') { $('menuStatus').textContent = 'Erro: biblioteca de rede não carregou.'; return; }
  code = code.toUpperCase().trim(); if (code.length < 4) { $('menuStatus').textContent = 'Digite o código da sala (4 letras).'; return; }
  if (RELAY) return clientJoinRelay(code);
  netReset(); NET.role = 'client'; NET.code = code;
  $('menuStatus').textContent = 'Conectando na sala ' + code + '...';
  const peer = new Peer(peerOpts()); NET.peer = peer;
  const to = setTimeout(() => { if (!NET.myPid || NET.myPid === 1) { $('menuStatus').textContent = 'Não achei a sala ' + code + '. Confere o código?'; } }, 12000);
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code, { reliable: true }); NET.conn = conn; NET.myPid = 0;
    conn.on('open', () => { conn.send({ t: 'hello', name: myName(), char: selChar }); });
    conn.on('data', d => clientData(d));
    conn.on('close', () => { clearTimeout(to); if (NET.role === 'client') { leaveToMenu('O host fechou a sala.'); } });
  });
  peer.on('error', e => { $('menuStatus').textContent = e.type === 'peer-unavailable' ? 'Sala ' + code + ' não encontrada.' : 'Erro de rede: ' + e.type; });
}
function clientData(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'deny') { $('menuStatus').textContent = d.r; netReset(); return; }
  if (d.t === 'welcome') { NET.myPid = d.pid; showLobby(); }
  else if (d.t === 'lobby') { NET.lobby = d.list; NET.bots = d.bots; renderLobby(); }
  else if (d.t === 'start') { startClientGame(d); }
  else if (d.t === 's') {
    NET.snaps.push({ at: performance.now(), s: d });
    if (NET.snaps.length > 30) NET.snaps.shift();
    if (d.fx) for (const e of d.fx) handleFx(e);
  }
}

/* ===================== ESTADO DE JOGO / TELAS ===================== */
let mode = 'menu', selChar = 0, VIEW = null, roster = [], endShown = false, gameStartAt = 0;
function myName() { return ($('name').value || 'HEROI').toUpperCase().slice(0, 10); }
function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); }
function buildRoster() {
  const humans = NET.role === 'host' ? NET.lobby.map(l => ({ pid: l.pid, name: l.name, char: l.char })) : [{ pid: 1, name: myName(), char: selChar }];
  const used = new Set(humans.map(h => h.char));
  const r = humans.slice(); let pid = 10;
  const free = [0, 1, 2, 3, 4].filter(c => !used.has(c)).concat([0, 1, 2, 3, 4]);
  const nb = Math.min(NET.bots, 5 - humans.length);
  const names = { rex: 'REX', kaya: 'KAYA', bruno: 'BRUNO', lia: 'LIA', tonho: 'TONHO' };
  for (let i = 0; i < nb; i++) { const c = free[i]; r.push({ pid: pid++, name: names[CHARS[c].key] + '🤖', char: c, bot: true }); }
  return r;
}
function startHostGame() {
  roster = buildRoster();
  const seed = (Math.random() * 1e9) | 0;
  newSim(seed, roster);
  paintMap(MAP);
  NET.myPid = 1; NET.inGame = true;
  stopQuick();
  if (NET.role === 'host') { broadcast({ t: 'start', seed, roster }); sendMeta(); }
  enterGame();
}
function startClientGame(d) {
  roster = d.roster; MAP = genMap(d.seed); paintMap(MAP); S = null; NET.snaps = []; NET.inGame = true;
  enterGame();
}
function enterGame() {
  mode = 'game'; endShown = false; endPending = 0; gameStartAt = performance.now();
  parts.length = 0; texts.length = 0; slashes.length = 0; expls.length = 0; flashes.length = 0; rings.length = 0; ANN.length = 0;
  show(''); document.body.classList.add('ingame');
  for (const k in INP) if (typeof INP[k] === 'number') INP[k] = 0;
  INP.fire = false; INP.aim = false;
  const me = roster.find(r => r.pid === NET.myPid);
  if (me) { CAM.x = MAP.starts[0].x; CAM.y = MAP.starts[0].y; }
  ANN.push({ txt: 'SOBREVIVA 5 WAVES / 5 MINUTOS!', col: '#ffe066', t: 3.5 });
  audioInit();
}
function leaveToMenu(msg) {
  stopQuick(); netReset(); mode = 'menu'; S = null; VIEW = null; document.body.classList.remove('ingame');
  show('menu'); $('menuStatus').textContent = msg || '';
}
function showEnd(win) {
  endShown = true;
  show('end');
  $('endTitle').textContent = win ? 'VITÓRIA!' : 'GAME OVER';
  $('endTitle').style.color = win ? '#ffe066' : '#ff5050';
  $('endSub').textContent = win ? 'Vocês sobreviveram aos 5 minutos!' : 'A horda venceu... sobreviveram ' + fmtTime(VIEW ? VIEW.tm : 0);
  const ps = (VIEW ? VIEW.p : []).slice().sort((a, b) => b.kills - a.kills);
  $('endScore').innerHTML = ps.map((p, i) => { const r = roster.find(r => r.pid === p.id) || {}; return `${i === 0 ? '🏆' : '•'} ${r.name || '?'} <span style="color:#9ab">(${CHARS[r.char || 0].role})</span> — ${p.kills} abates ${p.dead ? '💀' : ''}`; }).join('<br>') + `<br><br>Total de zumbis abatidos: <b style="color:#ffe066">${VIEW ? VIEW.k : 0}</b>`;
  $('bAgain').style.display = NET.role === 'client' ? 'none' : 'block';
  $('endStatus').textContent = NET.role === 'client' ? 'Aguardando o host começar outra partida...' : '';
  sfx(win ? 'win' : 'lose');
}
function fmtTime(t) { t = Math.max(0, Math.ceil(t)); return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }

/* ---------- lobby UI ---------- */
const cardCanvases = [];
function buildCards() {
  const wrap = $('cards'); wrap.innerHTML = '';
  CHARS.forEach((c, i) => {
    const d = document.createElement('div'); d.className = 'card'; d.dataset.i = i;
    const cv = document.createElement('canvas'); cv.width = 36; cv.height = 40; cardCanvases[i] = cv;
    d.appendChild(cv);
    const nm = document.createElement('div'); nm.className = 'nm'; nm.innerHTML = c.name + '<br><span style="color:#9ab">' + c.role + '</span>'; d.appendChild(nm);
    const who = document.createElement('div'); who.className = 'who'; d.appendChild(who);
    tap(d, () => { selChar = i; audioInit(); sfx('swap'); if (NET.role === 'client' && NET.conn) NET.conn.send({ t: 'pick', char: i }); if (NET.role === 'host') { NET.lobby[0].char = i; broadcastLobby(); } renderLobby(); });
    wrap.appendChild(d);
  });
}
function showLobby() {
  show('lobby');
  $('roomBox').style.display = NET.role === 'solo' ? 'none' : 'block';
  $('roomCode').textContent = NET.code || '----';
  $('bStart').style.display = NET.role === 'client' ? 'none' : 'block';
  $('botBox').style.display = NET.role === 'client' ? 'none' : 'block';
  $('lobTitle').textContent = NET.role === 'solo' ? 'Escolha seu herói' : NET.role === 'host' ? 'Sala online — escolha seu herói' : 'Conectado! Escolha seu herói';
  $('lobStatus').textContent = NET.role === 'client' ? 'Esperando o host começar...' : '';
  renderLobby();
}
function renderLobby() {
  const c = CHARS[selChar];
  document.querySelectorAll('.card').forEach(el => {
    const i = +el.dataset.i; el.classList.toggle('sel', i === selChar);
    const who = (NET.role !== 'solo' ? NET.lobby : []).filter(l => l.char === i).map(l => l.name);
    el.querySelector('.who').textContent = who.join(', ');
  });
  const bar = (n, v) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${v * 100}%"></i></div></div>`;
  $('detail').innerHTML = `<b>${c.name}</b> — ${c.role}<br>🎯 Especialidade: ${c.spec}<br>⚔ Armas: ${c.weapons.map(w => WEAPONS[w].name).join(' + ')}<br>⭐ ${c.ability}: ${c.abDesc}<br>` + bar('Vida', c.stats[0]) + bar('Velocidade', c.stats[1]) + bar('Dano', c.stats[2]);
  const list = NET.role === 'solo' ? [{ name: myName(), char: selChar, pid: 1 }] : NET.lobby;
  const nb = Math.min(NET.bots, 5 - list.length);
  $('plist').innerHTML = `<div style="color:#ffe066">Time (${list.length + nb}/5)</div>` + list.map(l => `• ${l.name} — ${CHARS[l.char].name}${l.pid === NET.myPid ? ' (você)' : ''}`).join('<br>') + (nb ? `<br><span style="color:#9ab">+ ${nb} bot(s)</span>` : '');
  const bt = $('botToggle'); bt.innerHTML = '';
  for (let i = 0; i <= 4; i++) {
    const b = document.createElement('button'); b.className = 'btn small' + (NET.bots === i ? ' on' : ''); b.textContent = i;
    tap(b, () => { NET.bots = i; renderLobby(); if (NET.role === 'host') broadcastLobby(); });
    bt.appendChild(b);
  }
  // online: só dá pra começar com 2 jogadores de verdade; enquanto isso fica procurando
  const waiting = NET.role === 'host' && NET.lobby.length < MIN_ONLINE;
  $('lobSearch').classList.toggle('on', waiting || (NET.role === 'client' && NET.lobby.length < MIN_ONLINE));
  if (waiting) $('lobSearchTxt').textContent = `Esperando mais ${MIN_ONLINE - NET.lobby.length} jogador(es)... (${NET.lobby.length}/${MIN_ONLINE})`;
  else if (NET.role === 'client') $('lobSearchTxt').textContent = `Esperando o time encher (${NET.lobby.length}/${MIN_ONLINE})...`;
  const bs = $('bStart');
  bs.disabled = waiting;
  bs.textContent = waiting ? '⏳ ESPERANDO JOGADORES' : '▶ COMEÇAR';
  if (NET.role === 'host') sendMeta();
}
function animCards(t) {
  if (!$('lobby').classList.contains('on')) return;
  const f = [1, 0, 2, 0][(t / 180 | 0) % 4];
  CHARS.forEach((c, i) => {
    const cv = cardCanvases[i]; if (!cv) return; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 36, 40);
    g.drawImage(SHEETS[c.key], (i === selChar ? f : 0) * 36, 0, 36, 40, 0, 0, 36, 40);
  });
}

/* ===================== ENTRADA ===================== */
const INP = { mx: 0, my: 0, aa: 0, aim: false, fire: false, sw: 0, med: 0, gren: 0, ab: 0, rl: 0 };
const keys = {};
let mouse = { x: 0, y: 0, down: false, used: false }, isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const TOUCH = { move: null, aim: null, fire: null };
let BTN = [];
const canvas = $('game'), ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, Z = 2;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  Z = Math.max(1, Math.round(Math.min(H / 400, W / 600) * DPR));
  if (Z < DPR * .9 && DPR >= 2) Z = Math.max(1, Math.round(DPR * .8));
  layoutButtons();
}
function layoutButtons() {
  const s = clamp(Math.min(W, H) / 380, .75, 1.35);
  const cx = W - 118 * s, cy = H - 112 * s, R = 128 * s;
  const at = deg => [cx + Math.cos(deg * Math.PI / 180) * R, cy + Math.sin(deg * Math.PI / 180) * R];
  // o analógico da direita mira E atira (encostou, atira), então não há botão 💥 separado
  BTN = [
    { id: 'aim', x: cx, y: cy, r: 62 * s },
    { id: 'ab', ...xy(at(189)), r: 30 * s, icon: '⭐', label: 'HAB' },
    { id: 'gren', ...xy(at(221)), r: 27 * s, icon: '💣', label: '' },
    { id: 'med', ...xy(at(252)), r: 27 * s, icon: '💊', label: '' },
    { id: 'sw', ...xy(at(284)), r: 27 * s, icon: '🔄', label: 'TROCA' },
  ];
  BTN.push({ id: 'rl', x: W / 2 + 108 * s, y: H - 26 * s, r: 20 * s, icon: '🔃', label: '' });
  BTN.push({ id: 'pause', x: W - 30 * s, y: 30 * s, r: 23 * s, icon: '⏸', label: '' });
  BTN.scale = s;
}
function xy(a) { return { x: a[0], y: a[1] }; }
addEventListener('resize', resize);
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (mode !== 'game') return;
  if (e.repeat) return;
  if (e.code === 'KeyQ' || e.code === 'KeyE') INP.sw++;
  if (e.code === 'KeyR') INP.rl++;
  if (e.code === 'KeyH' || e.code === 'KeyF') INP.med++;
  if (e.code === 'KeyG') INP.gren++;
  if (e.code === 'Space') { INP.ab++; e.preventDefault(); }
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'Escape') togglePause();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { if (mode === 'game') INP.sw++; }, { passive: true });
canvas.addEventListener('pointerdown', e => {
  audioInit();
  if (mode !== 'game') return;
  if (e.pointerType === 'mouse') { mouse.down = true; mouse.used = true; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 2) INP.gren++; else if (e.button === 1) INP.sw++; if (hitBtn(e.clientX, e.clientY, 'pause')) togglePause(); return; }
  isTouch = true;
  canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  const x = e.clientX, y = e.clientY;
  for (const b of BTN) {
    if (b.id === 'aim') continue;
    if ((x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 1.25) ** 2) {
      if (b.id === 'pause') togglePause();
      else { INP[b.id]++; b.pressT = .15; }
      if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) { }
      return;
    }
  }
  const a = BTN[0];
  if ((x - a.x) ** 2 + (y - a.y) ** 2 < (a.r * 1.7) ** 2) { TOUCH.aim = { id: e.pointerId, x, y }; return; }
  if (x < W * .55 && !TOUCH.move) TOUCH.move = { id: e.pointerId, ox: x, oy: y, x, y };
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.used = true; return; }
  if (TOUCH.move && TOUCH.move.id === e.pointerId) { const m = TOUCH.move, R = 55 * BTN.scale; m.x = e.clientX; m.y = e.clientY; const dx = m.x - m.ox, dy = m.y - m.oy, d = Math.hypot(dx, dy); if (d > R) { m.ox = m.x - dx / d * R; m.oy = m.y - dy / d * R; } }
  if (TOUCH.aim && TOUCH.aim.id === e.pointerId) { TOUCH.aim.x = e.clientX; TOUCH.aim.y = e.clientY; }
});
function endPtr(e) {
  if (e.pointerType === 'mouse') { mouse.down = false; return; }
  if (TOUCH.move && TOUCH.move.id === e.pointerId) TOUCH.move = null;
  if (TOUCH.aim && TOUCH.aim.id === e.pointerId) TOUCH.aim = null;
  if (TOUCH.fire === e.pointerId) TOUCH.fire = null;
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
function hitBtn(x, y, id) { const b = BTN.find(b => b.id === id); return b && (x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 1.25) ** 2; }
let paused = false;
/* ---------- menu de pausa (botão ⏸ no canto, ou ESC) ---------- */
let quitArmed = false;
function togglePause() {
  if ($('pause').classList.contains('on')) closePause(); else openPause();
}
function openPause() {
  if (mode !== 'game') return;
  // no solo dá pra parar o jogo de verdade; online a partida é dos outros também
  paused = NET.role === 'solo';
  $('pauseSub').innerHTML = paused
    ? 'Jogo parado. Ninguém mexe enquanto isso.'
    : 'Partida online: o jogo <b style="color:#ff9">continua rodando</b> com este menu aberto.';
  quitArmed = false;
  $('bQuit').textContent = '◀ Sair para a tela inicial';
  $('pauseStatus').textContent = '';
  renderOpts();
  show('pause');
}
function closePause() {
  paused = false;
  show('');
}
function gatherInput(me) {
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (TOUCH.move) { const R = 55 * BTN.scale; mx = (TOUCH.move.x - TOUCH.move.ox) / R; my = (TOUCH.move.y - TOUCH.move.oy) / R; const l = Math.hypot(mx, my); if (l < .15) { mx = my = 0; } else if (l > 1) { mx /= l; my /= l; } }
  INP.mx = clamp(mx, -1, 1); INP.my = clamp(my, -1, 1);
  INP.aim = false; INP.fire = false;
  if (!me) return;
  const scr = worldToScreen(me.x, me.y - 4);
  if (TOUCH.aim) {
    // encostou no analógico já atira; empurrando, mira pro lado que você empurrar.
    // sem empurrar, a mira automática escolhe o zumbi mais perto.
    const a = BTN[0], dx = TOUCH.aim.x - a.x, dy = TOUCH.aim.y - a.y, l = Math.hypot(dx, dy) / a.r;
    INP.fire = true;
    if (l > .2) { INP.aim = true; INP.aa = Math.atan2(dy, dx); }
    else { const z = autoAim(me); if (z) { INP.aim = true; INP.aa = Math.atan2(z.y - 4 - (me.y - 4), z.x - me.x); } }
  } else if (!isTouch || mouse.used) {
    if (mouse.used) { INP.aim = true; INP.aa = Math.atan2(mouse.y - scr.y, mouse.x - scr.x); INP.fire = mouse.down; }
  }
  if (keys.Space && false) INP.ab++;
}
function autoAim(me) {
  if (!VIEW) return null;
  let best = null, bd = 420 * 420;
  for (const z of VIEW.z) { const d = (z.x - me.x) ** 2 + (z.y - me.y) ** 2; if (d < bd && los(me.x, me.y, z.x, z.y, true)) { bd = d; best = z; } }
  return best;
}

/* ===================== EFEITOS VISUAIS ===================== */
const parts = [], texts = [], slashes = [], expls = [], flashes = [], rings = [], ANN = [];
let shake = 0;
function addPart(x, y, vx, vy, life, col, sz, drag = 4) { if (parts.length < 600) parts.push({ x, y, vx, vy, life, max: life, col, sz, drag }); }
function handleFx(e) {
  const k = e[0];
  if (k === 'b') {
    for (let i = 0; i < 5; i++) addPart(e[1], e[2], rnd(-140, 140), rnd(-140, 140), rnd(.25, .5), Math.random() < .5 ? '#b01818' : '#701010', 2 + (Math.random() * 2 | 0) * 2);
    if (Math.random() < .35 && groundC) splat(groundC.getContext('2d'), e[1], e[2] + 8, 6, .35);
    texts.push({ x: e[1] + rnd(-6, 6), y: e[2] - 14, txt: String(e[3]), col: e[3] >= 60 ? '#ffd040' : '#fff', t: .7, vy: -40 });
    sfx('hit', e[1], e[2]);
  } else if (k === 's') { for (let i = 0; i < 4; i++) addPart(e[1], e[2], rnd(-90, 90), rnd(-90, 90), .2, '#ffe080', 2); }
  else if (k === 'f') {
    flashes.push({ x: e[1], y: e[2], a: e[3], t: .05, big: e[4] === 'escopeta' });
    if (e[4] === 'escopeta') shakeIf(e[1], e[2], 3);
    sfx(e[4], e[1], e[2]);
  } else if (k === 'm') {
    slashes.push({ x: e[1], y: e[2], a: e[3], r: e[4], arc: e[5], t: .16, max: .16, w: e[6] });
    sfx(e[6], e[1], e[2]);
  } else if (k === 'x') {
    expls.push({ x: e[1], y: e[2], r: e[3], t: .5 });
    for (let i = 0; i < 30; i++) { const a = rnd(Math.PI * 2), s = rnd(60, 320); addPart(e[1], e[2], Math.cos(a) * s, Math.sin(a) * s, rnd(.3, .8), ['#ffd040', '#ff8020', '#ff4010', '#555', '#333'][i % 5], 4 + (Math.random() * 3 | 0) * 2, 3); }
    if (groundC) { const g = groundC.getContext('2d'); g.globalAlpha = .35; g.fillStyle = '#1a1410'; g.beginPath(); g.arc(e[1], e[2], e[3] * .45, 0, 7); g.fill(); g.globalAlpha = 1; }
    shakeIf(e[1], e[2], 12); sfx('boom', e[1], e[2]);
  } else if (k === 'd') {
    const sz = ZTYPES[e[3]].scale;
    for (let i = 0; i < 12 * sz; i++) addPart(e[1], e[2] - 8, rnd(-160, 160), rnd(-160, 160), rnd(.3, .7), ['#b01818', '#701010', '#8fb06e'][i % 3], 2 + (Math.random() * 3 | 0) * 2);
    if (groundC) splat(groundC.getContext('2d'), e[1], e[2] + 6, 12 * sz, .55);
    sfx('zdie', e[1], e[2]);
    if (e[3] === 3) { shakeIf(e[1], e[2], 14); ANN.push({ txt: 'ABOMINAÇÃO DERROTADA!', col: '#80ff80', t: 3 }); }
  } else if (k === 'h') {
    if (e[1] === NET.myPid) { shake = Math.max(shake, 5); hurtFlash = .3; sfx('hurt'); if (OPT.vib && navigator.vibrate) try { navigator.vibrate(30); } catch (_) { } }
    for (let i = 0; i < 4; i++) addPart(e[2], e[3] - 8, rnd(-100, 100), rnd(-100, 100), .4, '#c01818', 2);
  } else if (k === 'hl') {
    for (let i = 0; i < 14; i++) addPart(e[1] + rnd(-16, 16), e[2] + rnd(-10, 10), rnd(-10, 10), rnd(-80, -30), rnd(.5, 1), i % 2 ? '#60ff60' : '#c0ffc0', 4, 1);
    rings.push({ x: e[1], y: e[2], r: 10, mr: 50, t: .5, col: '#60ff60' });
    sfx('heal', e[1], e[2]);
  } else if (k === 'p') {
    const nm = ['+1 Cura', '+1 Granada', 'Munição!'][e[2]];
    texts.push({ x: e[3], y: e[4] - 16, txt: nm, col: '#80ff80', t: 1, vy: -30 });
    if (e[1] === NET.myPid) sfx('pick');
  } else if (k === 'a') { ANN.push({ txt: e[1], col: e[2], t: 3 }); }
  else if (k === 'al') sfx('alarm');
  else if (k === 'g') sfx('groan', e[1], e[2]);
  else if (k === 'sw') { if (e[1] === NET.myPid) sfx('swap'); }
  else if (k === 'e') { if (e[1] === NET.myPid) { sfx('empty'); ANN.push({ txt: 'Sem munição! Troque de arma', col: '#ff9', t: 1.2 }); } }
  else if (k === 'ab') {
    sfx('ability', e[2], e[3]);
    const col = { rex: '#ffd040', kaya: '#a080ff', bruno: '#e0e8ff', lia: '#60ff60', tonho: '#ffa040' }[e[4]];
    rings.push({ x: e[2], y: e[3], r: 10, mr: e[4] === 'lia' ? 170 : e[4] === 'bruno' ? 95 : 40, t: .45, col });
    if (e[4] === 'bruno') slashes.push({ x: e[2], y: e[3], a: 0, r: 92, arc: 6.3, t: .3, max: .3, w: 'espada' });
  } else if (k === 'dn') { sfx('down'); }
  else if (k === 'end') { }
}
function shakeIf(x, y, a) { if (Math.hypot(x - CAM.cx, y - CAM.cy) < 400) shake = Math.max(shake, a); }
let hurtFlash = 0;
function updFx(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (const a of [texts, slashes, expls, flashes, rings]) for (let i = a.length - 1; i >= 0; i--) { a[i].t -= dt; if (a[i].t <= 0) a.splice(i, 1); }
  for (const t of texts) t.y += t.vy * dt;
  for (const r of rings) r.r = lerp(r.r, r.mr, 1 - Math.exp(-10 * dt));
  if (ANN.length) { ANN[0].t -= dt; if (ANN[0].t <= 0) ANN.shift(); }
  shake *= Math.exp(-10 * dt); hurtFlash -= dt;
  for (const b of BTN) if (b.pressT) b.pressT -= dt;
}

/* ===================== RENDER ===================== */
const CAM = { x: 0, y: 0, cx: 0, cy: 0 };
function worldToScreen(x, y) { return { x: (x - CAM.x) * Z / DPR, y: (y - CAM.y) * Z / DPR }; }
function interpView() {
  const sn = NET.snaps; if (!sn.length) return null;
  const rt = performance.now() - 100;
  let i = sn.length - 1; while (i > 0 && sn[i - 1].at > rt) i--;
  const s1 = sn[i], s0 = i > 0 ? sn[i - 1] : s1;
  const v1 = s1.v || (s1.v = decodeSnap(s1.s)), v0 = s0.v || (s0.v = decodeSnap(s0.s));
  if (s0 === s1 || rt >= s1.at) return v1;
  const a = clamp((rt - s0.at) / (s1.at - s0.at), 0, 1);
  const out = Object.assign({}, v1);
  const li = (arr0, arr1) => { const m = new Map(arr0.map(e => [e.id, e])); return arr1.map(e => { const o = m.get(e.id); if (!o) return e; const r = Object.assign({}, e); r.x = lerp(o.x, e.x, a); r.y = lerp(o.y, e.y, a); if (e.aim !== undefined) r.aim = o.aim + angDiff(o.aim, e.aim) * a; return r; }); };
  out.p = li(v0.p, v1.p); out.z = li(v0.z, v1.z); out.b = li(v0.b, v1.b); out.g = li(v0.g, v1.g);
  out.tm = lerp(v0.tm, v1.tm, a);
  return out;
}
function drawSprite(sheet, dir, frame, x, y, sc = 1, flash = false, alpha = 1) {
  const img = flash ? sheet.flash : sheet;
  const w = 36 * sc, h = 40 * sc;
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.drawImage(img, frame * 36, dir * 40, 36, 40, Math.round(x - w / 2), Math.round(y - h * .7), w, h);
  if (alpha < 1) ctx.globalAlpha = 1;
}
function aimDir(a) { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) * .9 ? (c > 0 ? 2 : 1) : (s > 0 ? 0 : 3); }
function drawWeapon(key, x, y, a, atk) {
  const wd = WEAPONS[key];
  ctx.save(); ctx.translate(Math.round(x), Math.round(y));
  let ang = a;
  if (wd.type === 'melee' && atk < .18) ang = a - wd.arc / 2 + wd.arc * (atk / .18);
  ctx.rotate(ang);
  if (Math.cos(ang) < 0) ctx.scale(1, -1);
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const kick = wd.type === 'gun' && atk < .06 ? -3 : 0;
  ctx.translate(kick, 0);
  switch (key) {
    case 'pistola': R(4, -3, 12, 5, '#1a1a1a'); R(5, -2, 10, 3, '#4a4a52'); R(5, 1, 4, 5, '#1a1a1a'); R(6, 2, 2, 3, '#6a4a2a'); break;
    case 'fuzil': R(-4, -3, 32, 6, '#1a1a1a'); R(-3, -2, 8, 4, '#6a4a2a'); R(5, -2, 20, 4, '#3a3a3a'); R(25, -1, 6, 2, '#222'); R(14, 2, 5, 6, '#222'); R(8, 1, 3, 4, '#2a2a2a'); R(12, -5, 6, 2, '#222'); break;
    case 'escopeta': R(-2, -3, 30, 7, '#1a1a1a'); R(-1, -2, 12, 5, '#7a4a20'); R(11, -2, 16, 3, '#555'); R(11, 1, 12, 2, '#6a3a18'); break;
    case 'shuriken': R(6, -1, 6, 2, '#ccc'); R(8, -3, 2, 6, '#ccc'); R(8, -1, 2, 2, '#333'); break;
    case 'besta': R(0, -2, 20, 4, '#5a3a1a'); R(1, -1, 18, 2, '#8a5a30'); R(16, -11, 3, 22, '#3a2210'); R(4, -10, 1, 20, '#ddd'); R(14, -1, 10, 2, '#aaa'); break;
    case 'faca': R(4, -2, 6, 4, '#1a1a1a'); R(5, -1, 4, 2, '#6a3a1a'); R(10, -2, 12, 4, '#1a1a1a'); R(10, -1, 11, 2, '#e8eef4'); break;
    case 'espada': R(2, -2, 7, 4, '#5a3418'); R(8, -6, 3, 12, '#d0a840'); R(11, -3, 26, 6, '#1a1a1a'); R(11, -2, 25, 4, '#e0e8f0'); R(11, 0, 25, 1, '#a0a8b8'); R(36, -1, 3, 2, '#e0e8f0'); break;
  }
  ctx.restore();
}
function render(v, dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0f24'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!v || !groundC) { drawHUDWait(); return; }
  const me = v.p.find(p => p.id === NET.myPid);
  let focus = me;
  if (!me || me.dead) focus = v.p.find(p => !p.dead) || me;
  const vw = canvas.width / Z, vh = canvas.height / Z;
  if (focus) {
    let tx = focus.x, ty = focus.y;
    if (me && !me.dead && INP.aim) { tx += Math.cos(INP.aa) * 40; ty += Math.sin(INP.aa) * 30; }
    CAM.cx = lerp(CAM.cx || tx, tx, 1 - Math.exp(-8 * dt)); CAM.cy = lerp(CAM.cy || ty, ty, 1 - Math.exp(-8 * dt));
  }
  CAM.x = clamp(CAM.cx - vw / 2, 0, Math.max(0, MW * T - vw)); CAM.y = clamp(CAM.cy - vh / 2, 0, Math.max(0, MH * T - vh));
  if (MW * T < vw) CAM.x = (MW * T - vw) / 2; if (MH * T < vh) CAM.y = (MH * T - vh) / 2;
  const sx = shake > .3 ? rnd(-shake, shake) : 0, sy = shake > .3 ? rnd(-shake, shake) : 0;
  const cx = Math.round((CAM.x + sx) * Z) / Z, cy = Math.round((CAM.y + sy) * Z) / Z;
  ctx.setTransform(Z, 0, 0, Z, -cx * Z, -cy * Z);
  ctx.imageSmoothingEnabled = false;
  const x0 = Math.max(0, Math.floor(cx)), y0 = Math.max(0, Math.floor(cy)), w0 = Math.min(MW * T - x0, Math.ceil(vw) + 2), h0 = Math.min(MH * T - y0, Math.ceil(vh) + 2);
  ctx.drawImage(groundC, x0, y0, w0, h0, x0, y0, w0, h0);
  const now = performance.now() / 1000;
  // itens
  for (const k of v.i) {
    const bob = Math.sin(now * 4 + k.id) * 2;
    if (k.t < 6 && Math.floor(now * 6) % 2) continue;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(k.x - 8, k.y + 6, 16, 4);
    drawPickup(k.k, k.x, k.y - 4 + bob);
  }
  // torretas
  for (const u of v.u) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(u.x - 12, u.y + 6, 24, 5);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(u.x - 10, u.y - 2, 20, 10); ctx.fillStyle = '#6a6a6a'; ctx.fillRect(u.x - 8, u.y - 4, 16, 8);
    ctx.fillStyle = '#e88a20'; ctx.fillRect(u.x - 8, u.y + 4, 16, 2);
    ctx.save(); ctx.translate(u.x, u.y - 6); ctx.rotate(u.a); ctx.fillStyle = '#222'; ctx.fillRect(-4, -4, 10, 8); ctx.fillStyle = '#555'; ctx.fillRect(4, -2, 14, 4); ctx.restore();
    ctx.fillStyle = '#000'; ctx.fillRect(u.x - 10, u.y + 12, 20, 3); ctx.fillStyle = '#ffa040'; ctx.fillRect(u.x - 10, u.y + 12, 20 * u.t / 15, 3);
  }
  // entidades ordenadas por y
  const ents = [];
  for (const z of v.z) ents.push({ y: z.y, z });
  for (const p of v.p) if (!p.dead) ents.push({ y: p.y - (p.downed ? 20 : 0), p });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) {
    if (e.z) {
      const z = e.z, zt = ZTYPES[z.type], sc = zt.scale;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(Math.round(z.x - 9 * sc), Math.round(z.y + 6 * sc), Math.round(18 * sc), Math.round(4 * sc));
      const f = [1, 0, 2, 0][Math.floor(now * (z.type === 1 ? 9 : 5) + z.id) % 4];
      const sheets = ZSHEETS[z.type];
      drawSprite(sheets[z.v % sheets.length], z.dir, f, z.x, z.y + (z.sw ? 2 : 0), sc, !!z.fl);
      if (z.hp < 100 || z.type >= 2) { const bw = 20 * sc; ctx.fillStyle = '#000'; ctx.fillRect(z.x - bw / 2 - 1, z.y - 30 * sc - 1, bw + 2, 4); ctx.fillStyle = z.type === 3 ? '#ff3030' : '#e04040'; ctx.fillRect(z.x - bw / 2, z.y - 30 * sc, bw * z.hp / 100, 2); }
    } else {
      const p = e.p, r = roster.find(r => r.pid === p.id), c = CHARS[r ? r.char : 0];
      if (p.downed) {
        ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(Math.PI / 2); drawSprite(SHEETS[c.key], 0, 0, 0, 0, 1, false, .85); ctx.restore();
        ctx.fillStyle = '#000'; ctx.fillRect(p.x - 16, p.y - 30, 32, 5); ctx.fillStyle = '#ff5050'; ctx.fillRect(p.x - 15, p.y - 29, 30 * p.downT / 25, 3);
        if (p.rev > 0) { ctx.fillStyle = '#60ff60'; ctx.fillRect(p.x - 15, p.y - 29, 30 * p.rev / 100, 3); }
        if (Math.floor(now * 3) % 2) { ctx.fillStyle = '#ff5050'; ctx.font = '8px "Press Start 2P",monospace'; ctx.textAlign = 'center'; ctx.fillText('SOCORRO!', p.x, p.y - 36); }
        continue;
      }
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(Math.round(p.x - 9), Math.round(p.y + 6), 18, 4);
      if (p.buff) { ctx.fillStyle = 'rgba(255,210,60,.35)'; ctx.beginPath(); ctx.arc(p.x, p.y - 4, 20, 0, 7); ctx.fill(); }
      if (p.id === NET.myPid) { ctx.strokeStyle = 'rgba(255,230,100,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 12, 5, 0, 0, 7); ctx.stroke(); }
      let aim = p.aim; if (me && p.id === me.id && INP.aim && NET.role === 'client') aim = INP.aa;
      const dir = aimDir(aim), f = p.moving ? [1, 0, 2, 0][Math.floor(now * 8) % 4] : 0;
      const wk = CHARS[r ? r.char : 0].weapons[p.w] || 'pistola';
      const hx = p.x + (dir === 1 ? -4 : dir === 2 ? 4 : 0), hy = p.y - 2;
      if (dir === 3) drawWeapon(wk, hx, hy, aim, p.atk);
      const blink = p.inv && Math.floor(now * 20) % 2;
      if (p.dash) { for (let k = 1; k <= 3; k++) drawSprite(SHEETS[c.key], dir, f, p.x - Math.cos(aim) * k * 10, p.y - Math.sin(aim) * k * 10, 1, false, .25); }
      drawSprite(SHEETS[c.key], dir, f, p.x, p.y, 1, p.hurt, blink ? .5 : 1);
      if (dir !== 3) drawWeapon(wk, hx, hy, aim, p.atk);
      // nome e vida
      ctx.font = '6px "Press Start 2P",monospace'; ctx.textAlign = 'center';
      const nm = r ? r.name : '?';
      ctx.fillStyle = '#000'; ctx.fillText(nm, p.x + 1, p.y - 31); ctx.fillStyle = p.id === NET.myPid ? '#ffe066' : '#fff'; ctx.fillText(nm, p.x, p.y - 32);
      ctx.fillStyle = '#000'; ctx.fillRect(p.x - 13, p.y - 29, 26, 4); ctx.fillStyle = p.hp / p.maxHp > .5 ? '#50e050' : p.hp / p.maxHp > .25 ? '#e0c030' : '#e03030'; ctx.fillRect(p.x - 12, p.y - 28, 24 * p.hp / p.maxHp, 2);
      if (p.rlp > 0) { ctx.fillStyle = '#000'; ctx.fillRect(p.x - 13, p.y + 13, 26, 4); ctx.fillStyle = '#80c0ff'; ctx.fillRect(p.x - 12, p.y + 14, 24 * p.rlp / 100, 2); }
    }
  }
  // granadas
  for (const g of v.g) { ctx.fillStyle = '#2a3a1a'; ctx.fillRect(g.x - 4, g.y - 4, 8, 8); ctx.fillStyle = '#5a7a3a'; ctx.fillRect(g.x - 3, g.y - 3, 6, 6); ctx.fillStyle = Math.floor(now * 10) % 2 ? '#ff3030' : '#ffff80'; ctx.fillRect(g.x - 1, g.y - 6, 2, 2); }
  // projéteis
  for (const b of v.b) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    if (b.kind === 1) { ctx.rotate(now * 20); ctx.fillStyle = '#ddd'; ctx.fillRect(-4, -1, 8, 2); ctx.fillRect(-1, -4, 2, 8); }
    else if (b.kind === 2) { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-10, -1, 14, 2); ctx.fillStyle = '#ccc'; ctx.fillRect(4, -1.5, 4, 3); ctx.fillStyle = '#d04040'; ctx.fillRect(-12, -2, 3, 4); }
    else { ctx.fillStyle = 'rgba(255,220,120,.5)'; ctx.fillRect(-12, -1, 12, 2); ctx.fillStyle = '#fff8c0'; ctx.fillRect(-3, -1, 5, 2); }
    ctx.restore();
  }
  // flashes
  for (const f of flashes) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.fillStyle = '#ffe060'; const s = f.big ? 1.6 : 1; ctx.fillRect(2, -3 * s, 8 * s, 6 * s); ctx.fillStyle = '#fff'; ctx.fillRect(2, -1.5 * s, 5 * s, 3 * s); ctx.restore(); }
  // cortes
  for (const s of slashes) {
    const k = 1 - s.t / s.max;
    ctx.strokeStyle = s.w === 'espada' ? `rgba(220,235,255,${.9 * (1 - k)})` : `rgba(255,255,255,${.8 * (1 - k)})`;
    ctx.lineWidth = s.w === 'espada' ? 5 : 3;
    ctx.beginPath(); const a0 = s.a - s.arc / 2, a1 = a0 + s.arc * Math.min(1, k * 1.6); ctx.arc(s.x, s.y - 4, s.r * .85, a0, a1); ctx.stroke();
  }
  // partículas
  for (const p of parts) { ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz); }
  ctx.globalAlpha = 1;
  // explosões
  for (const x of expls) { const k = 1 - x.t / .5; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffd040'; ctx.beginPath(); ctx.arc(x.x, x.y, x.r * (.3 + k * .7), 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x.x, x.y, x.r * .4 * (1 - k), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  for (const r of rings) { ctx.globalAlpha = clamp(r.t * 2, 0, 1); ctx.strokeStyle = r.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  // copa das árvores (por cima)
  ctx.drawImage(overC, x0, Math.max(0, y0 - 24), w0, Math.min(MH * T - Math.max(0, y0 - 24), h0 + 24), x0, Math.max(0, y0 - 24), w0, Math.min(MH * T - Math.max(0, y0 - 24), h0 + 24));
  // textos flutuantes
  ctx.font = '8px "Press Start 2P",monospace'; ctx.textAlign = 'center';
  for (const t of texts) { ctx.globalAlpha = clamp(t.t * 2, 0, 1); ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x + 1, t.y + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, t.y); }
  ctx.globalAlpha = 1;
  // escuridão / vinheta
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grd = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * .35, canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * .7);
  const dusk = clamp(v.tm / GAME_TIME, 0, 1);
  grd.addColorStop(0, 'rgba(10,0,30,0)'); grd.addColorStop(1, `rgba(10,0,30,${.35 + dusk * .3})`);
  ctx.fillStyle = grd; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (dusk > .05) { ctx.fillStyle = `rgba(40,10,60,${dusk * .18})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  if (hurtFlash > 0) { ctx.fillStyle = `rgba(200,0,0,${hurtFlash})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  drawHUD(v, me);
}
function drawPickup(k, x, y) {
  const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
  if (k === 0) { R(-8, -6, 16, 13, '#1a1a1a'); R(-7, -5, 14, 11, '#f0f0f0'); R(-2, -4, 4, 9, '#e02020'); R(-5, -1, 10, 3, '#e02020'); R(-3, -8, 6, 3, '#1a1a1a'); }
  else if (k === 1) { R(-6, -6, 12, 13, '#1a1a1a'); R(-5, -4, 10, 10, '#4a6a2a'); R(-5, -1, 10, 1, '#2a3a1a'); R(-2, -8, 4, 4, '#888'); R(2, -9, 4, 2, '#888'); }
  else { R(-9, -6, 18, 13, '#1a1a1a'); R(-8, -5, 16, 11, '#6a7a3a'); R(-8, -2, 16, 2, '#4a5a2a'); R(-3, -4, 6, 3, '#e0c040'); R(-6, 1, 2, 3, '#e0c040'); R(-2, 1, 2, 3, '#e0c040'); R(2, 1, 2, 3, '#e0c040'); }
}
function txt(s, x, y, size, col, align = 'left', sh = true) {
  ctx.font = `${size}px "Press Start 2P",monospace`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (sh) { ctx.fillStyle = '#000'; ctx.fillText(s, x + 1.5, y + 1.5); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function box(x, y, w, h) {
  ctx.fillStyle = 'rgba(25,36,110,.82)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 5) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,155,230,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 3) : ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.stroke();
}
function drawHUDWait() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  txt('Conectando...', W / 2, H / 2, 12, '#fff', 'center');
}
function drawHUD(v, me) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = BTN.scale || 1, now = performance.now() / 1000;
  const padL = Math.max(8, (window.visualViewport ? 0 : 0) + 8);
  // timer
  const left = GAME_TIME - v.tm, tw = 150 * s, wi = clamp(v.wv | 0, 0, WAVE_COUNT - 1);
  box(W / 2 - tw / 2, 6, tw, 52 * s);
  txt(fmtTime(left), W / 2, 6 + 20 * s, 14 * s, left < 30 ? (Math.floor(now * 2) % 2 ? '#80ff80' : '#fff') : '#ffe066', 'center');
  // barra do tempo dividida nas 5 waves
  const bx = W / 2 - tw / 2 + 10, bw = tw - 20, by = 6 + 27 * s;
  ctx.fillStyle = '#000'; ctx.fillRect(bx, by, bw, 5 * s);
  ctx.fillStyle = '#e04040'; ctx.fillRect(bx, by, bw * clamp(v.tm / GAME_TIME, 0, 1), 5 * s);
  ctx.fillStyle = '#0a1040';
  for (let i = 1; i < WAVE_COUNT; i++) ctx.fillRect(Math.round(bx + bw * i / WAVE_COUNT) - 1, by, 2, 5 * s);
  txt('WAVE ' + (wi + 1) + '/' + WAVE_COUNT + ' ' + WAVES[wi].name.toUpperCase(), W / 2, 6 + 43 * s, 7 * s, wi >= 3 ? '#ff8080' : '#cfd6ff', 'center');
  // grupo
  let y = 8;
  for (const p of v.p) {
    const r = roster.find(r => r.pid === p.id); if (!r) continue; const c = CHARS[r.char];
    const eu = p.id === NET.myPid;                       // o meu painel é maior: leva arma e munição
    const bw = (eu ? 190 : 118) * s, bh = (eu ? 36 : 24) * s;
    ctx.fillStyle = eu ? 'rgba(80,60,10,.78)' : 'rgba(15,20,60,.7)'; ctx.fillRect(padL, y, bw, bh);
    ctx.strokeStyle = eu ? '#ffe066' : '#8a9ae0'; ctx.lineWidth = 1; ctx.strokeRect(padL + .5, y + .5, bw - 1, bh - 1);
    const ph = 20 * s, pw = ph * 36 / 24;
    ctx.drawImage(SHEETS[c.key], 0, 0, 36, 24, padL + 2, y + 2, pw, ph);
    txt(r.name, padL + pw + 6, y + 9 * s, 6 * s, p.dead ? '#888' : '#fff');
    if (eu && p.buff) txt('RAJADA!', padL + bw - 5 * s, y + 9 * s, 5.5 * s, '#ffd040', 'right');
    const hx = padL + pw + 6, hw = bw - pw - 12;
    ctx.fillStyle = '#000'; ctx.fillRect(hx, y + 13 * s, hw, 6 * s);
    if (p.dead) txt('MORTO', hx + 2, y + 19 * s, 5 * s, '#f55');
    else if (p.downed) { ctx.fillStyle = '#a02020'; ctx.fillRect(hx, y + 13 * s, hw * p.downT / 25, 6 * s); txt('CAÍDO ' + p.downT + 's', hx + 2, y + 19 * s, 5 * s, '#fff'); }
    else { ctx.fillStyle = p.hp / p.maxHp > .5 ? '#40d040' : p.hp / p.maxHp > .25 ? '#e0c030' : '#e03030'; ctx.fillRect(hx, y + 13 * s, hw * p.hp / p.maxHp, 6 * s); }
    // minha arma da vez + munição + itens, logo abaixo da barra de vida
    if (eu) {
      const wd = WEAPONS[c.weapons[p.w]];
      const vazio = wd.type === 'gun' && p.mag === 0 && p.rlp <= 0;
      const mun = wd.type === 'melee' ? '∞' : p.rlp > 0 ? '↻ ' + p.rlp + '%' : p.mag + '/' + (p.res < 0 ? '∞' : p.res);
      const nome = (wd.type === 'melee' ? '🗡 ' : '🔫 ') + wd.name;
      txt(nome, padL + 5 * s, y + 30 * s, 6 * s, '#ffe066');
      txt(mun, padL + 5 * s + (nome.length + 1) * 6 * s, y + 30 * s, 6 * s,
        vazio ? (Math.floor(now * 3) % 2 ? '#ff5050' : '#fff') : p.rlp > 0 ? '#9fe' : '#fff');
      txt('💊' + p.med + ' 💣' + p.gren, padL + bw - 5 * s, y + 30 * s, 6 * s, '#fff', 'right');
    }
    y += bh + 3;
  }
  // abates + minimapa
  const mmw = MW * 1.6 * s, mmh = MH * 1.6 * s, mmx = W - mmw - 12 - (isTouch ? 40 * s : 0), mmy = 8;
  ctx.globalAlpha = .85; ctx.drawImage(miniC, mmx, mmy, mmw, mmh); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(mmx, mmy, mmw, mmh);
  const ms = mmw / (MW * T);
  ctx.fillStyle = '#ff3030'; for (const z of v.z) ctx.fillRect(mmx + z.x * ms - 1, mmy + z.y * ms - 1, z.type >= 2 ? 3 : 2, z.type >= 2 ? 3 : 2);
  for (const k of v.i) { ctx.fillStyle = '#80ff80'; ctx.fillRect(mmx + k.x * ms - 1, mmy + k.y * ms - 1, 2, 2); }
  for (const p of v.p) { if (p.dead) continue; ctx.fillStyle = p.id === NET.myPid ? '#ffff40' : p.downed ? '#ff8080' : '#40c0ff'; ctx.fillRect(mmx + p.x * ms - 2, mmy + p.y * ms - 2, 4, 4); }
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.strokeRect(mmx + CAM.x * ms, mmy + CAM.y * ms, canvas.width / Z * ms, canvas.height / Z * ms);
  txt('☠ ' + v.k, mmx + mmw, mmy + mmh + 13 * s, 8 * s, '#fff', 'right');
  txt('🧟 ' + v.z.length, mmx, mmy + mmh + 13 * s, 8 * s, '#f88', 'left');
  // chefe
  const boss = v.z.find(z => z.type === 3);
  if (boss) { const bw = Math.min(300, W * .4); box(W / 2 - bw / 2, 52 * s, bw, 22 * s); txt('ABOMINAÇÃO', W / 2, 52 * s + 10 * s, 6 * s, '#f66', 'center'); ctx.fillStyle = '#000'; ctx.fillRect(W / 2 - bw / 2 + 8, 52 * s + 13 * s, bw - 16, 5 * s); ctx.fillStyle = '#e02020'; ctx.fillRect(W / 2 - bw / 2 + 8, 52 * s + 13 * s, (bw - 16) * boss.hp / 100, 5 * s); }
  // indicadores de aliados fora da tela
  if (me) for (const p of v.p) {
    if (p.id === me.id || p.dead) continue;
    const sp = worldToScreen(p.x, p.y);
    if (sp.x > 0 && sp.y > 0 && sp.x < W && sp.y < H) continue;
    const cx = W / 2, cy = H / 2, a = Math.atan2(sp.y - cy, sp.x - cx);
    const ex = clamp(cx + Math.cos(a) * W, 24, W - 24), ey = clamp(cy + Math.sin(a) * H, 60, H - 24);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = p.downed ? (Math.floor(now * 4) % 2 ? '#ff4040' : '#fff') : '#40c0ff';
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill(); ctx.restore();
  }
  // anúncio
  if (ANN.length) { const a = ANN[0]; ctx.globalAlpha = clamp(a.t * 2, 0, 1); txt(a.txt, W / 2, H * .3, clamp(W / a.txt.length * .9, 7, 14 * s), a.col, 'center'); ctx.globalAlpha = 1; }
  // estado do jogador
  if (me) {
    const r = roster.find(r => r.pid === me.id), c = CHARS[r.char];
    // a arma e a munição ficam no painel de cima, junto da vida
    if (me.downed) {
      ctx.fillStyle = 'rgba(80,0,0,.35)'; ctx.fillRect(0, 0, W, H);
      txt('VOCÊ CAIU!', W / 2, H * .45, 16 * s, '#ff5050', 'center');
      txt(me.rev > 0 ? 'Sendo revivido... ' + me.rev + '%' : 'Espere um aliado chegar perto  ' + me.downT + 's', W / 2, H * .45 + 22 * s, 7 * s, '#fff', 'center');
    } else if (me.dead) {
      txt('VOCÊ MORREU — assistindo o time', W / 2, H * .45, 8 * s, '#ff8080', 'center');
    }
    // controles touch
    if (isTouch && !me.dead) drawTouch(me, c);
    else if (!isTouch && !me.dead) txt('WASD andar • Mouse mirar/atirar • Q troca • R recarga • H cura • G granada • Espaço habilidade (' + (me.abT > 0 ? me.abT + 's' : 'PRONTA') + ')', W / 2, H - 52 * s, 5.5 * s, 'rgba(255,255,255,.7)', 'center');
  }
  if (paused) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H); txt('PAUSADO', W / 2, H / 2, 18, '#ffe066', 'center'); txt('toque em ⏸ ou ESC para continuar', W / 2, H / 2 + 24, 7, '#fff', 'center'); }
  if (isTouch) { const b = BTN.find(b => b.id === 'pause'); ctx.globalAlpha = .7; ctx.fillStyle = 'rgba(20,30,80,.8)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1; ctx.font = `${b.r}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(NET.role === 'solo' ? '⏸' : '☰', b.x, b.y + 1); ctx.textBaseline = 'alphabetic'; }
}
function drawTouch(me, c) {
  const s = BTN.scale;
  // analógico de movimento
  if (TOUCH.move) {
    const m = TOUCH.move, R = 55 * s;
    ctx.globalAlpha = .45; ctx.fillStyle = '#0a1040'; ctx.beginPath(); ctx.arc(m.ox, m.oy, R, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = .8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(m.x, m.y, R * .42, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = .25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(110 * s, H - 100 * s, 55 * s, 0, 7); ctx.stroke(); ctx.globalAlpha = .4; txt('MOVER', 110 * s, H - 97 * s, 7 * s, '#fff', 'center', false); ctx.globalAlpha = 1;
  }
  for (const b of BTN) {
    if (b.id === 'pause') continue;
    if (b.id === 'aim') {
      ctx.globalAlpha = .4; ctx.fillStyle = '#300a0a'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,80,80,.7)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(b.x, b.y, b.r * .6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      let kx = b.x, ky = b.y;
      if (TOUCH.aim) { const dx = TOUCH.aim.x - b.x, dy = TOUCH.aim.y - b.y, l = Math.hypot(dx, dy), m = Math.min(l, b.r); kx = b.x + dx / (l || 1) * m; ky = b.y + dy / (l || 1) * m; }
      ctx.globalAlpha = .85; ctx.fillStyle = TOUCH.aim && INP.fire ? '#ff5050' : '#fff'; ctx.beginPath(); ctx.arc(kx, ky, b.r * .38, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.font = `${b.r * .35}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎯', kx, ky + 1); ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha = .6; txt('MIRAR E ATIRAR', b.x, b.y + b.r + 11 * s, 6 * s, '#fff', 'center'); ctx.globalAlpha = 1;
      continue;
    }
    const pressed = b.pressT > 0;
    let dis = false, cnt = null, cdTxt = null;
    if (b.id === 'med') { cnt = me.med; dis = me.med <= 0; }
    if (b.id === 'gren') { cnt = me.gren; dis = me.gren <= 0; }
    if (b.id === 'ab') { dis = me.abT > 0; if (dis) cdTxt = me.abT + ''; }
    ctx.globalAlpha = dis ? .35 : .75;
    ctx.fillStyle = pressed ? '#ffe066' : b.id === 'ab' ? '#7a5a10' : '#1a2a7a';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (pressed ? .92 : 1), 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = dis ? .5 : 1;
    ctx.font = `${b.r * .8}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(b.icon, b.x, b.y + 1); ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
    if (cdTxt) txt(cdTxt, b.x, b.y + 4 * s, 10 * s, '#fff', 'center');
    if (cnt !== null) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(b.x + b.r * .7, b.y - b.r * .7, 8 * s, 0, 7); ctx.fill(); txt(String(cnt), b.x + b.r * .7, b.y - b.r * .7 + 3.5 * s, 7 * s, '#fff', 'center', false); }
    if (b.label) { ctx.globalAlpha = .7; txt(b.label, b.x, b.y + b.r + 9 * s, 5 * s, '#fff', 'center'); ctx.globalAlpha = 1; }
  }
}

/* ===================== LOOP ===================== */
let lastT = performance.now(), acc = 0, netAcc = 0, endPending = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  sndCount = 0;
  animCards(now);
  if (mode !== 'game') { drawMenuBg(now / 1000, dt); return; }
  let me = VIEW ? VIEW.p.find(p => p.id === NET.myPid) : null;
  gatherInput(me);
  if (NET.role !== 'client') {
    const p = S.players.find(p => p.id === NET.myPid);
    if (p && !p.bot) p.input = Object.assign({}, INP);
    if (!paused) {
      acc += dt; let n = 0;
      while (acc >= STEP && n < 6) { stepSim(STEP); acc -= STEP; n++; }
      if (n >= 6) acc = 0;
    }
    if (NET.role === 'host') {
      netAcc += dt;
      if (netAcc >= .05) { netAcc = 0; const sn = makeSnap(); sn.fx = S.fxN; S.fxN = []; broadcast(sn); }
      for (const c of NET.conns) if (c.lastSeen && now - c.lastSeen > 6000) { try { c.close(); } catch (e) { } hostDrop(c); }
    } else S.fxN.length = 0;
    VIEW = decodeSnap(makeSnap());
    const fxs = S.fxL; S.fxL = []; for (const e of fxs) handleFx(e);
  } else {
    netAcc += dt;
    if (netAcc >= 1 / 30 && NET.conn && NET.conn.open) { netAcc = 0; try { NET.conn.send({ t: 'in', i: INP }); } catch (e) { } }
    VIEW = interpView();
    const ls = NET.snaps[NET.snaps.length - 1];
    if (ls && now - ls.at > 8000 && !endShown) leaveToMenu('Conexão com o host perdida.');
  }
  if (!paused) updFx(dt);
  render(VIEW, dt);
  if (VIEW) musicTick(dt, clamp(VIEW.tm / GAME_TIME, 0, 1));
  if (VIEW && (VIEW.st === 'win' || VIEW.st === 'lose') && !endShown) {
    if (!endPending) endPending = now;
    if (now - endPending > 2500) { endPending = 0; showEnd(VIEW.st === 'win'); }
  }
}
// fundo animado do menu
let menuZ = [];
function drawMenuBg(t, dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#16220f'; ctx.fillRect(0, 0, W, H);
  const ts = 32 * clamp(H / 400, 1, 2);
  for (let y = 0; y < H / ts + 1; y++) for (let x = 0; x < W / ts + 1; x++) { ctx.fillStyle = (x * 7 + y * 13) % 5 === 0 ? '#2a3e1e' : (x + y) % 2 ? '#22341a' : '#1e2e16'; ctx.fillRect(x * ts, y * ts, ts, ts); }
  if (menuZ.length < 14) menuZ.push({ x: rnd(-50, 0), y: rnd(H * .3, H), v: rnd(15, 35), s: Math.random() * 5 | 0, ty: Math.random() * 3 | 0 });
  const sc = clamp(H / 400, 1, 2) * 1.2;
  menuZ.sort((a, b) => a.y - b.y);
  for (const z of menuZ) {
    z.x += z.v * dt; if (z.x > W + 50) { z.x = -40; z.y = rnd(H * .3, H); }
    const sh = z.ty === 1 ? ZSHEETS[1][0] : ZSHEETS[0][z.s];
    const f = [1, 0, 2, 0][Math.floor(t * 4 + z.y) % 4];
    ctx.drawImage(sh, f * 36, 2 * 40, 36, 40, z.x - 18 * sc, z.y - 28 * sc, 36 * sc, 40 * sc);
  }
  ctx.fillStyle = 'rgba(10,0,30,.45)'; ctx.fillRect(0, 0, W, H);
}

/* ===================== BOTÕES DOS MENUS ===================== */
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };

/* ---------- toque nos menus ----------
   Em alguns celulares (e principalmente quando o jogo é aberto como app na tela inicial)
   o navegador não transforma o toque em "click", e os botões ficavam mudos.
   Aqui o botão responde ao dedo (pointerup em cima dele, sem ter arrastado) e também
   ao click normal do mouse — com uma trava pra não disparar duas vezes. */
function tap(el, fn) {
  if (!el) return;
  let pid = null, sx = 0, sy = 0, ultimo = -1e9;
  const dispara = e => {
    if (el.disabled) return;
    ultimo = performance.now();
    fn(e);
  };
  el.addEventListener('pointerdown', e => { pid = e.pointerId; sx = e.clientX; sy = e.clientY; }, { passive: true });
  el.addEventListener('pointerup', e => {
    if (pid !== e.pointerId) return;
    pid = null;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 16) return; // foi rolagem, não toque
    dispara(e);
  });
  el.addEventListener('pointercancel', () => { pid = null; }, { passive: true });
  el.addEventListener('click', e => {
    if (performance.now() - ultimo < 700) return; // o pointerup já tratou
    dispara(e);
  });
}

function initUI() {
  try {
    const n = localStorage.getItem('zq_name'); if (n) $('name').value = n;
    const c = localStorage.getItem('zq_char'); if (c !== null) selChar = clamp(+c || 0, 0, CHARS.length - 1);
    const b = localStorage.getItem('zq_bots'); if (b !== null) NET.bots = clamp(+b | 0, 0, 4);
    muted = localStorage.getItem('zq_sound') === '0';
    OPT.vib = localStorage.getItem('zq_vib') !== '0';
  } catch (e) { }

  // ---- abas ----
  for (const b of document.querySelectorAll('#tabbar .tb')) tap(b, () => openTab(b.dataset.tab));

  // ---- nome ----
  $('name').addEventListener('change', () => { save('zq_name', myName()); renderSoloBots(); });
  $('name').addEventListener('input', () => { if ($('lobby').classList.contains('on')) renderLobby(); });

  // ---- aba Solo ----
  renderSoloBots();
  tap($('bSolo'), () => {
    audioInit(); stopQuick(); netReset();
    NET.role = 'solo'; NET.myPid = 1; save('zq_name', myName());
    showLobby();
  });

  // ---- aba Online ----
  tap($('bQuick'), quickMatch);
  tap($('bHost'), () => { audioInit(); stopQuick(); hostCreate(false); });
  tap($('bJoin'), () => { audioInit(); stopQuick(); clientJoin($('joinCode').value); });
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') { audioInit(); stopQuick(); clientJoin($('joinCode').value); } });

  // ---- aba Opções ----
  renderOpts();
  tap($('bFull'), goFull);
  tap($('bHelp'), () => { helpFrom = 'menu'; show('help'); });
  tap($('bHelp2'), () => { helpFrom = 'menu'; show('help'); });
  tap($('bHelpBack'), () => show(helpFrom));

  // ---- menu de pausa ----
  tap($('bResume'), closePause);
  tap($('bPauseFull'), goFull);
  tap($('bPauseHelp'), () => { helpFrom = 'pause'; show('help'); });
  tap($('bQuit'), () => {
    if (!quitArmed) {
      quitArmed = true;
      $('bQuit').textContent = '⚠ Sair mesmo? Toque de novo';
      $('pauseStatus').textContent = NET.role === 'host' && NET.lobby.length > 1
        ? 'Isso encerra a partida pros outros também.'
        : 'Você perde esta partida.';
      return;
    }
    paused = false;
    sairTelaCheia();
    leaveToMenu();
  });
  $('aboutBox').innerHTML = `Zumbi Quest · versão ${VERSION}<br>5 waves em 5 minutos, até 5 jogadores.<br>Aberto em: ${location.host || 'arquivo local'}<br>Controles: toque (celular) ou teclado + mouse (PC).<br>Atalho: M liga/desliga o som.`;

  // ---- lobby e fim de partida ----
  tap($('bStart'), () => {
    save('zq_char', selChar); save('zq_name', myName()); save('zq_bots', NET.bots);
    if (NET.role === 'solo') NET.lobby = [];
    goFull(); startHostGame();
  });
  tap($('bBack'), () => { stopQuick(); netReset(); show('menu'); });
  tap($('bAgain'), () => { startHostGame(); });
  tap($('bMenu'), () => { sairTelaCheia(); leaveToMenu(); });

  buildCards();
  buildCodex();
  srvUI();
}
const VERSION = '1.4';

function openTab(id) {
  for (const p of document.querySelectorAll('.panel')) p.classList.toggle('on', p.id === id);
  for (const b of document.querySelectorAll('#tabbar .tb')) b.classList.toggle('on', b.dataset.tab === id);
  $('menuStatus').textContent = '';
  if (id === 'pChars') drawCodexSprites();
}

/* ---------- aba Solo: quantos bots ---------- */
function renderSoloBots() {
  const bt = $('soloBots'); if (!bt) return;
  bt.innerHTML = '';
  const lab = ['Nenhum', '1', '2', '3', '4'];
  for (let i = 0; i <= 4; i++) {
    const b = document.createElement('button');
    b.className = 'btn small' + (NET.bots === i ? ' on' : '');
    b.textContent = lab[i];
    tap(b, () => { NET.bots = i; save('zq_bots', i); renderSoloBots(); });
    bt.appendChild(b);
  }
  $('soloTeam').innerHTML = NET.bots === 0
    ? `Time: só <b style="color:#ffe066">${myName()}</b> (1/5) — modo difícil!`
    : `Time: <b style="color:#ffe066">${myName()}</b> + ${NET.bots} bot(s) = ${NET.bots + 1}/5${NET.bots === 4 ? ' (time completo)' : ''}`;
}

/* ---------- aba Opções ---------- */
function renderOpts() {
  const mk = (box, on, onLab, offLab, cb) => {
    const el = $(box); if (!el) return; el.innerHTML = '';
    [[true, onLab], [false, offLab]].forEach(([v, t]) => {
      const b = document.createElement('button');
      b.className = 'btn small' + (on === v ? ' on' : '');
      b.textContent = t;
      tap(b, () => { cb(v); renderOpts(); });
      el.appendChild(b);
    });
  };
  const som = v => { muted = !v; save('zq_sound', v ? '1' : '0'); if (v) audioInit(); };
  const vib = v => { OPT.vib = v; save('zq_vib', v ? '1' : '0'); if (v && navigator.vibrate) try { navigator.vibrate(20); } catch (_) { } };
  // os mesmos controles aparecem na aba Opções e no menu de pausa
  for (const [bs, bv] of [['optSound', 'optVib'], ['pauseSound', 'pauseVib']]) {
    mk(bs, !muted, '🔊 Ligado', '🔇 Desligado', som);
    mk(bv, OPT.vib, '📳 Ligada', '✖ Desligada', vib);
  }
}

/* ---------- status do servidor ---------- */
function srvUI() {
  const el = $('srvStatus'); if (!el) return;
  if (RELAY) {
    el.innerHTML = `✅ Servidor do jogo conectado<br>Endereço: ${location.host}<br>Salas abertas agora: ${SRV && SRV.rooms != null ? SRV.rooms : 0}<br>Partida rápida e salas funcionam no 4G.`;
  } else {
    el.innerHTML = `⚠ Sem o servidor do jogo (aberto como arquivo ou pelo GitHub Pages).<br>O multiplayer usa conexão direta (PeerJS), que às vezes falha no 4G, e a partida rápida não funciona.<br>Rode <b>start.bat</b> (Windows) ou <b>start.sh</b> (Linux) e abra pelo endereço que aparecer.`;
  }
  const q = $('bQuick');
  if (q) { q.disabled = !RELAY; q.textContent = RELAY ? '⚡ PARTIDA RÁPIDA' : '⚡ PARTIDA RÁPIDA (precisa do servidor)'; }
}

/* ---------- aba Personagens: fichas dos heróis, inimigos, armas e waves ---------- */
const codexCanvas = [];
function firstWaveOf(type) {
  if (type === 3) return WAVE_COUNT;
  for (let i = 0; i < WAVES.length; i++) if ((WAVES[i].w[type] || 0) > 0) return i + 1;
  return WAVE_COUNT;
}
function buildCodex() {
  codexCanvas.length = 0;
  const bar = (n, v, red) => `<div class="stat"><span>${n}</span><div class="bar${red ? ' red' : ''}"><i style="width:${clamp(v, 0, 1) * 100}%"></i></div></div>`;
  const pic = (kind, i, tag) => {
    const id = 'cx' + kind + i;
    codexCanvas.push({ id, kind, i });
    return `<div class="pic"><canvas id="${id}" width="54" height="60"></canvas><div class="tag">${tag}</div></div>`;
  };

  // heróis
  $('codexHeroes').innerHTML = CHARS.map((c, i) => `
    <div class="fich">
      ${pic('H', i, c.role)}
      <div class="inf">
        <h3>${c.name} <em>— ${c.role}</em></h3>
        ❤ Vida ${c.hp} · 👟 Velocidade ${c.spd} · 🛡 Armadura ${Math.round(c.armor * 100)}%<br>
        ⚔ Armas: ${c.weapons.map(w => WEAPONS[w].name).join(' + ')}<br>
        💊 Kits: ${c.med} · 💣 Granadas: ${c.gren}<br>
        ⭐ <b style="color:#ffe066">${c.ability}</b> (recarga ${c.abCd}s): ${c.abDesc}<br>
        🎯 ${c.spec}
        ${bar('Vida', c.stats[0])}${bar('Velocidade', c.stats[1])}${bar('Dano', c.stats[2])}
      </div>
    </div>`).join('');

  // inimigos
  $('codexZombies').innerHTML = ZTYPES.map((z, i) => {
    const boss = i === 3, wv = firstWaveOf(i);
    return `
    <div class="fich${boss ? ' boss' : ''}">
      ${pic('Z', i, boss ? 'CHEFÃO' : 'inimigo')}
      <div class="inf">
        <h3>${boss ? '☠ ' : ''}${z.name}</h3>
        ❤ Vida ${z.hp} · 👟 Velocidade ${z.spd} · 💥 Dano ${z.dmg} · 📏 Tamanho ${z.scale}x<br>
        🌊 Aparece a partir da <b>wave ${wv}</b>${boss ? ' (uma só, no final)' : ''}<br>
        ${i === 0 ? 'O zumbi comum: devagar, mas vem em grande quantidade.' : ''}
        ${i === 1 ? 'Corre atrás de você. Pouca vida: morre rápido, mas chega perto.' : ''}
        ${i === 2 ? 'Lento e pesado. Aguenta muito tiro e bate muito forte.' : ''}
        ${boss ? 'Gigante com mais de 3000 de vida. Use granadas, torreta e o time inteiro.' : ''}
        ${bar('Vida', Math.min(1, z.hp / 400), true)}${bar('Velocidade', z.spd / 100, true)}${bar('Dano', z.dmg / 36, true)}
      </div>
    </div>`;
  }).join('');

  // armas
  $('codexWeapons').innerHTML = Object.keys(WEAPONS).map(k => {
    const w = WEAPONS[k], gun = w.type === 'gun';
    const extra = [w.pellets ? w.pellets + ' bolinhas por tiro' : '', w.pierce ? 'atravessa ' + w.pierce : '', w.kb ? 'empurra' : ''].filter(Boolean).join(' · ');
    const quem = CHARS.filter(c => c.weapons.includes(k)).map(c => c.name).join(', ');
    return `<div class="fich"><div class="inf">
      <h3>${gun ? '🔫' : '🗡'} ${w.name} <em>— ${gun ? 'tiro' : 'corpo a corpo'}</em></h3>
      💥 Dano ${w.dmg} · ⏱ ${(1 / w.cd).toFixed(1)} golpes/s${gun ? ` · 🎯 Alcance ${w.range}` : ` · 🎯 Alcance ${w.range}`}<br>
      ${gun ? `🔁 Pente ${w.mag} · Reserva ${w.reserve === Infinity ? '∞' : w.reserve} · Recarga ${w.reload}s<br>` : ''}
      ${extra ? extra + '<br>' : ''}👤 Usada por: ${quem || '—'}
    </div></div>`;
  }).join('');

  // waves
  $('codexWaves').innerHTML = WAVES.map((w, i) => {
    const a = i * WAVE_TIME, b = (i + 1) * WAVE_TIME;
    const tipos = w.w.map((p, t) => p > 0 ? ZTYPES[t].name + ' ' + Math.round(p * 100) + '%' : '').filter(Boolean).join(' · ');
    return `<div class="wv w${i + 1}"><b>W${i + 1}</b><div>
      ${fmtTime(a)} → ${fmtTime(b)} · <b>${w.name}</b><br>
      ${w.desc}<br>
      🧟 ${tipos}<br>
      🌊 Entram ${w.burst} de uma vez no começo da wave · depois 1 a cada ${w.interval.toFixed(1)}s<br>
      ❤ Zumbis com ${Math.round(w.hpm * 100)}% de vida${w.boss ? '<br>☠ <b style="color:#ff8080">A Abominação entra nesta wave</b>' : ''}
    </div></div>`;
  }).join('');

  drawCodexSprites();
}
function drawCodexSprites() {
  for (const c of codexCanvas) {
    const cv = $(c.id); if (!cv) continue;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const sheet = c.kind === 'H' ? SHEETS[CHARS[c.i].key] : (ZSHEETS[c.i] && ZSHEETS[c.i][0]);
    if (!sheet) continue;
    g.drawImage(sheet, 0, 0, 36, 40, 0, 0, 54, 60);
  }
}
let helpFrom = 'menu';
function sairTelaCheia() {
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { }); } catch (e) { }
}
function goFull() {
  const el = document.documentElement;
  try { if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } catch (e) { }
}

/* ===================== INÍCIO ===================== */
resize();
buildSprites();
initUI();
requestAnimationFrame(frame);
window.__ZQ = { get S() { return S; }, NET, INP, get VIEW() { return VIEW; }, CHARS, stepSim, STEP, TOUCH };
