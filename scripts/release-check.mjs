// Release check: the automated part of the pre-handover checklist (the release-check skill, step 2).
// Builds the site and checks the built pages in dist/: HTML validity, links, images, meta, SEO files, CSS layers,
// heavy SVG blurs, template leftovers and the browser console. Prints a report (in Russian: it is read by the
// developer) and saves it to .cache/release-check.md.
//
//   npm run release-check                  build + all checks
//   npm run release-check -- --no-build    check the existing dist/ (build it yourself first)
//   npm run release-check -- --no-browser  skip the console check (no Chromium needed)
//   node scripts/release-check.mjs --no-build --ci   in the Deploy workflow: leftovers are only 🟡, the report also
//                                                    goes to the run's summary page on GitHub
//
// Environment: the test site when SITE_ENV=staging or the current git branch is dev, else the live site.
// Template leftovers block only the final check of the live site: on the test site and in CI (--ci) they are 🟡,
// expected while the project is built.
// HTML rules: .htmlvalidate.json. no-redundant-role is off on purpose: lists get role="list" because Safari's
// VoiceOver stops announcing a <ul> without markers as a list.
// Exit code 1 when anything blocks the handover (🔴): the Deploy workflow can rely on it.
// Lighthouse, screenshots at 8 widths and the manual checklist stay in the skill.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const args = process.argv.slice(2);
const noBuild = args.includes('--no-build');
const noBrowser = args.includes('--no-browser');
const ci = args.includes('--ci');

const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
let staging = process.env.SITE_ENV ? process.env.SITE_ENV === 'staging' : branch === 'dev';
const env = { ...process.env, FORCE_COLOR: '0', SITE_ENV: staging ? 'staging' : 'production' };
const hasSanity = existsSync(path.join(root, 'sanity'));

/** Findings: level → message → pages it was found on (one line per message, pages listed once). */
const findings = { block: new Map(), fix: new Map(), minor: new Map() };
const done = [];
function add(level, message, page = '') {
  const pages = findings[level].get(message) ?? new Set();
  if (page) pages.add(page);
  findings[level].set(message, pages);
}
/** Template leftovers: block the final check of the live site, only a warning on the test site and in CI. */
const leftover = (message) => add(staging || ci ? 'fix' : 'block', `Остаток шаблона: ${message}`);

