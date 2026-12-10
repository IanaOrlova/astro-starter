---
name: sanity-schema
description: Create or change a Sanity schema (section, document, object) so the client finds it clear and convenient to fill in. Use when adding a section, a new content type or fields in Sanity.
---

# Sanity schema for the client

Read `.claude/rules/sanity.md` first.

## Steps
1. **List the fields from the design:** every text, image, button, repeating element. Only what the client will certainly never change stays hardcoded in the component (agree in the plan).
2. **Required fields:** text is never required (`rules/sanity.md`); for images agree in the plan where a photo is required.
3. **Write the schema** in `sanity/schemaTypes/sections/<name>.ts` (section), `documents/` or `objects/`. Code comments in English; Studio labels (`title`, `description`, validation messages, groups, previews) in the project's language (FJELL: Ukrainian):
   ```ts
   import { defineType, defineField } from 'sanity';
   import { imageField } from '../helpers';

   export const about = defineType({
     name: 'about',
     title: 'Про нас',
     type: 'object',
     groups: [
       { name: 'content', title: 'Тексти', default: true },
       { name: 'media', title: 'Фото' },
       { name: 'settings', title: 'Налаштування' },
     ],
     fields: [
       defineField({
         name: 'title',
         title: 'Заголовок',
         description: 'Головний заголовок секції. Бажано до 60 символів.',
         type: 'string',
         group: 'content',
         // No max(): text length is only a recommendation in the description (rules/sanity.md)
       }),
       // Image: hotspot, alt field and the heavy-file warning are built into the helper
       imageField({
         name: 'image',
         title: 'Фото',
         description: 'Горизонтальне фото, від 1600px завширшки. Позначте точку фокусу — вона лишиться в кадрі на телефоні.',
         group: 'media',
         required: true,
       }),
       defineField({
         name: 'imagePosition',
         title: 'Фото зліва чи справа',
         type: 'string',
         options: { list: [{ title: 'Зліва', value: 'left' }, { title: 'Справа', value: 'right' }], layout: 'radio' },
         initialValue: 'left',
         group: 'settings',
       }),
     ],
     preview: { select: { title: 'title', media: 'image' }, prepare: ({ title, media }) => ({ title: title || 'Про нас', subtitle: 'Секція', media }) },
   });
   ```
4. **Register** the type in `sanity/schemaTypes/index.ts` and, if it's a section, add it to the page's sections.
5. **Query** in `src/lib/sanity/queries.ts` — only the needed fields; images with `asset->{ _id, url, metadata { dimensions, lqip } }`, `hotspot`, `crop`.
6. **Types** of the component props match the query projection. Handle optional fields: the section doesn't break if the client leaves something empty (design content in `src/data/*.ts`, types in `src/lib/types.ts`).
7. **Fill in:** upload the design texts and images to Sanity (`npm run sanity:seed` — add the section to `SECTIONS` in `scripts/sanity-seed.mjs`), so the client sees filled fields.

## Checklist
- [ ] Every field has a `title` and `description` in language clear to the client, with length and size hints.
- [ ] Required fields have `validation`; length limits where it matters for the layout.
- [ ] Images with `hotspot: true`, an `alt` field, a heavy-file warning (`imageField` from `sanity/schemaTypes/helpers.ts`).
- [ ] Fields are grouped; arrays and documents have a `preview`.
- [ ] Variants — `options.list` + `layout: 'radio'` with human labels.
- [ ] Links — a `link` object (internal page or external url), not a bare string.
- [ ] A document with SEO contains a `seo` object.
- [ ] Fields are filled with design content.
