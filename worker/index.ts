// The site's Worker: static files from dist/ (with _headers and _redirects) are served by Cloudflare directly;
// only /api/* reaches this code (assets.run_worker_first in wrangler.jsonc).
import { handleLead, type Env } from './lead';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/lead') {
      if (request.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
      }
      return handleLead(request, env);
    }
    return new Response('Not Found', { status: 404 });
  },
};
