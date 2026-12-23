/**
 * =============================================================================
 * VIEW COMPONENT: Admin Nepal Route Row Modal (AdminRouteModal.jsx)
 * =============================================================================
 *
 * Allows authenticated Admins to edit or add Nepal domestic route / latency
 * rows in the Central Position section (`models/asiaMapData.js`).
 */

'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRightIcon } from '@/views/BrandIcons';

const EMPTY_ROUTE = {
  city: '',
  distance: '',
  barPercent: 35,
  upstream: false,
};

export default function AdminRouteModal({
  isOpen,
  editingRoute = null,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_ROUTE);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRoute) {
      setForm({
        city: editingRoute.city || '',
        distance: editingRoute.distance || '',
        barPercent: Number(editingRoute.barPercent) || 35,
        upstream: Boolean(editingRoute.upstream),
      });
    } else {
      setForm(EMPTY_ROUTE);
    }
    setErrorMessage('');
    setIsSaving(false);
  }, [isOpen, editingRoute]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingRoute);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage('');
    try {
      const res = await onSave(form);
      if (!res?.ok) {
        setErrorMessage(res?.error || 'Please check the route fields.');
      }
    } catch {
      setErrorMessage('Failed to save route.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-modal-title"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-sm">
        <div className="modal-header">
          <div>
            <div className="kicker">
              {isEditing ? 'ADMIN · EDIT ROUTE' : 'ADMIN · NEW NEPAL ROUTE'}
            </div>
            <h3 id="route-modal-title">
              {isEditing ? `Edit ${editingRoute.city}` : 'Add Nepal Network Route'}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close route modal"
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
            <label htmlFor="route-city-input">Node / Peering Route *</label>
            <input
              id="route-city-input"
              type="text"
              required
              placeholder="e.g., Dharan / Koshi Ring"
              value={form.city}
              disabled={isSaving}
              onChange={(e) => {
                setForm((p) => ({ ...p, city: e.target.value }));
                if (errorMessage) setErrorMessage('');
              }}
            />
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="route-distance-input">Latency *</label>
              <input
                id="route-distance-input"
                type="text"
                required
                placeholder="e.g., 6–10 ms"
                value={form.distance}
                disabled={isSaving}
                onChange={(e) => {
                  setForm((p) => ({ ...p, distance: e.target.value }));
                  if (errorMessage) setErrorMessage('');
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="route-bar-input">Bar Width (%)</label>
              <input
                id="route-bar-input"
                type="number"
                min={8}
                max={96}
                value={form.barPercent}
                disabled={isSaving}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    barPercent: Number(e.target.value) || 30,
                  }))
                }
              />
            </div>
          </div>

          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={form.upstream}
              disabled={isSaving}
              onChange={(e) =>
                setForm((p) => ({ ...p, upstream: e.target.checked }))
              }
            />
            <span>Highlight as BGP / Core route (amber accent)</span>
          </label>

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
              id="route-save-btn"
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
