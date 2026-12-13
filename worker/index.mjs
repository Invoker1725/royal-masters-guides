// Cloudflare Worker de la sala de Craniummon.
//  POST: publica en el canal de sugerencias la sala elegida en la web.
//  GET: devuelve la sala confirmada hoy con ✅ en ese canal.
// WEBHOOK_URL y DISCORD_TOKEN son secretos del Worker (`wrangler secret put`), nunca van en el repo.
import map from '../data/maps/royal-base-2f.json' with { type: 'json' };
import { APPROVE, pickApproved, utcDay } from '../lib/boss.mjs';

const ROOMS = new Set(map.salas.map((s) => `${s.x},${s.y}`));
const WAIT_MS = 30_000;
// Freno por IP. Vive en memoria de cada instancia: reduce repeticiones, no es un límite estricto.
const last = new Map();
// Respuesta de Discord en memoria, para no consultarlo en cada visita.
const CACHE_MS = 30_000;
let cache = null;

async function readState(env) {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS && cache.state.fecha === utcDay(now)) return cache.state;
  const res = await fetch(`https://discord.com/api/v10/channels/${env.CHANNEL_ID}/messages?limit=100`, {
    headers: {
      Authorization: `Bot ${env.DISCORD_TOKEN}`,
      'User-Agent': 'DiscordBot (https://github.com/Invoker1725/royal-masters-guides, 1.0)',
    },
  });
  if (!res.ok) {
    // Si Discord falla o limita, sirve lo último leído hoy.
    if (cache?.state.fecha === utcDay(now)) return cache.state;
    return null;
  }
  const messages = await res.json();
  // Conteos para diagnosticar (`?diag`): sin textos ni nombres.
  const diag = {
    mensajes: messages.length,
    conTexto: messages.filter((m) => m.content).length,
    conCheck: messages.filter((m) => m.reactions?.some((r) => r.emoji.name === APPROVE)).length,
  };
  cache = { at: now, diag, state: pickApproved(messages, [...ROOMS], new Date(now)) };
  return cache.state;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = String(env.ORIGINS).split(',').includes(origin);
    const headers = {
      'Access-Control-Allow-Origin': allowed ? origin : 'null',
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const reply = (status) => new Response(null, { status, headers });

    if (request.method === 'OPTIONS') return reply(204);
    if (request.method === 'GET') {
      const state = await readState(env);
      const body = new URL(request.url).searchParams.has('diag') ? { ...state, ...cache?.diag } : state;
      return state ? Response.json(body, { headers: { ...headers, 'Cache-Control': 'no-store' } }) : reply(502);
    }
    if (request.method !== 'POST') return reply(405);
    if (!allowed) return reply(403);

    const { sala } = await request.json().catch(() => ({}));
    if (!ROOMS.has(sala)) return reply(400);

    const ip = request.headers.get('CF-Connecting-IP') ?? '';
    const now = Date.now();
    if (now - (last.get(ip) ?? -WAIT_MS) < WAIT_MS) return reply(429);
    last.set(ip, now);

    const res = await fetch(env.WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: `**${sala}** sugerida desde la web para Craniummon. Reacciona con ✅ para confirmarla.`,
        allowed_mentions: { parse: [] },
      }),
    });
    return reply(res.ok ? 204 : 502);
  },
};
