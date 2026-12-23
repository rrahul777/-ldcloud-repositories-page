/**
 * =============================================================================
 * MODEL LAYER: Repository & Summary Stats API Model (repositoryModel.js)
 * =============================================================================
 *
 * Single source of truth for repository schemas, initial fallback display
 * definitions, metric calculators, and MongoDB-backed REST API calls.
 * Zero `localStorage` persistence — every read and mutation syncs with the
 * backend database so edits publish immediately to all users on all devices.
 */

import { apiRequest } from '@/models/apiClient';

/**
 * @typedef {Object} RepositoryItem
 * @property {string} id - Unique URL-safe slug (e.g. "ubuntu", "almalinux")
 * @property {string} name - Display name of the repository (e.g. "Ubuntu")
 * @property {'official'|'public'|'community'} badge - Mirror trust tier
 * @property {string} badgeLabel - Human-readable badge text (e.g. "Official mirror")
 * @property {boolean} featured - Highlights the card with LD Cloud's featured accent
 * @property {string} iconKey - Icon identifier rendered by BrandIcons.jsx
 * @property {string} description - Short summary of packages & supported releases
 * @property {string} size - Mirrored storage footprint (e.g. "4.7 TB")
 * @property {string} lastSynced - Last upstream sync date string (e.g. "19 Aug 2026")
 * @property {string[]} protocols - Supported endpoints (e.g. ["HTTP", "HTTPS", "RSYNC"])
 * @property {string} httpsUrl - Primary HTTPS mirror endpoint
 * @property {string} httpUrl - Plain HTTP mirror endpoint
 * @property {string} rsyncUrl - rsync daemon URL
 * @property {string} syncCommand - Full CLI command to mirror/sync this repository
 * @property {string} setupSnippetTitle - Label for package manager configuration
 * @property {string} setupInstructions - Copy-pasteable client setup instructions
 * @property {string} browseUrl - Directory browse link
 * @property {boolean} isCustom - True when added by an admin through the UI modal
 */

export const BADGE_OPTIONS = [
  { value: 'official', label: 'Official mirror' },
  { value: 'public', label: 'Public mirror' },
  { value: 'community', label: 'Community mirror' },
];

export const PROTOCOL_OPTIONS = ['HTTP', 'HTTPS', 'RSYNC'];

export const ICON_OPTIONS = [
  { key: 'ubuntu', label: 'Ubuntu' },
  { key: 'almalinux', label: 'AlmaLinux' },
  { key: 'rockylinux', label: 'Rocky Linux' },
  { key: 'opnsense', label: 'OPNsense' },
  { key: 'debian', label: 'Debian' },
  { key: 'debian-cd', label: 'Debian CD/ISO' },
  { key: 'alpine', label: 'Alpine Linux' },
  { key: 'docker', label: 'Container' },
  { key: 'server', label: 'Server Stack' },
  { key: 'package', label: 'Package Archive' },
  { key: 'terminal', label: 'CLI / Toolchain' },
];

