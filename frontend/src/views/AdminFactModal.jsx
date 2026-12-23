/**
 * =============================================================================
 * VIEW COMPONENT: Admin Facility Specification Modal (AdminFactModal.jsx)
 * =============================================================================
 *
 * Allows authenticated Admins to edit or add the 4 Central Position facility
 * specification cards (`Core Facility`, `Avg Domestic Latency`, `Routing`,
 * `Connectivity`) and publish immediately to MongoDB for all visitors.
 */

'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRightIcon } from '@/views/BrandIcons';

const EMPTY_FACT = {
  label: '',
  value: '',
};

export default function AdminFactModal({
  isOpen,
  editingFact = null,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_FACT);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingFact) {
      setForm({
        label: editingFact.label || '',
        value: editingFact.value || '',
      });
    } else {
      setForm(EMPTY_FACT);
    }
    setErrorMessage('');
    setIsSaving(false);
  }, [isOpen, editingFact]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingFact);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage('');
    try {
      const res = await onSave(form);
      if (!res?.ok) {
        setErrorMessage(res?.error || 'Please check the specification fields.');
      }
    } catch {
      setErrorMessage('Failed to save facility specification.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fact-modal-title"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-sm">
        <div className="modal-header">
          <div>
            <div className="kicker">
              {isEditing ? 'ADMIN · EDIT FACILITY SPEC' : 'ADMIN · NEW FACILITY SPEC'}
            </div>
            <h3 id="fact-modal-title">
              {isEditing ? `Edit ${editingFact.label}` : 'Add Facility Specification'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close specification modal"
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
            <label htmlFor="fact-label-input">Specification Label *</label>
            <input
              id="fact-label-input"
              type="text"
              required
              placeholder="e.g., Core Facility, Routing, Connectivity"
              value={form.label}
              disabled={isSaving}
              autoFocus
              onChange={(e) => {
                setForm((p) => ({ ...p, label: e.target.value }));
                if (errorMessage) setErrorMessage('');
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="fact-value-input">Display Value *</label>
            <input
              id="fact-value-input"
              type="text"
              required
              placeholder="e.g., Bishalnagar, Kathmandu or 6–10ms"
              value={form.value}
              disabled={isSaving}
              onChange={(e) => {
                setForm((p) => ({ ...p, value: e.target.value }));
                if (errorMessage) setErrorMessage('');
              }}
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
              id="fact-save-btn"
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
