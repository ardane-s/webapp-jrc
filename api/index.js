import { handleApi, sendJson } from '../server/index.js';

export default async function handler(req, res) {
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const rawUrl = req.url || '/api/health';
    const url = new URL(rawUrl, `${proto}://${host}`);
    return await handleApi(req, res, url);
  } catch (error) {
    console.error('Vercel API handler error:', error);
    if (!res.headersSent) {
      return sendJson(res, 500, { error: error?.message || 'Internal server error' });
    }
  }
}
