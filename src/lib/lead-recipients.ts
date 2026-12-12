// Main lead recipients for worker/lead.ts. This variant: Astro + Sanity — the addresses the client set in
// "Налаштування сайту → Заявки" (settings.leadEmails), read on every submission, so no rebuild is needed.
// The no-Sanity variant lives in setup/static/ and returns [] (then LEAD_EMAIL_TO gets every lead).
import { apiVersion, dataset, projectId, STAGING_DATASET } from '../../sanity/env';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Recipients the client set in Sanity (the test Worker reads the staging dataset); [] if empty, invalid or Sanity doesn't answer in time */
export async function mainRecipients({ staging }: { staging: boolean }): Promise<string[]> {
  const query = encodeURIComponent('*[_id == "settings"][0].leadEmails');
  try {
    const response = await fetch(
      `https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${staging ? STAGING_DATASET : dataset}?query=${query}`,
      {
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) return [];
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
