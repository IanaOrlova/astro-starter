// Submits forms to the site's own endpoint — a Cloudflare Pages Function (functions/api/lead.ts) that emails them.
// Listens to the submit event that forms.js dispatches after successful validation.
// Form markup: <form name="cta" action="/api/lead" method="POST" data-functional-form data-form-name="cta">
//   + hidden input form-name (which form); "elapsed" is added on submit: ms since the page opened
//     (measured by one browser clock; the endpoint marks too fast submissions as possible spam)
//     and the honeypot "hp_ref" (hidden from people; bots fill it — see functions/api/lead.ts).
//     "page" is added on submit: the full page address (with UTM tags) — shown in the email.
// Success → the form is hidden, [data-form-success] is shown at the form's height (the page doesn't jump);
// error → [data-form-fail] is shown.

// When the page was opened (performance.now() — not affected by the computer's clock)
const openedAt = performance.now();

async function sendForm(form) {
  const data = new FormData(form);
  data.set('elapsed', String(Math.round(performance.now() - openedAt)));
  data.set('page', location.href);
  const response = await fetch(form.action, {
    method: 'POST',
    body: new URLSearchParams(data),
  });
  if (!response.ok) throw new Error('Form submit failed: ' + response.status);
}

export function initFormSubmit() {
  document.querySelectorAll('form[data-functional-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const parent = form.parentNode;
      const success = parent.querySelector('[data-form-success]');
      const fail = parent.querySelector('[data-form-fail]');
      // Hide a previous error on every attempt: forms.js resets the button when the error becomes visible,
      // so it has to go from hidden to visible each time (otherwise a second failure locks the button)
      if (fail) fail.style.display = 'none';

      try {
        await sendForm(form);
        // The success block takes the form's height, so the content below doesn't move up
        if (success) success.style.setProperty('--form-height', `${form.offsetHeight}px`);
        form.reset();
        // forms.js resets the button once it sees the form is hidden
        form.style.display = 'none';
        if (success) success.style.display = 'flex';
      } catch {
        if (fail) fail.style.display = 'block';
      }
    });
  });
}
