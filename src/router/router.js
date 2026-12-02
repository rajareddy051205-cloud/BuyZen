import { state } from '../services/store.js';
import { renderCatalog } from '../components/catalog.js';
import { renderCheckoutView } from '../components/checkoutView.js';
import { renderThankYouView } from '../components/thankYouView.js';
import { renderAccountView } from '../components/accountView.js';
import { openAdminModal } from '../components/adminModal.js';
import { $ } from '../utils/format.js';

const STOREFRONT_ROUTES = new Set(['home', 'catalog', 'products', 'wishlist']);

export function navigate(route, options = {}) {
  const clean = String(route || 'home').replace(/^#/, '');
  state.route = clean === 'products' ? 'catalog' : clean;

  if (window.location.hash !== `#${clean}` && !options.silent) {
    window.location.hash = clean;
  }

  applyRouteView();
}

export function applyRouteView() {
  const route = state.route || 'home';
  const storefront = $('#storefrontSections');
  const checkoutView = $('#checkoutView');
  const thankYouView = $('#thankYouView');
  const accountView = $('#accountView');

  const isStorefront = STOREFRONT_ROUTES.has(route) || route === '';

  if (storefront) storefront.hidden = !isStorefront;
  if (checkoutView) checkoutView.hidden = route !== 'checkout';
  if (thankYouView) thankYouView.hidden = route !== 'thank-you';
  if (accountView) accountView.hidden = route !== 'account';

  if (isStorefront) {
    renderCatalog();
    if (route === 'wishlist' || route === 'catalog') {
      setTimeout(() => {
        $('#products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    } else if (route === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  } else if (route === 'checkout') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderCheckoutView();
  } else if (route === 'thank-you') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderThankYouView();
  } else if (route === 'account') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderAccountView();
  } else if (route === 'admin') {
    if (storefront) storefront.hidden = false;
    renderCatalog();
    openAdminModal();
  }
}

export function initRouter() {
  const handleHash = () => {
    const hash = window.location.hash.replace(/^#/, '') || 'home';
    if (hash === 'admin') {
      state.route = 'home';
      applyRouteView();
      openAdminModal();
      return;
    }
    navigate(hash, { silent: true });
  };

  window.addEventListener('hashchange', handleHash);
  handleHash();
}
