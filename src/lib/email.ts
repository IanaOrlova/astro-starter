// Recipient addresses for the lead emails: plain ASCII only. A look-alike Cyrillic letter or an invisible character
// pasted into a secret passes a loose check, but Resend rejects the whole email for it.
export const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