export const INITIAL_REPOSITORIES = [
  {
    id: 'ubuntu',
    name: 'Ubuntu',
    badge: 'official',
    badgeLabel: 'Official mirror',
    featured: true,
    iconKey: 'ubuntu',
    description:
      'Official Ubuntu archive mirror, listed on Launchpad. Full archive, every supported release.',
    size: '4.7 TB',
    lastSynced: '19 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/ubuntu/',
    httpUrl: 'http://mirror.ldcloudnp.com/ubuntu/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/ubuntu/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/ubuntu/ /var/spool/mirror/ubuntu/',
    setupSnippetTitle: 'Debian / Ubuntu (/etc/apt/sources.list)',
    setupInstructions: `# /etc/apt/sources.list
deb https://mirror.ldcloudnp.com/ubuntu noble main universe multiverse
deb https://mirror.ldcloudnp.com/ubuntu noble-updates main universe multiverse
deb https://mirror.ldcloudnp.com/ubuntu noble-security main universe multiverse`,
    browseUrl: 'https://mirror.ldcloudnp.com/ubuntu/',
    isCustom: false,
  },
  {
    id: 'almalinux',
    name: 'AlmaLinux',
    badge: 'official',
    badgeLabel: 'Official mirror',
    featured: false,
    iconKey: 'almalinux',
    description: 'RHEL-compatible enterprise Linux. Full tree, all releases.',
    size: '1.5 TB',
    lastSynced: '19 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/almalinux/',
    httpUrl: 'http://mirror.ldcloudnp.com/almalinux/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/almalinux/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/almalinux/ /var/spool/mirror/almalinux/',
    setupSnippetTitle: 'RHEL family (/etc/yum.repos.d/almalinux.repo)',
    setupInstructions: `# AlmaLinux BaseOS / AppStream baseurl
baseurl=https://mirror.ldcloudnp.com/almalinux/$releasever/BaseOS/$basearch/os/
baseurl=https://mirror.ldcloudnp.com/almalinux/$releasever/AppStream/$basearch/os/`,
    browseUrl: 'https://mirror.ldcloudnp.com/almalinux/',
    isCustom: false,
  },
  {
    id: 'rockylinux',
    name: 'Rocky Linux',
    badge: 'official',
    badgeLabel: 'Official mirror',
    featured: false,
    iconKey: 'rockylinux',
    description: 'RHEL-compatible enterprise Linux, x86_64.',
    size: '646 GB',
    lastSynced: '19 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/rockylinux/',
    httpUrl: 'http://mirror.ldcloudnp.com/rockylinux/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/rockylinux/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/rockylinux/ /var/spool/mirror/rockylinux/',
    setupSnippetTitle: 'Rocky Linux (/etc/yum.repos.d/rocky.repo)',
    setupInstructions: `# Rocky Linux BaseOS baseurl
baseurl=https://mirror.ldcloudnp.com/rockylinux/$releasever/BaseOS/$basearch/os/
baseurl=https://mirror.ldcloudnp.com/rockylinux/$releasever/AppStream/$basearch/os/`,
    browseUrl: 'https://mirror.ldcloudnp.com/rockylinux/',
    isCustom: false,
  },
  {
    id: 'opnsense',
    name: 'OPNsense',
    badge: 'official',
    badgeLabel: 'Official mirror',
    featured: false,
    iconKey: 'opnsense',
    description: 'FreeBSD-based firewall — packages, sets and images.',
    size: '233 GB',
    lastSynced: '19 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/opnsense/',
    httpUrl: 'http://mirror.ldcloudnp.com/opnsense/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/opnsense/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/opnsense/ /var/spool/mirror/opnsense/',
    setupSnippetTitle: 'OPNsense Firmware & Package Mirror',
    setupInstructions: `# OPNsense Web UI: System -> Firmware -> Settings -> Mirror
Mirror URL: https://mirror.ldcloudnp.com/opnsense/
# CLI update check:
opnsense-update -M https://mirror.ldcloudnp.com/opnsense/`,
    browseUrl: 'https://mirror.ldcloudnp.com/opnsense/',
    isCustom: false,
  },
  {
    id: 'debian',
    name: 'Debian',
    badge: 'public',
    badgeLabel: 'Public mirror',
    featured: false,
    iconKey: 'debian',
    description: 'trixie · bookworm · bullseye — amd64 + arm64.',
    size: '1.1 TB',
    lastSynced: '19 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/debian/',
    httpUrl: 'http://mirror.ldcloudnp.com/debian/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/debian/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/debian/ /var/spool/mirror/debian/',
    setupSnippetTitle: 'Debian (/etc/apt/sources.list)',
    setupInstructions: `# /etc/apt/sources.list
deb https://mirror.ldcloudnp.com/debian trixie main contrib non-free-firmware
deb https://mirror.ldcloudnp.com/debian bookworm main contrib non-free-firmware`,
    browseUrl: 'https://mirror.ldcloudnp.com/debian/',
    isCustom: false,
  },
  {
    id: 'debian-cd',
    name: 'Debian CD/ISO',
    badge: 'public',
    badgeLabel: 'Public mirror',
    featured: false,
    iconKey: 'debian-cd',
    description: 'Current installer and live ISO images, amd64.',
    size: '56 GB',
    lastSynced: '18 Aug 2026',
    protocols: ['HTTP', 'HTTPS', 'RSYNC'],
    httpsUrl: 'https://mirror.ldcloudnp.com/debian-cd/',
    httpUrl: 'http://mirror.ldcloudnp.com/debian-cd/',
    rsyncUrl: 'rsync://mirror.ldcloudnp.com/debian-cd/',
    syncCommand:
      'rsync -avz --delete rsync://mirror.ldcloudnp.com/debian-cd/ /var/spool/mirror/debian-cd/',
    setupSnippetTitle: 'Debian CD/ISO (ISO Images & Checksums)',
    setupInstructions: `# Download Debian netinst / live ISO images (amd64)
wget https://mirror.ldcloudnp.com/debian-cd/current/amd64/iso-cd/

# Mirror ISO archive via rsync
rsync -avz --delete rsync://mirror.ldcloudnp.com/debian-cd/ /var/spool/mirror/debian-cd/`,
    browseUrl: 'https://mirror.ldcloudnp.com/debian-cd/',
    isCustom: false,
  },
];

