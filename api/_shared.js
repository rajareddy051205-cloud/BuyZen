const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hivrrgghyqmkqugdxtzh.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_horwIm7Y0UB5jXOwV6VGkg_1rsxsRgP';

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function getQuery(req) {
  const url = new URL(req.url || '/', 'http://localhost');
  return url.searchParams;
}

module.exports = {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  sendJson,
  readBody,
  getQuery
};
