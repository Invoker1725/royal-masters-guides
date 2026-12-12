import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseMap, replaceMaps, mapHtml, mapText } from '../lib/maps.mjs';
import { toMessages } from '../lib/markdown.mjs';

// PNG mínimo: firma + IHDR con ancho y alto (suficiente para leer el tamaño).
function fakePng(w, h) {
  const b = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.write('IHDR', 12);
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
}

const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maps-'));
fs.mkdirSync(path.join(publicDir, 'img'));
fs.writeFileSync(path.join(publicDir, 'img', 'm.png'), fakePng(960, 1282));
const opts = { publicDir };

const yamlMap = (puntos = '') => `imagen: /img/m.png
titulo: Piso 1
calibracion: [[10, 25, 160, 160], [410, 625, 800, 1120]]
${puntos}`;

test('conversión de posición de juego a porcentaje (esquinas del mapa)', () => {
  const m = parseMap(yamlMap('puntos:\n  - { pos: [10, 25], texto: A }\n  - { pos: [410, 625], texto: B }'), opts);
  assert.equal(m.points[0].left, 16.67);
  assert.equal(m.points[0].top, 12.48);
  assert.equal(m.points[1].left, 83.33);
  assert.equal(m.points[1].top, 87.36);
});

test('sin calibración: puntos en píxeles de la imagen, sin coordenadas en leyenda ni en Discord', () => {
  const y = 'imagen: /img/m.png\ntitulo: Arena\npuntos:\n  - { px: [480, 641], texto: Meta }';
  const m = parseMap(y, opts);
  assert.equal(m.points[0].left, 50);
  assert.equal(m.points[0].top, 50);
  assert.equal(m.points[0].x, undefined);
  const html = mapHtml(m);
  assert.ok(html.includes('<li>Meta</li>'));
  assert.ok(!html.includes('undefined'));
  assert.equal(mapText(m, { siteUrl: 'https://x.test' }), '**Arena**\n[[img:https://x.test/img/m.png]]\n1. Meta');
});

test('sin calibración: `pos` falla con mensaje claro, y `px` fuera de la imagen también', () => {
  assert.throws(() => parseMap('imagen: /img/m.png\npuntos:\n  - { pos: [1, 2], texto: A }', opts), /sin `calibracion`|no tiene `calibracion`/);
  assert.throws(() => parseMap('imagen: /img/m.png\npuntos:\n  - { px: [961, 10], texto: A }', opts), /fuera de la imagen/);
  assert.throws(() => parseMap('imagen: /img/m.png\npuntos:\n  - { texto: A }', opts), /px/);
});

test('imagen no PNG: pide ancho y alto', () => {
  fs.writeFileSync(path.join(publicDir, 'img', 'x.webp'), Buffer.from('RIFF0000WEBP'));
  assert.throws(() => parseMap('imagen: /img/x.webp', opts), /ancho/);
  const m = parseMap('imagen: /img/x.webp\nancho: 100\nalto: 50\npuntos:\n  - { px: [50, 25], texto: C }', opts);
  assert.deepEqual([m.points[0].left, m.points[0].top], [50, 50]);
});

test('imagen inexistente falla', () => {
  assert.throws(() => parseMap(yamlMap().replace('/img/m.png', '/img/no.png'), opts), /no existe/);
});

test('punto fuera de la imagen falla', () => {
  assert.throws(() => parseMap(yamlMap('puntos:\n  - { pos: [5000, 25], texto: X }'), opts), /fuera de la imagen/);
});

test('calibración degenerada falla', () => {
  assert.throws(
    () => parseMap(yamlMap().replace('[410, 625, 800, 1120]', '[10, 625, 800, 1120]'), opts),
    /x distinta/,
  );
});

test('punto sin texto falla', () => {
  assert.throws(() => parseMap(yamlMap('puntos:\n  - { pos: [10, 25] }'), opts), /texto/);
});

test('HTML: un punto numerado y una entrada de leyenda por punto, con escape', () => {
  const m = parseMap(yamlMap('puntos:\n  - { pos: [10, 25], texto: "<b>Jefe</b>" }\n  - { pos: [60, 25], texto: Cofre }\n  - { pos: [110, 25], texto: Llave }'), opts);
  const html = mapHtml(m, '/site');
  assert.equal((html.match(/class="dot"/g) || []).length, 3);
  assert.equal((html.match(/<li>/g) || []).length, 3);
  assert.ok(html.includes('src="/site/img/m.png"'));
  assert.ok(html.includes('&lt;b&gt;Jefe&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Jefe</b>'));
});

test('Discord: el mensaje lista los puntos y no contiene el YAML', () => {
  const md = 'Texto previo\n\n```mapa\n' + yamlMap('puntos:\n  - { pos: [10, 25], texto: Jefe }\n  - { pos: [60, 25], texto: Cofre }') + '\n```\n\nTexto final';
  const out = toMessages(md, { title: 'G', updated: '2026-01-01', link: 'https://x/g/', siteUrl: 'https://x.test/site', publicDir }).map((m) => (m.image ? `${m.content}\n${m.image}` : m)).join('\n');
  assert.ok(out.includes('1. Jefe (10, 25)'));
  assert.ok(out.includes('2. Cofre (60, 25)'));
  assert.ok(out.includes('https://x.test/site/img/m.png'));
  assert.ok(!out.includes('calibracion'));
  assert.ok(out.includes('Texto previo') && out.includes('Texto final'));
});

test('replaceMaps ignora texto sin bloques y mapText sin puntos solo da el enlace', () => {
  assert.equal(replaceMaps('hola', () => 'x', opts), 'hola');
  const m = parseMap(yamlMap(), opts);
  assert.equal(mapText(m, { siteUrl: 'https://x.test' }), '**Piso 1**\n[[img:https://x.test/img/m.png]]');
});
