// POST /api/lead — receives the site's lead forms and sends them by email via Resend.
// Called by the Worker (worker/index.ts) for every request to /api/lead.
// Settings (Cloudflare → the Worker → Settings → Variables and Secrets, always type Secret: a deploy overwrites
// plain-text dashboard variables; locally — .dev.vars):
//   RESEND_API_KEY  — secret, Resend API key (resend.com → API Keys)
//   LEAD_EMAIL_TO   — backup recipient: gets every submission when there are no main recipients,
//                     a hidden copy (bcc) otherwise, and everything if sending to the main recipients fails
//   Main recipients — src/lib/lead-recipients.ts (with a CMS: the client's addresses from the private «Заявки»
//                     document in Sanity, read on every submission with SANITY_API_READ_TOKEN — a secret Viewer
//                     token — so they change without a rebuild; without a CMS: none).
//                     Without a verified domain Resend delivers only to the Resend account email.
//   LEAD_EMAIL_FROM — sender; default "Site <onboarding@resend.dev>" (works without a domain)
// Spam protection: a honeypot field, a minimum fill time and a per-IP rate limit (Workers Rate Limiting binding
// LEAD_LIMITER from wrangler.jsonc; without it — a best-effort in-memory limit). Both signs (trap + speed) —
// dropped as a bot; one sign — sent, marked in the subject, so a real person is never lost (autofill can fill the trap,
// a person can be fast). Dropped and marked submissions are logged
// (Cloudflare → Workers & Pages → the Worker → Observability → Logs), without personal data.
// The test Worker (branch dev) has SITE_ENV = "staging" (wrangler.jsonc): its emails say so in the subject and go only
// to LEAD_EMAIL_TO (the developer): it shares the client's content, and test leads must not reach the client.
// Storage: every valid lead is saved to D1 (binding LEADS, table "leads" from migrations/) BEFORE the email, and its
// email_status is updated after (sent / failed). A saved lead is never lost: if the email fails, the visitor still gets
// "ok" and the lead waits in the database (export: npm run leads). Without the binding or if D1 fails — email only.
// Responses: 200 { ok: true } | 400 invalid | 429 too many attempts | 500 neither saved nor sent.

// Main recipients: with Sanity — the client's addresses from «Заявки»; without Sanity — none (LEAD_EMAIL_TO gets everything)
import { mainRecipients } from '../src/lib/lead-recipients';
import { EMAIL_RE } from '../src/lib/email';

/** D1 binding (wrangler.jsonc → d1_databases): only the methods used here */
interface D1Database {
  prepare(query: string): {
    bind(...values: unknown[]): { run(): Promise<{ meta: { last_row_id?: number } }> };
  };
}

/** Workers Rate Limiting binding (wrangler.jsonc → ratelimits) */
interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  RESEND_API_KEY?: string;
  LEAD_EMAIL_TO?: string;
  LEAD_EMAIL_FROM?: string;
  /** Sanity Viewer token: reads the private recipients document (Sanity only) */
  SANITY_API_READ_TOKEN?: string;
  /** "staging" on the test Worker (wrangler.jsonc → env.staging.vars); empty = production */
  SITE_ENV?: string;
  LEAD_LIMITER?: RateLimiter;
  LEADS?: D1Database;
}

/** Form names → human titles for the email subject */
const FORM_TITLES: Record<string, string> = {
  cta: 'Форма внизу сторінки',
  'request-popup': 'Попап «Залишити заявку»',
};

/** Fields in the order they appear in the email */
const FIELDS: [name: string, label: string][] = [
  ['name', 'Ім’я'],
  ['phone', 'Телефон'],
  ['email', 'Email'],
  ['format', 'Формат'],
  ['message', 'Коментар'],
];

const MIN_FILL_MS = 3000; // faster than this — a bot
const RATE_LIMIT = 5; // submissions per IP …
const RATE_WINDOW_MS = 60_000; // … per minute

// Fallback limit when the binding is missing: lives in the memory of one isolate, so it is not global,
// but it stops a bot hammering the form from one address.
const hits = new Map<string, number[]>();

