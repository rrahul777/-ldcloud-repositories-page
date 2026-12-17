/**
 * =============================================================================
 * MODEL LAYER: Repository Data, Schema, and Persistence (repositoryModel.js)
 * =============================================================================
 *
 * PLAIN-ENGLISH OVERVIEW (FOR NON-CODERS & BACKEND DEVELOPERS):
 * This file is the single source of truth for all repository data shown on the
 * page. Right now, it holds:
 *   1. The 6 initial real repository cards configured for https://mirror.ldcloudnp.com/
 *   2. Allowed badge, category, icon, and protocol options for the Add form
 *   3. Persistence functions that read/save user-added cards in browser localStorage
 *
 * BACKEND HANDOFF NOTE:
 * When connecting a real database/REST API later, ONLY update the storage methods
 * in this file (getRepositories, createRepository, deleteRepository,
 * resetRepositories). Neither `views/` nor `controllers/` need to change.
 */

export const STORAGE_KEY = 'ldcloud_repositories_v2';
export const STATS_STORAGE_KEY = 'ldcloud_mirror_stats_v1';

/**
 * Exact JSON data schema for every repository card.
 * Backend REST endpoints (GET /api/repositories, POST /api/repositories)
 * should return and accept objects matching this structure.
 *
 * @typedef {Object} RepositoryItem
 * @property {string} id - Unique URL-safe slug (e.g. "ubuntu", "almalinux")
 * @property {string} name - Display name of the repository (e.g. "Ubuntu")
 * @property {string} category - Distro family or stack tag (e.g. "Debian / APT")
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
 * @property {boolean} isCustom - True when added by a user through the UI modal
 */

export const BADGE_OPTIONS = [
  { value: 'official', label: 'Official mirror' },
  { value: 'public', label: 'Public mirror' },
  { value: 'community', label: 'Community mirror' },
];

