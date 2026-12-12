# Astro starter

A starter for marketing sites built from a Figma design with Claude Code: **Astro** (static) + optional **Sanity** (CMS, the Studio hosted by Sanity) + **Cloudflare Workers** (the site, the lead form endpoint, email via Resend), deployed by **GitHub Actions**. Two environments from day one: `main` → the live site, `dev` → the test site.

The rules, skills and hooks for Claude live in `.claude/` and `CLAUDE.md`.

## Start a project

1. GitHub → **Use this template** → a new repository → clone it.
2. `npm run setup` answers:
   - project name, short name for addresses (`<slug>`: the Workers `<slug>` / `<slug>-staging` and the Studio `<slug>.sanity.studio`), language, country;
   - **CMS: `sanity` or `none`** — chosen once, never switched later;
   - with Sanity — the Project ID (the project is created on the client's Sanity account at sanity.io/manage, you are added as a member).

   The script fills `site.config.mjs`, `wrangler.jsonc` (and with Sanity `sanity/env.ts`, the Studio address), removes everything the other mode needs (without Sanity: `sanity/`, `studio/`, the packages and docs), deletes itself and runs `npm install`.
3. Tokens from the Figma design — ask Claude for the `figma-tokens` skill. It works **with Figma variables** and **without them** (Claude builds a draft table from the design for your approval).
4. `npm run dev` → http://localhost:4321/ (with Sanity, the Studio: `cd studio && npm run dev` → http://localhost:3333/).
5. Sections from Figma frames — the `figma-to-section` skill. Delete the example section `Intro` when the first real one is done.

With Sanity, also: `SANITY_API_WRITE_TOKEN` in `.env` (see `.env.example`), then `npm run sanity:seed` (and `SANITY_DATASET=staging npm run sanity:seed`).

## Hosting (Cloudflare Workers + GitHub Actions)

- The first commit goes to `main`, branch `dev` is created from it right away. All work goes to `dev` (the test site), `main` gets only what the client confirmed.
- `.github/workflows/deploy.yml`: a push to `main` → Worker `<slug>`, a push to `dev` → Worker `<slug>-staging` (always noindex); the "Run workflow" button redeploys. Other branches and pull requests only run the check (`check.yml`).
- GitHub → Settings → Secrets and variables → Actions: `CLOUDFLARE_API_TOKEN` (a token with "Edit Cloudflare Workers"), `CLOUDFLARE_ACCOUNT_ID`.
- Each Worker → Settings → Variables and Secrets, **type Secret**: `RESEND_API_KEY`, `LEAD_EMAIL_TO`, optionally `LEAD_EMAIL_FROM` — see `.dev.vars.example`.
- The workers.dev subdomain of the Cloudflare account goes to `WORKERS_SUBDOMAIN` in `site.config.mjs`.
- With Sanity: the datasets `production` and `staging`; two webhooks (one per dataset) → `https://api.github.com/repos/<owner>/<repo>/dispatches` with `{"event_type": "sanity-publish"}` / `"sanity-publish-staging"`; both site addresses in Sanity → API → CORS origins; `cd studio && npm run deploy` publishes the Studio.
- Every lead is also saved to a Cloudflare D1 database (one per environment) before the email; `npm run leads` exports them to CSV (`leads/`, not committed).
- Until launch the whole site is `noindex` (`PRODUCTION_NOINDEX` in `site.config.mjs`; the test site always).

## What is a placeholder

Tokens, fonts, the logo, the favicon and icons, `SITE.themeColor`, and the look of the header, footer, popup and 404 come from the template and are replaced per project. `release-check` flags any that are left.
