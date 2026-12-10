# Class methodology

## Syntax
- **Lowercase** only, no spaces.
- `-`: hyphen between words of one entity (`mini-course`).
- `_`: block/element separator (`mini-course_title`).
- `/`: separator of breakpoint values **desktop / tablet / mobile** (`col--4/2/1`).
- `--`: combo classes and unique mixes.

## Class types
| Type | Pattern | Examples | Where styles live |
|---|---|---|---|
| **Block** | `block`, `word1-word2` | `about`, `card`, `mini-course` | `@layer components` in the component's `<style is:global>` |
| **Element** | `block_element` | `about_head`, `card_media`, `mini-course_title` | `@layer components` in the component's `<style is:global>` |
| **Modifier** (combo) | `name--value` | `type--big`, `rows--equal`, `gap--25/15`, `module--product-card` | next to the base class |
| **Unique mix** | `--name--value` | `--home--about`, `--section--about`, `--page--about`, `--is--last`, `--padding-btm--43/34` | in one place only |
| **Utility** | `property-value` | `flex-v`, `text-align-center`, `mobile-hide` | `@layer utilities` in `src/styles/global.css` (no `!important`) |

- A **modifier** only exists in the context of its base class and carries no properties by itself.
- A **unique mix** guarantees that with this base class it appears nowhere else in the project. The leading `--` says "do not reuse".
  - `--page--about`: this page only;
  - `--section--about`: this section only;
  - `--home--about`: the about section on the home page;
  - `--module--product-card`: all product cards;
  - `--is--last` / `--is--first`: element position.

## Values per breakpoint
- Three values separated by `/` = **desktop / tablet / mobile**; one value = all.
  - `col--4/2/1`: grid columns 4 / 2 / 1; `col--4`: 4 everywhere.
  - `width--200/150/100`: width per breakpoint; `width--50%`: everywhere.
  - `width--50%/auto/auto`: limit on desktop only.
  - `text-size-20/20/18`, `gap--25/15` (two values = desktop+tablet / mobile).
- **Numbers in names are Figma px.** In CSS always `calc(N / 16 * 1rem * var(--fluid-scale))` or `var(--size-N)`.

## Breakpoint prefixes
| Prefix | Range | Example |
|---|---|---|
| `adapt-` | ≤ 991 (tablet + mobile) | `adapt-position--relative` |
| `tablet-` | 480–991 | `tablet-overflow--auto` |
| `mob-` | ≤ 479 | `mob-width--100%` |

```css
@media (max-width: 991px) { .adapt-position--relative { position: relative; } }
@media (min-width: 480px) and (max-width: 991px) { .tablet-overflow--auto { overflow: auto; } }
@media (max-width: 479px) { .mob-width--100\% { width: 100%; } }
```

## Columns
- `col--4/2/1`: **number of grid columns** (desktop / tablet / mobile).
- `w-col-N`, `tablet-w-col-N`, `mob-w-col-N`: **element width** in Figma grid columns (12 / 6 / 2), via `--column-size` and `--column-gap`.
- Grid or flex — **per design**: not every layout sits strictly on the grid.

## Utilities (global.css)
- **Layout:** `flex-v`, `flex-h`, `flex-v/h/v`, `flex-h/v/h` (direction per breakpoint), `flex--wrap`, `grid-2col`, `grid-3col`, `grid-4col`, `align-start/center/end/stretch`, `justify-start/center/end/space-between/space-around`.
- **Visibility:** `desktop-hide` (> 991), `tablet-hide` (480–991), `mobile-hide` (≤ 479), `desktop-only`, `mobile-only`, `display--none`, `sr-only`.
- **Text:** `text-size-*`, `text-weight-light/regular/medium/semibold/bold/extra-bold/black`, `text-style-uppercase/lowercase`, `text-align-left/center/right`.
- **Text color** (generated in `tokens/utilities.css`): class = Figma variable name — `text-default-primary`, `text-default-secondary`, `text-always-white-a80`, `text-always-clay`…
- **Other:** `position--relative`, `overflow--hidden`, `width--100%`, `height--100%`, `margin-top--auto`, `scrollbar--hidden`.
- **Semantic** (generated from tokens): `gap-*`, `padding-*`, `border-radius-*`, `border-width-*`, `icon-*`.

### Renamed classes from Webflow (`_source/style.css`)
| Was | Now |
|---|---|
| `position-relative`, `overflow-hidden` | `position--relative`, `overflow--hidden` |
| `width-100`, `height-100`, `width-full-desktop` | `width--100%`, `height--100%` |
| `width-full-mobile` | `mob-width--100%` |
| `margin-top-auto`, `display-none`, `wrap` | `margin-top--auto`, `display--none`, `flex--wrap` |
| `text-weight-300…900` | `text-weight-light…black` |
| `no-scrollbar` | `scrollbar--hidden` |
| `landscape-hide` | removed (no landscape breakpoint) |
| `header-scrolled` | state via `[data-scrolled]` |
| `[data-wf--span--variant="button-text"]` | text style `button_text` |
| `wf-design-mode`, `site-scrollbar`, `.w-*` | removed |

## Text styles
Classes are generated from Figma Text Styles (`src/styles/tokens/text.css`): `title-h1…title-h5`, `body-lg`, `body-md`, `body-md-caps`, `body-sm`, `body-sm-caps`, `body-sm-secondary`, `body-2-sm`, `link`, `button_text`, `placeholder`, `caption`. Each combines font, size (a semantic token that changes on mobile by itself), weight, line-height, letter-spacing and case.
The tag is for SEO, the class is for the look: `<h2 class="title-h1">`.

## CSS escaping
`/`, `%` and a leading `--` are valid in HTML class names, but in CSS selectors `/` and `%` are escaped:
```css
.col--4\/2\/1 { … }
.width--50\% { … }
.--home--about { … }
```
The `post-edit` hook flags unescaped `/` and `%` in selectors.

## Element class — only when needed
- Add a `block_element` class **only if it has its own styles** in the component. No empty classes "for later": text gets a text style (`title-h5`), a heading gets a style class (`<h2 class="title-h3">`).
- **Text color:** the base color is set on the section (`.about { color: var(--text-default-primary) }`). An element whose color differs from the rest of the section's text gets a separate color class, not `color` in its own styles: `<p class="title-h5 text-default-secondary">`.
- Color states (link hover, icons) stay in the component's styles.

## Limits
- **No more than 3 classes per element.** Need more — make a unique class.
- Set CSS at the highest possible level (`font-family` on `body`, not on every heading).
- Styles needed by one page only live in that page, not in shared components.
