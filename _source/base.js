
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

 let errorIdCounter = 0;

    function initializeForm(form) {
      form.querySelectorAll('[wr-type="error"]').forEach((el) => (el.style.display = 'none'));
      form.querySelectorAll('.error').forEach((el) => el.classList.remove('error'));

      let hasFormErrors = false;

      const resolveErrorEl = function (field) {
        const fieldId = field.getAttribute('id');
        if (fieldId) {
          const linked = form.querySelector('[wr-error-id="' + fieldId + '"]');
          if (linked) return linked;
        }
        return field.parentNode.querySelector('[wr-type="error"]');
      };

      const fieldError = function (visualEl, controls, errorEl) {
        if (errorEl) {
          errorEl.style.display = 'block';
          errorEl.setAttribute('role', 'alert');
          if (!errorEl.id) errorEl.id = 'wr-error-' + ++errorIdCounter;
        }
        visualEl.classList.add('error');
        (controls || []).forEach((control) => {
          control.setAttribute('aria-invalid', 'true');
          if (errorEl && errorEl.id) control.setAttribute('aria-describedby', errorEl.id);
        });
        hasFormErrors = true;
      };

      form.querySelectorAll('input[type="tel"]').forEach((phoneInput) => {
        phoneInput.addEventListener('input', (e) => {
          e.target.value = e.target.value.replace(/[^0-9+]/g, '');
        });
      });

      const formErrorState = form.parentNode.querySelector('.w-form-fail');
      if (formErrorState) formErrorState.style.display = 'none';

      const submitButton = form.querySelector('[data-submit-button="true"]');
      if (!submitButton) return;

      const buttonTextEl = submitButton.querySelector('span');
      const originalSubmitText = buttonTextEl ? buttonTextEl.textContent : '';
      const loadingText = submitButton.getAttribute('data-waiting-text') || 'Waiting...';

      const resetSubmitButton = function () {
        submitButton.style.pointerEvents = 'auto';
        submitButton.removeAttribute('aria-disabled');
        if (buttonTextEl) buttonTextEl.textContent = originalSubmitText;
      };

      const setSubmitButtonLoading = function () {
        submitButton.style.pointerEvents = 'none';
        submitButton.setAttribute('aria-disabled', 'true');
        if (buttonTextEl) buttonTextEl.textContent = loadingText;
      };

      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.attributeName === 'style') {
            const isFormHidden = form.style.display === 'none';
            const isErrorVisible = formErrorState && formErrorState.style.display !== 'none';
            if (isFormHidden || isErrorVisible) resetSubmitButton();
          }
        });
      });
      observer.observe(form, {
        attributes: true,
      });
      if (formErrorState)
        observer.observe(formErrorState, {
          attributes: true,
        });

      const isValidEmail = function (value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      };

      const validateForm = function () {
        hasFormErrors = false;

        form.querySelectorAll('[wr-type="required-field"]').forEach((field) => {
          const errorEl = resolveErrorEl(field);

          if (field.getAttribute('type') === 'checkbox' && !field.checked) {
            const checkboxUI = field.parentNode.querySelector('.w-checkbox-input');
            if (checkboxUI) fieldError(checkboxUI, [field], errorEl);
          } else if (field.querySelector('input[type="radio"]')) {
            const radioGroup = field.querySelectorAll('input[type="radio"]');
            const isChecked = Array.from(radioGroup).some((radio) => radio.checked);
            if (!isChecked) fieldError(field, radioGroup, errorEl);
          } else if (field.value.trim().length === 0) {
            fieldError(field, [field], errorEl);
          } else if (field.getAttribute('type') === 'email' && !isValidEmail(field.value)) {
            fieldError(field, [field], errorEl);
          }
        });

        return !hasFormErrors;
      };

      submitButton.addEventListener('click', function (e) {
        e.preventDefault();
        if (validateForm()) {
          setSubmitButtonLoading();
          form.dispatchEvent(
            new Event('submit', {
              bubbles: true,
              cancelable: true,
            }),
          );
        } else {
          const firstInvalid = form.querySelector('[aria-invalid="true"]');
          if (firstInvalid && typeof firstInvalid.focus === 'function') firstInvalid.focus();
        }
      });

      const clearErrors = function () {
        this.parentNode.querySelectorAll('.error').forEach((el) => el.classList.remove('error'));
        const errorMsg = resolveErrorEl(this);
        if (errorMsg) errorMsg.style.display = 'none';
        [this, ...this.querySelectorAll('input, select, textarea')].forEach((el) => {
          if (el.getAttribute('aria-invalid') === 'true') {
            el.setAttribute('aria-invalid', 'false');
            el.removeAttribute('aria-describedby');
          }
        });
      };

      form.querySelectorAll('[wr-type="required-field"], [type="checkbox"]').forEach((field) => {
        if (field.querySelector('input[type="radio"]')) {
          field.querySelectorAll('input[type="radio"]').forEach((radio) => {
            radio.addEventListener('change', clearErrors.bind(field));
          });
        } else if (field.getAttribute('type') === 'checkbox') {
          field.addEventListener('change', clearErrors);
        } else {
          field.addEventListener('input', clearErrors);
        }
      });

      form.querySelectorAll('input').forEach((field) => {
        field.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitButton.click();
          }
        });
      });
    }

    document.querySelectorAll('form[data-functional-form]').forEach((form) => {
      initializeForm(form);
    });
  });


    const header = document.querySelector('.header');
    if (header) {
      window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
          header.classList.add('header-scrolled');
        } else {
          header.classList.remove('header-scrolled');
        }
      });
    }

    // --- ЛОГІКА СКРОЛУ ТА МЕНЮ (LENIS) ---
    const mobileMenu = document.querySelector('.mobile-menu-items');
    let lenis;

    try {
      lenis = new Lenis({
        autoRaf: true,
        prevent: (node) => {
          if (!(node instanceof HTMLElement)) return false;

          const shouldPrevent = mobileMenu && mobileMenu.scrollHeight > window.innerHeight;
          return shouldPrevent && node.closest('.mobile-menu-items');
        },
      });
    } catch (err) {
      console.warn('Lenis init failed, continuing without smooth scroll', err);
      return;
    }

    // Stop scroll on element click
    document.querySelectorAll('[data-lenis-stop]').forEach((el) => {
      el.addEventListener('click', () => lenis.stop());
    });

    // Start scroll on element click
    document.querySelectorAll('[data-lenis-start]').forEach((el) => {
      el.addEventListener('click', () => lenis.start());
    });

    // Знаходимо головну кнопку меню (гамбургер)
    const toggleBtn = document.querySelector('.menu-btn[data-lenis-toggle]');

    if (toggleBtn) {
      // Toggle scroll on element click (відкриття/закриття меню)
      toggleBtn.addEventListener('click', () => {
        toggleBtn.classList.toggle('stop-scroll');
        toggleBtn.classList.contains('stop-scroll') ? lenis.stop() : lenis.start();
      });
    }

    // Закриття меню при кліку на будь-яке посилання в мобільному меню
    document.querySelectorAll('.mobile-menu-items .header-menu-link').forEach((link) => {
      link.addEventListener('click', () => {
        // Перевіряємо, чи меню зараз відкрите (чи є клас stop-scroll на кнопці)
        if (toggleBtn && toggleBtn.classList.contains('stop-scroll')) {
          toggleBtn.click(); // Імітуємо клік по кнопці меню для його закриття
        }
      });
    });
    // Закриття меню при перевороті телефону
    window.matchMedia('(orientation: landscape)').addEventListener('change', (e) => {
      if (e.matches && toggleBtn && toggleBtn.classList.contains('stop-scroll')) {
        toggleBtn.click();
      }
    });

    // Додаткові кнопки меню
    const menuButton = document.querySelector('[data-menu-btn]');
    if (menuButton) {
      document.querySelectorAll('.mobile-menu_btn').forEach((button) => {
        button.addEventListener('click', function () {
          menuButton.click();
        });
      });
    }
  });