import { openModal, closeModal } from './modal.js';
import { state, addToCart, toggleWishlist } from '../services/store.js';
import { currency, escapeHtml, toast } from '../utils/format.js';

export function openProductModal(productId) {
  const p = state.products.find((item) => item.id === Number(productId));
  if (!p) return;

  let qty = 1;
  const discountPct = p.oldPrice > p.price ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0;

  function render() {
    const isWished = state.wishlist.includes(p.id);
    openModal(`
      <button class="modal-close" data-modal-close aria-label="Close">×</button>
      <div class="product-detail">
        <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}">
        <div class="modal-content">
          <span class="eyebrow">${escapeHtml(p.brand)} · ${escapeHtml(p.category)}</span>
          <h2>${escapeHtml(p.name)}</h2>
          <div class="rating"><b>★</b> ${p.rating} · ${p.reviews} happy reviews · <span class="stock-pill">In stock (${p.stock || 25})</span></div>
          <div class="detail-price">
            ${currency(p.price)}
            ${p.oldPrice > p.price ? `<s>${currency(p.oldPrice)}</s> <span class="save-badge">${discountPct}% OFF</span>` : ''}
          </div>
          <p>${escapeHtml(p.description || `${p.color}. A lovely everyday pick from ${p.brand}, chosen for the Buyzen feel-good edit.`)}</p>
          <p class="detail-perk">✓ Free delivery on orders above ₹1,499 · Easy demo checkout</p>

          <div class="detail-qty-row">
            <span>Quantity</span>
            <div class="qty-controls">
              <button type="button" id="detailQtyMinus">−</button>
              <span id="detailQtyVal">${qty}</span>
              <button type="button" id="detailQtyPlus">+</button>
            </div>
          </div>

          <div class="detail-actions">
            <button type="button" class="btn-primary" id="detailAddBag">Add to bag · ${currency(p.price * qty)} →</button>
            <button type="button" class="outline-btn" id="detailWishBtn">${isWished ? '♥ Saved' : '♡ Save'}</button>
          </div>
        </div>
      </div>
    `);

    document.getElementById('detailQtyMinus').addEventListener('click', () => {
      if (qty > 1) {
        qty -= 1;
        render();
      }
    });
    document.getElementById('detailQtyPlus').addEventListener('click', () => {
      if (qty < 10) {
        qty += 1;
        render();
      }
    });
    document.getElementById('detailAddBag').addEventListener('click', async () => {
      await addToCart(p.id, qty);
      toast(`${qty} × ${p.name.slice(0, 26)}… added to bag ♡`, 'success');
      closeModal();
    });
    document.getElementById('detailWishBtn').addEventListener('click', async () => {
      const added = await toggleWishlist(p.id);
      toast(added ? 'Saved to wishlist ♡' : 'Removed from wishlist');
      render();
    });
  }

  render();
}
