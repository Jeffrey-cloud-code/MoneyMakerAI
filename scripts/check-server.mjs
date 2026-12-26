import assert from 'node:assert/strict';

import { createAppServer } from '../server.mjs';

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('The test server did not bind a port.'));
        return;
      }
      resolve(address.port);
    });
  });
}

const saved = {
  XAI_API_KEY: process.env.XAI_API_KEY,
  AI_API_KEY: process.env.AI_API_KEY,
  AI_PROVIDER: process.env.AI_PROVIDER,
};
delete process.env.XAI_API_KEY;
delete process.env.AI_API_KEY;
delete process.env.AI_PROVIDER;

const server = createAppServer();
const port = await listen(server);
const base = `http://127.0.0.1:${port}`;
const originalFetch = globalThis.fetch;

try {
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), '*');
  const healthBody = await health.json();
  assert.equal(healthBody.ok, true);
  assert.equal(healthBody.provider, 'xai');
  assert.equal(healthBody.model, 'grok-4.7');
  assert.equal(healthBody.paperOnly, true);
  assert.equal(healthBody.keyConfigured, false);

  const preflight = await fetch(`${base}/api/coach`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');

  const invalid = await fetch(`${base}/api/coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paperOnly: false }),
  });
  assert.equal(invalid.status, 400);
  const invalidBody = await invalid.json();
  assert.equal(invalidBody.ok, false);

  const broken = await fetch(`${base}/api/coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(broken.status, 400);

  let modelCalls = 0;
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target.startsWith(base)) return originalFetch(url, init);
    modelCalls += 1;
    throw new Error(`model host was called at ${target} with ${init?.method}`);
  };
  const missing = await fetch(`${base}/api/coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'exp://127.0.0.1' },
    body: JSON.stringify({ paperOnly: true, portfolio: { value: 10000 } }),
  });
  assert.equal(missing.status, 503);
  assert.equal(missing.headers.get('access-control-allow-origin'), '*');
  const missingBody = await missing.json();
  assert.equal(missingBody.fallback, 'rules');
  assert.equal(missingBody.paperOnly, true);
  assert.equal(modelCalls, 0, 'a missing key must not call xAI');

  process.env.AI_PROVIDER = 'xai';
  process.env.XAI_API_KEY = 'server-xai-key';
  process.env.AI_API_KEY = 'should-not-be-sent';
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target.startsWith(base)) return originalFetch(url, init);
    assert.ok(target.includes('https://api.x.ai/v1/chat/completions'), target);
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
  const live = await fetch(`${base}/api/coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paperOnly: true }),
  });
  assert.equal(live.status, 200);
  const liveBody = await live.json();
  assert.equal(liveBody.ok, true);
  assert.equal(liveBody.paperOnly, true);
  assert.equal(liveBody.proposal.action, 'hold');
  assert.equal(liveBody.proposal.symbol, 'SPY');

  const page = await originalFetch(`${base}/`);
  assert.ok(page.status === 200 || page.status === 503, `home status ${page.status}`);
  const html = await page.text();
  assert.match(html, /Ironwell Works|<!doctype html>/i);

  console.log('server checks passed');
} finally {
  globalThis.fetch = originalFetch;
  for (const name of ['XAI_API_KEY', 'AI_API_KEY', 'AI_PROVIDER']) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
  await new Promise((resolve) => server.close(resolve));
}
