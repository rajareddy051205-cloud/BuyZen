import { state } from '../services/store.js';
import { navigate } from '../router/router.js';
import { currency, escapeHtml, formatDate } from '../utils/format.js';

export function renderThankYouView() {
  const container = document.getElementById('thankYouView');
  if (!container) return;

  const order = state.lastOrder || state.orders[0];
  if (!order) {
    container.innerHTML = `
      <div class="page-shell">
        <div class="empty-card">
          <span class="empty-emoji">✦</span>
          <h2>No recent order found</h2>
          <p>Place an order through checkout to view your confirmation receipt.</p>
          <button type="button" class="btn-primary" id="tyExploreBtn">Browse catalog →</button>
        </div>
      </div>
    `;
    document.getElementById('tyExploreBtn')?.addEventListener('click', () => navigate('home'));
    return;
  }

  const ship = order.shipping || {};
  const bill = order.billing || ship;
  const items = order.items || [];

  container.innerHTML = `
    <div class="page-shell thankyou-shell">
      <div class="thankyou-hero">
        <div class="success-mark big-check">✓</div>
        <span class="eyebrow">ORDER CONFIRMED · THANK YOU</span>
        <h1>Thank you, ${escapeHtml((ship.fullName || 'Shopper').split(' ')[0])}! Your order is placed.</h1>
        <p>We’ve received your order <strong>${escapeHtml(order.id)}</strong> and sent a demo confirmation summary to <strong>${escapeHtml(ship.email || 'your email')}</strong>.</p>
        <div class="order-meta-pills">
          <div><small>Order Number</small><b>${escapeHtml(order.id)}</b></div>
          <div><small>Transaction ID</small><b>${escapeHtml(order.transactionId || 'TXN-DEMO')}</b></div>
          <div><small>Payment</small><b>${escapeHtml(order.paymentMethod || 'Demo Pay')} · ${escapeHtml(order.paymentStatus || 'Paid')}</b></div>
          <div><small>Estimated Delivery</small><b>${escapeHtml(order.estimatedDelivery || formatDate(order.date))}</b></div>
        </div>
      </div>

      <div class="thankyou-grid">
        <div class="checkout-card">
          <span class="eyebrow">SHIPPING TO</span>
          <h4>${escapeHtml(ship.fullName || '')}</h4>
          <p>${escapeHtml(ship.address || '')}${ship.landmark ? `, ${escapeHtml(ship.landmark)}` : ''}</p>
          <p>${escapeHtml(ship.city || '')}, ${escapeHtml(ship.state || '')} — ${escapeHtml(ship.pin || '')}</p>
          <p>Phone: ${escapeHtml(ship.phone || '—')}</p>
        </div>

        <div class="checkout-card">
          <span class="eyebrow">BILLING DETAILS</span>
          <h4>${escapeHtml(bill.fullName || ship.fullName || '')}</h4>
          <p>${escapeHtml(bill.address || ship.address || '')}</p>
          <p>${escapeHtml(bill.city || ship.city || '')}, ${escapeHtml(bill.state || ship.state || '')} — ${escapeHtml(bill.pin || ship.pin || '')}</p>
          ${bill.gstin ? `<p>GSTIN: ${escapeHtml(bill.gstin)}</p>` : '<p>Standard Retail Invoice</p>'}
        </div>
      </div>

      <div class="checkout-card" style="margin-top:18px">
        <span class="eyebrow">ORDER RECEIPT</span>
        <h3>Items Purchased (${order.count})</h3>
        <div class="receipt-items">
          ${items.map((it) => `
            <div class="checkout-item-row">
              <img src="${escapeHtml(it.img)}" alt="${escapeHtml(it.name)}">
              <div>
                <b>${escapeHtml(it.name)}</b>
                <small>${escapeHtml(it.brand)} · ${currency(it.price)} × ${it.qty}</small>
              </div>
              <strong>${currency(it.lineTotal || it.price * it.qty)}</strong>
            </div>
          `).join('')}
        </div>

        <div class="summary-rows receipt-totals">
          <div class="summary-row"><span>Subtotal</span><b>${currency(order.subtotal)}</b></div>
          ${order.discount > 0 ? `<div class="summary-row discount-row"><span>Promo Discount (${escapeHtml(order.promoCode || '')})</span><b>−${currency(order.discount)}</b></div>` : ''}
          <div class="summary-row"><span>Delivery Fee</span><span>${order.deliveryFee === 0 ? 'FREE' : currency(order.deliveryFee)}</span></div>
          <div class="summary-row summary-total"><span>Total Paid</span><span>${currency(order.total)}</span></div>
        </div>
      </div>

      <div class="thankyou-actions">
        <button type="button" class="outline-btn" id="printReceiptBtn">🖨 Print / Save Receipt</button>
        <button type="button" class="outline-btn" id="viewOrdersBtn">View Order History</button>
        <button type="button" class="btn-primary" id="continueShopBtn">Continue Shopping →</button>
      </div>
    </div>
  `;

  document.getElementById('printReceiptBtn')?.addEventListener('click', () => window.print());
  document.getElementById('viewOrdersBtn')?.addEventListener('click', () => navigate('account'));
  document.getElementById('continueShopBtn')?.addEventListener('click', () => navigate('home'));
}