// ---------------------------------------------------------------------------
// 1. Build
// The CLI file comes from Astro's package.json (it moved once: astro.js → bin/astro.mjs in Astro 7)
const astroPkg = path.join(root, 'node_modules/astro/package.json');
if (!existsSync(astroPkg)) {
  console.error('🔴 Пакеты не установлены: npm install');
  process.exit(1);
}
const astroBinField = JSON.parse(readFileSync(astroPkg, 'utf8')).bin;
const astroBin = path.join(
  path.dirname(astroPkg),
  typeof astroBinField === 'string' ? astroBinField : astroBinField.astro,
);
if (!noBuild) {
  for (const [cmd, label] of [
    ['check', 'astro check'],
    ['build', 'astro build'],
  ]) {
    process.stdout.write(`${label}…\n`);
    const res = spawnSync(process.execPath, [astroBin, cmd], { cwd: root, env, encoding: 'utf8' });
    if (res.status !== 0) {
      const out = `${res.stdout}\n${res.stderr}`
        .split('\n')
        .filter((l) => l.trim())
        .slice(-30)
        .join('\n');
      console.error(`\n🔴 ${label} не прошёл, дальше проверять нечего:\n${out}`);
      process.exit(1);
    }
  }
  done.push('сборка и astro check');
}
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('🔴 Нет собранного сайта (dist/index.html). Запусти без --no-build.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Pages of the built site
const files = walk(dist);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const pages = htmlFiles.map((file) => {
  const rel = path.relative(dist, file).split(path.sep).join('/');
  const url = '/' + rel.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  const html = readFileSync(file, 'utf8');
  const body = stripCode(html);
  return { file, url, html, body, is404: url === '/404', ids: new Set(attrValues(body, 'id')) };
});
const pageByUrl = new Map(pages.map((p) => [p.url, p]));
const distFiles = new Set(files.map((f) => '/' + path.relative(dist, f).split(path.sep).join('/')));
const redirects = readText(path.join(dist, '_redirects'))
  .split('\n')
  .map((l) => l.trim().split(/\s+/)[0])
  .filter((l) => l && !l.startsWith('#'));
const siteUrl = readSiteUrl();
// With --no-build the environment is the one dist/ was built for (the test site lives at <worker>-staging.…)
const builtStaging = /-staging\./.test(siteUrl);
if (noBuild && builtStaging !== staging) {
  add(
    'minor',
    `dist/ собран для ${builtStaging ? 'тестового' : 'живого'} сайта, проверяю его как ${builtStaging ? 'тестовый' : 'живой'}`,
  );
  staging = builtStaging;
}

// ---------------------------------------------------------------------------
// 2. HTML validity (html-validate, rules in .htmlvalidate.json)
try {
  const { HtmlValidate, FileSystemConfigLoader } = await import('html-validate');
  const validator = new HtmlValidate(new FileSystemConfigLoader());
  for (const page of pages) {
    const report = await validator.validateFile(page.file);
    for (const result of report.results) {
      for (const m of result.messages)
        add(m.severity === 2 ? 'block' : 'fix', `HTML: ${m.message} (${m.ruleId})`, page.url);
    }
  }
  done.push(`HTML (${pages.length} стр.)`);
} catch (error) {
  add('fix', `HTML не проверен: ${error.message}. Установи пакеты: npm install`);
}

// ---------------------------------------------------------------------------
// 3–5. Links, images, meta — page by page
const titles = new Map();
const descriptions = new Map();
const noindexPages = new Set();
for (const page of pages) {
  const { url, html, body } = page;
  const head = html.slice(0, html.indexOf('</head>'));

  // Meta
  if (!/<html[^>]*\slang="[^"]+"/.test(html)) add('block', 'Нет языка страницы (<html lang>)', url);
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').trim();
  if (!title) add('block', 'Нет <title>', url);
  else {
    if (!page.is404) titles.set(title, [...(titles.get(title) ?? []), url]);
    if (title.length > 60) add('minor', `Title длиннее 60 символов (${title.length})`, url);
  }
  const description = decode(metaContent(head, 'name', 'description') ?? '').trim();
  if (!page.is404) {
    if (!description) add('block', 'Нет meta description', url);
    else {
      descriptions.set(description, [...(descriptions.get(description) ?? []), url]);
      if (description.length < 120 || description.length > 160)
        add('minor', `Description не 120–160 символов (${description.length})`, url);
    }
    if (!/<link[^>]*rel="canonical"/.test(head)) add('fix', 'Нет canonical', url);
    if (!metaContent(head, 'property', 'og:image')) add('fix', 'Нет og:image (картинка для соцсетей)', url);
  }
  if (!/<link[^>]*rel="icon"/.test(head)) add('fix', 'Нет фавиконки', url);
  const h1 = (body.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) add('block', `На странице ${h1} заголовков <h1> (нужен ровно один)`, url);
  if (/noindex/.test(metaContent(head, 'name', 'robots') ?? '')) noindexPages.add(url);

  // CSS layers: the order is declared before any other style
  const firstStyle = head.search(/<style|<link[^>]*rel="stylesheet"/);
  const layerDecl = head.search(/@layer tokens, ?reset, ?base, ?vendor, ?typography, ?components, ?utilities;/);
  if (layerDecl === -1 || head.lastIndexOf('<', layerDecl) !== firstStyle)
    add('block', 'Порядок CSS-слоёв (@layer …) не объявлен первым стилем в <head>', url);

  // Links
  for (const a of tags(body, 'a')) {
    const href = a.href;
    if (href === undefined) {
      add('block', 'Ссылка без href', url);
      continue;
    }
    if (!href || href === '#') {
      add('block', `Пустая ссылка (href="${href}")`, url);
      continue;
    }
    if (/^(mailto|tel):/.test(href)) continue;
    // A link that opens a popup ("#request" → the request popup): its target is the dialog, not an anchor
    if (a['data-modal-open'] !== undefined) {
      if (!page.ids.has(a['data-modal-open']))
        add('block', `Ссылка открывает попап, которого нет на странице: ${href}`, url);
      continue;
    }
    const target = new URL(href, siteUrl + url);
    if (target.origin === siteUrl) {
      checkInternal(target, href, page);
    } else if (/^https?:$/.test(target.protocol)) {
      const rel = new Set((a.rel ?? '').split(/\s+/));
      const own = rel.has('me');
      const missing = (own ? ['noopener', 'noreferrer'] : ['nofollow', 'noreferrer', 'noopener']).filter(
        (r) => !rel.has(r),
      );
      if (missing.length) add('fix', `Внешняя ссылка ${href}: в rel не хватает ${missing.join(', ')}`, url);
      if (own && rel.has('nofollow'))
        add('fix', `Своя соцсеть ${href} с nofollow: убрать (rel="me noopener noreferrer")`, url);
      if (a.target !== '_blank') add('minor', `Внешняя ссылка ${href} открывается в той же вкладке`, url);
    }
  }

  // Images
  let priority = 0;
  for (const img of tags(body, 'img')) {
    const name = path.basename((img.src ?? '').split('?')[0]) || 'картинка';
    if (img.alt === undefined) add('block', `Картинка без alt: ${name}`, url);
    else if (img.alt === '' && !hiddenImage(body, img))
      add('minor', `Пустой alt без aria-hidden: ${name} (контентному фото нужен alt, декору — aria-hidden)`, url);
    else if (/\s-\s\d+$/.test(img.alt)) add('block', `Бессмысленный alt «${img.alt}»: ${name}`, url);
    if (!img.width || !img.height)
      add('fix', `Картинка без width / height (страница прыгает при загрузке): ${name}`, url);
    if (img.fetchpriority === 'high') priority++;
  }
  if (priority > 4)
    add('fix', `${priority} картинок с fetchpriority="high": только первый экран и бегущие строки`, url);
}
for (const [title, urls] of titles) if (urls.length > 1) add('fix', `Одинаковый title «${title}»: ${urls.join(', ')}`);
for (const [text, urls] of descriptions)
  if (urls.length > 1) add('fix', `Одинаковый description «${text.slice(0, 50)}…»: ${urls.join(', ')}`);
done.push('ссылки и якоря', 'картинки', 'title, description, og, h1', 'порядок CSS-слоёв');

// ---------------------------------------------------------------------------
// 6. SEO files and indexing
const robots = readText(path.join(dist, 'robots.txt'));
if (!robots) add('block', 'Нет robots.txt');
else if (!/^Sitemap:\s*\S+/m.test(robots)) add('block', 'В robots.txt нет строки Sitemap');
if (!existsSync(path.join(dist, 'sitemap-index.xml'))) add('block', 'Нет sitemap-index.xml');
else {
  const locs = files
    .filter((f) => /sitemap-\d+\.xml$/.test(f))
    .flatMap((f) => [...readText(f).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const inSitemap = new Set(locs.map((l) => new URL(l).pathname.replace(/\/$/, '') || '/'));
  const wrongHost = locs.find((l) => new URL(l).origin !== siteUrl);
  if (wrongHost) add('fix', `В sitemap адрес другого окружения: ${wrongHost} (ожидается ${siteUrl})`);
  const siteNoindex = pages.filter((p) => !p.is404).every((p) => noindexPages.has(p.url));
  for (const page of pages) {
    if (page.is404 || (!siteNoindex && noindexPages.has(page.url))) continue;
    if (!inSitemap.has(page.url)) add('fix', 'Страница не попала в sitemap', page.url);
  }
  for (const loc of inSitemap) if (!pageByUrl.has(loc)) add('block', `В sitemap есть адрес без страницы: ${loc}`);
}
const indexedPages = pages.filter((p) => !p.is404 && !noindexPages.has(p.url));
if (staging && indexedPages.length)
  add('block', 'Тестовый сайт открыт для поисковиков (нет noindex)', indexedPages[0].url);
if (!staging && !indexedPages.length)
  add('fix', 'Живой сайт закрыт от поисковиков (PRODUCTION_NOINDEX в site.config.mjs): при запуске поставить false');
if (hasSanity && !redirects.includes('/admin')) add('block', 'Нет редиректа /admin на Studio в public/_redirects');
done.push('robots.txt, sitemap, noindex');

// ---------------------------------------------------------------------------
// 7. Heavy SVG blurs (rules/css.md → "Big blurred decor"; the build-gate hook has the same check)
for (const file of files.filter((f) => /\.(svg|html)$/.test(f))) {
  for (const m of readText(file).matchAll(/<feGaussianBlur[^>]*stdDeviation="([\d.]+)/g)) {
    if (Number(m[1]) > 10) {
      add(
        'block',
        `SVG с большим размытием (stdDeviation ${m[1]}): скролл тормозит, нужен растр avif / webp`,
        path.relative(dist, file),
      );
      break;
    }
  }
}
done.push('SVG-размытия');

// ---------------------------------------------------------------------------
// 8. Template leftovers
// Hashes of the template's placeholder files: a file that still matches was never replaced with the project's own.
const PLACEHOLDERS = {
  'src/assets/svg/logo.svg': '3985910d1326c9f2',
  'public/favicon.svg': '99ce040a857fc661',
  'public/favicon.ico': 'aded68f43fcd418b',
  'public/apple-touch-icon.png': '5a8a6f94c13e5c5a',
  'public/icon-192.png': '5bb62a3b652d49ab',
  'public/icon-512.png': '11c2ea1c33f5eda5',
  'public/og-default.png': 'ca069fcd2e953c9f',
  'design/figma-variables.json': '757c3a2a96c104e8',
};
for (const [file, hash] of Object.entries(PLACEHOLDERS)) {
  const full = path.join(root, file);
  if (existsSync(full) && sha(full) === hash)
    leftover(
      file.startsWith('design')
        ? 'токены и шрифты из шаблона, не из макета (скилл figma-tokens)'
        : `${file} — заглушка шаблона`,
    );
}
const siteConfig = readText(path.join(root, 'site.config.mjs'));
if (/WORKERS_SUBDOMAIN = 'example'/.test(siteConfig))
  leftover("WORKERS_SUBDOMAIN = 'example' в site.config.mjs (npm run connect)");
if (/name: 'Project'/.test(siteConfig)) leftover("SITE.name = 'Project' в site.config.mjs");
if (existsSync(path.join(root, 'src/components/sections/Intro.astro')))
  leftover('секция-пример Intro (удалить вместе со всем, что названо в её комментарии)');
if (/project\.sanity\.studio/.test(readText(path.join(dist, '_redirects'))))
  leftover('/admin ведёт на project.sanity.studio');
const privacy = pageByUrl.get('/privacy');
if (privacy) {
  const placeholders = [...new Set(text(privacy.body).match(/\[[^\]]{2,80}\]/g) ?? [])];
  if (placeholders.length)
    leftover(`в политике конфиденциальности не заполнено: ${placeholders.slice(0, 5).join(', ')}`);
}
done.push('остатки шаблона');

// ---------------------------------------------------------------------------
// 9. Browser console: every page opened in Chromium on the built site
if (noBrowser) add('minor', 'Консоль браузера не проверялась (--no-browser)');
else await checkConsole();

// ---------------------------------------------------------------------------
// Report
const date = new Date().toLocaleDateString('uk-UA');
const lines = [`## Release check — ${date}, ${staging ? 'тестовый сайт' : 'живой сайт'} (${siteUrl})`, ''];
const sections = [
  ['block', '🔴 Блокирует сдачу'],
  ['fix', '🟡 Желательно исправить'],
  ['minor', '⚪ Мелочи'],
];
for (const [level, heading] of sections) {
  const items = findings[level];
  lines.push(`${heading}: ${items.size || 'нет'}`);
  for (const [message, where] of items) lines.push(`  - ${message}${where.size ? ` — ${[...where].join(', ')}` : ''}`);
  lines.push('');
}
lines.push(`Проверено: ${done.join(', ')}.`);
lines.push('Дальше по скиллу release-check: Lighthouse, скриншоты на 8 ширинах, ручной чек-лист.');
const report = lines.join('\n');
console.log('\n' + report);
// GitHub Actions: the same report on the run's summary page (Markdown: a blank line before each list)
if (ci && process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.replace(/\n {2}- /g, '\n- ').replace(/^(.+: \d+)\n-/gm, '$1\n\n-') + '\n');
mkdirSync(path.join(root, '.cache'), { recursive: true });
writeFileSync(path.join(root, '.cache/release-check.md'), report + '\n');
process.exit(findings.block.size ? 1 : 0);

// ---------------------------------------------------------------------------

function checkInternal(target, href, page) {
  const pathname = decodeURI(target.pathname).replace(/\/$/, '') || '/';
  const targetPage = pageByUrl.get(pathname);
  const exists =
    targetPage ||
    distFiles.has(pathname) ||
    redirects.some((r) => r === pathname || (r.endsWith('/*') && pathname.startsWith(r.slice(0, -1))));
  if (!exists) {
    add('block', `Ссылка на несуществующую страницу: ${href}`, page.url);
    return;
  }
  const id = decodeURIComponent(target.hash.slice(1));
  if (id && targetPage && !targetPage.ids.has(id))
    add('block', `Якорь ведёт в никуда: ${href} (нет id="${id}")`, page.url);
}

async function checkConsole() {
  let chromium;
  try {
    ({ chromium } = await import('@playwright/test'));
  } catch {
    add('fix', 'Консоль не проверена: нет @playwright/test (npm install)');
    return;
  }
  // dist/ is served by a small static server of our own: astro preview allows one server per project, and the
  // developer may already have one running
  const server = await serveDist();
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1536, height: 900 } });
    for (const page of pages) {
      const tab = await context.newPage();
      tab.on('console', (m) => {
        const kind = m.type();
        if (kind === 'error') add('block', `Ошибка в консоли: ${m.text().slice(0, 200)}`, page.url);
        else if (['warning', 'log', 'info'].includes(kind))
          add('fix', `Сообщение в консоли (${kind}): ${m.text().slice(0, 200)}`, page.url);
      });
      tab.on('pageerror', (e) => add('block', `Ошибка скрипта: ${e.message.slice(0, 200)}`, page.url));
      tab.on('response', (r) => {
        if (r.status() >= 400 && r.url().startsWith(base) && !page.is404)
          add('block', `Файл не загрузился (${r.status()}): ${r.url().slice(base.length)}`, page.url);
      });
      await tab.goto(base + page.url, { waitUntil: 'networkidle' });
      // Scroll through the page so lazy images and scripts run
      await tab.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 80));
        }
      });
      await tab.waitForTimeout(300);
      await tab.close();
    }
    done.push('консоль браузера');
  } catch (error) {
    const missing = /Executable doesn't exist|playwright install/i.test(error.message);
    add(
      'fix',
      missing
        ? 'Консоль не проверена: нет браузера (npx playwright install chromium)'
        : `Консоль не проверена: ${error.message.split('\n')[0]}`,
    );
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
}

