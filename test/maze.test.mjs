import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadMaze, parseMaze, mazeHtml, mazeSvg, mazeText, locate } from '../lib/maze.mjs';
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
  const cfg = { xmin: 10, xmax: 410, ymin: 25, ymax: 625, s: 2, ox: 64, oy: 40, nodos: data.nodos };
  const r = locate(cfg, 10, 25);
  assert.deepEqual([r.px, r.py], [64, 40]);
  assert.deepEqual(r.n, [10, 25, 'especial']);
  const r2 = locate(cfg, 32, 100);
  assert.equal(r2.px, 64 + 22 * 2);
  assert.equal(r2.py, 40 + 75 * 2);
  assert.deepEqual(r2.n.slice(0, 2), [35, 100]); // nodo más cercano a (32, 100)
  assert.equal(locate(cfg, 9, 25), null);
  assert.equal(locate(cfg, 100, 626), null);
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
  const out = toMessages(md, { title: 'G', updated: '2026-01-01', link: 'https://x.test/g/', siteUrl: 'https://x.test' }).join('\n');
  assert.ok(out.includes('**Royal Base 1F**: https://x.test/g/'));
  assert.ok(out.includes('1. Omegamon (335, 150)'));
  assert.ok(!out.includes('datos:') && !out.includes('<svg'));
  assert.ok(out.includes('Antes') && out.includes('Después'));
  assert.equal(mazeText(parseMaze({ datos: 'royal-base-1f' }), { link: 'L' }), '**Mapa**: L');
});
