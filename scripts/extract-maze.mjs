// Extrae la estructura de un mapa de laberinto (nodos, aristas y ruta) de una imagen en el estilo
// de "Royal Base Pt 1". Uso: node scripts/extract-maze.mjs <imagen.png> <salida.json>
// Es una herramienta de una sola vez: el resultado se revisa a mano antes de usarlo.
import fs from 'node:fs';
import sharp from 'sharp';

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('uso: node scripts/extract-maze.mjs <imagen.png> <salida.json>');
  process.exit(1);
}

// Calibración de la imagen (coordenadas de juego a píxeles), ver specs de guide-maps.
const CAL = { x0: 10, y0: 25, px0: 160, py0: 160, scale: 1.6 };
const STEP = 25;
const XS = Array.from({ length: 17 }, (_, i) => 10 + STEP * i); // 10..410
const YS = Array.from({ length: 25 }, (_, j) => 25 + STEP * j); // 25..625
const CENTER = [210, 325];

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const ch = info.channels;
const px = (x, y) => {
  const i = (Math.round(y) * W + Math.round(x)) * ch;
  return [data[i], data[i + 1], data[i + 2]];
};
const toPx = (x, y) => [CAL.px0 + (x - CAL.x0) * CAL.scale, CAL.py0 + (y - CAL.y0) * CAL.scale];

const isYellow = ([r, g, b]) => r > 230 && g > 190 && b < 80;
const isWhite = ([r, g, b]) => r > 235 && g > 235 && b > 235;
const isDark = ([r, g, b]) => r < 110 && g < 110 && b < 110;
const isBg = ([r, g, b]) => Math.abs(r - 200) < 8 && Math.abs(g - 200) < 8 && Math.abs(b - 200) < 8;
// Rojizo incluso aclarado por la marca de agua translúcida (que mezcla el rojo con blanco).
const isRed = ([r, g, b]) => r > 120 && r - g > 55 && r - b > 55;
const isGreyLine = ([r, g, b]) => Math.abs(r - g) < 14 && Math.abs(g - b) < 14 && r > 110 && r < 175;

function zoneOf(x, y) {
  if (x < CENTER[0] && y < CENTER[1]) return 'lord-knightmon';
  if (x < CENTER[0]) return 'dynasmon';
  if (y > CENTER[1]) return 'alphamon';
  return 'omegamon';
}

/** Clasifica el nodo en (x, y) de juego: null si no hay nodo. */
function classifyNode(x, y) {
  const [cx, cy] = toPx(x, y);
  if (cx < 14 || cy < 14 || cx > W - 14 || cy > H - 14) return null;
  // 16 ángulos a dos radios: las aristas rojas llegan en diagonal y tapan algunas muestras.
  const counts = { yellow: 0, white: 0, red: 0, dark: 0, bg: 0, other: 0 };
  for (const r of [7, 10]) {
    for (let a = 0; a < 360; a += 22.5) {
      const c = px(cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180));
      if (isYellow(c)) counts.yellow++;
      else if (isWhite(c)) counts.white++;
      else if (isRed(c)) counts.red++;
      else if (isDark(c)) counts.dark++;
      else if (isBg(c)) counts.bg++;
      else counts.other++;
    }
  }
  if (counts.bg >= 16) return null; // sin círculo: no hay nodo
  if (counts.yellow >= 5) return 'especial';
  if (counts.white + counts.red >= 12) return 'ruta';
  if (counts.dark >= 8) return 'sin-salida';
  return null;
}