export const STAT_KIND_OPTIONS = [
  { value: 'fixed', label: 'Static / Fixed value' },
  { value: 'dynamic_count', label: 'Dynamic: Total Repositories' },
  { value: 'dynamic_size', label: 'Dynamic: Mirrored Total Storage' },
  { value: 'dynamic_official', label: 'Dynamic: Official Mirrors Count' },
];

export const INITIAL_STATS_CARDS = [
  {
    id: 'repositories',
    label: 'Repositories',
    kind: 'dynamic_count',
    fixedValue: '',
    unit: '',
    note: 'Live catalog count',
    isCustom: false,
  },
  {
    id: 'mirrored-total',
    label: 'Mirrored Total',
    kind: 'dynamic_size',
    fixedValue: '',
    unit: '',
    note: 'Live total size',
    isCustom: false,
  },
  {
    id: 'official-mirrors',
    label: 'Official',
    kind: 'dynamic_official',
    fixedValue: '',
    unit: 'mirrors',
    note: 'Upstream listed',
    isCustom: false,
  },
  {
    id: 'network',
    label: 'Network',
    kind: 'fixed',
    fixedValue: '10',
    unit: 'Gbps',
    note: 'Fixed public uplink',
    isCustom: false,
  },
  {
    id: 'auto-sync',
    label: 'Auto-sync',
    kind: 'fixed',
    fixedValue: 'Daily',
    unit: '',
    note: 'Automated pull cycle',
    isCustom: false,
  },
];

export async function fetchCatalog() {
  const res = await apiRequest('/api/catalog');
  if (!res.ok || !res.data) {
    return {
      ok: false,
      error: res.error || 'Failed to load catalog from backend.',
    };
  }
  return {
    ok: true,
    repositories: Array.isArray(res.data.repositories) ? res.data.repositories : [],
    stats: Array.isArray(res.data.stats) ? res.data.stats : [],
    routes: Array.isArray(res.data.routes) ? res.data.routes : [],
    facts: Array.isArray(res.data.facts) ? res.data.facts : [],
    updatedAt: res.data.updatedAt || null,
  };
}

