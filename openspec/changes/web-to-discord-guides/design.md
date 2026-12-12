## Context

Proyecto nuevo, sin código previo. Contenido: guías de dungeons e items del gremio Royal Masters. Un solo mantenedor al inicio.

## Goals / Non-Goals

**Goals:**
- Editar una guía en un solo lugar y ver el cambio en web y Discord.
- Costo cero o mínimo de hosting.
- Sin duplicados ni mensajes huérfanos en Discord.

**Non-Goals:**
- Sincronización Discord a web.
- Panel de administración, cuentas de usuario, base de datos relacional.

## Decisions

1. **Contenido en Markdown con frontmatter en Git.** Alternativa: CMS o base de datos. Se elige Git porque es gratis, versionado y no necesita backend.
2. **Sitio estático (Astro).** Alternativa: Next.js con servidor. Estático es más barato y simple para contenido de solo lectura. Hosting: Cloudflare Pages o GitHub Pages.
3. **Sincronización en CI.** Un workflow de GitHub Actions corre al hacer push a `main`. Alternativa: bot 24/7 escuchando. CI evita mantener un proceso siempre encendido.
4. **Bot con `discord.js` y token propio**, no webhooks. Los webhooks pueden editar sus propios mensajes pero no crean canales ni hilos de forma fiable. El bot cubre ambos.
5. **Mapeo en `sync-state.json` versionado** en el repositorio: `guideId` a `channelId`, `messageIds[]`, `contentHash`. Solo se edita un mensaje si cambia el hash.
6. **Idiomas: es, en, pt.** Estructura `content/<category>/<id>/<lang>.md`. En Discord, una categoría de canales por idioma, con los mismos nombres de canal dentro. Alternativa: sufijos `-es`, `-en`, `-pt` en una sola lista. Se elige por idioma porque cada miembro puede silenciar los que no lee.
7. **Categorías en `categories.yaml`** (dungeons, tierlist, guias, digimones). Agregar una crea canales y sección web sin tocar código. Discord permite 500 canales por servidor y 50 por categoría de canales, suficiente.
8. **Un grupo de mensajes por guía** dentro del canal. Guías largas se parten en trozos de máximo 2000 caracteres.
9. **Canales de solo lectura** para miembros: solo el bot escribe.

## Risks / Trade-offs

- Triple de contenido a sincronizar: el hash por archivo evita ediciones innecesarias.
- Traducciones desfasadas: `updated` por idioma permite detectar cuál quedó atrás.
- Límite de 2000 caracteres y rate limits de Discord → trocear y espaciar peticiones; reintentar con backoff.
- Fallo a mitad de sincronización → estado se guarda tras cada guía; reejecutar es seguro.
- Mensaje borrado a mano en Discord → la sincronización detecta 404 y lo recrea.
- Token filtrado → solo en secretos de CI; rotar si se expone.
- Imágenes en Markdown no se pueden incrustar igual en Discord → se envían como URL absoluta del sitio.

## Open Questions

- Nombres exactos de canales y categorías de Discord.
- Traducción: manual por el gremio o asistida; fuera del alcance de este cambio.
- Si el sitio necesita dominio propio.

