/**
 * =============================================================================
 * VIEW COMPONENT: Admin Repositories Table View (AdminRepositoryTable.jsx)
 * =============================================================================
 *
 * Rendered exclusively when logged in as Admin and "Table" view is active.
 * Gives administrators a full spreadsheet-style management table with copy,
 * setup preview, inline Edit, Delete, and quick "+ Add Repository" actions.
 */

'use client';

import { RepositoryIcon } from '@/views/BrandIcons';

export default function AdminRepositoryTable({
  repositories,
  copiedKey,
  onCopy,
  onSelect,
  onEdit,
  onDelete,
  onAddNew,
}) {
  return (
    <div className="admin-table-shell" id="admin-repo-table">
      <div className="admin-table-top">
        <div>
          <span className="kicker" style={{ marginBottom: 4 }}>
            ADMIN MANAGEMENT TABLE
          </span>
          <strong>
            {repositories.length}{' '}
            {repositories.length === 1 ? 'Repository' : 'Repositories'} indexed
          </strong>
        </div>
        <button
          type="button"
          className="btn lime compact"
          onClick={onAddNew}
        >
          + Add Row
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-repo-table">
          <thead>
            <tr>
              <th>Repository</th>
              <th>Tier</th>
              <th>Size</th>
              <th>Last Sync</th>
              <th>Protocols</th>
              <th>Mirror Endpoint</th>
              <th className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {repositories.map((repo) => {
              const urlKey = `table-url-${repo.id}`;
              const isUrlCopied = copiedKey === urlKey;

              return (
                <tr key={repo.id}>
                  <td>
                    <div className="table-repo-cell">
                      <span className="table-repo-icon">
                        <RepositoryIcon iconKey={repo.iconKey || repo.id} />
                      </span>
                      <div>
                        <button
                          type="button"
                          className="table-repo-title"
                          onClick={() => onSelect(repo)}
                        >
                          {repo.name}
                        </button>
                        <span className="table-repo-cat">{repo.category}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`card-badge ${repo.badge}`}>
                      {repo.badgeLabel}
                    </span>
                  </td>
                  <td className="mono-cell">{repo.size || '—'}</td>
                  <td className="mono-cell">{repo.lastSynced || 'Today'}</td>
                  <td>
                    <div className="table-protos">
                      {repo.protocols.map((proto) => (
                        <span key={proto} className="table-proto-chip">
                          {proto}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <div className="table-url-cell">
                      <span className="table-url-text" title={repo.httpsUrl}>
                        {repo.httpsUrl}
                      </span>
                      <button
                        type="button"
                        className={`copy-btn${isUrlCopied ? ' ok' : ''}`}
                        onClick={() => onCopy(repo.httpsUrl, urlKey)}
                      >
                        {isUrlCopied ? '✓' : 'Copy'}
                      </button>
                    </div>
                  </td>
                  <td className="col-actions">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => onSelect(repo)}
                      >
                        Setup
                      </button>
                      <button
                        type="button"
                        className="table-action-btn edit"
                        onClick={() => onEdit(repo)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="table-action-btn danger"
                        onClick={() => onDelete(repo.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
