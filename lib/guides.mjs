import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import matter from 'gray-matter';
import { replaceMaps } from './maps.mjs';

// Los scripts y astro se ejecutan siempre desde la raíz del proyecto.
const ROOT = process.cwd();

export function loadConfig() {
  const cfg = yaml.load(fs.readFileSync(path.join(ROOT, 'categories.yaml'), 'utf8'));
  return { languages: cfg.languages, categories: cfg.categories };
}

const REQUIRED = ['id', 'title', 'category', 'lang', 'updated'];

/**
 * Lee content/<category>/<id>/<lang>.md. Devuelve guías y problemas.
 * errors: bloquean. warnings: informativos (traducciones faltantes).
 */
export function loadGuides() {
  const { languages, categories } = loadConfig();
  const catIds = new Set(categories.map((c) => c.id));
  const guides = [];
  const errors = [];
  const warnings = [];
  const contentDir = path.join(ROOT, 'content');
  const seen = new Map();

  if (!fs.existsSync(contentDir)) return { guides, errors, warnings };

  for (const catDir of fs.readdirSync(contentDir, { withFileTypes: true })) {
    if (!catDir.isDirectory()) continue;
    if (!catIds.has(catDir.name)) {
      errors.push(`content/${catDir.name}: categoría no declarada en categories.yaml`);
      continue;
    }
    const catPath = path.join(contentDir, catDir.name);
    for (const guideDir of fs.readdirSync(catPath, { withFileTypes: true })) {
      if (!guideDir.isDirectory()) continue;
      const langsFound = new Set();
      const gPath = path.join(catPath, guideDir.name);
      for (const file of fs.readdirSync(gPath)) {
        if (!file.endsWith('.md')) continue;
        const rel = `content/${catDir.name}/${guideDir.name}/${file}`;
        const { data, content } = matter(fs.readFileSync(path.join(gPath, file), 'utf8'));
        const missing = REQUIRED.filter((k) => data[k] === undefined || data[k] === '');
        if (missing.length) {
          errors.push(`${rel}: falta ${missing.join(', ')}`);
          continue;
        }
        if (!languages.supported.includes(data.lang)) {
          errors.push(`${rel}: idioma no soportado "${data.lang}"`);
          continue;
        }
        try {
          replaceMaps(content, () => '', { publicDir: path.join(ROOT, 'public') });
        } catch (e) {
          errors.push(`${rel}: mapa inválido: ${e.message}`);
          continue;
        }
        if (file !== `${data.lang}.md`) errors.push(`${rel}: el nombre del archivo debe ser ${data.lang}.md`);
        if (data.category !== catDir.name) errors.push(`${rel}: category "${data.category}" no coincide con la carpeta`);
        if (data.id !== guideDir.name) errors.push(`${rel}: id "${data.id}" no coincide con la carpeta`);
        const key = `${data.category}/${data.id}/${data.lang}`;
        if (seen.has(key)) {
          errors.push(`${rel}: id duplicado, ya existe en ${seen.get(key)}`);
          continue;
        }
        seen.set(key, rel);
        langsFound.add(data.lang);
        guides.push({
          id: String(data.id),
          category: data.category,
          lang: data.lang,
          title: String(data.title),
          order: undefined, // se asigna al final según `order` de la categoría
          updated: data.updated instanceof Date ? data.updated.toISOString().slice(0, 10) : String(data.updated),
          body: content.trim(),
          file: rel,
        });
      }
      for (const l of languages.supported) {
        if (!langsFound.has(l)) warnings.push(`content/${catDir.name}/${guideDir.name}: falta traducción ${l}`);
      }
    }
  }
  // Orden de progresión: lista `order` de cada categoría en categories.yaml (ids de guía).
  for (const cat of categories) {
    if (!cat.order) continue;
    const known = new Set(guides.filter((g) => g.category === cat.id).map((g) => g.id));
    for (const id of cat.order) {
      if (!known.has(id)) warnings.push(`categories.yaml: "${id}" está en el orden de ${cat.id} pero no tiene guía`);
    }
    for (const id of known) {
      if (!cat.order.includes(id)) warnings.push(`content/${cat.id}/${id}: no está en el orden de categories.yaml (irá al final)`);
    }
    for (const g of guides) {
      if (g.category === cat.id) {
        const i = cat.order.indexOf(g.id);
        g.order = i === -1 ? undefined : i;
      }
    }
  }
  return { guides, errors, warnings };
}
