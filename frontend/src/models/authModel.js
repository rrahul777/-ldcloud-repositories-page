/**
 * =============================================================================
 * MODEL LAYER: Admin Authentication Client (authModel.js)
 * =============================================================================
 *
 * Delegates all credential verification and session signing strictly to the
 * backend Express API (`POST /api/auth/login`, `GET /api/auth/me`,
 * `POST /api/auth/logout`, `POST /api/auth/tab-open`, `POST /api/auth/tab-close`).
 * Zero credentials or hashes live in the static frontend bundle.
 */

import {
  apiRequest,
  apiUrl,
  clearMemoryAuthToken,
  setMemoryAuthToken,
} from '@/models/apiClient';

const ADMIN_TAB_ID_KEY = 'ldcloud_admin_tab_id';
const ADMIN_TAB_GEN_KEY = 'ldcloud_admin_tab_gen';

function generateTabId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateAdminTabId() {
  if (typeof window === 'undefined') return null;
  try {
    let tabId = window.sessionStorage.getItem(ADMIN_TAB_ID_KEY);
    if (!tabId) {
      tabId = generateTabId();
      window.sessionStorage.setItem(ADMIN_TAB_ID_KEY, tabId);
    }
    return tabId;
  } catch {
    return generateTabId();
  }
}

export function getCurrentAdminTabGen() {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.sessionStorage.getItem(ADMIN_TAB_GEN_KEY) || '0');
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

export function bumpAdminTabGen() {
  if (typeof window === 'undefined') return 0;
  const next = getCurrentAdminTabGen() + 1;
  try {
    window.sessionStorage.setItem(ADMIN_TAB_GEN_KEY, String(next));
  } catch {
    // Ignore storage quota/access errors
  }
  return next;
}

/**
 * Authenticate administrator credentials via the backend API.
 *
 * @param {string} email
 * @param {string} password
 * @param {{ tabId?: string, gen?: number }} [options]
 * @returns {Promise<{ ok: boolean, session?: { email: string, role: 'admin', loggedInAt: string }, error?: string }>}
 */
export async function authenticateAdmin(email, password, { tabId, gen } = {}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return {
      ok: false,
      error: 'Please enter both email address and password.',
    };
  }

  const body = { email: cleanEmail, password: cleanPassword };
  if (tabId) body.tabId = tabId;
  if (typeof gen === 'number') body.gen = gen;

  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    body,
  });

  if (!res.ok || !res.data?.ok) {
    return {
      ok: false,
      error: res.error || 'Authentication failed.',
    };
  }

  if (res.data.token) {
    setMemoryAuthToken(res.data.token);
  }

  return {
    ok: true,
    session: res.data.session,
  };
}

/**
 * Verify and restore active admin session from server HttpOnly cookie.
 * Passing `tabId` registers the tab and immediately cancels any pending
 * tab-close grace countdown (e.g. during F5 page reloads).
 *
 * @param {{ tabId?: string, gen?: number }} [options]
 * @returns {Promise<{ email: string, role: 'admin', loggedInAt: string } | null>}
 */
export async function getAdminSession({ tabId, gen } = {}) {
  const params = new URLSearchParams();
  if (tabId) params.set('tabId', tabId);
  if (typeof gen === 'number') params.set('gen', String(gen));
  const query = params.toString();
  const path = query ? `/api/auth/me?${query}` : '/api/auth/me';

  const res = await apiRequest(path);
  if (!res.ok || !res.data?.authenticated || !res.data?.session) {
    clearMemoryAuthToken();
    return null;
  }
  return res.data.session;
}

/**
 * Notify backend that an authenticated `/admin` tab is open/active.
 * @param {{ tabId: string, gen?: number }} options
 */
export async function notifyAdminTabOpen({ tabId, gen } = {}) {
  if (!tabId) return { ok: false, status: 400 };
  const body = { tabId };
  if (typeof gen === 'number') body.gen = gen;
  const res = await apiRequest('/api/auth/tab-open', {
    method: 'POST',
    body,
  });
  return {
    ok: res.ok && Boolean(res.data?.ok),
    status: res.status,
  };
}

/**
 * Notify backend via `navigator.sendBeacon` (with keepalive fetch fallback)
 * that an `/admin` tab is unloading/closing.
 * @param {{ tabId: string, gen?: number }} options
 */
export function sendAdminTabCloseBeacon({ tabId, gen } = {}) {
  if (!tabId || typeof window === 'undefined') return false;
  const payload = { tabId };
  if (typeof gen === 'number') payload.gen = gen;
  const serialized = JSON.stringify(payload);
  const endpoint = apiUrl('/api/auth/tab-close');

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([serialized], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) {
        return true;
      }
    } catch {
      // Fall through to keepalive fetch fallback
    }
  }

  if (typeof fetch === 'function') {
    try {
      fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
      }).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * End the current admin session server-side and clear in-memory fallback token.
 */
export async function clearAdminSession() {
  clearMemoryAuthToken();
  await apiRequest('/api/auth/logout', { method: 'POST' });
}
