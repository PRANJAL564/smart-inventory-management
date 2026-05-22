/* =============================================
   SmartFlow - app.js
   Core JS: API, Auth, Dashboard
   ============================================= */

/* ─────────────────────────────────────────────
   IMPORTANT: Backend routes
   POST  /api/user/register
   POST  /api/user/login
   GET   /api/products        (auth required)
   POST  /api/products        (auth + admin role)
   Server port: 3000
   JWT payload: { id, role, iat, exp }
   ───────────────────────────────────────────── */

const API_BASE = 'http://localhost:3000/api';

/* ── Storage Helpers ─────────────────────────── */

function getToken() {
  return localStorage.getItem('sf_token') || null;
}

function setToken(token) {
  localStorage.setItem('sf_token', token);
}

function removeToken() {
  localStorage.removeItem('sf_token');
  localStorage.removeItem('sf_user');
}

function saveUser(user) {
  localStorage.setItem('sf_user', JSON.stringify(user));
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('sf_user')) || null;
  } catch {
    return null;
  }
}

/* ── JWT Decoder ─────────────────────────────── */

/**
 * Decode JWT payload (base64url → JSON).
 * No signature verification — frontend only needs the claims.
 * Backend signs: { id, role }
 */
function decodeJWT(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonStr = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/* ── UI Helpers ──────────────────────────────── */

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.className = `alert alert-${type} show`;
}

function hideAlert(id) {
  const el = document.getElementById(id);
  if (el) el.className = 'alert';
}

function setLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  const spinner = btn.querySelector('.spinner');
  if (loading) {
    if (!spinner) {
      const s = document.createElement('span');
      s.className = 'spinner';
      btn.prepend(s);
    }
  } else {
    if (spinner) spinner.remove();
  }
}

/* ── Reusable API Function ───────────────────── */

/**
 * api(path, { method, body, auth })
 * - Prepends API_BASE to path
 * - Sets Content-Type: application/json
 * - Attaches Authorization: Bearer <token> when auth=true
 * - Parses JSON response
 * - Throws with the server's error message on non-2xx
 */
async function api(path, { method = 'GET', body = null, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (auth) {
    const token = getToken();
    if (!token) {
      redirectToLogin();
      throw new Error('Not authenticated');
    }
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = { method, headers };
  if (body) config.body = JSON.stringify(body);

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, config);
  } catch (networkErr) {
    throw new Error('Cannot reach the server. Make sure the backend is running on port 3000.');
  }

  // Try to parse JSON; fall back to empty object
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Backend uses { msg: "..." } for errors
    throw new Error(data.msg || data.message || data.error || `Request failed (${res.status})`);
  }

  return data;
}

/* ── Redirects ───────────────────────────────── */

function redirectToLogin() {
  const current = window.location.pathname;
  if (!current.includes('login.html')) {
    window.location.href = 'login.html';
  }
}

function redirectToDashboard() {
  window.location.href = 'dashboard.html';
}

/* ── Auth Guard ──────────────────────────────── */

function requireAuth() {
  const token = getToken();
  if (!token) {
    redirectToLogin();
    return false;
  }

  const payload = decodeJWT(token);
  if (!payload) {
    removeToken();
    redirectToLogin();
    return false;
  }

  // Check token expiry (exp is in seconds)
  if (payload.exp && Date.now() / 1000 > payload.exp) {
    removeToken();
    redirectToLogin();
    return false;
  }

  return true;
}

/* ══════════════════════════════════════════════
   LOGIN PAGE
   POST /api/user/login
   Response: { token }
   JWT payload: { id, role, iat, exp }
   Name is stored from the login form's email
   as fallback (backend doesn't return name).
══════════════════════════════════════════════ */

async function initLogin() {
  // Already logged in → go to dashboard
  if (getToken()) {
    redirectToDashboard();
    return;
  }

  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('login-alert');

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      showAlert('login-alert', 'Please fill in all fields.');
      return;
    }

    setLoading('btn-login', true);

    try {
      // Backend: POST /api/user/login → { token }
      const data = await api('/user/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      });

      const token = data.token;
      if (!token) throw new Error('Invalid response from server.');

      // Decode JWT to get role and id
      const payload = decodeJWT(token);

      setToken(token);
      // Backend JWT does NOT include name — store email as display name
      // If the user registered, we may have stored name in sf_register_name
      const savedName = localStorage.getItem('sf_register_name') || email;
      saveUser({
        id: payload?.id || null,
        role: payload?.role || 'staff',
        email: email,
        name: savedName,
      });

      redirectToDashboard();
    } catch (err) {
      showAlert('login-alert', err.message);
    } finally {
      setLoading('btn-login', false);
    }
  });
}

