import { initialProducts, promoCodes } from '../data/catalog.js';
import { getSupabaseClient } from '../config/supabase.js';
import {
  fetchProductsFromApi,
  fetchOrdersApi,
  createOrderApi,
  saveAdminProductApi
} from './api.js';

const STORAGE_KEYS = {
  cart: 'buyzen-cart',
  wishlist: 'buyzen-wishlist',
  orders: 'buyzen-orders',
  promo: 'buyzen-promo',
  customProducts: 'buyzen-custom-products',
  deletedProductIds: 'buyzen-deleted-products',
  savedAddress: 'buyzen-saved-address'
};

const listeners = new Set();

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function mergeCustomProducts(baseList) {
  const custom = loadJson(STORAGE_KEYS.customProducts, []);
  const deleted = new Set(loadJson(STORAGE_KEYS.deletedProductIds, []));
  const map = new Map();
  baseList.forEach((p) => {
    if (!deleted.has(p.id)) map.set(p.id, p);
  });
  custom.forEach((p) => {
    if (!deleted.has(p.id)) map.set(p.id, p);
  });
  return [...map.values()];
}

export const state = {
  route: 'home',
  category: 'All',
  query: '',
  filter: 'all',
  sort: 'featured',
  drawerView: null,
  user: null,
  products: mergeCustomProducts(initialProducts),
  cart: loadJson(STORAGE_KEYS.cart, {}),
  wishlist: loadJson(STORAGE_KEYS.wishlist, []),
  orders: loadJson(STORAGE_KEYS.orders, []),
  promoCode: loadJson(STORAGE_KEYS.promo, ''),
  savedAddress: loadJson(STORAGE_KEYS.savedAddress, null),
  lastOrder: loadJson(STORAGE_KEYS.orders, [])[0] || null
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach((fn) => fn(state));
}

export function persistLocal() {
  saveJson(STORAGE_KEYS.cart, state.cart);
  saveJson(STORAGE_KEYS.wishlist, state.wishlist);
  saveJson(STORAGE_KEYS.orders, state.orders);
  saveJson(STORAGE_KEYS.promo, state.promoCode);
  if (state.savedAddress) saveJson(STORAGE_KEYS.savedAddress, state.savedAddress);
  notify();
}

export async function bootstrapCatalog() {
  const apiProducts = await fetchProductsFromApi();
  if (apiProducts && apiProducts.length) {
    state.products = mergeCustomProducts(apiProducts);
    notify();
  }
}

export function getCartItems() {
  return Object.entries(state.cart)
    .map(([id, qty]) => {
      const product = state.products.find((p) => p.id === Number(id));
      if (!product || qty <= 0) return null;
      return { ...product, qty: Number(qty), lineTotal: product.price * Number(qty) };
    })
    .filter(Boolean);
}

export function getCartCount() {
  return Object.values(state.cart).reduce((sum, qty) => sum + Number(qty || 0), 0);
}

export function computeTotals() {
  const items = getCartItems();
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const promo = state.promoCode ? promoCodes[state.promoCode] : null;
  let discount = 0;
  let freeShipping = subtotal >= 1499;
  let activePromo = null;

  if (promo && subtotal >= (promo.minSubtotal || 0)) {
    activePromo = promo;
    if (promo.type === 'percent') discount = Math.round((subtotal * promo.value) / 100);
    else if (promo.type === 'flat') discount = Math.min(promo.value, subtotal);
    else if (promo.type === 'shipping') freeShipping = true;
  }

  const deliveryFee = subtotal === 0 ? 0 : freeShipping ? 0 : 79;
  const total = Math.max(0, subtotal - discount + deliveryFee);
  return {
    items,
    count: items.reduce((s, it) => s + it.qty, 0),
    subtotal,
    discount,
    deliveryFee,
    total,
    promo: activePromo
  };
}

export async function syncWithSupabaseUser(user) {
  state.user = user;
  if (!user || user.isDemo || !user.accessToken) {
    notify();
    return;
  }

  const supabase = await getSupabaseClient();
  if (!supabase) {
    notify();
    return;
  }

  try {
    // 1. Sync wishlist (merge guest + remote)
    const { data: remoteWish } = await supabase
      .from('wishlists')
      .select('product_id')
      .eq('user_id', user.id);

    const remoteWishIds = (remoteWish || []).map((r) => Number(r.product_id));
    const mergedWish = [...new Set([...state.wishlist, ...remoteWishIds])];
    const toInsertWish = mergedWish.filter((id) => !remoteWishIds.includes(id));

    if (toInsertWish.length) {
      await supabase.from('wishlists').upsert(
        toInsertWish.map((product_id) => ({ user_id: user.id, product_id })),
        { onConflict: 'user_id,product_id' }
      );
    }
    state.wishlist = mergedWish;

    // 2. Sync cart (merge guest + remote)
    const { data: remoteCart } = await supabase
      .from('cart_items')
      .select('product_id, quantity')
      .eq('user_id', user.id);

    const mergedCart = { ...state.cart };
    (remoteCart || []).forEach((row) => {
      const pid = Number(row.product_id);
      mergedCart[pid] = Math.max(mergedCart[pid] || 0, Number(row.quantity));
    });

    const cartRows = Object.entries(mergedCart)
      .filter(([, qty]) => Number(qty) > 0)
      .map(([pid, qty]) => ({ user_id: user.id, product_id: Number(pid), quantity: Number(qty) }));

    if (cartRows.length) {
      await supabase.from('cart_items').upsert(cartRows, { onConflict: 'user_id,product_id' });
    }
    state.cart = mergedCart;

    // 3. Load profile saved address
    const { data: profile } = await supabase
      .from('profiles')
      .select('default_address, full_name, phone')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.default_address && Object.keys(profile.default_address).length) {
      state.savedAddress = profile.default_address;
    }

    // 4. Load order history from /api/orders
    const remoteOrders = await fetchOrdersApi(user.accessToken);
    if (remoteOrders.length) {
      const existingIds = new Set(remoteOrders.map((o) => o.id));
      const localOnly = state.orders.filter((o) => !existingIds.has(o.id));
      state.orders = [...remoteOrders, ...localOnly];
    }
  } catch (err) {
    console.warn('Supabase user sync warning:', err);
  }

  persistLocal();
}

