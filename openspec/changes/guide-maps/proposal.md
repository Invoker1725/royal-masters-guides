## Why

Las guías de dungeons usan mapas por piso y necesitan señalar dónde está algo (jefe, cofre, puerta). Marcar a mano cada imagen no escala a 10 DG en tres idiomas.

## What Changes

- Bloque ` ```mapa ` en las guías: una imagen más una lista de puntos indicados por **posición en el juego** (x, y).
- La web dibuja los puntos numerados sobre la imagen, con leyenda.
- Discord recibe la lista de puntos como texto y el enlace a la imagen.
- El validador revisa cada bloque (imagen existente, calibración, puntos dentro de la imagen).

Fuera de alcance: subir a Discord una imagen ya marcada, editor visual de puntos.

## Capabilities

### New Capabilities
- `guide-maps`: mapas con puntos por posición de juego en las guías.

### Modified Capabilities

Ninguna.

## Impact

- Código: `lib/maps.mjs`, `lib/markdown.mjs`, `lib/guides.mjs`, página de guía, estilos.
- Imágenes en `public/img/<dg>/`.