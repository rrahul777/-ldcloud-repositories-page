/**
 * =============================================================================
 * VIEW COMPONENT: Repository Setup & Details Modal (RepositoryDetailModal.jsx)
 * =============================================================================
 *
 * Displays complete mirror endpoints (HTTPS, HTTP, rsync), sync commands,
 * package manager setup instructions, and one-click copy buttons for any
 * repository card clicked in the catalog.
 *
 * Edit / Remove actions are shown ONLY in Admin mode (`isAdmin === true`).
 */

'use client';

import { ArrowUpRightIcon, RepositoryIcon } from '@/views/BrandIcons';

export default function RepositoryDetailModal({
  repository,
  isAdmin = false,
  copiedKey,
  onCopy,
  onClose,
  onEdit,
  onDelete,
}) {
  if (!repository) return null;

  const badgeClass =
    repository.badge === 'official'
      ? 'tag official'
      : repository.badge === 'community'
      ? 'tag community'
      : 'tag public';

  const endpoints = [
    { label: 'HTTPS', value: repository.httpsUrl, key: `modal-${repository.id}-https` },
    { label: 'HTTP', value: repository.httpUrl, key: `modal-${repository.id}-http` },
    { label: 'RSYNC', value: repository.rsyncUrl, key: `modal-${repository.id}-rsync` },
  ];

  const syncKey = `modal-${repository.id}-sync`;
  const setupKey = `modal-${repository.id}-setup`;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-repo-title"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              className="repo-icon-box"
              style={{
                background: '#13273b',
                borderColor: '#2d4555',
                color: '#dbff80',
              }}
            >
              <RepositoryIcon iconKey={repository.iconKey} />
            </div>
            <div>
              <div className="kicker">REPOSITORY SETUP &amp; ENDPOINTS</div>
              <h3 id="detail-repo-title">{repository.name}</h3>
            </div>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close repository details"
            title="Close"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '16px',
            }}
          >
            <span className={badgeClass}>{repository.badgeLabel}</span>
            <div className="repo-meta">
              <span>
                Size <strong>{repository.size}</strong>
              </span>
              <span>
                Synced <strong>{repository.lastSynced}</strong>
              </span>
              <span>
                Protocols <strong>{repository.protocols.join(' · ')}</strong>
              </span>
            </div>
          </div>

          <p style={{ color: 'var(--ink)', fontSize: '14px', marginBottom: '20px' }}>
            {repository.description}
          </p>

          <div className="detail-section-block">
            <h4>Mirror Endpoints</h4>
            <div className="repo-urls">
              {endpoints.map((ep) => {
                const isCopied = copiedKey === ep.key;
                return (
                  <div key={ep.label} className="url-row">
                    <span
                      className="mono"
                      style={{ color: 'var(--muted)', minWidth: '46px' }}
                    >
                      {ep.label}
                    </span>
                    <code>{ep.value}</code>
                    <button
                      type="button"
                      className={`copy-btn${isCopied ? ' ok' : ''}`}
                      onClick={() => onCopy(ep.value, ep.key)}
                    >
                      {isCopied ? '✓' : 'Copy'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="detail-section-block">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <h4 style={{ marginBottom: 0 }}>Upstream / Local Sync Command</h4>
              <button
                type="button"
                className={`copy-btn${copiedKey === syncKey ? ' ok' : ''}`}
                onClick={() => onCopy(repository.syncCommand, syncKey)}
              >
                {copiedKey === syncKey ? '✓' : 'Copy'}
              </button>
            </div>
            <pre className="code-block-box">{repository.syncCommand}</pre>
          </div>

          <div className="detail-section-block">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <h4 style={{ marginBottom: 0 }}>
                {repository.setupSnippetTitle || 'Client Setup Instructions'}
              </h4>
              <button
                type="button"
                className={`copy-btn${copiedKey === setupKey ? ' ok' : ''}`}
                onClick={() => onCopy(repository.setupInstructions, setupKey)}
              >
                {copiedKey === setupKey ? '✓' : 'Copy'}
              </button>
            </div>
            <pre className="code-block-box">{repository.setupInstructions}</pre>
          </div>

          <div className="modal-actions">
            {isAdmin && onDelete ? (
              <button
                type="button"
                className="delete-custom-btn"
                style={{ marginRight: 'auto', padding: '9px 14px' }}
                onClick={() => onDelete(repository.id)}
              >
                Remove repository
              </button>
            ) : null}

            {isAdmin && onEdit ? (
              <button
                type="button"
                className="edit-repo-btn"
                style={{ padding: '9px 14px' }}
                onClick={() => onEdit(repository)}
              >
                Edit repository
              </button>
            ) : null}

            <button type="button" className="btn ghost compact" onClick={onClose}>
              Close
            </button>

            <a
              className="btn lime compact"
              href={repository.browseUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open mirror index
              <ArrowUpRightIcon small />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
