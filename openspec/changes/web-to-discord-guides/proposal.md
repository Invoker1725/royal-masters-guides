## Why

El gremio Royal Masters necesita guías de dungeons e items consultables en una web y visibles en Discord. Mantener ambos lugares a mano duplica trabajo y deja contenido desactualizado.

## What Changes

- Nueva web de guías multilenguaje (es, en, pt) con el contenido como archivos Markdown en un repositorio.
- Categorías extensibles definidas en `categories.yaml`: dungeons, tierlist, guias, digimones y las que se agreguen.
- Nuevo bot de Discord que publica y actualiza mensajes en canales según el contenido de la web.
- Sincronización de un solo sentido: web (fuente de verdad) hacia Discord.
- Mapeo persistente guía a mensaje de Discord para editar en lugar de duplicar.

Fuera de alcance: Discord a web, edición de guías desde Discord, login de usuarios, comentarios.

## Capabilities

### New Capabilities
- `guide-content`: formato, idiomas y categorías de las guías como Markdown con metadatos.
- `guide-site`: sitio web estático que renderiza las guías y lista por categoría.
- `discord-sync`: bot que refleja las guías en canales de Discord de forma idempotente.

### Modified Capabilities

Ninguna.

## Impact

- Código nuevo: sitio estático, script de sincronización, bot.
- Dependencias: Node.js, un generador estático, `discord.js`.
- Sistemas externos: API de Discord (token de bot, permisos), hosting estático y CI para ejecutar la sincronización.
- Secretos: token del bot solo en variables de entorno de CI, nunca en el repositorio.

