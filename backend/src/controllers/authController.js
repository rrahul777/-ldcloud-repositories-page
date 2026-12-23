import {
  authenticateAdminRequest,
  clearAuthCookie,
  readVerifiedSession,
  setAuthCookie,
} from '../middleware/authMiddleware.js';

export function login(req, res) {
  const { email, password } = req.body || {};
  const result = authenticateAdminRequest(req, email, password);

  if (!result.ok) {
    res.status(result.status).json({
      ok: false,
      error: result.error,
    });
    return;
  }

  setAuthCookie(req, res, result.token);
  res.status(200).json({
    ok: true,
    session: result.session,
    token: result.token,
  });
}

export function me(req, res) {
  const session = readVerifiedSession(req);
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
    session,
  });
}

export function logout(req, res) {
  clearAuthCookie(req, res);
  res.status(200).json({ ok: true });
}
