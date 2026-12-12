// CSS token generator from a snapshot of Figma variables.
// Input:  design/figma-variables.json (figma-tokens skill)
// Output: src/styles/tokens/*.css — never edited by hand (protected by the protect-files hook).
// Run: node scripts/build-tokens.mjs [path/to/snapshot.json]  (default: design/figma-variables.json)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = path.resolve(process.argv[2] ?? path.join(root, 'design/figma-variables.json'));
const src = JSON.parse(readFileSync(input, 'utf8'));
const outDir = path.join(root, 'src/styles/tokens');

// --- Figma collections -------------------------------------------------------
/** Our name → the collection name in the designer's Figma file. If the designer named
    a collection differently, change the right-hand side here (after the user approves the mapping). */
const COLLECTION_NAMES = {
  Primitives: 'Primitives',
  font: 'font',
  Sizes: 'Sizes',
  'Figma adaptive': 'Figma adaptive',
  Semantic: 'Semantic',
  Color: 'Color',
};

// Stop before writing anything if the snapshot lacks a collection: an empty or partial
// token set would break the whole layout. See the figma-tokens skill → "No variables in the file".
{
  const found = (src.collections ?? []).map((c) => c.name);
  const missing = Object.entries(COLLECTION_NAMES).filter(([, figma]) => !found.includes(figma));
  if (missing.length) {
    console.error(
      `Missing Figma variable collections: ${missing.map(([ours, figma]) => `"${figma}"${ours === figma ? '' : ` (for ${ours})`}`).join(', ')}.\n` +
        `Found in ${path.relative(root, input)}: ${found.length ? found.map((n) => `"${n}"`).join(', ') : 'none'}.\n` +
        'Nothing was written. Map the names in COLLECTION_NAMES (scripts/build-tokens.mjs) or build the snapshot\n' +
        'from the design (figma-tokens skill → "No variables in the file").',
    );
    process.exit(1);
  }
}

mkdirSync(outDir, { recursive: true });

const warnings = [];
const HEADER = (title) =>
  `/* ${title}\n   GENERATED from design/figma-variables.json (node scripts/build-tokens.mjs). Do not edit by hand. */\n\n`;

const BP = { tablet: '@media (max-width: 991px)', mobile: '@media (max-width: 479px)' };

