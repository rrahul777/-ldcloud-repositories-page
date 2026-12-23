import crypto from 'node:crypto';
import AdminSession from '../models/AdminSession.js';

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
const DEFAULT_TAB_CLOSE_GRACE_MS = 8000;
const SESSION_CLEANUP_INTERVAL_MS = 30 * 1000;
const REVOKED_RETENTION_MS = 10 * 60 * 1000;

const attemptBuckets = new Map();
let fallbackSecret = null;
let cleanupTimer = null;

export function getTabCloseGraceMs() {
  const raw = Number(process.env.TAB_CLOSE_GRACE_MS);
  if (Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return DEFAULT_TAB_CLOSE_GRACE_MS;
}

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

export function sanitizeTabId(rawTabId) {
  if (typeof rawTabId !== 'string') return null;
  const trimmed = rawTabId.trim();
  if (!trimmed || trimmed.length > 128) return null;
  if (!/^[a-zA-Z0-9._:-]+$/.test(trimmed)) return null;
  return trimmed;
}

export function parseTabGen(rawGen) {
  if (rawGen === undefined || rawGen === null || rawGen === '') {
    return undefined;
  }
  const num = Number(rawGen);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.floor(num);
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
      typeof parsed.sid !== 'string' ||
      !parsed.sid.trim() ||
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
      sid: parsed.sid.trim(),
      email: parsed.email,
      role: 'admin',
      loggedInAt: parsed.loggedInAt,
      exp: parsed.exp,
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
  res.cookie(AUTH_COOKIE_NAME, token, getCookieFlags(req));
}

export function clearAuthCookie(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieFlags(req));
}

function isSessionRecordExpired(sessionDoc, nowMs = Date.now(), graceMs = getTabCloseGraceMs()) {
  if (!sessionDoc || sessionDoc.revoked === true) {
    return true;
  }
  if (sessionDoc.expiresAt && new Date(sessionDoc.expiresAt).getTime() <= nowMs) {
    return true;
  }
  const activeCount = Array.isArray(sessionDoc.activeTabs)
    ? sessionDoc.activeTabs.length
    : 0;
  if (activeCount === 0 && sessionDoc.closedAt) {
    const closedMs = new Date(sessionDoc.closedAt).getTime();
    if (Number.isFinite(closedMs) && nowMs - closedMs >= graceMs) {
      return true;
    }
  }
  return false;
}

export async function createAdminSessionRecord(
  { sid, email, loggedInAt, exp },
  { tabId, gen } = {}
) {
  const cleanTabId = sanitizeTabId(tabId);
  const parsedGen = parseTabGen(gen);
  const now = new Date();

  const activeTabs = cleanTabId
    ? [
        {
          tabId: cleanTabId,
          lastSeenAt: now,
          gen: parsedGen !== undefined ? parsedGen : 0,
        },
      ]
    : [];

  return AdminSession.create({
    sid,
    email,
    role: 'admin',
    loggedInAt: new Date(loggedInAt),
    activeTabs,
    closedAt: null,
    revoked: false,
    revokedAt: null,
    expiresAt: new Date(exp),
  });
}

