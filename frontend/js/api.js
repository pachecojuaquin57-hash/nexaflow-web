const API_BASE =
  window.location.port === '3000' && window.location.protocol.startsWith('http')
    ? '/api'
    : 'http://localhost:3000/api';

function getToken() {
  return localStorage.getItem('nexaflow_token');
}

function getUser() {
  try {
    const raw = localStorage.getItem('nexaflow_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setSession(token, user) {
  localStorage.setItem('nexaflow_token', token);
  localStorage.setItem('nexaflow_user', JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem('nexaflow_token');
  localStorage.removeItem('nexaflow_user');
}

function requireAuth() {
  const token = getToken();
  const user = getUser();
  if (!token || !user) {
    window.location.href = 'index.html';
    return null;
  }
  return user;
}

function formatCOP(valor) {
  return '$' + Number(valor || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && !endpoint.startsWith('/auth/login')) {
    clearSession();
    window.location.href = 'index.html';
    throw new Error(data.message || 'Sesión expirada.');
  }

  if (!response.ok) {
    throw new Error(data.message || `Error HTTP ${response.status}`);
  }

  return data;
}

function initHeaderSession() {
  const user = requireAuth();
  if (!user) return null;

  const logoutLink = document.querySelector('.salir');
  if (logoutLink) {
    const badge = document.createElement('span');
    badge.className = 'etiqueta';
    badge.style.marginRight = '0.75rem';
    badge.style.background = 'rgba(255,255,255,0.14)';
    badge.style.color = '#fff';
    badge.textContent = `${user.nombre.split(' ')[0]} • ${user.rol}`;
    logoutLink.parentNode.insertBefore(badge, logoutLink);

    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      clearSession();
      window.location.href = 'index.html';
    });
  }

  return user;
}

function showAlert(containerId, message, type = 'exito') {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.style.display = 'block';
  el.className = `etiqueta etiqueta-${type}`;
  el.style.padding = '0.75rem 1rem';
  el.style.marginBottom = '1rem';
  el.style.borderRadius = '8px';
  el.textContent = message;
}
