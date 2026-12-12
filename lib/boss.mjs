// Posición diaria de un jefe que cambia de sala: se sugiere escribiendo la sala en un canal de Discord
// y se aprueba con una reacción ✅. El día del juego empieza a las 00:00 UTC.

export const APPROVE = '✅';

export const utcDay = (date) => new Date(date).toISOString().slice(0, 10);

/** Primera pareja "x,y" (o "x y") del texto que sea una sala del mapa; null si no hay. */
export function parseRoom(text, rooms) {
  for (const m of String(text).matchAll(/(?<!\d)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?!\d)/g)) {
    const room = `${Number(m[1])},${Number(m[2])}`;
    if (rooms.includes(room)) return room;
  }
  return null;
}

/** Estado a publicar: la sugerencia aprobada más reciente de hoy (UTC). */
export function pickApproved(messages, rooms, now = new Date()) {
  const fecha = utcDay(now);
  const approved = messages
    .filter((m) => utcDay(m.timestamp) === fecha)
    .filter((m) => m.reactions?.some((r) => r.emoji.name === APPROVE && r.count > 0))
    .map((m) => ({ at: Date.parse(m.timestamp), sala: parseRoom(m.content, rooms) }))
    .filter((m) => m.sala)
    .sort((a, b) => b.at - a.at);
  return { fecha, sala: approved[0]?.sala ?? null };
}
