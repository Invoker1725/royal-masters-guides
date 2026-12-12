import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, loadGuides } from './guides.mjs';

export const UI = {
  es: { home: 'Inicio', guides: 'guías', pending: 'Traducción pendiente: se muestra la versión en español.', updated: 'Actualizado', empty: 'Aún no hay guías.', lang: 'Idioma', welcome: 'Guías del gremio Royal Masters' },
  en: { home: 'Home', guides: 'guides', pending: 'Translation pending: showing the Spanish version.', updated: 'Updated', empty: 'No guides yet.', lang: 'Language', welcome: 'Royal Masters guild guides' },
  pt: { home: 'Início', guides: 'guias', pending: 'Tradução pendente: mostrando a versão em espanhol.', updated: 'Atualizado', empty: 'Ainda não há guias.', lang: 'Idioma', welcome: 'Guias da guilda Royal Masters' },
};
export const LANG_LABEL = { es: 'Español', en: 'English', pt: 'Português' };

const config = loadConfig();

// Las guías se releen si cambia algún archivo de contenido, de datos de mapas o categories.yaml:
// así el servidor de desarrollo muestra lo último al refrescar, sin reiniciarlo.
const stamp = () => {
  let latest = 0;
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else latest = Math.max(latest, fs.statSync(p).mtimeMs);
    }
  };
  for (const d of ['content', 'data']) walk(path.join(process.cwd(), d));
  latest = Math.max(latest, fs.statSync(path.join(process.cwd(), 'categories.yaml')).mtimeMs);
  return latest;
};
let cache = { stamp: -1, guides: [] };
const getGuides = () => {
  const s = stamp();
  if (s !== cache.stamp) cache = { stamp: s, guides: loadGuides().guides };
  return cache.guides;
};

export const langs = config.languages.supported;
export const defaultLang = config.languages.default;
export const categories = config.categories;

/** Orden: campo `order` ascendente (sin `order` al final), luego título. */
export const byOrder = (lang) => (a, b) =>
  (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title, lang);

/** Guías únicas por categoría+id, con la versión en `lang` o el fallback al idioma por defecto. */
export function guidesFor(lang, category) {
  const guides = getGuides();
  const ids = [...new Set(guides.filter((g) => g.category === category).map((g) => g.id))];
  return ids
    .map((id) => {
      const own = guides.find((g) => g.category === category && g.id === id && g.lang === lang);
      const fb = guides.find((g) => g.category === category && g.id === id && g.lang === defaultLang);
      const guide = own || fb;
      return guide ? { ...guide, translated: !!own } : null;
    })
    .filter(Boolean)
    .sort(byOrder(lang));
}

export const allGuideIds = () =>
  [...new Set(getGuides().map((g) => `${g.category}/${g.id}`))].map((k) => {
    const [category, id] = k.split('/');
    return { category, id };
  });
