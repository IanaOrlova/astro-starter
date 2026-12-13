// Menu links are anchors of the home page sections (#about…). On any other page (404) they must
// lead to the home page: "#about" → "/#about". On the home page they stay as they are (no reload).
export function sectionHref(href: string | undefined, pathname: string): string | undefined {
  if (!href?.startsWith('#')) return href;
  return pathname === '/' ? href : `/${href}`;
}

/** Links to other sites open in a new tab and pass no weight (rules/seo.md → Links); spread onto the <a> */
export function externalLinkAttrs(href: string | undefined): { target?: string; rel?: string } {
  return href && /^https?:\/\//.test(href) ? { target: '_blank', rel: 'nofollow noreferrer noopener' } : {};
}
