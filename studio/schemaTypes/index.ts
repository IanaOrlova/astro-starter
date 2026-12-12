import { homePage } from './documents/homePage';
import { leadSettings } from './documents/leadSettings';
import { settings } from './documents/settings';
import { button } from './objects/button';
import { leadForm } from './objects/leadForm';
import { navItem } from './objects/navItem';
import { seo } from './objects/seo';
import { intro } from './sections/intro';

export const schemaTypes = [
  // Documents
  homePage,
  settings,
  leadSettings,
  // Sections (one object schema per section, named like the component: sections/Intro.astro ↔ intro)
  intro,
  // Objects
  button,
  navItem,
  leadForm,
  seo,
];

/** Singleton documents: exist in a single instance, can't be created again or deleted */
export const singletonTypes = new Set(['homePage', 'settings', 'leadSettings']);
