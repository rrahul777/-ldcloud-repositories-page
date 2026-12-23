import {
  AUTH_COOKIE_NAME,
  authenticateAdminRequest,
  clearAuthCookie,
  createAdminSessionRecord,
  extractTokenFromRequest,
  readVerifiedSession,
  registerTabClose,
  registerTabOpen,
  revokeAdminSession,
  setAuthCookie,
  verifyToken,
} from '../middleware/authMiddleware.js';

function readTabMetadata(req) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const tabId = body.tabId || req.query?.tabId || req.headers['x-tab-id'];
  const gen = body.gen ?? req.query?.gen ?? req.headers['x-tab-gen'];
  return { tabId, gen };
}

export async function login(req, res, next) {
  try {
    const { email, password, tabId, gen } = req.body || {};
    const result = authenticateAdminRequest(req, email, password);

    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        error: result.error,
      });
      return;
    }

    await createAdminSessionRecord(
      {
        sid: result.sid,
        email: result.session.email,
        loggedInAt: result.session.loggedInAt,
        exp: result.exp,
      },
      {
        tabId: tabId || req.headers['x-tab-id'],
        gen: gen ?? req.headers['x-tab-gen'],
      }
    );

    setAuthCookie(req, res, result.token);
    res.status(200).json({
      ok: true,
      session: result.session,
      token: result.token,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    const tabId = req.query?.tabId || req.headers['x-tab-id'];
    const gen = req.query?.gen ?? req.headers['x-tab-gen'];
    const session = await readVerifiedSession(req, res, { tabId, gen });
    if (!session) {
      res.status(200).json({
        ok: true,
        authenticated: false,
        session: null,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      authenticated: true,
      session: {
        email: session.email,
        role: session.role,
        loggedInAt: session.loggedInAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function tabOpen(req, res, next) {
  try {
    const { tabId, gen } = readTabMetadata(req);
    const result = await registerTabOpen(req.admin.sid, tabId, gen);

    if (!result.ok) {
      if (result.reason === 'missing_tab_id') {
        res.status(400).json({ ok: false, error: 'Valid tabId is required.' });
        return;
      }
      if (req.cookies?.[AUTH_COOKIE_NAME]) {
        clearAuthCookie(req, res);
      }
      res.status(401).json({ ok: false, error: 'Admin authentication required.' });
      return;
    }

    res.status(200).json({
      ok: true,
      activeTabsCount: result.session.activeTabs.length,
      closedAt: result.session.closedAt,
    });
  } catch (err) {
    next(err);
  }
}

export async function tabClose(req, res, next) {
  try {
    const { tabId, gen } = readTabMetadata(req);
    const result = await registerTabClose(req.admin.sid, tabId, gen);

    if (!result.ok) {
      if (result.reason === 'missing_tab_id') {
        res.status(400).json({ ok: false, error: 'Valid tabId is required.' });
        return;
      }
      if (req.cookies?.[AUTH_COOKIE_NAME]) {
        clearAuthCookie(req, res);
      }
      res.status(401).json({ ok: false, error: 'Admin authentication required.' });
      return;
    }

    res.status(200).json({
      ok: true,
      activeTabsCount: result.activeCount,
      closedAt: result.closedAt,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    const verified = token ? verifyToken(token) : null;
    if (verified?.sid) {
      await revokeAdminSession(verified.sid);
    }
    clearAuthCookie(req, res);
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
}
