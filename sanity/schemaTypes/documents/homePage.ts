import { defineField, defineType } from 'sanity';

/** Home page (a single document). The section order is fixed by the design */
export const homePage = defineType({
  name: 'homePage',
  title: 'Головна сторінка',
  type: 'document',
  groups: [
    { name: 'intro', title: 'Приклад секції', default: true },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    // One field per section, in the order of the page. The example section — delete with sections/intro.ts
    defineField({
      name: 'intro',
      title: 'Приклад секції',
      description: 'Секція-приклад із шаблону: заголовок, текст, кнопка і фото.',
      type: 'intro',
      group: 'intro',
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      description: 'Як сторінка виглядає в Google і в месенджерах. Порожні поля беруться з «Налаштування сайту».',
      type: 'seo',
      group: 'seo',
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Головна сторінка' }),
  },
});
