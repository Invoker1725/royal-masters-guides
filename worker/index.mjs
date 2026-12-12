// Cloudflare Worker: recibe la sala sugerida desde la web y la publica en el canal de sugerencias.
// La URL del webhook es un secreto del Worker (`wrangler secret put WEBHOOK_URL`), nunca va en el repo.
import map from '../data/maps/royal-base-2f.json' with { type: 'json' };

const ROOMS = new Set(map.salas.map((s) => `${s.x},${s.y}`));
const WAIT_MS = 30_000;
// Freno por IP. Vive en memoria de cada instancia: reduce repeticiones, no es un límite estricto.
const last = new Map();

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = String(env.ORIGINS).split(',').includes(origin);
    const headers = {
      'Access-Control-Allow-Origin': allowed ? origin : 'null',
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const reply = (status) => new Response(null, { status, headers });

    if (request.method === 'OPTIONS') return reply(204);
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
