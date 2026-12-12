// Sanity project parameters. Project ID and dataset are not secret (they are visible in every API request).
// Tokens (read / write) live only in .env, never here. Imported by the site, the Studio, scripts and the Worker,
// so this file has no dependencies.
export const projectId = 'PROJECT_ID'; // set by npm run setup
/** Live content (branch main, the client edits it) */
export const dataset = 'production';
/** Test content for work in progress (branch dev, the test workspace in the Studio) */
export const STAGING_DATASET = 'staging';
export const apiVersion = '2026-12-01';
