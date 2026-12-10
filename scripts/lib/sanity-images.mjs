// Prepares and uploads images to Sanity following the figma-images skill rules:
// width = layer width × 2, but no larger than the original and no larger than 2560; photos — JPG, with transparency — PNG.
import sharp from 'sharp';

const MAX_WIDTH = 2560;

/**
 * @param {string} file — path to the source file
 * @param {number} layerWidth — layer width in the design (px)
 * @param {{ keepAlpha?: boolean }} [options]
 */
export async function prepareImage(file, layerWidth, { keepAlpha = false } = {}) {
  const image = sharp(file);
  const { width = 0 } = await image.metadata();
  const targetWidth = Math.min(layerWidth * 2, width, MAX_WIDTH);
  const resized = image.resize({ width: targetWidth, withoutEnlargement: true });
  const buffer = keepAlpha
    ? await resized.png({ compressionLevel: 9 }).toBuffer()
    : await resized.flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  return { buffer, width: targetWidth, sourceWidth: width, ext: keepAlpha ? 'png' : 'jpg' };
}

/**
 * Uploads a file to Sanity and returns the value for an image field.
 * @param {import('@sanity/client').SanityClient} client
 * @param {{ file: string, layerWidth: number, filename: string, alt?: string, hotspot?: { x: number, y: number } }} spec
 */
export async function uploadImage(client, { file, layerWidth, filename, alt, hotspot }) {
  const prepared = await prepareImage(file, layerWidth);
  const asset = await client.assets.upload('image', prepared.buffer, {
    filename: `${filename}.${prepared.ext}`,
  });
  console.log(
    `  ${filename}: layer ${layerWidth}px → ${prepared.width}px (original ${prepared.sourceWidth}px)` +
      (prepared.sourceWidth < layerWidth * 2 ? ' ⚠ original is smaller than x2' : ''),
  );
  return {
    _type: 'image',
    asset: { _type: 'reference', _ref: asset._id },
    ...(alt ? { alt } : {}),
    ...(hotspot ? { hotspot: { _type: 'sanity.imageHotspot', ...hotspot, width: 1, height: 1 } } : {}),
  };
}
