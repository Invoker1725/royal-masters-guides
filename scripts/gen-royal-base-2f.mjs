// Genera data/maps/royal-base-2f.json: 35 salas (7 columnas x 5 filas) unidas por pasillos.
// El patrón de puertas se leyó del mapa original de Royal Base 2F y es regular:
//  - Pasillos horizontales (salas vecinas de la misma fila): filas 0, 2 y 4 unen la puerta S con la N de la
//    sala siguiente; filas 1 y 3 unen la N con la S de la sala siguiente.
//  - Pasillos verticales (misma columna): entre filas r y r+1 usan las puertas W si r es par, E si es impar.
//  - Azul = anillo exterior (fila 0, fila 4, columna 0 y columna 6). Gris = interior.
// Uso: node scripts/gen-royal-base-2f.mjs
import fs from 'node:fs';

const COLS = [18, 48, 78, 108, 138, 168, 198];
const ROWS = [108, 148, 187, 226, 265];

const salas = [];
for (let r = 0; r < ROWS.length; r++) {
  for (let c = 0; c < COLS.length; c++) {
    salas.push({ c, r, x: COLS[c], y: ROWS[r], rol: 'sala' });
  }
}
const sala = (c, r) => salas.find((s) => s.c === c && s.r === r);

// Salas especiales y salidas (la flecha que sale del mapa en cada esquina).
Object.assign(sala(3, 0), { rol: 'inicio' });
Object.assign(sala(3, 2), { rol: 'jefe' });
Object.assign(sala(0, 0), { rol: 'salida', color: 'verde', salida: 'N' });
Object.assign(sala(6, 0), { rol: 'salida', color: 'roja', salida: 'E' });
Object.assign(sala(0, 4), { rol: 'salida', color: 'azul', salida: 'W' });
Object.assign(sala(6, 4), { rol: 'salida', color: 'amarilla', salida: 'S' });

const enlaces = [];
for (let r = 0; r < ROWS.length; r++) {
  for (let c = 0; c < COLS.length - 1; c++) {
    const [da, db] = r % 2 === 0 ? ['S', 'N'] : ['N', 'S'];
    enlaces.push({ a: [c, r, da], b: [c + 1, r, db], azul: r === 0 || r === ROWS.length - 1 });
  }
}
for (let c = 0; c < COLS.length; c++) {
  for (let r = 0; r < ROWS.length - 1; r++) {
    const d = r % 2 === 0 ? 'W' : 'E';
    enlaces.push({ a: [c, r, d], b: [c, r + 1, d], azul: c === 0 || c === COLS.length - 1 });
  }
}

const out = {
  id: 'royal-base-2f',
  tipo: 'salas',
  columnas: COLS,
  filas: ROWS,
  // Márgenes de media sala para aceptar coordenadas algo fuera de las salas de los bordes.
  limites: { x: [COLS[0] - 15, COLS.at(-1) + 15], y: [ROWS[0] - 20, ROWS.at(-1) + 20] },
  salas,
  enlaces,
};

const fmt = (a) => '[\n' + a.map((x) => ' ' + JSON.stringify(x)).join(',\n') + '\n]';
const head = JSON.stringify({ id: out.id, tipo: out.tipo, columnas: out.columnas, filas: out.filas, limites: out.limites }, null, 1).replace(/\n\s*\}\s*$/, '');
fs.writeFileSync('data/maps/royal-base-2f.json', `${head},\n"salas": ${fmt(salas)},\n"enlaces": ${fmt(enlaces)}\n}\n`);
console.log(`salas: ${salas.length}, pasillos: ${enlaces.length} (azules ${enlaces.filter((e) => e.azul).length})`);
