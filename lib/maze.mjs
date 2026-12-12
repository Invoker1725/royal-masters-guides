// Mapa de laberinto dibujado por código (SVG) a partir de data/maps/<id>.json, con un localizador:
// el jugador escribe su X, Y del juego y se marca su posición. Ver scripts/extract-maze.mjs.
import fs from 'node:fs';
import path from 'node:path';

const S = 2; // píxeles SVG por unidad de juego
const PAD = { l: 72, r: 72, t: 44, b: 24 };

export const TEXT = {
  es: { hint: 'Escribe tus coordenadas del juego para marcar tu posición.', out: 'Fuera del mapa.', nearest: 'Nodo más cercano', ruta: 'de la ruta', 'sin-salida': 'sin salida', especial: 'especial', centro: 'centro', loc: 'Localizador', pts: 'Puntos marcados' },
  en: { hint: 'Type your in-game coordinates to mark your position.', out: 'Outside the map.', nearest: 'Nearest node', ruta: 'on the route', 'sin-salida': 'dead end', especial: 'special', centro: 'center', loc: 'Locator', pts: 'Marked points' },
  pt: { hint: 'Digite suas coordenadas do jogo para marcar sua posição.', out: 'Fora do mapa.', nearest: 'Nó mais próximo', ruta: 'da rota', 'sin-salida': 'sem saída', especial: 'especial', centro: 'centro', loc: 'Localizador', pts: 'Pontos marcados' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export function loadMaze(id, { dataDir = path.join(process.cwd(), 'data', 'maps') } = {}) {
  const file = path.join(dataDir, `${id}.json`);
  if (!/^[a-z0-9-]+$/.test(id) || !fs.existsSync(file)) throw new Error(`no existe el mapa data/maps/${id}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Convierte el YAML ya parseado de un bloque `laberinto` en un mapa listo para pintar. */
export function parseMaze(d, opts) {
  if (!d || typeof d.datos !== 'string') throw new Error('falta `datos` (id del mapa en data/maps/)');
  const data = loadMaze(d.datos, opts);
  const [xa, xb] = data.limites.x;
  const [ya, yb] = data.limites.y;
  const pts = d.puntos ?? [];
  if (!Array.isArray(pts)) throw new Error('`puntos` debe ser una lista');
  const points = pts.map((p, i) => {
    const n = i + 1;
    if (!p || !Array.isArray(p.pos) || p.pos.length !== 2 || !p.pos.every(isNum)) throw new Error(`punto ${n}: falta \`pos: [x, y]\``);
    if (!p.texto) throw new Error(`punto ${n}: falta \`texto\``);
    const [x, y] = p.pos;
    if (x < xa || x > xb || y < ya || y > yb) throw new Error(`punto ${n} (${x}, ${y}) cae fuera del mapa (x ${xa} a ${xb}, y ${ya} a ${yb})`);
    return { n, x, y, label: String(p.texto) };
  });
  return { kind: 'laberinto', title: d.titulo ? String(d.titulo) : '', data, points };
}

const sx = (x, d) => PAD.l + (x - d.limites.x[0]) * S;
const sy = (y, d) => PAD.t + (y - d.limites.y[0]) * S;

function zoneOf(d, x, y) {
  const [cx, cy] = d.centro;
  if (x === cx && y === cy) return null;
  const q = (x < cx ? 'w' : 'e') + '';
  const v = y < cy ? 'n' : 's';
  const key = v + q; // nw, ne, sw, se
  return d.zonas.find((z) => z.cuadrante === key) || null;
}

/** Posición de juego a coordenadas del SVG y nodo más cercano. Se ejecuta también en el navegador. */
export function locate(cfg, x, y) {
  if (x < cfg.xmin || x > cfg.xmax || y < cfg.ymin || y > cfg.ymax) return null;
  var best = null;
  var bd = Infinity;
  for (var i = 0; i < cfg.nodos.length; i++) {
    var n = cfg.nodos[i];
    var dd = (n[0] - x) * (n[0] - x) + (n[1] - y) * (n[1] - y);
    if (dd < bd) {
      bd = dd;
      best = n;
    }
  }
  return { px: cfg.ox + (x - cfg.xmin) * cfg.s, py: cfg.oy + (y - cfg.ymin) * cfg.s, n: best };
}

function clientScript() {
  const js = `(function(){var locate=${locate.toString().replace(/\s*\n\s*/g, ' ')};var f=document.currentScript.parentNode;var cfg=JSON.parse(f.getAttribute('data-cfg'));var ix=f.querySelector('.mz-x'),iy=f.querySelector('.mz-y'),me=f.querySelector('.mz-me'),msg=f.querySelector('.mz-msg');function num(v){return parseFloat(String(v).replace(',','.'))}function upd(){var x=num(ix.value),y=num(iy.value);if(isNaN(x)||isNaN(y)){me.style.display='none';msg.textContent=cfg.t.hint;return}var r=locate(cfg,x,y);if(!r){me.style.display='none';msg.textContent=cfg.t.out;return}me.setAttribute('transform','translate('+r.px+' '+r.py+')');me.style.display='';msg.textContent=cfg.t.nearest+': ('+r.n[0]+', '+r.n[1]+') · '+cfg.t[r.n[2]]}ix.addEventListener('input',upd);iy.addEventListener('input',upd);var q=new URLSearchParams(location.search);if(q.get('x')&&q.get('y')){ix.value=q.get('x');iy.value=q.get('y')}upd()})()`;
  return `<script>${js}</script>`;
}

