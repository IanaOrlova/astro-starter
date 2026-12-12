// @ts-check
// The site's address comes from site.config.mjs (production or staging, by SITE_ENV).
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { SITE_URL } from './site.config.mjs';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'never',
  integrations: [sitemap()],
  build: {
    // Small stylesheets are inlined into HTML, large ones go to a separate file
    inlineStylesheets: 'auto',
  },
});
