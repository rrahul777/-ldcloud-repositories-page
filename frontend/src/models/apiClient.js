/**
 * =============================================================================
 * MODEL HELPER: Backend REST API Client (apiClient.js)
 * =============================================================================
 *
 * Uses `NEXT_PUBLIC_API_URL` (default '' for same-origin `/api/...`) with
 * `cache: 'no-store'` and `credentials: 'include'` so every browser and device
 * always reads and writes live MongoDB state.
 */

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');

let inMemoryBearerToken = null;

export function setMemoryAuthToken(token) {
  inMemoryBearerToken = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function clearMemoryAuthToken() {
  inMemoryBearerToken = null;
}

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (inMemoryBearerToken && !requestHeaders.Authorization) {
    requestHeaders.Authorization = `Bearer ${inMemoryBearerToken}`;
  }

  const fetchOptions = {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: requestHeaders,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(apiUrl(path), fetchOptions);
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error:
          data?.error ||
          `Request failed (${response.status} ${response.statusText || 'Error'}).`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: 'Unable to reach backend API server. Please ensure the backend service is running.',
    };
  }
}
