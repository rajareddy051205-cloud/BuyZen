import {
  state,
  computeTotals,
  updateCartQty,
  addToCart,
  toggleWishlist,
  setPromoCode
} from '../services/store.js';
import { validatePromoApi } from '../services/api.js';
import { signOutUser } from '../services/auth.js';
import { openAuthModal } from './authModal.js';
import { navigate } from '../router/router.js';
import { $, currency, escapeHtml, formatDate, toast } from '../utils/format.js';

export function openDrawer(view) {
  state.drawerView = view;
  const drawer = $('#drawer');
  const overlay = $('#overlay');
  if (!drawer || !overlay) return;

  $('#drawerEyebrow').textContent =
    view === 'cart' ? 'YOUR BAG' : view === 'wishlist' ? 'SAVED WITH LOVE' : 'YOUR BUYZEN';
  $('#drawerTitle').textContent =
    view === 'cart'
      ? 'A few good things'
      : view === 'wishlist'
        ? 'Your saved picks'
        : state.user
          ? `Hi, ${state.user.fullName.split(' ')[0]}`
          : 'Hello, shopper';

  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  overlay.classList.add('show');
  renderDrawer();
}

export function closeDrawer() {
  state.drawerView = null;
  const drawer = $('#drawer');
  const overlay = $('#overlay');
  if (!drawer || !overlay) return;
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  overlay.classList.remove('show');
}