export async function addToCart(productId, qty = 1) {
  const id = Number(productId);
  const nextQty = (state.cart[id] || 0) + Number(qty);
  state.cart[id] = nextQty;
  persistLocal();

  if (state.user && !state.user.isDemo) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.from('cart_items').upsert(
        { user_id: state.user.id, product_id: id, quantity: nextQty, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,product_id' }
      );
    }
  }
}

export async function updateCartQty(productId, delta) {
  const id = Number(productId);
  const nextQty = (state.cart[id] || 0) + Number(delta);
  if (nextQty <= 0) {
    delete state.cart[id];
  } else {
    state.cart[id] = nextQty;
  }
  persistLocal();

  if (state.user && !state.user.isDemo) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      if (nextQty <= 0) {
        await supabase.from('cart_items').delete().eq('user_id', state.user.id).eq('product_id', id);
      } else {
        await supabase.from('cart_items').upsert(
          { user_id: state.user.id, product_id: id, quantity: nextQty, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,product_id' }
        );
      }
    }
  }
}

export async function clearCart() {
  state.cart = {};
  state.promoCode = '';
  persistLocal();

  if (state.user && !state.user.isDemo) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase.from('cart_items').delete().eq('user_id', state.user.id);
    }
  }
}

export async function toggleWishlist(productId) {
  const id = Number(productId);
  const exists = state.wishlist.includes(id);
  state.wishlist = exists ? state.wishlist.filter((x) => x !== id) : [...state.wishlist, id];
  persistLocal();

  if (state.user && !state.user.isDemo) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      if (exists) {
        await supabase.from('wishlists').delete().eq('user_id', state.user.id).eq('product_id', id);
      } else {
        await supabase.from('wishlists').upsert(
          { user_id: state.user.id, product_id: id },
          { onConflict: 'user_id,product_id' }
        );
      }
    }
  }
  return !exists;
}

export function setPromoCode(code) {
  state.promoCode = code ? String(code).trim().toUpperCase() : '';
  persistLocal();
}

export async function submitOrder(checkoutPayload) {
  const totals = computeTotals();
  const payload = {
    ...checkoutPayload,
    userId: state.user && !state.user.isDemo ? state.user.id : null,
    items: totals.items,
    promoCode: state.promoCode || null,
    totals
  };

  const res = await createOrderApi(payload, state.user?.accessToken || null);
  const createdOrder = res.order;

  state.orders.unshift(createdOrder);
  state.lastOrder = createdOrder;
  state.savedAddress = checkoutPayload.shipping;

  if (state.user && !state.user.isDemo) {
    const supabase = await getSupabaseClient();
    if (supabase) {
      await supabase
        .from('profiles')
        .update({ default_address: checkoutPayload.shipping, updated_at: new Date().toISOString() })
        .eq('id', state.user.id);
    }
  }

  await clearCart();
  persistLocal();
  return createdOrder;
}

export async function saveProductAdmin(productData, isUpdate) {
  const res = await saveAdminProductApi(productData, isUpdate);
  const saved = res.product;

  if (isUpdate) {
    state.products = state.products.map((p) => (p.id === saved.id ? saved : p));
  } else {
    state.products = [saved, ...state.products];
  }

  const custom = loadJson(STORAGE_KEYS.customProducts, []);
  const filtered = custom.filter((p) => p.id !== saved.id);
  filtered.unshift(saved);
  saveJson(STORAGE_KEYS.customProducts, filtered);

  notify();
  return saved;
}

export function deleteProductAdmin(productId) {
  const id = Number(productId);
  state.products = state.products.filter((p) => p.id !== id);
  const deleted = loadJson(STORAGE_KEYS.deletedProductIds, []);
  if (!deleted.includes(id)) {
    deleted.push(id);
    saveJson(STORAGE_KEYS.deletedProductIds, deleted);
  }
  const custom = loadJson(STORAGE_KEYS.customProducts, []).filter((p) => p.id !== id);
  saveJson(STORAGE_KEYS.customProducts, custom);
  notify();
}

export function updateOrderStatus(orderId, status) {
  state.orders = state.orders.map((o) => (o.id === orderId ? { ...o, status } : o));
  if (state.lastOrder?.id === orderId) {
    state.lastOrder = { ...state.lastOrder, status };
  }
  persistLocal();
}
