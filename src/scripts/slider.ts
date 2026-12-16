// Starts every [data-slider] (ui/Slider.astro) with Swiper. Settings come from the slider's data attributes:
//   data-per-view="3/2/1" — slides per view desktop / tablet / mobile (breakpoints 992 / 480, as in CSS);
//   data-loop            — endless;
//   data-autoplay="5000" — autoplay delay in ms (stops on hover, with "pause animations" and reduced motion).
// The gap is the list's row-gap from CSS (a fluid token; a single row ignores it), read again before every resize.
import Swiper from 'swiper';
import { A11y, Autoplay, Keyboard, Navigation } from 'swiper/modules';
import { isMotionPaused, onMotionChange } from './motion';

/** The gap in px from the list's CSS row-gap (Swiper takes only numbers; column-gap is 0 once Swiper runs) */
const readGap = (list: Element) => parseFloat(getComputedStyle(list).rowGap) || 0;

export function initSliders(): void {
  document.querySelectorAll<HTMLElement>('[data-slider]').forEach((slider) => {
    if (slider.dataset.sliderReady) return;
    slider.dataset.sliderReady = 'true';

    const viewport = slider.querySelector<HTMLElement>('[data-slider-viewport]');
    const list = slider.querySelector<HTMLElement>('[data-slider-list]');
    if (!viewport || !list) return;
    // Swiper styles slides by its class; our markup only has <li>
    [...list.children].forEach((slide) => slide.classList.add('swiper-slide'));

    const [desktop, tablet, mobile] = (slider.dataset.perView ?? '1/1/1').split('/').map(Number);
    const delay = Number(slider.dataset.autoplay) || 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gap = readGap(list);

    const swiper = new Swiper(viewport, {
      modules: [Navigation, A11y, Keyboard, ...(delay ? [Autoplay] : [])],
      slidesPerView: mobile,
      spaceBetween: gap,
      breakpoints: {
        480: { slidesPerView: tablet },
        992: { slidesPerView: desktop },
      },
      loop: slider.hasAttribute('data-loop'),
      watchOverflow: true,
      navigation: {
        prevEl: slider.querySelector<HTMLElement>('[data-slider-prev]'),
        nextEl: slider.querySelector<HTMLElement>('[data-slider-next]'),
        addIcons: false,
      },
      keyboard: { enabled: true, onlyInViewport: true },
      // Slides are <li> of a list: the default role "group" would break the list
      a11y: { slideRole: 'listitem', containerRole: null, containerRoleDescriptionMessage: null },
      autoplay: delay ? { delay, pauseOnMouseEnter: true, disableOnInteraction: false } : false,
      on: {
        // Fluid gap: the token changes with the screen width
        beforeResize(instance) {
          instance.params.spaceBetween = readGap(list);
        },
      },
    });

    if (delay) {
      const sync = (paused: boolean) => (paused || reducedMotion ? swiper.autoplay.stop() : swiper.autoplay.start());
      sync(isMotionPaused());
      onMotionChange(sync);
    }
  });
}
