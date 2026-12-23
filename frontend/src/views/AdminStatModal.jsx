/**
 * =============================================================================
 * VIEW COMPONENT: Admin Summary Stat Card Modal (AdminStatModal.jsx)
 * =============================================================================
 *
 * Allows authenticated Admins to edit any Hero summary card (including the
 * "Network 10 Gbps" card that stays fixed for public users) or add new cards.
 */

'use client';

import { useEffect, useState } from 'react';
import { STAT_KIND_OPTIONS } from '@/models/repositoryModel';
import { ArrowUpRightIcon } from '@/views/BrandIcons';

const EMPTY_STAT = {
  label: '',
  kind: 'fixed',
  fixedValue: '',
  unit: '',
  note: '',
};

export default function AdminStatModal({
  isOpen,
  editingStat = null,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_STAT);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStat) {
      setForm({
        label: editingStat.label || '',
        kind: editingStat.kind || 'fixed',
        fixedValue: editingStat.fixedValue || '',
        unit: editingStat.unit || '',
        note: editingStat.note || '',
      });
    } else {
      setForm(EMPTY_STAT);
    }
    setErrorMessage('');
    setIsSaving(false);
  }, [isOpen, editingStat]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingStat);
  const isDynamicKind = form.kind !== 'fixed';

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage('');
    try {
      const res = await onSave(form);
      if (!res?.ok) {
        setErrorMessage(res?.error || 'Please check the metric fields.');
      }
    } catch {
      setErrorMessage('Failed to save metric card.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stat-modal-title"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-sm">
        <div className="modal-header">
          <div>
            <div className="kicker">
              {isEditing ? 'ADMIN · EDIT METRIC CARD' : 'ADMIN · NEW METRIC CARD'}
            </div>
            <h3 id="stat-modal-title">
              {isEditing ? `Edit ${editingStat.label}` : 'Add Hero Summary Card'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close metric modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body" noValidate>
          {errorMessage ? (
            <div className="form-error" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="stat-label-input">Card Label *</label>
            <input
              id="stat-label-input"
              type="text"
              required
              placeholder="e.g., Network, Bandwidth, Mirrors"
              value={form.label}
              disabled={isSaving}
              onChange={(e) => {
                setForm((p) => ({ ...p, label: e.target.value }));
                if (errorMessage) setErrorMessage('');
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="stat-kind-select">Calculation Mode *</label>
            <select
              id="stat-kind-select"
              value={form.kind}
              disabled={isSaving}
              onChange={(e) => {
                setForm((p) => ({ ...p, kind: e.target.value }));
                if (errorMessage) setErrorMessage('');
              }}
            >
              {STAT_KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {!isDynamicKind ? (
            <div className="field-grid">
              <div className="field">
                <label htmlFor="stat-value-input">Display Value *</label>
                <input
                  id="stat-value-input"
                  type="text"
                  required
                  placeholder="e.g., 10 or Daily"
                  value={form.fixedValue}
                  disabled={isSaving}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, fixedValue: e.target.value }));
                    if (errorMessage) setErrorMessage('');
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="stat-unit-input">Unit (optional)</label>
                <input
                  id="stat-unit-input"
                  type="text"
                  placeholder="e.g., Gbps, ms, TB"
                  value={form.unit}
                  disabled={isSaving}
                  onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                />
              </div>
            </div>
          ) : (
            <div className="field">
              <label htmlFor="stat-unit-input">Unit Override (optional)</label>
              <input
                id="stat-unit-input"
                type="text"
                placeholder="Auto-calculated live from repositories"
                value={form.unit}
                disabled={isSaving}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="stat-note-input">Note (optional)</label>
            <input
              id="stat-note-input"
              type="text"
              placeholder="e.g., Carrier-neutral BGP uplink"
              value={form.note}
              disabled={isSaving}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
            />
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
              id="stat-save-btn"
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
