import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoom, pickApproved } from '../lib/boss.mjs';

const rooms = ['18,187', '108,187'];
const msg = (content, timestamp, approved = true) => ({ content, timestamp, reactions: approved ? [{ emoji: { name: '✅' }, count: 1 }] : [] });

test('parseRoom solo acepta salas del mapa', () => {
  assert.equal(parseRoom('está en 18, 187', rooms), '18,187');
  assert.equal(parseRoom('108 187', rooms), '108,187');
  assert.equal(parseRoom('99,99', rooms), null);
  assert.equal(parseRoom('nada', rooms), null);
});

test('pickApproved toma la última aprobada del día UTC', () => {
  const now = new Date('2026-12-12T15:00:00Z');
  const messages = [
    msg('108,187', '2026-12-12T14:00:00Z', false),
    msg('18,187', '2026-12-12T10:00:00Z'),
    msg('108,187', '2026-12-12T01:00:00Z'),
  ];
  assert.deepEqual(pickApproved(messages, rooms, now), { fecha: '2026-12-12', sala: '18,187' });
  assert.deepEqual(pickApproved([msg('18,187', '2026-12-11T23:59:00Z')], rooms, now), { fecha: '2026-12-12', sala: null });
});