export function mazeSvg(m) {
  const d = m.data;
  const [xa, xb] = d.limites.x;
  const [ya, yb] = d.limites.y;
  const W = PAD.l + PAD.r + (xb - xa) * S;
  const H = PAD.t + PAD.b + (yb - ya) * S;
  const color = (z) => (z ? z.color : '#37b6c4');
  const o = [];
  o.push(`<svg class="mz-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.title || 'Mapa')}" xmlns="http://www.w3.org/2000/svg">`);
  o.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="#0e1722" stroke="#2a3a4d"/>`);

  // Rejilla y ejes con coordenadas de juego.
  for (let x = xa; x <= xb; x += 100) {
    o.push(`<line x1="${sx(x, d)}" y1="${PAD.t - 10}" x2="${sx(x, d)}" y2="${H - PAD.b + 8}" stroke="#1d2b3b"/>`);
    o.push(`<text x="${sx(x, d)}" y="${PAD.t - 16}" text-anchor="middle" class="mz-ax">${x}</text>`);
  }
  for (let y = ya; y <= yb; y += 100) {
    o.push(`<line x1="${PAD.l - 10}" y1="${sy(y, d)}" x2="${W - PAD.r + 10}" y2="${sy(y, d)}" stroke="#1d2b3b"/>`);
    o.push(`<text x="${PAD.l - 16}" y="${sy(y, d) + 4}" text-anchor="end" class="mz-ax">${y}</text>`);
  }

  // Aristas: primero las sin salida, luego la ruta de cada zona encima.
  const line = (e, stroke, w) =>
    `<line x1="${sx(e[0], d)}" y1="${sy(e[1], d)}" x2="${sx(e[2], d)}" y2="${sy(e[3], d)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  for (const e of d.aristas) if (!e[4]) o.push(line(e, '#46566a', 2.5));
  for (const e of d.aristas) {
    if (!e[4]) continue;
    const za = zoneOf(d, e[0], e[1]);
    const zb = zoneOf(d, e[2], e[3]);
    o.push(line(e, color(za || zb), 4));
  }

  // Nodos.
  for (const [x, y, k] of d.nodos) {
    const cx = sx(x, d);
    const cy = sy(y, d);
    const z = zoneOf(d, x, y);
    if (k === 'sin-salida') o.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#6b7a8d"/>`);
    else if (k === 'ruta') o.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#ffffff" stroke="${color(z)}" stroke-width="2.5"/>`);
    else if (k === 'especial') o.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#ffd23f" stroke="#fff" stroke-width="2"/>`);
    else o.push(`<circle cx="${cx}" cy="${cy}" r="10" fill="#37b6c4" stroke="#fff" stroke-width="2"/>`);
  }

  // Nombre de cada zona en vertical, en su lateral y con su color.
  for (const z of d.zonas) {
    const north = z.cuadrante[0] === 'n';
    const mid = sy(north ? (ya + d.centro[1]) / 2 : (d.centro[1] + yb) / 2, d);
    const x = z.lado === 'izq' ? 12 : W - 12;
    o.push(`<text transform="translate(${x} ${mid}) rotate(${z.lado === 'izq' ? -90 : 90})" text-anchor="middle" class="mz-zone" fill="${z.color}">${esc(z.nombre.toUpperCase())}</text>`);
  }

  // Puntos marcados por la guía.
  for (const p of m.points) {
    o.push(`<g class="mz-pt"><circle cx="${sx(p.x, d)}" cy="${sy(p.y, d)}" r="12" fill="#e5322d" stroke="#fff" stroke-width="2.5"/><text x="${sx(p.x, d)}" y="${sy(p.y, d) + 4.5}" text-anchor="middle" class="mz-n">${p.n}</text><title>${esc(p.label)} (${p.x}, ${p.y})</title></g>`);
  }

  // Posición del jugador (oculta hasta que escriba coordenadas).
  o.push(`<g class="mz-me" style="display:none"><circle class="mz-ring" r="20" fill="rgba(255,43,214,.25)" stroke="#ff2bd6" stroke-width="4"/><circle r="7" fill="#ff2bd6" stroke="#fff" stroke-width="3"/></g>`);
  o.push('</svg>');
  return o.join('');
}

export function mazeHtml(m, { lang = 'es' } = {}) {
  const t = TEXT[lang] || TEXT.es;
  const d = m.data;
  const cfg = {
    xmin: d.limites.x[0], xmax: d.limites.x[1], ymin: d.limites.y[0], ymax: d.limites.y[1],
    s: S, ox: PAD.l, oy: PAD.t,
    nodos: d.nodos.map((n) => [n[0], n[1], n[2]]),
    t,
  };
  const cap = m.title ? `<figcaption>${esc(m.title)}</figcaption>` : '';
  const form = `<div class="mz-form"><strong>${t.loc}</strong><label>X <input class="mz-x" type="text" inputmode="decimal" autocomplete="off" aria-label="X"></label><label>Y <input class="mz-y" type="text" inputmode="decimal" autocomplete="off" aria-label="Y"></label></div><p class="mz-msg muted" aria-live="polite">${t.hint}</p>`;
  const legend = m.points.length
    ? `<ol class="map-legend">${m.points.map((p) => `<li>${esc(p.label)} <span class="muted">(${p.x}, ${p.y})</span></li>`).join('')}</ol>`
    : '';
  return `<figure class="maze" data-cfg="${esc(JSON.stringify(cfg))}">${cap}${form}${mazeSvg(m)}${legend}${clientScript()}</figure>`;
}

export function mazeText(m, { link }) {
  const head = `**${m.title || 'Mapa'}**: ${link}`;
  if (!m.points.length) return head;
  return [head, ...m.points.map((p) => `${p.n}. ${p.label} (${p.x}, ${p.y})`)].join('\n');
}
