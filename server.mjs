/**
 * Serves the built Expo web app and the paper-trading coach on one origin.
 * Cloudflare worker.js and the Vercel handlers under backend/api stay as they are.
 * This process never places a real order. The model key stays in the environment.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { handleCoach, resolveModelKey } from './backend/coach-core.js';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const distDir = resolve(rootDir, process.env.WEB_DIST || 'dist');
const MAX_BODY = 64 * 1024;

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export function coachEnvironment(source = process.env) {
  const provider = String(source.AI_PROVIDER ?? '').trim().toLowerCase();
  return {
    ...source,
    AI_PROVIDER: provider || 'xai',
  };
}

function readJsonBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        const error = new Error('Request body is too large.');
        error.statusCode = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolveBody(null);
        return;
      }
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolveBody(null);
      }
    });
    req.on('error', reject);
  });
}

function fileForRequest(urlPath) {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname);
  } catch {
    return null;
  }
  const relative = pathname.replace(/^[/\\]+/, '');
  const full = resolve(distDir, relative);
  const rootWithSep = distDir.endsWith(sep) ? distDir : distDir + sep;
  if (full !== distDir && !full.startsWith(rootWithSep)) return null;
  return full;
}

function sendJson(res, status, headers, json) {
  res.writeHead(status, headers);
  res.end(status === 204 ? '' : JSON.stringify(json));
}

function sendFile(res, filePath, method) {
  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': extname(filePath).toLowerCase() === '.html' ? 'no-cache' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

function sendIndex(res, method) {
  const indexPath = join(distDir, 'index.html');
  if (!existsSync(indexPath)) {
    const body = '<!doctype html><title>Ironwell Works</title><p>The web app has not been built yet. From the project root, run npm run build:web, then start this server again.</p>';
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(method === 'HEAD' ? '' : body);
    return;
  }
  sendFile(res, indexPath, method);
}

export function createAppServer() {
  return createServer(async (req, res) => {
    try {
      const method = req.method || 'GET';
      const url = req.url || '/';
      const pathname = new URL(url, 'http://localhost').pathname;
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        let body = null;
        if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
          body = await readJsonBody(req);
        }
        const result = await handleCoach({
          method,
          url,
          headers: req.headers,
          body,
          env: coachEnvironment(),
        });
        sendJson(res, result.status, result.headers, result.json);
        return;
      }
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
        return;
      }
      const filePath = fileForRequest(url);
      if (filePath && existsSync(filePath) && statSync(filePath).isFile()) {
        sendFile(res, filePath, method);
        return;
      }
      sendIndex(res, method);
    } catch (error) {
      const status = error && error.statusCode ? error.statusCode : 500;
      if (!res.headersSent) {
        res.writeHead(status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(
          JSON.stringify({
            ok: false,
            paperOnly: true,
            error: status === 413 ? 'Request body is too large.' : 'The server could not handle that request.',
          }),
        );
      }
    }
  });
}

export function startServer({ port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0' } = {}) {
  const server = createAppServer();
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const actualPort = address && typeof address === 'object' ? address.port : port;
      const env = coachEnvironment();
      console.log(`Ironwell Works paper coach listening on http://${host}:${actualPort}`);
      console.log('Web app: /');
      console.log('Coach: /api/health and /api/coach');
      console.log(
        `Provider ${env.AI_PROVIDER}. Model key configured: ${Boolean(resolveModelKey(env))}. Paper trading only.`,
      );
      resolveListen(server);
    });
  });
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
