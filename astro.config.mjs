// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import sanity from '@sanity/astro';
import { apiVersion, dataset, projectId } from './sanity/env.ts';
import { SITE } from './src/site.config.ts';

// This variant: Astro + Sanity (the no-Sanity variant lives in setup/static/).
// Production address — SITE.url in src/site.config.ts (and in public/robots.txt).

export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'never',
  integrations: [
    sanity({
      projectId,
      dataset,
      apiVersion,
      // Static site: data is fetched from the API at build time, without the CDN cache
      useCdn: false,
      // Studio for the client
      studioBasePath: '/admin',
    }),
    react(),
    sitemap({ filter: (page) => !page.includes('/admin') }),
  ],
  build: {
    // Small stylesheets are inlined into HTML, large ones go to a separate file
    inlineStylesheets: 'auto',
  },
});
