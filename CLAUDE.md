<!-- setup:note — `npm run setup` has not been run yet if this project still has a setup/ folder: run it first (it asks for the name, address, language and Sanity / no CMS, and cuts this file to the chosen mode). -->
<!-- sanity:start -->
# Project: Astro + Sanity website

Stack: **Astro** (static build, SSG) + **Sanity** (CMS; the Studio is a separate app in `studio/`, hosted by Sanity at `<slug>.sanity.studio`, the site's `/admin` redirects there) + **Cloudflare Workers** (static assets + the form endpoint in `worker/`, email via Resend; `wrangler.jsonc`), deployed by **GitHub Actions** (`.github/workflows/deploy.yml`: a push to `main` / `dev`, the "Run workflow" button or a publish in Sanity → check + build + deploy; other branches only check).
**Two environments:** `main` → the live site (Worker `<slug>`, dataset `production`); `dev` → the test site (Worker `<slug>-staging`, always noindex). **With Sanity, one dataset for both**: the test site shows the client's real content, a publish rebuilds both, there is no test Studio. Work in progress goes to `dev`, `main` gets only what the user confirmed. The environment is chosen by `SITE_ENV` (`site.config.mjs`). Design comes from **Figma** via Figma MCP.
<!-- sanity:end -->
<!-- static:start -->
# Project: Astro website (no CMS)

Stack: **Astro** (static build, SSG) + **Cloudflare Workers** (static assets + the form endpoint in `worker/`, email via Resend; `wrangler.jsonc`), deployed by **GitHub Actions** (`.github/workflows/deploy.yml`: a push to `main` / `dev` or the "Run workflow" button → check + build + deploy; other branches only check).
**Two environments:** `main` → the live site (Worker `<slug>`); `dev` → the test site (Worker `<slug>-staging`, always noindex). Work in progress goes to `dev`, `main` gets only what the user confirmed. The environment is chosen by `SITE_ENV` (`site.config.mjs`). Design comes from **Figma** via Figma MCP.
**No CMS:** the content lives in `src/data/*.ts` and only the developer edits it. This was decided at project start and doesn't change.
<!-- static:end -->
Custom CSS, **no Tailwind**: the fluid system and class methodology are ported from Webflow.
Project settings (name, language, address per environment, `noindex` until launch): `site.config.mjs`.

## Languages
- **Project files are in English:** rules, skills, `CLAUDE.md`, hooks, code comments, config and script comments, git commit messages.
- **Replies to the user are in Russian.**
<!-- sanity:start -->
- **Sanity Studio labels** (field `title`, `description`, validation messages, group and preview titles) are in **the project's language** — the language of the Figma content.
<!-- sanity:end -->
- **Site content** (texts in `src/data/*.ts`, form messages, alt texts) is in the project's language (`SITE.lang`).

## Content
- Pages and layouts get data only through `src/lib/content.ts` (`getSettings()`, `getHomePage()`, `getShareImage()`), never from a data source directly.
<!-- sanity:start -->
- Data comes from Sanity at build time. `src/data/*.ts` holds the design content: shown only while a whole section is missing in Sanity, and uploaded to Sanity by `npm run sanity:seed`.
- Images: `<ContentImage image={…} fallback={designImages.…}>` — the Sanity photo, or the design image while there is none.
<!-- sanity:end -->
<!-- static:start -->
- The content is `src/data/home.ts` (sections) and `src/data/settings.ts` (menu, contacts, popup, 404, form texts).
- Images: project files listed in `src/data/images.ts`, shown with `<ContentImage fallback={designImages.…}>` (avif + webp via `<picture>`).
<!-- static:end -->
- `sections/Intro.astro` is an example from the template: delete it (and everything named in its header comment) when the first real section is built.

## Workflow (every task)
1. The user gives a task and a link to a Figma frame.
<!-- sanity:start -->
2. **Plan first, then code.** The plan covers: which components, how deep to componentize, what is configured via props, which fields the client edits in Sanity. Wait for approval.
<!-- sanity:end -->
<!-- static:start -->
2. **Plan first, then code.** The plan covers: which components, how deep to componentize, what is configured via props, what goes into `src/data`. Wait for approval.
<!-- static:end -->
3. Build by the rules in `.claude/rules/`. Images — the `figma-images` skill.
4. Hooks format and check files on their own, and at the end of the turn run `astro check` and the build. Fix hook errors right away, don't work around them.
5. Self-check: Playwright screenshots at 1536 / 768 / 390, compare with the frame, fix differences.
6. Send the user a short list of what to check by hand. Wait for confirmation.
7. Git commit only after confirmation: a short message **in English** describing what was done. Unfinished or "show first" work goes to branch `dev` (deploys the test site), confirmed work to `main` (deploys the live site).
8. Before handing over to the client: the `reviewer` subagent, then the `release-check` skill.

## Key rules (details in `.claude/rules/`)
- **Figma is the source of truth.** Token names match Figma variables 100%. If a token is missing or names differ, stop and report — never invent tokens. **No variables in the Figma file:** build a draft token table from the design and get the user's approval (`figma-tokens` skill).
- **Sizes:** only `rem × var(--fluid-scale)` via tokens. `px` only for sizes under 4px and in media queries. → `rules/tokens.md`, `rules/css.md`
- **Classes** follow the methodology `block_element`, `modifier--value`, `--unique--mix`, breakpoint values separated by `/` (desktop / tablet / mobile). → `rules/naming.md`
- **CSS layers:** `@layer tokens, reset, base, vendor, typography, components, utilities`, no `!important`. → `rules/css.md`
- **Breakpoints:** desktop > 991, tablet 480–991, mobile ≤ 479.
- **JS:** vanilla, select elements only by `id` / `data-*`, never by class. → `rules/scripts.md`
- **Components:** `ui/` → `blocks/` → `sections/`; attributes are forwarded to the root; variants via `variant`. → `rules/components.md`
<!-- sanity:start -->
- **Sanity:** every field has a clear `title` and `description` for the client. → `rules/sanity.md`
<!-- sanity:end -->
- **SEO, accessibility, images, fonts** → `rules/seo.md`

## Template placeholders (replace at project start)
- Tokens (`src/styles/tokens/*`, `design/figma-variables.json`) and fonts (`src/styles/fonts.css`, `@fontsource*` imports in `BaseLayout.astro`, `package.json`): from the template until the `figma-tokens` skill runs on the project's design.
- `src/assets/svg/logo.svg`, `public/favicon.*`, `public/apple-touch-icon.png`, `public/icon-*.png`, `public/og-default.png` (the share image): placeholders until the design's logo, icons and share image are made.
- `SITE.themeColor` in `site.config.mjs`: the page background color of the design.
- Texts in `src/data/*.ts` are Ukrainian placeholders: rewrite them in the project's language, including `fallbackTexts` in `src/data/settings.ts` (field errors, the sending text and the popup name used when a text is left empty).
- Header, Footer, the 404 page, the privacy page (`/privacy`) and the request popup: working starting points, restyled per the design.
- The privacy policy text (`src/data/privacy.ts`): a Ukrainian starting text with `[…]` placeholders for the client's details; the client's lawyer checks it.

## Do not touch
- `src/scripts/fluid.js`: the `--viewport-width` script, code must not change (protected by a hook).
- `src/styles/tokens/*`: generated by the `figma-tokens` skill, never edited by hand.
- `.env*`: secrets. Tokens and keys never go into code. Only the user edits `.env`.

## Skills
<!-- sanity:start -->
- `figma-to-section`: Figma frame → finished section (plan → build → Sanity schema → self-check). A whole page: one plan here, then the `section-builder` agent builds the sections one at a time.
<!-- sanity:end -->
<!-- static:start -->
- `figma-to-section`: Figma frame → finished section (plan → build → content in `src/data` → self-check). A whole page: one plan here, then the `section-builder` agent builds the sections one at a time.
<!-- static:end -->
- `figma-tokens`: Figma variables (or a draft from the design) → `src/styles/tokens/`.
<!-- sanity:start -->
- `figma-images`: frame images → Sanity (x2, no larger than the original and no larger than 2560, no radii or overlays).
- `sanity-schema`: how to describe schemas and fields for the client.
<!-- sanity:end -->
<!-- static:start -->
- `figma-images`: frame images → `src/assets/images/design/` (x2, no larger than the original and no larger than 2560, no radii or overlays).
<!-- static:end -->
- `release-check`: final check before handover.

## Commands
<!-- sanity:start -->
- `npm run dev`: dev server (site only). http://localhost:4321/styleguide — every ui component in its states (dev only, like the Webflow Style Guide page).
- `cd studio && npm run dev`: the Studio locally (http://localhost:3333). `cd studio && npm run deploy`: publish the Studio (only after schema changes; needs `npx sanity login` once).
<!-- sanity:end -->
<!-- static:start -->
- `npm run dev`: dev server.
<!-- static:end -->
- `npm run build`: build. `npx astro check`: type and template check.
- `npm run tokens`: tokens from `design/figma-variables.json`.
<!-- sanity:start -->
- `npm run sanity:seed`: upload the design content from `src/data` to Sanity (token in `.env`; adds only what is missing; overwriting with `--force` needs `--yes` and the user's OK: it is the client's live content).
<!-- sanity:end -->
- `npm run connect`: once at project start — Cloudflare, D1, Sanity, GitHub (see README); `-- --dry-run` changes nothing.
- `npm run leads`: export the saved leads (Cloudflare D1) to CSV in `leads/` (`-- --staging`, `-- --since=YYYY-MM-DD`); needs `npx wrangler login` once.
- `npm run deps`: package report — newer versions and known vulnerabilities (site and Studio); changes nothing. The same report comes monthly from `deps-report.yml`.
- `npm run release-check`: build + the automated part of the pre-handover check (HTML, links, images, meta, sitemap / robots, template leftovers, browser console) → a report in the terminal and `.cache/release-check.md`; the rest is in the `release-check` skill. `-- --no-build`, `-- --no-browser`.
- `npm run screenshots`: Playwright screenshots 1536 / 768 / 390 → `.cache/screenshots/`.
- `npm run preview:cf`: build + `wrangler dev` — a local check of the form endpoint (secrets from `.dev.vars`).
