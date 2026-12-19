import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { GET as healthGet, OPTIONS as healthOptions, POST as healthPost } from '../api/health.js';
import { GET as coachGet, OPTIONS as coachOptions, POST as coachPost } from '../api/coach.js';

const saved = {
  XAI_API_KEY: process.env.XAI_API_KEY,
  AI_API_KEY: process.env.AI_API_KEY,
  AI_PROVIDER: process.env.AI_PROVIDER,
  AI_MODEL: process.env.AI_MODEL,
  COACH_TOKEN: process.env.COACH_TOKEN,
};

function clearCoachEnv() {
  delete process.env.XAI_API_KEY;
  delete process.env.AI_API_KEY;
  delete process.env.AI_PROVIDER;
  delete process.env.AI_MODEL;
  delete process.env.COACH_TOKEN;
}

function restoreCoachEnv() {
  for (const name of Object.keys(saved)) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
}

function request(url, { method = 'GET', headers, body } = {}) {
  return new Request(url, {
    method,
    headers,
    body,
  });
}

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const spa = config.rewrites.find((item) => item.destination === '/index.html');
// Vercel compiles rewrite sources with path-to-regexp: anchored, case-insensitive, optional trailing slash.
const spaPattern = new RegExp(`^${spa.source}[/#?]?$`, 'i');

function rewriteMatches(pathname) {
  return spaPattern.test(pathname);
}

const originalFetch = globalThis.fetch;
const originalError = console.error;
clearCoachEnv();

