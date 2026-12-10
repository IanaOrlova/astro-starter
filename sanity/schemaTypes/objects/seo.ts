import { defineField, defineType } from 'sanity';
import { imageField } from '../helpers';

/** Page SEO. Empty fields fall back to Site settings */
export const seo = defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  fields: [
    defineField({
      name: 'metaTitle',
      title: 'Заголовок для Google',
      description: 'Показується у вкладці браузера та в результатах пошуку. Оптимально 50–60 символів.',
      type: 'string',
      validation: (rule) => rule.max(70).warning('Google обріже заголовок, довший за ~60 символів'),
    }),
    defineField({
      name: 'metaDescription',
      title: 'Опис для Google',
      description: 'Текст під заголовком у результатах пошуку. Оптимально 120–160 символів.',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(180).warning('Google обріже опис, довший за ~160 символів'),
    }),
    imageField({
      name: 'ogImage',
      title: 'Картинка для соцмереж',
      description:
        'Показується, коли посиланням діляться в месенджерах і соцмережах. Рекомендовано 1200×630 px; інший розмір сайт обріже навколо точки фокусу. Якщо порожньо — картинка з налаштувань сайту.',
    }),
    defineField({
      name: 'noindex',
      title: 'Сховати від пошукових систем',
      description: 'Увімкніть, лише якщо сторінка не повинна з’являтися в Google.',
      type: 'boolean',
      initialValue: false,
    }),
  ],
});
