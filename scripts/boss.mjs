// Lee el canal de sugerencias y escribe la sala aprobada de hoy.
// Uso: node scripts/boss.mjs <archivo de salida>. Requiere DISCORD_TOKEN.
// El canal lo crea la sincronización y queda en sync-state.json.
import fs from 'node:fs';
import { Discord } from '../lib/discord.mjs';
import { pickApproved } from '../lib/boss.mjs';

const out = process.argv[2];
if (!out) throw new Error('Uso: node scripts/boss.mjs <archivo de salida>');
const sync = JSON.parse(fs.readFileSync(new URL('../sync-state.json', import.meta.url), 'utf8'));
const channel = sync.channels['sugerencias/royal-base'];
if (!channel) {
  console.log('El canal de sugerencias todavía no existe.');
  process.exit(0);
}

const map = JSON.parse(fs.readFileSync(new URL('../data/maps/royal-base-2f.json', import.meta.url), 'utf8'));
const rooms = map.salas.map((s) => `${s.x},${s.y}`);

const api = new Discord({ token: process.env.DISCORD_TOKEN, baseUrl: process.env.DISCORD_API_BASE || undefined });
const messages = await api.request('GET', `/channels/${channel}/messages?limit=100`);
// Sin el intent "Message Content" Discord devuelve el texto vacío.
const people = messages.filter((m) => !m.author?.bot && !m.attachments?.length);
if (people.length && people.every((m) => !m.content)) {
  throw new Error('Los mensajes llegan vacíos: activa "Message Content Intent" en el portal de Discord');
}

const state = pickApproved(messages, rooms);
fs.writeFileSync(out, JSON.stringify(state) + '\n');
console.log(state);
