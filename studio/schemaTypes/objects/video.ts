import { defineField, defineType } from 'sanity';
import { imageField } from '../helpers';

/** YouTube / Vimeo video: the link, what it is about and a cover (ui/VideoEmbed on the site) */
export const video = defineType({
  name: 'video',
  title: 'Відео',
  type: 'object',
  fields: [
    defineField({
      name: 'url',
      title: 'Посилання на відео',
      description:
        'Скопіюйте адресу відео з YouTube або Vimeo, наприклад https://www.youtube.com/watch?v=… або https://vimeo.com/123456789. Відео завантажується лише після натискання — сторінка не сповільнюється.',
      type: 'url',
      validation: (rule) =>
        rule.uri({ scheme: ['https'] }).custom((url) => {
          if (!url) return true;
          return /youtube\.com|youtu\.be|vimeo\.com/.test(url) ? true : 'Підтримуються лише посилання YouTube і Vimeo';
        }),
    }),
    defineField({
      name: 'title',
      title: 'Про що відео',
      description:
        'Коротко, наприклад «Як ми працюємо». Не видно на сайті: це назва кнопки «Відтворити» для людей, які не бачать екран.',
      type: 'string',
    }),
    imageField({
      name: 'cover',
      title: 'Обкладинка',
      description:
        'Картинка до натискання «Відтворити», горизонтальна 16:9, бажано від 1600 px завширшки. Для YouTube можна не додавати — візьметься кадр із YouTube. Для Vimeo обов’язкова.',
    }),
  ],
  // Vimeo gives no cover by link: without one the block shows only a play button on a plain background
  validation: (rule) =>
    rule.custom((value: { url?: string; cover?: { asset?: unknown } } | undefined) =>
      value?.url && /vimeo\.com/.test(value.url) && !value.cover?.asset
        ? 'Для відео з Vimeo додайте обкладинку: Vimeo не дає її за посиланням'
        : true,
    ),
  preview: {
    select: { title: 'title', subtitle: 'url', media: 'cover' },
    prepare: ({ title, subtitle, media }) => ({ title: title || 'Відео', subtitle, media }),
  },
});
