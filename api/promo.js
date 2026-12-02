const { sendJson, readBody } = require('./_shared');

const PROMOS = {
  BUYZEN10: { code: 'BUYZEN10', type: 'percent', value: 10, minSubtotal: 0, label: '10% off your order' },
  WELCOME200: { code: 'WELCOME200', type: 'flat', value: 200, minSubtotal: 999, label: '₹200 off on orders ₹999+' },
  FREESHIP: { code: 'FREESHIP', type: 'shipping', value: 79, minSubtotal: 0, label: 'Free delivery unlocked' }
};

function computeTotals(subtotal, promoCode) {
  const normalized = String(promoCode || '').trim().toUpperCase();
  const promo = PROMOS[normalized] || null;
  let discount = 0;
  let freeShipping = subtotal >= 1499;

  if (promo && subtotal >= (promo.minSubtotal || 0)) {
    if (promo.type === 'percent') {
      discount = Math.round((subtotal * promo.value) / 100);
    } else if (promo.type === 'flat') {
      discount = Math.min(promo.value, subtotal);
    } else if (promo.type === 'shipping') {
      freeShipping = true;
    }
  }

  const deliveryFee = subtotal === 0 ? 0 : (freeShipping ? 0 : 79);
  const total = Math.max(0, subtotal - discount + deliveryFee);
  return { subtotal, discount, deliveryFee, total, promo: promo && subtotal >= (promo.minSubtotal || 0) ? promo : null };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  const body = await readBody(req);
  const code = String(body.code || '').trim().toUpperCase();
  const subtotal = Number(body.subtotal || 0);

  if (!code) {
    return sendJson(res, 400, { ok: false, error: 'Please enter a promo code.' });
  }

  const promo = PROMOS[code];
  if (!promo) {
    return sendJson(res, 404, { ok: false, error: `Invalid promo code "${code}". Try BUYZEN10, WELCOME200, or FREESHIP.` });
  }

  if (subtotal < (promo.minSubtotal || 0)) {
    return sendJson(res, 400, {
      ok: false,
      error: `${code} requires a minimum subtotal of ₹${promo.minSubtotal}.`
    });
  }

  const totals = computeTotals(subtotal, code);
  return sendJson(res, 200, {
    ok: true,
    promo,
    ...totals
  });
};

module.exports.computeTotals = computeTotals;