try {
  assert.equal(config.buildCommand, 'npm run build:web');
  assert.equal(config.outputDirectory, 'dist');
  assert.equal(config.framework, null);
  assert.equal(config.rewrites.length, 1);

  for (const pathname of ['/', '/dashboard', '/dashboard/', '/dashboard/think', '/onboarding/goal', '/learn', '/connect']) {
    assert.equal(rewriteMatches(pathname), true, `${pathname} should rewrite to /index.html`);
  }
  for (const pathname of [
    '/api',
    '/api/',
    '/api/health',
    '/api/coach',
    '/API/health',
    '/api/health/extra',
    '/favicon.ico',
    '/metadata.json',
    '/index.html',
    '/assets/images/icon.png',
    '/assets/missing-file.png',
    '/_expo/static/js/web/entry-abc.js',
  ]) {
    assert.equal(rewriteMatches(pathname), false, `${pathname} must not rewrite to /index.html`);
  }

  const health = await healthGet(request('https://moneymaker.example/api/health'));
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), '*');
  assert.match(health.headers.get('access-control-allow-methods'), /GET/);
  assert.match(health.headers.get('access-control-allow-methods'), /POST/);
  assert.match(health.headers.get('access-control-allow-methods'), /OPTIONS/);
  const healthBody = await health.json();
  assert.equal(healthBody.ok, true);
  assert.equal(healthBody.provider, 'xai');
  assert.equal(healthBody.model, 'grok-4.7');
  assert.equal(healthBody.paperOnly, true);
  assert.equal(healthBody.keyConfigured, false);

  const preflight = await coachOptions(
    request('https://moneymaker.example/api/coach', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'POST' },
    }),
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  assert.equal(await preflight.text(), '');

  const healthPreflight = await healthOptions(request('https://moneymaker.example/api/health', { method: 'OPTIONS' }));
  assert.equal(healthPreflight.status, 204);

  const invalid = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paperOnly: false }),
    }),
  );
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).ok, false);

  const broken = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    }),
  );
  assert.equal(broken.status, 400);

  let modelCalls = 0;
  globalThis.fetch = async (url, init) => {
    modelCalls += 1;
    throw new Error(`model host was called at ${url} with ${init?.method}`);
  };
  const missing = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'exp://127.0.0.1' },
      body: JSON.stringify({ paperOnly: true, portfolio: { value: 10000 } }),
    }),
  );
  assert.equal(missing.status, 503);
  assert.equal(missing.headers.get('access-control-allow-origin'), '*');
  const missingBody = await missing.json();
  assert.equal(missingBody.ok, false);
  assert.equal(missingBody.fallback, 'rules');
  assert.equal(missingBody.paperOnly, true);
  assert.match(missingBody.error, /built-in rules coach/i);
  assert.equal(modelCalls, 0, 'a missing key must not call xAI');

  const coachGetResponse = await coachGet(request('https://moneymaker.example/api/coach'));
  assert.equal(coachGetResponse.status, 404);
  assert.equal(coachGetResponse.headers.get('access-control-allow-origin'), '*');

  process.env.AI_PROVIDER = 'xai';
  process.env.XAI_API_KEY = 'server-xai-key';
  process.env.AI_API_KEY = 'should-not-be-sent';
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    assert.equal(target, 'https://api.x.ai/v1/chat/completions');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('authorization'), 'Bearer server-xai-key');
    const sent = JSON.parse(String(init?.body));
    assert.equal(sent.model, 'grok-4.7');
    assert.equal(String(init?.body).includes('server-xai-key'), false);
    assert.equal(String(init?.body).includes('should-not-be-sent'), false);
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: '{"action":"hold","symbol":"SPY","amount":0,"rationale":"Stay in paper cash.","confidence":0.4}',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  const live = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paperOnly: true }),
    }),
  );
  assert.equal(live.status, 200);
  const liveBody = await live.json();
  assert.equal(liveBody.ok, true);
  assert.equal(liveBody.paperOnly, true);
  assert.equal(liveBody.proposal.action, 'hold');
  assert.equal(liveBody.proposal.symbol, 'SPY');
  assert.equal(JSON.stringify(liveBody).includes('server-xai-key'), false);
  assert.equal(JSON.stringify(liveBody).includes('should-not-be-sent'), false);

  const configured = await healthGet(request('https://moneymaker.example/api/health'));
  const configuredBody = await configured.json();
  assert.equal(configuredBody.provider, 'xai');
  assert.equal(configuredBody.model, 'grok-4.7');
  assert.equal(configuredBody.keyConfigured, true);
  assert.equal(JSON.stringify(configuredBody).includes('server-xai-key'), false);

  delete process.env.XAI_API_KEY;
  delete process.env.AI_PROVIDER;
  process.env.AI_API_KEY = 'fallback-ai-key';
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.x.ai/v1/chat/completions');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('authorization'), 'Bearer fallback-ai-key');
    const sent = JSON.parse(String(init?.body));
    assert.equal(sent.model, 'grok-4.7');
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: '{"action":"hold","symbol":"BND","amount":0,"rationale":"Fallback key path.","confidence":0.2}',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  const fallback = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paperOnly: true }),
    }),
  );
  assert.equal(fallback.status, 200);
  const fallbackBody = await fallback.json();
  assert.equal(fallbackBody.proposal.symbol, 'BND');
  assert.equal(JSON.stringify(fallbackBody).includes('fallback-ai-key'), false);

  const huge = await coachPost(
    request('https://moneymaker.example/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(70 * 1024) },
      body: JSON.stringify({ paperOnly: true }),
    }),
  );
  assert.equal(huge.status, 413);
  assert.equal(huge.headers.get('access-control-allow-origin'), '*');

  let logged = 0;
  console.error = () => {
    logged += 1;
  };
  const brokenRequest = request('https://moneymaker.example/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  Object.defineProperty(brokenRequest, 'text', {
    value: async () => {
      throw new Error('body read failed');
    },
  });
  const failed = await coachPost(brokenRequest);
  assert.equal(failed.status, 500);
  assert.equal(failed.headers.get('access-control-allow-origin'), '*');
  const failedBody = await failed.json();
  assert.equal(failedBody.ok, false);
  assert.equal(failedBody.paperOnly, true);
  assert.equal(logged, 1);

  console.log('vercel handler checks passed');
} finally {
  globalThis.fetch = originalFetch;
  console.error = originalError;
  restoreCoachEnv();
}
