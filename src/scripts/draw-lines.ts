// Line drawing on scroll (styles in global.css → "Line drawing"). Two kinds of triggers:
// - [data-draw] on an SVG: every stroke inside (path, circle, line, ellipse, polyline) is drawn from its start,
//   one after another. Each shape gets its length in --draw-length (in screen pixels for a non-scaling stroke,
//   whose dashes are measured on the screen), CSS animates the dash over it.
//   [data-draw] on any other element: the element is revealed from left to right (a divider line).
// - [data-draw-lines] on a block: the border lines of the block and of the elements inside it (the component
//   lists them, global.css → --line-progress) grow from their start; the text next to them is not touched.
// A trigger fires once, when it is really on the screen: its bottom edge is visible (a short block),
// 70% of it is visible (decor that runs a little past the screen bottom) or it covers 60% of the screen height
// (a tall block). Then the attribute becomes "on".

const SHAPES = 'path, circle, line, ellipse, polyline';
const TRIGGERS = '[data-draw]:not([data-draw="on"]), [data-draw-lines]:not([data-draw-lines="on"])';

/** Fine steps, so a tall block reports its visible part often enough while it scrolls in */
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

export function initDrawLines(): void {
  const items = [...document.querySelectorAll<HTMLElement | SVGElement>(TRIGGERS)];
  if (items.length === 0) return;

  const measure = (item: Element) => {
    item.querySelectorAll<SVGGeometryElement>(SHAPES).forEach((shape, index) => {
      let length = shape.getTotalLength();
      if (getComputedStyle(shape).vectorEffect === 'non-scaling-stroke') {
        const matrix = shape.getScreenCTM();
        if (matrix) length *= Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
      }
      shape.style.setProperty('--draw-length', String(Math.ceil(length) + 2));
      shape.style.setProperty('--draw-index', String(index));
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const box = entry.boundingClientRect;
        const visible = entry.intersectionRect;
        const bottomShown = box.bottom <= window.innerHeight;
        const coversScreen = visible.height >= window.innerHeight * 0.6;
        const mostlyShown = entry.intersectionRatio >= 0.7;
        if (!bottomShown && !coversScreen && !mostlyShown) return;
        const isSvg = entry.target.hasAttribute('data-draw');
        // Measured right before drawing: the size on the screen is final by now
        if (isSvg) measure(entry.target);
        const attribute = isSvg ? 'data-draw' : 'data-draw-lines';
        entry.target.setAttribute(attribute, 'on');
        observer.unobserve(entry.target);
      });
    },
    { threshold: THRESHOLDS },
  );
  items.forEach((item) => observer.observe(item));
}
