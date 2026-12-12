import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadMaze, parseMaze, mazeHtml, mazeSvg, mazeText, locate, buildCfg } from '../lib/maze.mjs';
import { toMessages } from '../lib/markdown.mjs';

const data = loadMaze('royal-base-1f');

test('datos de Royal Base 1F: estructura esperada', () => {
  const count = (k) => data.nodos.filter((n) => n[2] === k).length;
  assert.equal(data.nodos.length, 192);
  assert.equal(count('especial'), 4);
  assert.equal(count('centro'), 1);
  assert.equal(data.zonas.length, 4);
  // Cuadrantes: Lord Knightmon 47 nodos, las otras tres 48.
  const inQ = (q) => data.nodos.filter(([x, y]) => (x < 210 ? 'w' : x > 210 ? 'e' : '-') + (y < 325 ? 'n' : y > 325 ? 's' : '-') === q).length;
  assert.deepEqual([inQ('wn'), inQ('en'), inQ('ws'), inQ('es')], [47, 48, 48, 48]);
});

test('la ruta es un único árbol que une los 4 nodos especiales en el centro', () => {
  const route = data.aristas.filter((e) => e[4] === 1);
  const adj = new Map();
  for (const [x1, y1, x2, y2] of route) {
    const a = `${x1},${y1}`;
    const b = `${x2},${y2}`;
    (adj.get(a) ?? adj.set(a, []).get(a)).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)).push(a);
  }
  assert.equal(route.length, adj.size - 1, 'un árbol tiene nodos-1 aristas');
  const start = [...adj.keys()][0];
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) for (const v of adj.get(stack.pop())) if (!seen.has(v)) (seen.add(v), stack.push(v));
  assert.equal(seen.size, adj.size, 'conectado');
  const leaves = [...adj].filter(([, v]) => v.length === 1).map(([k]) => k).sort();
  const specials = data.nodos.filter((n) => n[2] === 'especial').map((n) => `${n[0]},${n[1]}`).sort();
  assert.deepEqual(leaves, specials);
  assert.equal(adj.get('210,325').length, 4);
});

test('locate: posición exacta en el SVG y nodo más cercano', () => {
  const cfg = buildCfg(parseMaze({ datos: 'royal-base-1f' }));
  const r = locate(cfg, 10, 25);
  assert.deepEqual([r.px, r.py], [72, 44]);
  assert.deepEqual(r.n, [10, 25, 'especial']);
  const r2 = locate(cfg, 32, 100);
  assert.equal(r2.px, 72 + 22 * 2);
  assert.equal(r2.py, 44 + 75 * 2);
  assert.deepEqual(r2.n.slice(0, 2), [35, 100]); // nodo más cercano a (32, 100)
  assert.equal(locate(cfg, 9, 25), null);
  assert.equal(locate(cfg, 100, 626), null);
});

test('Royal Base 2F: 35 salas, 58 pasillos (20 azules), puertas sin repetir y 4 salidas en las esquinas', () => {
  const f2 = loadMaze('royal-base-2f');
  assert.equal(f2.tipo, 'salas');
  assert.equal(f2.salas.length, 35);
  assert.equal(f2.enlaces.length, 58);
  assert.equal(f2.enlaces.filter((e) => e.azul).length, 20);
  const doors = f2.enlaces.flatMap((e) => [e.a, e.b]).map(([c, r, s]) => `${c},${r},${s}`);
  assert.equal(new Set(doors).size, doors.length, 'cada puerta se usa una sola vez');
  assert.deepEqual(
    f2.salas.filter((s) => s.salida).map((s) => [s.x, s.y, s.salida]),
    [[18, 108, 'N'], [198, 108, 'E'], [18, 265, 'W'], [198, 265, 'S']],
  );
  assert.deepEqual(f2.salas.filter((s) => s.rol === 'inicio').map((s) => [s.x, s.y]), [[108, 108]]);
  assert.deepEqual(f2.salas.filter((s) => s.rol === 'jefe').map((s) => [s.x, s.y]), [[108, 187]]);
  // Conectividad: se puede llegar a cualquier sala desde el inicio.
  const adj = new Map();
  for (const e of f2.enlaces) {
    const a = `${e.a[0]},${e.a[1]}`;
    const b = `${e.b[0]},${e.b[1]}`;
    (adj.get(a) ?? adj.set(a, []).get(a)).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)).push(a);
  }
  const seen = new Set(['3,0']);
  const st = ['3,0'];
  while (st.length) for (const v of adj.get(st.pop())) if (!seen.has(v)) (seen.add(v), st.push(v));
  assert.equal(seen.size, 35);
});

