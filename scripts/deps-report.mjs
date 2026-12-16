// Package report: which packages have newer versions and which have known vulnerabilities. Changes nothing.
// Run monthly by .github/workflows/deps-report.yml (the report is the run's summary; the run fails when there is
// something to look at, so GitHub emails it) or by hand: npm run deps.
// Folders: the site (/) and, with Sanity, the Studio (/studio). Each needs its packages installed (npm ci).
// Usage: node scripts/deps-report.mjs [--check] (--check: exit 1 when there is anything in the report)
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const folders = [
  ['Site', root],
  ['Studio', path.join(root, 'studio')],
].filter(([, dir]) => existsSync(path.join(dir, 'package.json')));

/** npm prints JSON even when it exits 1 (outdated / audit findings), so the exit code is ignored */
function npmJson(args, cwd) {
  // One command string through the shell: npm is npm.cmd on Windows, and the arguments here are fixed
  const result = spawnSync(`npm ${args.join(' ')} --json`, { cwd, encoding: 'utf8', shell: true });
  try {
    return JSON.parse(result.stdout || '{}');
  } catch {
    return {};
  }
}

/** "minor" / "patch" / "MAJOR" between two versions */
function kind(from = '', to = '') {
  const [a, b] = [from, to].map((v) => v.split('.').map(Number));
  if (a[0] !== b[0]) return 'MAJOR';
  return a[1] !== b[1] ? 'minor' : 'patch';
}

const lines = [`# Package report — ${new Date().toISOString().slice(0, 10)}`, ''];
let findings = 0;

for (const [name, dir] of folders) {
  lines.push(`## ${name}`, '');

  const outdated = Object.entries(npmJson(['outdated'], dir)).filter(([, p]) => p.current && p.current !== p.latest);
  if (outdated.length === 0) lines.push('Every package is up to date.', '');
  else {
    findings += outdated.length;
    lines.push('| Package | Installed | Latest | Update |', '|---|---|---|---|');
    for (const [pkg, p] of outdated)
      lines.push(`| ${pkg} | ${p.current} | ${p.latest} | ${kind(p.current, p.latest)} |`);
    lines.push('');
  }

  const audit = npmJson(['audit'], dir);
  const counts = audit.metadata?.vulnerabilities ?? {};
  const serious = (counts.high ?? 0) + (counts.critical ?? 0);
  if (!counts.total) lines.push('No known vulnerabilities.', '');
  else {
    findings += counts.total;
    lines.push(
      `Vulnerabilities: ${counts.critical ?? 0} critical, ${counts.high ?? 0} high, ${counts.moderate ?? 0} moderate, ${counts.low ?? 0} low` +
        (serious ? ' — **look at high / critical first**' : ''),
      '',
    );
    // Only the packages the project installs itself: that is what an update fixes
    const direct = Object.values(audit.vulnerabilities ?? {}).filter((v) => v.isDirect);
    for (const v of direct) {
      const via = v.via.map((x) => (typeof x === 'string' ? x : x.title)).join('; ');
      lines.push(`- ${v.name} (${v.severity}): ${via}`);
    }
    if (direct.length) lines.push('');
  }
}

lines.push(
  '## What to do',
  '',
  '- patch / minor: update in a branch from dev (`npm update`, in studio/ too), `npm run build`, look at the test site, then dev → main.',
  '- MAJOR: read the package changelog first; ask Claude to plan the upgrade.',
  '- A vulnerability whose fix npm offers as a downgrade or a "breaking change" is often a false alarm for a static site: check what the package does at runtime before acting.',
);

const report = lines.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
if (check && findings > 0) {
  console.log(`\n${findings} item(s) to look at: the run fails on purpose, so GitHub emails this report.`);
  process.exit(1);
}
