// Project-wide settings. Filled in by `npm run setup` at the start of a project.
export const SITE = {
  /** Project name: Studio title, fallbacks for alt texts and the logo label */
  name: 'Project',
  /** Production address (Cloudflare Pages or the client's domain). Also change it in public/robots.txt */
  url: 'https://example.pages.dev',
  /** <html lang>: the language of the Figma content */
  lang: 'uk',
  /** Country for the address in JSON-LD (ISO 3166-1 alpha-2) */
  country: 'UA',
  /** Browser UI color on phones and the web app background: the page background from the design (hex) */
  themeColor: '#ffffff',
  /** Test stage: the whole site is hidden from search results (links are still followed). false at launch */
  noindex: true,
} as const;
