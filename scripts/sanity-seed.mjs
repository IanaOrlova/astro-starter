// Initial Sanity content from src/data/* (texts from the Figma design) and the design images,
// so the client edits ready content instead of filling empty fields.
// Run: node scripts/sanity-seed.mjs          — creates the documents if missing; adds sections missing in an existing document
//                                               (safe: never changes what is already there)
//      node scripts/sanity-seed.mjs --force --yes  — overwrites everything (the client's edits are lost!)
// There is one dataset, the client's live content (the test site shows it too), so overwriting needs --yes:
// only after the user explicitly agreed to lose the client's edits there.
// Token: SANITY_API_WRITE_TOKEN in .env (never goes into code or output).
// For every new section: add it to SECTIONS (texts come from src/data/home.ts) and its images to SECTION_IMAGES.
import { createClient } from '@sanity/client';
import { apiVersion, dataset, projectId } from '../sanity/env.ts';
import * as home from '../src/data/home.ts';
import { settings } from '../src/data/settings.ts';
import { privacy } from '../src/data/privacy.ts';
import { uploadImage } from './lib/sanity-images.mjs';

try {
  process.loadEnvFile('.env');
} catch {
  // .env may be missing — then use environment variables
}

const token = process.env.SANITY_API_WRITE_TOKEN;
if (!token) {
  console.error(
    'No SANITY_API_WRITE_TOKEN in .env. Create a token with Editor rights: sanity.io/manage → API → Tokens.',
  );
  process.exit(1);
}

const force = process.argv.includes('--force');
if (force && !process.argv.includes('--yes')) {
  console.error(
    "--force overwrites every document in the client's live content: their edits there are lost.\n" +
      "Add --yes only after the client's edits are confirmed to go. Without flags the seed only adds what is missing.",
  );
  process.exit(1);
}
const client = createClient({
  projectId,
  dataset,
  apiVersion,
  token,
  useCdn: false,
});
let keyIndex = 0;
const key = () => `k${(++keyIndex).toString(36)}`;
const exists = async (id) => Boolean(await client.getDocument(id));

/** Arrays of objects need _key; typed objects need _type */
const navItems = (list = []) => list.map((item) => ({ _type: 'navItem', _key: key(), ...item }));
const button = (data) => (data ? { _type: 'button', ...data } : undefined);

/**
 * Home page sections: name → a function that builds the Sanity value (texts from src/data/home.ts).
 * Image fields: layerWidth — the layer width in the design (the image is uploaded at x2, no larger than the original).
 */
const SECTIONS = {
  // The page SEO block (not a section, but filled the same way: the Studio never shows it empty)
  seo: async () => ({ _type: 'seo', ...home.homeSeo }),
  intro: async () => ({
    _type: 'intro',
    ...home.intro,
    button: button(home.intro.button),
    image: await uploadImage(client, {
      file: 'src/assets/images/design/intro.jpg',
      layerWidth: 710,
      filename: 'intro',
      alt: 'Приклад зображення',
    }),
  }),
};

async function seedSettings() {
  if (!force && (await exists('settings'))) return console.log('settings: exists, skipping');
  await client.createOrReplace({
    _id: 'settings',
    _type: 'settings',
    ...settings,
    nav: navItems(settings.nav),
    footerNav: navItems(settings.footerNav),
    menuButton: button(settings.menuButton),
    leadForm: { _type: 'leadForm', ...settings.leadForm },
  });
  console.log('settings: written');
}

async function seedHomePage() {
  const current = force ? null : await client.getDocument('homePage');
  const patch = {};
  for (const [name, build] of Object.entries(SECTIONS)) {
    if (!current?.[name]) patch[name] = await build();
  }
  if (current) {
    if (Object.keys(patch).length === 0) return console.log('homePage: all sections present, skipping');
    await client.patch('homePage').setIfMissing(patch).commit();
    return console.log(`homePage: added ${Object.keys(patch).join(', ')}`);
  }
  await client.createOrReplace({ _id: 'homePage', _type: 'homePage', ...patch });
  console.log('homePage: written');
}

async function seedPrivacyPage() {
  if (!force && (await exists('privacyPage'))) return console.log('privacyPage: exists, skipping');
  await client.createOrReplace({ _id: 'privacyPage', _type: 'privacyPage', ...privacy });
  console.log('privacyPage: written');
}

await seedSettings();
await seedPrivacyPage();
await seedHomePage();
