import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Discord } from '../lib/discord.mjs';
import { runSync, emptyState } from '../lib/sync.mjs';
import { toMessages } from '../lib/markdown.mjs';

const GUILD = '111';
const config = {
  languages: { supported: ['es', 'en'] },
  categories: [{ id: 'dungeons', channel: 'dungeons', names: { es: 'Dungeons', en: 'Dungeons' } }],
};

/** Discord simulado en memoria. */
function mockDiscord({ rateLimitFirstPost = false } = {}) {
  let n = 1000;
  const channels = [];
  const messages = new Map(); // id -> {channelId, content}
  const calls = [];
  let limited = false;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const url = req.url;
      calls.push(`${req.method} ${url}`);
      const send = (code, obj) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(obj === undefined ? '' : JSON.stringify(obj));
      };
      let m;
      if (req.method === 'GET' && url === '/users/@me') return send(200, { id: 'bot1' });
      if (req.method === 'GET' && url === `/guilds/${GUILD}/channels`) return send(200, channels);
      if (req.method === 'POST' && url === `/guilds/${GUILD}/channels`) {
        const c = { id: String(++n), ...body };
        channels.push(c);
        return send(200, c);
      }
      if ((m = url.match(/^\/channels\/(\d+)\/messages$/)) && req.method === 'POST') {
        if (rateLimitFirstPost && !limited) {
          limited = true;
          return send(429, { retry_after: 0.01 });
        }
        const id = String(++n);
        messages.set(id, { channelId: m[1], content: body.content });
        return send(200, { id });
      }
      if ((m = url.match(/^\/channels\/(\d+)\/messages\/(\d+)$/))) {
        const msg = messages.get(m[2]);
        if (!msg) return send(404, { code: 10008, message: 'Unknown Message' });
        if (req.method === 'PATCH') {
          msg.content = body.content;
          return send(200, { id: m[2] });
        }
        if (req.method === 'DELETE') {
          messages.delete(m[2]);
          return send(204);
        }
      }
      send(500, { message: 'ruta no simulada ' + url });
    });
  });
  return new Promise((resolve) =>
    server.listen(0, () => resolve({ server, channels, messages, calls, port: server.address().port })),
  );
}

const guide = (over = {}) => ({
  id: 'g1', category: 'dungeons', lang: 'es', title: 'Guía 1', updated: '2026-12-12', body: 'Hola', ...over,
});

async function setup(opts) {
  const mock = await mockDiscord(opts);
  const api = new Discord({ token: 't', baseUrl: `http://localhost:${mock.port}`, minDelayMs: 0 });
  const state = emptyState();
  const run = (guides) =>
    runSync({ api, guildId: GUILD, config, guides, state, siteUrl: 'https://x.test/site', saveState: () => {}, log: () => {} });
  return { mock, state, run, close: () => mock.server.close() };
}
const msgCalls = (calls) => calls.filter((c) => /\/messages/.test(c));

test('primera sync: crea categorías por idioma, canales de solo lectura y publica', async () => {
  const { mock, run, close } = await setup();
  const stats = await run([guide(), guide({ lang: 'en', title: 'Guide 1' })]);
  assert.equal(stats.created, 2);
  assert.equal(mock.channels.filter((c) => c.type === 4).length, 2);
  const text = mock.channels.filter((c) => c.type === 0);
  assert.equal(text.length, 2);
  assert.ok(text[0].permission_overwrites.some((o) => o.id === GUILD && BigInt(o.deny) & (1n << 11n)));
  assert.ok(text[0].permission_overwrites.some((o) => o.id === 'bot1' && BigInt(o.allow) & (1n << 11n)));
  assert.equal(mock.messages.size, 2);
  close();
});

test('sin cambios: no llama a la API de mensajes', async () => {
  const { mock, run, close } = await setup();
  await run([guide()]);
  mock.calls.length = 0;
  const stats = await run([guide()]);
  assert.equal(stats.unchanged, 1);
  assert.deepEqual(msgCalls(mock.calls), []);
  close();
});

test('guía modificada: edita el mensaje existente, no duplica', async () => {
  const { mock, run, close } = await setup();
  await run([guide()]);
  const before = mock.messages.size;
  const stats = await run([guide({ body: 'Texto nuevo' })]);
  assert.equal(stats.updated, 1);
  assert.equal(mock.messages.size, before);
  assert.ok([...mock.messages.values()].some((m) => m.content.includes('Texto nuevo')));
  close();
});

test('guía larga: varios mensajes de máximo 2000 caracteres, y se recorta al acortarla', async () => {
  const { mock, state, run, close } = await setup();
  const long = Array.from({ length: 60 }, (_, i) => `Párrafo ${i} ${'x'.repeat(100)}`).join('\n\n');
  await run([guide({ body: long })]);
  const msgs = [...mock.messages.values()];
  assert.ok(msgs.length > 1);
  assert.ok(msgs.every((m) => m.content.length <= 2000));
  await run([guide({ body: 'corta' })]);
  assert.equal(mock.messages.size, 1);
  assert.equal(state.guides['es/dungeons/g1'].messageIds.length, 1);
  close();
});

test('guía retirada: borra sus mensajes y su entrada', async () => {
  const { mock, state, run, close } = await setup();
  await run([guide()]);
  const stats = await run([]);
  assert.equal(stats.removed, 1);
  assert.equal(mock.messages.size, 0);
  assert.deepEqual(state.guides, {});
  close();
});