export async function registerTabOpen(sid, rawTabId, rawGen) {
  const tabId = sanitizeTabId(rawTabId);
  if (!tabId) return { ok: false, reason: 'missing_tab_id' };

  const now = new Date();
  const graceMs = getTabCloseGraceMs();
  const cutoff = new Date(now.getTime() - graceMs);
  const gen = parseTabGen(rawGen);

  const validFilter = {
    sid,
    revoked: false,
    expiresAt: { $gt: now },
    $or: [
      { 'activeTabs.0': { $exists: true } },
      { closedAt: null },
      { closedAt: { $gt: cutoff } },
    ],
  };

  const existingUpdate = {
    $set: {
      'activeTabs.$.lastSeenAt': now,
      closedAt: null,
    },
  };
  if (gen !== undefined) {
    existingUpdate.$max = { 'activeTabs.$.gen': gen };
  }

  let doc = await AdminSession.findOneAndUpdate(
    { ...validFilter, 'activeTabs.tabId': tabId },
    existingUpdate,
    { new: true }
  );

  if (!doc) {
    doc = await AdminSession.findOneAndUpdate(
      { ...validFilter, 'activeTabs.tabId': { $ne: tabId } },
      {
        $push: {
          activeTabs: {
            tabId,
            lastSeenAt: now,
            gen: gen !== undefined ? gen : 0,
          },
        },
        $set: { closedAt: null },
      },
      { new: true }
    );
  }

  if (!doc) {
    doc = await AdminSession.findOneAndUpdate(
      { ...validFilter, 'activeTabs.tabId': tabId },
      existingUpdate,
      { new: true }
    );
  }

  if (!doc) {
    await AdminSession.updateOne(
      {
        sid,
        revoked: false,
        $or: [
          { expiresAt: { $lte: now } },
          { activeTabs: { $size: 0 }, closedAt: { $ne: null, $lte: cutoff } },
        ],
      },
      { $set: { revoked: true, revokedAt: now } }
    );
    return { ok: false, reason: 'session_invalid' };
  }

  return { ok: true, session: doc };
}

export async function registerTabClose(sid, rawTabId, rawGen) {
  const tabId = sanitizeTabId(rawTabId);
  if (!tabId) return { ok: false, reason: 'missing_tab_id' };

  const now = new Date();
  const graceMs = getTabCloseGraceMs();
  const gen = parseTabGen(rawGen);

  const current = await AdminSession.findOne({ sid });
  if (!current || isSessionRecordExpired(current, now.getTime(), graceMs)) {
    if (current && !current.revoked) {
      await AdminSession.updateOne(
        { sid, revoked: false },
        { $set: { revoked: true, revokedAt: now } }
      );
    }
    return { ok: false, reason: 'session_invalid' };
  }

  if (gen !== undefined) {
    const stale = current.activeTabs.some(
      (t) => t.tabId === tabId && typeof t.gen === 'number' && t.gen > gen
    );
    if (stale) {
      return {
        ok: true,
        ignoredStale: true,
        activeCount: current.activeTabs.length,
        closedAt: current.closedAt,
      };
    }
  }

  const pullFilter = {
    sid,
    revoked: false,
    expiresAt: { $gt: now },
  };
  if (gen !== undefined) {
    pullFilter.activeTabs = {
      $not: { $elemMatch: { tabId, gen: { $gt: gen } } },
    };
  }

  const updated = await AdminSession.findOneAndUpdate(
    pullFilter,
    { $pull: { activeTabs: { tabId } } },
    { new: true }
  );

  if (!updated) {
    const recheck = await AdminSession.findOne({ sid });
    if (!recheck || isSessionRecordExpired(recheck, now.getTime(), graceMs)) {
      return { ok: false, reason: 'session_invalid' };
    }
    return {
      ok: true,
      ignoredStale: true,
      activeCount: recheck.activeTabs.length,
      closedAt: recheck.closedAt,
    };
  }

  let closedAt = updated.closedAt;
  if (updated.activeTabs.length === 0) {
    const closedDoc = await AdminSession.findOneAndUpdate(
      {
        sid,
        revoked: false,
        activeTabs: { $size: 0 },
        closedAt: null,
      },
      { $set: { closedAt: now } },
      { new: true }
    );
    if (closedDoc) {
      closedAt = closedDoc.closedAt;
    } else {
      const latest = await AdminSession.findOne({ sid });
      closedAt = latest?.closedAt || now;
    }
  }

  return {
    ok: true,
    activeCount: updated.activeTabs.length,
    closedAt,
  };
}

