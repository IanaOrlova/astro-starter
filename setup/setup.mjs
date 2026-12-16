// Project setup — run once, right after creating a project from the template: npm run setup
// Asks for the project name, the short name for addresses, language and whether the site uses Sanity, then:
//   - fills site.config.mjs, wrangler.jsonc (Worker names, rate limiter ids) and, with Sanity, sanity/env.ts,
//     the Studio address (studio/sanity.cli.ts, public/_redirects) and the Studio package name;
//   - without Sanity: puts the no-CMS variants from setup/static/ in place, deletes the Sanity files (studio/ too),
//     packages and docs, so nothing unused is left;
//   - cuts the text between "sanity:start / sanity:end" or "static:start / static:end" markers in every text file
//     (whichever mode was not chosen) and removes the markers themselves;
//   - deletes this setup folder and the "setup" script, then runs npm install (and in studio/ with Sanity).
// The workers.dev address, branches, Cloudflare and GitHub come next: npm run connect.
// The choice is made once and is not changed later.
// Non-interactive (CI, tests): node setup/setup.mjs --name="Name" --slug=name --lang=uk --country=UA
//   --cms=sanity --project-id=abc123 [--no-install]
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const setupDir = path.join(root, 'setup');
const file = (p) => path.join(root, p);

/** Files and folders that exist only with Sanity */
const SANITY_ONLY = [
  'sanity',
  'studio',
  'src/lib/sanity',
  'scripts/sanity-seed.mjs',
  'scripts/token-expiry-check.mjs',
  'scripts/lib/sanity-images.mjs',
  '.claude/rules/sanity.md',
  '.claude/skills/sanity-schema',
];
/** The site's Sanity packages (the Studio's own live in studio/package.json and go with the folder) */
const SANITY_PACKAGES = ['@sanity/client', '@sanity/image-url'];
const SANITY_SCRIPTS = ['sanity:seed'];
/** Text files the markers are looked for in */
const TEXT_EXT = new Set(['.md', '.ts', '.mjs', '.js', '.astro', '.css', '.json', '.jsonc', '.yml', '.txt', '.example', '']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.astro', 'setup', '.wrangler', '.cache']);

// --- Answers -------------------------------------------------------------------
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, ...v] = a.slice(2).split('=');
      return [k, v.length ? v.join('=') : true];
    }),
);

if (!existsSync(setupDir)) {
  console.error('This project is already set up (the setup folder is gone).');
  process.exit(1);
}

const rl = args.cms ? null : createInterface({ input: process.stdin, output: process.stdout });
const ask = async (key, question, fallback) => {
  if (args[key] !== undefined) return String(args[key]);
  if (!rl) return fallback;
  const answer = (await rl.question(`${question}${fallback ? ` [${fallback}]` : ''}: `)).trim();
  return answer || fallback;
};

const name = await ask('name', 'Project name (site title, Studio title)', 'Project');
const slugOf = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const slug = slugOf(
  await ask(
    'slug',
    'Short name for addresses: Worker <slug>.….workers.dev and <slug>-staging, Studio <slug>.sanity.studio (latin)',
    slugOf(name) || 'site',
  ),
);
if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(slug)) {
  console.error('The short name must be latin letters, digits and hyphens.');
  process.exit(1);
}
const lang = await ask('lang', 'Site language (html lang, ISO 639-1)', 'uk');
const country = (await ask('country', 'Country for the address in JSON-LD (ISO 3166-1)', 'UA')).toUpperCase();
const cmsAnswer = (await ask('cms', 'Use Sanity as the CMS? (sanity / none)', 'sanity')).toLowerCase();
const useSanity = ['sanity', 'yes', 'y', 'так', 'да'].includes(cmsAnswer);
const projectId = useSanity ? await ask('project-id', 'Sanity Project ID (sanity.io/manage → the project)', '') : '';
rl?.close();

if (useSanity && !/^[a-z0-9]+$/.test(projectId)) {
  console.error(
    'A Sanity Project ID is required (lowercase letters and digits). Create a project at sanity.io/manage.',
  );
  process.exit(1);
}

// --- Helpers -------------------------------------------------------------------
const read = (p) => readFileSync(file(p), 'utf8');
const write = (p, text) => writeFileSync(file(p), text);
const replaceIn = (p, pairs) => {
  let text = read(p);
  for (const [from, to] of pairs) {
    if (!from.test(text)) throw new Error(`setup: pattern ${from} not found in ${p}`);
    text = text.replace(from, to);
  }
  write(p, text);
};

/** Every text file of the project (without node_modules, git, build output and this folder) */
function textFiles(dir = root) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(entry)) out.push(...textFiles(full));
    } else if (TEXT_EXT.has(path.extname(entry)) || entry.startsWith('.')) {
      out.push(full);
    }
  }
  return out;
}