/** Opening tags of one kind with their attributes. */
function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}(\\s[^>]*)?>`, 'gi'))].map((m) => {
    // index: where the tag starts, to look at its parent
    const attrs = { index: m.index };
    for (const a of (m[1] ?? '').matchAll(/([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
      attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    return attrs;
  });
}
/** Decor: aria-hidden on the <img> or on its <picture> (StaticImage puts it on the wrapper). */
function hiddenImage(html, img) {
  if (img['aria-hidden'] === 'true') return true;
  const before = html.slice(0, img.index);
  const open = before.lastIndexOf('<picture');
  if (open === -1 || before.lastIndexOf('</picture>') > open) return false;
  return /\saria-hidden="true"/.test(before.slice(open, before.indexOf('>', open)));
}
function attrValues(html, name) {
  return [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((m) => decode(m[1]));
}
function metaContent(head, key, value) {
  const meta = tags(head, 'meta').find((m) => m[key] === value);
  return meta?.content;
}
/** HTML without scripts, styles and comments: their text is not markup. */
function stripCode(html) {
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, '');
}
function text(html) {
  return decode(html.replace(/<[^>]+>/g, ' '));
}
function decode(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}
function readSiteUrl() {
  const canonical = pages[0] && tags(pages[0].html, 'link').find((l) => l.rel === 'canonical')?.href;
  return canonical ? new URL(canonical).origin : 'http://localhost';
}
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
function readText(file) {
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}
function sha(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
}
function git(gitArgs) {
  const res = spawnSync('git', gitArgs, { cwd: root, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : '';
}
/** Serves dist/ like Workers static assets: /page → page/index.html or page.html, unknown → 404.html. */
function serveDist() {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml',
    '.webmanifest': 'application/manifest+json',
  };
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/\/$/, '');
    const candidates = [pathname, `${pathname}/index.html`, `${pathname}.html`].map((p) => path.join(dist, p));
    const file = candidates.find((c) => c.startsWith(dist) && existsSync(c) && statSync(c).isFile());
    const body = readFileSync(file ?? path.join(dist, '404.html'));
    res.writeHead(file ? 200 : 404, {
      'Content-Type': types[path.extname(file ?? '.html')] ?? 'application/octet-stream',
    });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}
