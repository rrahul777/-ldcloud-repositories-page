/**
 * =============================================================================
 * MODEL LAYER: Admin Authentication Client (authModel.js)
 * =============================================================================
 *
 * Delegates all credential verification and session signing strictly to the
 * backend Express API (`POST /api/auth/login`, `GET /api/auth/me`,
 * `POST /api/auth/logout`). Zero credentials or hashes live in the static
 * frontend bundle.
 */

import {
  apiRequest,
  clearMemoryAuthToken,
  setMemoryAuthToken,
} from '@/models/apiClient';

/**
 * Authenticate administrator credentials via the backend API.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ ok: boolean, session?: { email: string, role: 'admin', loggedInAt: string }, error?: string }>}
 */
export async function authenticateAdmin(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return {
      ok: false,
      error: 'Please enter both email address and password.',
    };
  }

  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: cleanEmail, password: cleanPassword },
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
 * @returns {Promise<{ email: string, role: 'admin', loggedInAt: string } | null>}
 */
export async function getAdminSession() {
  const res = await apiRequest('/api/auth/me');
  if (!res.ok || !res.data?.authenticated || !res.data?.session) {
    clearMemoryAuthToken();
    return null;
  }
  return res.data.session;
}

/**
 * End the current admin session server-side and clear in-memory fallback token.
 */
export async function clearAdminSession() {
  clearMemoryAuthToken();
  await apiRequest('/api/auth/logout', { method: 'POST' });
}
