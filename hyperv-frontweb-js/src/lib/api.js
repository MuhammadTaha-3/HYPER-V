// Talks to the hyperv-server backend.
//
// In dev, requests go to the relative "/api/..." path, which vite.config.js
// proxies to the backend (see server.proxy) — no CORS headaches.
// For a production build, set VITE_API_URL to the deployed backend's origin
// (e.g. https://api.hyperv-energy.com) and it'll be used instead.
// In dev we always use relative URLs so the Vite proxy handles them, even if
// VITE_API_URL happens to be set (calling it directly would hit CORS).
const API_BASE = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_URL?.replace(/\/+$/, "") ?? "");

async function request(path, options = {}) {
  if (!API_BASE && import.meta.env.PROD) {
    throw new Error("Backend URL is not configured. Set VITE_API_URL in Vercel and redeploy.");
  }

  const { headers, ...rest } = options;

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...headers },
      ...rest,
    });
  } catch {
    // fetch only throws when the server can't be reached at all (backend down,
    // wrong URL, blocked by CORS, offline...).
    throw new Error(
      "Can't reach the server. Make sure the backend is running and try again."
    );
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (!data?.error && [502, 503, 504].includes(res.status)) {
      throw new Error(
        "The backend server is down or unreachable (" + res.status + "). Check that it is running and VITE_API_URL is correct."
      );
    }
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }

  return data;
}

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

export function fetchProducts() {
  return request("/api/products");
}

export function submitCheckout({ items, customer }) {
  return request("/api/checkout", {
    method: "POST",
    body: JSON.stringify({ items, customer }),
  });
}

export function submitContact({ name, email, message }) {
  return request("/api/contact", {
    method: "POST",
    body: JSON.stringify({ name, email, message }),
  });
}

export function trackOrder(orderNumber) {
  return request(`/api/checkout/${encodeURIComponent(orderNumber)}`);
}

// --- Admin ---------------------------------------------------------------

export function adminLogin(password) {
  return request("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function adminLogout(token) {
  return request("/api/admin/logout", {
    method: "POST",
    headers: authHeaders(token),
  });
}

export function fetchAdminOrders(token) {
  return request("/api/admin/orders", { headers: authHeaders(token) });
}

export function updateOrderStatus(token, orderNumber, status) {
  return request(`/api/admin/orders/${orderNumber}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
}

export function fetchAdminProducts(token) {
  return request("/api/admin/products", { headers: authHeaders(token) });
}

export function updateProductStock(token, id, stock) {
  return request(`/api/admin/products/${id}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify({ stock }),
  });
}
