// Lee el canal de sugerencias y escribe la sala aprobada de hoy.
// Uso: node scripts/boss.mjs <archivo de salida>. Requiere DISCORD_TOKEN y BOSS_CHANNEL_ID.
import fs from 'node:fs';
import { Discord } from '../lib/discord.mjs';
import { pickApproved } from '../lib/boss.mjs';

const out = process.argv[2];
const channel = process.env.BOSS_CHANNEL_ID;
if (!out || !channel) throw new Error('Uso: BOSS_CHANNEL_ID=<id> node scripts/boss.mjs <archivo de salida>');

const map = JSON.parse(fs.readFileSync(new URL('../data/maps/royal-base-2f.json', import.meta.url), 'utf8'));
const rooms = map.salas.map((s) => `${s.x},${s.y}`);

const api = new Discord({ token: process.env.DISCORD_TOKEN, baseUrl: process.env.DISCORD_API_BASE || undefined });
const messages = await api.request('GET', `/channels/${channel}/messages?limit=100`);
// Sin el intent "Message Content" Discord devuelve el texto vacío.
if (messages.length && messages.every((m) => !m.content)) {
  throw new Error('Los mensajes llegan vacíos: activa "Message Content Intent" en el portal de Discord');
}

const state = pickApproved(messages, rooms);
fs.writeFileSync(out, JSON.stringify(state) + '\n');
console.log(state);
