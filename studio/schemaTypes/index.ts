import { homePage } from './documents/homePage';
import { leadSettings } from './documents/leadSettings';
import { privacyPage } from './documents/privacyPage';
import { settings } from './documents/settings';
import { button } from './objects/button';
import { leadForm } from './objects/leadForm';
import { navItem } from './objects/navItem';
import { seo } from './objects/seo';
import { video } from './objects/video';
import { intro } from './sections/intro';

export const schemaTypes = [
  // Documents
  homePage,
  privacyPage,
  settings,
  leadSettings,
  // Sections (one object schema per section, named like the component: sections/Intro.astro ↔ intro)
  intro,
  // Objects
  button,
  navItem,
  leadForm,
  seo,
  video,
];

/** Singleton documents: exist in a single instance, can't be created again or deleted */
export const singletonTypes = new Set(['homePage', 'privacyPage', 'settings', 'leadSettings']);