export function renderDrawer() {
  const view = state.drawerView;
  if (!view) return;
  const body = $('#drawerBody');
  const footer = $('#drawerFooter');
  if (!body || !footer) return;

  if (view === 'account') {
    const user = state.user;
    body.innerHTML = `
      <div class="drawer-account-card">
        <div class="account-avatar">${user ? escapeHtml(user.fullName.slice(0, 1).toUpperCase()) : '♙'}</div>
        <div>
          <h3>${user ? escapeHtml(user.fullName) : 'Guest Shopper'}</h3>
          <p>${user ? escapeHtml(user.email) : 'Sign in to sync your cart, wishlist & orders.'}</p>
        </div>
      </div>
      <div class="drawer-account-actions">
        ${user
          ? `<button type="button" class="btn-primary" id="drawerGoAccount">View Account & Orders →</button>
             <button type="button" class="outline-btn" id="drawerSignOut">Sign Out</button>`
          : `<button type="button" class="btn-primary" id="drawerSignIn">Sign In / Sign Up →</button>
             <button type="button" class="outline-btn" id="drawerGoAccount">Order History (${state.orders.length})</button>`}
      </div>
      <h4 class="drawer-subhead">Recent Orders</h4>
      ${state.orders.length
        ? state.orders.slice(0, 4).map((o) => `
          <div class="line-item order-mini">
            <div class="order-check">✓</div>
            <div>
              <h4>Order ${escapeHtml(o.id)}</h4>
              <small>${formatDate(o.date)} · ${o.count} item(s) · ${escapeHtml(o.status)}</small>
            </div>
            <strong>${currency(o.total)}</strong>
          </div>
        `).join('')
        : '<p class="muted-center">No orders placed yet. Your receipts will appear here after checkout.</p>'}
    `;

    footer.innerHTML = `<button type="button" class="btn-primary" style="width:100%" data-close>Continue Shopping</button>`;

    const signInBtn = $('#drawerSignIn');
    if (signInBtn) {
      signInBtn.addEventListener('click', () => {
        closeDrawer();
        openAuthModal('signin');
      });
    }
    const signOutBtn = $('#drawerSignOut');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', async () => {
        await signOutUser();
        state.user = null;
        renderDrawer();
        toast('Signed out safely');
      });
    }
    const goAcc = $('#drawerGoAccount');
    if (goAcc) {
      goAcc.addEventListener('click', () => {
        closeDrawer();
        navigate('account');
      });
    }
    return;
  }

  if (view === 'wishlist') {
    const items = state.products.filter((p) => state.wishlist.includes(p.id));
    if (!items.length) {
      body.innerHTML = `
        <div class="empty-state">
          <span>♡</span>
          <h3>No saved picks yet</h3>
          <p>Tap the little heart on anything you like, and it’ll wait for you here.</p>
          <button type="button" class="btn-primary" data-close>Explore the picks →</button>
        </div>
      `;
      footer.innerHTML = '';
      return;
    }

    body.innerHTML = items
      .map((p) => `
        <div class="line-item">
          <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}">
          <div>
            <small>${escapeHtml(p.brand)}</small>
            <h4>${escapeHtml(p.name)}</h4>
            <strong>${currency(p.price)}</strong>
            <div><button type="button" class="remove-btn" data-remove-wish="${p.id}">Remove from saved</button></div>
          </div>
          <button type="button" class="outline-btn mini-add" data-move-cart="${p.id}">Add to bag</button>
        </div>
      `)
      .join('');

    footer.innerHTML = `<button type="button" class="btn-primary" style="width:100%" id="drawerOpenWishPage">Open Full Wishlist →</button>`;
    $('#drawerOpenWishPage')?.addEventListener('click', () => {
      closeDrawer();
      navigate('wishlist');
    });
    return;
  }

  // Bag / Cart view
  const totals = computeTotals();
  if (!totals.items.length) {
    body.innerHTML = `
      <div class="empty-state">
        <span>🛍</span>
        <h3>Your bag is taking a little break</h3>
        <p>Find something that feels like you and it’ll show up here.</p>
        <button type="button" class="btn-primary" data-close>Explore the picks →</button>
      </div>
    `;
    footer.innerHTML = '';
    return;
  }

  body.innerHTML = `
    ${totals.items.map((p) => `
      <div class="line-item">
        <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}">
        <div>
          <small>${escapeHtml(p.brand)}</small>
          <h4>${escapeHtml(p.name)}</h4>
          <strong>${currency(p.price)}</strong>
          <div class="qty-controls">
            <button type="button" data-qty="${p.id}" data-delta="-1">−</button>
            <span>${p.qty}</span>
            <button type="button" data-qty="${p.id}" data-delta="1">+</button>
          </div>
        </div>
        <strong>${currency(p.lineTotal)}</strong>
      </div>
    `).join('')}

    <form id="drawerPromoForm" class="promo-box">
      <input id="drawerPromoInput" placeholder="Promo code (try BUYZEN10)" value="${escapeHtml(state.promoCode || '')}">
      <button type="submit">${state.promoCode ? 'Update' : 'Apply'}</button>
      ${state.promoCode ? '<button type="button" id="drawerRemovePromo" class="promo-clear" title="Remove">×</button>' : ''}
    </form>
  `;

  footer.innerHTML = `
    <div class="summary-row"><span>Subtotal (${totals.count} items)</span><b>${currency(totals.subtotal)}</b></div>
    ${totals.discount > 0 ? `<div class="summary-row discount-row"><span>Promo (${escapeHtml(totals.promo?.code)})</span><b>−${currency(totals.discount)}</b></div>` : ''}
    <div class="summary-row"><span>Delivery</span><span>${totals.deliveryFee === 0 ? '<b style="color:#389a76">FREE</b>' : currency(totals.deliveryFee)}</span></div>
    <div class="summary-row summary-total"><span>Total</span><span>${currency(totals.total)}</span></div>
    <button type="button" class="btn-primary" id="proceedCheckoutBtn">Proceed to Checkout →</button>
    <p class="drawer-hint">Free delivery over ₹1,499 · Try codes: BUYZEN10, WELCOME200, FREESHIP</p>
  `;

  $('#drawerPromoForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('#drawerPromoInput').value.trim();
    if (!code) return;
    try {
      const res = await validatePromoApi(code, totals.subtotal);
      setPromoCode(res.promo.code);
      toast(`Promo ${res.promo.code} applied!`, 'success');
      renderDrawer();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  $('#drawerRemovePromo')?.addEventListener('click', () => {
    setPromoCode('');
    toast('Promo removed');
    renderDrawer();
  });

  $('#proceedCheckoutBtn')?.addEventListener('click', () => {
    closeDrawer();
    navigate('checkout');
  });
}

export function bindDrawerDynamicEvents() {
  $('#drawerBody')?.addEventListener('click', async (e) => {
    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) {
      await updateCartQty(qtyBtn.dataset.qty, Number(qtyBtn.dataset.delta));
      renderDrawer();
      return;
    }

    const remWish = e.target.closest('[data-remove-wish]');
    if (remWish) {
      await toggleWishlist(remWish.dataset.removeWish);
      renderDrawer();
      return;
    }

    const moveCart = e.target.closest('[data-move-cart]');
    if (moveCart) {
      await addToCart(Number(moveCart.dataset.moveCart), 1);
      toast('Added to bag ♡', 'success');
      renderDrawer();
    }
  });
}
