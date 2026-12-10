# Sanity CMS

Studio is embedded in the site at `/admin` (`@sanity/astro` + `@astrojs/react`). The site is static: publish in Sanity → webhook (a Cloudflare Pages deploy hook) → rebuild on Cloudflare.
Goal — **the client changes texts and images themselves**, without breaking anything and without asking the developer.

## Structure
```
sanity/
├─ schemaTypes/
│  ├─ documents/   # page, post, settings (singleton), redirect…
│  ├─ sections/    # one object schema per section: hero, about, faq…
│  └─ objects/     # seo, link, button, imageWithAlt…
└─ structure.ts    # a convenient Studio menu for the client
src/lib/sanity/    # client, GROQ queries, image helpers
```
- Section = component `sections/About.astro` + schema `about` with the same name.
- A page is a document with an array of sections (page builder), so the client can reorder blocks if agreed.
- `settings` is a singleton: contacts, socials, default OG, footer texts.

## Fields — for the client, not the developer
- **Studio labels are in the project's language** (`SITE.lang`): field `title`, `description`, validation messages, group titles, previews. Code comments in schema files are in English.
- **Every field has a clear `title` and `description`** in the client's language: what it is, where it appears on the site, recommendations (text length, image size).
  ```ts
  defineField({
    name: 'title',
    title: 'Заголовок секції',
    description: 'Великий заголовок над картками. Бажано до 60 символів.',
    type: 'string',
  })
  ```
- **Text fields are never required.** The client may leave any text empty, and the site then simply doesn't show that element (components render text only when it is filled). **Text has no length validation either** (no `max`, no blocking errors): the client may need a longer text. The recommended length goes into the description as advice: «Бажано до N символів». Count limits stay only on lists whose count the layout depends on (menu items, list items).
- **Image fields:** required only where the layout breaks without a photo (agree in the plan).
- **Lists with a count fixed by the layout** (e.g. a 2-column grid of exactly 6 cards): `options.disableActions: ['add', 'addBefore', 'addAfter', 'remove', 'duplicate', 'copy']` + `validation: rule.length(N)`. The client edits and reorders items but can't add or remove them; the description says why. Such lists must be seeded, since the client can't create items.
- **Defaults** from `src/data/*.ts` (through `withDefaults` in `src/lib/content.ts`) are used only when a whole section is missing in Sanity (before seeding), never field by field: an emptied field stays empty on the site.
- Group fields (`groups` / `fieldsets`): content, media, settings, SEO.
- Variants the client switches — `options.list` with clear labels and `layout: 'radio'`.
- **Section theme** (the modes of the Figma `Color` collection: default / light / dark): `themeField()` from `sanity/schemaTypes/helpers.ts`, in a «Налаштування» group if the schema has groups; the component puts `data-theme={sectionTheme(data.theme)}` (`src/lib/theme.ts`) on its `<section>`. Only for sections with a solid background whose colors come from the theme tokens; sections with a full-size photo background (text in `text-always-*`) don't get it. Check every section in all three themes (screenshots) before handing it over.
- A `preview` on documents and array items, so the client sees what is where.
- **Fields are not empty from the start:** after creating a schema, upload the current design content to Sanity (`npm run sanity:seed`, texts from `src/data/*.ts`; add the section to `SECTIONS` in the script), so the client edits ready content instead of filling from scratch.

## Images
- Type `image` with `options: { hotspot: true }` (the client picks the focal point and crop).
- An `alt` field (string) — **not required**: if empty, the site uses `{Page title} - N`. The field description explains why alt matters.
- A validation warning (`warning`, not error) for heavy files: over 5 MB or wider than 5000px.
- Output only via `<ContentImage>` (with the design image as `fallback`); images from project files — via `<StaticImage>` (`rules/seo.md` → Images).

## SEO
A `seo` object on every page and CMS document: `metaTitle`, `metaDescription`, `ogImage`, `noindex`. Empty fields → defaults from `settings` and the page title.

## Redirects
A `redirect` document (`from`, `to`, `permanent`): the client adds 301s without the developer. At build time we generate `public/_redirects` for Cloudflare Pages (same format; keep the `/admin/*` rewrite for Studio).

## Lists and pagination
- Pagination via Astro `paginate()`, looks like: `← 1 … 10 11 12 … 24 →`.
- If everything fits on one page — no pagination.
- Arrows are disabled on the first and last page.
- On navigation — scroll to the top of the list.
- An empty list — an empty state with text.

## Breadcrumbs
Generated from the page structure. The last item is not clickable, one line with `…` at the end.

## GROQ
- Queries live in `src/lib/sanity/queries.ts`, select only the needed fields (projection).
- Images are queried with `asset->{ _id, url, metadata { dimensions, lqip } }`, hotspot and crop.
- No secrets in code: tokens only in `.env` (`SANITY_API_READ_TOKEN`, `SANITY_API_WRITE_TOKEN`), filled in by the user.
