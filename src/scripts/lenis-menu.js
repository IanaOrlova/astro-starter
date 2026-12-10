// Smooth scroll (Lenis), mobile menu and header state on scroll.
// The logic is ported from Webflow (_source/base.js), selectors are data attributes only (.claude/rules/scripts.md).
//
// Attributes:
//   data-header          — header; gets data-scrolled after scrolling > 20px,
//                          its height goes to --header-height (anchors stop below the fixed header)
//   data-menu-toggle     — burger button (opens/closes the menu, stops/starts scrolling)
//   data-mobile-menu     — mobile menu container
//   data-menu-link       — menu links (a click closes the menu)
//   data-menu-close      — extra buttons that close the menu
//   data-lenis-stop / data-lenis-start — a click stops / starts scrolling
import Lenis from 'lenis';

/** @type {Lenis | null} */
export let lenis = null;

function initHeaderState() {
  const header = document.querySelector('[data-header]');
  if (!header) return;
  const update = () => header.toggleAttribute('data-scrolled', window.scrollY > 20);
  update();
  window.addEventListener('scroll', update, { passive: true });

  // Anchor offset: html { scroll-padding-top: var(--header-height) } in global.css.
  // Measured from the header bar, because the header itself also holds the full-screen mobile menu.
  const bar = header.querySelector('[data-header-bar]') ?? header;
  const setHeight = () =>
    document.documentElement.style.setProperty('--header-height', `${Math.round(bar.getBoundingClientRect().height)}px`);
  setHeight();
  new ResizeObserver(setHeight).observe(bar);
}

function initLenis() {
  const mobileMenu = document.querySelector('[data-mobile-menu]');
  try {
    lenis = new Lenis({
      autoRaf: true,
      // Anchor links scroll smoothly; Lenis respects scroll-padding-top (the header height)
      anchors: true,
      // Inside a menu taller than the screen, scrolling isn't intercepted
      prevent: (node) => {
        if (!(node instanceof HTMLElement)) return false;
        const shouldPrevent = mobileMenu && mobileMenu.scrollHeight > window.innerHeight;
        return Boolean(shouldPrevent && node.closest('[data-mobile-menu]'));
      },
    });
  } catch {
    // Without Lenis the site works with normal scrolling
    lenis = null;
  }
}

function initMenu() {
  document.querySelectorAll('[data-lenis-stop]').forEach((el) => el.addEventListener('click', () => lenis?.stop()));
  document.querySelectorAll('[data-lenis-start]').forEach((el) => el.addEventListener('click', () => lenis?.start()));

  const toggleBtn = document.querySelector('[data-menu-toggle]');
  if (!toggleBtn) return;

  const isOpen = () => toggleBtn.getAttribute('aria-expanded') === 'true';

  // Opening/closing the menu
  toggleBtn.addEventListener('click', () => {
    const open = !isOpen();
    toggleBtn.setAttribute('aria-expanded', String(open));
    document.documentElement.toggleAttribute('data-menu-open', open);
    open ? lenis?.stop() : lenis?.start();
  });

  const close = () => {
    if (isOpen()) toggleBtn.click();
  };

  // A click on a menu link closes it
  document
    .querySelectorAll('[data-mobile-menu] [data-menu-link]')
    .forEach((link) => link.addEventListener('click', close));
  // Extra close buttons
  document.querySelectorAll('[data-menu-close]').forEach((btn) => btn.addEventListener('click', close));
  // Esc closes the menu
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      close();
      toggleBtn.focus();
    }
  });
  // Rotating the phone to landscape closes the menu
  window.matchMedia('(orientation: landscape)').addEventListener('change', (e) => {
    if (e.matches) close();
  });
}

export function initLenisMenu() {
  initHeaderState();
  initLenis();
  initMenu();
}
