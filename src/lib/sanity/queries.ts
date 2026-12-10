// GROQ queries: select only the needed fields. Add every new section with its image fields.
import { sanityClient } from 'sanity:client';
import type { HomePageData, SettingsData } from '../types';

/** Image projection: asset with dimensions and lqip, hotspot and crop */
const image = /* groq */ `{
  alt,
  hotspot,
  crop,
  asset->{ _id, url, metadata { dimensions, lqip } }
}`;

const homePageQuery = /* groq */ `*[_id == "homePage"][0]{
  intro{ ..., image${image} },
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
