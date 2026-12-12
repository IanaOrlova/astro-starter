import { defineArrayMember, defineField, defineType } from 'sanity';

/** Where the site's lead forms are sent (a single document, kept out of the public dataset) */
export const leadSettings = defineType({
  name: 'leadSettings',
  title: 'Заявки',
  type: 'document',
  fields: [
    defineField({
      name: 'emails',
      title: 'Куди надходять заявки',
      description:
        'Email-адреси, на які приходять заявки з усіх форм сайту. Можна вказати кілька. Зміни діють одразу після публікації — перезбирати сайт не потрібно. Якщо список порожній, заявки йдуть на резервну адресу розробника. Якщо лист не прийшов, перевірте папку «Спам». Адреси не видно відвідувачам сайту.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'string',
          validation: (rule) => rule.email().error('Перевірте адресу: має бути на зразок name@example.com'),
        }),
      ],
      validation: (rule) => rule.max(5),
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Заявки' }),
  },
});