test('locate en salas: ajusta a la sala y avisa si está fuera', () => {
  const cfg = buildCfg(parseMaze({ datos: 'royal-base-2f' }));
  const exact = locate(cfg, 108, 187);
  assert.deepEqual(exact.n, [108, 187, 'jefe']);
  assert.deepEqual([exact.px, exact.py], [44 + 24 + 3 * 92, 44 + 24 + 2 * 92]);
  const near = locate(cfg, 110, 185);
  assert.deepEqual(near.n, [108, 187, 'jefe']);
  assert.deepEqual([near.px, near.py], [exact.px, exact.py], 'se ajusta al centro de la sala');
  assert.equal(locate(cfg, 0, 0), null);
  assert.equal(locate(cfg, 300, 187), null);
  assert.equal(cfg.t.nearest, 'Sala');
});

test('SVG de salas: 35 salas, 58 pasillos con flechas y 4 salidas', () => {
  const svg = mazeSvg(parseMaze({ datos: 'royal-base-2f', puntos: [{ pos: [48, 108], texto: 'x' }] }));
  assert.equal((svg.match(/<path d="M/g) || []).length, 35);
  assert.equal((svg.match(/<polyline/g) || []).length, 58);
  assert.equal((svg.match(/>108,108</g) || []).length, 1);
  assert.ok(svg.includes('START') && svg.includes('BOSS'));
  assert.equal((svg.match(/class="mz-pt"/g) || []).length, 1);
});

test('parseMaze: errores claros', () => {
  assert.throws(() => parseMaze({ datos: 'no-existe' }), /no existe el mapa/);
  assert.throws(() => parseMaze({}), /falta `datos`/);
  assert.throws(() => parseMaze({ datos: 'royal-base-1f', puntos: [{ pos: [5, 5], texto: 'x' }] }), /fuera del mapa/);
  assert.throws(() => parseMaze({ datos: 'royal-base-1f', puntos: [{ pos: [10, 25] }] }), /texto/);
});

test('SVG: un círculo por nodo, un punto por entrada y marcador oculto del jugador', () => {
  const m = parseMaze({ datos: 'royal-base-1f', titulo: 'T', puntos: [{ pos: [335, 150], texto: 'Omegamon <x>' }, { pos: [60, 525], texto: 'Dynasmon' }] });
  const svg = mazeSvg(m);
  assert.equal((svg.match(/<circle/g) || []).length, 192 + 2 + 2); // nodos + puntos + marcador (2 círculos)
  assert.equal((svg.match(/class="mz-pt"/g) || []).length, 2);
  assert.ok(svg.includes('class="mz-me" style="display:none"'));
  assert.ok(svg.includes('Omegamon &lt;x&gt;'));
  assert.ok(!svg.includes('Omegamon <x>'));
});

test('HTML: localizador con textos por idioma, sin líneas en blanco (para no romper Markdown)', () => {
  const m = parseMaze({ datos: 'royal-base-1f', puntos: [{ pos: [335, 150], texto: 'Jefe' }] });
  for (const [lang, hint] of [['es', 'Escribe tus coordenadas'], ['en', 'Type your in-game coordinates'], ['pt', 'Digite suas coordenadas']]) {
    const html = mazeHtml(m, { lang });
    assert.ok(html.includes(hint), lang);
    assert.ok(!/\n\s*\n/.test(html), 'sin líneas en blanco');
    assert.ok(html.includes('class="mz-x"') && html.includes('class="mz-y"'));
    assert.ok(html.includes('<script>') && html.includes('function locate'));
  }
  assert.equal((mazeHtml(m).match(/<li>/g) || []).length, 1);
});

test('Discord: lista de puntos y enlace, sin YAML ni SVG', () => {
  const md = 'Antes\n\n```laberinto\ndatos: royal-base-1f\ntitulo: Royal Base 1F\npuntos:\n  - { pos: [335, 150], texto: Omegamon }\n```\n\nDespués';
  const out = toMessages(md, { title: 'G', updated: '2026-01-01', link: 'https://x.test/g/', siteUrl: 'https://x.test' }).map((m) => (m.image ? `${m.content}\n${m.image}` : m)).join('\n');
  assert.ok(out.includes('**Royal Base 1F**\nhttps://x.test/img/maps/royal-base-1f.png'));
  assert.ok(out.includes('1. Omegamon (335, 150)'));
  assert.ok(!out.includes('datos:') && !out.includes('<svg'));
  assert.ok(out.includes('Antes') && out.includes('Después'));
  assert.equal(mazeText(parseMaze({ datos: 'royal-base-1f' }), { siteUrl: 'S', link: 'L' }), '**Mapa**\n[[img:S/img/maps/royal-base-1f.png]]\n[📍 Localizador en la web](<L>)');
});
