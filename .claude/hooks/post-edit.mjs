// PostToolUse (Write | Edit | MultiEdit): formats the file with Prettier
// and checks it against the project rules. Remarks are returned to Claude (exit 2).
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { readInput, projectRoot, relPath, fail } from './lib.mjs';

const input = readInput();
const root = projectRoot(input);
const rel = relPath(root, input.tool_input?.file_path);
if (!rel) process.exit(0);

const abs = path.join(root, rel);
const ext = path.extname(rel).toLowerCase();
const SKIP = /^(node_modules|dist|\.astro|\.netlify|\.cache|_source|\.claude|design|src\/styles\/tokens)\//;
if (SKIP.test(rel) || !existsSync(abs)) process.exit(0);

const issues = [];

// --- 1. Formatting (if Prettier is already installed in the project) ---
const FORMAT_EXT = ['.astro', '.css', '.js', '.mjs', '.ts', '.tsx', '.json'];
const prettierBin = path.join(root, 'node_modules/prettier/bin/prettier.cjs');
if (FORMAT_EXT.includes(ext) && existsSync(prettierBin)) {
  try {
    execFileSync(process.execPath, [prettierBin, '--write', '--log-level', 'warn', abs], { cwd: root, stdio: 'pipe' });
  } catch (e) {
    // Syntax error — report it, but still run the checks below.
    const msg = String(e.stderr || e.message).split('\n').slice(0, 8).join('\n');
    issues.push(`Prettier could not format the file (probably a syntax error):\n${msg}`);
  }
}

// --- 2. Checks ---
const CHECK_EXT = ['.astro', '.css', '.js', '.mjs', '.ts'];
// Build scripts and utilities (scripts/) are Node, not site code: check src/ only.
if (!CHECK_EXT.includes(ext) || !rel.startsWith('src/')) {
  if (issues.length) report(issues);
  process.exit(0);
}

const source = readFileSync(abs, 'utf8');

