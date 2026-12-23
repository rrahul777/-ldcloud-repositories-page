/**
 * =============================================================================
 * VIEW COMPONENT: Admin Add / Edit Repository Modal (AddRepositoryModal.jsx)
 * =============================================================================
 *
 * Used strictly when signed in as Admin on `/admin` to create or update a
 * repository entry directly in MongoDB so all users see changes immediately.
 */

'use client';

import { useEffect, useState } from 'react';
import {
  BADGE_OPTIONS,
  ICON_OPTIONS,
  PROTOCOL_OPTIONS,
} from '@/models/repositoryModel';
import { ArrowUpRightIcon, RepositoryIcon } from '@/views/BrandIcons';

const DEFAULT_FORM = {
  name: '',
  badge: 'official',
  description: '',
  mirrorUrl: '',
  syncCommand: '',
  size: '',
  iconKey: 'package',
  protocols: ['HTTP', 'HTTPS', 'RSYNC'],
  setupInstructions: '',
};

export default function AddRepositoryModal({
  isOpen,
  editingRepo = null,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRepo) {
      setForm({
        name: editingRepo.name || '',
        badge: editingRepo.badge || 'official',
        description: editingRepo.description || '',
        mirrorUrl: editingRepo.httpsUrl || editingRepo.httpUrl || '',
        syncCommand: editingRepo.syncCommand || '',
        size: editingRepo.size || '',
        iconKey: editingRepo.iconKey || 'package',
        protocols:
          Array.isArray(editingRepo.protocols) && editingRepo.protocols.length > 0
            ? [...editingRepo.protocols]
            : ['HTTP', 'HTTPS', 'RSYNC'],
        setupInstructions: editingRepo.setupInstructions || '',
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setErrorMessage('');
    setIsSaving(false);
  }, [isOpen, editingRepo]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingRepo);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMessage) setErrorMessage('');
  }

  function toggleProtocol(proto) {
    setForm((prev) => {
      const exists = prev.protocols.includes(proto);
      const next = exists
        ? prev.protocols.filter((p) => p !== proto)
        : [...prev.protocols, proto];
      return {
        ...prev,
        protocols: next.length > 0 ? next : [proto],
      };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage('');
    try {
      const result = await onSave(form);
      if (!result?.ok) {
        setErrorMessage(result?.error || 'Failed to save repository changes.');
      }
    } catch {
      setErrorMessage('Failed to save repository changes.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-repo-title"
      >
        <div className="modal-header">
          <div>
            <div className="kicker">
              {isEditing ? 'ADMIN · EDIT ENTRY' : 'ADMIN · INSTANT CATALOG ENTRY'}
            </div>
            <h3 id="add-repo-title">
              {isEditing ? `Edit ${editingRepo.name}` : 'Add Repository'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            title="Close"
          >
            ✕
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} noValidate>
          {errorMessage ? (
            <div className="form-error" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="repo-name">Repository Name *</label>
            <input
              id="repo-name"
              type="text"
              placeholder="e.g. EPEL, Docker CE, Arch Linux"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              disabled={isSaving}
              autoFocus
              required
            />
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="repo-badge">Mirror Badge</label>
              <select
                id="repo-badge"
                value={form.badge}
                onChange={(e) => updateField('badge', e.target.value)}
                disabled={isSaving}
              >
                {BADGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="repo-size">Estimated Size (optional)</label>
              <input
                id="repo-size"
                type="text"
                placeholder="e.g. 87 GB or 2.0 TB"
                value={form.size}
                onChange={(e) => updateField('size', e.target.value)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="repo-description">Description *</label>
            <textarea
              id="repo-description"
              placeholder="Describe mirrored packages, supported architectures, or upstream source..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              disabled={isSaving}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="repo-url">Mirror URL *</label>
            <input
              id="repo-url"
              type="url"
              placeholder="https://mirror.ldcloudnp.com/epel/"
              value={form.mirrorUrl}
              onChange={(e) => updateField('mirrorUrl', e.target.value)}
              disabled={isSaving}
              required
            />
            <p className="field-hint">
              HTTP and rsync mirror endpoints are automatically generated if omitted.
            </p>
          </div>

          <div className="field">
            <label>Supported Protocols</label>
            <div className="check-row">
              {PROTOCOL_OPTIONS.map((proto) => {
                const selected = form.protocols.includes(proto);
                return (
                  <button
                    key={proto}
                    type="button"
                    className={`check-chip${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    disabled={isSaving}
                    onClick={() => toggleProtocol(proto)}
                  >
                    <span>{selected ? '✓' : '+'}</span>
                    <span>{proto}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="repo-sync-cmd">Protocol / Sync Command (optional)</label>
            <input
              id="repo-sync-cmd"
              type="text"
              placeholder="rsync -avz --delete rsync://mirror.ldcloudnp.com/epel/ /var/spool/mirror/epel/"
              value={form.syncCommand}
              onChange={(e) => updateField('syncCommand', e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="field">
            <label>Icon / Emblem</label>
            <div className="icon-picker">
              {ICON_OPTIONS.map((item) => {
                const selected = form.iconKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`icon-option${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    disabled={isSaving}
                    onClick={() => updateField('iconKey', item.key)}
                  >
                    <RepositoryIcon iconKey={item.key} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn ghost compact"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              id="repo-save-btn"
              className="btn lime compact"
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : 'Save & Publish'}
              <ArrowUpRightIcon small />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