test('mensaje borrado a mano (404): se recrea', async () => {
  const { mock, state, run, close } = await setup();
  await run([guide()]);
  mock.messages.delete(state.guides['es/dungeons/g1'].messageIds[0]);
  const stats = await run([guide({ body: 'cambio' })]);
  assert.equal(stats.recreated, 1);
  assert.equal(mock.messages.size, 1);
  close();
});

test('rate limit 429: reintenta y termina', async () => {
  const { mock, run, close } = await setup({ rateLimitFirstPost: true });
  await run([guide()]);
  assert.equal(mock.messages.size, 1);
  close();
});

test('reejecutar adopta canales existentes y no los duplica', async () => {
  const { mock, state, run, close } = await setup();
  await run([guide()]);
  const n = mock.channels.length;
  state.categories = {};
  state.channels = {};
  await run([guide()]);
  assert.equal(mock.channels.length, n);
  close();
});

test('primera publicación respeta `order` y no el alfabético', async () => {
  const { mock, run, close } = await setup();
  await run([
    guide({ id: 'a', title: 'A última', order: 3 }),
    guide({ id: 'b', title: 'B primera', order: 1 }),
    guide({ id: 'c', title: 'C segunda', order: 2 }),
    guide({ id: 'd', title: 'D sin order' }),
  ]);
  const titles = [...mock.messages.values()].map((m) => m.content.split('\n')[0]);
  assert.deepEqual(titles, ['# B primera', '# C segunda', '# A última', '# D sin order']);
  close();
});

test('markdown: tabla en bloque de código, imagen a URL, heading 4 a negrita, bloque de código largo partido', () => {
  const md = '#### Sub\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n![mapa](img/m.png)\n\n```\n' + 'linea\n'.repeat(500) + '```';
  const out = toMessages(md, { title: 'T', updated: '2026-01-01', link: 'https://x/y/', siteUrl: 'https://x.test/site' });
  const all = out.map((m) => m.content ?? m).join('\n');
  assert.ok(all.includes('**Sub**'));
  assert.ok(all.includes('```\n| a | b |'));
  assert.deepEqual(out.filter((m) => m.image).map((m) => m.image), ['https://x.test/site/img/m.png']);
  const texts = out.map((m) => m.content ?? m);
  assert.ok(texts.every((m) => m.length <= 2000));
  for (const m of texts) assert.equal((m.match(/```/g) || []).length % 2, 0, 'fences balanceadas');
});

test('categoría con `grupo`: un canal por guía, y mueve lo publicado en el canal común', async () => {
  const { mock, state, run, close } = await setup();
  await run([guide()]);
  const old = state.guides['es/dungeons/g1'].channelId;
  const api = new Discord({ token: 't', baseUrl: `http://localhost:${mock.port}`, minDelayMs: 0 });
  const grouped = { ...config, categories: [{ ...config.categories[0], grupo: { es: 'DG', en: 'DG EN' } }] };
  await runSync({ api, guildId: GUILD, config: grouped, guides: [guide()], state, siteUrl: 'https://x.test', saveState: () => {}, log: () => {} });
  const channel = mock.channels.find((c) => c.id === state.guides['es/dungeons/g1'].channelId);
  assert.notEqual(channel.id, old);
  assert.equal(channel.name, 'g1');
  assert.equal(mock.channels.find((c) => c.id === channel.parent_id).name, 'DG');
  assert.ok(!mock.channels.some((c) => c.name === 'DG EN'), 'sin guías en ese idioma no se crea la categoría');
  assert.equal(mock.messages.size, 1);
  close();
});

test('canal de sugerencias: se crea tras el de la DG, permite escribir y publica las instrucciones una vez', async () => {
  const { mock, state, close } = await setup();
  const api = new Discord({ token: 't', baseUrl: `http://localhost:${mock.port}`, minDelayMs: 0 });
  const cfg = { ...config, categories: [{ ...config.categories[0], grupo: { es: 'DG' }, sugerencias: { g1: { canal: 'sugerir', mensaje: 'Instrucciones' } } }] };
  const run = () => runSync({ api, guildId: GUILD, config: cfg, guides: [guide()], state, siteUrl: 'https://x.test', saveState: () => {}, log: () => {} });
  await run();
  await run();
  const names = mock.channels.filter((c) => c.type === 0).map((c) => c.name);
  assert.deepEqual(names, ['g1', 'sugerir']);
  const channel = mock.channels.find((c) => c.name === 'sugerir');
  assert.equal(state.channels['sugerencias/g1'], channel.id);
  assert.ok(BigInt(channel.permission_overwrites[0].allow) & (1n << 11n));
  assert.equal([...mock.messages.values()].filter((m) => m.content === 'Instrucciones').length, 1);
  close();
});

test('toMessages: la imagen local lleva la huella del archivo y cambia al reemplazarla', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'img-'));
  const url = () => toMessages('![m](img/m.png)', { title: 'T', updated: '2026-01-01', link: 'https://x/y/', siteUrl: 'https://x.test/site', publicDir: dir }).find((m) => m.image).image;
  fs.mkdirSync(path.join(dir, 'img'));
  fs.writeFileSync(path.join(dir, 'img', 'm.png'), 'uno');
  const antes = url();
  assert.match(antes, /^https:\/\/x\.test\/site\/img\/m\.png\?v=[0-9a-f]{8}$/);
  fs.writeFileSync(path.join(dir, 'img', 'm.png'), 'dos');
  assert.notEqual(url(), antes);
});
