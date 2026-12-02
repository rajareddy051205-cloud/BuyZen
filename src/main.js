import {
  state,
  subscribe,
  bootstrapCatalog,
  syncWithSupabaseUser,
  addToCart,
  toggleWishlist,
  getCartCount
} from './services/store.js';
import { initAuth } from './services/auth.js';
import { renderCategoryCards, renderCatalog } from './components/catalog.js';
import { openDrawer, closeDrawer, renderDrawer, bindDrawerDynamicEvents } from './components/drawer.js';
import { openAuthModal } from './components/authModal.js';
import { openProductModal } from './components/productModal.js';
import { openAdminModal } from './components/adminModal.js';
import { closeModal } from './components/modal.js';
import { initRouter, navigate, applyRouteView } from './router/router.js';
import { $, $$, escapeHtml, toast } from './utils/format.js';

function updateHeaderUI() {
  const cartEl = $('#cartCount');
  const wishEl = $('#wishCount');
  const accLabel = $('#accountLabel');
  const accIcon = $('#accountIcon');

  if (cartEl) cartEl.textContent = String(getCartCount());
  if (wishEl) wishEl.textContent = String(state.wishlist.length);

  if (accLabel && accIcon) {
    if (state.user) {
      const first = state.user.fullName.split(' ')[0];
      accLabel.textContent = first.slice(0, 10);
      accIcon.textContent = first.slice(0, 1).toUpperCase();
      accIcon.classList.add('is-logged-in');
    } else {
      accLabel.textContent = 'Sign in';
      accIcon.textContent = '♙';
      accIcon.classList.remove('is-logged-in');
    }
  }
}

function setCategory(cat) {
  state.category = cat;
  state.route = 'catalog';
  navigate('catalog', { silent: false });
  renderCatalog();
  $('#products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function bindGlobalEvents() {
  bindDrawerDynamicEvents();

  document.addEventListener('click', async (e) => {
    const target = e.target.closest('button, a, [data-product]');
    if (!target) return;

    if (target.dataset.nav) {
      e.preventDefault();
      $('#categoryNav')?.classList.remove('open');
      navigate(target.dataset.nav);
      return;
    }

    if (target.dataset.resetFilters !== undefined) {
      state.category = 'All';
      state.query = '';
      state.filter = 'all';
      state.sort = 'featured';
      if ($('#searchInput')) $('#searchInput').value = '';
      $$('.chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === 'all'));
      renderCatalog();
      return;
    }

    if (target.dataset.category) {
      setCategory(target.dataset.category);
      $('#categoryNav')?.classList.remove('open');
      return;
    }

    if (target.dataset.view === 'admin') {
      openAdminModal();
      $('#categoryNav')?.classList.remove('open');
      return;
    }

    if (target.dataset.view === 'account') {
      if (!state.user) {
        openAuthModal('signin');
      } else {
        openDrawer('account');
      }
      return;
    }

    if (target.dataset.view === 'wishlist') {
      openDrawer('wishlist');
      return;
    }

    if (target.dataset.view === 'cart') {
      openDrawer('cart');
      return;
    }

    if (target.dataset.add) {
      e.stopPropagation();
      await addToCart(Number(target.dataset.add), 1);
      toast('Added to your bag ♡', 'success');
      if (state.drawerView === 'cart') renderDrawer();
      return;
    }

    if (target.dataset.wish) {
      e.stopPropagation();
      const added = await toggleWishlist(Number(target.dataset.wish));
      toast(added ? 'Saved to wishlist ♡' : 'Removed from wishlist');
      if (state.route === 'wishlist' || state.route === 'home' || state.route === 'catalog') {
        renderCatalog();
      }
      if (state.drawerView === 'wishlist') renderDrawer();
      return;
    }

    if (target.dataset.close !== undefined) {
      closeDrawer();
      return;
    }

    if (target.dataset.modalClose !== undefined) {
      closeModal();
      return;
    }

    if (target.dataset.product) {
      openProductModal(Number(target.dataset.product));
    }
  });

  $('#filterChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    $$('.chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderCatalog();
  });

  $('#sortSelect')?.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderCatalog();
  });

  $('#searchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    state.query = ($('#searchInput')?.value || '').trim();
    state.category = 'All';
    navigate('catalog');
    renderCatalog();
    $('#products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#searchInput')?.addEventListener('input', (e) => {
    state.query = e.target.value.trim();
    if (state.route !== 'home' && state.route !== 'catalog' && state.route !== 'wishlist') {
      navigate('catalog');
    }
    renderCatalog();
  });

  $('#shopNow')?.addEventListener('click', () => {
    navigate('catalog');
    $('#products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('#closeDrawer')?.addEventListener('click', closeDrawer);
  $('#overlay')?.addEventListener('click', closeDrawer);
  $('#menuToggle')?.addEventListener('click', () => $('#categoryNav')?.classList.toggle('open'));

  $('#modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  $('#newsletterForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = e.target.querySelector('input')?.value || '';
    e.target.reset();
    toast(`Welcome to Buyzen notes, ${escapeHtml(email.split('@')[0] || 'friend')}! ♡`, 'success');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeDrawer();
    }
  });
}

async function init() {
  renderCategoryCards();
  renderCatalog();
  updateHeaderUI();
  bindGlobalEvents();
  initRouter();

  subscribe(() => {
    updateHeaderUI();
    renderCategoryCards();
    if (state.route === 'home' || state.route === 'catalog' || state.route === 'wishlist') {
      renderCatalog();
    } else if (state.route === 'account') {
      applyRouteView();
    }
  });

  await Promise.all([
    bootstrapCatalog(),
    initAuth(async (user) => {
      await syncWithSupabaseUser(user);
      updateHeaderUI();
    })
  ]);
}

init();
