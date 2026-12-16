// Content types of the pages and the site settings.
// sanity:start
// They match the projections in lib/sanity/queries.ts.
// sanity:end
// All fields are optional: a section doesn't break if a field is left empty.
import type { ContentImage } from './content-image';
import type { PortableTextBlock } from './portable-text';

export type { ContentImage };

/** A YouTube / Vimeo video (ui/VideoEmbed); Sanity object "video" */
export interface VideoData {
  url?: string;
  /** What the video is about: the play button's and the player's name for screen readers */
  title?: string;
  /** Own cover; without it YouTube gives its frame, Vimeo needs one */
  cover?: ContentImage;
}

/** Section color themes = modes of the Figma "Color" collection (tokens/theme.css) */
export type SectionTheme = 'default' | 'light' | 'dark';

export interface ButtonData {
  text?: string;
  href?: string;
}

export interface NavItemData {
  label?: string;
  href?: string;
}

/** Example section (sections/Intro.astro): delete together with it */
export interface IntroData {
  /** Section color theme; empty / "default" = as in the design */
  theme?: SectionTheme;
  eyebrow?: string;
  title?: string;
  text?: string;
  button?: ButtonData;
  image?: ContentImage;
}

export interface FaqItemData {
  question?: string;
  answer?: string;
}

/** Lead form texts (blocks/LeadForm) */
export interface LeadFormData {
  namePlaceholder?: string;
  phonePlaceholder?: string;
  emailPlaceholder?: string;
  commentPlaceholder?: string;
  formatLabel?: string;
  formatOptions?: string[];
  submitText?: string;
  /** Personal data consent: the label of the required checkbox above the button */
  consentText?: string;
  /** Link to the privacy policy at the end of the consent label */
  consentLinkText?: string;
  /** Error when the consent box is left unchecked */
  errorConsent?: string;
  waitingText?: string;
  errorName?: string;
  errorPhone?: string;
  errorEmailEmpty?: string;
  errorEmail?: string;
  successTitle?: string;
  successText?: string;
  failText?: string;
}

export interface SeoData {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: ContentImage;
  noindex?: boolean;
}

/** Privacy policy page (/privacy) */
export interface PrivacyPageData {
  title?: string;
  /** A line under the title, e.g. the edition date */
  updated?: string;
  /** Rich text: headings, paragraphs, lists, links */
  body?: PortableTextBlock[];
  seo?: SeoData;
}

export interface HomePageData {
  intro?: IntroData;
  seo?: SeoData;
}

export interface SettingsData {
  siteTitle?: string;
  metaDescription?: string;
  /** Default share image (OG) */
  ogImage?: ContentImage;
  nav?: NavItemData[];
  menuButton?: ButtonData;
  address?: string;
  phone?: string;
  email?: string;
  footerNav?: NavItemData[];
  facebook?: string;
  instagram?: string;
  youtube?: string;
  requestPopup?: { title?: string; text?: string };
  notFound?: { title?: string; text?: string; buttonText?: string };
  /** Lead form texts: the popup and every form on the site */
  leadForm?: LeadFormData;
}
