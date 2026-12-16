---
name: figma-to-section
description: Build a section or page from a Figma frame link — from the plan to the screenshot self-check. Use when the user gives a Figma frame link and asks for a section, block, component or page.
---

# Figma frame → Astro section

Work strictly step by step. **No code until the user has approved the plan (step 2).**

**One section** → steps 1–6 below, in this chat. **A whole page (several sections)** → the "Whole page" mode at the end: one plan here, then each section built by the `section-builder` agent, one after another.

## 1. Study the frame
Via Figma MCP (read-only):
- `get_metadata` — layer structure if the frame is large; then targeted calls for the needed nodes.
- `get_design_context` — markup, styles, spacing, texts.
- `get_variable_defs` — **which variables are bound** to elements (colors, sizes, spacing). This is the key: tokens are chosen from them.
- `get_screenshot` — the reference for comparison in step 5.

The code MCP returns (React + Tailwind) is **only a reference for the design**. Rewrite it per our rules: Astro, our classes, tokens.

Check that every frame variable exists in `src/styles/tokens/`. If not, or names differ — **stop and tell the user** (`rules/tokens.md`).

If there are frames for desktop / tablet / mobile — study all of them. If there is no mobile design — a minimal adaptation at your discretion; flag it in the plan.

## 2. Plan (show the user and wait for approval)
The plan is written to the user in Russian. Structure:
```
## Section: About
Components:
- new: sections/About.astro, blocks/StatCard.astro
- reused: ui/Button, ui/ContentImage, ui/StaticImage, ui/Input, blocks/LeadForm (headings and text — tags with a text style class)
- modified: ui/Button — new `outline` variant
Depth: StatCard is a separate component (repeats 4 times), the rest is section markup.
Props and variants: About — theme (light/dark), imagePosition (left/right).
Data (type AboutData; with Sanity — schema `about`): title*, text*, image*, stats[] (value*, label*), button (text, link). * — required (confirm).
Client switches (with Sanity): imagePosition.
Classes: about, about_head, about_media, stat-card…
Images: 1 photo (figma-images), icons as svg markup.
Animations and interactivity: …
SEO (for a new page): does the client provide the meta title and description? If not, our draft texts.
Questions: …
```

## 3. Build
<!-- sanity:start -->
1. Sanity schema → the `sanity-schema` skill.
2. GROQ query → `src/lib/sanity/queries.ts`; the section in `getHomePage()` (`src/lib/content.ts`, through `withDefaults`).
<!-- sanity:end -->
<!-- static:start -->
1. The section's data type → `src/lib/types.ts`; the section in `getHomePage()` (`src/lib/content.ts`).
2. (no CMS: nothing else to wire)
<!-- static:end -->
3. Component (images via `<ContentImage image={data.image} fallback={designImages.…}>`): semantic markup (`rules/seo.md`), classes per the methodology (`rules/naming.md`), values from tokens (`rules/tokens.md`, `rules/css.md`), desktop-first adaptation: 991 / 479. Styles — `<style is:global>` + `@layer components { … }`, no `!important`. Comments in English.
<!-- sanity:start -->
4. Images → the `figma-images` skill (upload to Sanity and fill the document with design content).
<!-- sanity:end -->
<!-- static:start -->
4. Images → the `figma-images` skill (files into `src/assets/images/design/`, listed in `src/data/images.ts`).
<!-- static:end -->
5. JS — per `rules/scripts.md`.
6. All states: hover / pressed / focus / disabled (`rules/css.md`).

Hooks check and format files, and at the end of the turn run `astro check` and the build. Fix their remarks right away.

## 4. Fill in content
<!-- sanity:start -->
Design texts go into `src/data/home.ts` (what the site shows while the section is missing in Sanity) and into the Sanity document (`npm run sanity:seed`, the section added to `SECTIONS`), not hardcoded in the component, so the client sees a filled section right away.
<!-- sanity:end -->
<!-- static:start -->
Design texts go into `src/data/home.ts` (or `settings.ts` for site-wide texts), not hardcoded in the component: all content lives in `src/data`.
<!-- static:end -->

## 5. Self-check
1. Start the dev server (if it isn't running).
2. Playwright screenshots at **1536, 768, 390**: `node scripts/screenshots.mjs` → `.cache/screenshots/`.
3. Compare with the frame's `get_screenshot`: spacing, font sizes, line breaks, alignment, colors, images.
4. Check: no horizontal scroll at 390, nothing overflows the container at 1536 and 2560.
5. Fix differences and repeat. At most 3 rounds, then show the user what's left.

## 6. Hand over to the user
Briefly, in Russian:
- what was done;
- what to check by hand (interactivity, hovers, forms, Studio: where the section's fields are);
- known differences from the design and why;
- questions.

**Commit only after the user confirms.**

## Whole page: sections built by agents
Why: a long chat that builds every section in a row fills up with earlier sections and starts mixing them up. Each `section-builder` agent starts clean and sees only the rules, its frame and what was already built.

1. **Study the page here, lightly:** `get_metadata` for the frames (section boundaries and node ids, desktop and mobile) and `get_screenshot` of the whole page. Detailed `get_design_context` per section is the agent's job: the Figma request limit is small, don't fetch twice.
2. **One plan for the page** (format of step 2, per section), plus a **shared part**: components used by several sections (who builds each one first), the section order on the page, the page SEO texts. The user approves it here; agents never plan.
3. **Start the dev server** once (agents use it for screenshots and don't start their own).
4. **Agents one at a time, top to bottom** (`Agent`, `subagent_type: section-builder`, never in parallel: they share `content.ts`, `queries.ts`, the seed script and shared components). The task for each agent:
   - the section's part of the plan and the shared part;
   - the Figma file key and the section's node ids (desktop / mobile);
   - **what earlier sections built**: copied from their reports ("New for later sections").
5. **After each agent:** read its report, look at its screenshots next to the earlier sections (same button, same spacing rhythm, no duplicate component). Something off or a question in the report → fix it or ask the user before the next agent: later sections build on this one.
6. **At the end:** screenshots of the whole page at 1536 / 768 / 390, then step 6 (hand over) for the whole page in one message, with every agent's open questions.