/* ══════════════════════════════════════════════
   REGISTER PAGE
   POST /api/user/register
   Body: { name, email, password, role }
   Response: { message: "User Registered" }
══════════════════════════════════════════════ */

async function initRegister() {
  if (getToken()) {
    redirectToDashboard();
    return;
  }

  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('register-alert');

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;

    if (!name || !email || !password || !role) {
      showAlert('register-alert', 'Please fill in all fields.');
      return;
    }

    if (password.length < 6) {
      showAlert('register-alert', 'Password must be at least 6 characters.');
      return;
    }

    setLoading('btn-register', true);

    try {
      // Backend: POST /api/user/register → { message: "User Registered" }
      await api('/user/register', {
        method: 'POST',
        body: { name, email, password, role },
        auth: false,
      });

      // Store name so login page can use it as display name
      localStorage.setItem('sf_register_name', name);

      showAlert('register-alert', 'Account created! Redirecting to login…', 'success');
      setTimeout(() => { window.location.href = 'login.html'; }, 1500);
    } catch (err) {
      showAlert('register-alert', err.message);
    } finally {
      setLoading('btn-register', false);
    }
  });
}

/* ══════════════════════════════════════════════
   DASHBOARD PAGE
   GET  /api/products → array of product rows
   POST /api/products → { message: "Product added" }
   Product row: { id, name, category, price, quantity, reorder_level }
   Admin role required for POST.
══════════════════════════════════════════════ */

let allProducts = [];

async function initDashboard() {
  if (!requireAuth()) return;

  const user = getUser();
  const role = user?.role || 'staff';

  // Populate user info in sidebar & topbar
  populateUserUI(user);

  // Show "Add Product" section only for admin role
  const addSection = document.getElementById('add-product-section');
  if (addSection && role !== 'admin') {
    addSection.classList.add('hidden');
  }

  // Topbar logout button
  document.getElementById('btn-logout')?.addEventListener('click', () => {
    removeToken();
    redirectToLogin();
  });

  // Mobile sidebar toggle
  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    document.querySelector('.sidebar')?.classList.toggle('open');
  });

  // Search filter (client-side)
  document.getElementById('search-input')?.addEventListener('input', filterTable);

  // Add product form (admin only)
  if (role === 'admin') {
    const form = document.getElementById('add-product-form');
    form?.addEventListener('submit', handleAddProduct);

    document.getElementById('btn-cancel-edit')?.addEventListener('click', resetProductForm);
    document.getElementById('btn-reset-product')?.addEventListener('click', resetProductForm);

    // Show actions column header for admin
    const actionHeaders = document.querySelectorAll('.admin-only');
    actionHeaders.forEach(el => el.classList.remove('hidden'));
  }

  // Initial product load
  await loadProducts();
}

/* ── Populate user name / role in UI ─────────── */

function populateUserUI(user) {
  if (!user) return;

  const displayName = user.name || user.email || 'User';
  const initial = displayName[0].toUpperCase();

  // Sidebar
  setText('sidebar-user-name', displayName);
  setText('sidebar-user-role', user.role || 'staff');
  setText('sidebar-avatar', initial);

  // Topbar
  setText('topbar-user-name', displayName);
  setText('topbar-avatar', initial);
}

/* ── Load products from GET /api/products ────── */

