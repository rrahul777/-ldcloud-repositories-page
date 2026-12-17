/**
 * =============================================================================
 * VIEW HELPER: Inline SVG Icons & Distro Marks (BrandIcons.jsx)
 * =============================================================================
 *
 * Matches http://163.128.128.206:3000/ exact inline SVG style:
 *   viewBox="0 0 24 24", fill="none", stroke="currentColor", strokeWidth="1.5",
 *   strokeLinecap="round", strokeLinejoin="round", className="icon"
 */

'use client';

import { Fragment } from 'react';

export function SplitWords({ text, offset = 0, accent = false }) {
  const words = String(text).split(' ');
  return words.map((word, idx) => (
    <Fragment key={`${word}-${idx}`}>
      <span className="split-word-mask">
        <span
          className={`split-word${accent ? ' is-accent' : ''}`}
          style={{ '--wi': offset + idx }}
        >
          {word}
        </span>
      </span>
      {idx < words.length - 1 ? ' ' : ''}
    </Fragment>
  ));
}

export function ArrowUpRightIcon({ small = false }) {
  return (
    <span className="arrow" aria-hidden="true">
      <svg
        className={small ? 'icon small' : 'icon'}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 19 19 5M5 5h14v14" />
      </svg>
    </span>
  );
}

export function SearchIcon() {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

export function PlusIcon({ small = false }) {
  return (
    <svg
      className={small ? 'icon small' : 'icon'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ResetIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function LogoutIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function TableIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M9 4v16" />
    </svg>
  );
}

export function GridIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function EyeIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function EyeOffIcon() {
  return (
    <svg
      className="icon small"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 8 10 8a17.3 17.3 0 0 1-3.16 4.19" />
      <path d="M6.61 6.61A16.9 16.9 0 0 0 2 12s3.5 6.5 10 6.5a9.9 9.9 0 0 0 4.39-1.01" />
      <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

export function RepositoryIcon({ iconKey }) {
  switch (iconKey) {
    case 'ubuntu':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="5.5" />
          <circle cx="12" cy="3.5" r="1.5" fill="currentColor" />
          <circle cx="4.8" cy="16.2" r="1.5" fill="currentColor" />
          <circle cx="19.2" cy="16.2" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'almalinux':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m12 3 8.5 5v8L12 21l-8.5-5V8Z" />
          <path d="M12 12 20.5 8M12 12 3.5 8M12 12v9" />
        </svg>
      );
    case 'rockylinux':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 19 10 7l4 6 3-4 4 10Z" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
    case 'opnsense':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5Z" />
          <path d="m8 11 3 3 5-6" />
        </svg>
      );
    case 'debian':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 13a2 2 0 1 0-2-2c0 2.5 2.2 4.2 4.6 3.7A5.5 5.5 0 0 0 18.5 9c0-3.6-3-6.2-6.7-6-4 .2-7.3 3.7-7.3 8 0 5.2 4.1 9.4 9.5 9.8" />
        </svg>
      );
    case 'debian-cd':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2.6" />
          <path d="M12 3a9 9 0 0 1 6.4 2.6" />
          <path d="M5.6 18.4A9 9 0 0 1 3 12" />
        </svg>
      );
    case 'alpine':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 18 9.5 7l4.2 6.8L16.5 10 21 18Z" />
          <path d="M7.5 11.5 9.5 13l2-1.5" />
        </svg>
      );
    case 'docker':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="10" width="4" height="4" rx="0.5" />
          <rect x="8" y="10" width="4" height="4" rx="0.5" />
          <rect x="13" y="10" width="4" height="4" rx="0.5" />
          <rect x="8" y="5" width="4" height="4" rx="0.5" />
          <path d="M2 15h17c1.7 0 3-1 3-2.5 0-1-.5-1.8-1.5-2.2" />
        </svg>
      );
    case 'server':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="3" width="16" height="7" rx="2" />
          <rect x="4" y="14" width="16" height="7" rx="2" />
          <path d="M8 6.5h.01M8 17.5h.01M12 6.5h5M12 17.5h5" />
        </svg>
      );
    case 'terminal':
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18" />
        </svg>
      );
    case 'package':
    default:
      return (
        <svg
          className="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5" />
        </svg>
      );
  }
}
