import { state } from '../services/store.js';
import { signOutUser } from '../services/auth.js';
import { openAuthModal } from './authModal.js';
import { navigate } from '../router/router.js';
import { currency, escapeHtml, formatDate, toast } from '../utils/format.js';

export function renderAccountView() {
  const container = document.getElementById('accountView');
  if (!container) return;

  const user = state.user;
  const saved = state.savedAddress;

  container.innerHTML = `
    <div class="page-shell account-shell">
      <div class="checkout-topbar">
        <button type="button" class="text-link" id="accBackBtn">← Back to shop</button>
        <span class="eyebrow">CUSTOMER ACCOUNT & ORDERS</span>
      </div>

      <div class="account-grid">
        <section class="checkout-card">
          ${user ? `
            <div class="drawer-account-card">
              <div class="account-avatar">${escapeHtml(user.fullName.slice(0, 1).toUpperCase())}</div>
              <div>
                <h3>${escapeHtml(user.fullName)}</h3>
                <p>${escapeHtml(user.email)}</p>
                <span class="status-pill">${user.isDemo ? 'Demo Shopper Session' : 'Supabase Authenticated'}</span>
              </div>
            </div>
            ${saved?.address ? `
              <div class="saved-addr-box">
                <span class="eyebrow">DEFAULT DELIVERY ADDRESS</span>
                <p><b>${escapeHtml(saved.fullName)}</b></p>
                <p>${escapeHtml(saved.address)}, ${escapeHtml(saved.city)}, ${escapeHtml(saved.state)} — ${escapeHtml(saved.pin)}</p>
                <p>Phone: ${escapeHtml(saved.phone || '')}</p>
              </div>
            ` : ''}
            <div class="account-btn-row">
              <button type="button" class="outline-btn" id="accWishBtn">Wishlist (${state.wishlist.length})</button>
              <button type="button" class="outline-btn" id="accSignOutBtn">Sign Out</button>
            </div>
          ` : `
            <span class="eyebrow">SIGN IN OR REGISTER</span>
            <h2>Access your Buyzen account</h2>
            <p>Sign in with Supabase Auth or use our 1-Click Demo Login to sync your wishlist, bag, and orders across devices.</p>
            <div class="account-btn-row">
              <button type="button" class="btn-primary" id="accSignInBtn">Sign In / Sign Up →</button>
              <button type="button" class="outline-btn" id="accWishBtn">Wishlist (${state.wishlist.length})</button>
            </div>
          `}
        </section>

        <section class="checkout-card">
          <div class="card-head row-between">
            <div>
              <span class="eyebrow">ORDER HISTORY</span>
              <h3>Your Orders (${state.orders.length})</h3>
            </div>
          </div>

          ${state.orders.length ? `
            <div class="orders-history-list">
              ${state.orders.map((o) => `
                <div class="order-history-card">
                  <div class="order-history-top">
                    <div>
                      <strong>Order ${escapeHtml(o.id)}</strong>
                      <small>${formatDate(o.date)} · ${o.count} item(s) · ${escapeHtml(o.paymentMethod || 'Demo Pay')}</small>
                    </div>
                    <div class="order-history-right">
                      <span class="status-pill is-confirmed">${escapeHtml(o.status || 'Confirmed')}</span>
                      <b>${currency(o.total)}</b>
                    </div>
                  </div>
                  <div class="order-history-actions">
                    <button type="button" class="text-link" data-view-receipt="${escapeHtml(o.id)}">View Receipt & Details →</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="empty-state" style="padding:35px 15px">
              <span>📦</span>
              <h3>No orders yet</h3>
              <p>Complete a quick demo checkout to see your orders and downloadable receipts here.</p>
              <button type="button" class="btn-primary" id="accShopBtn">Start shopping →</button>
            </div>
          `}
        </section>
      </div>
    </div>
  `;

  document.getElementById('accBackBtn')?.addEventListener('click', () => navigate('home'));
  document.getElementById('accShopBtn')?.addEventListener('click', () => navigate('home'));
  document.getElementById('accWishBtn')?.addEventListener('click', () => navigate('wishlist'));
  document.getElementById('accSignInBtn')?.addEventListener('click', () => {
    openAuthModal('signin', () => renderAccountView());
  });
  document.getElementById('accSignOutBtn')?.addEventListener('click', async () => {
    await signOutUser();
    state.user = null;
    toast('Signed out');
    renderAccountView();
  });

  document.querySelectorAll('[data-view-receipt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = state.orders.find((o) => o.id === btn.dataset.viewReceipt);
      if (found) {
        state.lastOrder = found;
        navigate('thank-you');
      }
    });
  });
}
