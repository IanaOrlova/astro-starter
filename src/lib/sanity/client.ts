// Sanity client for the site build. The Studio is a separate app (studio/), so the site needs only @sanity/client.
// Static site: data is read once at build time straight from the API, without the CDN cache.
// The dataset follows the environment (site.config.mjs: production or staging).
import { createClient } from '@sanity/client';
import { SITE_DATASET } from '../../../site.config.mjs';
import { apiVersion, projectId } from '../../../sanity/env';

export const sanityClient = createClient({ projectId, dataset: SITE_DATASET, apiVersion, useCdn: false });
