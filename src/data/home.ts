// Home page content, one object per section. Texts in the project's language (from the Figma design).
// Images are not here: a section takes its design image from data/images.ts.
// sanity:start
// With Sanity: used only while a whole section is missing in Sanity (lib/content.ts → withDefaults);
// scripts/sanity-seed.mjs uploads the same content.
// sanity:end
// static:start
// This is the site's content, edited by the developer.
// static:end
import type { IntroData, SeoData } from '../lib/types';

/** Example section: delete together with sections/Intro.astro */
export const intro = {
  eyebrow: 'Шаблон працює',
  title: 'Приклад секції',
  text: 'Заголовок, текст, кнопка і зображення з токенів макета. Видаліть цю секцію, коли зверстаєте першу справжню.',
  button: { text: 'Залишити заявку', href: '#request' },
} satisfies IntroData;

export const homeSeo = {} satisfies SeoData;
