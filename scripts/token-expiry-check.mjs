// Reminds before the GitHub token inside the Sanity webhooks runs out (run daily by leads-check.yml).
// When it expires, publishing in the Studio silently stops rebuilding the site.
// The date lives in .github/webhook-token-expires (YYYY-MM-DD, written by npm run connect).
// No file → nothing to check. 30 days or less left (or already expired) → exit 1, so GitHub emails a failed run.
// Usage: node scripts/token-expiry-check.mjs [--today=YYYY-MM-DD] (the flag is for testing)
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WARN_DAYS = 30;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, '.github/webhook-token-expires');

if (!existsSync(file)) {
  console.log('No .github/webhook-token-expires: no webhook token with an expiry date, nothing to check.');
  process.exit(0);
}

const date = readFileSync(file, 'utf8').trim();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error(`.github/webhook-token-expires should hold one date YYYY-MM-DD, found "${date}".`);
  process.exit(1);
}

const todayArg = process.argv.find((a) => a.startsWith('--today='))?.slice(8);
const today = Date.parse(todayArg ?? new Date().toISOString().slice(0, 10));
const daysLeft = Math.round((Date.parse(date) - today) / 86_400_000);

if (daysLeft > WARN_DAYS) {
  console.log(`The webhook token is valid until ${date} (${daysLeft} days left).`);
  process.exit(0);
}

console.error(
  `${daysLeft > 0 ? `The GitHub token in the Sanity webhooks expires on ${date} (${daysLeft} days left).` : `The GitHub token in the Sanity webhooks expired on ${date}: publishing in the Studio no longer rebuilds the site.`}
Replace it:
  1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token:
     Repository access → Only select repositories → this repository; Repository permissions → Contents: Read and write;
     an expiry date (note it).
  2. sanity.io/manage → the project → API → Webhooks → "GitHub deploy" and "GitHub deploy staging" → Edit →
     HTTP headers → Authorization: Bearer <the new token> → Save (both webhooks).
  3. Publish any change in the Studio and check GitHub → Actions: Deploy starts.
  4. Write the new date to .github/webhook-token-expires and commit it to dev and main.`,
);
process.exit(1);
