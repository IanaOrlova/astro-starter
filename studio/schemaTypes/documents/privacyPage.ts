import { defineArrayMember, defineField, defineType } from 'sanity';

/** Privacy policy page (/privacy, a single document). Linked from the lead form's consent note and the footer */
export const privacyPage = defineType({
  name: 'privacyPage',
  title: 'Політика конфіденційності',
  type: 'document',
  groups: [
    { name: 'content', title: 'Текст', default: true },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Заголовок сторінки',
      description: 'Великий заголовок угорі сторінки. Той самий текст стоїть у посиланні у футері.',
      type: 'string',
      group: 'content',
    }),
    defineField({
      name: 'updated',
      title: 'Рядок під заголовком',
      description: 'Наприклад «Редакція від 1 березня 2027 р.». Оновлюйте дату, коли змінюєте текст політики.',
      type: 'string',
      group: 'content',
    }),
    defineField({
      name: 'body',
      title: 'Текст політики',
      description:
        'Підзаголовки, абзаци, списки, посилання. Текст бажано погодити з юристом. Слова в [квадратних дужках] — місця для ваших даних: замініть їх.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [
            { title: 'Звичайний текст', value: 'normal' },
            { title: 'Підзаголовок', value: 'h2' },
            { title: 'Малий підзаголовок', value: 'h3' },
          ],
          lists: [
            { title: 'Список', value: 'bullet' },
            { title: 'Нумерований список', value: 'number' },
          ],
          marks: {
            decorators: [
              { title: 'Жирний', value: 'strong' },
              { title: 'Курсив', value: 'em' },
            ],
            annotations: [
              {
                name: 'link',
                type: 'object',
                title: 'Посилання',
                fields: [
                  {
                    name: 'href',
                    type: 'url',
                    title: 'Адреса',
                    description: 'https://…, mailto:… або tel:…',
                    validation: (rule) => rule.uri({ scheme: ['http', 'https', 'mailto', 'tel'] }),
                  },
                ],
              },
            ],
          },
        }),
      ],
      group: 'content',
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
    prepare: () => ({ title: 'Політика конфіденційності' }),
  },
});
