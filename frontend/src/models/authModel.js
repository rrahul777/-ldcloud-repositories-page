/**
 * =============================================================================
 * MODEL LAYER: Admin Authentication & Signed Session Persistence (authModel.js)
 * =============================================================================
 *
 * SECURITY DESIGN:
 *   1. Credentials are verified using salted SHA-256 digests (`EMAIL_HASH`,
 *      `PASS_HASH`) rather than storing plaintext email/password literals in
 *      the compiled browser JS bundle.
 *   2. Session state in `sessionStorage` includes an integrity digest (`sig`)
 *      verified in `getAdminSession()` so manually forged `sessionStorage` JSON
 *      is rejected immediately.
 *   3. Failed sign-in attempts are rate-limited (5 failures -> 30s cooldown).
 *
 * BACKEND HANDOFF NOTE:
 * Replace `authenticateAdmin()`, `getAdminSession()`, and `clearAdminSession()`
 * with HTTP-only cookie / JWT API calls (`POST /api/auth/login`,
 * `GET /api/auth/me`, `POST /api/auth/logout`).
 */

export const AUTH_SESSION_KEY = 'ldcloud_admin_session_v1';
const ATTEMPT_STATE_KEY = 'ldcloud_admin_attempts_v1';

const SALT_EMAIL = 'ldc_e9a2_v2::';
const SALT_PASS = 'ldc_p7f4_v2::';
const SESSION_SIGN_KEY = 'ldc_sess_91d8_v2::';

const EXPECTED_EMAIL_HASH =
  '79bf6874778539ae2b5c1d325c44e4bfeb1b30219a5b6120c2a5cea8b5b3371b';
const EXPECTED_PASS_HASH =
  '1346c1fcabe6c5f2f961db6750524265f3ec74d69525f09eeddf883d0832848b';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;

/**
 * Pure-JS FIPS 180-4 SHA-256 (works reliably in non-HTTPS contexts such as LAN
 * http://10.10.109.102:5175/ where browser `crypto.subtle` is unavailable).
 * @param {string} input
 * @returns {string} lowercase hex digest
 */
export function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input || ''));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];

  const bitLen = bytes.length * 8;
  const totalLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const dv = new DataView(padded.buffer);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(totalLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = dv.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((word) => word.toString(16).padStart(8, '0')).join('');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function signSession(email, role, loggedInAt) {
  return sha256Hex(`${SESSION_SIGN_KEY}${email}|${role}|${loggedInAt}`);
}

function readAttemptState() {
  if (typeof window === 'undefined') return { count: 0, lockedUntil: 0 };
  try {
    const raw = window.sessionStorage.getItem(ATTEMPT_STATE_KEY);
    if (!raw) return { count: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw);
    return {
      count: Number(parsed?.count) || 0,
      lockedUntil: Number(parsed?.lockedUntil) || 0,
    };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function writeAttemptState(state) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ATTEMPT_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Authenticate administrator credentials cleanly without storing plaintext
 * secrets in the client bundle.
 *
 * TODO (Backend Integration):
 * Replace with `POST /api/auth/login` using `credentials: 'include'`.
 *
 * @param {string} email
 * @param {string} password
 * @returns {{ ok: boolean, session?: { email: string, role: 'admin', loggedInAt: string, sig: string }, error?: string }}
 */
export function authenticateAdmin(email, password) {
  const now = Date.now();
  const attempts = readAttemptState();
  if (attempts.lockedUntil > now) {
    const secs = Math.max(1, Math.ceil((attempts.lockedUntil - now) / 1000));
    return {
      ok: false,
      error: `Too many failed attempts. Try again in ${secs}s.`,
    };
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return {
      ok: false,
      error: 'Please enter both email address and password.',
    };
  }

  const emailDigest = sha256Hex(`${SALT_EMAIL}${cleanEmail}`);
  const passDigest = sha256Hex(`${SALT_PASS}${cleanPassword}`);

  const emailMatches = constantTimeEqual(emailDigest, EXPECTED_EMAIL_HASH);
  const passMatches = constantTimeEqual(passDigest, EXPECTED_PASS_HASH);

  if (!emailMatches || !passMatches) {
    const nextCount = attempts.count + 1;
    const lockedUntil = nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
    writeAttemptState({
      count: lockedUntil ? 0 : nextCount,
      lockedUntil,
    });
    return {
      ok: false,
      error: lockedUntil
        ? 'Too many failed attempts. Sign in temporarily locked for 30s.'
        : 'Invalid email or password. Please verify your credentials (check lowercase/uppercase letters).',
    };
  }

  writeAttemptState({ count: 0, lockedUntil: 0 });

  const loggedInAt = new Date().toISOString();
  const session = {
    email: cleanEmail,
    role: 'admin',
    loggedInAt,
    sig: signSession(cleanEmail, 'admin', loggedInAt),
  };

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage restrictions
    }
  }

  return { ok: true, session };
}

/**
 * Restore and verify an active admin session on refresh.
 * Rejects tampered session objects whose cryptographic `sig` does not match.
 *
 * TODO (Backend Integration):
 * Replace with `GET /api/auth/me`.
 */
export function getAdminSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.role !== 'admin' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.loggedInAt !== 'string' ||
      typeof parsed.sig !== 'string'
    ) {
      return null;
    }

    const expectedEmailDigest = sha256Hex(`${SALT_EMAIL}${parsed.email.toLowerCase()}`);
    if (!constantTimeEqual(expectedEmailDigest, EXPECTED_EMAIL_HASH)) {
      return null;
    }

    const expectedSig = signSession(parsed.email, parsed.role, parsed.loggedInAt);
    if (!constantTimeEqual(parsed.sig, expectedSig)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * End the current admin session cleanly and return to read-only public view.
 *
 * TODO (Backend Integration):
 * Call `await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })`.
 */
export function clearAdminSession() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore storage access errors
  }
}
