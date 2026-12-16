// GROQ queries: select only the needed fields. Add every new section with its image fields.
import { sanityClient } from './client';
import type { HomePageData, PrivacyPageData, SettingsData } from '../types';

/** Image projection: asset with dimensions and lqip, hotspot and crop */
const image = /* groq */ `{
  alt,
  hotspot,
  crop,
  asset->{ _id, url, metadata { dimensions, lqip } }
}`;

/** Video object (ui/VideoEmbed): use as  myVideo${video}  in a section projection */
export const video = /* groq */ `{ url, title, cover${image} }`;

const homePageQuery = /* groq */ `*[_id == "homePage"][0]{
  intro{ ..., image${image} },
  seo{ ..., ogImage${image} }
}`;

const privacyPageQuery = /* groq */ `*[_id == "privacyPage"][0]{
  title,
  updated,
  body,
  seo{ ..., ogImage${image} }
}`;

const settingsQuery = /* groq */ `*[_id == "settings"][0]{
  siteTitle,
  metaDescription,
  ogImage${image},
  nav[]{ label, href },
  menuButton,
  address,
  phone,
  email,
  footerNav[]{ label, href },
  facebook,
  instagram,
  youtube,
  requestPopup,
  notFound,
  leadForm
}`;

export async function fetchHomePage(): Promise<HomePageData | null> {
  return sanityClient.fetch<HomePageData | null>(homePageQuery);
}

export async function fetchSettings(): Promise<SettingsData | null> {
  return sanityClient.fetch<SettingsData | null>(settingsQuery);
}

export async function fetchPrivacyPage(): Promise<PrivacyPageData | null> {
  return sanityClient.fetch<PrivacyPageData | null>(privacyPageQuery);
}
