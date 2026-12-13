// Convierte Markdown de una guía en mensajes de Discord de máximo `limit` caracteres.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { replaceMaps, mapText } from './maps.mjs';

const FENCE = /^```/;

function isHeading(t) {
  return /^#{1,3} /.test(t) && !t.includes('\n');
}

function absolutize(url, siteUrl) {
  if (/^https?:\/\//i.test(url)) return url;
  return siteUrl.replace(/\/+$/, '') + '/' + url.replace(/^(\.\/|\/)+/, '');
}

/** Ajusta Markdown a lo que Discord renderiza: sin imágenes, tablas ni headings de nivel 4+. */
export function adapt(markdown, siteUrl, opts) {
  // Los bloques ```mapa se convierten en texto antes de tratar los bloques de código.
  markdown = replaceMaps(markdown, (m) => '\n\n' + mapText(m, { siteUrl, link: opts?.link }) + '\n\n', opts);
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (FENCE.test(line.trim())) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    if (/^\s*\|/.test(line)) {
      // Bloque de tabla: Discord no las renderiza; va dentro de un bloque de código.
      const table = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) table.push(lines[i++]);
      i--;
      out.push('```', ...table, '```');
      continue;
    }
    let l = line.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt, url) => `\n[[img:${absolutize(url, siteUrl)}]]\n`);
    // Los enlaces internos (#...) solo sirven en la web: en Discord llevan a la guía.
    l = l.replace(/\[([^\]]+)\]\(#[^)]*\)/g, (_, text) => (opts?.link ? `[${text}](<${opts.link}>)` : text));
    l = l.replace(/^#{4,6}\s+(.*)$/, '**$1**');
    out.push(l);
  }
  return out.join('\n');
}

/** Divide el texto en bloques atómicos: párrafos y bloques de código completos. */
function tokenize(text) {
  const tokens = [];
  const lines = text.split('\n');
  let buf = [];
  let inFence = false;
  const flush = () => {
    const t = buf.join('\n').trim();
    if (t) tokens.push(t);
    buf = [];
  };
  for (const line of lines) {
    if (FENCE.test(line.trim())) {
      if (!inFence) flush();
      buf.push(line);
      inFence = !inFence;
      if (!inFence) flush();
      continue;
    }
    if (inFence) {
      buf.push(line);
    } else if (line.trim() === '') {
      flush();
    } else if (/^#{1,3} /.test(line)) {
      flush();
      tokens.push(line.trim());
    } else {
      buf.push(line);
    }
  }
  flush();
  return tokens;
}

function hardSplit(s, limit) {
  const parts = [];
  for (let i = 0; i < s.length; i += limit) parts.push(s.slice(i, i + limit));
  return parts;
}

/** Parte un token que excede el límite, respetando bloques de código. */
function splitLarge(token, limit) {
  const isCode = FENCE.test(token);
  let open = '';
  let body = token;
  if (isCode) {
    const first = token.split('\n')[0];
    open = first;
    body = token.split('\n').slice(1).join('\n').replace(/\n?```\s*$/, '');
  }
  const wrapOverhead = isCode ? open.length + 5 : 0; // fence abierta + \n + \n```
  const room = limit - wrapOverhead;
  const pieces = [];
  let cur = '';
  for (const line of body.split('\n')) {
    for (const seg of line.length > room ? hardSplit(line, room) : [line]) {
      const next = cur ? cur + '\n' + seg : seg;
      if (next.length > room) {
        pieces.push(cur);
        cur = seg;
      } else {
        cur = next;
      }
    }
  }
  if (cur) pieces.push(cur);
  return pieces.map((p) => (isCode ? `${open}\n${p}\n\`\`\`` : p));
}

// Línea que marca dónde va una imagen: se adjunta al mensaje que termina ahí.
const IMAGE = /^\[\[img:(.+?)\]\]$/m;

/** Agrupa los bloques en mensajes de máximo `limit` caracteres. */
function pack(tokens, limit) {
  const flat = [];
  for (const t of tokens) {
    if (t.length > limit) flat.push(...splitLarge(t, limit));
    else flat.push(t);
  }

  const messages = [];
  let cur = '';
  for (let i = 0; i < flat.length; i++) {
    const t = flat[i];
    const next = flat[i + 1];
    const joined = cur ? cur + '\n\n' + t : t;
    if (joined.length > limit) {
      messages.push(cur);
      cur = t;
    } else if (isHeading(t) && next !== undefined && joined.length + 2 + next.length > limit && cur) {
      // Un título no debe quedar solo al final de un mensaje.
      messages.push(cur);
      cur = t;
    } else {
      cur = joined;
    }
  }
  if (cur) messages.push(cur);
  return messages;
}

// Discord guarda en caché cada imagen por su URL y el mensaje solo se edita si cambia: la huella
// del archivo en la URL hace que una imagen reemplazada con el mismo nombre se vuelva a cargar.
function versioned(url, siteUrl, publicDir = path.join(process.cwd(), 'public')) {
  const base = String(siteUrl).replace(/\/+$/, '');
  if (!url.startsWith(base + '/')) return url;
  const file = path.join(publicDir, url.slice(base.length));
  if (!fs.existsSync(file)) return url;
  return `${url}?v=${crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8)}`;
}

/** Devuelve los mensajes: texto, o `{ content, image }` cuando llevan una imagen adjunta. */
export function toMessages(markdown, { title, link, updated, siteUrl, limit = 2000, publicDir }) {
  // split con grupo de captura: [texto, url, texto, url, ..., texto]
  const parts = adapt(markdown, siteUrl, { link, ...(publicDir ? { publicDir } : {}) }).split(new RegExp(IMAGE, 'm'));
  const messages = [];
  for (let i = 0; i < parts.length; i += 2) {
    const image = parts[i + 1] && versioned(parts[i + 1], siteUrl, publicDir);
    const tokens = tokenize(parts[i]);
    if (i === 0) tokens.unshift(`# ${title}`);
    if (image === undefined) tokens.push(`-# ${updated} · [Ver en la web](<${link}>)`);
    const packed = pack(tokens, limit);
    if (image !== undefined) packed.push({ content: packed.pop() ?? '', image });
    messages.push(...packed);
  }
  return messages;
}