/** Removes the blocks of the mode that was not chosen and the marker lines of the chosen one */
function applyMarkers(text, drop, keep) {
  const lines = text.split(/\r?\n/);
  const out = [];
  let skipping = false;
  for (const line of lines) {
    if (line.includes(`${drop}:start`)) {
      skipping = true;
      continue;
    }
    if (line.includes(`${drop}:end`)) {
      skipping = false;
      continue;
    }
    if (line.includes(`${keep}:start`) || line.includes(`${keep}:end`) || line.includes('setup:note')) continue;
    if (!skipping) out.push(line);
  }
  return out.join('\n');
}

// --- Apply ---------------------------------------------------------------------
replaceIn('site.config.mjs', [
  [/name: '[^']*'/, `name: '${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`],
  [/lang: '[^']*'/, `lang: '${lang}'`],
  [/country: '[^']*'/, `country: '${country}'`],
  [/const WORKER = '[^']*'/, `const WORKER = '${slug}'`],
]);
// Rate limiter namespaces are per Cloudflare account: random ids, so two sites in one account don't share a counter
const namespaceId = () => String(10000 + Math.floor(Math.random() * 89_000_000));
replaceIn('wrangler.jsonc', [
  [/"name": "project"/, `"name": "${slug}"`],
  [/"name": "project-staging"/, `"name": "${slug}-staging"`],
  [/"database_name": "project-leads"/, `"database_name": "${slug}-leads"`],
  [/"database_name": "project-staging-leads"/, `"database_name": "${slug}-staging-leads"`],
  [/"namespace_id": "1001"/, `"namespace_id": "${namespaceId()}"`],
  [/"namespace_id": "1002"/, `"namespace_id": "${namespaceId()}"`],
]);
replaceIn('src/data/settings.ts', [
  [/siteTitle: '[^']*'/, `siteTitle: '${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`],
]);

if (useSanity) {
  replaceIn('sanity/env.ts', [[/projectId = '[^']*';.*$/m, `projectId = '${projectId}';`]]);
  replaceIn('studio/sanity.cli.ts', [[/studioHost: '[^']*'/, `studioHost: '${slug}'`]]);
  replaceIn('public/_redirects', [[/https:\/\/project\.sanity\.studio/g, `https://${slug}.sanity.studio`]]);
  for (const p of ['studio/package.json', 'studio/package-lock.json']) {
    replaceIn(p, [[/"name": "project-studio"/g, `"name": "${slug}-studio"`]]);
  }
} else {
  // No-CMS variants of the mode-specific files, then the Sanity-only files go
  cpSync(path.join(setupDir, 'static'), root, { recursive: true });
  for (const p of SANITY_ONLY) rmSync(file(p), { recursive: true, force: true });
  const pkg = JSON.parse(read('package.json'));
  for (const dep of SANITY_PACKAGES) {
    delete pkg.dependencies?.[dep];
    delete pkg.devDependencies?.[dep];
  }
  for (const script of SANITY_SCRIPTS) delete pkg.scripts[script];
  // package-lock.json stays: npm install prunes the removed packages and keeps every other version pinned
  write('package.json', JSON.stringify(pkg, null, 2) + '\n');
}

const [drop, keep] = useSanity ? ['static', 'sanity'] : ['sanity', 'static'];
for (const f of textFiles()) {
  const text = readFileSync(f, 'utf8');
  if (!/(sanity|static):(start|end)|setup:note/.test(text)) continue;
  const next = applyMarkers(text, drop, keep);
  if (next !== text.replace(/\r\n/g, '\n')) writeFileSync(f, next);
}

const pkg = JSON.parse(read('package.json'));
delete pkg.scripts.setup;
pkg.name = slug;
write('package.json', JSON.stringify(pkg, null, 2) + '\n');
rmSync(setupDir, { recursive: true, force: true });

console.log(`\nSet up "${name}" — ${useSanity ? `Astro + Sanity (project ${projectId})` : 'Astro only, no CMS'}.`);
if (!args['no-install']) {
  console.log('Installing packages…');
  execSync('npm install', { cwd: root, stdio: 'inherit' });
  if (useSanity) execSync('npm install', { cwd: file('studio'), stdio: 'inherit' });
}
console.log(`
Next steps:
  1. Tokens from the Figma design: ask Claude to run the figma-tokens skill (works with and without Figma variables).
  2. npm run dev → http://localhost:4321/${useSanity ? '   Studio: cd studio && npm run dev → http://localhost:3333/' : ''}
  3. Build the sections from Figma frames (figma-to-section skill); delete the example section when the first real one is done.
  4. git add -A && git commit -m "Project setup" on main, then npm run connect: Cloudflare (Workers ${slug} / ${slug}-staging,
     lead databases), ${useSanity ? 'Sanity (datasets, content, webhooks, Studio), ' : ''}GitHub (branch dev, Actions secrets). Try --dry-run first.
`);