function isRateLimitedInMemory(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

/** Per-IP limit: the Cloudflare binding (shared across all locations) when present, else the in-memory one */
async function isRateLimited(ip: string, env: Env): Promise<boolean> {
  if (env.LEAD_LIMITER) {
    try {
      return !(await env.LEAD_LIMITER.limit({ key: ip })).success;
    } catch {
      // the limiter failing must never block a real lead
      return false;
    }
  }
  return isRateLimitedInMemory(ip);
}

const json = (body: object, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * The page the form was sent from: the "page" field (full address with UTM tags), else the Referer.
 * Only addresses of this site are accepted, so a bot can't put a foreign link into the email.
 */
function pageAddress(value: string, request: Request): string {
  const host = new URL(request.url).host;
  for (const candidate of [value, request.headers.get('Referer') ?? '']) {
    try {
      const url = new URL(candidate);
      if (url.host === host && /^https?:$/.test(url.protocol)) {
        // The #anchor is the last menu section visited, not where the form is — drop it, keep the UTM tags
        url.hash = '';
        return url.href.slice(0, 500);
      }
    } catch {
      // not a URL — try the next source
    }
  }
  return '';
}

/** "09.12, 23:41" in Kyiv time */
const kyivTime = () =>
  new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

const splitEmails = (value = '') =>
  value
    .split(/[,;\n]/)
    // Tolerate quotes and spaces pasted around the address in the dashboard
    .map((address) => address.trim().replace(/^["'<]+|["'>]+$/g, ''))
    .filter(Boolean);

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export async function handleLead(request: Request, env: Env): Promise<Response> {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return json({ ok: false, error: 'invalid' }, 400);
  }
  const field = (name: string) =>
    String(data.get(name) ?? '')
      .trim()
      .slice(0, 2000);

  const formName = field('form-name');

  // Fill time, measured in the browser (one clock, so a wrong computer clock doesn't matter)
  const elapsed = Number(field('elapsed'));
  const tooFast = !(elapsed >= MIN_FILL_MS);
  // Honeypot ("website" — its old name, for pages cached before the rename)
  const trapFilled = Boolean(field('hp_ref') || field('website'));

  // Trap filled AND sent instantly — a bot: answer "ok" so it doesn't retry, but send nothing
  if (trapFilled && tooFast) {
    console.log('lead: dropped, honeypot filled and sent too fast', { form: formName, elapsed: field('elapsed') });
    return json({ ok: true });
  }
  // Only one sign — maybe a person (browser autofill can fill the trap or be fast): send, marked in the subject
  const suspicious = trapFilled || tooFast;
  // Why the email is marked — shown in it, so the reader can judge
  const reasons = [
    trapFilled && 'заповнене приховане поле (так буває через автозаповнення браузера)',
    tooFast &&
      (field('elapsed')
        ? `форму надіслано за ${(elapsed / 1000).toFixed(1)} с після відкриття сторінки`
        : 'невідомо, скільки часу заповнювали форму'),
  ].filter(Boolean);
  const note = reasons.length ? `Чому позначено як можливий спам: ${reasons.join('; ')}.` : '';
  if (suspicious) {
    console.log('lead: marked as possible spam', { form: formName, trapFilled, elapsed: field('elapsed') });
  }

  if (await isRateLimited(request.headers.get('CF-Connecting-IP') ?? 'unknown', env)) {
    return json({ ok: false, error: 'rate' }, 429);
  }

  // The same required fields as on the site (forms.js) — the browser check can be bypassed
  const email = field('email');
  if (!field('name') || !field('phone') || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ ok: false, error: 'invalid' }, 400);
  }

  const page = pageAddress(field('page'), request);

  // Save first: whatever happens to the email, the lead stays in the database
  let leadId: number | undefined;
  try {
    const result = await env.LEADS?.prepare(
      'INSERT INTO leads (form, name, phone, email, format, message, page, suspicious, spam_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        formName,
        field('name'),
        field('phone'),
        email,
        field('format'),
        field('message'),
        page,
        suspicious ? 1 : 0,
        note,
      )
      .run();
    leadId = result?.meta.last_row_id;
  } catch (error) {
    console.error('lead: saving to D1 failed, email only', String(error));
  }
  const saved = leadId !== undefined;

  /** Marks the saved lead sent / failed; a failed email of a saved lead still answers "ok" (nothing is lost) */
  const finish = async (status: 'sent' | 'failed', error?: string) => {
    if (saved) {
      try {
        await env.LEADS?.prepare('UPDATE leads SET email_status = ? WHERE id = ?').bind(status, leadId).run();
      } catch (updateError) {
        console.error('lead: updating email_status failed', String(updateError));
      }
    }
    if (status === 'sent') return json({ ok: true });
    if (saved) {
      console.error('lead: email not sent, the lead is saved in D1 (npm run leads)', { id: leadId });
      return json({ ok: true });
    }
    return json({ ok: false, error }, 500);
  };

  // An invalid backup address (quotes or a line break pasted into the secret) is skipped, not sent to Resend:
  // Resend rejects the whole email for one bad address, and the lead would be lost
  const backupRaw = splitEmails(env.LEAD_EMAIL_TO);
  const backup = backupRaw.filter((address) => EMAIL_RE.test(address));
  if (backup.length < backupRaw.length) {
    console.error(
      'lead: LEAD_EMAIL_TO has an invalid address, skipped (retype the secret by hand: quotes, spaces, invisible or Cyrillic characters)',
    );
  }
  if (!env.RESEND_API_KEY) {
    console.error('lead: RESEND_API_KEY is not set');
    return finish('failed', 'config');
  }

  // Main recipients (CMS); the backup address gets a hidden copy (or everything, when Sanity has none).
  // The test site never mails the client: only the backup address.
  const staging = env.SITE_ENV === 'staging';
  const main = staging ? [] : await mainRecipients({ token: env.SANITY_API_READ_TOKEN });
  const to = main.length ? main : backup;
  const bcc = main.length ? backup.filter((address) => !main.includes(address)) : [];
  if (!to.length) {
    console.error('lead: no recipients (no main recipients and LEAD_EMAIL_TO is empty)');
    return finish('failed', 'config');
  }

  const source = FORM_TITLES[formName] ?? (formName || 'Сайт');
  const rows = FIELDS.filter(([name]) => field(name)).map(([name, label]) => [label, field(name)]);
  const preview = ['name', 'phone', 'email'].map(field).filter(Boolean).join(', ');

  const message = {
    from: env.LEAD_EMAIL_FROM || 'Site <onboarding@resend.dev>',
    // "Reply" goes to the visitor; an address Resend can't take (e.g. Cyrillic) would reject the whole email,
    // so it is set only when valid — the address is in the email body anyway
    ...(EMAIL_RE.test(email) && { reply_to: email }),
    // The time keeps every submission a separate email (Gmail threads emails with the same subject)
    subject: `${staging ? '[ТЕСТОВИЙ САЙТ] ' : ''}${suspicious ? '[можливо спам] ' : ''}Нова заявка: ${field('name')} — ${source}, ${kyivTime()}`,
    text: [
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      `Звідки: ${source}`,
      ...(page ? [`Сторінка: ${page}`] : []),
      ...(note ? ['', note] : []),
    ].join('\n'),
    // Hidden first line: the inbox preview shows it instead of the table cells glued together
    html: `<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div><table cellpadding="6">${rows
      .map(([label, value]) => `<tr><td><b>${escapeHtml(label)}</b></td><td>${escapeHtml(value)}</td></tr>`)
      .join('')}</table><p>Звідки: ${escapeHtml(source)}${
      page ? `<br>Сторінка: <a href="${escapeHtml(page)}">${escapeHtml(page)}</a>` : ''
    }</p>${note ? `<p style="color:#b42318">${escapeHtml(note)}</p>` : ''}`,
  };

  const send = (recipients: { to: string[]; bcc?: string[] }) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...message, to: recipients.to, ...(recipients.bcc?.length && { bcc: recipients.bcc }) }),
    });

  let response = await send({ to, bcc });
  // Resend refused the client's addresses (e.g. the sender domain isn't verified yet, or a typo):
  // don't lose the lead — send it to the backup address alone
  if (!response.ok && main.length && backup.length) {
    console.error(
      'lead: sending to the main recipients failed, using the backup',
      response.status,
      await response.text(),
    );
    response = await send({ to: backup });
  }

  if (!response.ok) {
    console.error('lead: Resend error', response.status, await response.text());
    return finish('failed', 'send');
  }
  return finish('sent');
}
