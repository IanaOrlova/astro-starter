// Sanity project parameters. Project ID and dataset are not secret (they are visible in every API request).
// Tokens (read / write) live only in .env, never here.
export const projectId = 'PROJECT_ID'; // set by npm run setup
export const dataset = 'production';
export const apiVersion = '2026-12-01';
