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
  // Every link of the site is fetched in the background when the mouse is over it (or it gets keyboard focus):
  // the next page opens almost at once. Page transitions themselves: global.css → "Page transitions"
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  build: {
    // Small stylesheets are inlined into HTML, large ones go to a separate file
    inlineStylesheets: 'auto',
  },
});
