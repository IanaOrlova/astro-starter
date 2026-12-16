// Connects a freshly set up project to its services, once, right after `npm run setup` and the first commit:
//   Cloudflare — the workers.dev subdomain into site.config.mjs; D1 databases (live + test) into wrangler.jsonc
//                and their table; both Workers deployed with their secrets;
//   Sanity     — (with a CMS) the staging dataset, a Viewer token for the Worker, the design content seeded into
//                both datasets, two webhooks → GitHub, the Studio deployed (its appId into studio/sanity.cli.ts);
//   GitHub     — branch dev from main, both pushed; Actions secrets CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID.
// Safe to run again: whatever already exists (databases, dataset, webhooks, branch) is found and reused.
//
// Run: npm run connect             — asks for the keys (input hidden), then does everything above
//      npm run connect -- --dry-run — only checks access and prints what it would do, changes nothing
//
// Asked for (never saved to files or printed): a Cloudflare API token, the Resend API key, the backup lead address,
// optionally the sender; with Sanity — a GitHub token for the webhooks.
// Needs: git with an "origin" on GitHub; with Sanity `cd studio && npx sanity login` once;
// the GitHub CLI (`gh auth login`) for the Actions secrets — without it the script prints what to add by hand.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const root = process.cwd();
const dryRun = process.argv.includes('--dry-run');
const useSanity = existsSync(path.join(root, 'studio', 'sanity.cli.ts'));
const file = (p) => path.join(root, p);
const read = (p) => readFileSync(file(p), 'utf8');

// --- Output --------------------------------------------------------------------------
const step = (text) => console.log(`\n▶ ${text}`);
const ok = (text) => console.log(`  ✓ ${text}`);
const info = (text) => console.log(`  ${text}`);
function fail(text) {
  console.error(`\n✗ ${text}`);
  process.exit(1);
}

// --- Running tools without a shell (a shell would mangle quotes and ">" on Windows) ---------
const BIN = {
  wrangler: file('node_modules/wrangler/bin/wrangler.js'),
  astro: file('node_modules/astro/bin/astro.mjs'),
  sanity: file('studio/node_modules/sanity/bin/sanity'),
};

