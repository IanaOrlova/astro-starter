// Image URLs via the Sanity CDN (format, width, crop and hotspot)
import { createImageUrlBuilder } from '@sanity/image-url';
import { sanityClient } from 'sanity:client';
import type { SanityImageData } from './types';

const builder = createImageUrlBuilder(sanityClient);

/** srcset widths; nothing larger than 2560 */
const WIDTHS = [320, 480, 640, 768, 1024, 1280, 1536, 1920, 2560];

/** Image size taking into account the crop the client set in Studio */
export function imageSize(image: SanityImageData) {
  const dims = image.asset?.metadata?.dimensions;
  if (!dims) return { width: undefined, height: undefined };
  const crop = image.crop ?? { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    width: Math.round(dims.width * (1 - crop.left - crop.right)),
    height: Math.round(dims.height * (1 - crop.top - crop.bottom)),
  };
}

/**
 * srcset: widths no larger than the original. auto=format — the CDN serves avif, webp or jpg
 * depending on browser support (replaces <picture> with several sources).
 */
export function imageSrcset(image: SanityImageData) {
  const { width = 2560 } = imageSize(image);
  const widths = WIDTHS.filter((w) => w < width);
  widths.push(Math.min(width, 2560));
  return widths.map((w) => `${builder.image(image).width(w).auto('format').quality(80).url()} ${w}w`).join(', ');
}

/** A plain URL (src, og:image) */
export function imageUrl(image: SanityImageData, width = 1600) {
  return builder.image(image).width(width).format('jpg').quality(80).url();
}

/** Social share image (og:image): 1200×630 cut around the client's hotspot */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export function ogImageUrl(image: SanityImageData) {
  return builder.image(image).width(OG_WIDTH).height(OG_HEIGHT).fit('crop').format('jpg').quality(80).url();
}

/** object-position from the hotspot, so the focal point stays in frame with object-fit: cover */
export function imagePosition(image: SanityImageData) {
  if (!image.hotspot) return undefined;
  const crop = image.crop ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const x = (image.hotspot.x - crop.left) / (1 - crop.left - crop.right);
  const y = (image.hotspot.y - crop.top) / (1 - crop.top - crop.bottom);
  return `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
}