export async function createRepository(input) {
  const res = await apiRequest('/api/repositories', {
    method: 'POST',
    body: input,
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to create repository.' };
  }
  return {
    ok: true,
    created: res.data.repository,
    repositories: res.data.repositories,
  };
}

export async function updateRepository(id, input) {
  const res = await apiRequest(`/api/repositories/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: input,
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to update repository.' };
  }
  return {
    ok: true,
    updatedItem: res.data.repository,
    repositories: res.data.repositories,
  };
}

export async function deleteRepository(id) {
  const res = await apiRequest(`/api/repositories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to remove repository.' };
  }
  return {
    ok: true,
    repositories: res.data.repositories,
  };
}

export async function resetRepositories() {
  const res = await apiRequest('/api/repositories/reset', {
    method: 'POST',
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to reset repositories.' };
  }
  return {
    ok: true,
    repositories: res.data.repositories,
  };
}

export async function createStatCard(input) {
  const res = await apiRequest('/api/stats', {
    method: 'POST',
    body: input,
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to create metric card.' };
  }
  return {
    ok: true,
    created: res.data.stat,
    cards: res.data.stats,
  };
}

export async function updateStatCard(id, input) {
  const res = await apiRequest(`/api/stats/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: input,
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to update metric card.' };
  }
  return {
    ok: true,
    cards: res.data.stats,
  };
}

export async function deleteStatCard(id) {
  const res = await apiRequest(`/api/stats/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to remove metric card.' };
  }
  return {
    ok: true,
    cards: res.data.stats,
  };
}

export async function resetStatsCards() {
  const res = await apiRequest('/api/stats/reset', {
    method: 'POST',
  });
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.error || 'Failed to reset summary metrics.' };
  }
  return {
    ok: true,
    cards: res.data.stats,
  };
}

/**
 * Parse a human size string (e.g. "4.7 TB", "646 GB") into gigabytes.
 * @param {string} sizeStr
 * @returns {number}
 */
export function parseSizeToGB(sizeStr) {
  if (!sizeStr) return 0;
  const match = String(sizeStr).trim().match(/^([\d.,]+)\s*(PB|TB|GB|MB|KB)?$/i);
  if (!match) return 0;
  const numeric = parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(numeric)) return 0;
  const unit = (match[2] || 'GB').toUpperCase();
  if (unit === 'PB') return numeric * 1000 * 1000;
  if (unit === 'TB') return numeric * 1000;
  if (unit === 'MB') return numeric / 1000;
  if (unit === 'KB') return numeric / 1000000;
  return numeric;
}

/**
 * Sum the storage size of all active repositories to calculate "Mirrored total".
 * @param {RepositoryItem[]} repositories
 * @returns {{ value: string, unit: string, formatted: string, totalGB: number }}
 */
export function calculateMirroredTotal(repositories) {
  const list = Array.isArray(repositories) ? repositories : [];
  const totalGB = list.reduce((sum, repo) => sum + parseSizeToGB(repo.size), 0);

  if (totalGB >= 1000) {
    const tb = (totalGB / 1000).toFixed(1).replace(/\.0$/, '');
    return { value: tb, unit: 'TB', formatted: `${tb} TB`, totalGB };
  }
  const gb = Math.round(totalGB);
  return { value: String(gb), unit: 'GB', formatted: `${gb} GB`, totalGB };
}

/**
 * Filter repository list by search text and badge tier filter.
 *
 * @param {RepositoryItem[]} repositories
 * @param {{ query?: string, badge?: string }} filters
 * @returns {RepositoryItem[]}
 */
export function filterRepositories(repositories, { query = '', badge = 'all' } = {}) {
  const q = query.trim().toLowerCase();

  return repositories.filter((repo) => {
    const matchesBadge =
      badge === 'all' ||
      (badge === 'custom' ? Boolean(repo.isCustom) : repo.badge === badge);

    if (!matchesBadge) return false;
    if (!q) return true;

    const haystack = [
      repo.name,
      repo.badgeLabel,
      repo.description,
      repo.httpsUrl,
      repo.rsyncUrl,
      Array.isArray(repo.protocols) ? repo.protocols.join(' ') : '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Resolve the displayed value and unit for a hero stat card.
 * @param {Object} card
 * @param {{ repositories: RepositoryItem[], mirroredTotal: { value: string, unit: string }, officialCount: number }} metrics
 */
export function resolveStatCardDisplay(card, { repositories, mirroredTotal, officialCount }) {
  if (card.kind === 'dynamic_count') {
    return { value: String(repositories.length), unit: card.unit || '', isDynamic: true };
  }
  if (card.kind === 'dynamic_size') {
    return { value: mirroredTotal.value, unit: card.unit || mirroredTotal.unit, isDynamic: true };
  }
  if (card.kind === 'dynamic_official') {
    return { value: String(officialCount), unit: card.unit || '', isDynamic: true };
  }
  return { value: card.fixedValue || '—', unit: card.unit || '', isDynamic: false };
}