/** Runs a command; returns { status, stdout, stderr }. `show` hands it the terminal (output and questions) */
function run(cmd, args, { cwd = root, input, env, show = false } = {}) {
  const isNodeScript = cmd in BIN;
  const result = spawnSync(isNodeScript ? process.execPath : cmd, isNodeScript ? [BIN[cmd], ...args] : args, {
    cwd,
    input,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: [
      show ? 'inherit' : input === undefined ? 'ignore' : 'pipe',
      show ? 'inherit' : 'pipe',
      show ? 'inherit' : 'pipe',
    ],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) return { status: 1, stdout: '', stderr: String(result.error.message) };
  return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

/** Runs and stops the script with a message if the command fails */
function must(cmd, args, options = {}, what = `${cmd} ${args[0]}`) {
  const result = run(cmd, args, options);
  if (result.status !== 0) fail(`${what} failed:\n${(result.stderr || result.stdout).trim().slice(-1500)}`);
  return result.stdout;
}

const sanity = (args, options = {}) => run('sanity', args, { cwd: file('studio'), ...options });
const sanityJson = (args, what) => {
  const out = must('sanity', args, { cwd: file('studio') }, what);
  try {
    return JSON.parse(out);
  } catch {
    fail(`${what}: unexpected answer from Sanity:\n${out.slice(0, 500)}`);
  }
};

// --- Questions (secrets typed without echo) --------------------------------------------
async function ask(question, { secret = false, optional = false } = {}) {
  for (;;) {
    const answer = await new Promise((resolve) => {
      const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
      if (secret) {
        // Print the question, then swallow the echo of what is typed
        rl._writeToOutput = (text) => {
          if (text.includes(question)) rl.output.write(text);
        };
      }
      rl.question(`  ${question}: `, (value) => {
        rl.close();
        if (secret) process.stdout.write('\n');
        resolve(value.trim());
      });
    });
    if (answer || optional) return answer;
    info('  (required)');
  }
}

// --- Cloudflare API --------------------------------------------------------------------
let cfToken = '';
async function cf(pathname, { method = 'GET', body } = {}) {
  const response = await fetch(`https://api.cloudflare.com/client/v4${pathname}`, {
    method,
    headers: { Authorization: `Bearer ${cfToken}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok && data.success !== false, status: response.status, data };
}
const cfError = (res) => (res.data?.errors ?? []).map((e) => e.message).join('; ') || `HTTP ${res.status}`;

// --- Project facts ---------------------------------------------------------------------
const siteConfig = read('site.config.mjs');
const worker = siteConfig.match(/const WORKER = '([^']+)'/)?.[1];
const siteName = siteConfig.match(/name: '((?:[^'\\]|\\.)*)'/)?.[1] ?? worker;
if (!worker || existsSync(file('setup'))) fail('Run `npm run setup` first.');
const wranglerConfig = read('wrangler.jsonc');
const dbNames = {
  production: wranglerConfig.match(/"database_name": "([^"]+-leads)"/)?.[1],
  staging: wranglerConfig.match(/"database_name": "([^"]+-staging-leads)"/)?.[1],
};

console.log(
  `Connecting "${siteName}" (Workers ${worker} / ${worker}-staging)${dryRun ? ' — dry run, nothing changes' : ''}`,
);

// ======================================================================================
step('Checking git and GitHub');
if (run('git', ['--version']).status !== 0) fail('git is not installed.');
const origin = run('git', ['remote', 'get-url', 'origin']).stdout.trim();
const repo = origin.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/)?.[1];
if (!repo) fail('No GitHub remote "origin". Create the repository (GitHub → Use this template) and clone it.');
ok(`repository ${repo}`);
const branch = run('git', ['branch', '--show-current']).stdout.trim();
if (branch !== 'main') fail(`Run it on branch main (now: ${branch || 'none'}).`);
if (run('git', ['rev-parse', '--verify', 'HEAD']).status !== 0) fail('Make the first commit on main first.');
if (run('git', ['status', '--porcelain']).stdout.trim()) {
  fail('There are uncommitted changes: commit them first (connect commits its own config changes).');
}
const hasGh = run('gh', ['auth', 'status']).status === 0;
info(
  hasGh
    ? '✓ GitHub CLI signed in'
    : '! GitHub CLI (gh) missing or not signed in: the Actions secrets will be listed to add by hand',
);

if (useSanity) {
  step('Checking Sanity');
  if (!existsSync(BIN.sanity)) fail('Install the Studio packages: cd studio && npm install');
  const me = sanity(['api', 'users/me', '--global']);
  if (me.status !== 0) fail('Not signed in to Sanity: cd studio && npx sanity login');
  ok('signed in');
}

// ======================================================================================
step('Keys (typed text is hidden, nothing is saved)');
info('Cloudflare → My Profile → API Tokens → Create Token → template "Edit Cloudflare Workers",');
info('check that D1 · Edit is ticked in it (add it if not), choose the account, no IP filter.');
cfToken = await ask('Cloudflare API token', { secret: true });

// Cloudflare first: a wrong token stops here, before anything is created
const accounts = await cf('/accounts');
if (!accounts.ok) fail(`The Cloudflare token doesn't work: ${cfError(accounts)}`);
let account = accounts.data.result[0];
if (accounts.data.result.length > 1) {
  accounts.data.result.forEach((a, i) => info(`${i + 1}. ${a.name}`));
  const choice = Number(await ask('Which account (number)')) - 1;
  account = accounts.data.result[choice] ?? fail('No such account.');
}
const accountId = account.id;
ok(`Cloudflare account "${account.name}"`);

const sub = await cf(`/accounts/${accountId}/workers/subdomain`);
const subdomain = sub.data?.result?.subdomain;
// Tell a failed request (token permissions) apart from an account that really has no subdomain:
// Cloudflare answers 10007 "not found" only in the second case
const subNotSet = sub.data?.errors?.some((e) => e.code === 10007);
if (!sub.ok && !subNotSet) fail(`Can't read the workers.dev subdomain: ${cfError(sub)}`);
if (!subdomain) {
  fail(
    'The account has no workers.dev subdomain yet: open Cloudflare → Compute → Workers & Pages once ' +
      '(a new account gets its subdomain on the first visit), then run again.',
  );
}
ok(`workers.dev subdomain: ${subdomain}`);

const d1Check = await cf(`/accounts/${accountId}/d1/database?per_page=100`);
if (!d1Check.ok) fail(`The token can't use D1 (add Account · D1 · Edit to it): ${cfError(d1Check)}`);

info('Resend → API Keys → Create (Sending access).');
const resendKey = await ask('Resend API key', { secret: true });
info('Backup address: gets every lead while there is no domain in Resend — the email of your Resend account.');
const leadEmailTo = await ask('LEAD_EMAIL_TO');
const leadEmailFrom = await ask('LEAD_EMAIL_FROM (Enter — none until the domain is verified)', { optional: true });
let githubToken = '';
let githubTokenExpires = '';
if (useSanity) {
  info(`GitHub → Settings → Developer settings → Fine-grained tokens → Generate: only ${repo},`);
  info('Repository permissions → Contents: Read and write. Lets Sanity start a deploy on publish.');
  githubToken = await ask('GitHub token for the webhooks', { secret: true });
  // GitHub answers with the token's expiry date: it goes to .github/webhook-token-expires (a daily reminder in
  // leads-check.yml before it runs out). A wrong token fails here instead of on the first publish.
  const gh = await fetch(`https://api.github.com/repos/${repo}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${githubToken}` },
  });
  if (!gh.ok)
    fail(`GitHub doesn't accept the token for ${repo} (HTTP ${gh.status}): check the repository and Contents access.`);
  githubTokenExpires = gh.headers.get('github-authentication-token-expiration')?.slice(0, 10) ?? '';
  ok(githubTokenExpires ? `GitHub token valid until ${githubTokenExpires}` : 'GitHub token without an expiry date');
}

if (dryRun) {
  step('Dry run: everything is reachable. Without --dry-run the script would:');
  for (const line of [
    `write WORKERS_SUBDOMAIN = '${subdomain}' to site.config.mjs`,
    `create or reuse the D1 databases ${dbNames.production} and ${dbNames.staging}, apply migrations/`,
    ...(useSanity
      ? [
          'create the staging dataset if missing, a Viewer token for the Worker, seed both datasets',
          'create the webhooks "GitHub deploy" and "GitHub deploy staging" if missing',
          'deploy the Studio and write its appId to studio/sanity.cli.ts',
        ]
      : []),
    'commit the config, create branch dev, push main and dev',
    `build and deploy ${worker} and ${worker}-staging, set their secrets`,
    hasGh ? 'set the GitHub Actions secrets' : 'print the GitHub Actions secrets to add by hand',
  ]) {
    info(`- ${line}`);
  }
  process.exit(0);
}

// ======================================================================================
step('Cloudflare: site address and lead databases');
let configText = read('site.config.mjs').replace(
  /const WORKERS_SUBDOMAIN = '[^']*'/,
  `const WORKERS_SUBDOMAIN = '${subdomain}'`,
);
writeFileSync(file('site.config.mjs'), configText);
ok('site.config.mjs');

const existingDbs = d1Check.data.result ?? [];
let wranglerText = read('wrangler.jsonc');
for (const [env, name] of Object.entries(dbNames)) {
  let db = existingDbs.find((d) => d.name === name);
  if (!db) {
    const created = await cf(`/accounts/${accountId}/d1/database`, { method: 'POST', body: { name } });
    if (!created.ok) fail(`Creating the database ${name} failed: ${cfError(created)}`);
    db = created.data.result;
    ok(`database ${name} created`);
  } else {
    ok(`database ${name} exists`);
  }
  const placeholder = env === 'staging' ? 'set-by-npm-run-connect-staging' : 'set-by-npm-run-connect';
  wranglerText = wranglerText.replace(
    new RegExp(`("database_name": "${name}",\\s*"database_id": ")[^"]*(")`),
    `$1${db.uuid}$2`,
  );
  if (!wranglerText.includes(db.uuid)) wranglerText = wranglerText.replace(placeholder, db.uuid);
}
writeFileSync(file('wrangler.jsonc'), wranglerText);
ok('wrangler.jsonc');

const cfEnv = { CLOUDFLARE_API_TOKEN: cfToken, CLOUDFLARE_ACCOUNT_ID: accountId };
for (const env of ['production', 'staging']) {
  must(
    'wrangler',
    ['d1', 'migrations', 'apply', 'LEADS', '--remote', ...(env === 'staging' ? ['--env', 'staging'] : [])],
    { env: cfEnv },
    `Migrations (${env})`,
  );
  ok(`table "leads" ready (${env})`);
}

// ======================================================================================
let sanityReadToken = '';
if (useSanity) {
  step('Sanity: datasets, tokens, content, webhooks, Studio');
  const datasets = sanityJson(['api', 'projects/{projectId}/datasets', '--global'], 'Listing datasets').map(
    (d) => d.name,
  );
  for (const name of ['production', 'staging']) {
    if (datasets.includes(name)) {
      ok(`dataset ${name} exists`);
    } else {
      must(
        'sanity',
        ['datasets', 'create', name, '--visibility', 'public'],
        { cwd: file('studio') },
        `Dataset ${name}`,
      );
      ok(`dataset ${name} created`);
    }
  }

  // Tokens: one with the same label from an earlier run is replaced (its key can't be read back)
  const tokens = sanityJson(['tokens', 'list', '--json'], 'Listing tokens');
  const newToken = (label, role) => {
    for (const old of tokens.filter((t) => t.label === label)) {
      sanity(['tokens', 'delete', old.id, '-y']);
    }
    const created = sanityJson(['tokens', 'add', label, '--role', role, '--json', '-y'], `Token "${label}"`);
    const key = created.key ?? created.token;
    if (!key) fail(`Token "${label}": no key in the answer.`);
    return { key, id: created.id };
  };

  sanityReadToken = newToken(`Worker: lead recipients (${worker})`, 'viewer').key;
  ok('Viewer token for the Worker (goes only to its secrets)');

  // Seed with a temporary Editor token, deleted right after: nothing is written to .env
  const seedToken = newToken(`connect: seed (temporary)`, 'editor');
  for (const dataset of ['production', 'staging']) {
    const seeded = run(process.execPath, [file('scripts/sanity-seed.mjs')], {
      env: { SANITY_API_WRITE_TOKEN: seedToken.key, SANITY_DATASET: dataset },
    });
    if (seeded.status !== 0) {
      sanity(['tokens', 'delete', seedToken.id, '-y']);
      fail(`Seeding ${dataset} failed:\n${(seeded.stderr || seeded.stdout).slice(-1500)}`);
    }
    ok(`content seeded (${dataset})`);
  }
  sanity(['tokens', 'delete', seedToken.id, '-y']);

  const hooks = sanityJson(
    ['api', 'hooks/projects/{projectId}', '--api-version', 'v2021-10-04', '--global'],
    'Listing webhooks',
  );
  let hookCreated = false;
  for (const [name, dataset, event] of [
    ['GitHub deploy', 'production', 'sanity-publish'],
    ['GitHub deploy staging', 'staging', 'sanity-publish-staging'],
  ]) {
    if (hooks.some((h) => h.name === name && !h.deletedAt)) {
      ok(`webhook "${name}" exists`);
      continue;
    }
    const hook = {
      type: 'document',
      name,
      dataset,
      url: `https://api.github.com/repos/${repo}/dispatches`,
      httpMethod: 'POST',
      apiVersion: 'v2021-03-25',
      includeDrafts: false,
      // Private documents (lead recipients) don't trigger a rebuild: the site doesn't use them
      rule: {
        on: ['create', 'update', 'delete'],
        filter: '!(_id in path("private.**"))',
        projection: `{"event_type": "${event}"}`,
      },
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${githubToken}` },
    };
    must(
      'sanity',
      [
        'api',
        'hooks/projects/{projectId}',
        '-X',
        'POST',
        '--api-version',
        'v2021-10-04',
        '--global',
        '--input',
        '-',
        '-H',
        'Content-Type: application/json',
      ],
      { cwd: file('studio'), input: JSON.stringify(hook) },
      `Webhook "${name}"`,
    );
    ok(`webhook "${name}" created`);
    hookCreated = true;
  }
  // The date belongs to the token inside the webhooks: written only when this run created them
  if (hookCreated && githubTokenExpires) {
    writeFileSync(file('.github/webhook-token-expires'), `${githubTokenExpires}\n`);
    ok(`.github/webhook-token-expires: ${githubTokenExpires} (a reminder comes 30 days before)`);
  }

  info('Deploying the Studio (first time: Sanity may ask a question)…');
  const studioHost = read('studio/sanity.cli.ts').match(/studioHost: '([^']+)'/)?.[1];
  const deployed = run('sanity', ['deploy', '-y'], { cwd: file('studio'), show: true });
  if (deployed.status !== 0)
    fail(
      'The Studio deploy failed (the name may be taken: change studioHost in studio/sanity.cli.ts and public/_redirects).',
    );
  const apps = sanityJson(['api', 'projects/{projectId}/user-applications', '--global'], 'Listing Studio apps');
  const app = apps.find((a) => a.appHost === studioHost);
  const cli = read('studio/sanity.cli.ts');
  if (app && !cli.includes(app.id)) {
    writeFileSync(
      file('studio/sanity.cli.ts'),
      cli.replace(/deployment: \{ autoUpdates: false \}/, `deployment: { appId: '${app.id}', autoUpdates: false }`),
    );
  }
  ok(`Studio https://${studioHost}.sanity.studio`);
}

// ======================================================================================
step('Git: commit, branch dev, push');
run('git', ['add', '-A']);
if (run('git', ['diff', '--cached', '--quiet']).status !== 0) {
  must('git', [
    'commit',
    '-m',
    'Connect Cloudflare (workers.dev, D1 databases)' + (useSanity ? ' and Sanity (Studio app id)' : ''),
  ]);
  ok('config committed');
}
if (run('git', ['rev-parse', '--verify', 'dev']).status !== 0) {
  must('git', ['branch', 'dev']);
  ok('branch dev created from main');
} else if (run('git', ['merge-base', '--is-ancestor', 'dev', 'main']).status === 0) {
  // A rerun: dev has no work of its own yet, so it follows main (fixes committed between runs)
  must('git', ['branch', '-f', 'dev', 'main']);
  ok('branch dev moved up to main');
}

// ======================================================================================
step('Workers: build, deploy, secrets');
const secrets = {
  RESEND_API_KEY: resendKey,
  LEAD_EMAIL_TO: leadEmailTo,
  ...(leadEmailFrom && { LEAD_EMAIL_FROM: leadEmailFrom }),
  ...(useSanity && { SANITY_API_READ_TOKEN: sanityReadToken }),
};
for (const env of ['production', 'staging']) {
  const name = env === 'staging' ? `${worker}-staging` : worker;
  info(`Building and deploying ${name}…`);
  must('astro', ['build'], { env: { SITE_ENV: env } }, `Build (${env})`);
  must('wrangler', ['deploy', ...(env === 'staging' ? ['--env', 'staging'] : [])], { env: cfEnv }, `Deploy ${name}`);
  for (const [key, value] of Object.entries(secrets)) {
    const res = await cf(`/accounts/${accountId}/workers/scripts/${name}/secrets`, {
      method: 'PUT',
      body: { name: key, text: value, type: 'secret_text' },
    });
    if (!res.ok) fail(`Secret ${key} on ${name}: ${cfError(res)}`);
  }
  ok(`https://${name}.${subdomain}.workers.dev (secrets: ${Object.keys(secrets).join(', ')})`);
}

// ======================================================================================
step('GitHub: Actions secrets and push');
if (hasGh) {
  must('gh', ['secret', 'set', 'CLOUDFLARE_API_TOKEN', '--repo', repo], { input: cfToken }, 'gh secret set');
  must('gh', ['secret', 'set', 'CLOUDFLARE_ACCOUNT_ID', '--repo', repo], { input: accountId }, 'gh secret set');
  ok('CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID');
} else {
  info(`! Add by hand: github.com/${repo} → Settings → Secrets and variables → Actions → New repository secret:`);
  info('  CLOUDFLARE_API_TOKEN — the same Cloudflare token you typed above');
  info(`  CLOUDFLARE_ACCOUNT_ID — ${accountId}`);
}
must('git', ['push', '-u', 'origin', 'main']);
must('git', ['push', '-u', 'origin', 'dev']);
ok('main and dev pushed (GitHub Actions deploys them again — a check that CI works)');

// ======================================================================================
console.log(`
Done.
  Live site:  https://${worker}.${subdomain}.workers.dev   (branch main, noindex until launch)
  Test site:  https://${worker}-staging.${subdomain}.workers.dev   (branch dev)${
    useSanity
      ? `\n  Studio:     https://${read('studio/sanity.cli.ts').match(/studioHost: '([^']+)'/)?.[1]}.sanity.studio`
      : ''
  }
Next:
  - git checkout dev — all work goes there; main gets only what the client confirmed.
  - Send a test lead on the test site; npm run leads -- --staging shows it.${
    useSanity
      ? `\n  - The GitHub token in the webhooks expires (the date is in .github/webhook-token-expires): Leads check fails\n    30 days before; then replace it in sanity.io/manage → API → Webhooks (both) and update the date.`
      : ''
  }`);
