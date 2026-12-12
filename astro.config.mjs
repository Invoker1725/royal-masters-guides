import { defineConfig } from 'astro/config';

// SITE y BASE_PATH los define el workflow de GitHub Pages.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
});
