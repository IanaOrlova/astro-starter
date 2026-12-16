// YouTube / Vimeo links → the player address and a cover (ui/VideoEmbed.astro, rules/scripts.md → Video).
// Accepts the links people copy: youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…, vimeo.com/123,
// vimeo.com/123/abcdef (unlisted), player.vimeo.com/video/123?h=abcdef.

export interface VideoSource {
  provider: 'youtube' | 'vimeo';
  id: string;
  /** Player address that starts playing at once (the iframe appears only after a click or near the screen) */
  embedUrl: string;
}

export function parseVideo(url: string | undefined): VideoSource | null {
  if (!url) return null;
  let link: URL;
  try {
    link = new URL(url.trim());
  } catch {
    return null;
  }
  const host = link.hostname.replace(/^www\.|^m\./, '');

  if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    const id =
      host === 'youtu.be'
        ? link.pathname.slice(1)
        : (link.searchParams.get('v') ?? link.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1]);
    if (!id) return null;
    // youtube-nocookie: no tracking cookies until the visitor plays the video
    return { provider: 'youtube', id, embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` };
  }

  if (host.endsWith('vimeo.com')) {
    const [, id, hash] = link.pathname.match(/(?:\/video)?\/(\d+)(?:\/([\da-f]+))?/) ?? [];
    if (!id) return null;
    const privateHash = link.searchParams.get('h') ?? hash;
    // dnt=1: Vimeo doesn't track the visitor
    const query = `autoplay=1&dnt=1${privateHash ? `&h=${privateHash}` : ''}`;
    return { provider: 'vimeo', id, embedUrl: `https://player.vimeo.com/video/${id}?${query}` };
  }

  return null;
}

const thumbCache = new Map<string, string>();

/**
 * YouTube cover when the client uploaded none: the HD frame if the video has it, otherwise the standard one.
 * Checked once per video at build time. Vimeo has no cover by link: a Vimeo video needs its own cover.
 */
export async function youtubeThumbnail(id: string): Promise<string> {
  const cached = thumbCache.get(id);
  if (cached) return cached;
  const hd = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  let url = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  try {
    // A missing HD frame answers 404
    if ((await fetch(hd, { method: 'HEAD' })).ok) url = hd;
  } catch {
    // Offline build: the standard frame always exists
  }
  thumbCache.set(id, url);
  return url;
}
