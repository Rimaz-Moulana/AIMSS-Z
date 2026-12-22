const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

const ACCESS_KEY = 'aimss_access_token';
const REFRESH_KEY = 'aimss_refresh_token';
const DEVICE_KEY = 'aimss_device_id';

export function getApiBase() {
  return API_BASE;
}

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export function getDeviceId() {
  if (typeof window === 'undefined') return 'ssr-device';
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = (crypto?.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function getTokens() {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setTokens(accessToken, refreshToken) {
  if (typeof window === 'undefined') return;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function tryRefresh() {
  const { refreshToken } = getTokens();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const data = await res.json();
    setTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

export async function apiRequest(path, options = {}) {
  const { accessToken } = getTokens();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  if (accessToken && !options.skipAuth) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && !options.skipAuth && !options._retried) {
    const newAccess = await tryRefresh();
    if (newAccess) {
      headers.Authorization = `Bearer ${newAccess}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers, _retried: true });
    }
  }

  if (!res.ok) {
    let errPayload = { detail: `Request failed with status ${res.status}` };
    try {
      errPayload = await res.json();
    } catch {
      // ignore
    }
    const err = new Error(errPayload.detail || errPayload.title || 'Request failed');
    err.status = res.status;
    err.payload = errPayload;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

export const apiGet = (path, opts) => apiRequest(path, { ...opts, method: 'GET' });
export const apiPost = (path, body, opts) =>
  apiRequest(path, { ...opts, method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) });
export const apiPut = (path, body, opts) =>
  apiRequest(path, { ...opts, method: 'PUT', body: JSON.stringify(body) });
export const apiPatch = (path, body, opts) =>
  apiRequest(path, { ...opts, method: 'PATCH', body: JSON.stringify(body) });
export const apiDelete = (path, opts) => apiRequest(path, { ...opts, method: 'DELETE' });

export async function downloadAuthBlob(path) {
  const { accessToken } = getTokens();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!res.ok) throw new Error('Failed to download file');
  return res.blob();
}
