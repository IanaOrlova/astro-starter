// Sanity Studio config. A separate app hosted by Sanity at https://<studioHost>.sanity.studio
// (`npm run deploy` in studio/, studioHost in sanity.cli.ts); the site's /admin redirects there.
import { defineConfig, type WorkspaceOptions } from 'sanity';
import { structureTool } from 'sanity/structure';
import { dataset, projectId, STAGING_DATASET } from '../sanity/env';
import { SITE } from '../site.config.mjs';
import { schemaTypes, singletonTypes } from './schemaTypes';
import { structure } from './structure';

// Shared by both workspaces: the live content and the test content (branch dev, the staging site)
const shared = {
  projectId,
  plugins: [structureTool({ structure })],
  schema: {
    types: schemaTypes,
    // Singletons can't be created again via "+ Create"
    templates: (templates) => templates.filter(({ schemaType }) => !singletonTypes.has(schemaType)),
  },
  document: {
    // Singletons can't be deleted or duplicated
    actions: (actions, { schemaType }) =>
      singletonTypes.has(schemaType)
        ? actions.filter(({ action }) => action && ['publish', 'discardChanges', 'restore'].includes(action))
        : actions,
  },
} satisfies Partial<WorkspaceOptions>;

// Two workspaces, switched in the top-left menu. The live one is first, so it opens by default.
// Titles and subtitles are for the client: in the project's language.
export default defineConfig([
  { ...shared, name: 'production', title: SITE.name, subtitle: 'Робочий сайт', basePath: '/production', dataset },
  {
    ...shared,
    name: 'staging',
    title: `${SITE.name} — тестовий`,
    subtitle: 'Тестовий сайт для розробки, не впливає на робочий',
    basePath: '/staging',
    dataset: STAGING_DATASET,
  },
]);
