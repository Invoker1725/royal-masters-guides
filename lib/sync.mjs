import crypto from 'node:crypto';
import { toMessages } from './markdown.mjs';
import { DiscordError } from './discord.mjs';

export const LANG_CATEGORY = { es: 'Español', en: 'English', pt: 'Português' };

const bit = (n) => 1n << BigInt(n);
// Todos pierden escritura, hilos y reacciones nuevas; el bot la recupera con su propio overwrite.
const DENY = String(bit(11) | bit(35) | bit(36) | bit(38));
const BOT_ALLOW = String(bit(10) | bit(11) | bit(13) | bit(14) | bit(16));

const SUGGEST = String(bit(6) | bit(11)); // reaccionar y escribir

export const emptyState = () => ({ version: 1, categories: {}, channels: {}, guides: {} });

const hash = (messages) => crypto.createHash('sha256').update(JSON.stringify(messages)).digest('hex');

const isNotFound = (e) => e instanceof DiscordError && (e.status === 404 || e.status === 10008);

async function ensureStructure({ api, guildId, config, guides, state, log }) {
  const me = await api.me();
  const existing = await api.guildChannels(guildId);
  const byId = new Map(existing.map((c) => [c.id, c]));

  const ensureCategory = async (stateKey, name) => {
    let id = state.categories[stateKey];
    if (!id || !byId.has(id)) {
      id = existing.find((c) => c.type === 4 && c.name.toLowerCase() === name.toLowerCase())?.id;
      if (!id) {
        const created = await api.createChannel(guildId, { name, type: 4 });
        byId.set(created.id, created);
        id = created.id;
        log(`creada categoría de canales ${name}`);
      }
    }
    state.categories[stateKey] = id;
    return id;
  };
  const ensureChannel = async (key, parent, name, topic, everyone = { allow: '0', deny: DENY }) => {
    let id = state.channels[key];
    if (!id || !byId.has(id)) {
      id = existing.find((c) => c.type === 0 && c.parent_id === parent && c.name === name)?.id;
      if (!id) {
        const created = await api.createChannel(guildId, {
          name,
          type: 0,
          parent_id: parent,
          topic,
          permission_overwrites: [
            { id: guildId, type: 0, ...everyone },
            { id: me.id, type: 1, allow: BOT_ALLOW, deny: '0' },
          ],
        });
        byId.set(created.id, created);
        id = created.id;
        log(`creado canal #${name}`);
      }
    }
    state.channels[key] = id;
    return id;
  };

  for (const lang of config.languages.supported) {
    const langId = await ensureCategory(lang, LANG_CATEGORY[lang]);
    for (const cat of config.categories) {
      if (!cat.grupo) {
        await ensureChannel(`${lang}/${cat.id}`, langId, cat.channel, cat.names[lang]);
        continue;
      }
      // Un canal por guía: solo se crean los de guías que existen, en orden de progresión.
      delete state.channels[`${lang}/${cat.id}`];
      const own = guides.filter((g) => g.lang === lang && g.category === cat.id);
      if (!own.length) continue;
      const parent = await ensureCategory(`${lang}/${cat.id}`, cat.grupo[lang]);
      for (const g of own) {
        await ensureChannel(`${lang}/${cat.id}/${g.id}`, parent, g.id, g.title);
        const s = lang === (config.languages.default ?? 'es') && cat.sugerencias?.[g.id];
        if (!s) continue;
        // Aquí el gremio sí escribe y reacciona. Las instrucciones se publican una sola vez.
        const key = `sugerencias/${g.id}`;
        const before = state.channels[key];
        const id = await ensureChannel(key, parent, s.canal, s.mensaje, { allow: SUGGEST, deny: '0' });
        if (id !== before) await api.postMessage(id, s.mensaje);
      }
    }
  }
}

async function deleteAll(api, channelId, ids) {
  for (const id of ids) {
    try {
      await api.deleteMessage(channelId, id);
    } catch (e) {
      if (!isNotFound(e)) throw e;
    }
  }
}

async function postAll(api, channelId, messages) {
  const ids = [];
  for (const m of messages) ids.push((await api.postMessage(channelId, m)).id);
  return ids;
}

async function syncGuide({ api, key, channelId, messages, state, log }) {
  const h = hash(messages);
  const entry = state.guides[key];

  if (!entry || entry.channelId !== channelId) {
    if (entry) await deleteAll(api, entry.channelId, entry.messageIds).catch(() => {});
    const ids = await postAll(api, channelId, messages);
    state.guides[key] = { channelId, messageIds: ids, hash: h };
    log(`publicada ${key} (${ids.length} mensajes)`);
    return 'created';
  }
  if (entry.hash === h) return 'unchanged';

  const ids = [...entry.messageIds];
  try {
    for (let i = 0; i < messages.length; i++) {
      if (i < ids.length) await api.editMessage(channelId, ids[i], messages[i]);
      else ids.push((await api.postMessage(channelId, messages[i])).id);
    }
    await deleteAll(api, channelId, ids.splice(messages.length));
    state.guides[key] = { channelId, messageIds: ids, hash: h };
    log(`actualizada ${key}`);
    return 'updated';
  } catch (e) {
    if (!isNotFound(e)) throw e;
    // Alguien borró un mensaje a mano: se rehace la guía completa.
    await deleteAll(api, channelId, entry.messageIds);
    const fresh = await postAll(api, channelId, messages);
    state.guides[key] = { channelId, messageIds: fresh, hash: h };
    log(`recreada ${key} (mensaje borrado a mano)`);
    return 'recreated';
  }
}

/**
 * Refleja las guías en Discord. `saveState` se llama tras cada guía para que un fallo
 * a mitad no pierda lo ya publicado.
 */
export async function runSync({ api, guildId, config, guides, state, siteUrl, saveState, log = console.log }) {
  const stats = { created: 0, updated: 0, recreated: 0, unchanged: 0, removed: 0 };
  const wanted = new Set();
  const siteBase = siteUrl.replace(/\/+$/, '');

  // Orden de publicación = orden de progresión (importa en la primera publicación).
  const ordered = [...guides].sort(
    (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title),
  );
  await ensureStructure({ api, guildId, config, guides: ordered, state, log });
  saveState(state);

  for (const g of ordered) {
    const key = `${g.lang}/${g.category}/${g.id}`;
    wanted.add(key);
    const channelId = state.channels[key] ?? state.channels[`${g.lang}/${g.category}`];
    const messages = toMessages(g.body, {
      title: g.title,
      updated: g.updated,
      link: `${siteBase}/${g.lang}/${g.category}/${g.id}/`,
      siteUrl: siteBase,
    });
    const result = await syncGuide({ api, key, channelId, messages, state, log });
    stats[result]++;
    saveState(state);
  }

  for (const key of Object.keys(state.guides)) {
    if (wanted.has(key)) continue;
    const entry = state.guides[key];
    await deleteAll(api, entry.channelId, entry.messageIds);
    delete state.guides[key];
    stats.removed++;
    log(`eliminada ${key}`);
    saveState(state);
  }
  return stats;
}