export const CATEGORY_OPTIONS = [
  'Debian / APT',
  'Debian / ISO',
  'RHEL / DNF',
  'BSD / Firewall',
  'Alpine / APK',
  'Containers / Cloud',
  'Language / Toolchain',
  'Custom Package Repo',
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

/**
 * 6 authentic repository cards served via https://mirror.ldcloudnp.com/
 * ("repositories, one source." section).
 * @type {RepositoryItem[]}
 */
export const INITIAL_REPOSITORIES = [
  {
    id: 'ubuntu',
    name: 'Ubuntu',
    category: 'Debian / APT',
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
    category: 'RHEL / DNF',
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
    category: 'RHEL / DNF',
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
    category: 'BSD / Firewall',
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
    category: 'Debian / APT',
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
    category: 'Debian / ISO',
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

function cloneInitialRepositories() {
  return INITIAL_REPOSITORIES.map((repo) => ({
    ...repo,
    protocols: [...repo.protocols],
  }));
}

function slugifyName(name) {
  return String(name || 'repo')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom-repo';
}

function formatTodayDate() {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(now.getDate()).padStart(2, '0');
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  return `${day} ${month} ${year}`;
}

function deriveAlternateUrls(mirrorUrl, slug) {
  const clean = String(mirrorUrl || '').trim();
  if (!clean) {
    return {
      httpsUrl: `https://mirror.ldcloudnp.com/${slug}/`,
      httpUrl: `http://mirror.ldcloudnp.com/${slug}/`,
      rsyncUrl: `rsync://mirror.ldcloudnp.com/${slug}/`,
    };
  }

  const normalized = clean.endsWith('/') ? clean : `${clean}/`;
  const withoutScheme = normalized.replace(/^[a-z]+:\/\//i, '');
  const isRsync = /^rsync:\/\//i.test(normalized);
  const isHttpOnly = /^http:\/\//i.test(normalized);

  return {
    httpsUrl: isRsync ? `https://${withoutScheme}` : isHttpOnly ? normalized : normalized,
    httpUrl: `http://${withoutScheme}`,
    rsyncUrl: isRsync ? normalized : `rsync://${withoutScheme}`,
  };
}

function sanitizeUrlProtocol(url, fallback) {
  const clean = String(url || '').trim();
  if (/^(https?|rsync):\/\/\S+/i.test(clean)) {
    return clean;
  }
  return fallback;
}

/**
 * Load repositories from browser localStorage (or fall back to the 6 defaults).
 * Sanitizes stored URLs so untrusted storage writes cannot inject unsafe schemes.
 *
 * TODO (Backend Integration):
 * Replace with `const res = await fetch('/api/repositories'); return res.json();`
 *
 * @returns {RepositoryItem[]}
 */
function migrateMirrorDomain(value) {
  return typeof value === 'string'
    ? value
        .replace(/mirror\.hostarts\.dz/gi, 'mirror.ldcloudnp.com')
        .replace(/(https?:\/\/|rsync:\/\/)ldcloudnp\.com/gi, '$1mirror.ldcloudnp.com')
    : value;
}

export function getRepositories() {
  if (typeof window === 'undefined') {
    return cloneInitialRepositories();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return cloneInitialRepositories();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneInitialRepositories();
    }
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
      .map((item) => {
        const safeSlug = slugifyName(item.id || item.name);
        return {
          ...item,
          protocols: Array.isArray(item.protocols) ? item.protocols : ['HTTP', 'HTTPS', 'RSYNC'],
          httpsUrl: sanitizeUrlProtocol(
            migrateMirrorDomain(item.httpsUrl),
            `https://mirror.ldcloudnp.com/${safeSlug}/`
          ),
          httpUrl: sanitizeUrlProtocol(
            migrateMirrorDomain(item.httpUrl),
            `http://mirror.ldcloudnp.com/${safeSlug}/`
          ),
          rsyncUrl: sanitizeUrlProtocol(
            migrateMirrorDomain(item.rsyncUrl),
            `rsync://mirror.ldcloudnp.com/${safeSlug}/`
          ),
          syncCommand: migrateMirrorDomain(item.syncCommand),
          setupInstructions: migrateMirrorDomain(item.setupInstructions),
          browseUrl: sanitizeUrlProtocol(
            migrateMirrorDomain(item.browseUrl),
            `https://mirror.ldcloudnp.com/${safeSlug}/`
          ),
        };
      });
  } catch {
    return cloneInitialRepositories();
  }
}

/**
 * Save the repository list to localStorage.
 *
 * @param {RepositoryItem[]} repositories
 * @returns {RepositoryItem[]}
 */
export function saveRepositories(repositories) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(repositories));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }
  return repositories;
}

/**
 * Normalize user input and add a new repository card to persistence.
 *
 * TODO (Backend Integration):
 * Replace with `await fetch('/api/repositories', { method: 'POST', ... })`
 *
 * @param {Object} input
 * @param {RepositoryItem[]} currentList
 * @returns {{ created: RepositoryItem, repositories: RepositoryItem[] }}
 */