// --- Names -------------------------------------------------------------------
/** Figma name → CSS name: lowercase, "(alias)" dropped, "/" and spaces → "-". */
const cssName = (s) =>
  s
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .trim()
    .replace(/[/\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

const fluid = (px) => `calc(${+px.toFixed(3)} / 16 * 1rem * var(--fluid-scale))`;
const col = (name) => src.collections.find((c) => c.name === (COLLECTION_NAMES[name] ?? name));
const used = new Map(); // duplicate name check
const declare = (name, origin) => {
  if (used.has(name) && used.get(name) !== origin)
    warnings.push(`Duplicate name --${name}: "${used.get(name)}" and "${origin}"`);
  used.set(name, origin);
  return `--${name}`;
};

/** Variable value → CSS. alias → var(--…); numbers → fluid; colors → as is. */
function valueToCss(v, { border = false } = {}) {
  if (v && typeof v === 'object' && v.alias) {
    const [collection, ...rest] = v.alias.split('/');
    const name = cssName(rest.join('/'));
    const ref = `var(--${name})`;
    if (!['Sizes', 'Primitives'].includes(collection))
      warnings.push(`Unexpected alias to collection ${collection}: ${v.alias}`);
    return border ? `max(1px, ${ref})` : ref;
  }
  if (typeof v === 'number') return border ? `max(1px, ${fluid(v)})` : fluid(v);
  return String(v);
}

/** :root / tablet / mobile blocks for a collection with Desktop/Tablet/Mobile modes. */
function adaptive(collection, mapName, opts = () => ({})) {
  const [d, t, m] = [0, 1, 2];
  const rows = collection.vars.map(([name, , values]) => ({ name, css: mapName(name), values, o: opts(name) }));
  const line = (r, i) => `  ${declare(r.css, collection.name + '/' + r.name)}: ${valueToCss(r.values[i], r.o)};`;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let out = `:root {\n${rows.map((r) => line(r, d)).join('\n')}\n}\n`;
  const tab = rows.filter((r) => !same(r.values[t], r.values[d]));
  if (tab.length) out += `\n${BP.tablet} {\n  :root {\n${tab.map((r) => '  ' + line(r, t)).join('\n')}\n  }\n}\n`;
  const mob = rows.filter((r) => !same(r.values[m], r.values[t]));
  if (mob.length) out += `\n${BP.mobile} {\n  :root {\n${mob.map((r) => '  ' + line(r, m)).join('\n')}\n  }\n}\n`;
  return out;
}

const files = {};

// --- 1. Primitives: colors, fonts, effects -----------------------------------
{
  const prim = col('Primitives');
  const colors = prim.vars.map(([n, , [v]]) => `  ${declare(cssName(n), 'Primitives/' + n)}: ${v};`);
  const fonts = col('font').vars.map(([n, , [v]]) => {
    const name = n === 'font' ? 'font-primary' : 'font-' + cssName(n);
    const fallback = /mono/i.test(v) ? 'ui-monospace, monospace' : 'system-ui, sans-serif';
    return `  ${declare(name, 'font/' + n)}: '${v}', ${fallback};`;
  });
  const effects = (src.effects || []).map((e) => {
    if (e.type !== 'DROP_SHADOW') warnings.push(`Effect ${e.name}: type ${e.type} is not supported`);
    const px = (n) => (n === 0 ? '0' : fluid(n));
    return `  ${declare(cssName(e.name), 'effect/' + e.name)}: ${px(e.x)} ${px(e.y)} ${px(e.radius)} ${px(e.spread)} ${e.color};`;
  });
  files['primitives.css'] =
    HEADER('Primitives: base colors (never used directly in layout — only via theme.css), fonts, effects') +
    `:root {\n  /* Colors */\n${colors.join('\n')}\n\n  /* Fonts */\n${fonts.join('\n')}\n\n  /* Effects */\n${effects.join('\n')}\n}\n`;
}

// --- 2. Sizes: size primitives -----------------------------------------------
{
  const sizes = col('Sizes').vars.map(([n, , [v]]) => `  ${declare(cssName(n), 'Sizes/' + n)}: ${fluid(v)};`);
  files['size.css'] =
    HEADER('Sizes: size primitives, Figma px → rem × fluid-scale') + `:root {\n${sizes.join('\n')}\n}\n`;
}

// --- 3. Figma adaptive (Frame): container widths by columns -------------------
{
  const c = col('Figma adaptive');
  const ref = c.vars.find(([n]) => n === 'section size/Width');
  // --reference values in fluid.css (desktop, ≤991, ≤479) must match the Figma artboards
  const fluidRefs = [
    ...readFileSync(path.join(root, 'src/styles/fluid.css'), 'utf8').matchAll(/--reference:\s*(\d+)/g),
  ].map((m) => +m[1]);
  if (ref && JSON.stringify(ref[2]) !== JSON.stringify(fluidRefs)) {
    warnings.push(
      `section size/Width = ${ref[2].join('/')}, but src/styles/fluid.css has --reference ${fluidRefs.join('/')} — update fluid.css`,
    );
  }
  const widths = { ...c, vars: c.vars.filter(([n]) => n.startsWith('container width/')) };
  files['frame.css'] =
    HEADER(
      'Figma adaptive: container widths by columns (12 / 6 / 2). --reference, --max, --min live in src/styles/fluid.css',
    ) + adaptive(widths, cssName);
}

// --- 4. Semantic: roles with Desktop / Tablet / Mobile modes -----------------
{
  const c = col('Semantic');
  files['semantic.css'] =
    HEADER('Semantic: spacing, radii, borders, font and icon sizes (change per breakpoint)') +
    adaptive(c, cssName, (n) => ({ border: /^(border|stroke) width\//.test(n) }));
}

// --- 5. Color: default / light / dark themes ---------------------------------
{
  const c = col('Color');
  const block = (i) =>
    c.vars.map(([n, , vals]) => `  ${declare(cssName(n), 'Color/' + n)}: ${valueToCss(vals[i])};`).join('\n');
  let css = HEADER(
    'Color (theme): semantic colors. Section theme — attribute data-theme="light" | "dark"; no attribute — default',
  );
  css += `:root,\n[data-theme='default'] {\n${block(0)}\n}\n`;
  c.modes.slice(1).forEach((mode, k) => {
    css += `\n[data-theme='${cssName(mode)}'] {\n${block(k + 1)}\n}\n`;
  });
  files['theme.css'] = css;
}

// --- 6. Text styles -----------------------------------------------------------
{
  const WEIGHT = {
    thin: 100,
    extralight: 200,
    light: 300,
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
    black: 900,
  };
  const CLASS = (name) => {
    const base = cssName(name.replace(/^desktop\//, ''));
    if (/^h\d+(-|$)/.test(base)) return 'title-' + base;
    if (base === 'button') return 'button_text';
    return base;
  };
  const rules = (src.textStyles || []).map((s) => {
    // font/font → --font-primary, font/<name> → --font-<name> (same naming as primitives.css)
    const famVar = (s.bound?.fontFamily ?? 'font/font').replace(/^font\//, '');
    const fam = `var(--${famVar === 'font' ? 'font-primary' : 'font-' + cssName(famVar)})`;
    const sizeVar = s.bound?.fontSize
      ? `var(--${cssName(s.bound.fontSize.replace(/^Semantic\//, ''))})`
      : fluid(s.size);
    if (!s.bound?.fontSize) warnings.push(`Style ${s.name}: size is not bound to a variable`);
    const w = WEIGHT[s.style.toLowerCase().replace(/[\s-]/g, '')];
    if (!w) warnings.push(`Style ${s.name}: unknown font style "${s.style}"`);
    const decl = [
      `font-family: ${fam};`,
      `font-size: ${sizeVar};`,
      `font-weight: ${w ?? 400};`,
      // lineHeight: percent of the font size; null = Figma "Auto" → the font's own line height
      `line-height: ${s.lineHeight == null ? 'normal' : +(s.lineHeight / 100).toFixed(3)};`,
      `letter-spacing: ${s.letterSpacing ? +(s.letterSpacing / 100).toFixed(3) + 'em' : 'normal'};`,
    ];
    if (s.textCase === 'UPPER') decl.push('text-transform: uppercase;');
    const cls = CLASS(s.name);
    if (cls === 'button_text' || cls.startsWith('button-')) {
      // Button text: trim the font's vertical spacing so the text is exactly centered
      decl.push('text-box-trim: trim-both;', 'text-box-edge: cap alphabetic;');
    }
    return `/* Figma: ${s.name} */\n.${cls} {\n${decl.map((d) => '  ' + d).join('\n')}\n}`;
  });
  files['text.css'] =
    HEADER('Text styles (Figma Text Styles). The tag is for SEO, the class is for the look') +
    rules.join('\n\n') +
    '\n';
}

// --- 7. Column widths ---------------------------------------------------------
{
  const n = (k) => `var(--container-width-${k}col)`;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  let css = HEADER(
    'Element width in Figma grid columns: w-col-N (everywhere), tablet-w-col-N (480–991), mob-w-col-N (≤479)',
  );
  css +=
    range(1, 12)
      .map((k) => `.w-col-${k} {\n  width: ${n(k)};\n}`)
      .join('\n') + '\n';
  css += `\n@media (min-width: 480px) and (max-width: 991px) {\n${range(1, 6)
    .map((k) => `  .tablet-w-col-${k} {\n    width: ${n(k)};\n  }`)
    .join('\n')}\n}\n`;
  css += `\n${BP.mobile} {\n${range(1, 4)
    .map((k) => `  .mob-w-col-${k} {\n    width: ${n(k)};\n  }`)
    .join('\n')}\n}\n`;
  files['width.css'] = css;
}

// --- 8. Semantic token utilities ---------------------------------------------
{
  const sem = col('Semantic').vars.map(([n]) => n);
  const pick = (prefix) => sem.filter((n) => n.startsWith(prefix)).map((n) => [n.slice(prefix.length), cssName(n)]);
  const group = (title, prefix, cls, props) =>
    `/* ${title} */\n` +
    pick(prefix)
      .map(([k, v]) => `.${cls}-${cssName(k)} {\n${props.map((p) => `  ${p}: var(--${v});`).join('\n')}\n}`)
      .join('\n');
  files['utilities.css'] =
    HEADER('Semantic token utilities: property-size') +
    [
      group('Gap between elements', 'gap/', 'gap', ['gap']),
      group('Section vertical padding', 'section padding/', 'padding', ['padding-block']),
      group('Radii', 'border radius/', 'border-radius', ['border-radius']),
      group('Border width', 'border width/', 'border-width', ['border-width']),
      group('Icon size', 'icon height/', 'icon', ['width', 'height']),
      // Text color: class = Figma variable name (text/default/secondary → .text-default-secondary).
      // The section's base color is set on the section; this class is only for an element that differs.
      '/* Text color */\n' +
        col('Color')
          .vars.map(([n]) => cssName(n))
          .filter((v) => v.startsWith('text-'))
          .map((v) => `.${v} {\n  color: var(--${v});\n}`)
          .join('\n'),
    ].join('\n\n') +
    '\n';
}

// --- index.css ---------------------------------------------------------------
const order = [
  'primitives.css',
  'size.css',
  'frame.css',
  'semantic.css',
  'theme.css',
  'text.css',
  'width.css',
  'utilities.css',
];
files['index.css'] =
  HEADER('All tokens — imported from src/styles/global.css') + order.map((f) => `@import './${f}';`).join('\n') + '\n';

// --- Cascade layers (order declared in src/styles/global.css) -----------------
// Variables → tokens, text styles → typography, utility classes → utilities.
// The utilities layer is above components, so utilities override block styles without !important.
const LAYER = {
  'primitives.css': 'tokens',
  'size.css': 'tokens',
  'frame.css': 'tokens',
  'semantic.css': 'tokens',
  'theme.css': 'tokens',
  'text.css': 'typography',
  'width.css': 'utilities',
  'utilities.css': 'utilities',
};
const inLayer = (layer, css) => {
  const end = css.indexOf('*/\n\n') + 4; // after HEADER
  const body = css
    .slice(end)
    .trimEnd()
    .split('\n')
    .map((l) => (l ? '  ' + l : l))
    .join('\n');
  return `${css.slice(0, end)}@layer ${layer} {\n${body}\n}\n`;
};

for (const [name, css] of Object.entries(files))
  writeFileSync(path.join(outDir, name), LAYER[name] ? inLayer(LAYER[name], css) : css);

// --- Report ------------------------------------------------------------------
const count = (name) => col(name)?.vars.length ?? 0;
console.log('Tokens generated → src/styles/tokens/');
for (const c of src.collections)
  console.log(`  ${c.name.padEnd(22)} ${String(c.vars.length).padStart(3)} variables, modes: ${c.modes.join(' / ')}`);
console.log(`  Text styles            ${String(src.textStyles?.length ?? 0).padStart(3)}`);
console.log(`  Effects                ${String(src.effects?.length ?? 0).padStart(3)}`);
void count;
if (warnings.length) {
  console.log('\nWarnings:');
  for (const w of warnings) console.log('  - ' + w);
}
