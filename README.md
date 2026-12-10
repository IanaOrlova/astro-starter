# Astro starter

A starter for marketing sites built from a Figma design with Claude Code: **Astro** (static) + optional **Sanity** (CMS) + **Cloudflare Pages** (hosting, the lead form endpoint, email via Resend).

The rules, skills and hooks for Claude live in `.claude/` and `CLAUDE.md`.

## Start a project

1. GitHub → **Use this template** → a new repository → clone it.
2. `npm run setup` answers:
   - project name, production address, language, country;
   - **CMS: `sanity` or `none`** — chosen once, never switched later;
   - with Sanity — the Project ID (create the project at sanity.io/manage first).

   The script fills `src/site.config.ts`, removes everything the other mode needs (without Sanity: `sanity/`, `/admin`, the packages and docs), deletes itself and runs `npm install`.
3. Tokens from the Figma design — ask Claude for the `figma-tokens` skill. It works **with Figma variables** and **without them** (Claude builds a draft table from the design for your approval).
4. `npm run dev` → http://localhost:4321/ (with Sanity, Studio at `/admin`).
5. Sections from Figma frames — the `figma-to-section` skill. Delete the example section `Intro` when the first real one is done.

With Sanity, also: `SANITY_API_WRITE_TOKEN` in `.env` (see `.env.example`), then `npm run sanity:seed`; add the site address to Sanity → API → CORS origins; a Sanity webhook → the Cloudflare deploy hook rebuilds the site on publish.

## Hosting (Cloudflare Pages)

- Build command `npm run build`, output `dist`.
- Variables and Secrets: `RESEND_API_KEY` (secret), `LEAD_EMAIL_TO`, optionally `LEAD_EMAIL_FROM` — see `.dev.vars.example`.
- Until launch the whole site is `noindex` (`SITE.noindex` in `src/site.config.ts`).

## What is a placeholder

Tokens, fonts, the logo, the favicon and icons, `SITE.themeColor`, and the look of the header, footer, popup and 404 come from the template and are replaced per project. `release-check` flags any that are left.
