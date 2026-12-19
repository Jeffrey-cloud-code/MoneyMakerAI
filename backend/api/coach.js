import { handleCoach } from '../coach-core.js';

export default async function handler(req, res) {
  const result = await handleCoach({
    method: req.method,
    url: req.url,
    headers: req.headers,
    body: req.body,
    env: process.env,
  });
  res.statusCode = result.status;
  for (const [key, value] of Object.entries(result.headers)) {
    res.setHeader(key, value);
  }
  res.end(result.status === 204 ? '' : JSON.stringify(result.json));
}
