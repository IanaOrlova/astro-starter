import { defineField, defineType } from 'sanity';
import { imageField, themeField } from '../helpers';

/** EXAMPLE SECTION (sections/Intro.astro): delete together with it when the first real section is built */
export const intro = defineType({
  name: 'intro',
  title: 'Приклад секції',
  type: 'object',
  groups: [
    { name: 'content', title: 'Тексти', default: true },
    { name: 'media', title: 'Фото' },
    { name: 'settings', title: 'Налаштування' },
  ],
  fields: [
    defineField({
      name: 'eyebrow',
      title: 'Надзаголовок',
      description: 'Короткий підпис над заголовком. Бажано до 40 символів.',
      type: 'string',
      group: 'content',
    }),
    defineField({
      name: 'title',
      title: 'Заголовок',
      description: 'Головний заголовок сторінки. Бажано до 60 символів.',
      type: 'string',
      group: 'content',
    }),
    defineField({
      name: 'text',
      title: 'Текст',
      description: 'Абзац під заголовком. Бажано до 200 символів.',
      type: 'text',
      rows: 3,
      group: 'content',
    }),
    defineField({
      name: 'button',
      title: 'Кнопка',
      description: 'Текст і посилання кнопки. Посилання «#request» відкриває попап із формою заявки.',
      type: 'button',
      group: 'content',
    }),
    imageField({
      name: 'image',
      title: 'Фото',
      description:
        'Фото поруч із текстом (на планшеті й телефоні — під текстом). Від 1600 px завширшки. Позначте точку фокуса.',
      group: 'media',
    }),
    themeField('settings'),
  ],
  preview: {
    select: { title: 'title', media: 'image' },
    prepare: ({ title, media }) => ({ title: title || 'Приклад секції', subtitle: 'Секція', media }),
  },
});
