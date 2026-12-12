import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
import { parseRoom } from '../lib/boss.mjs';

const env = { ORIGINS: 'https://ok.test', WEBHOOK_URL: 'https://hook.test/x' };
const post = (sala, { origin = 'https://ok.test', ip = '1' } = {}) =>
  worker.fetch(new Request('https://w.test', { method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': ip }, body: JSON.stringify({ sala }) }), env);

test('worker: solo publica salas del mapa, desde la web y sin repetir seguido', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push(JSON.parse(init.body));
    return new Response(null, { status: 204 });
  });
  assert.equal((await post('18,187')).status, 204);
  assert.equal((await post('18,187')).status, 429);
  assert.equal((await post('99,99', { ip: '2' })).status, 400);
  assert.equal((await post('@everyone', { ip: '3' })).status, 400);
  assert.equal((await post('18,187', { origin: 'https://otro.test', ip: '4' })).status, 403);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].allowed_mentions, { parse: [] });
  assert.equal(parseRoom(sent[0].content, ['18,187']), '18,187', 'boss.mjs debe poder leer el mensaje');
});
