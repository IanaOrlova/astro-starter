// @ts-check
// This variant: Astro only (no CMS).
// Production address — SITE.url in src/site.config.ts (and in public/robots.txt).
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/site.config.ts';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'never',
  integrations: [sitemap()],
  build: {
    // Small stylesheets are inlined into HTML, large ones go to a separate file
    inlineStylesheets: 'auto',
  },
});
