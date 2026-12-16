---
name: release-check
description: Final site check before handing over to the client or releasing — the full checklist, screenshots at 8 widths, HTML validation, links, Lighthouse, unused styles. Use when the user says "check before handover", "release check", "ready to release", or after a review by the reviewer subagent.
---

# Pre-handover check

Don't fix anything along the way: first collect the full report, then agree with the user on what to fix.

## 1. Build and the automated checks: `npm run release-check`
One command builds the site (`astro check` + build, for the environment of the current branch: `dev` → the test site) and checks `dist/`; the report goes to the terminal and `.cache/release-check.md`, 🔴 makes it exit with an error. It covers:
- **HTML validity** (`html-validate`, rules in `.htmlvalidate.json`);
- **links**: every `<a>` has a real `href`, internal ones lead to existing pages or redirects, anchors to existing `id`s; external ones have `rel="nofollow noreferrer noopener"`, the owner's own socials `rel="me noopener noreferrer"` (no nofollow);
- **images**: `alt` (never `Page - N`; an empty alt only with `aria-hidden`), `width`, `height`, at most a few `fetchpriority="high"`;
- **meta**: `lang`, a unique `<title>` and `description`, canonical, `og:image`, favicon, exactly one `<h1>`;
- **CSS layers**: the `@layer` order is the first style in `<head>`; **SVG blurs** (stdDeviation > 10);
- **SEO files**: `robots.txt` with the sitemap, every page in the sitemap with the address of its environment, the test site `noindex`, `/admin` → Studio (with Sanity);
- **template leftovers** (🔴 on the live site, 🟡 on the test site): placeholder logo / icons / share image / tokens (same file as in the template), `WORKERS_SUBDOMAIN = 'example'`, `SITE.name`, the `Intro` section, `[…]` on `/privacy`;
- **console**: Chromium opens and scrolls every page of `astro preview`: no error, warning, log or failed file.

`-- --no-build` checks the existing `dist/`, `-- --no-browser` skips the console. Put the script's findings into the report (section 5) as they are.

## 2. Checks the command doesn't do
| Check | How |
|---|---|
| CSS errors | `npx stylelint "dist/**/*.css"` (basic rules) or the W3C CSS validator for key pages; `!important` only in reduced-motion, paused animations and autofill |
| Lighthouse | `npm run preview`, then `npx lighthouse <url> --preset=desktop` and mobile for the home page and 1–2 typical pages: Performance, Accessibility, Best Practices, SEO |
| Scroll smoothness | Playwright with CPU throttling ×4 scrolls the home page and typical pages: no stretch of dropped frames (rAF > 50 ms) |
| Unused | classes from `global.css` missing in `dist/**/*.html`; components and scripts imported nowhere |
| Meaningful texts | alt texts and meta texts make sense (the command only checks they exist); `/privacy` text agreed with the client; fonts are the design's |
| Languages | code comments in English; Studio labels (with Sanity) and site content in the project's language |

## 3. Screenshots
Playwright, full page, widths **2560 / 1920 / 1536 / 1440 / 1366 / 1024 / 834 / 390** → `.cache/release-screens/<page>/<width>.png`.
Review them yourself: horizontal scroll, overflowing elements, overlaps, clipped text, empty space at 2560 (container centered), odd line breaks.

## 4. Manual checklist (check in code and in the browser)
- [ ] Mobile menu: opens, scroll locks without a jump, closes on a link and on rotation.
- [ ] `<dialog>` modals: Esc, backdrop click, focus return; content scrolls in landscape.
- [ ] Forms: validation ("empty" first, then email format, a separate error under each field), phone (digits and + only), loading, success, fail, the email arrives (`/api/lead` → Resend; Cloudflare variables are set).
- [ ] Anchors stop at the top of the section, accounting for the header.
- [ ] Sliders: disabled arrows at the ends.
- [ ] Videos load only on click, on modal open or near the viewport.
- [ ] States: hover / pressed / focus-visible on all interactive elements; empty states in CMS lists.
<!-- sanity:start -->
- [ ] Pagination and breadcrumbs — per `rules/seo.md` and `rules/sanity.md`.
<!-- sanity:end -->
<!-- static:start -->
- [ ] Pagination and breadcrumbs — per `rules/seo.md`.
<!-- static:end -->
- [ ] 404 is built, favicon and OG image are in place.
- [ ] The footer year is current.
<!-- sanity:start -->
- [ ] Sanity Studio: all fields are clear (`title` + `description`), required ones are marked, previews work, fields are filled with content.
<!-- sanity:end -->

