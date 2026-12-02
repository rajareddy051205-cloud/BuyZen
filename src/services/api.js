import { promoCodes } from '../data/catalog.js';

export async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(path, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function fetchProductsFromApi() {
  try {
    const res = await apiRequest('/api/products', { method: 'GET' });
    return res.products || [];
  } catch {
    return null;
  }
}

export async function validatePromoApi(code, subtotal) {
  const normalized = String(code || '').trim().toUpperCase();
  try {
    return await apiRequest('/api/promo', {
      method: 'POST',
      body: JSON.stringify({ code: normalized, subtotal })
    });
  } catch (err) {
    // Only fall back locally if the /api route itself is unavailable (e.g. plain Live Server)
    if (err.message.includes('404') || err.message.includes('Failed to fetch')) {
      const promo = promoCodes[normalized];
      if (!promo) throw new Error(`Invalid promo code "${normalized}". Try BUYZEN10, WELCOME200, or FREESHIP.`);
      if (promo.minSubtotal && subtotal < promo.minSubtotal) {
        throw new Error(`${normalized} requires a minimum subtotal of ₹${promo.minSubtotal}.`);
      }
      return { ok: true, promo };
    }
    throw err;
  }
}

export async function processDemoPaymentApi(payload) {
  try {
    return await apiRequest('/api/payments/process', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  } catch (err) {
    if (err.message.includes('404') || err.message.includes('Failed to fetch')) {
      // Static server fallback
      const method = String(payload.method || '').toLowerCase();
      const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
      return {
        ok: true,
        payment: {
          transactionId: `TXN-BZ-${Date.now().toString().slice(-6)}-${randomSuffix}`,
          method,
          summary: method === 'cod' ? 'Cash on Delivery' : `${method.toUpperCase()} Demo`,
          status: method === 'cod' ? 'Pay on Delivery' : 'Paid',
          amount: payload.amount,
          currency: 'INR',
          authorizedAt: new Date().toISOString()
        }
      };
    }
    throw err;
  }
}

export async function createOrderApi(payload, accessToken) {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  try {
    return await apiRequest('/api/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
  } catch (err) {
    if (err.message.includes('404') || err.message.includes('Failed to fetch')) {
      const orderNumber = `BZ-2026-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      return {
        ok: true,
        persistedToSupabase: false,
        order: {
          id: orderNumber,
          date: new Date().toISOString(),
          estimatedDelivery: new Date(Date.now() + 4 * 86400000).toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          }),
          status: 'Confirmed',
          paymentMethod: payload.payment.summary,
          paymentStatus: payload.payment.status,
          transactionId: payload.payment.transactionId,
          subtotal: payload.totals.subtotal,
          discount: payload.totals.discount,
          deliveryFee: payload.totals.deliveryFee,
          total: payload.totals.total,
          promoCode: payload.promoCode || null,
          shipping: payload.shipping,
          billing: payload.billingSameAsShipping ? payload.shipping : payload.billing,
          items: payload.items,
          count: payload.items.reduce((s, it) => s + Number(it.qty), 0)
        }
      };
    }
    throw err;
  }
}

export async function fetchOrdersApi(accessToken) {
  if (!accessToken) return [];
  try {
    const res = await apiRequest('/api/orders', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    return res.orders || [];
  } catch {
    return [];
  }
}

export async function saveAdminProductApi(product, isUpdate) {
  try {
    return await apiRequest('/api/products', {
      method: isUpdate ? 'PUT' : 'POST',
      body: JSON.stringify(product)
    });
  } catch (err) {
    if (err.message.includes('404') || err.message.includes('Failed to fetch')) {
      return { ok: true, persisted: 'local', product };
    }
    throw err;
  }
}