const nodes = new Map();
const key = (x, y) => `${x},${y}`;
// Los nodos viven en una malla en diamante: solo (i + j) par, y solo dentro de los 4 cuadrantes
// (columnas 10..185 y 235..410, filas 25..300 y 350..625). El hueco central solo tiene el nodo del centro.
const inQuadrant = (x, y) => (x <= 185 || x >= 235) && (y <= 300 || y >= 350);
for (const y of YS) {
  for (const x of XS) {
    if (!inQuadrant(x, y) || ((x - 10) / STEP + (y - 25) / STEP) % 2 !== 0) continue;
    const kind = classifyNode(x, y);
    if (kind) nodes.set(key(x, y), { x, y, kind, zone: zoneOf(x, y) });
  }
}
// Nodo central (celeste), siempre presente entre las cuatro zonas.
nodes.set(key(...CENTER), { x: CENTER[0], y: CENTER[1], kind: 'centro', zone: 'centro' });

// Aristas diagonales entre nodos vecinos: roja = ruta, gris = camino sin salida.
const edges = [];
for (const n of nodes.values()) {
  for (const [dx, dy] of [[STEP, STEP], [STEP, -STEP]]) {
    const m = nodes.get(key(n.x + dx, n.y + dy));
    if (!m) continue;
    const [ax, ay] = toPx(n.x, n.y);
    const [bx, by] = toPx(m.x, m.y);
    const samples = [0.4, 0.5, 0.6].map((t) => px(ax + (bx - ax) * t, ay + (by - ay) * t));
    const red = samples.filter(isRed).length;
    const grey = samples.filter(isGreyLine).length;
    if (red >= 2) edges.push({ a: [n.x, n.y], b: [m.x, m.y], ruta: true, zone: n.zone === 'centro' ? m.zone : n.zone });
    else if (grey >= 2) edges.push({ a: [n.x, n.y], b: [m.x, m.y], ruta: false, zone: n.zone === 'centro' ? m.zone : n.zone });
  }
}

// Un nodo tocado por una arista de ruta es de ruta (la marca de agua puede oscurecer su anillo).
for (const e of edges) {
  if (!e.ruta) continue;
  for (const p of [e.a, e.b]) {
    const n = nodes.get(key(...p));
    if (n.kind === 'sin-salida') n.kind = 'ruta';
  }
}

const out = {
  id: 'royal-base-1f',
  limites: { x: [10, 410], y: [25, 625] },
  centro: CENTER,
  // cuadrante: nw/ne/sw/se respecto al centro; orden = orden del recorrido en el juego.
  zonas: [
    { id: 'lord-knightmon', nombre: 'Lord Knightmon', color: '#e06cc6', cuadrante: 'nw', lado: 'izq', orden: 1 },
    { id: 'dynasmon', nombre: 'Dynasmon', color: '#8d84e0', cuadrante: 'sw', lado: 'izq', orden: 2 },
    { id: 'alphamon', nombre: 'Alphamon', color: '#f0a53a', cuadrante: 'se', lado: 'der', orden: 3 },
    { id: 'omegamon', nombre: 'Omegamon', color: '#6cb8e0', cuadrante: 'ne', lado: 'der', orden: 4 },
  ],
  nodos: [...nodes.values()].map((n) => [n.x, n.y, n.kind]),
  aristas: edges.map((e) => [...e.a, ...e.b, e.ruta ? 1 : 0]),
};
// JSON legible: metadatos en líneas propias, un nodo/arista por línea.
const head = JSON.stringify({ id: out.id, limites: out.limites, centro: out.centro, zonas: out.zonas }, null, 1).replace(/\n\s*\}\s*$/, '');
const list = (a) => '[\n' + a.map((r) => ' ' + JSON.stringify(r)).join(',\n') + '\n]';
fs.writeFileSync(output, `${head},\n"nodos": ${list(out.nodos)},\n"aristas": ${list(out.aristas)}\n}\n`);

const byZone = {};
for (const n of nodes.values()) {
  byZone[n.zone] ??= { total: 0, ruta: 0, 'sin-salida': 0, especial: 0 };
  byZone[n.zone].total++;
  if (byZone[n.zone][n.kind] !== undefined) byZone[n.zone][n.kind]++;
}
console.log('nodos por zona:', JSON.stringify(byZone));
console.log(`aristas: ${edges.length} (ruta ${edges.filter((e) => e.ruta).length})`);
