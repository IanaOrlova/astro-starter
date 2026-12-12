import { defineArrayMember, defineField, defineType } from 'sanity';
import { imageField } from '../helpers';

/** Site settings (a single document): menu, footer and contacts, default SEO */
export const settings = defineType({
  name: 'settings',
  title: 'Налаштування сайту',
  type: 'document',
  groups: [
    { name: 'menu', title: 'Меню', default: true },
    { name: 'footer', title: 'Контакти та футер' },
    { name: 'leads', title: 'Заявки' },
    { name: 'popup', title: 'Попап заявки' },
    { name: 'form', title: 'Форма заявки' },
    { name: 'notFound', title: 'Сторінка 404' },
    { name: 'seo', title: 'SEO за замовчуванням' },
  ],
  fields: [
    defineField({
      name: 'leadEmails',
      title: 'Куди надходять заявки',
      description:
        'Email-адреси, на які приходять заявки з усіх форм сайту. Можна вказати кілька. Зміни діють одразу після публікації — перезбирати сайт не потрібно. Якщо список порожній, заявки йдуть на резервну адресу розробника. Якщо лист не прийшов, перевірте папку «Спам».',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'string',
          validation: (rule) => rule.email().error('Перевірте адресу: має бути на зразок name@example.com'),
        }),
      ],
      group: 'leads',
      validation: (rule) => rule.max(5),
    }),
    defineField({
      name: 'nav',
      title: 'Пункти меню',
      description:
        'Посилання в шапці (на планшеті й телефоні — у меню за кнопкою ☰). Перетягуйте, щоб змінити порядок.',
      type: 'array',
      of: [defineArrayMember({ type: 'navItem' })],
      group: 'menu',
      validation: (rule) => rule.max(10),
    }),
    defineField({
      name: 'menuButton',
      title: 'Кнопка в мобільному меню',
      description: 'Кнопка внизу відкритого меню на планшеті й телефоні.',
      type: 'button',
      group: 'menu',
    }),
    defineField({
      name: 'address',
      title: 'Адреса',
      description: 'Під логотипом у футері. Бажано до 80 символів.',
      type: 'text',
      rows: 2,
      group: 'footer',
    }),
    defineField({
      name: 'phone',
      title: 'Телефон',
      description: 'У футері, натискання відкриває дзвінок. Формат «+38 000 000 00 00».',
      type: 'string',
      group: 'footer',
    }),
    defineField({
      name: 'email',
      title: 'Email',
      description: 'У футері, натискання відкриває поштову програму.',
      type: 'string',
      group: 'footer',
      validation: (rule) => rule.email().error('Перевірте адресу email'),
    }),
    defineField({
      name: 'footerNav',
      title: 'Меню у футері',
      description:
        'Посилання у футері (два стовпчики). Окремо від меню в шапці. Перетягуйте, щоб змінити порядок. Рекомендуємо парну кількість — до 10.',
      type: 'array',
      of: [defineArrayMember({ type: 'navItem' })],
      group: 'footer',
      validation: (rule) => rule.max(12),
    }),
    defineField({
      name: 'facebook',
      title: 'Facebook',
      description: 'Повне посилання на сторінку. Якщо порожнє — іконка не показується.',
      type: 'url',
      group: 'footer',
    }),
    defineField({
      name: 'instagram',
      title: 'Instagram',
      description: 'Повне посилання на профіль. Якщо порожнє — іконка не показується.',
      type: 'url',
      group: 'footer',
    }),
    defineField({
      name: 'youtube',
      title: 'YouTube',
      description: 'Повне посилання на канал. Якщо порожнє — іконка не показується.',
      type: 'url',
      group: 'footer',
    }),
    defineField({
      name: 'requestPopup',
      title: 'Попап «Залишити заявку»',
      description:
        'Вікно з формою, що відкривається кнопками «Залишити заявку» (у шапці та на першому екрані). Підписи полів форми, тексти помилок і повідомлення про успіх — ті самі, що у формі внизу головної сторінки (Головна → Форма заявки).',
      type: 'object',
      group: 'popup',
      options: { collapsible: false },
      fields: [
        defineField({
          name: 'title',
          title: 'Заголовок',
          description: 'Великий заголовок зліва від форми. Бажано до 50 символів.',
          type: 'string',
        }),
        defineField({
          name: 'text',
          title: 'Текст під заголовком',
          description: 'Коротко: що людина отримає після заявки. Бажано до 140 символів.',
          type: 'text',
          rows: 3,
        }),
      ],
    }),
    defineField({
      name: 'leadForm',
      title: 'Тексти форми заявки',
      description:
        'Підказки в полях, повідомлення про помилки, успіх і невдалу відправку. Однакові для всіх форм на сайті.',
      type: 'leadForm',
      group: 'form',
    }),
    defineField({
      name: 'notFound',
      title: 'Сторінка 404',
      description:
        'Показується, коли відвідувач відкрив посилання на сторінку, якої немає на сайті (помилка в адресі, старе посилання).',
      type: 'object',
      group: 'notFound',
      options: { collapsible: false },
      fields: [
        defineField({
          name: 'title',
          title: 'Заголовок',
          description: 'Великий заголовок по центру сторінки. Бажано до 40 символів.',
          type: 'string',
        }),
        defineField({
          name: 'text',
          title: 'Текст під заголовком',
          description: 'Одне-два речення: що сталося і куди перейти. Бажано до 140 символів.',
          type: 'text',
          rows: 2,
        }),
        defineField({
          name: 'buttonText',
          title: 'Текст кнопки',
          description: 'Кнопка веде на головну сторінку. Бажано до 25 символів.',
          type: 'string',
        }),
      ],
    }),
    defineField({
      name: 'siteTitle',
      title: 'Назва сайту',
      description: 'Додається до заголовків сторінок у Google, наприклад «Назва компанії».',
      type: 'string',
      group: 'seo',
    }),
    defineField({
      name: 'metaDescription',
      title: 'Опис для Google за замовчуванням',
      description: 'Для сторінок, де власний опис не заповнений. 120–160 символів.',
      type: 'text',
      rows: 3,
      group: 'seo',
    }),
    imageField({
      name: 'ogImage',
      title: 'Картинка для соцмереж за замовчуванням',
      description:
        'Показується, коли посиланням на сайт діляться в месенджерах і соцмережах. Рекомендовано 1200×630 px; інший розмір сайт обріже до 1200×630 навколо точки фокусу. Якщо порожньо — береться фото першого екрана головної.',
      group: 'seo',
    }),
  ],
  preview: {
    prepare: () => ({ title: 'Налаштування сайту' }),
  },
});
