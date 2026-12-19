const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'rentflow-token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
};

export class ApiClientError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

const buildUrl = (path, query) => {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
};

let onUnauthorizedHandler = null;
export const setOnUnauthorized = (fn) => {
  onUnauthorizedHandler = fn;
};

export async function apiRequest(path, { method = 'GET', body, query, headers = {}, isForm = false } = {}) {
  const token = getToken();
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;

  let reqBody = body;
  if (body && !isForm && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  }

  const res = await fetch(buildUrl(path, query), {
    method,
    headers: reqHeaders,
    body: reqBody,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    if (res.status === 401 && onUnauthorizedHandler && !path.includes('/auth/login')) {
      onUnauthorizedHandler();
    }
    throw new ApiClientError(
      data?.message || `Request failed (${res.status})`,
      res.status,
      data?.details || null
    );
  }

  return data;
}

export const api = {
  get: (path, query) => apiRequest(path, { method: 'GET', query }),
  post: (path, body, options = {}) => apiRequest(path, { method: 'POST', body, ...options }),
  patch: (path, body, options = {}) => apiRequest(path, { method: 'PATCH', body, ...options }),
  delete: (path, query) => apiRequest(path, { method: 'DELETE', query }),
  upload: (path, formData, method = 'POST') =>
    apiRequest(path, { method, body: formData, isForm: true }),
};

/**
 * Downloads an authenticated PDF receipt blob and triggers browser save.
 */
export async function downloadAuthenticatedFile(path, fallbackFilename = 'RentFlow-Receipt.pdf') {
  const token = getToken();
  const res = await fetch(buildUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.message) message = json.message;
    } catch {
      // Ignore parse errors
    }
    throw new ApiClientError(message, res.status);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
