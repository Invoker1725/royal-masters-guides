// Dibuja cada data/maps/<id>.json como PNG en public/img/maps/ para adjuntarlo en Discord.
// Uso: node scripts/render-maps.mjs (volver a ejecutar si cambian los datos o el dibujo).
import fs from 'node:fs';
import sharp from 'sharp';
import { parseMaze, mazeSvg } from '../lib/maze.mjs';

// Mismos estilos de texto que src/layouts/Base.astro.
const CSS = `.mz-ax{fill:#8ea3b8;font:14px sans-serif}.mz-zone{font:700 18px sans-serif;letter-spacing:.16em}
.mz-room{font:700 13px sans-serif}.mz-tag{font:700 9px sans-serif}.mz-n{fill:#fff;font:700 14px sans-serif}`;

// Logo del gremio: [izquierda, arriba, lado], en píxeles, en un hueco de cada mapa.
const MARCA = { 'royal-base-1f': [848, 110, 190], 'royal-base-2f': [1274, 906, 92] };

fs.mkdirSync('public/img/maps', { recursive: true });
for (const file of fs.readdirSync('data/maps').filter((f) => f.endsWith('.json'))) {
  const id = file.slice(0, -5);
  const svg = mazeSvg(parseMaze({ datos: id }))
    .replace(/<g class="mz-me"[\s\S]*?<\/g>/, '')
    .replace(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/, (v, w, h) => `${v} width="${w * 2}" height="${h * 2}"`)
    .replace(/>/, `><style>${CSS}</style>`);
  const img = sharp(Buffer.from(svg));
  if (MARCA[id]) {
    const [left, top, lado] = MARCA[id];
    const input = await sharp('public/img/marca/royal-masters-logo-sin-fondo.png').resize(lado, lado).png().toBuffer();
    img.composite([{ input, left, top }]);
  }
  await img.png().toFile(`public/img/maps/${id}.png`);
  console.log(`public/img/maps/${id}.png`);
}
