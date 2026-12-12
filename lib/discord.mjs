// Cliente mínimo de la API REST de Discord con reintentos y manejo de rate limits.

export class DiscordError extends Error {
  constructor(status, method, path, body) {
    super(`Discord ${method} ${path} -> ${status} ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Discord {
  constructor({ token, baseUrl = 'https://discord.com/api/v10', maxRetries = 5, minDelayMs = 250 }) {
    if (!token) throw new Error('Falta DISCORD_TOKEN');
    this.token = token;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.maxRetries = maxRetries;
    this.minDelayMs = minDelayMs;
  }

  async request(method, path, body) {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(this.baseUrl + path, {
        method,
        headers: {
          Authorization: `Bot ${this.token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'DiscordBot (https://github.com/Invoker1725/royal-masters-guides, 1.0)',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 429 && attempt < this.maxRetries) {
        const data = await res.json().catch(() => ({}));
        await sleep(Math.ceil(((data.retry_after ?? Number(res.headers.get('retry-after')) ?? 1) || 1) * 1000) + 100);
        continue;
      }
      if (res.status >= 500 && attempt < this.maxRetries) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      const text = await res.text();
      let data;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }
      if (!res.ok) throw new DiscordError(res.status, method, path, data);
      await sleep(this.minDelayMs);
      return data;
    }
  }

  me() { return this.request('GET', '/users/@me'); }
  guildChannels(guildId) { return this.request('GET', `/guilds/${guildId}/channels`); }
  createChannel(guildId, body) { return this.request('POST', `/guilds/${guildId}/channels`, body); }
  postMessage(channelId, content) {
    return this.request('POST', `/channels/${channelId}/messages`, { content, flags: 4, allowed_mentions: { parse: [] } });
  }
  editMessage(channelId, id, content) {
    return this.request('PATCH', `/channels/${channelId}/messages/${id}`, { content, flags: 4, allowed_mentions: { parse: [] } });
  }
  deleteMessage(channelId, id) { return this.request('DELETE', `/channels/${channelId}/messages/${id}`); }
}
