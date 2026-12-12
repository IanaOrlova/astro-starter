// Form validation. The logic is ported from Webflow (_source/base.js) unchanged,
// only the selectors changed: everything is found by data attributes (see .claude/rules/scripts.md).
//
// Markup:
//   <form data-functional-form data-form-name="Footer form">
//     <input id="email" type="email" name="email" data-form-required />
//     <div data-form-error data-form-error-for="email"
//          data-error-empty="Enter email" data-error-invalid="Enter a valid email">Enter email</div>
//     <button data-submit-button="true" data-waiting-text="Sending…"><span>Send</span></button>
//   </form>
//   <div data-form-fail>…</div>  (next to the form, in the same parent element)

let errorIdCounter = 0;

export function initializeForm(form) {
  // Hide all error messages and clear the error state
  form.querySelectorAll('[data-form-error]').forEach((el) => (el.style.display = 'none'));
  form.querySelectorAll('[data-state="error"]').forEach((el) => {
    el.classList.remove('error');
    el.removeAttribute('data-state');
  });

  let hasFormErrors = false;

  // Field error element: first by the data-form-error-for binding, otherwise a sibling in the same parent
  const resolveErrorEl = function (field) {
    const fieldId = field.getAttribute('id');
    if (fieldId) {
      const linked = form.querySelector('[data-form-error-for="' + fieldId + '"]');
      if (linked) return linked;
    }
    return field.parentNode.querySelector('[data-form-error]');
  };

  // kind: 'empty' — the field is empty, 'invalid' — filled incorrectly (email).
  // If the error element has data-error-empty / data-error-invalid, use the matching text.
  const fieldError = function (visualEl, controls, errorEl, kind) {
    if (errorEl) {
      const message = kind && errorEl.getAttribute('data-error-' + kind);
      if (message) errorEl.textContent = message;
      errorEl.style.display = 'block';
      errorEl.setAttribute('role', 'alert');
      if (!errorEl.id) errorEl.id = 'form-error-' + ++errorIdCounter;
    }
    // The error class is for styling only, data-state is for the script to find fields
    visualEl.classList.add('error');
    visualEl.setAttribute('data-state', 'error');
    (controls || []).forEach((control) => {
      control.setAttribute('aria-invalid', 'true');
      if (errorEl && errorEl.id) control.setAttribute('aria-describedby', errorEl.id);
    });
    hasFormErrors = true;
  };

  // Phone: digits and + only
  form.querySelectorAll('input[type="tel"]').forEach((phoneInput) => {
    phoneInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^0-9+]/g, '');
    });
  });

  const formErrorState = form.parentNode.querySelector('[data-form-fail]');
  if (formErrorState) formErrorState.style.display = 'none';

  const submitButton = form.querySelector('[data-submit-button="true"]');
  if (!submitButton) return;

  const buttonTextEl = submitButton.querySelector('span');
  const originalSubmitText = buttonTextEl ? buttonTextEl.textContent : '';
  const loadingText = submitButton.getAttribute('data-waiting-text') || originalSubmitText; // no waiting text: the button keeps its own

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

  // The button returns to normal when the form is hidden (success) or the submit error is shown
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

    form.querySelectorAll('[data-form-required]').forEach((field) => {
      const errorEl = resolveErrorEl(field);

      if (field.getAttribute('type') === 'checkbox' && !field.checked) {
        const checkboxUI = field.parentNode.querySelector('[data-form-checkbox]');
        if (checkboxUI) fieldError(checkboxUI, [field], errorEl);
      } else if (field.querySelector('input[type="radio"]')) {
        const radioGroup = field.querySelectorAll('input[type="radio"]');
        const isChecked = Array.from(radioGroup).some((radio) => radio.checked);
        if (!isChecked) fieldError(field, radioGroup, errorEl);
      } else if (field.value.trim().length === 0) {
        // First check whether the field is filled at all
        fieldError(field, [field], errorEl, 'empty');
      } else if (field.getAttribute('type') === 'email' && !isValidEmail(field.value)) {
        // Only then — whether the email is valid
        fieldError(field, [field], errorEl, 'invalid');
      }
    });

    return !hasFormErrors;
  };

  submitButton.addEventListener('click', function (e) {
    e.preventDefault();
    // Already sending: pointer-events: none stops the mouse, but not Enter in a field or the keyboard on the button
    if (submitButton.getAttribute('aria-disabled') === 'true') return;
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
    this.parentNode.querySelectorAll('[data-state="error"]').forEach((el) => {
      el.classList.remove('error');
      el.removeAttribute('data-state');
    });
    const errorMsg = resolveErrorEl(this);
    if (errorMsg) errorMsg.style.display = 'none';
    [this, ...this.querySelectorAll('input, select, textarea')].forEach((el) => {
      if (el.getAttribute('aria-invalid') === 'true') {
        el.setAttribute('aria-invalid', 'false');
        el.removeAttribute('aria-describedby');
      }
    });
  };

  form.querySelectorAll('[data-form-required], [type="checkbox"]').forEach((field) => {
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

/** Initializes all forms on the page */
export function initForms() {
  document.querySelectorAll('form[data-functional-form]').forEach((form) => {
    initializeForm(form);
  });
}
