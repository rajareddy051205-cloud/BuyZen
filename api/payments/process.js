const { sendJson, readBody } = require('../_shared');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  const body = await readBody(req);
  const method = String(body.method || '').toLowerCase();
  const amount = Number(body.amount || 0);
  const details = body.details || {};

  if (!Number.isFinite(amount) || amount <= 0) {
    return sendJson(res, 400, { ok: false, error: 'Payment amount must be greater than ₹0.' });
  }

  let summary = '';
  let paymentStatus = 'Paid';

  if (method === 'upi') {
    const upiId = String(details.upiId || '').trim();
    if (!upiId || !upiId.includes('@')) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid demo UPI ID (e.g. name@okaxis).' });
    }
    summary = `UPI (${upiId})`;
  } else if (method === 'card') {
    const digits = String(details.cardNumber || '').replace(/\D/g, '');
    const expiry = String(details.expiry || '').trim();
    const cvv = String(details.cvv || '').replace(/\D/g, '');
    if (digits.length < 12 || digits.length > 19) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid 16-digit demo card number.' });
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter card expiry in MM/YY format.' });
    }
    if (cvv.length < 3 || cvv.length > 4) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid 3-digit demo CVV.' });
    }
    summary = `Card •••• ${digits.slice(-4)}`;
  } else if (method === 'netbanking') {
    const bank = String(details.bank || '').trim();
    if (!bank) {
      return sendJson(res, 400, { ok: false, error: 'Please choose a bank for demo NetBanking.' });
    }
    summary = `NetBanking (${bank})`;
  } else if (method === 'cod') {
    summary = 'Cash on Delivery';
    paymentStatus = 'Pay on Delivery';
  } else {
    return sendJson(res, 400, { ok: false, error: 'Unsupported payment method.' });
  }

  const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const transactionId = `TXN-BZ-${Date.now().toString().slice(-6)}-${randomSuffix}`;

  return sendJson(res, 200, {
    ok: true,
    payment: {
      transactionId,
      method,
      summary,
      status: paymentStatus,
      amount: Math.round(amount),
      currency: 'INR',
      authorizedAt: new Date().toISOString()
    }
  });
};
