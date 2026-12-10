// Fluid-масштабування: ставить --viewport-width (ширина вікна без скролбару, не більше --max).
// Оригінал — _source/base.js (рядки 2–36). Код НЕ ЗМІНЮВАТИ. Підключається inline у <head> BaseLayout.
(function () {
  const root = document.documentElement;
  let prevWidth = null;

  function getMax() {
    return parseFloat(getComputedStyle(root).getPropertyValue('--max'));
  }

  function hasScrollbar() {
    return root.scrollHeight > root.clientHeight;
  }

  function update() {
    const clientWidth = root.clientWidth;
    const max = getMax();
    const viewportWidth = clientWidth >= max ? max : clientWidth;

    if (viewportWidth === prevWidth) return;
    prevWidth = viewportWidth;

    root.style.setProperty('--viewport-width', viewportWidth);
  }

  update();
  window.addEventListener('resize', update);
  window.addEventListener('load', update);

  const observer = new ResizeObserver(() => {
    if (hasScrollbar()) {
      update();
    }
  });

  observer.observe(root);
})();
