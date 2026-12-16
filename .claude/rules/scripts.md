# JavaScript

## General rules
- **Vanilla JS**, no jQuery. Libraries (Lenis, Swiper, GSAP) only from npm, bundled (no CDN).
- **No more than one `<script>` per component file.** Astro includes it only on pages that use the component, and minifies it.
- **Select elements only by `id` (unique element) or `data-*` (several elements).** Never by class: classes may change during layout work.
  - ✅ `document.querySelectorAll('[data-faq-item]')`
  - ❌ `document.querySelectorAll('.faq_item')`, `closest('.card')`, `getElementsByClassName`
  - Adding and removing classes for styling (`classList.add('is-open')`) is fine. Selecting by them is not.
- **All custom attributes start with `data-`** (otherwise the HTML is invalid).
- States via attributes: `data-state="open"`, `aria-expanded="true"`.
- Reach a component instance through its attribute: `el.closest('[data-slider]')`.
- **Comments are required** for any custom solution, in English.
- No `console.log`, warnings or errors in the console in production.
- Scripts that must run before paint (only `fluid.js` and the paused-animations restore, `src/scripts/motion.ts`) — `<script is:inline>` in `<head>`. Everything else — a regular `<script>` (Astro makes it a deferred module).

## fluid.js — DO NOT CHANGE
`src/scripts/fluid.js` (original — `_source/base.js`, lines 2–36) sets `--viewport-width`. Included inline in BaseLayout's `<head>`. Protected by a hook.

## Forms (`forms.js` + `form-submit.js`)
The Webflow logic is kept one-to-one, attributes are renamed to the standard:

| Attribute | Where | Why |
|---|---|---|
| `data-functional-form` | `<form>` | enables validation |
| `data-form-name="Footer form"` | `<form>` | unique form name (by place or purpose) |
| `data-submit-button="true"` | button | submit; text inside a `<span>` |
| `data-waiting-text="…"` | button | text while sending |
| `data-form-required` | field / radio group | required field |
| `data-form-error` | error element next to the field | shown on error |
| `data-form-error-for="field-id"` | error element | binds the error to a field by id |
| `data-error-empty` / `data-error-invalid` | error element | different texts: field empty / filled incorrectly (email) |
| `data-form-checkbox` | visual checkbox | gets the `error` class |
| `data-form-fail` | submit error block | shown on failure |
| `data-form-success` | success block | shown after submit |
| `data-state="error"` | set by the script | to find fields with errors; the `error` class is for styling only |

