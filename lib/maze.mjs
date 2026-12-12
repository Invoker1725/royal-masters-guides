// Mapas de laberinto dibujados por código (SVG) a partir de data/maps/<id>.json, con un localizador:
// el jugador escribe su X, Y del juego y se marca su posición.
//  - tipo "malla" (por defecto): nodos y aristas en una malla en diamante. Ver scripts/extract-maze.mjs.
//  - tipo "salas": cuadrícula de salas con pasillos. Ver scripts/gen-royal-base-2f.mjs.
import fs from 'node:fs';
import path from 'node:path';

const S = 2; // malla: píxeles SVG por unidad de juego
const PAD = { l: 72, r: 72, t: 44, b: 24 };

// salas: geometría en unidades SVG
const CELL = 92;
const HALF = 24;
const RPAD = 44;

export const TEXT = {
  es: { hint: 'Escribe tus coordenadas del juego para marcar tu posición.', out: 'Fuera del mapa.', nearest: 'Nodo más cercano', nearestRoom: 'Sala', ruta: 'de la ruta', 'sin-salida': 'sin salida', especial: 'especial', centro: 'centro', sala: 'sala', inicio: 'inicio', jefe: 'jefe', salida: 'salida', loc: 'Localizador', pts: 'Puntos marcados', ok: 'confirmado hoy', pending: 'sin confirmar hoy', send: 'Sugerir', pick: 'Haz clic en la sala donde está y pulsa Sugerir.', sent: 'sugerida. Falta que alguien la confirme en Discord.', fail: 'No se pudo enviar. Espera un momento y reintenta.' },
  en: { hint: 'Type your in-game coordinates to mark your position.', out: 'Outside the map.', nearest: 'Nearest node', nearestRoom: 'Room', ruta: 'on the route', 'sin-salida': 'dead end', especial: 'special', centro: 'center', sala: 'room', inicio: 'start', jefe: 'boss', salida: 'exit', loc: 'Locator', pts: 'Marked points', ok: 'confirmed today', pending: 'not confirmed today', send: 'Suggest', pick: 'Click the room where it is, then press Suggest.', sent: 'suggested. Someone must confirm it on Discord.', fail: 'Could not send. Wait a moment and try again.' },
  pt: { hint: 'Digite suas coordenadas do jogo para marcar sua posição.', out: 'Fora do mapa.', nearest: 'Nó mais próximo', nearestRoom: 'Sala', ruta: 'da rota', 'sin-salida': 'sem saída', especial: 'especial', centro: 'centro', sala: 'sala', inicio: 'início', jefe: 'chefe', salida: 'saída', loc: 'Localizador', pts: 'Pontos marcados', ok: 'confirmado hoje', pending: 'não confirmado hoje', send: 'Sugerir', pick: 'Clique na sala onde ele está e pressione Sugerir.', sent: 'sugerida. Falta alguém confirmar no Discord.', fail: 'Não foi possível enviar. Aguarde e tente de novo.' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const isRooms = (d) => d.tipo === 'salas';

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
  // Jefe que cambia de sala: solo en mapas de salas.
  const j = d.jefe_movil;
  if (j !== undefined && (!isRooms(data) || !j || !j.nombre || typeof j.icono !== 'string' || !j.icono.startsWith('/') || !/^https:\/\//.test(j.estado))) {
    throw new Error('`jefe_movil` necesita `nombre`, `icono` (ruta bajo public/), `estado` (URL https) y un mapa de salas');
  }
  if (j?.sugerir !== undefined && !/^https:\/\//.test(j.sugerir)) throw new Error('`jefe_movil.sugerir` debe ser una URL https');
  const boss = j ? { name: String(j.nombre), icon: j.icono, state: j.estado, suggest: j.sugerir } : null;
  return { kind: 'laberinto', id: d.datos, title: d.titulo ? String(d.titulo) : '', data, points, boss, locator: d.localizador !== false };
}

// ---------- geometría compartida ----------

const mallaX = (x, d) => PAD.l + (x - d.limites.x[0]) * S;
const mallaY = (y, d) => PAD.t + (y - d.limites.y[0]) * S;
const roomCx = (c) => RPAD + HALF + c * CELL;
const roomCy = (r) => RPAD + HALF + r * CELL;

/** Datos que el navegador necesita para el localizador. */
export function buildCfg(m, lang = 'es') {
  const d = m.data;
  const t = TEXT[lang] || TEXT.es;
  if (isRooms(d)) {
    return {
      xmin: d.limites.x[0], xmax: d.limites.x[1], ymin: d.limites.y[0], ymax: d.limites.y[1],
      mx: d.columnas.map((x, c) => [x, roomCx(c)]),
      my: d.filas.map((y, r) => [y, roomCy(r)]),
      nx: 30, ny: 39, snap: true,
      nodos: d.salas.map((s) => [s.x, s.y, s.rol]),
      t: { ...t, nearest: t.nearestRoom },
    };
  }
  const [xa, xb] = d.limites.x;
  const [ya, yb] = d.limites.y;
  return {
    xmin: xa, xmax: xb, ymin: ya, ymax: yb,
    mx: [[xa, PAD.l], [xb, PAD.l + (xb - xa) * S]],
    my: [[ya, PAD.t], [yb, PAD.t + (yb - ya) * S]],
    nx: 1, ny: 1, snap: false,
    nodos: d.nodos.map((n) => [n[0], n[1], n[2]]),
    t,
  };
}

/** Posición de juego a coordenadas del SVG y nodo/sala más cercano. Se ejecuta también en el navegador. */
export function locate(cfg, x, y) {
  function interp(a, v) {
    var i = 0;
    while (i < a.length - 2 && v > a[i + 1][0]) i++;
    return a[i][1] + ((v - a[i][0]) * (a[i + 1][1] - a[i][1])) / (a[i + 1][0] - a[i][0]);
  }
  if (x < cfg.xmin || x > cfg.xmax || y < cfg.ymin || y > cfg.ymax) return null;
  var best = null;
  var bd = Infinity;
  for (var i = 0; i < cfg.nodos.length; i++) {
    var n = cfg.nodos[i];
    var dx = (n[0] - x) / cfg.nx;
    var dy = (n[1] - y) / cfg.ny;
    var dd = dx * dx + dy * dy;
    if (dd < bd) {
      bd = dd;
      best = n;
    }
  }
  var px = interp(cfg.mx, cfg.snap ? best[0] : x);
  var py = interp(cfg.my, cfg.snap ? best[1] : y);
  return { px: px, py: py, n: best };
}

// Lee la sala aprobada hoy (día UTC) que publica el workflow boss.yml y coloca el jefe en ella.
function bossScript() {
  const js = `(function(){var f=document.currentScript.parentNode;var box=f.querySelector('.mz-bossbox'),g=f.querySelector('.mz-boss'),msg=box.querySelector('.mz-bossmsg');fetch(box.getAttribute('data-url'),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d||!d.sala||d.fecha!==new Date().toISOString().slice(0,10))return;var h=f.querySelector('.mz-hit[data-room="'+String(d.sala).replace(/[^0-9,]/g,'')+'"]');if(!h)return;g.setAttribute('transform','translate('+h.getAttribute('data-px')+' '+h.getAttribute('data-py')+')');g.style.display='';msg.textContent=d.sala+' · '+box.getAttribute('data-ok')}).catch(function(){})})()`;
  return `<script>${js}</script>`;
}

// El enlace `#actualizar-jefe` de la guía habilita elegir sala; "Sugerir" la envía al Worker,
// que la publica en el canal de Discord para que alguien la confirme.
function suggestScript() {
  const js = `(function(){var f=document.currentScript.parentNode;var box=f.querySelector('.mz-suggest'),btn=box.querySelector('button'),msg=box.querySelector('span'),g=f.querySelector('.mz-pick'),sel='';function say(k){msg.textContent=(sel?sel+' · ':'')+box.getAttribute('data-'+k)}f.querySelectorAll('.mz-hit').forEach(function(h){function go(){if(box.hidden)return;sel=h.getAttribute('data-room');g.setAttribute('transform','translate('+h.getAttribute('data-px')+' '+h.getAttribute('data-py')+')');g.style.display='';btn.disabled=false;msg.textContent=sel}h.addEventListener('click',go);h.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})});document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href="#actualizar-jefe"]');if(!a)return;e.preventDefault();box.hidden=false;f.querySelectorAll('.mz-hit').forEach(function(h){h.setAttribute('pointer-events','all');h.setAttribute('tabindex','0');h.style.cursor='pointer'});if(!sel)say('pick');f.scrollIntoView({behavior:'smooth'})});btn.addEventListener('click',function(){btn.disabled=true;fetch(box.getAttribute('data-url'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sala:sel})}).then(function(r){if(!r.ok)throw 0;say('sent')}).catch(function(){btn.disabled=false;say('fail')})})})()`;
  return `<script>${js}</script>`;
}

function clientScript() {
  const js = `(function(){var locate=${locate.toString().replace(/\s*\n\s*/g, ' ')};var f=document.currentScript.parentNode;var cfg=JSON.parse(f.getAttribute('data-cfg'));var ix=f.querySelector('.mz-x'),iy=f.querySelector('.mz-y'),me=f.querySelector('.mz-me'),msg=f.querySelector('.mz-msg');function num(v){return parseFloat(String(v).replace(',','.'))}function upd(){var x=num(ix.value),y=num(iy.value);if(isNaN(x)||isNaN(y)){me.style.display='none';msg.textContent=cfg.t.hint;return}var r=locate(cfg,x,y);if(!r){me.style.display='none';msg.textContent=cfg.t.out;return}me.setAttribute('transform','translate('+r.px+' '+r.py+')');me.style.display='';msg.textContent=cfg.t.nearest+': ('+r.n[0]+', '+r.n[1]+') · '+cfg.t[r.n[2]]}ix.addEventListener('input',upd);iy.addEventListener('input',upd);var q=new URLSearchParams(location.search);if(q.get('x')&&q.get('y')){ix.value=q.get('x');iy.value=q.get('y')}upd()})()`;
  return `<script>${js}</script>`;
}

// ---------- SVG: malla ----------

function mallaSvg(m, size) {
  const d = m.data;
  const [xa, xb] = d.limites.x;
  const [ya, yb] = d.limites.y;
  const W = PAD.l + PAD.r + (xb - xa) * S;
  const H = PAD.t + PAD.b + (yb - ya) * S;
  const zoneOf = (x, y) => {
    const [cx, cy] = d.centro;
    if (x === cx && y === cy) return null;
    return d.zonas.find((z) => z.cuadrante === (y < cy ? 'n' : 's') + (x < cx ? 'w' : 'e')) || null;
  };
  const color = (z) => (z ? z.color : '#37b6c4');
  const o = [];
  o.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="#0e1722" stroke="#2a3a4d"/>`);

  for (let x = xa; x <= xb; x += 100) {
    o.push(`<line x1="${mallaX(x, d)}" y1="${PAD.t - 10}" x2="${mallaX(x, d)}" y2="${H - PAD.b + 8}" stroke="#1d2b3b"/>`);
    o.push(`<text x="${mallaX(x, d)}" y="${PAD.t - 16}" text-anchor="middle" class="mz-ax">${x}</text>`);
  }
  for (let y = ya; y <= yb; y += 100) {
    o.push(`<line x1="${PAD.l - 10}" y1="${mallaY(y, d)}" x2="${W - PAD.r + 10}" y2="${mallaY(y, d)}" stroke="#1d2b3b"/>`);
    o.push(`<text x="${PAD.l - 16}" y="${mallaY(y, d) + 4}" text-anchor="end" class="mz-ax">${y}</text>`);
  }
  const line = (e, stroke, w) =>
    `<line x1="${mallaX(e[0], d)}" y1="${mallaY(e[1], d)}" x2="${mallaX(e[2], d)}" y2="${mallaY(e[3], d)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  for (const e of d.aristas) if (!e[4]) o.push(line(e, '#46566a', 2.5));
  for (const e of d.aristas) if (e[4]) o.push(line(e, color(zoneOf(e[0], e[1]) || zoneOf(e[2], e[3])), 4));
  for (const [x, y, k] of d.nodos) {
    const cx = mallaX(x, d);
    const cy = mallaY(y, d);
    if (k === 'sin-salida') o.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#6b7a8d"/>`);
    else if (k === 'ruta') o.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#ffffff" stroke="${color(zoneOf(x, y))}" stroke-width="2.5"/>`);
    else if (k === 'especial') o.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#ffd23f" stroke="#fff" stroke-width="2"/>`);
    else o.push(`<circle cx="${cx}" cy="${cy}" r="10" fill="#37b6c4" stroke="#fff" stroke-width="2"/>`);
  }
  for (const z of d.zonas) {
    const north = z.cuadrante[0] === 'n';
    const mid = mallaY(north ? (ya + d.centro[1]) / 2 : (d.centro[1] + yb) / 2, d);
    const x = z.lado === 'izq' ? 12 : W - 12;
    o.push(`<text transform="translate(${x} ${mid}) rotate(${z.lado === 'izq' ? -90 : 90})" text-anchor="middle" class="mz-zone" fill="${z.color}">${esc(z.nombre.toUpperCase())}</text>`);
  }
  size.W = W;
  size.H = H;
  return o;
}

// ---------- SVG: salas ----------

const ROOM_FILL = { verde: '#18a957', roja: '#e5322d', azul: '#1c6fd1', amarilla: '#ffd23f' };
const doorPt = (c, r, side) => {
  const cx = roomCx(c);
  const cy = roomCy(r);
  return { N: [cx, cy - HALF], S: [cx, cy + HALF], W: [cx - HALF, cy], E: [cx + HALF, cy] }[side];
};
const OUT = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };

function arrowHead(p, side) {
  // Punta en la puerta, apuntando hacia dentro de la sala.
  const [ox, oy] = OUT[side];
  const bx = p[0] + ox * 8;
  const by = p[1] + oy * 8;
  const px = -oy * 4;
  const py = ox * 4;
  return `${p[0]},${p[1]} ${bx + px},${by + py} ${bx - px},${by - py}`;
}

function routeLink(e) {
  const [ca, ra, sa] = e.a;
  const [cb, rb, sb] = e.b;
  const A = doorPt(ca, ra, sa);
  const B = doorPt(cb, rb, sb);
  if (sa === sb) {
    // Misma columna, mismo lado (W/W o E/E): carril exterior recto.
    const lane = A[0] + OUT[sa][0] * 13;
    return [A, [lane, A[1]], [lane, B[1]], B];
  }
  // Salas vecinas de la misma fila: pasillo por los carriles arriba/abajo y el canal entre columnas.
  const gx = (A[0] + B[0]) / 2;
  const laneY = (side, r) => (side === 'S' ? roomCy(r) + HALF + 11 : roomCy(r) - HALF - 11);
  const ya = laneY(sa, ra);
  const yb = laneY(sb, rb);
  return [A, [A[0], ya], [gx, ya], [gx, yb], [B[0], yb], B];
}

function salasSvg(m, size) {
  const d = m.data;
  const W = RPAD * 2 + (d.columnas.length - 1) * CELL + HALF * 2;
  const H = RPAD * 2 + (d.filas.length - 1) * CELL + HALF * 2;
  const o = [];
  o.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="#0e1722" stroke="#2a3a4d"/>`);
  const poly = (pts) => pts.map((p) => p.join(',')).join(' ');

  // Pasillos: grises (interior) debajo, azules (borde) encima, con flecha en ambos extremos.
  for (const azul of [false, true]) {
    for (const e of d.enlaces.filter((x) => !!x.azul === azul)) {
      const col = azul ? '#2f8cff' : '#8da0b5';
      o.push(`<polyline points="${poly(routeLink(e))}" fill="none" stroke="${col}" stroke-width="${azul ? 3.5 : 1.6}" stroke-linejoin="round"/>`);
      for (const [c, r, s] of [e.a, e.b]) o.push(`<polygon points="${arrowHead(doorPt(c, r, s), s)}" fill="${col}"/>`);
    }
  }

  // Flechas de salida del mapa.
  for (const s of d.salas.filter((x) => x.salida)) {
    const p = doorPt(s.c, s.r, s.salida);
    const [ox, oy] = OUT[s.salida];
    const tip = [p[0] + ox * 30, p[1] + oy * 30];
    o.push(`<line x1="${p[0]}" y1="${p[1]}" x2="${tip[0]}" y2="${tip[1]}" stroke="#cfd8e3" stroke-width="1.6"/>`);
    const bx = tip[0] - ox * 8;
    const by = tip[1] - oy * 8;
    o.push(`<polygon points="${tip[0]},${tip[1]} ${bx - oy * 4},${by + ox * 4} ${bx + oy * 4},${by - ox * 4}" fill="#cfd8e3"/>`);
  }

  // Salas: cuadrado con esquinas cóncavas.
  const R = 7;
  for (const s of d.salas) {
    const x = roomCx(s.c) - HALF;
    const y = roomCy(s.r) - HALF;
    const w = HALF * 2;
    const fill = s.rol === 'inicio' ? '#c9cfd6' : s.rol === 'jefe' ? '#4b5563' : s.color ? ROOM_FILL[s.color] : '#1a2a3b';
    const dark = s.rol === 'inicio' || s.color === 'amarilla';
    const path = `M${x + R},${y}H${x + w - R}A${R} ${R} 0 0 0 ${x + w},${y + R}V${y + w - R}A${R} ${R} 0 0 0 ${x + w - R},${y + w}H${x + R}A${R} ${R} 0 0 0 ${x},${y + w - R}V${y + R}A${R} ${R} 0 0 0 ${x + R},${y}Z`;
    o.push(`<path d="${path}" fill="${fill}" stroke="#6b7f95" stroke-width="1.5"/>`);
    const tag = s.rol === 'inicio' ? 'START' : s.rol === 'jefe' ? 'BOSS' : '';
    o.push(`<text x="${roomCx(s.c)}" y="${roomCy(s.r) + (tag ? -1 : 4.5)}" text-anchor="middle" class="mz-room" fill="${dark ? '#10151c' : '#e6edf3'}">${s.x},${s.y}</text>`);
    if (tag) o.push(`<text x="${roomCx(s.c)}" y="${roomCy(s.r) + 14}" text-anchor="middle" class="mz-tag" fill="${dark ? '#10151c' : '#ffffff'}">${tag}</text>`);
  }
  size.W = W;
  size.H = H;
  return o;
}

export function mazeSvg(m, lang = 'es', base = '') {
  const size = {};
  const body = isRooms(m.data) ? salasSvg(m, size) : mallaSvg(m, size);
  const cfg = buildCfg(m, lang);
  // Puntos marcados por la guía, en la misma posición que usa el localizador.
  for (const p of m.points) {
    const r = locate(cfg, p.x, p.y);
    body.push(`<g class="mz-pt"><circle cx="${r.px}" cy="${r.py}" r="12" fill="#e5322d" stroke="#fff" stroke-width="2.5"/><text x="${r.px}" y="${r.py + 4.5}" text-anchor="middle" class="mz-n">${p.n}</text><title>${esc(p.label)} (${p.x}, ${p.y})</title></g>`);
  }
  // Posición del jugador (oculta hasta que escriba coordenadas).
  if (m.locator !== false) body.push(`<g class="mz-me" style="display:none" pointer-events="none"><circle class="mz-ring" r="${isRooms(m.data) ? 34 : 20}" fill="rgba(255,43,214,.22)" stroke="#ff2bd6" stroke-width="4"/>${isRooms(m.data) ? '' : '<circle r="7" fill="#ff2bd6" stroke="#fff" stroke-width="3"/>'}</g>`);
  if (m.boss) {
    for (const s of m.data.salas) {
      const cx = roomCx(s.c);
      const cy = roomCy(s.r);
      body.push(`<rect class="mz-hit" data-room="${s.x},${s.y}" data-px="${cx}" data-py="${cy}" x="${cx - HALF}" y="${cy - HALF}" width="${HALF * 2}" height="${HALF * 2}" fill="none" pointer-events="none" role="button" aria-label="${s.x},${s.y}"/>`);
    }
    body.push(`<g class="mz-pick" pointer-events="none" style="display:none"><circle r="34" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="7 5"/></g>`);
    for (const r of m.data.salas.filter((x) => x.rol === 'jefe')) {
      body.push(`<circle class="mz-ring" pointer-events="none" cx="${roomCx(r.c)}" cy="${roomCy(r.r)}" r="34" fill="rgba(229,50,45,.22)" stroke="#e5322d" stroke-width="4"/>`);
    }
    body.push(`<g class="mz-boss" pointer-events="none" style="display:none"><circle class="mz-ring" r="34" fill="rgba(255,43,214,.22)" stroke="#ff2bd6" stroke-width="4"/><image href="${esc(base + m.boss.icon)}" x="6" y="-38" width="32" height="32"/><title>${esc(m.boss.name)}</title></g>`);
  }
  return `<svg class="mz-svg${isRooms(m.data) ? ' mz-salas' : ''}" viewBox="0 0 ${size.W} ${size.H}" role="img" aria-label="${esc(m.title || 'Mapa')}" xmlns="http://www.w3.org/2000/svg">${body.join('')}</svg>`;
}

export function mazeHtml(m, { lang = 'es', base = '' } = {}) {
  const t = TEXT[lang] || TEXT.es;
  const cfg = buildCfg(m, lang);
  const cap = m.title ? `<figcaption>${esc(m.title)}</figcaption>` : '';
  const form = !m.locator ? '' : `<div class="mz-form"><strong>${t.loc}</strong><label>X <input class="mz-x" type="text" inputmode="decimal" autocomplete="off" aria-label="X"></label><label>Y <input class="mz-y" type="text" inputmode="decimal" autocomplete="off" aria-label="Y"></label></div><p class="mz-msg muted" aria-live="polite">${t.hint}</p>`;
  const legend = m.points.length
    ? `<ol class="map-legend">${m.points.map((p) => `<li>${esc(p.label)} <span class="muted">(${p.x}, ${p.y})</span></li>`).join('')}</ol>`
    : '';
  const boss = m.boss
    ? `<div class="mz-form mz-bossbox" data-url="${esc(m.boss.state)}" data-ok="${t.ok}"><strong>${esc(m.boss.name)}</strong><span class="mz-bossmsg muted" aria-live="polite">${t.pending}</span></div>`
    : '';
  const suggest = m.boss?.suggest
    ? `<div class="mz-form mz-suggest" hidden data-url="${esc(m.boss.suggest)}" data-pick="${t.pick}" data-sent="${t.sent}" data-fail="${t.fail}"><button type="button" disabled>${t.send}</button><span class="muted" aria-live="polite"></span></div>`
    : '';
  return `<figure class="maze" data-cfg="${esc(JSON.stringify(cfg))}">${cap}${form}${boss}${suggest}${mazeSvg(m, lang, base)}${legend}${m.locator ? clientScript() : ''}${m.boss ? bossScript() : ''}${suggest ? suggestScript() : ''}</figure>`;
}

export function mazeText(m, { siteUrl, link }) {
  const head = [`**${m.title || 'Mapa'}**`, `[[img:${siteUrl.replace(/\/+$/, '')}/img/maps/${m.id}.png]]`];
  if (m.locator) head.push(`[📍 Localizador en la web](<${link || siteUrl}>)`);
  return [...head, ...m.points.map((p) => `${p.n}. ${p.label} (${p.x}, ${p.y})`)].join('\n');
}
