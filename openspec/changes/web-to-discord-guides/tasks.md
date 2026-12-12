## 1. Base del proyecto
- [x] 1.1 Inicializar repositorio Git y proyecto Astro con i18n (es, en, pt)
- [x] 1.2 Crear `categories.yaml` con dungeons, tierlist, guias, digimones
- [x] 1.3 Definir esquema de frontmatter y script de validación
- [x] 1.4 Crear guías de ejemplo en las categorías iniciales

## 2. Sitio web
- [x] 2.1 Selector de idioma y rutas `/es/`, `/en/`, `/pt/`
- [x] 2.2 Página por guía con aviso de traducción pendiente
- [x] 2.3 Índices por categoría
- [x] 2.4 Estilos y vista móvil
- [x] 2.5 Desplegar en Cloudflare Pages o GitHub Pages

## 3. Discord
- [x] 3.1 Crear aplicación y bot en el portal de Discord, invitarlo con permisos mínimos
- [x] 3.2 Crear servidor Royal Masters
- [x] 3.3 Crear categorías de canales por idioma y canales de solo lectura automáticamente
- [x] 3.4 Convertidor Markdown a mensajes de máximo 2000 caracteres
- [x] 3.5 Script de sincronización con `sync-state.json`, hash, reintentos y recuperación de 404
- [x] 3.6 Borrado de guías retiradas

## 4. Automatización
- [x] 4.1 Workflow de GitHub Actions en push a `main`
- [x] 4.2 Guardar `DISCORD_TOKEN` como secreto y confirmar el estado de sync de vuelta al repositorio
- [x] 4.3 Prueba completa: editar una guía y verificar web y Discord

## 5. Orden de guías
- [x] 5.1 Lista `order` por categoría en `categories.yaml`, usada por el sitio y por la primera publicación en Discord
