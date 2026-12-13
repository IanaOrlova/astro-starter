// Content layer: pages and layouts get their data only from here.
// This variant: Astro only (no CMS). The content is the files in src/data/, edited by the developer.
import { getImage } from 'astro:assets';
import * as home from '../data/home';
import { settings } from '../data/settings';
import { privacy } from '../data/privacy';
import type { HomePageData, PrivacyPageData, SeoData, SettingsData } from './types';

export { fallbackTexts } from '../data/settings';

export async function getSettings(): Promise<SettingsData> {
  return settings;
}

export async function getHomePage(): Promise<HomePageData> {
  return {
    intro: home.intro,
    seo: home.homeSeo,
  };
}

export async function getPrivacyPage(): Promise<PrivacyPageData> {
  return privacy;
}

export interface ShareImage {
  url: string;
  width: number;
  height: number;
  alt?: string;
}

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

/** Social share image (og:image, 1200×630 jpg, cut to cover): the page's own → the site default → public/og-default.png
    (a placeholder until the project's image is made; relative URLs, BaseLayout makes them absolute) */
export async function getShareImage(seo: SeoData, siteSettings: SettingsData): Promise<ShareImage | undefined> {
  const source = seo.ogImage ?? siteSettings.ogImage;
  if (!source) return { url: '/og-default.png', width: OG_WIDTH, height: OG_HEIGHT };
  const image = await getImage({ src: source.src, width: OG_WIDTH, height: OG_HEIGHT, fit: 'cover', format: 'jpg' });
  return { url: image.src, width: OG_WIDTH, height: OG_HEIGHT, alt: source.alt };
}
