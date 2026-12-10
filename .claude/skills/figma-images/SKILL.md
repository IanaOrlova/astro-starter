---
name: figma-images
description: Export images from a Figma frame (to Sanity, or to project files without a CMS) — clean originals without radii, borders or overlays, cropped as in the design, at x2 size (no larger than the original and no larger than 2560) — and put them into the document. Use when building a section with photos or when the user asks to pull images from Figma.
---

# Figma images → Sanity / project files

## Export rules
- Take the **fill source** (image fill), not a layer render. That way radii, borders, shadows, overlays and gradients on top don't end up in the file: on the site they are done in CSS.
- **Crop as in the design:** apply the fill transform (`scaleMode`, `imageTransform`). Cut exactly the way the designer framed it.
- **Size:** width = layer size × 2, but **no larger than the source width** and **no larger than 2560**. Example: layer 1440 → x2 = 2880 → 2560; the designer used a 1600 source → take 1600.
- **Format:** JPG for photos, PNG if there is transparency. Optimization (avif / webp, srcset) is done on delivery: by the Sanity CDN, or by astro:assets for project files.
- **Don't export:** icons and vectors — they go into code as svg markup; decorative elements the client never changes — into `src/assets/`, output via `<StaticImage>` (`<picture>` avif + webp).

## Steps
1. Using `get_metadata` / `get_design_context`, find layers with an image fill in the frame; list them: node, name, layer size, where it goes in the Sanity schema.
2. Run `node scripts/figma-images.mjs --file <fileKey> --nodes <id1,id2…> --out .cache/figma-images`:
   - Figma REST API `GET /v1/files/:key/nodes` (fills, imageRef, transform) and `GET /v1/files/:key/images` (links to the sources);
   - download the source → crop and resize (`sharp`) per the rules above;
   - token — `FIGMA_TOKEN` from `.env` (a read-only personal access token).
<!-- sanity:start -->
3. Upload to Sanity: `client.assets.upload('image', …)` → put the asset reference into the right document field; alt from the layer name or context, written like a human (not "Rectangle 12"), in the project's language. Token — `SANITY_API_WRITE_TOKEN` from `.env`.
   - Ready helpers: `scripts/lib/sanity-images.mjs` (`prepareImage`, `uploadImage`) — the x2 / 2560 sizing is already handled.
   - Also save the prepared file to `src/assets/images/design/` and list it in `src/data/images.ts`: it is the section's `fallback` and the seed source.
<!-- sanity:end -->
<!-- static:start -->
3. Save the prepared file (sized by the rules above with `sharp`) to `src/assets/images/design/<section>-<name>.jpg` and list it in `src/data/images.ts` with an alt written like a human (not "Rectangle 12"), in the project's language. The section shows it via `<ContentImage fallback={designImages.…}>`.
<!-- static:end -->
4. Report: which images, final sizes, where they went; what was skipped and why.

If the scripts don't exist yet — create them per these rules (Node + `sharp`; with Sanity also `@sanity/client`). Tokens only from `.env`, never printed in code or output.
