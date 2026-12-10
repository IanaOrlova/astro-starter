// Shared helpers for images stored in the project (astro:assets)

/** Standard srcset widths, cut at the original width (never upscale), max 2560 */
export function staticWidths(originalWidth: number): number[] {
  const max = Math.min(originalWidth, 2560);
  return [480, 768, 1024, 1536, 1920, 2560].filter((w) => w < max).concat(max);
}
