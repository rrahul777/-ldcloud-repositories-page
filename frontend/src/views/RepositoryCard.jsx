/**
 * =============================================================================
 * VIEW COMPONENT: Individual Repository Card (RepositoryCard.jsx)
 * =============================================================================
 *
 * Renders one repository card inside the catalog grid.
 * - Normal user mode (`isAdmin === false`): read-only view, copy URLs, and setup modal.
 * - Admin mode (`isAdmin === true`): also shows Edit and Remove actions on every card.
 */

'use client';

import { ArrowUpRightIcon, RepositoryIcon } from '@/views/BrandIcons';

export default function RepositoryCard({
  repository,
  revealIndex = 0,
  isAdmin = false,
  copiedKey,
  onCopy,
  onSelect,
  onEdit,
  onDelete,
}) {
  const httpsKey = `${repository.id}-https`;
  const rsyncKey = `${repository.id}-rsync`;
  const isHttpsCopied = copiedKey === httpsKey;
  const isRsyncCopied = copiedKey === rsyncKey;

  const badgeClass =
    repository.badge === 'official'
      ? 'tag official'
      : repository.badge === 'community'
      ? 'tag community'
      : 'tag public';

  function handleCardKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(repository);
    }
  }

  return (
    <article
      className={`repo-card${repository.featured ? ' featured' : ''}${
        repository.isCustom ? ' is-custom' : ''
      }`}
      data-reveal="up"
      style={{ '--reveal-delay': `${(revealIndex % 3) * 85}ms` }}
      role="button"
      tabIndex={0}
      aria-label={`Open setup details for ${repository.name}`}
      onClick={() => onSelect(repository)}
      onKeyDown={handleCardKeyDown}
    >
      <div className="repo-card-top">
        <div className="repo-identity">
          <div className="repo-icon-box">
            <RepositoryIcon iconKey={repository.iconKey} />
          </div>
          <div className="repo-title-group">
            <h3>{repository.name}</h3>
            <span className="repo-category">{repository.category}</span>
          </div>
        </div>
        <span className={badgeClass}>{repository.badgeLabel}</span>
      </div>

      <p className="repo-desc">{repository.description}</p>

      <div className="repo-meta">
        <span>
          Size <strong>{repository.size}</strong>
        </span>
        <span>
          Synced <strong>{repository.lastSynced}</strong>
        </span>
      </div>

      <div className="repo-protos">
        {repository.protocols.map((proto) => (
          <span key={proto} className="proto-chip">
            {proto}
          </span>
        ))}
        {isAdmin && repository.isCustom ? (
          <span className="proto-chip">ADDED LOCALLY</span>
        ) : null}
      </div>

      <div className="repo-urls" onClick={(e) => e.stopPropagation()}>
        <div className="url-row">
          <code title={repository.httpsUrl}>{repository.httpsUrl}</code>
          <button
            type="button"
            className={`copy-btn${isHttpsCopied ? ' ok' : ''}`}
            aria-label={`Copy HTTPS mirror URL for ${repository.name}`}
            onClick={() => onCopy(repository.httpsUrl, httpsKey)}
          >
            {isHttpsCopied ? '✓' : 'Copy'}
          </button>
        </div>

        <div className="url-row">
          <code title={repository.rsyncUrl}>{repository.rsyncUrl}</code>
          <button
            type="button"
            className={`copy-btn${isRsyncCopied ? ' ok' : ''}`}
            aria-label={`Copy rsync mirror URL for ${repository.name}`}
            onClick={() => onCopy(repository.rsyncUrl, rsyncKey)}
          >
            {isRsyncCopied ? '✓' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="repo-card-footer">
        <button
          type="button"
          className="browse-action"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(repository);
          }}
        >
          Setup &amp; Browse {repository.name}
          <ArrowUpRightIcon small />
        </button>

        {isAdmin ? (
          <div className="admin-card-actions" onClick={(e) => e.stopPropagation()}>
            {onEdit ? (
              <button
                type="button"
                className="edit-repo-btn"
                aria-label={`Edit ${repository.name}`}
                onClick={() => onEdit(repository)}
              >
                Edit
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                className="delete-custom-btn"
                aria-label={`Remove ${repository.name}`}
                onClick={() => onDelete(repository.id)}
              >
                Remove
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
