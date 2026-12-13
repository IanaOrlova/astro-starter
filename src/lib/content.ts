// Content layer: pages and layouts get their data only from here, never from Sanity or src/data directly.
// This variant: Astro + Sanity. Data comes from Sanity at build time; src/data/* is used only while
// a whole section (or document) is missing in Sanity — an emptied field stays empty on the site.
// The no-Sanity variant of this file lives in setup/static/ (npm run setup puts it here).
import { fetchHomePage, fetchPrivacyPage, fetchSettings } from './sanity/queries';
import { OG_HEIGHT, OG_WIDTH, ogImageUrl } from './sanity/image';
import * as home from '../data/home';
import { settings as settingsContent } from '../data/settings';
import { privacy } from '../data/privacy';
import type { HomePageData, PrivacyPageData, SeoData, SettingsData } from './types';

export { fallbackTexts } from '../data/settings';

/** A section's data from Sanity, or the design content while the section is missing there */
export function withDefaults<T extends object>(data: T | undefined | null, defaults: T): T {
  return data ?? defaults;
}

// Pages, the layout, llms.txt and the manifest all need the settings: the build fetches them once and shares
// the result. In dev every request reads Sanity again, so edits in Studio show up on reload.
let settingsRequest: Promise<SettingsData> | undefined;

export function getSettings(): Promise<SettingsData> {
  if (import.meta.env.DEV) return loadSettings();
  settingsRequest ??= loadSettings();
  return settingsRequest;
}

async function loadSettings(): Promise<SettingsData> {
  const data = await fetchSettings();
  if (!data) return settingsContent;
  return {
    ...data,
    requestPopup: withDefaults(data.requestPopup, settingsContent.requestPopup),
    notFound: withDefaults(data.notFound, settingsContent.notFound),
    leadForm: withDefaults(data.leadForm, settingsContent.leadForm),
  };
}

export async function getHomePage(): Promise<HomePageData> {
  const data = await fetchHomePage();
  return {
    intro: withDefaults(data?.intro, home.intro),
    seo: data?.seo ?? home.homeSeo,
  };
}

/** Privacy policy (/privacy): the Sanity document, or the template text while it is missing.
 *  Every page needs its title (the footer link): fetched once per build, like the settings */
let privacyRequest: Promise<PrivacyPageData> | undefined;

export function getPrivacyPage(): Promise<PrivacyPageData> {
  const load = async () => withDefaults(await fetchPrivacyPage(), privacy);
  if (import.meta.env.DEV) return load();
  privacyRequest ??= load();
  return privacyRequest;
}

export interface ShareImage {
  url: string;
  width: number;
  height: number;
  alt?: string;
}

/** Social share image (og:image, 1200×630): the page's own → the site default → public/og-default.png
    (a placeholder until the project's image is made; a relative URL, BaseLayout makes it absolute) */
export async function getShareImage(seo: SeoData, settings: SettingsData): Promise<ShareImage | undefined> {
  const source = [seo.ogImage, settings.ogImage].find((image) => image?.asset);
  if (!source) return { url: '/og-default.png', width: OG_WIDTH, height: OG_HEIGHT };
  return { url: ogImageUrl(source), width: OG_WIDTH, height: OG_HEIGHT, alt: source.alt };
}
