// Video players on demand (ui/VideoEmbed.astro, ui/VideoModal.astro): the iframe is created only when needed.
//   [data-video-play]  — a cover button: a click replaces it with the playing player;
//   [data-video-open]  — a cover button: a click opens the shared dialog [data-video-modal] with the player;
//   [data-video-lazy]  — no cover: the player is created 300px before the block reaches the screen.
// The address is in data-video-url; the player's name for screen readers in data-video-title of [data-video].

function createPlayer(url: string, title: string): HTMLIFrameElement {
  const iframe = document.createElement('iframe');
  iframe.src = url;
  iframe.title = title;
  // fullscreen is in allow: the old allowfullscreen attribute next to it only makes the browser warn
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  return iframe;
}

const titleOf = (el: Element) => el.closest<HTMLElement>('[data-video]')?.dataset.videoTitle ?? '';

let started = false;

export function initVideos(): void {
  if (started) return;
  started = true;

  // Clicks are caught on the document: covers added later work too
  document.addEventListener('click', (event) => {
    const target = event.target as Element;

    const play = target.closest<HTMLElement>('[data-video-play]');
    if (play?.dataset.videoUrl) {
      const player = createPlayer(play.dataset.videoUrl, titleOf(play));
      play.replaceWith(player);
      player.focus();
      return;
    }

    const open = target.closest<HTMLElement>('[data-video-open]');
    const dialog = document.querySelector<HTMLDialogElement>('[data-video-modal]');
    const frame = dialog?.querySelector<HTMLElement>('[data-video-modal-frame]');
    if (open?.dataset.videoUrl && dialog && frame) {
      // The button also has data-modal-open: ui/Modal opens the dialog, locks the scroll and returns the focus
      const title = titleOf(open);
      frame.replaceChildren(createPlayer(open.dataset.videoUrl, title));
      if (title) dialog.setAttribute('aria-label', title);
    }
  });

  // Closing the dialog removes the player: the video stops
  document.querySelector<HTMLDialogElement>('[data-video-modal]')?.addEventListener('close', (event) => {
    (event.currentTarget as HTMLElement).querySelector('[data-video-modal-frame]')?.replaceChildren();
  });

  const lazy = document.querySelectorAll<HTMLElement>('[data-video-lazy]');
  if (lazy.length === 0) return;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        if (el.dataset.videoUrl) el.replaceWith(createPlayer(el.dataset.videoUrl, titleOf(el)));
        observer.unobserve(el);
      });
    },
    { rootMargin: '300px' },
  );
  lazy.forEach((el) => observer.observe(el));
}
