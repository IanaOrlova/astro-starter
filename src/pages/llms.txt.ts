// /llms.txt — a short Markdown summary of the site for AI assistants (https://llmstxt.org):
// H1 with the site name, a one-line summary, then links. Built at build time from the site settings.
import type { APIRoute } from 'astro';
import { getSettings } from '../lib/content';
import { SITE } from '../../site.config.mjs';

export const GET: APIRoute = async ({ site }) => {
  const settings = await getSettings();
  const base = site?.toString().replace(/\/$/, '') ?? '';
  const url = (href: string) => (href.startsWith('#') ? `${base}/${href}` : href);

  const sections = (settings.nav ?? [])
    .filter((item) => item.label && item.href)
    .map((item) => `- [${item.label}](${url(item.href!)})`);
  const contacts = [
    settings.address && `- Адреса: ${settings.address}`,
    settings.phone && `- Телефон: ${settings.phone}`,
    settings.email && `- Email: ${settings.email}`,
  ].filter(Boolean);

  const body = [
    `# ${settings.siteTitle || SITE.name}`,
    settings.metaDescription && `> ${settings.metaDescription}`,
    sections.length > 0 && `## Розділи сайту\n\n${sections.join('\n')}`,
    contacts.length > 0 && `## Контакти\n\n${contacts.join('\n')}`,
    `## Інше\n\n- [Головна сторінка](${base}/)\n- [Карта сайту](${base}/sitemap-index.xml)`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return new Response(body + '\n', { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