## 4a. Launch on the client's domain
Done once, when the site moves from `*.workers.dev` to the client's domain. **A test site that stays on `*.workers.dev` skips this section:** write «пропущено — тестовий сайт» in the report.
- [ ] **Resend domain verified:** Resend → Domains → Add domain (the client's domain) → the DNS records are added where the domain is managed → status Verified. Without it Resend sends only to the Resend account email and other addresses get nothing (with Sanity the lead falls back to `LEAD_EMAIL_TO`).
- [ ] `LEAD_EMAIL_FROM` in Cloudflare = an address on that domain, e.g. `Company <site@company.com>`, type **Secret**: a deploy from GitHub overwrites plain-text dashboard variables, secrets stay.
- [ ] Whose Resend account: if the client's, `RESEND_API_KEY` in Cloudflare is replaced with their key.
<!-- sanity:start -->
- [ ] Sanity → «Заявки»: the client's addresses are filled in; a test lead reaches them, and the hidden copy reaches `LEAD_EMAIL_TO`.
<!-- sanity:end -->
<!-- static:start -->
- [ ] `LEAD_EMAIL_TO` in Cloudflare = the client's address(es); a test lead reaches them.
<!-- static:end -->
- [ ] Cloudflare → the Worker → Settings → Domains & Routes → Add → Custom domain: the domain is attached; `PRODUCTION_URL` in `site.config.mjs` uses it (canonical, sitemap and robots.txt follow).
<!-- sanity:start -->
- [ ] Studio: `<slug>.sanity.studio` opens and the client is invited to the Sanity project (sanity.io/manage → Members). No CORS entry for the site domain is needed: the site reads Sanity only at build time.
<!-- sanity:end -->
- [ ] A test lead is in the database: `npm run leads` shows it with «надіслано».
- [ ] Rate limit on the form: already in the Worker (`LEAD_LIMITER`, 5 per minute per IP). Optional extra on the domain: Cloudflare → the domain → Security → WAF → Rate limiting rules → «URI Path equals `/api/lead` and Request Method equals `POST`» → Block.
- [ ] **No duplicate on `*.workers.dev`:** `"workers_dev": false` in `wrangler.jsonc` (top level, the live Worker only: then it is reachable only on the domain). Canonical already points to the domain.
- [ ] `PRODUCTION_NOINDEX` in `site.config.mjs` is `false`: the site is open to search engines.

## 4b. Handover: who keeps watching the site
Decide with the user whether they support the site after handover, and write the answer in the report.
- [ ] **Supported:** everything stays. `leads-check.yml` emails the developer (GitHub, a failed run) when a lead wasn't emailed and 30 days before the webhook token expires (`.github/webhook-token-expires`); `LEAD_EMAIL_TO` may stay the developer's; the monthly package report (`deps-report.yml`) comes to the developer.
- [ ] **Not supported:** GitHub → Actions → Leads check → «Disable workflow» (or the repository is transferred to the client, then GitHub emails them); `LEAD_EMAIL_TO` in both Workers = the client's address (type Secret), otherwise every lead keeps coming to the developer as a hidden copy; Package report disabled the same way (GitHub → Actions → Package report → «Disable workflow») unless the repository goes to the client.
- [ ] The client has their own access: the Cloudflare account (or the Workers moved to it), the Resend account / domain.
<!-- sanity:start -->
- [ ] The client is a member of the Sanity project with the Administrator role (the project is on their account).
<!-- sanity:end -->

## 5. Report
Write the report in Russian (the language used with the user):
```
## Release check — <дата>
🔴 Блокирует сдачу: …
🟡 Желательно исправить: …
⚪ Мелочи: …
Lighthouse (mobile / desktop): Perf 94/99, A11y 100/100, BP 100/100, SEO 100/100
Скриншоты: .cache/release-screens/
Запуск на домене клиента (4a): готово / пропущено — тестовий сайт
Передача (4b): поддержка — ведём / не ведём (проверка заявок отключена, LEAD_EMAIL_TO клиента)
После публикации (делает пользователь): добавить sitemap в Google Search Console.
```
