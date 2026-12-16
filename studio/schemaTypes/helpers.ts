import { defineField, type StringRule, type TextRule } from 'sanity';
import { apiVersion } from '../../sanity/env';

/** Section color themes: the modes of the Figma "Color" collection (src/styles/tokens/theme.css) */
export const SECTION_THEMES = ['default', 'light', 'dark'] as const;
export type SectionTheme = (typeof SECTION_THEMES)[number];

/**
 * Section theme switch. Empty or "default" = the design colors; "light" / "dark" put
 * data-theme on the section, and every color token inside (background, text, buttons, fields) follows.
 */
export function themeField(group?: string) {
  return defineField({
    name: 'theme',
    title: 'Тема секції',
    description: 'Змінює фон секції і кольори тексту, кнопок, полів та іконок у ній. «Стандартна» — як у дизайні.',
    type: 'string',
    group,
    options: {
      list: [
        { title: 'Стандартна (як у дизайні)', value: 'default' },
        { title: 'Світла', value: 'light' },
        { title: 'Темна', value: 'dark' },
      ],
      layout: 'radio',
    },
    initialValue: 'default',
  });
}

interface ImageFieldOptions {
  name: string;
  title: string;
  description: string;
  group?: string;
  required?: boolean;
}

/**
 * Image field per project rules: hotspot + crop, optional alt,
 * a warning (not an error) for files that are too large.
 */
export function imageField({ name, title, description, group, required = false }: ImageFieldOptions) {
  return defineField({
    name,
    title,
    description,
    type: 'image',
    group,
    options: { hotspot: true },
    fields: [
      defineField({
        name: 'alt',
        title: 'Опис фото (alt)',
        description:
          'Що зображено на фото — для пошукових систем і людей, які не бачать екран. Якщо залишити порожнім, підставиться назва сторінки.',
        type: 'string',
      }),
    ],
    validation: (rule) => {
      const base = required ? rule.required().error('Додайте фото') : rule;
      return base.custom(async (image, context) => {
        const ref = (image as { asset?: { _ref?: string } } | undefined)?.asset?._ref;
        if (!ref) return true;
        // _ref format: image-<id>-<width>x<height>-<format>
        const [width] = (ref.split('-')[2] ?? '').split('x').map(Number);
        if (width > 5000) {
          return { message: 'Файл дуже великий — краще завантажити фото до 5000 px завширшки', level: 'warning' };
        }
        // The file size is not in the reference: read it from the asset document
        const size = await context
          .getClient({ apiVersion })
          .fetch<number | null>('*[_id == $id][0].size', { id: ref })
          .catch(() => null);
        return size && size > 5 * 1024 * 1024
          ? {
              message: 'Файл важчий за 5 МБ — сайт завантажуватиметься повільніше. Стисніть фото перед завантаженням',
              level: 'warning',
            }
          : true;
      });
    },
  });
}

/**
 * A soft check for SEO texts: a yellow warning (publishing still works) when the text is empty or its length is out of
 * the recommended range. Texts are never blocked (rules/sanity.md → Fields); this only tells the client what Google
 * will show. Pass `empty` only where an empty field is worth a warning (no useful fallback).
 */
export function seoText({ min, max, empty }: { min?: number; max: number; empty?: string }) {
  return <R extends StringRule | TextRule>(rule: R) =>
    rule.custom((value: unknown) => {
      const length = typeof value === 'string' ? value.trim().length : 0;
      const warn = (message: string) => ({ message, level: 'warning' as const });
      if (!length) return empty ? warn(empty) : true;
      if (min && length < min)
        return warn(`Коротше за ${min} символів (зараз ${length}): Google може замінити опис уривком зі сторінки.`);
      if (length > max) return warn(`Довше за ${max} символів (зараз ${length}): Google обріже текст.`);
      return true;
    });
}
