import { handleCoach } from './coach-core.js';

export default {
  async fetch(request, env) {
    let body = null;
    if (request.method === 'POST') {
      try {
        body = await request.json();
      } catch {
        body = null;
      }
    }
    const result = await handleCoach({
      method: request.method,
      url: request.url,
      headers: Object.fromEntries(request.headers),
      body,
      env,
    });
    return new Response(result.status === 204 ? null : JSON.stringify(result.json), {
      status: result.status,
      headers: result.headers,
    });
  },
};