export function createRepository(input, currentList) {
  const existing = Array.isArray(currentList) ? currentList : getRepositories();
  const baseSlug = slugifyName(input.name);
  const existingIds = new Set(existing.map((r) => r.id));

  let uniqueId = baseSlug;
  let suffix = 2;
  while (existingIds.has(uniqueId)) {
    uniqueId = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const badge = BADGE_OPTIONS.some((b) => b.value === input.badge)
    ? input.badge
    : 'public';
  const badgeObj = BADGE_OPTIONS.find((b) => b.value === badge) || BADGE_OPTIONS[1];

  const protocols =
    Array.isArray(input.protocols) && input.protocols.length > 0
      ? input.protocols
      : ['HTTP', 'HTTPS', 'RSYNC'];

  const urls = deriveAlternateUrls(input.mirrorUrl, uniqueId);
  const customRsync = (input.rsyncUrl || '').trim() || urls.rsyncUrl;

  const syncCommandInput = (input.syncCommand || '').trim();
  const syncCommand = syncCommandInput.startsWith('rsync://')
    ? `rsync -avz --delete ${syncCommandInput} /var/spool/mirror/${uniqueId}/`
    : syncCommandInput || `rsync -avz --delete ${customRsync} /var/spool/mirror/${uniqueId}/`;

  const setupInstructions =
    (input.setupInstructions || '').trim() ||
    `# Configure package source for ${input.name.trim()}\n# Primary mirror URL:\n${urls.httpsUrl}\n\n# Local mirror sync command:\n${syncCommand}`;

  /** @type {RepositoryItem} */
  const created = {
    id: uniqueId,
    name: input.name.trim(),
    category: (input.category || '').trim() || 'Custom Package Repo',
    badge,
    badgeLabel: badgeObj.label,
    featured: Boolean(input.featured),
    iconKey: input.iconKey || 'package',
    description: input.description.trim(),
    size: (input.size || '').trim() || 'Custom',
    lastSynced: (input.lastSynced || '').trim() || formatTodayDate(),
    protocols,
    httpsUrl: urls.httpsUrl,
    httpUrl: urls.httpUrl,
    rsyncUrl: customRsync,
    syncCommand,
    setupSnippetTitle: `${input.name.trim()} Client Configuration`,
    setupInstructions,
    browseUrl: urls.httpsUrl,
    isCustom: true,
  };

  const repositories = [...existing, created];
  saveRepositories(repositories);

  return { created, repositories };
}

/**
 * Update an existing repository card (used in /admin edit mode).
 *
 * TODO (Backend Integration):
 * Replace with `await fetch(\`/api/repositories/\${id}\`, { method: 'PUT', ... })`
 *
 * @param {string} id
 * @param {Object} input
 * @param {RepositoryItem[]} currentList
 * @returns {{ updatedItem: RepositoryItem|null, repositories: RepositoryItem[] }}
 */
export function updateRepository(id, input, currentList) {
  const existing = Array.isArray(currentList) ? currentList : getRepositories();
  const target = existing.find((repo) => repo.id === id);
  if (!target) {
    return { updatedItem: null, repositories: existing };
  }

  const badge = BADGE_OPTIONS.some((b) => b.value === input.badge)
    ? input.badge
    : target.badge;
  const badgeObj = BADGE_OPTIONS.find((b) => b.value === badge) || BADGE_OPTIONS[1];

  const protocols =
    Array.isArray(input.protocols) && input.protocols.length > 0
      ? input.protocols
      : target.protocols;

  const urls = deriveAlternateUrls(input.mirrorUrl || target.httpsUrl, target.id);
  const customRsync = (input.rsyncUrl || '').trim() || urls.rsyncUrl;
  const syncCommandInput = (input.syncCommand || '').trim();
  const syncCommand = syncCommandInput
    ? syncCommandInput.startsWith('rsync://')
      ? `rsync -avz --delete ${syncCommandInput} /var/spool/mirror/${target.id}/`
      : syncCommandInput
    : target.syncCommand;

  /** @type {RepositoryItem} */
  const updatedItem = {
    ...target,
    name: (input.name || target.name).trim(),
    category: (input.category || target.category).trim(),
    badge,
    badgeLabel: badgeObj.label,
    iconKey: input.iconKey || target.iconKey,
    description: (input.description || target.description).trim(),
    size: (input.size || '').trim() || target.size,
    lastSynced: formatTodayDate(),
    protocols,
    httpsUrl: urls.httpsUrl,
    httpUrl: urls.httpUrl,
    rsyncUrl: customRsync,
    syncCommand,
    setupSnippetTitle: `${(input.name || target.name).trim()} Client Configuration`,
    setupInstructions:
      (input.setupInstructions || '').trim() || target.setupInstructions,
    browseUrl: urls.httpsUrl,
  };

  const repositories = existing.map((repo) => (repo.id === id ? updatedItem : repo));
  saveRepositories(repositories);

  return { updatedItem, repositories };
}

/**
 * Remove a repository by id.
 *
 * TODO (Backend Integration):
 * Replace with `await fetch(\`/api/repositories/\${id}\`, { method: 'DELETE' })`
 *
 * @param {string} id
 * @param {RepositoryItem[]} currentList
 * @returns {RepositoryItem[]}
 */
export function deleteRepository(id, currentList) {
  const existing = Array.isArray(currentList) ? currentList : getRepositories();
  const next = existing.filter((repo) => repo.id !== id);
  return saveRepositories(next);
}

/**
 * Reset the catalog back to the initial 6 repositories for mirror.ldcloudnp.com.
 *
 * TODO (Backend Integration):
 * Replace with `await fetch('/api/repositories/reset', { method: 'POST' })`
 *
 * @returns {RepositoryItem[]}
 */
export function resetRepositories() {
  const defaults = cloneInitialRepositories();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  return defaults;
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
 * Filter repository list by search text and badge/category filter.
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
      repo.category,
      repo.badgeLabel,
      repo.description,
      repo.httpsUrl,
      repo.rsyncUrl,
      repo.protocols.join(' '),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * =============================================================================
 * HERO SUMMARY STATS MODEL (Dynamic vs Fixed + Admin Editable/Addable)
 * =============================================================================
 *
 * Normal users see live dynamic calculations (`Repositories`, `Mirrored Total`,
 * `Official`) alongside the fixed `Network` (10 Gbps) & `Auto-sync` (Daily) cards.
 * Admins can edit any card or add/delete custom metrics.
 */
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

function cloneInitialStats() {
  return INITIAL_STATS_CARDS.map((card) => ({ ...card }));
}

export function getStatsCards() {
  if (typeof window === 'undefined') {
    return cloneInitialStats();
  }
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return cloneInitialStats();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return cloneInitialStats();
    return parsed;
  } catch {
    return cloneInitialStats();
  }
}

export function saveStatsCards(cards) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(cards));
    } catch {
      // Ignore storage access errors
    }
  }
  return cards;
}

