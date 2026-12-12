// Sanity CLI config for the Studio: `npm run deploy` publishes it to https://<studioHost>.sanity.studio
import { defineCliConfig } from 'sanity/cli';
import { dataset, projectId } from '../sanity/env';

export default defineCliConfig({
  api: { projectId, dataset },
  // set by npm run setup; the same address is in public/_redirects (/admin)
  studioHost: 'project',
  // Auto-updates would change the Studio without a redeploy: keep the version from package.json.
  // After the first deploy add the appId it prints (deployment: { appId: '…', autoUpdates: false }),
  // so later deploys don't ask which Studio to update.
  deployment: { autoUpdates: false },
});
