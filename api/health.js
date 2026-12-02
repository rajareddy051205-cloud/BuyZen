const { SUPABASE_URL, SUPABASE_ANON_KEY, sendJson } = require('./_shared');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let supabaseConnected = false;
  let productCount = null;

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/products?select=id`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'count=exact'
      }
    });
    if (response.ok) {
      supabaseConnected = true;
      const range = response.headers.get('content-range');
      if (range && range.includes('/')) {
        productCount = Number(range.split('/')[1]);
      }
    }
  } catch {
    supabaseConnected = false;
  }

  return sendJson(res, 200, {
    ok: true,
    service: 'buyzen-api',
    supabase: {
      url: SUPABASE_URL,
      connected: supabaseConnected,
      productCount
    },
    timestamp: new Date().toISOString()
  });
};
