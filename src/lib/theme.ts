import type { SectionTheme } from './types';

/**
 * data-theme value for a section: only "light" / "dark" are written to the HTML.
 * Empty or "default" = no attribute, the section takes the :root (default) colors.
 */
export function sectionTheme(theme?: SectionTheme | null) {
  return theme === 'light' || theme === 'dark' ? theme : undefined;
}
