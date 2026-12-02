import { openModal, closeModal } from './modal.js';
import { state, saveProductAdmin, deleteProductAdmin, updateOrderStatus } from '../services/store.js';
import { categories } from '../data/catalog.js';
import { currency, escapeHtml, formatDate, toast } from '../utils/format.js';

let adminTab = 'products';
let adminSearch = '';

export function openAdminModal() {
  const revenue = state.orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const filteredProducts = state.products.filter((p) => {
    if (!adminSearch) return true;
    return `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(adminSearch.toLowerCase());
  });

  openModal(`
    <button class="modal-close" data-modal-close aria-label="Close">×</button>
    <div class="modal-content admin-modal">
      <span class="eyebrow">BUYZEN BACK OFFICE · ADMIN DEMO</span>
      <h2>Store & Catalog Management</h2>
      <p>Add, edit, or remove products and track demo orders in real time.</p>

      <div class="admin-stat-grid">
        <div class="admin-stat"><small>Products</small><b>${state.products.length}</b></div>
        <div class="admin-stat"><small>Orders</small><b>${state.orders.length}</b></div>
        <div class="admin-stat"><small>Revenue</small><b>${currency(revenue)}</b></div>
      </div>

      <div class="auth-tabs">
        <button type="button" class="auth-tab ${adminTab === 'products' ? 'active' : ''}" data-admin-tab="products">Products (${state.products.length})</button>
        <button type="button" class="auth-tab ${adminTab === 'orders' ? 'active' : ''}" data-admin-tab="orders">Orders (${state.orders.length})</button>
      </div>

      ${adminTab === 'products' ? `
        <div class="admin-toolbar">
          <input id="adminSearchInput" placeholder="Search products…" value="${escapeHtml(adminSearch)}">
          <button type="button" class="btn-primary" id="adminAddProductBtn">＋ Add Product</button>
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${filteredProducts.slice(0, 12).map((p) => `
                <tr>
                  <td><b>${escapeHtml(p.brand)}</b> · ${escapeHtml(p.name.slice(0, 26))}</td>
                  <td>${escapeHtml(p.category)}</td>
                  <td>${currency(p.price)}</td>
                  <td class="admin-row-actions">
                    <button type="button" data-admin-edit="${p.id}">Edit</button>
                    <button type="button" class="danger-link" data-admin-del="${p.id}">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="admin-table-wrap">
          ${state.orders.length ? `
            <table class="admin-table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                ${state.orders.map((o) => `
                  <tr>
                    <td><b>${escapeHtml(o.id)}</b><br><small>${formatDate(o.date)}</small></td>
                    <td>${escapeHtml(o.shipping?.fullName || 'Shopper')}</td>
                    <td>${currency(o.total)}</td>
                    <td>
                      <select data-order-status="${escapeHtml(o.id)}">
                        ${['Confirmed', 'Packed', 'Shipped', 'Delivered'].map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : '<p class="muted-center">No orders placed yet.</p>'}
        </div>
      `}
    </div>
  `);

  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminTab = btn.dataset.adminTab;
      openAdminModal();
    });
  });

  document.getElementById('adminSearchInput')?.addEventListener('input', (e) => {
    adminSearch = e.target.value;
    openAdminModal();
    const inp = document.getElementById('adminSearchInput');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(adminSearch.length, adminSearch.length);
    }
  });

  document.getElementById('adminAddProductBtn')?.addEventListener('click', () => openEditProductForm(null));

  document.querySelectorAll('[data-admin-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openEditProductForm(Number(btn.dataset.adminEdit)));
  });

  document.querySelectorAll('[data-admin-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteProductAdmin(Number(btn.dataset.adminDel));
      toast('Product removed');
      openAdminModal();
    });
  });

  document.querySelectorAll('[data-order-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      updateOrderStatus(sel.dataset.orderStatus, sel.value);
      toast(`Order ${sel.dataset.orderStatus} marked ${sel.value}`, 'success');
    });
  });
}

function openEditProductForm(productId) {
  const p = productId ? state.products.find((item) => item.id === productId) : null;
  openModal(`
    <button class="modal-close" data-modal-close aria-label="Close">×</button>
    <div class="modal-content">
      <span class="eyebrow">PRODUCT MANAGEMENT · ADMIN</span>
      <h2>${p ? 'Edit Product' : 'Add New Product'}</h2>
      <form id="adminProductForm">
        <div class="form-grid">
          <div class="form-field">
            <label>Brand *</label>
            <input name="brand" required value="${escapeHtml(p?.brand || 'BUYZEN FINDS')}">
          </div>
          <div class="form-field">
            <label>Category *</label>
            <select name="category">
              ${categories.map((c) => `<option value="${escapeHtml(c.name)}" ${p?.category === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field full">
            <label>Product name *</label>
            <input name="name" required value="${escapeHtml(p?.name || '')}" placeholder="e.g. Minimalist Wireless Desk Lamp">
          </div>
          <div class="form-field">
            <label>Price (₹) *</label>
            <input name="price" type="number" min="1" required value="${p?.price || 999}">
          </div>
          <div class="form-field">
            <label>Compare at price (₹) *</label>
            <input name="oldPrice" type="number" min="1" required value="${p?.oldPrice || 1299}">
          </div>
          <div class="form-field full">
            <label>Image URL (optional)</label>
            <input name="img" value="${escapeHtml(p?.img || '')}" placeholder="https://images.unsplash.com/...">
          </div>
        </div>
        <div class="detail-actions">
          <button type="button" class="outline-btn" id="cancelProdEdit">← Back</button>
          <button type="submit" class="btn-primary">Save Product →</button>
        </div>
      </form>
    </div>
  `);

  document.getElementById('cancelProdEdit')?.addEventListener('click', () => openAdminModal());
  document.getElementById('adminProductForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      await saveProductAdmin(
        {
          ...(p || {}),
          id: p?.id,
          brand: fd.brand,
          name: fd.name,
          category: fd.category,
          price: Number(fd.price),
          oldPrice: Number(fd.oldPrice),
          img: fd.img || p?.img
        },
        Boolean(p)
      );
      toast('Product saved ✓', 'success');
      openAdminModal();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}
