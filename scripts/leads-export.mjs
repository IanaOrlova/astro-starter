// Exports the leads saved by the Worker (D1, table "leads") to a CSV file for Excel / Google Sheets.
// Run: npm run leads                    — the live site, every lead
//      npm run leads -- --staging       — the test site
//      npm run leads -- --since=2027-01-01  — only leads from this date (UTC)
//      npm run leads -- --local         — the local database of npm run preview:cf (a check without Cloudflare)
//      npm run leads -- --check         — exits with an error if a lead of the last 25 hours wasn't emailed
//                                         (run daily by .github/workflows/leads-check.yml: GitHub emails a failed run)
// Needs Cloudflare access: `npx wrangler login` once (or CLOUDFLARE_API_TOKEN in the environment).
// The file goes to leads/ (not committed: it holds personal data). Separator ";" and a BOM, so Excel with
// a Ukrainian / Russian locale opens it in columns with Cyrillic intact; Google Sheets detects ";" itself.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const staging = args.includes('--staging');
const local = args.includes('--local');
const check = args.includes('--check');
const since = args.find((arg) => arg.startsWith('--since='))?.split('=')[1];
if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) {
  console.error('--since takes a date as YYYY-MM-DD');
  process.exit(1);
}

// The daily check in GitHub Actions of a repository that isn't connected yet (the template itself, a new
// project before npm run connect) has no Cloudflare secrets and no database: nothing to check, not a failure.
if (check && process.env.GITHUB_ACTIONS && !process.env.CLOUDFLARE_API_TOKEN) {
  console.log('No CLOUDFLARE_API_TOKEN secret: the project is not connected yet (npm run connect), nothing to check.');
  process.exit(0);
}

const COLUMNS = [
  ['id', '№'],
  ['created_at', 'Дата (UTC)'],
  ['form', 'Форма'],
  ['name', 'Ім’я'],
  ['phone', 'Телефон'],
  ['email', 'Email'],
  ['format', 'Формат'],
  ['message', 'Коментар'],
  ['page', 'Сторінка'],
  ['suspicious', 'Можливо спам'],
  ['spam_reason', 'Чому'],
  ['email_status', 'Лист'],
];

const query = check
  ? "SELECT id, created_at, form, email_status FROM leads WHERE email_status != 'sent' AND created_at >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-25 hours') ORDER BY id"
  : `SELECT ${COLUMNS.map(([column]) => column).join(', ')} FROM leads${
      since ? ` WHERE created_at >= '${since}'` : ''
    } ORDER BY id`;

// wrangler's own script, run by this Node without a shell: a shell would read ">=" in the query as a redirect
const wrangler = path.resolve('node_modules/wrangler/bin/wrangler.js');
let output;
try {
  output = execFileSync(
    process.execPath,
    [
      wrangler,
      'd1',
      'execute',
      'LEADS',
      local ? '--local' : '--remote',
      '--json',
      '--command',
      query,
      ...(staging ? ['--env', 'staging'] : []),
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 256 * 1024 * 1024 },
  );
} catch {
  console.error('\nCould not read the database. Run `npx wrangler login` and check that npm run connect created it.');
  process.exit(1);
}

const rows = JSON.parse(output)[0]?.results ?? [];

if (check) {
  if (!rows.length) {
    console.log('All leads of the last 25 hours were emailed.');
    process.exit(0);
  }
  // No personal data in the CI log: only ids, time, form and status
  console.error(
    `${rows.length} lead(s) were saved but NOT emailed — check RESEND_API_KEY / recipients, then npm run leads:`,
  );
  for (const row of rows) console.error(`  #${row.id} ${row.created_at} ${row.form || ''} ${row.email_status}`);
  process.exit(1);
}
const STATUS = { sent: 'надіслано', failed: 'НЕ надіслано', pending: 'не надіслано' };

/** One CSV cell: quoted when it holds the separator, quotes or line breaks */
const cell = (value) => {
  const text = String(value ?? '');
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const lines = [
  COLUMNS.map(([, title]) => cell(title)).join(';'),
  ...rows.map((row) =>
    COLUMNS.map(([column]) => {
      if (column === 'suspicious') return row.suspicious ? 'так' : '';
      if (column === 'email_status') return STATUS[row.email_status] ?? row.email_status;
      return cell(row[column]);
    }).join(';'),
  ),
];

const dir = path.resolve('leads');
mkdirSync(dir, { recursive: true });
const file = path.join(
  dir,
  `leads-${local ? 'local' : staging ? 'staging' : 'production'}-${new Date().toISOString().slice(0, 10)}.csv`,
);
writeFileSync(file, '\uFEFF' + lines.join('\r\n') + '\r\n');
console.log(`${rows.length} leads → ${path.relative(process.cwd(), file)}`);
