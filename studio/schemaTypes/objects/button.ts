import { defineField, defineType } from 'sanity';

/** Button: text + where it leads (section anchor, page or external link) */
export const button = defineType({
  name: 'button',
  title: 'Кнопка',
  type: 'object',
  fields: [
    defineField({
      name: 'text',
      title: 'Текст кнопки',
      description: 'Коротко, 1–3 слова. Бажано до 30 символів.',
      type: 'string',
    }),
    defineField({
      name: 'href',
      title: 'Куди веде',
      description:
        'Якір секції на цій сторінці (наприклад, #request — форма заявки), адреса сторінки (/about) або повне посилання (https://…). Якщо залишити порожнім, кнопка нікуди не веде.',
      type: 'string',
      validation: (rule) =>
        rule.custom((value) => {
          if (!value) return true;
          return /^(#|\/|https?:\/\/|mailto:|tel:)/.test(value)
            ? true
            : 'Посилання має починатися з #, /, https://, mailto: або tel:';
        }),
    }),
  ],
  preview: {
    select: { title: 'text', subtitle: 'href' },
  },
});
