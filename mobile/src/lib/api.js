import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { API_BASE_URL } from './config';

const TOKEN_KEY = 'rentflow_jwt_token';
let cachedToken = '';
let onUnauthorized = null;

export const setOnUnauthorized = (handler) => {
  onUnauthorized = handler;
};

export const loadStoredToken = async () => {
  const token = (await AsyncStorage.getItem(TOKEN_KEY)) || '';
  cachedToken = token;
  return token;
};

export const saveToken = async (token) => {
  cachedToken = token || '';
  if (cachedToken) {
    await AsyncStorage.setItem(TOKEN_KEY, cachedToken);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
};

export const getToken = () => cachedToken;

const buildUrl = (path, query) => {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const base = `${API_BASE_URL}${clean}`;
  if (!query) return base;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
};

export async function apiRequest(path, { method = 'GET', body, query, isForm = false } = {}) {
  const headers = {};
  if (cachedToken) {
    headers.Authorization = `Bearer ${cachedToken}`;
  }

  let payload = body;
  if (body && !isForm && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: payload,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    if (res.status === 401 && onUnauthorized && !path.includes('/auth/login')) {
      onUnauthorized();
    }
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.details || null;
    throw err;
  }

  return data;
}

export const api = {
  get: (path, query) => apiRequest(path, { method: 'GET', query }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path, query) => apiRequest(path, { method: 'DELETE', query }),
  upload: (path, formData, method = 'POST') =>
    apiRequest(path, { method, body: formData, isForm: true }),
};

/**
 * Downloads an authenticated PDF rent receipt to cache and opens the native share sheet.
 */
export async function downloadAndSharePdf(path, filename = 'RentFlow-Receipt.pdf') {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${FileSystem.cacheDirectory}${safeName}`;

  const result = await FileSystem.downloadAsync(buildUrl(path), destUri, {
    headers: cachedToken ? { Authorization: `Bearer ${cachedToken}` } : {},
  });

  if (result.status !== 200) {
    throw new Error('Receipt PDF is not available yet.');
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return result.uri;
  }

  await Sharing.shareAsync(result.uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Share or Save Rent Receipt',
    UTI: 'com.adobe.pdf',
  });
  return result.uri;
}
