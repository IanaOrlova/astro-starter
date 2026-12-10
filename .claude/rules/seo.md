# SEO, accessibility, images, fonts

## Semantics — from day one
Fixing it later takes long. Every section is a `<section>` with a heading; navigation — `<nav>`; lists — `<ul>/<li>`; cards — `<article>`; one `<h1>` per page; heading levels don't skip. The tag sets the meaning, the text style class sets the look.
- **Any set of repeating items is a list:** the wrapper is `<ul>` (`<ol>` if the order matters), every item is an `<li>`, and the component (`<details>`, `<article>`, a card) goes inside the `<li>`. This covers FAQ items, cards, stages, features, menu and footer links, socials — never a bare `<div>` around repeated components. Lists are reset in `global.css` (no padding, no markers), so the layout doesn't change.

## Head (BaseLayout)
- `<html lang="…">` — the language of the Figma content. With more than one locale — `hreflang`.
- `<title>` and `<meta name="description">` — on every page and every CMS document (`seo` object in the page data, with a fallback to the site settings).
- OG: `og:title`, `og:description`, `og:image` (default from `settings`), `twitter:card`.
- Favicon (svg + ico) and `apple-touch-icon`.
- JSON-LD (Organization, BreadcrumbList, Article) — **agreed with the client**, data from the site settings.

## Indexing
- `@astrojs/sitemap` → `sitemap.xml`.
- `robots.txt`: `/admin` disallowed, sitemap listed.
- Cloudflare preview and branch deploys (`<hash>.<project>.pages.dev`) and `/admin` → `X-Robots-Tag: noindex` (in `public/_headers`). Only the production domain is indexed.
- Content important for indexing is **not hidden** in modals, "read more" or `display: none` on load.
- No extra breakpoints, locales or e-commerce without a critical need.

## Breadcrumbs
Above `<h1>`, not duplicated on the page, the last item (current page) is not a link, one line with `…`. Plus BreadcrumbList in JSON-LD.

## Links (`<Link>`)
- Every link has a real `href`.
- Links are descriptive. No text (icon, image) — `aria-label`. Uninformative text ("Read more") — `aria-label` with context.
- External links: `target="_blank" rel="nofollow noreferrer noopener"` — the component adds it.
- An action is a `<button>`, navigation is an `<a>`.

## Images
Two components:

| What | Component | Output |
|---|---|---|
| **Content images** (photos that belong to the page data) | `<ContentImage image={…} fallback={designImages.…}>` | with Sanity: `<img srcset>` via the Sanity CDN with `auto=format` (the CDN picks avif / webp / jpg by the browser's `Accept` header, one URL); the design image while Sanity has none. Without Sanity: the design image via `<StaticImage>` |
| **Decor and other project files** | `<StaticImage>` | `<picture>`: avif + webp `<source>`, the original format in `<img>` (static files can't negotiate the format, so the browser picks the lightest one it supports) |

- Never `<Image>` from `astro:assets` in layout: it outputs one format (webp), without avif. `<Picture>` is used only inside `StaticImage`.
- `sizes` = the real rendered width per breakpoint. An image wider than the screen (`object-fit: cover` on a tall section, decor in Figma px) gets more than `100vw` (rendered width ÷ viewport), otherwise it loads too small and looks blurry.
- Width up to **2560**, never larger than the original; with Sanity — hotspot and crop respected.
- `width` and `height` from the image metadata; if a wrapper sets the proportions — `aspect-ratio` on it (against CLS).
- `loading="lazy"` for everything **except hero and marquees**: those get `loading="eager" fetchpriority="high"`.
- Alt: from the data (Sanity or `src/data/images.ts`); if empty — the pattern `{Page title} - N` (N — image number on the page).
- **No `title` on images:** the browser shows it as a tooltip next to the cursor on hover (agreed with the user). Alt is enough for SEO and accessibility.
- `draggable="false"`.
- Decor: `alt=""` + `aria-hidden="true"`.
- **SVG as markup**, not as an image: `import Logo from '../icons/logo.svg'` → `<Logo />`.

## Fonts
- Only **self-hosted** woff2 (Astro Fonts API / Fontsource), not Google Fonts via link.
- Load **only the weights in use**.
- `font-display: swap`.
- `preload` for the font visible in the hero.
- `font-family` on `body` (via `--font-primary`), not on every element.

## Accessibility
- Visible `:focus-visible` on all interactive elements.
- Skip link: the first element of `<body>` is «Перейти до змісту» → `#main` (`<main id="main" tabindex="-1">`), visible only on keyboard focus; a click moves focus to `<main>` (Lenis handles anchors itself). Lives in `BaseLayout`.
- Modals — `<dialog>` with focus return.
- Icon buttons — `aria-label`. Decorative svg — `aria-hidden="true"`.
- Form fields — `<label>` (visible or `sr-only`).
- `prefers-reduced-motion` is respected.

## Performance
- Check Lighthouse (PageSpeed) regularly, not only at the end.
- Third-party code — at the end of `<body>`, `async` / `defer`, chats delayed (`rules/scripts.md`).
- No CDN requests for small libraries.

## At the end of the work
- Unused styles and scripts removed.
<!-- sanity:start -->
- 301 redirects configured (`redirect` documents in Sanity).
<!-- sanity:end -->
<!-- static:start -->
- 301 redirects configured (`public/_redirects`).
<!-- static:end -->
- Sitemap generated, robots.txt checked.
- **The user** adds the sitemap to Google Search Console.
