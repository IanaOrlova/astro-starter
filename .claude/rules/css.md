# CSS: units, styles, animations

## Style structure
- `src/styles/tokens/*.css`: tokens (generated, never edited by hand).
- `src/styles/global.css`: layer order, reset, base styles, utilities. Imported once in the base layout.
- Blocks and elements go in the component's `<style is:global>`. Styles for a single page live in that page.
- **Styles only via classes, like in Webflow:** no Astro scoped styles, so the HTML has no service `astro-xxxx` / `data-astro-cid-*` and selectors have no suffixes. Isolation comes from the methodology: every selector starts with its block's class (`.hero_…`), there are no bare tag selectors. `:global()` is not needed.

## Layers (`@layer`) — style priority
The order is declared once (first in BaseLayout's `<head>` and at the top of `global.css`), **the same for every project**:
```css
@layer tokens, reset, base, vendor, typography, components, utilities;
```
The further right a layer is, the stronger it is, **regardless of selector specificity**. That is why a utility overrides a component style without `!important`.

| Layer | What goes in | Where |
|---|---|---|
| `tokens` | `:root` and `[data-theme]` variables, animation tokens | `fluid.css`, `tokens/*` (generator), top of `global.css` |
| `reset` | browser style reset | `global.css` |
| `base` | base tag styles, `.wrapper`, focus, autofill, scrollbar, reduced-motion | `global.css` |
| `vendor` | **third-party library CSS** (Lenis, Swiper, widgets): weaker than our components | `global.css` or `@import '…' layer(vendor);` |
| `typography` | Figma text styles (`.title-h2`, `.body-md`) | `tokens/text.css` (generator) |
| `components` | `.container` and all component styles | `fluid.css`, components' `<style is:global>` |
| `utilities` | utilities (`flex-v`, `gap-*`, `w-col-*`, `text-default-secondary`, `desktop-hide`…) | `global.css`, `tokens/utilities.css`, `tokens/width.css` |

- **Component styles go entirely inside `@layer components`:**
  ```astro
  <style is:global>
    @layer components {
      .about { … }
      .about_title { … }
    }
  </style>
  ```
  CSS outside a layer beats every layer, utilities included. The `post-edit` hook checks this.
- **No `!important`.** Inside layers it works in reverse (the lower layer wins), so only three exceptions remain in `base`: `prefers-reduced-motion`, paused animations (`[data-motion='paused']`) and `:-webkit-autofill` (we override the browser's own styles). The hook flags any other.
- A new library with its own CSS is imported into the `vendor` layer, not as a plain import.
- `@font-face` (Fontsource) stays outside layers: nothing to conflict with.

## Units
| What | Unit |
|---|---|
| Any size (fonts, spacing, radii, widths) | tokens → `var(--size-N)` → `calc(N / 16 * 1rem * var(--fluid-scale))` |
| Depends on screen height (full-screen section) | `svh` / `dvh`, **not `vh`**: on mobile `vh` ignores the address bar |
| Depends on screen width | `vw` |
| Depends on font size (letter-spacing) | `em` |
| line-height | unitless |
| Under 4px (borders, outline) | `px` |
| Media queries | `px`: 991 / 479 |

Bare `px` ≥ 4 are forbidden (the `post-edit` hook warns).

## Media queries
```css
/* tablet + mobile */  @media (max-width: 991px) {}
/* tablet only */      @media (min-width: 480px) and (max-width: 991px) {}
/* mobile */           @media (max-width: 479px) {}
```
Desktop-first, like Webflow. No other breakpoints without a critical need.

## Base styles (ported from `_source/style.css`)
- Headings, `p`, `blockquote`, `label` inherit the font and have no margins. The look comes from a text style class.
- `a` inherits color; links inside text (`:is(h1…h6, p) a`) are underlined.
- `svg { display: block; width: 100%; height: 100%; }`.
- `a, button, input { touch-action: manipulation; }`.
- `body`: font smoothing, `overscroll-behavior: none`, `font-family: var(--font-primary)`.
- Input autofill (`:-webkit-autofill`) — **in input token colors**, not hardcoded.
- Scrollbar — per design, colors from tokens.
- Rich text (`[data-rich-text]`): the first element has no top margin, the last has no bottom margin.
- **Focus:** not `*:focus { outline: none }`, but `:focus:not(:focus-visible) { outline: none; }` + a visible `:focus-visible` style.
- Images are not draggable: `img { -webkit-user-drag: none; user-select: none; }`, plus `draggable="false"` in the component.
- Page wrapper: `.wrapper { overflow: clip; }` (not `hidden`, so `position: sticky` works).
- `button_text`: `text-box-trim: trim-both; text-box-edge: cap alphabetic; line-height: 1;`.
- Form fields on touch screens: `@media (pointer: coarse) { font-size: max(1rem, var(--font-placeholder)) }`. iOS Safari zooms the page into a field with text under 16px.

## Required states
- Buttons: hover + pressed (`:active`) + disabled + focus-visible.
- Links, clickable icons, close buttons: hover.
- Cards and other clickable blocks: hover effect.
- Inputs: focus, error, disabled, placeholder.
- Forms: success, error (`[data-form-fail]`), loading on the button.
- CMS lists: empty state.
- Slider arrows: disabled on the first and last slide.

## Animations
- **Prefer CSS.** JS / GSAP only when a scenario is impossible or awkward in CSS (GSAP from npm).
- No ready-made animation in a library → a custom one, only after asking the user (`rules/scripts.md` → "Sliders").
- **Scroll parallax** (desktop only): add `data-parallax` to the element and set `--parallax-x` / `--parallax-y` (fluid sizes) on its class; the mechanism lives in `global.css` (CSS scroll-driven animation, no JS). Section wrappers cut overflow with `overflow: clip`, **never `hidden`**: `hidden` makes a scroll container and the parallax freezes.
- **Line drawing on scroll** (lines, arcs, dividers): `data-draw` on an SVG (its strokes are drawn one after another) or on a divider element (revealed left to right); `data-draw-lines` on a block whose border lines use `--line-progress` (`border-image: linear-gradient(to right, COLOR var(--line-progress), transparent 0) 1`). Timing: `--draw-duration`, `--draw-delay`. Mechanism: `global.css` → "Line drawing" + `src/scripts/draw-lines.ts`. A drawing starts when its bottom edge or 70% of it is on the screen: an SVG that sticks out of its section by more than that never draws.
- **Big blurred decor** (glows, soft gradients from Figma as SVG with blur filters): export it as a bitmap (avif / webp via `getImage`), not as SVG: a phone renders SVG blurs slowly, and as the largest element of the first screen it ruins LCP. The same goes for any large blurred background (on unixstudio two blurred band backgrounds made scrolling stutter across half the page): the build-gate hook fails on an SVG with `stdDeviation` over 10 in the built site.
- **Reveal on scroll** (the script sets a state attribute when the block enters the viewport): animate with `@keyframes` (`animation … both`), **not `transition`**. A transition only runs if the hidden state was painted first; when the page loads already scrolled to the block (reload, anchor link) both states land in the same frame and the element appears without animation.
- Tokens in `global.css`, **one set for the whole project**:
  ```css
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --duration-fast: 0.2s;
  --duration-base: 0.4s;
  --duration-slow: 0.8s;
  ```
  Use non-linear out easings. Agree on exact values with the design.
- Hover only on devices with a mouse, so it doesn't "stick" after a tap:
  ```css
  @media (hover: hover) { .card:hover { … } }
  ```
- `will-change: transform` only on elements whose transform actually animates.
- Simplify on mobile (no parallax).
- `@media (prefers-reduced-motion: reduce)` — turn off heavy animations.
- **Pause button** (WCAG 2.2.2): `ui/MotionToggle` (in the footer) sets `html[data-motion="paused"]` for the visit. CSS animations stop by themselves (`global.css` → "Paused animations": they jump to the end); a new scroll-driven effect excludes itself with `:root:not([data-motion='paused'])` like the parallax; a script-driven animation (slider autoplay, counters, GSAP) checks `isMotionPaused()` and listens with `onMotionChange()` (`src/scripts/motion.ts`).
