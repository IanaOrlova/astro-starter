// Main lead recipients for worker/lead.ts. This variant: Astro + Sanity — the addresses the client set in
// the Studio → «Заявки». The document is private (private.leadSettings: the dot in the id hides it from the public API,
// so visitors can't read the addresses); the Worker reads it on every submission with a Viewer token
// (SANITY_API_READ_TOKEN), so changes work without a rebuild. The test Worker reads the staging dataset.
// The no-Sanity variant lives in setup/static/ and returns [] (then LEAD_EMAIL_TO gets every lead).
import { apiVersion, dataset, LEAD_SETTINGS_ID, projectId, STAGING_DATASET } from '../../sanity/env';
import { EMAIL_RE } from './email';

interface Options {
  staging: boolean;
  /** Sanity token with Viewer rights (the Worker's secret SANITY_API_READ_TOKEN) */
  token?: string;
}

/** Recipients the client set in Sanity; [] if empty, invalid, no token or Sanity doesn't answer in time */
export async function mainRecipients({ staging, token }: Options): Promise<string[]> {
  if (!token) {
    console.error('lead: SANITY_API_READ_TOKEN is not set, sending to LEAD_EMAIL_TO');
    return [];
  }
  const query = encodeURIComponent(`*[_id == "${LEAD_SETTINGS_ID}"][0].emails`);
  try {
    const response = await fetch(
      `https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${staging ? STAGING_DATASET : dataset}?query=${query}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) {
      console.error('lead: Sanity recipients request failed', response.status);
      return [];
    }
    const { result } = (await response.json()) as { result?: unknown };
    return Array.isArray(result)
      ? [...new Set(result.filter((item): item is string => typeof item === 'string').map((item) => item.trim()))]
          .filter((item) => EMAIL_RE.test(item))
          .slice(0, 5)
      : [];
  } catch {
    return [];
  }
}
