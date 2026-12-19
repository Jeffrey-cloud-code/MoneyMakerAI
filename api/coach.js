/**
 * Vercel function for GET/POST/OPTIONS /api/coach.
 * Reuses backend/coach-core.js. Provider defaults to xAI (grok-4.7).
 * The key is XAI_API_KEY, with AI_API_KEY as the fallback.
 * With no key, the response asks the app to use the Built-in Rules Coach.
 */
import { coachFailureResponse, handleCoachRequest } from '../lib/vercel-coach.mjs';

async function respond(request) {
  try {
    return await handleCoachRequest(request, '/api/coach');
  } catch (error) {
    console.error('Paper coach handler failed.', error instanceof Error ? error.message : 'unknown error');
    return coachFailureResponse();
  }
}

export function OPTIONS(request) {
  return respond(request);
}

export function GET(request) {
  return respond(request);
}

export function POST(request) {
  return respond(request);
}