async function loadProducts() {
  const tbody = document.getElementById('products-tbody');
  const loading = document.getElementById('table-loading');
  const empty = document.getElementById('table-empty');

  if (loading) loading.style.display = 'block';
  if (empty) empty.style.display = 'none';
  if (tbody) tbody.innerHTML = '';

  try {
    // Backend returns a plain array of product objects
    const data = await api('/products');
    allProducts = Array.isArray(data) ? data : [];

    updateStats(allProducts);
    renderTable(allProducts);
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty" style="color:var(--danger)">
        Error: ${escHtml(err.message)}
      </td></tr>`;
    }
  } finally {
    if (loading) loading.style.display = 'none';
  }
}

/* ── Render product rows ─────────────────────── */

function renderTable(products) {
  const tbody = document.getElementById('products-tbody');
  const empty = document.getElementById('table-empty');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!products.length) {
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  const user = getUser();
  const isAdmin = user?.role === 'admin';

  products.forEach((p, i) => {
    const qty = Number(p.quantity ?? 0);
    const qtyBadge = getQtyBadge(qty);
    const row = document.createElement('tr');

    let actionsHtml = '';
    if (isAdmin) {
      actionsHtml = `
        <td class="admin-only">
          <div class="table-actions">
            <button class="btn-icon" onclick="handleEditClick(${p.id})" title="Edit product">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </button>
            <button class="btn-icon text-danger" onclick="handleDeleteClick(${p.id})" title="Delete product">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </td>
      `;
    }

    row.innerHTML = `
      <td>${i + 1}</td>
      <td><strong>${escHtml(p.name || '—')}</strong></td>
      <td>${escHtml(p.category || '—')}</td>
      <td>$${Number(p.price || 0).toFixed(2)}</td>
      <td><span class="badge ${qtyBadge}">${qty}</span></td>
      <td class="text-muted text-sm">${escHtml(String(p.reorder_level ?? '—'))}</td>
      ${actionsHtml}
    `;
    tbody.appendChild(row);
  });
}

function getQtyBadge(qty) {
  if (qty === 0) return 'badge-red';
  if (qty <= 5) return 'badge-amber';
  return 'badge-green';
}

/* ── Client-side search filter ───────────────── */

function filterTable() {
  const q = (document.getElementById('search-input')?.value || '').toLowerCase();
  const filtered = allProducts.filter(p =>
    (p.name || '').toLowerCase().includes(q) ||
    (p.category || '').toLowerCase().includes(q)
  );
  renderTable(filtered);
}

/* ── Stats cards ─────────────────────────────── */

function updateStats(products) {
  const total = products.length;
  const inStock = products.filter(p => Number(p.quantity ?? 0) > 5).length;
  const low = products.filter(p => { const q = Number(p.quantity ?? 0); return q > 0 && q <= 5; }).length;
  const outStock = products.filter(p => Number(p.quantity ?? 0) === 0).length;

  setText('stat-total', total);
  setText('stat-instock', inStock);
  setText('stat-low', low);
  setText('stat-out', outStock);
}

/* ── Add product POST /api/products ──────────── */

async function handleAddProduct(e) {
  e.preventDefault();
  hideAlert('product-alert');

  const id = document.getElementById('p-id').value;
  const name = document.getElementById('p-name').value.trim();
  const category = document.getElementById('p-category').value.trim();
  const price = parseFloat(document.getElementById('p-price').value);
  const quantity = parseInt(document.getElementById('p-quantity').value, 10);
  const reorder_level = parseInt(document.getElementById('p-reorder').value || '0', 10);

  if (!name || !category || isNaN(price) || isNaN(quantity)) {
    showAlert('product-alert', 'Please fill in all required fields.');
    return;
  }

  if (price < 0 || quantity < 0) {
    showAlert('product-alert', 'Price and quantity must be non-negative.');
    return;
  }

  setLoading('btn-add-product', true);

  try {
    const isEdit = !!id;
    const method = isEdit ? 'PUT' : 'POST';
    const path = isEdit ? `/products/${id}` : '/products';

    await api(path, {
      method,
      body: { name, category, price, quantity, reorder_level: isNaN(reorder_level) ? 0 : reorder_level },
    });

    showAlert('product-alert', isEdit ? 'Product updated successfully!' : 'Product added successfully!', 'success');
    resetProductForm();
    await loadProducts(); // Refresh table
  } catch (err) {
    showAlert('product-alert', err.message);
  } finally {
    setLoading('btn-add-product', false);
  }
}

/* ── Edit product click handler ──────────────── */

function handleEditClick(productId) {
  const p = allProducts.find(item => item.id === productId);
  if (!p) return;

  // Scroll to form
  document.getElementById('add-product-section')?.scrollIntoView({ behavior: 'smooth' });

  // Fill form
  document.getElementById('p-id').value = p.id;
  document.getElementById('p-name').value = p.name;
  document.getElementById('p-category').value = p.category;
  document.getElementById('p-price').value = p.price;
  document.getElementById('p-quantity').value = p.quantity;
  document.getElementById('p-reorder').value = p.reorder_level;

  // Change UI state
  setText('form-title', 'Edit Product');
  setText('btn-add-product', 'Update Product');
  document.getElementById('btn-cancel-edit')?.classList.remove('hidden');
  document.getElementById('btn-reset-product')?.classList.add('hidden');
}

/* ── Delete product click handler ────────────── */

async function handleDeleteClick(productId) {
  if (!confirm('Are you sure you want to delete this product?')) return;

  try {
    await api(`/products/${productId}`, { method: 'DELETE' });
    await loadProducts();
  } catch (err) {
    alert('Failed to delete product: ' + err.message);
  }
}

/* ── Reset form to "Add" state ───────────────── */

function resetProductForm() {
  const form = document.getElementById('add-product-form');
  if (form) form.reset();

  document.getElementById('p-id').value = '';
  setText('form-title', 'Add New Product');
  setText('btn-add-product', 'Add Product');
  document.getElementById('btn-cancel-edit')?.classList.add('hidden');
  document.getElementById('btn-reset-product')?.classList.remove('hidden');
  hideAlert('product-alert');
}

/* ── Misc Helpers ────────────────────────────── */

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ── Page Init Router ────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'login') initLogin();
  if (page === 'register') initRegister();
  if (page === 'dashboard') initDashboard();
});