// Menu links are anchors of the home page sections (#about…). On any other page (404) they must
// lead to the home page: "#about" → "/#about". On the home page they stay as they are (no reload).
export function sectionHref(href: string | undefined, pathname: string): string | undefined {
  if (!href?.startsWith('#')) return href;
  return pathname === '/' ? href : `/${href}`;
}
