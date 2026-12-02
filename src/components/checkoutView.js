import { state, computeTotals, setPromoCode, submitOrder } from '../services/store.js';
import { validatePromoApi, processDemoPaymentApi } from '../services/api.js';
import { openAuthModal } from './authModal.js';
import { navigate } from '../router/router.js';
import { currency, escapeHtml, toast } from '../utils/format.js';

let selectedMethod = 'upi';
let billingSame = true;

export function renderCheckoutView() {
  const container = document.getElementById('checkoutView');
  if (!container) return;

  const totals = computeTotals();
  if (!totals.items.length) {
    container.innerHTML = `
      <div class="page-shell">
        <div class="empty-card">
          <span class="empty-emoji">🛍</span>
          <h2>Your bag is empty</h2>
          <p>Add a few lovely picks to your bag before proceeding to checkout.</p>
          <button type="button" class="btn-primary" id="checkoutBackHome">Explore products →</button>
        </div>
      </div>
    `;
    document.getElementById('checkoutBackHome')?.addEventListener('click', () => navigate('home'));
    return;
  }

  const saved = state.savedAddress || {};
  const userName = saved.fullName || (state.user ? state.user.fullName.replace(' (Demo)', '') : '');
  const userEmail = saved.email || state.user?.email || '';

  container.innerHTML = `
    <div class="page-shell checkout-shell">
      <div class="checkout-topbar">
        <button type="button" class="text-link" id="checkoutBackBtn">← Back to shopping</button>
        <div class="checkout-steps">
          <span class="step done">1. Bag</span>
          <span class="step active">2. Shipping & Billing</span>
          <span class="step active">3. Payment</span>
          <span class="step">4. Confirmation</span>
        </div>
      </div>

      ${!state.user ? `
        <div class="guest-auth-banner">
          <div>
            <strong>Shopping as Guest</strong>
            <span>Sign in or use 1-Click Demo Login to save this order in your account & Supabase history.</span>
          </div>
          <button type="button" class="outline-btn" id="checkoutSignInBtn">Sign In / Demo Login</button>
        </div>
      ` : `
        <div class="guest-auth-banner is-signed-in">
          <div>
            <strong>Signed in as ${escapeHtml(state.user.fullName)}</strong>
            <span>${escapeHtml(state.user.email)} · ${state.user.isDemo ? 'Demo Session' : 'Supabase Account Verified'}</span>
          </div>
        </div>
      `}

      <form id="fullCheckoutForm" class="checkout-layout">
        <div class="checkout-left">
          <section class="checkout-card">
            <div class="card-head">
              <span class="eyebrow">STEP 1 · DELIVERY DETAILS</span>
              <h3>Shipping Address</h3>
            </div>
            <div class="form-grid">
              <div class="form-field">
                <label for="shipName">Full name *</label>
                <input id="shipName" name="shipName" required value="${escapeHtml(userName)}" placeholder="e.g. Riya Sharma">
              </div>
              <div class="form-field">
                <label for="shipPhone">Mobile number *</label>
                <input id="shipPhone" name="shipPhone" required inputmode="tel" pattern="[0-9]{10}" value="${escapeHtml(saved.phone || '')}" placeholder="10-digit mobile number">
              </div>
              <div class="form-field full">
                <label for="shipEmail">Email address (for receipt) *</label>
                <input id="shipEmail" name="shipEmail" type="email" required value="${escapeHtml(userEmail)}" placeholder="you@example.com">
              </div>
              <div class="form-field full">
                <label for="shipAddress">Street address / House & Area *</label>
                <input id="shipAddress" name="shipAddress" required value="${escapeHtml(saved.address || '')}" placeholder="Flat 402, Lotus Residency, Indiranagar">
              </div>
              <div class="form-field">
                <label for="shipCity">City *</label>
                <input id="shipCity" name="shipCity" required value="${escapeHtml(saved.city || '')}" placeholder="Bengaluru">
              </div>
              <div class="form-field">
                <label for="shipState">State *</label>
                <input id="shipState" name="shipState" required value="${escapeHtml(saved.state || '')}" placeholder="Karnataka">
              </div>
              <div class="form-field">
                <label for="shipPin">PIN code *</label>
                <input id="shipPin" name="shipPin" required inputmode="numeric" pattern="[0-9]{6}" value="${escapeHtml(saved.pin || '')}" placeholder="560038">
              </div>
              <div class="form-field">
                <label for="shipLandmark">Landmark (optional)</label>
                <input id="shipLandmark" name="shipLandmark" value="${escapeHtml(saved.landmark || '')}" placeholder="Near Metro Station">
              </div>
            </div>
            <button type="button" class="text-link fill-demo-addr" id="fillDemoAddrBtn">⚡ Fill sample shipping address</button>
          </section>

          <section class="checkout-card">
            <div class="card-head row-between">
              <div>
                <span class="eyebrow">STEP 2 · INVOICING</span>
                <h3>Billing Address</h3>
              </div>
              <label class="checkbox-pill">
                <input type="checkbox" id="billingSameCheck" ${billingSame ? 'checked' : ''}>
                <span>Same as shipping address</span>
              </label>
            </div>
            <div id="billingFieldsWrap" class="form-grid" ${billingSame ? 'hidden' : ''}>
              <div class="form-field">
                <label for="billName">Billing full name *</label>
                <input id="billName" name="billName" ${billingSame ? '' : 'required'} placeholder="Name on invoice">
              </div>
              <div class="form-field">
                <label for="billGstin">Company / GSTIN (optional)</label>
                <input id="billGstin" name="billGstin" placeholder="29ABCDE1234F1Z5">
              </div>
              <div class="form-field full">
                <label for="billAddress">Billing street address *</label>
                <input id="billAddress" name="billAddress" ${billingSame ? '' : 'required'} placeholder="Office / billing address">
              </div>
              <div class="form-field">
                <label for="billCity">City *</label>
                <input id="billCity" name="billCity" ${billingSame ? '' : 'required'} placeholder="City">
              </div>
              <div class="form-field">
                <label for="billState">State *</label>
                <input id="billState" name="billState" ${billingSame ? '' : 'required'} placeholder="State">
              </div>
              <div class="form-field">
                <label for="billPin">PIN code *</label>
                <input id="billPin" name="billPin" inputmode="numeric" pattern="[0-9]{6}" ${billingSame ? '' : 'required'} placeholder="6-digit PIN">
              </div>
            </div>
          </section>

          <section class="checkout-card">
            <div class="card-head">
              <span class="eyebrow">STEP 3 · DEMO PAYMENT GATEWAY</span>
              <h3>Payment Method</h3>
            </div>
            <div class="payment-tabs">
              <button type="button" class="pay-tab ${selectedMethod === 'upi' ? 'active' : ''}" data-pay-method="upi">UPI / QR</button>
              <button type="button" class="pay-tab ${selectedMethod === 'card' ? 'active' : ''}" data-pay-method="card">Card</button>
              <button type="button" class="pay-tab ${selectedMethod === 'netbanking' ? 'active' : ''}" data-pay-method="netbanking">NetBanking</button>
              <button type="button" class="pay-tab ${selectedMethod === 'cod' ? 'active' : ''}" data-pay-method="cod">Cash on Delivery</button>
            </div>

            <div class="payment-panel" id="paymentPanel">
              ${renderPaymentFields(selectedMethod)}
            </div>
          </section>
        </div>

        <aside class="checkout-right">
          <div class="checkout-card sticky-summary">
            <span class="eyebrow">ORDER SUMMARY</span>
            <h3>${totals.count} item${totals.count === 1 ? '' : 's'} in your bag</h3>
            <div class="checkout-items-list">
              ${totals.items.map((it) => `
                <div class="checkout-item-row">
                  <img src="${escapeHtml(it.img)}" alt="${escapeHtml(it.name)}">
                  <div>
                    <b>${escapeHtml(it.name)}</b>
                    <small>${escapeHtml(it.brand)} · Qty ${it.qty}</small>
                  </div>
                  <strong>${currency(it.lineTotal)}</strong>
                </div>
              `).join('')}
            </div>

            <div class="promo-box" style="margin-top:14px">
              <input id="checkoutPromoInput" placeholder="Promo code (BUYZEN10)" value="${escapeHtml(state.promoCode || '')}">
              <button type="button" id="checkoutApplyPromoBtn">Apply</button>
            </div>

            <div class="summary-rows">
              <div class="summary-row"><span>Subtotal</span><b>${currency(totals.subtotal)}</b></div>
              ${totals.discount > 0 ? `<div class="summary-row discount-row"><span>Promo (${escapeHtml(totals.promo?.code)})</span><b>−${currency(totals.discount)}</b></div>` : ''}
              <div class="summary-row"><span>Delivery</span><span>${totals.deliveryFee === 0 ? '<b style="color:#389a76">FREE</b>' : currency(totals.deliveryFee)}</span></div>
              <div class="summary-row summary-total"><span>Total Payable</span><span>${currency(totals.total)}</span></div>
            </div>

            <div id="checkoutErrorBox" class="auth-feedback is-error" hidden></div>

            <button type="submit" class="btn-primary checkout-pay-btn" id="placeOrderBtn">
              ${selectedMethod === 'cod' ? `Confirm COD Order · ${currency(totals.total)} →` : `Pay ${currency(totals.total)} & Place Order →`}
            </button>
            <p class="drawer-hint">Simulated payment via /api/payments/process · No real charge</p>
          </div>
        </aside>
      </form>
    </div>
  `;

  document.getElementById('checkoutBackBtn')?.addEventListener('click', () => navigate('home'));
  document.getElementById('checkoutSignInBtn')?.addEventListener('click', () => {
    openAuthModal('signin', () => renderCheckoutView());
  });

  document.getElementById('fillDemoAddrBtn')?.addEventListener('click', () => {
    document.getElementById('shipName').value = state.user?.fullName?.replace(' (Demo)', '') || 'Riya Sharma';
    document.getElementById('shipPhone').value = '9876543210';
    if (!document.getElementById('shipEmail').value) {
      document.getElementById('shipEmail').value = state.user?.email || 'riya.sharma@example.com';
    }
    document.getElementById('shipAddress').value = '42, 12th Main Road, Indiranagar';
    document.getElementById('shipCity').value = 'Bengaluru';
    document.getElementById('shipState').value = 'Karnataka';
    document.getElementById('shipPin').value = '560038';
    document.getElementById('shipLandmark').value = 'Opposite Metro Pillar 68';
    toast('Sample shipping address filled ✓');
  });

  const billCheck = document.getElementById('billingSameCheck');
  const billWrap = document.getElementById('billingFieldsWrap');
  billCheck?.addEventListener('change', () => {
    billingSame = billCheck.checked;
    billWrap.hidden = billingSame;
    billWrap.querySelectorAll('input').forEach((inp) => {
      if (inp.id !== 'billGstin') inp.required = !billingSame;
    });
  });

  document.querySelectorAll('[data-pay-method]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMethod = btn.dataset.payMethod;
      document.querySelectorAll('[data-pay-method]').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('paymentPanel').innerHTML = renderPaymentFields(selectedMethod);
      bindPaymentHelperButtons();
      const submitBtn = document.getElementById('placeOrderBtn');
      if (submitBtn) {
        submitBtn.textContent =
          selectedMethod === 'cod'
            ? `Confirm COD Order · ${currency(totals.total)} →`
            : `Pay ${currency(totals.total)} & Place Order →`;
      }
    });
  });

  bindPaymentHelperButtons();

  document.getElementById('checkoutApplyPromoBtn')?.addEventListener('click', async () => {
    const code = document.getElementById('checkoutPromoInput').value.trim();
    if (!code) return;
    try {
      const res = await validatePromoApi(code, totals.subtotal);
      setPromoCode(res.promo.code);
      toast(`Promo ${res.promo.code} applied!`, 'success');
      renderCheckoutView();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('fullCheckoutForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formEl = e.target;
    const fd = Object.fromEntries(new FormData(formEl));
    const errBox = document.getElementById('checkoutErrorBox');
    const payBtn = document.getElementById('placeOrderBtn');

    errBox.hidden = true;
    payBtn.disabled = true;
    payBtn.textContent = selectedMethod === 'cod' ? 'Confirming order…' : 'Authorizing demo payment…';

    try {
      const paymentDetails =
        selectedMethod === 'upi'
          ? { upiId: fd.upiId }
          : selectedMethod === 'card'
            ? { cardNumber: fd.cardNumber, expiry: fd.expiry, cvv: fd.cvv, cardName: fd.cardName }
            : selectedMethod === 'netbanking'
              ? { bank: fd.bank }
              : {};

      const payRes = await processDemoPaymentApi({
        method: selectedMethod,
        amount: totals.total,
        customerEmail: fd.shipEmail,
        details: paymentDetails
      });

      payBtn.textContent = 'Finalizing order…';

      const shipping = {
        fullName: fd.shipName.trim(),
        phone: fd.shipPhone.trim(),
        email: fd.shipEmail.trim(),
        address: fd.shipAddress.trim(),
        city: fd.shipCity.trim(),
        state: fd.shipState.trim(),
        pin: fd.shipPin.trim(),
        landmark: (fd.shipLandmark || '').trim()
      };

      const billing = billingSame
        ? shipping
        : {
            fullName: fd.billName.trim(),
            gstin: (fd.billGstin || '').trim(),
            address: fd.billAddress.trim(),
            city: fd.billCity.trim(),
            state: fd.billState.trim(),
            pin: fd.billPin.trim()
          };

      await submitOrder({
        shipping,
        billing,
        billingSameAsShipping: billingSame,
        payment: payRes.payment
      });

      toast('Order placed successfully! 🎉', 'success');
      navigate('thank-you');
    } catch (err) {
      errBox.hidden = false;
      errBox.textContent = err.message || 'Could not complete checkout. Please check your details.';
      payBtn.disabled = false;
      payBtn.textContent =
        selectedMethod === 'cod'
          ? `Confirm COD Order · ${currency(totals.total)} →`
          : `Pay ${currency(totals.total)} & Place Order →`;
    }
  });
}

function renderPaymentFields(method) {
  if (method === 'upi') {
    return `
      <div class="form-grid" style="margin:12px 0 4px">
        <div class="form-field full">
          <label for="upiId">UPI ID / VPA *</label>
          <input id="upiId" name="upiId" required value="buyzen.demo@okaxis" placeholder="yourname@okaxis">
        </div>
      </div>
      <div class="upi-chips">
        <button type="button" class="chip" data-upi-fill="riya@okaxis">@okaxis</button>
        <button type="button" class="chip" data-upi-fill="shopper@okicici">@okicici</button>
        <button type="button" class="chip" data-upi-fill="buyzen@ybl">@ybl</button>
      </div>
      <p class="pay-helper">Instant demo UPI verification — no real money debited.</p>
    `;
  }
  if (method === 'card') {
    return `
      <div class="form-grid" style="margin:12px 0 4px">
        <div class="form-field full">
          <label for="cardNumber">Demo Card Number *</label>
          <input id="cardNumber" name="cardNumber" required placeholder="4242 4242 4242 4242" maxlength="19">
        </div>
        <div class="form-field full">
          <label for="cardName">Name on Card *</label>
          <input id="cardName" name="cardName" required placeholder="Riya Sharma">
        </div>
        <div class="form-field">
          <label for="expiry">Expiry (MM/YY) *</label>
          <input id="expiry" name="expiry" required placeholder="12/29" maxlength="5">
        </div>
        <div class="form-field">
          <label for="cvv">CVV *</label>
          <input id="cvv" name="cvv" required type="password" placeholder="123" maxlength="4">
        </div>
      </div>
      <button type="button" class="text-link" id="fillTestCardBtn">⚡ Fill demo test card (4242 •••• 4242)</button>
    `;
  }
  if (method === 'netbanking') {
    return `
      <div class="form-grid" style="margin:12px 0 4px">
        <div class="form-field full">
          <label for="bankSelect">Choose your bank *</label>
          <select id="bankSelect" name="bank" required>
            <option value="HDFC Bank">HDFC Bank</option>
            <option value="ICICI Bank">ICICI Bank</option>
            <option value="State Bank of India">State Bank of India (SBI)</option>
            <option value="Axis Bank">Axis Bank</option>
            <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
          </select>
        </div>
      </div>
      <p class="pay-helper">Simulates bank redirect authorization cleanly via API.</p>
    `;
  }
  return `
    <div class="cod-notice">
      <strong>Cash / UPI on Delivery</strong>
      <p>Pay conveniently at your doorstep when your Buyzen package arrives.</p>
    </div>
  `;
}

function bindPaymentHelperButtons() {
  document.querySelectorAll('[data-upi-fill]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const inp = document.getElementById('upiId');
      if (inp) inp.value = chip.dataset.upiFill;
    });
  });

  document.getElementById('fillTestCardBtn')?.addEventListener('click', () => {
    document.getElementById('cardNumber').value = '4242 4242 4242 4242';
    document.getElementById('cardName').value = 'Buyzen Demo Shopper';
    document.getElementById('expiry').value = '12/29';
    document.getElementById('cvv').value = '424';
    toast('Demo test card filled ✓');
  });
}
