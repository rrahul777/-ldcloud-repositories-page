import crypto from 'node:crypto';

export const AUTH_COOKIE_NAME = 'ldcloud_admin_token';

const SALT_EMAIL = 'ldc_e9a2_v2::';
const SALT_PASS = 'ldc_p7f4_v2::';

const EXPECTED_EMAIL_HASH =
  '79bf6874778539ae2b5c1d325c44e4bfeb1b30219a5b6120c2a5cea8b5b3371b';
const EXPECTED_PASS_HASH =
  '1346c1fcabe6c5f2f961db6750524265f3ec74d69525f09eeddf883d0832848b';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const attemptBuckets = new Map();
let fallbackSecret = null;

function getSessionSecret() {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  if (!fallbackSecret) {
    fallbackSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      '[Auth] SESSION_SECRET not set in environment; generated ephemeral secret for this process.'
    );
  }
  return fallbackSecret;
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest('hex');
}

function safeHexEqual(aHex, bHex) {
  if (typeof aHex !== 'string' || typeof bHex !== 'string' || aHex.length !== bHex.length) {
    return false;
  }
  const aBuf = Buffer.from(aHex, 'utf8');
  const bBuf = Buffer.from(bHex, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function getClientKey(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
}

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded, 'utf8')
    .digest('hex');
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded, 'utf8')
    .digest('hex');

  if (!safeHexEqual(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.role !== 'admin' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.loggedInAt !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    const emailDigest = sha256Hex(`${SALT_EMAIL}${parsed.email.toLowerCase()}`);
    if (!safeHexEqual(emailDigest, EXPECTED_EMAIL_HASH)) {
      return null;
    }

    return {
      email: parsed.email,
      role: 'admin',
      loggedInAt: parsed.loggedInAt,
    };
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  const authHeader = String(req.headers.authorization || '');
  if (/^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim();
  }
  return null;
}

export function readVerifiedSession(req) {
  const token = extractTokenFromRequest(req);
  if (!token) return null;
  return verifyToken(token);
}

function getCookieFlags(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttps = Boolean(req.secure || forwardedProto === 'https');
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
  };
}

export function setAuthCookie(req, res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...getCookieFlags(req),
    maxAge: SESSION_TTL_MS,
  });
}

export function clearAuthCookie(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieFlags(req));
}

export function authenticateAdminRequest(req, email, password) {
  const now = Date.now();
  const clientKey = getClientKey(req);
  const bucket = attemptBuckets.get(clientKey) || { count: 0, lockedUntil: 0 };

  if (bucket.lockedUntil > now) {
    const secs = Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000));
    return {
      ok: false,
      status: 429,
      error: `Too many failed attempts. Try again in ${secs}s.`,
    };
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter both email address and password.',
    };
  }

  const emailDigest = sha256Hex(`${SALT_EMAIL}${cleanEmail}`);
  const passDigest = sha256Hex(`${SALT_PASS}${cleanPassword}`);

  const emailMatches = safeHexEqual(emailDigest, EXPECTED_EMAIL_HASH);
  const passMatches = safeHexEqual(passDigest, EXPECTED_PASS_HASH);

  if (!emailMatches || !passMatches) {
    const nextCount = bucket.count + 1;
    const lockedUntil = nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
    attemptBuckets.set(clientKey, {
      count: lockedUntil ? 0 : nextCount,
      lockedUntil,
    });
    return {
      ok: false,
      status: lockedUntil ? 429 : 401,
      error: lockedUntil
        ? 'Too many failed attempts. Sign in temporarily locked for 30s.'
        : 'Invalid email or password. Please verify your credentials (check lowercase/uppercase letters).',
    };
  }

  attemptBuckets.delete(clientKey);

  const loggedInAt = new Date().toISOString();
  const token = signToken({
    email: cleanEmail,
    role: 'admin',
    loggedInAt,
    exp: now + SESSION_TTL_MS,
  });

  return {
    ok: true,
    status: 200,
    token,
    session: {
      email: cleanEmail,
      role: 'admin',
      loggedInAt,
    },
  };
}

export function requireAdmin(req, res, next) {
  const session = readVerifiedSession(req);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: 'Admin authentication required.',
    });
    return;
  }
  req.admin = session;
  next();
}
