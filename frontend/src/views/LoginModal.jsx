/**
 * =============================================================================
 * VIEW COMPONENT: Admin Login Modal (LoginModal.jsx)
 * =============================================================================
 *
 * Validates admin credentials via `controllers/repositoryController.js` ->
 * `models/authModel.js` (server-side HttpOnly cookie verification).
 */

'use client';

import { useEffect, useState } from 'react';
import {
  ArrowUpRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
} from '@/views/BrandIcons';

export default function LoginModal({
  isOpen,
  standalone = false,
  onClose,
  onLogin,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setErrorMessage('');
    setIsSubmitting(false);
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const res = await onLogin(email, password);
      if (!res?.ok) {
        setErrorMessage(res?.error || 'Authentication failed.');
      }
    } catch {
      setErrorMessage('Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const panel = (
    <div className="modal-panel modal-panel-sm">
      <div className="modal-header">
        <div>
          <div className="kicker">ADMIN ACCESS · AUTHENTICATION</div>
          <h3 id="admin-login-title">Sign in to LD Cloud Admin</h3>
        </div>
        {standalone ? (
          <a
            href="/"
            className="modal-close"
            aria-label="Back to public repositories"
            title="Back to Repositories"
          >
            ✕
          </a>
        ) : (
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close login modal"
            title="Close (Esc)"
          >
            ✕
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="modal-body" noValidate>
        <p className="login-intro">
          Sign in to manage catalog repositories, customize summary cards,
          switch to table view, and update Nepal routing entries.
        </p>

        {errorMessage ? (
          <div className="form-error" role="alert">
            {errorMessage}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="admin-login-email">Admin Email *</label>
          <input
            id="admin-login-email"
            className="login-input-mono"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            required
            disabled={isSubmitting}
            placeholder="admin@ldcloudnp.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="admin-login-password">Password *</label>
          <div className="password-input-wrap">
            <input
              id="admin-login-password"
              className="login-input-mono"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              disabled={isSubmitting}
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
            />
            <button
              type="button"
              id="toggle-password-visibility"
              className="password-toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>

        <p className="field-hint">
          <LockIcon /> Restricted to authorized LD Cloud administrators.
        </p>

        <div className="modal-actions">
          {standalone ? (
            <a href="/" className="btn ghost compact">
              Back to Repositories
            </a>
          ) : (
            <button
              type="button"
              className="btn ghost compact"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            id="admin-login-submit"
            className="btn lime compact"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
            <ArrowUpRightIcon small />
          </button>
        </div>
      </form>
    </div>
  );

  if (standalone) {
    return (
      <main id="main" className="admin-login-screen">
        {panel}
      </main>
    );
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onMouseDown={(event) => {
        if (!isSubmitting && event.target === event.currentTarget) onClose();
      }}
    >
      {panel}
    </div>
  );
}
