# Astro components

## Structure
```
src/
├─ components/
│  ├─ ui/        # universal minimum, carried from project to project
│  ├─ blocks/    # project-specific components: Card, FaqItem, ProductCard…
│  └─ sections/  # page sections: Hero, About, Faq… (each with its data type; with Sanity — its schema)
├─ layouts/      # BaseLayout (head, fluid.js, fonts, SEO), PageLayout
├─ pages/
├─ scripts/      # fluid.js, forms.js, form-submit.js, lenis-menu.js
└─ styles/       # tokens/, global.css
```

**Universal `ui/` minimum:** Button, Link (variant `underline` for a text call to action), Icon (`<Icon name="…">` from `src/assets/svg/`), ContentImage, StaticImage, Input (+ textarea) / Checkbox / RadioGroup, Modal, Marquee, VideoEmbed, Slider, Pagination, Breadcrumbs, MotionToggle ("pause animations").

**Style guide:** `src/pages/[styleguide].astro` → http://localhost:4321/styleguide, only in `npm run dev` (never built). Every ui component in its variants and states; a new or changed ui component gets its block there, and its screenshots are checked there.

- **Headings and text are plain tags with a text style class**, no wrapper components: `<h1 class="title-h2">`, `<p class="body-md">`. The tag is for SEO, the class is for the look.
- **Container** is the `.container` class, no component.
- **A whole form** (fields, button, success / fail, spam-protection fields) is a block in `blocks/` (`LeadForm`). The section only places it and sets its width with a class. The fields inside are `ui/` components (`Input`, `RadioGroup`), so other forms can be built from them.

## Section structure: section → container → content
All section content lives in `.container` (`src/styles/fluid.css`):
```astro
<section class="about">
  <div class="about_bg">…</div>            <!-- full-width background — outside the container -->
  <div class="about_inner container">…</div>  <!-- all content — inside -->
</section>
```
- **Desktop:** width = 12 Figma columns (`--container-width-12col`, currently 1420), centered.
- **Tablet / mobile:** 100% width + side padding `--container-padding-left-right` from Figma (currently 40 / 20).
- The section sets no side padding itself: only vertical (`--section-padding-*`) and the background.
- Outside the container — only what the design takes to the screen edge: background photos, edge-to-edge photos (like the CTA half-screen image). Text and elements next to such a photo still align to the container edge.

## Names
- File — PascalCase: `MiniCourse.astro`.
- Root class — a block per the methodology: `mini-course`; elements — `mini-course_title`.
- Section: `sections/About.astro` ↔ data `about` (type `AboutData` in `lib/types.ts`; with Sanity — schema `about`) ↔ class `about`.

## Props and attributes
- Every component accepts **any attributes** and forwards them to the root element (like a custom element in Webflow):
  ```astro
  ---
  interface Props extends astroHTML.JSX.HTMLAttributes {
    variant?: 'default' | 'big';
  }
  const { variant = 'default', class: className, ...rest } = Astro.props;
  ---
  <div class:list={['card', variant !== 'default' && `type--${variant}`, className]} {...rest}>
    <slot />
  </div>
  ```
- **Variants** — the `variant` prop (and other explicit props) → modifier `type--big`. All variants and modifications come from Figma components.
- Props are typed with `interface Props`.

## Slot or props
- **`<slot>`** when:
  - the number of children is unknown (faq items, cards in a list);
  - the content is arbitrary markup.
- **Props** when the structure is fixed (title, text, image).
- A child with many settings (Button) inside a parent: the parent takes **an object**, not a dozen props:
  ```astro
  <Hero title="…" button={{ text: 'Sign up', href: '/form', variant: 'primary' }} />
  ```
- If the parent's design has no components inside — plain elements.

## Before development (required part of the task plan)
1. Component list: new / reused / modified.
2. Componentization depth: what is a separate component and what is markup inside.
3. What is configured via props, which variants.
<!-- sanity:start -->
4. What the client edits in Sanity, which variants they switch themselves (e.g. "image left / right").
<!-- sanity:end -->
<!-- static:start -->
4. What goes into `src/data` (texts, lists) and `src/data/images.ts` (images).
<!-- static:end -->

## Component checklist
- Clear name, sensible folder.
- Attributes forwarded to the root (`...rest`).
- All states from `rules/css.md` (hover, pressed, focus, disabled).
- Styles — `<style is:global>` with `@layer components { … }` inside, no `!important` (`rules/css.md` → "Layers").
- Component script — a single `<script>` in the same file (see `rules/scripts.md`).
- Semantic root tag (`section`, `article`, `nav`, `header`, `footer`, `ul/li`…).
- Repeating items (FAQ, cards, stages…) — `<ul>` + `<li>` around each item, the component inside the `<li>` (`rules/seo.md` → Semantics).
