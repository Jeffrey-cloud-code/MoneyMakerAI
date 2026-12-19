/**
 * Shared request adapter for the root Vercel functions.
 * The paper-trade rules and the xAI call live in backend/coach-core.js.
 * This file never stores a model key.
 */
import { corsHeaders, handleCoach } from '../backend/coach-core.js';

const MAX_BODY = 64 * 1024;

export function coachEnvironment(source = process.env) {
  const provider = String(source.AI_PROVIDER ?? '').trim().toLowerCase();
  return {
    ...source,
    AI_PROVIDER: provider || 'xai',
  };
}

function byteLength(text) {
  return new TextEncoder().encode(text).byteLength;
}

function jsonResponse(status, json) {
  return new Response(JSON.stringify(json), {
    status,
    headers: corsHeaders(),
  });
}

export function coachFailureResponse() {
  return jsonResponse(500, {
    ok: false,
    paperOnly: true,
    error: 'The server could not handle that request.',
  });
}

function headerBag(headers) {
  const bag = {};
  if (!headers || typeof headers.forEach !== 'function') return bag;
  headers.forEach((value, key) => {
    bag[key] = value;
  });
  return bag;
}

export async function handleCoachRequest(request, pathname) {
  const method = request.method || 'GET';
  const readBody = method === 'POST' || method === 'PUT' || method === 'PATCH';
  let body = null;
  if (readBody) {
    const declared = Number(request.headers?.get?.('content-length') ?? 0);
    if (Number.isFinite(declared) && declared > MAX_BODY) {
      return jsonResponse(413, { ok: false, paperOnly: true, error: 'Request body is too large.' });
    }
    const text = await request.text();
    if (byteLength(text) > MAX_BODY) {
      return jsonResponse(413, { ok: false, paperOnly: true, error: 'Request body is too large.' });
    }
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }
  }

  let url = `http://localhost${pathname}`;
  try {
    const parsed = new URL(request.url);
    parsed.pathname = pathname;
    url = parsed.toString();
  } catch {
    url = `http://localhost${pathname}`;
  }

  const result = await handleCoach({
    method,
    url,
    headers: headerBag(request.headers),
    body,
    env: coachEnvironment(),
  });
  return new Response(result.status === 204 ? null : JSON.stringify(result.json), {
    status: result.status,
    headers: result.headers,
  });
}
