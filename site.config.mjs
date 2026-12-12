// Project settings: name, language, the site's address, search visibility.
// The only place to change them; `npm run setup` fills the project values, `npm run connect` the workers.dev subdomain.
// Used by astro.config.mjs (canonical, sitemap), BaseLayout (lang, robots meta, theme color), src/pages/robots.txt.ts,
// the manifest and llms.txt.
//
// Two environments, chosen by SITE_ENV at build time (GitHub Actions sets it, see .github/workflows/deploy.yml):
//   production (default) — branch main → Worker "<worker>": the live site;
//   staging              — branch dev  → Worker "<worker>-staging": work in progress, never indexed.
// sanity:start
// With Sanity each environment also reads its own dataset (SITE_DATASET below: production / staging),
// used by src/lib/sanity/client.ts.
import { dataset, STAGING_DATASET } from './sanity/env.ts';
// sanity:end

export const SITE = {
  /** Project name: Studio title, fallbacks for alt texts and the logo label */
  name: 'Project',
  /** <html lang>: the language of the Figma content */
  lang: 'uk',
  /** Country for the address in JSON-LD (ISO 3166-1 alpha-2) */
  country: 'UA',
  /** Browser UI color on phones and the web app background: the page background from the design (hex) */
  themeColor: '#ffffff',
};

export const IS_STAGING = globalThis.process?.env?.SITE_ENV === 'staging';

/** Worker name in wrangler.jsonc (the test one is "<name>-staging") */
const WORKER = 'project';
/** The Cloudflare account's workers.dev subdomain (Cloudflare → Workers & Pages → Subdomain) */
const WORKERS_SUBDOMAIN = 'example';

/** Production address. With a custom domain: put it here (and attach the domain to the Worker in Cloudflare) */
const PRODUCTION_URL = `https://${WORKER}.${WORKERS_SUBDOMAIN}.workers.dev`;
const STAGING_URL = `https://${WORKER}-staging.${WORKERS_SUBDOMAIN}.workers.dev`;

export const SITE_URL = IS_STAGING ? STAGING_URL : PRODUCTION_URL;

/** Test stage: the whole site is hidden from search results, links are still followed. Set to false at launch
 *  (staging stays hidden anyway) */
const PRODUCTION_NOINDEX = true;
export const SITE_NOINDEX = IS_STAGING || PRODUCTION_NOINDEX;
// sanity:start

/** Sanity dataset the build reads */
export const SITE_DATASET = IS_STAGING ? STAGING_DATASET : dataset;
// sanity:end
