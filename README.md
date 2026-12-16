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
3. First commit on `main`, then `npm run connect` — Cloudflare, the lead databases, Sanity, GitHub, branch `dev` (see below). From here on work in `dev`.
4. Tokens from the Figma design — ask Claude for the `figma-tokens` skill. It works **with Figma variables** and **without them** (Claude builds a draft table from the design for your approval).
5. `npm run dev` → http://localhost:4321/ (with Sanity, the Studio: `cd studio && npm run dev` → http://localhost:3333/).
6. Sections from Figma frames — the `figma-to-section` skill. Delete the example section `Intro` when the first real one is done.

With Sanity, the content of a new section is uploaded by `npm run sanity:seed` (`SANITY_API_WRITE_TOKEN` in `.env`, see `.env.example`). It only adds what is missing: there is one dataset, the client's live content, shared by the live and the test site.

## Connect the services: `npm run connect`

Once, right after `npm run setup` and the first commit on `main` (`git add -A && git commit -m "Project setup"`). Before it:
- the GitHub repository with `origin` (Use this template → clone);
- a Cloudflare account with a workers.dev subdomain (Workers & Pages → set it up once);
- a Resend account (resend.com);
- with Sanity: the project on the client's account (you are a member), `cd studio && npx sanity login`;
- optionally the GitHub CLI (`winget install GitHub.cli`, `gh auth login`): sets the Actions secrets itself, otherwise the script tells you what to add by hand.

`npm run connect -- --dry-run` checks access and lists what would happen. `npm run connect` asks for the keys (typed text is hidden, nothing is saved to files):

| Key | Where |
|---|---|
| Cloudflare API token | My Profile → API Tokens → template "Edit Cloudflare Workers" (check that D1 · Edit is ticked), no IP filter |
| Resend API key | Resend → API Keys |
| `LEAD_EMAIL_TO` | the backup recipient (your Resend account email until the client's domain is verified) |
| GitHub token (Sanity only) | Settings → Developer settings → Fine-grained tokens: this repository only, Contents: Read and write. It expires — note the date |

and then: fills the workers.dev address in `site.config.mjs`; creates the lead databases (live + test) in D1 and their table; with Sanity — the dataset, a Viewer token for the Worker, the design content, a webhook → GitHub (a publish rebuilds both sites), the Studio deploy; commits, creates `dev` from `main`; builds and deploys both Workers with their secrets; sets the GitHub Actions secrets; pushes `main` and `dev`. It can be run again: what exists is reused.

## How it runs

- All work goes to `dev` (the test site `<slug>-staging`, always noindex); `main` (the live site `<slug>`) gets only what the client confirmed. Code only flows dev → main.
- `.github/workflows/deploy.yml`: a push to `main` / `dev` deploys its Worker; the "Run workflow" button redeploys; with Sanity a publish in the Studio rebuilds its environment. Other branches and pull requests only run the check (`check.yml`).
- Every lead is saved to D1 before the email; `npm run leads` exports them to CSV (`leads/`, not committed). `leads-check.yml` checks daily that every lead was emailed and fails (GitHub emails you) if not. With Sanity it also fails 30 days before the GitHub token in the webhooks expires (the date is in `.github/webhook-token-expires`, written by `npm run connect`; the run's log says how to replace the token).
- `deps-report.yml`: on the 1st of every month a package report (newer versions, known vulnerabilities; `npm run deps` makes it locally). It updates nothing; the run fails when there is something to look at, so GitHub emails the report.
- Worker secrets: Cloudflare → the Worker → Settings → Variables and Secrets, always type Secret (`.dev.vars.example` lists them).
- Until launch the whole site is `noindex` (`PRODUCTION_NOINDEX` in `site.config.mjs`; the test site always). Launch on the client's domain: `release-check` → 4a.

## What is a placeholder

Tokens, fonts, the logo, the favicon and icons, `SITE.themeColor`, and the look of the header, footer, popup and 404 come from the template and are replaced per project. `npm run release-check` flags any that are left (it compares the files with the template's: when a placeholder file changes in the template, update its hash in `PLACEHOLDERS` of `scripts/release-check.mjs`).

## Before handover: `npm run release-check`

Builds the site and checks the built pages: HTML, links and anchors, images, meta, sitemap / robots / noindex, template leftovers, the browser console. The report is in Russian, in the terminal and `.cache/release-check.md`; anything 🔴 makes it fail. Lighthouse, screenshots and the manual checklist are in the `release-check` skill.

The same check runs on every deploy (`.github/workflows/deploy.yml`), with template leftovers only 🟡; the report is on the run's summary page in GitHub Actions. On 🔴 the run ends red and GitHub emails you; the test site and a content publish in Sanity still deploy, our own code on `main` doesn't (the live site stays as it was until the fix).
