// Main lead recipients for worker/lead.ts. This variant: Astro only (no CMS) — there are none,
// so LEAD_EMAIL_TO (Cloudflare → the Worker → Variables and Secrets) gets every lead.
export async function mainRecipients(_options: { staging: boolean; token?: string }): Promise<string[]> {
  return [];
}
