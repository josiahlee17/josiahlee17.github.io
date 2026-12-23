import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The deploy workflow sets SITE_URL, so moving to a custom domain needs no code change.
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  output: 'static',
  // Safari runs the scripts before a separate stylesheet has arrived, so the canvases read no colours and painted black.
  build: { inlineStylesheets: 'always' },
  integrations: [sitemap()],
});
