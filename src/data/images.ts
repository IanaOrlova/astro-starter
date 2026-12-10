// Design images (exported from Figma by the figma-images skill: x2 of the layer, no larger than the original and 2560).
// Optimized by astro:assets (<picture> with avif + webp, srcset).
// sanity:start
// With Sanity: shown while no photo is uploaded, and uploaded to Sanity by scripts/sanity-seed.mjs.
// sanity:end
// static:start
// These are the site's images.
// static:end
import type { ImageMetadata } from 'astro';
import intro from '../assets/images/design/intro.jpg';

export interface DesignImage {
  src: ImageMetadata;
  alt?: string;
}

export const designImages = {
  /** Example section: delete together with it */
  intro: { src: intro, alt: 'Приклад зображення' },
} satisfies Record<string, DesignImage>;
