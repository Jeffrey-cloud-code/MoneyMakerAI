import { handleCoach } from '../coach-core.js';

export default async function handler(req, res) {
  const result = await handleCoach({
    method: 'GET',
    url: '/api/health',
    headers: req.headers,
    body: null,
    env: process.env,
  });
  res.statusCode = result.status;
  for (const [key, value] of Object.entries(result.headers)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(result.json));
}
