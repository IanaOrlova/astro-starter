// Sanity Studio config. A separate app hosted by Sanity at https://<studioHost>.sanity.studio
// (`npm run deploy` in studio/, studioHost in sanity.cli.ts); the site's /admin redirects there.
import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { dataset, projectId } from '../sanity/env';
import { SITE } from '../site.config.mjs';
import { schemaTypes, singletonTypes } from './schemaTypes';
import { structure } from './structure';

// One workspace, one dataset: the client's content. The live site (main) and the test site (dev) both show it,
// like a Webflow CMS shared by the .webflow.io address and the live domain.
export default defineConfig({
  name: 'production',
  title: SITE.name,
  basePath: '/production',
  projectId,
  dataset,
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
});
