// Sanity image object — matches the `image` projection in queries.ts.
// Content types (sections, settings) are shared with the no-Sanity mode: src/lib/types.ts.

export interface SanityImageData {
  alt?: string;
  asset?: {
    _id: string;
    url: string;
    metadata?: { dimensions?: { width: number; height: number; aspectRatio: number }; lqip?: string };
  };
  hotspot?: { x: number; y: number; width: number; height: number };
  crop?: { top: number; bottom: number; left: number; right: number };
}
