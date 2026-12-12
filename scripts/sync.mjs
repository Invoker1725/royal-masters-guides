// Uso: node scripts/sync.mjs [--dry-run]
// Variables: DISCORD_TOKEN (obligatoria salvo --dry-run), DISCORD_GUILD_ID, SITE_URL + BASE_PATH.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { loadGuides, loadConfig } from '../lib/guides.mjs';
import { Discord } from '../lib/discord.mjs';
import { runSync, emptyState } from '../lib/sync.mjs';
import { toMessages } from '../lib/markdown.mjs';

const dryRun = process.argv.includes('--dry-run');
const statePath = path.join(process.cwd(), 'sync-state.json');
const raw = yaml.load(fs.readFileSync(path.join(process.cwd(), 'categories.yaml'), 'utf8'));

const guildId = process.env.DISCORD_GUILD_ID || String(raw.discord?.guildId || '');
const siteUrl =
  process.env.SITE_URL && process.env.BASE_PATH !== undefined
    ? process.env.SITE_URL.replace(/\/+$/, '') + process.env.BASE_PATH.replace(/\/+$/, '')
    : String(raw.discord?.siteUrl || '');

const fail = (msg) => {
  console.error(`error: ${msg}`);
  process.exit(1);
};

if (!guildId) fail('falta DISCORD_GUILD_ID (o discord.guildId en categories.yaml)');
if (!siteUrl) fail('falta la URL del sitio (SITE_URL + BASE_PATH, o discord.siteUrl en categories.yaml)');

const { guides, errors } = loadGuides();
if (errors.length) fail(`el contenido no es válido:\n${errors.join('\n')}`);

const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : emptyState();
const saveState = (s) => fs.writeFileSync(statePath, JSON.stringify(s, null, 2) + '\n');

if (dryRun) {
  for (const g of guides) {
    const n = toMessages(g.body, { title: g.title, updated: g.updated, link: `${siteUrl}/${g.lang}/${g.category}/${g.id}/`, siteUrl }).length;
    console.log(`${g.lang}/${g.category}/${g.id}: ${n} mensaje(s)${state.guides[`${g.lang}/${g.category}/${g.id}`] ? '' : ' (nueva)'}`);
  }
  console.log(`dry-run: ${guides.length} guías, sin llamadas a Discord`);
  process.exit(0);
}

if (!process.env.DISCORD_TOKEN) fail('falta DISCORD_TOKEN. No se hizo ninguna petición a Discord.');

const api = new Discord({ token: process.env.DISCORD_TOKEN, baseUrl: process.env.DISCORD_API_BASE || undefined });
const stats = await runSync({ api, guildId, config: loadConfig(), guides, state, siteUrl, saveState });
console.log('resultado:', JSON.stringify(stats));
