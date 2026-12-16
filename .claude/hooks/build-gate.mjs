// Stop: before Claude ends the turn, check the project — astro check and the build.
// Runs only if sources changed since the last successful check.
// On error it returns it to Claude (exit 2), who must fix it instead of finishing.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readInput, projectRoot, fail } from './lib.mjs';

const input = readInput();
// Infinite-loop guard: if Claude is already continuing because of this hook, don't block again.
if (input.stop_hook_active) process.exit(0);

const root = projectRoot(input);
const astroPkg = path.join(root, 'node_modules/astro/package.json');
// The project doesn't exist yet (stages 1–3) — nothing to check.
if (!existsSync(path.join(root, 'package.json')) || !existsSync(astroPkg)) process.exit(0);
// The CLI file is taken from Astro's package.json: it moved once (astro.js → bin/astro.mjs in Astro 7), and a
// hard-coded path made this check skip itself silently.
const { bin } = JSON.parse(readFileSync(astroPkg, 'utf8'));
const astroBin = path.join(path.dirname(astroPkg), typeof bin === 'string' ? bin : bin.astro);
if (!existsSync(astroBin)) fail('build-gate: Astro CLI not found at ' + astroBin + ' — fix the path in this hook.');

const stampFile = path.join(root, '.claude/.build-gate-stamp');
const lastOk = existsSync(stampFile) ? statSync(stampFile).mtimeMs : 0;

const WATCH = [
  'src',
  'sanity',
  'public',
  'astro.config.mjs',
  'astro.config.ts',
  'site.config.mjs',
  'worker',
  'package.json',
  'tsconfig.json',
];
if (newestMtime(WATCH.map((p) => path.join(root, p))) <= lastOk) process.exit(0);

// 1. astro check (types and templates) — if @astrojs/check is installed
if (existsSync(path.join(root, 'node_modules/@astrojs/check'))) {
  run(['check'], 'astro check');
}
// 2. Build
run(['build'], 'astro build');
// 3. Heavy SVG blurs in the built site (rules/css.md → "Big blurred decor")
checkSvgBlurs(path.join(root, 'dist'));

writeFileSync(stampFile, new Date().toISOString());
process.exit(0);

// ---------------------------------------------------------------------------

function run(args, label) {
  const res = spawnSync(process.execPath, [astroBin, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 8 * 60 * 1000,
    env: { ...process.env, FORCE_COLOR: '0', CI: '1' },
  });
  if (res.status === 0) return;
  const out = `${res.stdout || ''}\n${res.stderr || ''}`
    .split('\n')
    .filter((l) => l.trim())
    .slice(-60)
    .join('\n');
  const reason = res.error ? `\n(${res.error.message})` : '';
  fail(`build-gate: "${label}" failed — fix it before finishing:${reason}\n${out}`);
}

// A big Gaussian blur in an SVG (Figma glows, soft gradients) is re-rendered by the browser while the page
// scrolls: on unixstudio two blurred band backgrounds dropped frames across half the page. Such decor ships as a
// bitmap (avif / webp). Small blurs (icon shadows) are fine, hence the threshold.
function checkSvgBlurs(dist) {
  const MAX_STD_DEVIATION = 10;
  const found = [];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (/\.(svg|html)$/.test(name)) {
        const text = readFileSync(file, 'utf8');
        for (const match of text.matchAll(/<feGaussianBlur[^>]*stdDeviation="([\d.]+)/g)) {
          if (Number(match[1]) > MAX_STD_DEVIATION) {
            found.push(`${path.relative(dist, file)} (stdDeviation ${match[1]})`);
            break;
          }
        }
      }
    }
  };
  walk(dist);
  if (found.length) {
    fail(
      `build-gate: SVG with a big blur in the built site — scrolling over it stutters. Export it as a bitmap ` +
        `(avif / webp via getImage, rasterized once in Chrome), see rules/css.md → "Big blurred decor":\n` +
        found.map((f) => `  ${f}`).join('\n'),
    );
  }
}

function newestMtime(paths) {
  let newest = 0;
  const walk = (p) => {
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      const name = path.basename(p);
      if (name === 'node_modules' || name.startsWith('.')) return;
      for (const child of readdirSync(p)) walk(path.join(p, child));
    } else if (st.mtimeMs > newest) {
      newest = st.mtimeMs;
    }
  };
  paths.forEach(walk);
  return newest;
}