- Validation: empty fields first, then email format; checked checkbox, selected radio. `aria-invalid`, `aria-describedby`, `role="alert"`, focus on the first invalid field.
- Each field has its own error message ("enter name", "enter phone", "enter email" / "enter a valid email"); texts come from the site settings (`leadForm`) in the project's language.
- Phone (`type="tel"`): only digits and `+` can be typed.
- Enter in a field → click the submit button.
- Standard field names: `name`, `email`, `phone`, `message`, `agreement`.
- **Submit** (`form-submit.js`): listens to `submit`, sends a `fetch` POST to the form `action` = `/api/lead` — our **Worker** endpoint (`worker/lead.ts`, routed by `worker/index.ts`; `assets.run_worker_first: ["/api/*"]` in `wrangler.jsonc`). Success → hide the form and show `[data-form-success]`; error → show `[data-form-fail]` (always rendered, with a fallback text, and hidden before every attempt — otherwise the button can stay in the loading state).
- **The endpoint** (`worker/lead.ts`) checks the required fields again and sends the submission by email via **Resend** (`RESEND_API_KEY`, `LEAD_EMAIL_TO`, `LEAD_EMAIL_FROM` — in Cloudflare → the Worker → Settings → Variables and Secrets, **always type Secret** (a deploy overwrites plain-text dashboard variables), separately for the live and the test Worker; locally in `.dev.vars`, example in `.dev.vars.example`). Without a verified domain Resend only delivers to the account email from `onboarding@resend.dev`. **At launch on the client's domain verify that domain in Resend once** (DNS records) and set `LEAD_EMAIL_FROM` on it. Checklist: `release-check` → "Launch on the client's domain" (a test site on `*.workers.dev` skips it). Other channels (Telegram, CRM) are added in the same function.
<!-- sanity:start -->
- **Recipients:** the client sets them in Sanity (the «Заявки» singleton, a **private** document `private.leadSettings`: the dot in the id hides it from the public API, so visitors can't read the addresses); the Worker reads them on every submission (`src/lib/lead-recipients.ts`, no rebuild) with `SANITY_API_READ_TOKEN` (a Viewer token, a Cloudflare secret). Never put recipients into a public document. The test Worker (`SITE_ENV=staging`) skips them: it shares the client's dataset, so its leads go only to `LEAD_EMAIL_TO`. `LEAD_EMAIL_TO` is the backup: a hidden copy (bcc) of every lead, all leads when Sanity has none or doesn't answer, and a resend target when Resend refuses the client's addresses — a lead is never lost.
<!-- sanity:end -->
<!-- static:start -->
- **Recipients:** `LEAD_EMAIL_TO` (several — comma-separated) gets every lead; a change of address is a change of the Cloudflare variable.
<!-- static:end -->
- **Every lead is stored** before the email: Cloudflare D1 (binding `LEADS` in `wrangler.jsonc`, a separate database per environment, table from `migrations/`); `email_status` is then set to `sent` / `failed`. A saved lead answers `{ ok: true }` even when the email fails (it is not lost: the error is logged, the lead waits in the database). Export on demand: `npm run leads` (`-- --staging`, `-- --since=YYYY-MM-DD`, `-- --local`) → CSV in `leads/` (not committed: personal data). A new column = a new numbered file in `migrations/`: the Deploy workflow applies it before every deploy (`wrangler d1 migrations apply LEADS --remote`, `--env staging` on dev).
- **Spam protection without a captcha:** a honeypot field with a **meaningless name** (`hp_ref`, never `website` / `url` / `company`: browser autofill and password managers recognise such names, fill the trap and real leads get dropped), **`display: none`** (not a 1px visually-hidden box: autofill fills any rendered field, but skips unrendered ones; simple bots read HTML without CSS and still fill it), `aria-hidden`, `tabindex="-1"`, `autocomplete="off"` and the password-manager ignore marks `data-lpignore` / `data-1p-ignore` / `data-bwignore`; the fill time `elapsed` (measured in the browser by `form-submit.js` with `performance.now()`, so a wrong computer clock doesn't matter; threshold 3 s); and a per-IP rate limit (the Workers Rate Limiting binding `LEAD_LIMITER` in `wrangler.jsonc`: 5 per minute, shared across Cloudflare locations). Recipient addresses are checked as plain ASCII (`src/lib/email.ts`: a look-alike Cyrillic letter or an invisible character pasted into a secret makes Resend reject the whole email); an invalid backup is skipped and logged, the visitor's email goes to `reply_to` only when valid. **Both signs** (trap filled + too fast) → dropped silently, a bot gets `{ ok: true }` so it doesn't retry. **One sign** → sent with "[можливо спам]" in the subject: a real lead must never be lost. Dropped and marked submissions are logged (`console.log`, no personal data) — visible in Cloudflare → the Worker → Observability → Logs (or `npx wrangler tail`). Leads from the test Worker come with «[ТЕСТОВИЙ САЙТ]» in the subject. The email subject ends with the Kyiv time, so Gmail doesn't thread submissions.
- The form name (`form-name`: `cta`, `request-popup`…) goes to the email subject: it shows where the submission came from.
- Local check of the endpoint: `npm run preview:cf` (build + `wrangler dev`, secrets from `.dev.vars`).

## Scroll and menu (`lenis-menu.js`)
- Lenis (`autoRaf: true`) — smooth scroll across the site; if it fails to init, the site works without it.
- `data-lenis-stop` — a click stops scrolling; `data-lenis-start` — starts it.
- `data-menu-toggle` — the burger button: toggles the menu and `lenis.stop()` / `start()`, state in `aria-expanded`.
- `data-mobile-menu` — the menu container (scroll inside isn't blocked if the menu is taller than the screen).
- `data-menu-link` — menu links: a click closes the menu.
- `data-menu-close` — extra buttons that close the menu.
- Rotating to landscape closes an open menu.
- `data-header` — the header: gets `data-scrolled` after scrolling > 20px.
- Scroll lock in modals and the menu — without content jump (`scrollbar-gutter: stable` + `lenis.stop()`).
- In landscape orientation menus and modals scroll so all content is reachable.

## Anchors
An anchor link stops exactly at the top of the section: `lenis.scrollTo(target, { offset: -header_height })` or `scroll-margin-top`.

## Modals
Only `<dialog>` (`showModal()` / `close()`), closes on Esc, backdrop click and the close button, returns focus.
- Scrollable areas inside a modal or menu get `data-lenis-prevent` (the `<dialog>` itself has it in `ui/Modal`): a stopped Lenis swallows wheel and touch scrolling everywhere, and a dialog taller than the screen can't be scrolled to its button.

## Accordions (FAQ)
- Native `<details>` / `<summary>`: works from the keyboard and without JS, and the answers stay in the HTML for search engines.
- **Only one item is open at a time:** all items of a list share one `name` attribute (`<details name="faq">`). Opening an item closes the previous one; this is native browser behaviour, so no JS is needed for it.
- All items are closed on load unless the design shows an open one.
- The height animation is CSS-only, via `::details-content` + `interpolate-size: allow-keywords`. A browser without support simply opens the item without animation.

## Video (YouTube / Vimeo)
- Only `<iframe>` (via `VideoEmbed`), no embedded players.
- The iframe is created only: on cover click, when a modal opens, or 300px before entering the viewport (IntersectionObserver `rootMargin: '300px'`).
- **One `<dialog>` modal for all videos:** the url is put into the iframe on open from `data-video-url`.
- Ready: `ui/VideoEmbed` (`mode` cover / modal / embed; YouTube via youtube-nocookie, Vimeo with `dnt=1`), `ui/VideoModal` (in BaseLayout), `src/scripts/video.ts`, `src/lib/video.ts`. Sanity object `video` (link, title, cover): a YouTube cover comes from YouTube when none is uploaded, **a Vimeo video needs its own cover** (Sanity shows an error, the build warns).

## Sliders
SwiperJS from npm. Arrows get a disabled state on the first and last slide. Swiper CSS goes into the `vendor` layer (`rules/css.md` → "Layers").
- Ready: `ui/Slider` (`<Slider label="…" perView="3/2/1" loop autoplay={5000}>` with `<li>` slides) + `src/scripts/slider.ts`. Start from it; a new effect goes there as an option, not as a second slider.
- Swiper's CSS centers `.swiper` with auto margins: inside a flex column it then grows to the width of all slides — the viewport gets `width: 100%`.
- Autoplay stops on hover, with the "pause animations" button and with the system reduced motion.
- Looped sliders (agreed in the plan) have no disabled arrows.
- Swiper's `A11y` module: keyboard focus on a slide outside the visible area scrolls it into view. When the slides are `<li>` of a list, set `a11y: { slideRole: 'listitem' }` (the default role `group` breaks the list).
- `spaceBetween` takes px: for a fluid gap read it from CSS (e.g. a `column-gap` token on the container) and re-read it on `beforeResize`.
- **A transition the library can't do out of the box** (e.g. a slide growing from the center): write it ourselves in vanilla JS + CSS, **but only after asking the user** in the plan. Don't bend a library's effects to fake it.

## Third-party scripts (GA, GTM, pixels, chats)
- At the end of `<body>`. `async` for DOM-independent, `defer` for DOM-dependent.
- Non-critical ones (support chat) — via `setTimeout` 2–3 seconds after load.
- Small third-party scripts are bundled rather than loaded as a separate request.

## Small things
- Year in the footer: `data-current-year` + a small inline script.