export function createStatCard(input, currentCards) {
  const existing = Array.isArray(currentCards) ? currentCards : getStatsCards();
  const baseSlug = slugifyName(input.label || 'stat');
  const existingIds = new Set(existing.map((c) => c.id));
  let id = baseSlug;
  let suffix = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const created = {
    id,
    label: String(input.label || '').trim(),
    kind: STAT_KIND_OPTIONS.some((o) => o.value === input.kind) ? input.kind : 'fixed',
    fixedValue: String(input.fixedValue || '').trim() || '—',
    unit: String(input.unit || '').trim(),
    note: String(input.note || '').trim(),
    isCustom: true,
  };

  const cards = [...existing, created];
  saveStatsCards(cards);
  return { created, cards };
}

export function updateStatCard(id, input, currentCards) {
  const existing = Array.isArray(currentCards) ? currentCards : getStatsCards();
  const cards = existing.map((card) => {
    if (card.id !== id) return card;
    const nextKind = STAT_KIND_OPTIONS.some((o) => o.value === input.kind)
      ? input.kind
      : card.kind;
    return {
      ...card,
      label: String(input.label ?? card.label).trim() || card.label,
      kind: nextKind,
      fixedValue: String(input.fixedValue ?? card.fixedValue).trim(),
      unit: String(input.unit ?? card.unit).trim(),
      note: String(input.note ?? card.note).trim(),
    };
  });
  saveStatsCards(cards);
  return cards;
}

export function deleteStatCard(id, currentCards) {
  const existing = Array.isArray(currentCards) ? currentCards : getStatsCards();
  const cards = existing.filter((card) => card.id !== id);
  return saveStatsCards(cards);
}

export function resetStatsCards() {
  const defaults = cloneInitialStats();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STATS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  return defaults;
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