/** Blocks of the needed type with the line number where they start. */
const blocks = { css: [], js: [] };
if (ext === '.css') blocks.css.push({ text: source, line: 1 });
if (['.js', '.mjs', '.ts'].includes(ext)) {
  if (rel !== 'src/scripts/fluid.js') blocks.js.push({ text: source, line: 1 });
}
if (ext === '.astro') {
  for (const m of source.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)) {
    // is:inline — layout service styles (layer order declaration), not component styles
    const component = !/is:inline/.test(m[1]);
    blocks.css.push({ text: m[2], line: lineAt(source, m.index + m[0].indexOf('>') + 1), component });
  }
  for (const m of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type=["']application\/ld\+json/.test(m[1])) continue;
    blocks.js.push({ text: m[2], line: lineAt(source, m.index + m[0].indexOf('>') + 1) });
  }
  // inline style="" is also checked for px / vh
  for (const m of source.matchAll(/\sstyle=(["'])([^"']*)\1/g)) {
    blocks.css.push({ text: m[2], line: lineAt(source, m.index), inline: true });
  }
  checkTemplate(source);
}

for (const b of blocks.css) checkCss(b);
for (const b of blocks.js) checkJs(b);

if (issues.length) report(issues);
process.exit(0);

// ---------------------------------------------------------------------------

function checkCss({ text, line, inline, component }) {
  const clean = stripCssComments(text);

  // Cascade layers (rules/css.md → "Layers"): !important is not needed.
  // Exceptions: prefers-reduced-motion, the "pause animations" state (both must stop any component's animation)
  // and autofill (we override the browser's own styles).
  for (const m of clean.matchAll(/!important/g)) {
    const ctx = openBlocks(clean, m.index).join(' ');
    if (/prefers-reduced-motion|data-motion|-webkit-autofill/.test(ctx)) continue;
    issues.push(
      `${rel}:${line + lineAt(clean, m.index) - 1} — !important: not needed, @layer order decides (utilities are stronger anyway). rules/css.md`,
    );
  }

  // Component styles go entirely in @layer components, otherwise they beat every layer (utilities included)
  if (component) {
    const body = clean.trim();
    const wrapped = /^@layer components\s*\{/.test(body) && closingBrace(body, body.indexOf('{')) === body.length - 1;
    if (body && !wrapped) {
      issues.push(
        `${rel}:${line} — component styles must be entirely inside @layer components { … } (rules/css.md → "Layers")`,
      );
    }
  }

  const lines = clean.split('\n');
  lines.forEach((l, i) => {
    const ln = line + i;
    if (/@media|@container/.test(l)) return; // px in breakpoints is fine
    for (const m of l.matchAll(/(?<![\w.#-])(\d*\.?\d+)px\b/g)) {
      if (parseFloat(m[1]) >= 4) {
        issues.push(`${rel}:${ln} — ${m[0]}: px only for sizes < 4px. Use a token / var(--size-N) / calc(N / 16 * 1rem * var(--fluid-scale)) (rules/tokens.md)`);
      }
    }
    for (const m of l.matchAll(/(?<![\w.-])(\d*\.?\d+)vh\b/g)) {
      issues.push(`${rel}:${ln} — ${m[0]}: use svh / dvh instead of vh (rules/css.md)`);
    }
  });
  if (inline) return;
  // Selectors: unescaped / and % in class names
  for (const m of clean.matchAll(/([^{}]+)\{/g)) {
    const selector = m[1].trim();
    if (!selector || selector.startsWith('@')) continue;
    for (const c of selector.matchAll(/\.((?:\\.|[\w-])+)/g)) {
      const next = selector[c.index + c[0].length];
      if (next === '/' || next === '%') {
        issues.push(
          `${rel}:${line + lineAt(clean, m.index + m[1].search(/\S/)) - 1} — selector "${selector.slice(0, 60)}": escape ${next} in the class name (\\${next}), see rules/naming.md`,
        );
        break;
      }
    }
  }
}

function checkJs({ text, line }) {
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    const ln = line + i;
    if (/^\s*\/\//.test(l)) return;
    for (const m of l.matchAll(/\b(querySelector(?:All)?|closest|matches)\(\s*(['"`])([^'"`]*)\2/g)) {
      if (/(^|[\s>+~,(])\.[a-zA-Z_-]/.test(m[3])) {
        issues.push(`${rel}:${ln} — ${m[1]}('${m[3]}'): select elements by id or data-*, not by class (rules/scripts.md)`);
      }
    }
    if (/getElementsByClassName\s*\(/.test(l)) {
      issues.push(`${rel}:${ln} — getElementsByClassName: select by id or data-*, not by class (rules/scripts.md)`);
    }
    if (/\bconsole\.log\s*\(/.test(l)) {
      issues.push(`${rel}:${ln} — console.log: the console is clean in production (rules/scripts.md)`);
    }
  });
}

function checkTemplate(src) {
  // Strip frontmatter, style and script to check markup only.
  let markup = src.replace(/^---[\s\S]*?\n---/, (s) => s.replace(/[^\n]/g, ' '));
  markup = markup.replace(/<(style|script)\b[\s\S]*?<\/\1>/g, (s) => s.replace(/[^\n]/g, ' '));

  // Count only regular (bundled) scripts: is:inline (fluid.js, footer year) and JSON-LD are a separate category.
  const scripts = (src.match(/<script\b(?![^>]*(application\/ld\+json|is:inline))/g) || []).length;
  if (scripts > 1) issues.push(`${rel} — ${scripts} <script> tags: no more than one per component file (rules/scripts.md)`);

  const SVG_TAGS = new Set(['svg', 'path', 'g', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'use', 'defs', 'symbol', 'stop', 'lineargradient', 'radialgradient', 'clippath', 'mask', 'pattern', 'filter', 'text', 'tspan', 'title', 'desc', 'marker', 'image', 'foreignobject']);
  const ALLOWED_HYPHEN = /^(data-|aria-|accept-charset$|http-equiv$)/;

  for (const m of markup.matchAll(/<([a-z][a-z0-9]*)\b((?:[^>{]|\{[^}]*\})*)>/g)) {
    const [whole, tag, attrs] = m;
    const ln = lineAt(markup, m.index);
    const t = tag.toLowerCase();

    if (t === 'img' && !/\salt(=|\s|\/?>|$)/.test(attrs) && !/\{\s*\.\.\./.test(attrs)) {
      issues.push(`${rel}:${ln} — <img> without alt (rules/seo.md)`);
    }

    const cls = attrs.match(/\sclass=(["'])([^"'{}]*)\1/);
    if (cls) {
      const count = cls[2].trim().split(/\s+/).filter(Boolean).length;
      if (count > 3) issues.push(`${rel}:${ln} — ${count} classes on <${t}>: no more than 3, otherwise use a unique class (rules/naming.md)`);
    }

    if (SVG_TAGS.has(t) || t.startsWith('fe')) continue;
    // Attribute values and {…} expressions are not checked — only attribute names.
    const plainAttrs = attrs.replace(/\{[^}]*\}/g, '""').replace(/(["'])[^"']*\1/g, '""');
    for (const a of plainAttrs.matchAll(/\s([a-zA-Z_][\w.:-]*)(?==|\s|\/?$)/g)) {
      const name = a[1];
      if (!name.includes('-') || name.includes(':')) continue;
      if (!ALLOWED_HYPHEN.test(name)) {
        issues.push(`${rel}:${ln} — attribute "${name}" on <${t}>: custom attributes start with data- (rules/scripts.md)`);
      }
    }
    void whole;
  }
}

/** Headers of the blocks (selectors, @media…) that contain position index. */
function openBlocks(css, index) {
  const stack = [];
  let start = 0;
  for (let i = 0; i < index; i++) {
    if (css[i] === '{') {
      stack.push(css.slice(start, i).trim());
      start = i + 1;
    } else if (css[i] === '}') {
      stack.pop();
      start = i + 1;
    } else if (css[i] === ';') start = i + 1;
  }
  return stack;
}

/** Position of the brace that closes the "{" at position open. */
function closingBrace(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' '));
}

function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

function report(list) {
  const uniq = [...new Set(list)];
  const shown = uniq.slice(0, 30);
  const more = uniq.length > shown.length ? `\n…and ${uniq.length - shown.length} more` : '';
  fail(`post-edit: project rule remarks — fix them:\n- ${shown.join('\n- ')}${more}`);
}
