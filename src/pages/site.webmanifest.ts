// Web app manifest: name and icons when the site is added to a phone's home screen.
// Icons — public/icon-192.png and icon-512.png (the web clip from the design); colors — SITE.themeColor.
import type { APIRoute } from 'astro';
import { getSettings } from '../lib/content';
import { SITE } from '../../site.config.mjs';

export const GET: APIRoute = async () => {
  const settings = await getSettings();
  const manifest = {
    name: settings.siteTitle || SITE.name,
    short_name: SITE.name,
    lang: SITE.lang,
    start_url: '/',
    display: 'browser',
    background_color: SITE.themeColor,
    theme_color: SITE.themeColor,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
};
