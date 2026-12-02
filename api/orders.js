const { SUPABASE_URL, SUPABASE_ANON_KEY, sendJson, readBody } = require('./_shared');
const { computeTotals } = require('./promo');

function validateAddress(addr, label) {
  if (!addr || !addr.fullName || !addr.address || !addr.city || !addr.state || !/^\d{6}$/.test(String(addr.pin || '').trim())) {
    return `${label} requires full name, street address, city, state, and a 6-digit PIN code.`;
  }
  return null;
}

module.exports = async function handler(req, res) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (req.method === 'GET') {
    if (!token) {
      return sendJson(res, 200, { ok: true, orders: [], source: 'guest' });
    }

    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/orders?select=*,order_items(*)&order=created_at.desc`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const text = await response.text();
        return sendJson(res, response.status, { ok: false, error: text || 'Could not load orders' });
      }

      const rows = await response.json();
      const orders = rows.map((row) => ({
        id: row.order_number,
        dbId: row.id,
        date: row.created_at,
        status: row.status,
        paymentMethod: row.payment_method,
        paymentStatus: row.payment_status,
        transactionId: row.transaction_id,
        subtotal: row.subtotal,
        discount: row.discount,
        deliveryFee: row.delivery_fee,
        total: row.total,
        promoCode: row.promo_code,
        shipping: row.shipping_address,
        billing: row.billing_address,
        items: (row.order_items || []).map((it) => ({
          id: it.product_id,
          name: it.product_name,
          brand: it.product_brand,
          img: it.product_img,
          price: it.unit_price,
          qty: it.quantity,
          lineTotal: it.line_total
        })),
        count: (row.order_items || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0)
      }));

      return sendJson(res, 200, { ok: true, source: 'supabase', orders });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message || 'Failed to fetch orders' });
    }
  }

  if (req.method === 'POST') {
    const body = await readBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    const shipping = body.shipping || {};
    const billing = body.billingSameAsShipping ? shipping : (body.billing || {});
    const payment = body.payment || {};

    if (!items.length) {
      return sendJson(res, 400, { ok: false, error: 'Your bag is empty.' });
    }
    if (!shipping.email || !String(shipping.email).includes('@')) {
      return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address for order updates.' });
    }
    const shipErr = validateAddress(shipping, 'Shipping address');
    if (shipErr) return sendJson(res, 400, { ok: false, error: shipErr });

    const billErr = validateAddress(billing, 'Billing address');
    if (billErr) return sendJson(res, 400, { ok: false, error: billErr });

    if (!payment.transactionId || !payment.summary) {
      return sendJson(res, 400, { ok: false, error: 'Payment authorization is required before placing order.' });
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const totals = computeTotals(subtotal, body.promoCode);
    const orderNumber = `BZ-2026-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const createdAt = new Date().toISOString();
    const eta = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    const orderRecord = {
      id: orderNumber,
      date: createdAt,
      estimatedDelivery: eta,
      status: 'Confirmed',
      paymentMethod: payment.summary,
      paymentStatus: payment.status || 'Paid',
      transactionId: payment.transactionId,
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      promoCode: totals.promo ? totals.promo.code : null,
      shipping,
      billing,
      items: items.map((it) => ({
        id: Number(it.id),
        name: it.name,
        brand: it.brand,
        img: it.img,
        price: Number(it.price),
        qty: Number(it.qty),
        lineTotal: Number(it.price) * Number(it.qty)
      })),
      count: items.reduce((sum, it) => sum + Number(it.qty), 0)
    };

    let persistedToSupabase = false;

    if (token && body.userId) {
      try {
        const orderRes = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${token}`,
            Prefer: 'return=representation'
          },
          body: JSON.stringify({
            order_number: orderNumber,
            user_id: body.userId,
            status: 'Confirmed',
            payment_method: orderRecord.paymentMethod,
            payment_status: orderRecord.paymentStatus,
            transaction_id: orderRecord.transactionId,
            subtotal: orderRecord.subtotal,
            discount: orderRecord.discount,
            delivery_fee: orderRecord.deliveryFee,
            total: orderRecord.total,
            promo_code: orderRecord.promoCode,
            shipping_address: shipping,
            billing_address: billing
          })
        });

        if (orderRes.ok) {
          const inserted = await orderRes.json();
          const dbOrder = inserted[0];
          if (dbOrder?.id) {
            orderRecord.dbId = dbOrder.id;
            const itemsPayload = orderRecord.items.map((it) => ({
              order_id: dbOrder.id,
              user_id: body.userId,
              product_id: it.id,
              product_name: it.name,
              product_brand: it.brand,
              product_img: it.img,
              unit_price: it.price,
              quantity: it.qty,
              line_total: it.lineTotal
            }));

            const itemsRes = await fetch(`${SUPABASE_URL}/rest/v1/order_items`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify(itemsPayload)
            });
            persistedToSupabase = itemsRes.ok;
          }
        }
      } catch {
        persistedToSupabase = false;
      }
    }

    return sendJson(res, 201, {
      ok: true,
      persistedToSupabase,
      order: orderRecord
    });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
};
