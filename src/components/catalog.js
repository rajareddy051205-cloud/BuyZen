import { categories } from '../data/catalog.js';
import { state } from '../services/store.js';
import { $, $$, currency, escapeHtml } from '../utils/format.js';

export function renderCategoryCards() {
  const container = $('#categoryCards');
  if (!container) return;

  container.innerHTML = categories
    .map((c) => {
      const count = state.products.filter((p) => p.category === c.name).length;
      return `
        <button class="category-card" data-category="${escapeHtml(c.name)}" aria-label="Shop ${escapeHtml(c.label)}">
          <img src="${escapeHtml(c.img)}" alt="${escapeHtml(c.label)}" loading="lazy">
          <b>${escapeHtml(c.label)}</b>
          <small>${escapeHtml(c.sub)} · ${count} picks</small>
        </button>
      `;
    })
    .join('');
}

export function getFilteredProducts() {
  let list = [...state.products];

  if (state.route === 'wishlist') {
    list = list.filter((p) => state.wishlist.includes(p.id));
  }
  if (state.category !== 'All') {
    list = list.filter((p) => p.category === state.category);
  }
  if (state.filter === 'new') {
    list = list.filter((p) => p.isNew);
  } else if (state.filter === 'deal') {
    list = list.filter((p) => p.deal);
  }
  if (state.query) {
    const q = state.query.toLowerCase();
    list = list.filter((p) => `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q));
  }
  if (state.sort === 'price-low') list.sort((a, b) => a.price - b.price);
  if (state.sort === 'price-high') list.sort((a, b) => b.price - a.price);
  if (state.sort === 'rating') list.sort((a, b) => b.rating - a.rating);

  return list;
}

export function renderCatalog() {
  const grid = $('#productGrid');
  const titleEl = $('#productTitle');
  const countEl = $('#resultCount');
  if (!grid || !titleEl || !countEl) return;

  const list = getFilteredProducts();
  countEl.textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;

  if (state.route === 'wishlist') {
    titleEl.innerHTML = 'Your lovely little wishlist <span class="heading-spark">♡</span>';
  } else if (state.category === 'All') {
    titleEl.innerHTML = 'The feel-good edit <span class="heading-spark">✳</span>';
  } else {
    const catObj = categories.find((c) => c.name === state.category);
    titleEl.innerHTML = `${escapeHtml(catObj?.label || state.category)} picks <span class="heading-spark">✳</span>`;
  }

  $$('.category-nav [data-category]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.category === state.category && state.route !== 'wishlist');
  });

  if (!list.length) {
    grid.innerHTML = state.route === 'wishlist'
      ? `<div class="no-results">
           <b>Your wishlist is empty ♡</b>
           Tap the heart icon on any product to save it here for later.
           <div style="margin-top:14px"><button class="btn-primary" data-nav="home">Explore all picks →</button></div>
         </div>`
      : `<div class="no-results">
           <b>Nothing here just yet ♡</b>
           Try a different search or explore all the picks.
           <div style="margin-top:14px"><button class="btn-primary" data-reset-filters>Reset filters →</button></div>
         </div>`;
    return;
  }

  grid.innerHTML = list
    .map((p) => {
      const wished = state.wishlist.includes(p.id);
      return `
        <article class="product-card" data-product="${p.id}">
          <div class="product-image">
            <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" loading="lazy">
            ${p.isNew ? '<span class="badge">JUST IN</span>' : p.deal ? '<span class="badge">A LITTLE LESS</span>' : ''}
            <button type="button" class="wish-button ${wished ? 'active' : ''}" data-wish="${p.id}" aria-label="Toggle wishlist">
              ${wished ? '♥' : '♡'}
            </button>
            <button type="button" class="quick-add" data-add="${p.id}">Quick add +</button>
          </div>
          <div class="product-info">
            <div class="product-brand">${escapeHtml(p.brand)}</div>
            <div class="product-name">${escapeHtml(p.name)}</div>
            <div class="product-meta">
              <div class="price">
                ${currency(p.price)}
                ${p.oldPrice > p.price ? `<span class="old-price">${currency(p.oldPrice)}</span>` : ''}
              </div>
              <div class="rating"><b>★</b> ${p.rating} <span>(${p.reviews})</span></div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}
