import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { parseMaze, mazeHtml, mazeText } from './maze.mjs';

// Bloque ```mapa ... ``` dentro del Markdown de una guía.
// `mapa` = imagen con puntos; `laberinto` = mapa vectorial con localizador (ver lib/maze.mjs).
const BLOCK = /```(mapa|laberinto)[ \t]*\r?\n([\s\S]*?)\r?\n```/g;

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export function pngSize(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47];
  if (buf.length < 24 || !sig.every((b, i) => buf[i] === b)) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/** Convierte el YAML de un bloque `mapa` en un mapa con puntos en porcentaje. Lanza Error si es inválido. */
export function parseMap(text, { publicDir = path.join(process.cwd(), 'public') } = {}) {
  let d;
  try {
    d = yaml.load(text);
  } catch (e) {
    throw new Error(`YAML inválido (${e.reason || e.message})`);
  }
  if (!d || typeof d !== 'object') throw new Error('el bloque está vacío');
  if (typeof d.imagen !== 'string' || !d.imagen.startsWith('/')) throw new Error('falta `imagen` (ruta que empieza con /, bajo public/)');

  const file = path.join(publicDir, d.imagen);
  if (!fs.existsSync(file)) throw new Error(`la imagen no existe: public${d.imagen}`);
  const size = pngSize(fs.readFileSync(file)) || (isNum(d.ancho) && isNum(d.alto) ? { w: d.ancho, h: d.alto } : null);
  if (!size) throw new Error('imagen no PNG: indica `ancho` y `alto` en píxeles');

  // `calibracion` es opcional: sin ella, los puntos se indican en píxeles de la imagen con `px: [x, y]`.
  const cal = d.calibracion;
  let toPx = null;
  if (cal !== undefined) {
    if (!Array.isArray(cal) || cal.length !== 2 || !cal.every((p) => Array.isArray(p) && p.length === 4 && p.every(isNum))) {
      throw new Error('`calibracion` debe ser [[x, y, pixelX, pixelY], [x, y, pixelX, pixelY]]');
    }
    const [[x1, y1, px1, py1], [x2, y2, px2, py2]] = cal;
    if (x1 === x2 || y1 === y2) throw new Error('la calibración necesita dos puntos con x distinta y con y distinta');
    const sx = (px2 - px1) / (x2 - x1);
    const sy = (py2 - py1) / (y2 - y1);
    toPx = (x, y) => [px1 + (x - x1) * sx, py1 + (y - y1) * sy];
  }

  const pts = d.puntos ?? [];
  if (!Array.isArray(pts)) throw new Error('`puntos` debe ser una lista');
  const points = pts.map((p, i) => {
    const n = i + 1;
    if (!p || !p.texto) throw new Error(`punto ${n}: falta \`texto\``);
    const hasPos = Array.isArray(p.pos) && p.pos.length === 2 && p.pos.every(isNum);
    const hasPx = Array.isArray(p.px) && p.px.length === 2 && p.px.every(isNum);
    if (!hasPos && !hasPx) throw new Error(`punto ${n}: falta \`pos: [x, y]\` (con calibracion) o \`px: [x, y]\``);
    if (hasPos && !toPx) throw new Error(`punto ${n}: usa \`pos\` pero el mapa no tiene \`calibracion\`; usa \`px: [x, y]\``);
    const [x, y] = hasPos ? p.pos : p.px;
    const [ix, iy] = hasPos ? toPx(x, y) : [x, y];
    const left = (ix / size.w) * 100;
    const top = (iy / size.h) * 100;
    if (left < 0 || left > 100 || top < 0 || top > 100) throw new Error(`punto ${n} (${x}, ${y}) cae fuera de la imagen`);
    return { n, x: hasPos ? x : undefined, y: hasPos ? y : undefined, label: String(p.texto), left: round(left), top: round(top) };
  });

  return { kind: 'imagen', title: d.titulo ? String(d.titulo) : '', alt: String(d.alt || d.titulo || 'Mapa'), image: d.imagen, w: size.w, h: size.h, points };
}

/** Reemplaza cada bloque `mapa` por lo que devuelva fn(mapa). */
export function replaceMaps(markdown, fn, opts) {
  return markdown.replace(BLOCK, (_, type, inner) => {
    if (type === 'mapa') return fn(parseMap(inner, opts));
    let d;
    try {
      d = yaml.load(inner);
    } catch (e) {
      throw new Error(`YAML inválido (${e.reason || e.message})`);
    }
    return fn(parseMaze(d, opts));
  });
}

export function mapHtml(m, base = '', lang = 'es') {
  if (m.kind === 'laberinto') return mazeHtml(m, { lang, base });
  const dots = m.points
    .map((p) => `<span class="dot" style="left:${p.left}%;top:${p.top}%" title="${esc(p.label)}"><b>${p.n}</b></span>`)
    .join('');
  const legend = m.points.length
    ? `<ol class="map-legend">${m.points.map((p) => `<li>${esc(p.label)}${p.x === undefined ? '' : ` <span class="muted">(${p.x}, ${p.y})</span>`}</li>`).join('')}</ol>`
    : '';
  const cap = m.title ? `<figcaption>${esc(m.title)}</figcaption>` : '';
  return `<figure class="map">${cap}<div class="map-frame"><img src="${esc(base + m.image)}" alt="${esc(m.alt)}" width="${m.w}" height="${m.h}" loading="lazy">${dots}</div>${legend}</figure>`;
}

export function mapText(m, { siteUrl, link }) {
  if (m.kind === 'laberinto') return mazeText(m, { link: link || siteUrl });
  const url = siteUrl.replace(/\/+$/, '') + m.image;
  const head = `**${m.title || 'Mapa'}**: ${url}`;
  if (!m.points.length) return head;
  return [head, ...m.points.map((p) => `${p.n}. ${p.label}${p.x === undefined ? '' : ` (${p.x}, ${p.y})`}`)].join('\n');
}