export async function revokeAdminSession(sid) {
  if (!sid) return;
  await AdminSession.updateOne(
    { sid, revoked: false },
    {
      $set: {
        revoked: true,
        revokedAt: new Date(),
        activeTabs: [],
      },
    }
  );
}

export async function cleanupExpiredSessions() {
  const now = new Date();
  const graceCutoff = new Date(now.getTime() - getTabCloseGraceMs());
  const purgeCutoff = new Date(now.getTime() - REVOKED_RETENTION_MS);

  await AdminSession.updateMany(
    {
      revoked: false,
      $or: [
        { expiresAt: { $lte: now } },
        { activeTabs: { $size: 0 }, closedAt: { $ne: null, $lte: graceCutoff } },
      ],
    },
    { $set: { revoked: true, revokedAt: now } }
  );

  await AdminSession.deleteMany({
    $or: [
      { expiresAt: { $lte: now } },
      { revoked: true, revokedAt: { $ne: null, $lte: purgeCutoff } },
    ],
  });
}

export function startSessionCleanupTimer() {
  if (cleanupTimer) return;
  cleanupExpiredSessions().catch((err) => {
    console.warn('[Auth] Initial session cleanup error:', err.message);
  });
  cleanupTimer = setInterval(() => {
    cleanupExpiredSessions().catch((err) => {
      console.warn('[Auth] Scheduled session cleanup error:', err.message);
    });
  }, SESSION_CLEANUP_INTERVAL_MS);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
}

export function stopSessionCleanupTimer() {
  if (!cleanupTimer) return;
  clearInterval(cleanupTimer);
  cleanupTimer = null;
}

export async function readVerifiedSession(req, res = null, { tabId, gen } = {}) {
  const hasAuthCookie =
    typeof req.cookies?.[AUTH_COOKIE_NAME] === 'string' &&
    req.cookies[AUTH_COOKIE_NAME].trim().length > 0;
  const token = extractTokenFromRequest(req);
  if (!token) return null;

  const verified = verifyToken(token);
  if (!verified) {
    if (hasAuthCookie && res) {
      clearAuthCookie(req, res);
    }
    return null;
  }

  const nowMs = Date.now();
  const graceMs = getTabCloseGraceMs();
  const sessionDoc = await AdminSession.findOne({ sid: verified.sid });

  if (!sessionDoc || isSessionRecordExpired(sessionDoc, nowMs, graceMs)) {
    if (sessionDoc && !sessionDoc.revoked) {
      await AdminSession.updateOne(
        { sid: verified.sid, revoked: false },
        { $set: { revoked: true, revokedAt: new Date(nowMs) } }
      );
    }
    if (hasAuthCookie && res) {
      clearAuthCookie(req, res);
    }
    return null;
  }

  const cleanTabId = sanitizeTabId(tabId);
  if (cleanTabId) {
    const openResult = await registerTabOpen(verified.sid, cleanTabId, gen);
    if (!openResult.ok) {
      if (hasAuthCookie && res) {
        clearAuthCookie(req, res);
      }
      return null;
    }
  }

  return {
    sid: verified.sid,
    email: verified.email,
    role: 'admin',
    loggedInAt: verified.loggedInAt,
  };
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

  const sid = crypto.randomUUID();
  const loggedInAt = new Date().toISOString();
  const exp = now + SESSION_TTL_MS;
  const token = signToken({
    sid,
    email: cleanEmail,
    role: 'admin',
    loggedInAt,
    exp,
  });

  return {
    ok: true,
    status: 200,
    token,
    sid,
    exp,
    session: {
      email: cleanEmail,
      role: 'admin',
      loggedInAt,
    },
  };
}

export async function requireAdmin(req, res, next) {
  try {
    const session = await readVerifiedSession(req, res);
    if (!session) {
      res.status(401).json({
        ok: false,
        error: 'Admin authentication required.',
      });
      return;
    }
    req.admin = session;
    next();
  } catch (err) {
    next(err);
  }
}
