// const API_BASE = 'http://localhost:5000/api';
const API_BASE = 'https://mettur-meatbox-production.up.railway.app/api';
FRONTEND_URL=https://metturmeatbox.in

function getToken() {
  return localStorage.getItem('kc_token');
}

function setToken(token) {
  if (token) localStorage.setItem('kc_token', token);
}

function clearToken() {
  localStorage.removeItem('kc_token');
}

async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}
