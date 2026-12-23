import FacilityFact from './FacilityFact.js';
import PeeringRoute from './PeeringRoute.js';
import Repository from './Repository.js';
import StatCard from './StatCard.js';

export const DEFAULT_REPOSITORIES = [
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
    order: 0,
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
    order: 1,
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
    order: 2,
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
    order: 3,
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
    order: 4,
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
    order: 5,
  },
];

export const DEFAULT_STATS_CARDS = [
  {
    id: 'repositories',
    label: 'Repositories',
    kind: 'dynamic_count',
    fixedValue: '',
    unit: '',
    note: 'Live catalog count',
    isCustom: false,
    order: 0,
  },
  {
    id: 'mirrored-total',
    label: 'Mirrored Total',
    kind: 'dynamic_size',
    fixedValue: '',
    unit: '',
    note: 'Live total size',
    isCustom: false,
    order: 1,
  },
  {
    id: 'official-mirrors',
    label: 'Official',
    kind: 'dynamic_official',
    fixedValue: '',
    unit: 'mirrors',
    note: 'Upstream listed',
    isCustom: false,
    order: 2,
  },
  {
    id: 'network',
    label: 'Network',
    kind: 'fixed',
    fixedValue: '10',
    unit: 'Gbps',
    note: 'Fixed public uplink',
    isCustom: false,
    order: 3,
  },
  {
    id: 'auto-sync',
    label: 'Auto-sync',
    kind: 'fixed',
    fixedValue: 'Daily',
    unit: '',
    note: 'Automated pull cycle',
    isCustom: false,
    order: 4,
  },
];

export const DEFAULT_PEERING_ROUTES = [
  {
    id: 'ktm-valley',
    city: 'Kathmandu Valley · Local IX',
    siteId: 'kathmandu',
    distance: '1–4 ms',
    barPercent: 12,
    upstream: false,
    order: 0,
  },
  {
    id: 'chitwan',
    city: 'Chitwan / Hetauda Ring',
    siteId: 'chitwan',
    distance: '6–9 ms',
    barPercent: 22,
    upstream: false,
    order: 1,
  },
  {
    id: 'pokhara',
    city: 'Pokhara POP · Western',
    siteId: 'pokhara',
    distance: '10–14 ms',
    barPercent: 32,
    upstream: false,
    order: 2,
  },
  {
    id: 'janakpur',
    city: 'Janakpur · Madhesh Ring',
    siteId: 'janakpur',
    distance: '11–15 ms',
    barPercent: 36,
    upstream: false,
    order: 3,
  },
  {
    id: 'birgunj-butwal',
    city: 'Birgunj / Butwal Corridor',
    siteId: 'birgunj',
    distance: '12–16 ms',
    barPercent: 42,
    upstream: false,
    order: 4,
  },
  {
    id: 'biratnagar',
    city: 'Biratnagar · Eastern Ring',
    siteId: 'biratnagar',
    distance: '14–18 ms',
    barPercent: 50,
    upstream: false,
    order: 5,
  },
  {
    id: 'nepalgunj',
    city: 'Nepalgunj · Far-West',
    siteId: 'nepalgunj',
    distance: '16–20 ms',
    barPercent: 60,
    upstream: false,
    order: 6,
  },
  {
    id: 'bgp-core',
    city: 'LD Cloud Multi-ISP BGP Core',
    siteId: 'kathmandu',
    distance: '99.99% SLA',
    barPercent: 86,
    upstream: true,
    order: 7,
  },
];

export const DEFAULT_FACILITY_FACTS = [
  {
    id: 'core-facility',
    label: 'Core Facility',
    value: 'Bishalnagar, Kathmandu',
    order: 0,
  },
  {
    id: 'avg-domestic-latency',
    label: 'Avg Domestic Latency',
    value: '6–10ms',
    order: 1,
  },
  {
    id: 'routing',
    label: 'Routing',
    value: 'Carrier-neutral · BGP-ready',
    order: 2,
  },
  {
    id: 'connectivity',
    label: 'Connectivity',
    value: 'Multi-ISP · 10G/40G · IPv4/IPv6',
    order: 3,
  },
];

/**
 * Idempotently seed each MongoDB collection ONLY if it is currently empty.
 */
export async function seedDefaults() {
  const [repoCount, statCount, routeCount, factCount] = await Promise.all([
    Repository.countDocuments(),
    StatCard.countDocuments(),
    PeeringRoute.countDocuments(),
    FacilityFact.countDocuments(),
  ]);

  if (repoCount === 0) {
    await Repository.insertMany(DEFAULT_REPOSITORIES);
    console.log(`[Seed] Inserted ${DEFAULT_REPOSITORIES.length} default repositories`);
  }

  if (statCount === 0) {
    await StatCard.insertMany(DEFAULT_STATS_CARDS);
    console.log(`[Seed] Inserted ${DEFAULT_STATS_CARDS.length} default hero stats`);
  }

  if (routeCount === 0) {
    await PeeringRoute.insertMany(DEFAULT_PEERING_ROUTES);
    console.log(`[Seed] Inserted ${DEFAULT_PEERING_ROUTES.length} default Nepal routes`);
  }

  if (factCount === 0) {
    await FacilityFact.insertMany(DEFAULT_FACILITY_FACTS);
    console.log(`[Seed] Inserted ${DEFAULT_FACILITY_FACTS.length} default facility specs`);
  }
}

export async function resetRepositoriesToDefaults() {
  await Repository.deleteMany({});
  await Repository.insertMany(DEFAULT_REPOSITORIES);
  return Repository.find().sort({ order: 1, createdAt: 1 });
}

export async function resetStatsToDefaults() {
  await StatCard.deleteMany({});
  await StatCard.insertMany(DEFAULT_STATS_CARDS);
  return StatCard.find().sort({ order: 1, createdAt: 1 });
}

export async function resetRoutesToDefaults() {
  await PeeringRoute.deleteMany({});
  await PeeringRoute.insertMany(DEFAULT_PEERING_ROUTES);
  return PeeringRoute.find().sort({ order: 1, createdAt: 1 });
}

export async function resetFactsToDefaults() {
  await FacilityFact.deleteMany({});
  await FacilityFact.insertMany(DEFAULT_FACILITY_FACTS);
  return FacilityFact.find().sort({ order: 1, createdAt: 1 });
}
