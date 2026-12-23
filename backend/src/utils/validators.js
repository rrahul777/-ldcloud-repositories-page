const BADGE_LABELS = new Map([
  ['official', 'Official mirror'],
  ['public', 'Public mirror'],
  ['community', 'Community mirror'],
]);

const ALLOWED_PROTOCOLS = new Set(['HTTP', 'HTTPS', 'RSYNC']);
const ALLOWED_STAT_KINDS = new Set([
  'fixed',
  'dynamic_count',
  'dynamic_size',
  'dynamic_official',
]);

const KNOWN_ROUTE_SITES = [
  { id: 'kathmandu', keywords: ['kathmandu', 'ktm', 'bishalnagar', 'bgp core'] },
  { id: 'chitwan', keywords: ['chitwan', 'hetauda'] },
  { id: 'pokhara', keywords: ['pokhara', 'gandaki'] },
  { id: 'janakpur', keywords: ['janakpur', 'madhesh'] },
  { id: 'birgunj', keywords: ['birgunj', 'butwal'] },
  { id: 'biratnagar', keywords: ['biratnagar', 'koshi'] },
  { id: 'nepalgunj', keywords: ['nepalgunj', 'far-west'] },
];

export function slugifyName(name, fallback = 'item') {
  return (
    String(name || fallback)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

export function formatTodayDate() {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(now.getDate()).padStart(2, '0');
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Validate and sanitize mirror URLs. Rejects `javascript:`, `data:`, `vbscript:`,
 * whitespace/control chars, and any scheme other than `http://`, `https://`, `rsync://`.
 */
export function validateSafeMirrorUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) {
    return { ok: false, error: 'Mirror URL is required.' };
  }
  if (/[\u0000-\u001F\s]/.test(clean) || clean.length > 500) {
    return { ok: false, error: 'Mirror URL contains invalid characters or exceeds maximum length.' };
  }
  if (!/^(https?|rsync):\/\/\S+$/i.test(clean)) {
    return {
      ok: false,
      error: 'Unsafe or invalid URL scheme. Mirror URL must start with https://, http://, or rsync://',
    };
  }
  try {
    const parsed = new URL(clean);
    if (!parsed.hostname) {
      return { ok: false, error: 'Mirror URL must include a valid hostname.' };
    }
  } catch {
    return { ok: false, error: 'Mirror URL is malformed.' };
  }
  return { ok: true, url: clean };
}

export function deriveAlternateUrls(mirrorUrl, slug) {
  const clean = String(mirrorUrl || '').trim();
  const normalized = clean.endsWith('/') ? clean : `${clean}/`;
  const withoutScheme = normalized.replace(/^[a-z]+:\/\//i, '');
  const isRsync = /^rsync:\/\//i.test(normalized);
  const isHttpOnly = /^http:\/\//i.test(normalized);

  return {
    httpsUrl: isRsync ? `https://${withoutScheme}` : isHttpOnly ? normalized : normalized,
    httpUrl: `http://${withoutScheme}`,
    rsyncUrl: isRsync ? normalized : `rsync://${withoutScheme}`,
    slug,
  };
}

/**
 * Build default client quick-setup snippet from repo slug, name, or iconKey
 * (no dependency on removed `category` field).
 */
export function buildDefaultSetupInstructions({ id, name, iconKey, httpsUrl, syncCommand }) {
  const cleanHttps = String(httpsUrl || '').replace(/\/+$/, '');
  const key = `${id || ''} ${name || ''} ${iconKey || ''}`.toLowerCase();

  if (key.includes('debian-cd') || key.includes('iso')) {
    return {
      title: `${name} (ISO Images & Checksums)`,
      instructions: `# Download ${name} ISO images\nwget ${cleanHttps}/current/amd64/iso-cd/\n\n# Mirror ISO archive via rsync\n${syncCommand}`,
    };
  }
  if (key.includes('ubuntu') || key.includes('debian')) {
    return {
      title: `${name} (/etc/apt/sources.list)`,
      instructions: `# /etc/apt/sources.list\ndeb ${cleanHttps} stable main contrib non-free-firmware`,
    };
  }
  if (
    key.includes('almalinux') ||
    key.includes('rocky') ||
    key.includes('fedora') ||
    key.includes('epel') ||
    key.includes('centos') ||
    key.includes('rhel')
  ) {
    return {
      title: `${name} (/etc/yum.repos.d/${slugifyName(name)}.repo)`,
      instructions: `# ${name} BaseOS baseurl\nbaseurl=${cleanHttps}/$releasever/BaseOS/$basearch/os/`,
    };
  }
  if (key.includes('opnsense')) {
    return {
      title: `${name} Firmware & Package Mirror`,
      instructions: `# OPNsense Web UI: System -> Firmware -> Settings -> Mirror\nMirror URL: ${cleanHttps}/\n# CLI update check:\nopnsense-update -M ${cleanHttps}/`,
    };
  }

  return {
    title: `${name} Client Configuration`,
    instructions: `# Configure package source for ${name}\n# Primary mirror URL:\n${cleanHttps}/\n\n# Local mirror sync command:\n${syncCommand}`,
  };
}

export function validateRepositoryInput(body = {}, existingRepo = null) {
  const name = String(body.name ?? existingRepo?.name ?? '').trim();
  if (!name || name.length > 100) {
    return { ok: false, error: 'Please enter a valid repository name (1-100 characters).' };
  }

  const description = String(body.description ?? existingRepo?.description ?? '').trim();
  if (!description || description.length > 500) {
    return { ok: false, error: 'Please provide a short description (1-500 characters).' };
  }

  const rawMirrorUrl =
    body.mirrorUrl ?? body.httpsUrl ?? existingRepo?.httpsUrl ?? existingRepo?.httpUrl ?? '';
  const urlCheck = validateSafeMirrorUrl(rawMirrorUrl);
  if (!urlCheck.ok) {
    return urlCheck;
  }

  const targetSlug = existingRepo?.id || slugifyName(name, 'custom-repo');
  const urls = deriveAlternateUrls(urlCheck.url, targetSlug);

  for (const extraUrlField of ['httpUrl', 'rsyncUrl', 'browseUrl']) {
    if (body[extraUrlField] !== undefined && String(body[extraUrlField]).trim() !== '') {
      const check = validateSafeMirrorUrl(body[extraUrlField]);
      if (!check.ok) {
        return { ok: false, error: `${extraUrlField}: ${check.error}` };
      }
    }
  }

  const badgeCandidate = String(body.badge ?? existingRepo?.badge ?? 'public').trim();
  const badge = BADGE_LABELS.has(badgeCandidate) ? badgeCandidate : 'public';
  const badgeLabel = BADGE_LABELS.get(badge);

  let protocols = existingRepo?.protocols || ['HTTP', 'HTTPS', 'RSYNC'];
  if (Array.isArray(body.protocols) && body.protocols.length > 0) {
    const filtered = body.protocols
      .map((p) => String(p).trim().toUpperCase())
      .filter((p) => ALLOWED_PROTOCOLS.has(p));
    if (filtered.length > 0) {
      protocols = [...new Set(filtered)];
    }
  }

  const customRsync = String(body.rsyncUrl || '').trim() || urls.rsyncUrl;
  const syncInput = String(body.syncCommand ?? '').trim();
  if (/^(javascript|data|vbscript):/i.test(syncInput)) {
    return { ok: false, error: 'Invalid sync command.' };
  }
  const syncCommand = syncInput
    ? syncInput.startsWith('rsync://')
      ? `rsync -avz --delete ${syncInput} /var/spool/mirror/${targetSlug}/`
      : syncInput.slice(0, 500)
    : existingRepo?.syncCommand ||
      `rsync -avz --delete ${customRsync} /var/spool/mirror/${targetSlug}/`;

  const iconKey = String(body.iconKey ?? existingRepo?.iconKey ?? 'package')
    .trim()
    .slice(0, 40) || 'package';
  const size = String(body.size ?? existingRepo?.size ?? '').trim().slice(0, 40) || 'Custom';
  const lastSynced = existingRepo
    ? String(body.lastSynced || formatTodayDate()).trim().slice(0, 40)
    : String(body.lastSynced || formatTodayDate()).trim().slice(0, 40);

  const fallbackSetup = buildDefaultSetupInstructions({
    id: targetSlug,
    name,
    iconKey,
    httpsUrl: urls.httpsUrl,
    syncCommand,
  });

  const setupInstructions =
    String(body.setupInstructions ?? existingRepo?.setupInstructions ?? '').trim().slice(0, 2000) ||
    fallbackSetup.instructions;

  const setupSnippetTitle =
    String(body.setupSnippetTitle ?? '').trim().slice(0, 140) ||
    existingRepo?.setupSnippetTitle ||
    fallbackSetup.title;

  return {
    ok: true,
    data: {
      name,
      badge,
      badgeLabel,
      featured: body.featured !== undefined ? Boolean(body.featured) : Boolean(existingRepo?.featured),
      iconKey,
      description,
      size,
      lastSynced,
      protocols,
      httpsUrl: urls.httpsUrl,
      httpUrl: String(body.httpUrl || '').trim() || urls.httpUrl,
      rsyncUrl: customRsync,
      syncCommand,
      setupSnippetTitle,
      setupInstructions,
      browseUrl: String(body.browseUrl || '').trim() || urls.httpsUrl,
      isCustom: existingRepo ? Boolean(existingRepo.isCustom) : true,
    },
  };
}

export function validateStatInput(body = {}, existingStat = null) {
  const label = String(body.label ?? existingStat?.label ?? '').trim();
  if (!label || label.length > 80) {
    return { ok: false, error: 'Please enter a valid metric label (1-80 characters).' };
  }

  const kindCandidate = String(body.kind ?? existingStat?.kind ?? 'fixed').trim();
  const kind = ALLOWED_STAT_KINDS.has(kindCandidate) ? kindCandidate : 'fixed';

  const fixedValue = String(body.fixedValue ?? existingStat?.fixedValue ?? '').trim().slice(0, 40);
  if (kind === 'fixed' && !fixedValue) {
    return { ok: false, error: 'Please enter a display value for this static card (e.g., 10 or Daily).' };
  }

  return {
    ok: true,
    data: {
      label,
      kind,
      fixedValue: kind === 'fixed' ? fixedValue : '',
      unit: String(body.unit ?? existingStat?.unit ?? '').trim().slice(0, 30),
      note: String(body.note ?? existingStat?.note ?? '').trim().slice(0, 120),
      isCustom: existingStat ? Boolean(existingStat.isCustom) : true,
    },
  };
}

export function validateRouteInput(body = {}, existingRoute = null) {
  const city = String(body.city ?? existingRoute?.city ?? '').trim();
  if (!city || city.length > 80) {
    return { ok: false, error: 'Please enter a valid route / POP name (1-80 characters).' };
  }

  const distance = String(body.distance ?? existingRoute?.distance ?? '').trim();
  if (!distance || distance.length > 40) {
    return { ok: false, error: 'Please enter a valid latency readout (e.g., 6–10 ms).' };
  }

  const rawPercent = Number(body.barPercent ?? existingRoute?.barPercent ?? 35);
  const barPercent = Math.max(8, Math.min(96, Number.isFinite(rawPercent) ? rawPercent : 35));

  let siteId = String(body.siteId ?? existingRoute?.siteId ?? '').trim().slice(0, 40);
  if (!siteId) {
    const lower = city.toLowerCase();
    const matched = KNOWN_ROUTE_SITES.find((s) => s.keywords.some((kw) => lower.includes(kw)));
    if (matched) siteId = matched.id;
  }

  return {
    ok: true,
    data: {
      city,
      siteId,
      distance,
      barPercent,
      upstream: body.upstream !== undefined ? Boolean(body.upstream) : Boolean(existingRoute?.upstream),
    },
  };
}

export function validateFactInput(body = {}, existingFact = null) {
  const label = String(body.label ?? existingFact?.label ?? '').trim();
  if (!label || label.length > 80) {
    return { ok: false, error: 'Please enter a valid specification label (1-80 characters).' };
  }

  const value = String(body.value ?? existingFact?.value ?? '').trim();
  if (!value || value.length > 140) {
    return { ok: false, error: 'Please enter a valid specification value (1-140 characters).' };
  }

  return {
    ok: true,
    data: {
      label,
      value,
    },
  };
}
