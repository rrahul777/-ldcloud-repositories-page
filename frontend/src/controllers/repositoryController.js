/**
 * =============================================================================
 * CONTROLLER LAYER: User Interactions, Auth & State (repositoryController.js)
 * =============================================================================
 *
 * Connects user actions (search, filter, clipboard copy, detail view, motion
 * toggle), server-backed Admin authentication (`models/authModel.js`), and
 * Admin CRUD mutations (`models/repositoryModel.js`, `models/asiaMapData.js`)
 * directly to the Express + MongoDB REST API.
 */

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clearMemoryAuthToken } from '@/models/apiClient';
import {
  authenticateAdmin,
  bumpAdminTabGen,
  clearAdminSession,
  getAdminSession,
  getCurrentAdminTabGen,
  getOrCreateAdminTabId,
  notifyAdminTabOpen,
  sendAdminTabCloseBeacon,
} from '@/models/authModel';
import {
  INITIAL_DISTANCE_ROWS,
  LDCLOUD_FACILITY_FACTS,
  createFacilityFact,
  createRouteRow,
  deleteFacilityFact,
  deleteRouteRow,
  resetFacilityFacts,
  resetRoutesRows,
  updateFacilityFact,
  updateRouteRow,
} from '@/models/asiaMapData';
import {
  INITIAL_REPOSITORIES,
  INITIAL_STATS_CARDS,
  createRepository,
  createStatCard,
  deleteRepository,
  deleteStatCard,
  fetchCatalog,
  filterRepositories,
  resetRepositories,
  resetStatsCards,
  updateRepository,
  updateStatCard,
} from '@/models/repositoryModel';

/**
 * Compare two collections ignoring MongoDB metadata fields (`order`, `createdAt`, `updatedAt`).
 */
function collectionsMatch(currentList, defaultList, fields) {
  if (!Array.isArray(currentList) || currentList.length !== defaultList.length) {
    return false;
  }
  return currentList.every((item, idx) => {
    const def = defaultList[idx];
    if (!item || !def) return false;
    return fields.every((field) => {
      const a = item[field];
      const b = def[field];
      if (Array.isArray(a) || Array.isArray(b)) {
        return JSON.stringify(a || []) === JSON.stringify(b || []);
      }
      return (a ?? '') === (b ?? '');
    });
  });
}

/**
 * Copy a string to the clipboard with a fallback textarea for restricted contexts.
 * @param {string} value
 * @returns {Promise<boolean>}
 */
export async function copyTextToClipboard(value) {
  if (!value) return false;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Validate Add / Edit Repository form inputs before saving.
 * @param {Object} form
 * @returns {string|null} Error message string, or null if valid
 */
export function validateRepositoryForm(form) {
  if (!form.name || !form.name.trim()) {
    return 'Please enter a repository name (e.g., Fedora or Arch Linux).';
  }
  if (!form.description || !form.description.trim()) {
    return 'Please provide a short description for the repository card.';
  }
  const url = (form.mirrorUrl || '').trim();
  if (!url) {
    return 'Please enter a mirror URL (e.g., https://mirror.ldcloudnp.com/fedora/).';
  }
  if (!/^(https?|rsync):\/\/\S+/i.test(url)) {
    return 'Mirror URL must start with https://, http://, or rsync://';
  }
  return null;
}

/**
 * Main MVC Controller hook used by `views/RepositoriesPage.jsx`.
 */
export function useRepositoryController({ adminMode = false } = {}) {
  const [adminSession, setAdminSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const isAdmin = Boolean(adminMode && adminSession);

  const [repositories, setRepositories] = useState(INITIAL_REPOSITORIES);
  const [statsCards, setStatsCards] = useState(INITIAL_STATS_CARDS);
  const [routes, setRoutes] = useState(INITIAL_DISTANCE_ROWS);
  const [facts, setFacts] = useState(LDCLOUD_FACILITY_FACTS);
  const [catalogUpdatedAt, setCatalogUpdatedAt] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [viewMode, setViewMode] = useState('cards');

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRepo, setEditingRepo] = useState(null);
  const [selectedRepo, setSelectedRepo] = useState(null);

  const [isStatModalOpen, setIsStatModalOpen] = useState(false);
  const [editingStat, setEditingStat] = useState(null);

  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);

  const [isFactModalOpen, setIsFactModalOpen] = useState(false);
  const [editingFact, setEditingFact] = useState(null);

  const [copiedKey, setCopiedKey] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);

  const copyTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const searchInputRef = useRef(null);
  const tabIdRef = useRef(null);
  const tabGenRef = useRef(0);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 2200);
  }, []);

  const syncFromCatalog = useCallback((catalog) => {
    if (!catalog?.ok) return;
    if (Array.isArray(catalog.repositories)) {
      setRepositories(catalog.repositories);
    }
    if (Array.isArray(catalog.stats)) {
      setStatsCards(catalog.stats);
    }
    if (Array.isArray(catalog.routes)) {
      setRoutes(catalog.routes);
    }
    if (Array.isArray(catalog.facts) && catalog.facts.length > 0) {
      setFacts(catalog.facts);
    }
    if (catalog.updatedAt) {
      setCatalogUpdatedAt(catalog.updatedAt);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialState() {
      let tabId = null;
      let gen = 0;
      if (adminMode) {
        tabId = getOrCreateAdminTabId();
        gen = bumpAdminTabGen();
        tabIdRef.current = tabId;
        tabGenRef.current = gen;
      }

      const [sessionResult, catalogResult] = await Promise.all([
        adminMode ? getAdminSession({ tabId, gen }) : Promise.resolve(null),
        fetchCatalog(),
      ]);

      if (cancelled) return;

      setAdminSession(sessionResult);
      setAuthReady(true);

      if (catalogResult.ok) {
        syncFromCatalog(catalogResult);
      } else if (adminMode) {
        showToast(catalogResult.error || 'Failed to sync with backend database');
      }
    }

    loadInitialState();

    return () => {
      cancelled = true;
    };
  }, [adminMode, showToast, syncFromCatalog]);

  useEffect(() => {
    if (!adminMode || !isAdmin) return undefined;

    let disposed = false;
    const tabId = tabIdRef.current || getOrCreateAdminTabId();
    tabIdRef.current = tabId;

    async function reportTabOpen(genValue) {
      const res = await notifyAdminTabOpen({ tabId, gen: genValue });
      if (!disposed && !res.ok && res.status === 401) {
        clearMemoryAuthToken();
        setAdminSession(null);
      }
    }

    const initialGen = tabGenRef.current || getCurrentAdminTabGen();
    tabGenRef.current = initialGen;
    reportTabOpen(initialGen);

    function handlePageShow() {
      const nextGen = bumpAdminTabGen();
      tabGenRef.current = nextGen;
      reportTabOpen(nextGen);
    }

    function handlePageHide() {
      const currentGen = tabGenRef.current || getCurrentAdminTabGen();
      sendAdminTabCloseBeacon({ tabId, gen: currentGen });
    }

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      disposed = true;
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [adminMode, isAdmin]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleCopy = useCallback(
    async (value, key) => {
      await copyTextToClipboard(value);
      if (key) {
        setCopiedKey(key);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, 1100);
      }
      showToast(`Copied  ${value}`);
    },
    [showToast]
  );

  // ---------------------------------------------------------------------------
  // Authentication handlers
  // ---------------------------------------------------------------------------
  const openLoginModal = useCallback(() => {
    setIsLoginModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setIsLoginModalOpen(false);
  }, []);

  const handleLogin = useCallback(
    async (email, password) => {
      const tabId = adminMode ? tabIdRef.current || getOrCreateAdminTabId() : undefined;
      const gen = adminMode ? bumpAdminTabGen() : undefined;
      if (adminMode) {
        tabIdRef.current = tabId;
        tabGenRef.current = gen;
      }

      const result = await authenticateAdmin(email, password, { tabId, gen });
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setAdminSession(result.session);
      setIsLoginModalOpen(false);

      const latest = await fetchCatalog();
      if (latest.ok) {
        syncFromCatalog(latest);
      }

      showToast(`Signed in as Admin (${result.session.email})`);
      return { ok: true, session: result.session };
    },
    [adminMode, showToast, syncFromCatalog]
  );

  const handleLogout = useCallback(async () => {
    await clearAdminSession();
    setAdminSession(null);
    setViewMode('cards');
    setIsAddModalOpen(false);
    setEditingRepo(null);
    setIsStatModalOpen(false);
    setEditingStat(null);
    setIsRouteModalOpen(false);
    setEditingRoute(null);
    setIsFactModalOpen(false);
    setEditingFact(null);
    setActiveFilter((curr) => (curr === 'custom' ? 'all' : curr));
    showToast('Signed out — public read-only view restored');
  }, [showToast]);

  // ---------------------------------------------------------------------------
  // Repository handlers
  // ---------------------------------------------------------------------------
  const openAddModal = useCallback(() => {
    if (!isAdmin) return;
    setEditingRepo(null);
    setIsAddModalOpen(true);
  }, [isAdmin]);

  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    setEditingRepo(null);
  }, []);

  const openEditModal = useCallback(
    (repo) => {
      if (!isAdmin || !repo) return;
      setSelectedRepo(null);
      setEditingRepo(repo);
      setIsAddModalOpen(true);
    },
    [isAdmin]
  );

  const openDetailModal = useCallback((repo) => {
    setSelectedRepo(repo);
  }, []);

  const closeDetailModal = useCallback(() => {
    setSelectedRepo(null);
  }, []);

  const handleSaveRepository = useCallback(
    async (formInput) => {
      if (!isAdmin) {
        return { ok: false, error: 'Admin authentication required.' };
      }

      const error = validateRepositoryForm(formInput);
      if (error) {
        return { ok: false, error };
      }

      if (editingRepo) {
        const res = await updateRepository(editingRepo.id, formInput);
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        setRepositories(res.repositories);
        setIsAddModalOpen(false);
        setEditingRepo(null);
        showToast('Saved — live for all users');
        return { ok: true, created: res.updatedItem };
      }

      const res = await createRepository(formInput);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setRepositories(res.repositories);
      setActiveFilter('all');
      setSearchQuery('');
      setIsAddModalOpen(false);
      setEditingRepo(null);
      showToast('Saved — live for all users');
      return { ok: true, created: res.created };
    },
    [isAdmin, editingRepo, showToast]
  );

  const handleDeleteRepository = useCallback(
    async (id) => {
      if (!isAdmin) return;
      const target = repositories.find((r) => r.id === id);
      const res = await deleteRepository(id);
      if (!res.ok) {
        showToast(res.error || 'Failed to remove repository');
        return;
      }
      setRepositories(res.repositories);
      if (selectedRepo && selectedRepo.id === id) {
        setSelectedRepo(null);
      }
      showToast(
        target
          ? `Removed ${target.name} — live for all users`
          : 'Saved — live for all users'
      );
    },
    [isAdmin, repositories, selectedRepo, showToast]
  );

  const handleResetRepositories = useCallback(async () => {
    if (!isAdmin) return;
    const res = await resetRepositories();
    if (!res.ok) {
      showToast(res.error || 'Failed to reset repositories');
      return;
    }
    setRepositories(res.repositories);
    setSearchQuery('');
    setActiveFilter('all');
    setSelectedRepo(null);
    setIsAddModalOpen(false);
    setEditingRepo(null);
    showToast('Reset catalog to 6 defaults — live for all users');
  }, [isAdmin, showToast]);

  // ---------------------------------------------------------------------------
  // Hero Summary Stats handlers (Admin editable & addable)
  // ---------------------------------------------------------------------------
  const openAddStatModal = useCallback(() => {
    if (!isAdmin) return;
    setEditingStat(null);
    setIsStatModalOpen(true);
  }, [isAdmin]);

  const openEditStatModal = useCallback(
    (card) => {
      if (!isAdmin || !card) return;
      setEditingStat(card);
      setIsStatModalOpen(true);
    },
    [isAdmin]
  );

  const closeStatModal = useCallback(() => {
    setIsStatModalOpen(false);
    setEditingStat(null);
  }, []);

  const handleSaveStat = useCallback(
    async (formInput) => {
      if (!isAdmin) return { ok: false, error: 'Admin authentication required.' };
      if (!formInput.label || !formInput.label.trim()) {
        return { ok: false, error: 'Please enter a metric label (e.g., Bandwidth or Network).' };
      }
      if (formInput.kind === 'fixed' && (!formInput.fixedValue || !formInput.fixedValue.trim())) {
        return { ok: false, error: 'Please enter a value for this static card (e.g., 10 or Daily).' };
      }

      if (editingStat) {
        const res = await updateStatCard(editingStat.id, formInput);
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        setStatsCards(res.cards);
        setIsStatModalOpen(false);
        setEditingStat(null);
        showToast('Saved — live for all users');
        return { ok: true };
      }

      const res = await createStatCard(formInput);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setStatsCards(res.cards);
      setIsStatModalOpen(false);
      setEditingStat(null);
      showToast('Saved — live for all users');
      return { ok: true };
    },
    [isAdmin, editingStat, showToast]
  );

  const handleDeleteStat = useCallback(
    async (id) => {
      if (!isAdmin) return;
      if (statsCards.length <= 1) {
        showToast('Keep at least one summary metric card');
        return;
      }
      const target = statsCards.find((s) => s.id === id);
      const res = await deleteStatCard(id);
      if (!res.ok) {
        showToast(res.error || 'Failed to remove metric');
        return;
      }
      setStatsCards(res.cards);
      showToast(
        target
          ? `Removed metric: ${target.label} — live for all users`
          : 'Saved — live for all users'
      );
    },
    [isAdmin, statsCards, showToast]
  );

  const handleResetStats = useCallback(async () => {
    if (!isAdmin) return;
    const res = await resetStatsCards();
    if (!res.ok) {
      showToast(res.error || 'Failed to reset summary metrics');
      return;
    }
    setStatsCards(res.cards);
    showToast('Reset summary cards — live for all users');
  }, [isAdmin, showToast]);

  // ---------------------------------------------------------------------------
  // Central Position Nepal Routes handlers (Admin editable & addable)
  // ---------------------------------------------------------------------------
  const openAddRouteModal = useCallback(() => {
    if (!isAdmin) return;
    setEditingRoute(null);
    setIsRouteModalOpen(true);
  }, [isAdmin]);

  const openEditRouteModal = useCallback(
    (route) => {
      if (!isAdmin || !route) return;
      setEditingRoute(route);
      setIsRouteModalOpen(true);
    },
    [isAdmin]
  );

  const closeRouteModal = useCallback(() => {
    setIsRouteModalOpen(false);
    setEditingRoute(null);
  }, []);

  const handleSaveRoute = useCallback(
    async (formInput) => {
      if (!isAdmin) return { ok: false, error: 'Admin authentication required.' };
      if (!formInput.city || !formInput.city.trim()) {
        return { ok: false, error: 'Please enter a route / POP name (e.g., Dharan POP).' };
      }
      if (!formInput.distance || !formInput.distance.trim()) {
        return { ok: false, error: 'Please enter a latency readout (e.g., 6–10 ms).' };
      }

      if (editingRoute) {
        const res = await updateRouteRow(editingRoute.id, formInput);
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        setRoutes(res.rows);
        setIsRouteModalOpen(false);
        setEditingRoute(null);
        showToast('Saved — live for all users');
        return { ok: true };
      }

      const res = await createRouteRow(formInput);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setRoutes(res.rows);
      setIsRouteModalOpen(false);
      setEditingRoute(null);
      showToast('Saved — live for all users');
      return { ok: true };
    },
    [isAdmin, editingRoute, showToast]
  );

  const handleDeleteRoute = useCallback(
    async (id) => {
      if (!isAdmin) return;
      if (routes.length <= 1) {
        showToast('Keep at least one Nepal route row');
        return;
      }
      const target = routes.find((r) => r.id === id);
      const res = await deleteRouteRow(id);
      if (!res.ok) {
        showToast(res.error || 'Failed to remove route');
        return;
      }
      setRoutes(res.rows);
      showToast(
        target
          ? `Removed route: ${target.city} — live for all users`
          : 'Saved — live for all users'
      );
    },
    [isAdmin, routes, showToast]
  );

  const handleResetRoutes = useCallback(async () => {
    if (!isAdmin) return;
    const res = await resetRoutesRows();
    if (!res.ok) {
      showToast(res.error || 'Failed to reset Nepal routes');
      return;
    }
    setRoutes(res.rows);
    showToast('Reset Nepal routes — live for all users');
  }, [isAdmin, showToast]);

  // ---------------------------------------------------------------------------
  // Central Position Facility Specs handlers (Admin editable & addable)
  // ---------------------------------------------------------------------------
  const openAddFactModal = useCallback(() => {
    if (!isAdmin) return;
    setEditingFact(null);
    setIsFactModalOpen(true);
  }, [isAdmin]);

  const openEditFactModal = useCallback(
    (fact) => {
      if (!isAdmin || !fact) return;
      setEditingFact(fact);
      setIsFactModalOpen(true);
    },
    [isAdmin]
  );

  const closeFactModal = useCallback(() => {
    setIsFactModalOpen(false);
    setEditingFact(null);
  }, []);

  const handleSaveFact = useCallback(
    async (formInput) => {
      if (!isAdmin) return { ok: false, error: 'Admin authentication required.' };
      if (!formInput.label || !formInput.label.trim()) {
        return { ok: false, error: 'Please enter a specification label (e.g., Core Facility).' };
      }
      if (!formInput.value || !formInput.value.trim()) {
        return { ok: false, error: 'Please enter a specification value (e.g., Bishalnagar, Kathmandu).' };
      }

      if (editingFact) {
        const res = await updateFacilityFact(editingFact.id, formInput);
        if (!res.ok) {
          return { ok: false, error: res.error };
        }
        setFacts(res.facts);
        setIsFactModalOpen(false);
        setEditingFact(null);
        showToast('Saved — live for all users');
        return { ok: true };
      }

      const res = await createFacilityFact(formInput);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setFacts(res.facts);
      setIsFactModalOpen(false);
      setEditingFact(null);
      showToast('Saved — live for all users');
      return { ok: true };
    },
    [isAdmin, editingFact, showToast]
  );

  const handleDeleteFact = useCallback(
    async (id) => {
      if (!isAdmin) return;
      if (facts.length <= 1) {
        showToast('Keep at least one facility specification card');
        return;
      }
      const target = facts.find((f) => f.id === id);
      const res = await deleteFacilityFact(id);
      if (!res.ok) {
        showToast(res.error || 'Failed to remove specification');
        return;
      }
      setFacts(res.facts);
      showToast(
        target
          ? `Removed spec: ${target.label} — live for all users`
          : 'Saved — live for all users'
      );
    },
    [isAdmin, facts, showToast]
  );

  const handleResetFacts = useCallback(async () => {
    if (!isAdmin) return;
    const res = await resetFacilityFacts();
    if (!res.ok) {
      showToast(res.error || 'Failed to reset facility specs');
      return;
    }
    setFacts(res.facts);
    showToast('Reset facility specs — live for all users');
  }, [isAdmin, showToast]);

  // ---------------------------------------------------------------------------
  // Motion + Keyboard listeners
  // ---------------------------------------------------------------------------
  const toggleMotionPaused = useCallback(() => {
    setMotionPaused((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('motion-paused', next);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        if (isLoginModalOpen) {
          setIsLoginModalOpen(false);
          return;
        }
        if (isStatModalOpen) {
          setIsStatModalOpen(false);
          setEditingStat(null);
          return;
        }
        if (isRouteModalOpen) {
          setIsRouteModalOpen(false);
          setEditingRoute(null);
          return;
        }
        if (isFactModalOpen) {
          setIsFactModalOpen(false);
          setEditingFact(null);
          return;
        }
        if (isAddModalOpen) {
          setIsAddModalOpen(false);
          setEditingRepo(null);
          return;
        }
        if (selectedRepo) {
          setSelectedRepo(null);
        }
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoginModalOpen, isStatModalOpen, isRouteModalOpen, isFactModalOpen, isAddModalOpen, selectedRepo]);

  const visibleRepositories = useMemo(
    () =>
      filterRepositories(repositories, {
        query: searchQuery,
        badge: activeFilter,
      }),
    [repositories, searchQuery, activeFilter]
  );

  const customCount = useMemo(
    () => repositories.filter((repo) => repo.isCustom).length,
    [repositories]
  );

  const hasChangesFromDefault = useMemo(
    () =>
      !collectionsMatch(repositories, INITIAL_REPOSITORIES, [
        'id',
        'name',
        'badge',
        'description',
        'size',
        'httpsUrl',
        'protocols',
        'iconKey',
        'syncCommand',
      ]),
    [repositories]
  );

  const hasStatsChanges = useMemo(
    () =>
      !collectionsMatch(statsCards, INITIAL_STATS_CARDS, [
        'id',
        'label',
        'kind',
        'fixedValue',
        'unit',
        'note',
      ]),
    [statsCards]
  );

  const hasRoutesChanges = useMemo(
    () =>
      !collectionsMatch(routes, INITIAL_DISTANCE_ROWS, [
        'id',
        'city',
        'siteId',
        'distance',
        'barPercent',
        'upstream',
      ]),
    [routes]
  );

  const hasFactsChanges = useMemo(
    () => !collectionsMatch(facts, LDCLOUD_FACILITY_FACTS, ['id', 'label', 'value']),
    [facts]
  );

  return {
    adminSession,
    authReady,
    isAdmin,
    repositories,
    visibleRepositories,
    statsCards,
    routes,
    facts,
    catalogUpdatedAt,
    customCount,
    hasChangesFromDefault,
    hasStatsChanges,
    hasRoutesChanges,
    hasFactsChanges,
    searchQuery,
    activeFilter,
    viewMode: isAdmin ? viewMode : 'cards',
    isLoginModalOpen,
    isAddModalOpen,
    editingRepo,
    selectedRepo,
    isStatModalOpen,
    editingStat,
    isRouteModalOpen,
    editingRoute,
    isFactModalOpen,
    editingFact,
    copiedKey,
    toastMessage,
    toastVisible,
    motionPaused,
    searchInputRef,

    setSearchQuery,
    setActiveFilter,
    setViewMode,
    handleCopy,
    openLoginModal,
    closeLoginModal,
    handleLogin,
    handleLogout,
    openAddModal,
    closeAddModal,
    openEditModal,
    openDetailModal,
    closeDetailModal,
    handleSaveRepository,
    handleDeleteRepository,
    handleResetRepositories,
    openAddStatModal,
    openEditStatModal,
    closeStatModal,
    handleSaveStat,
    handleDeleteStat,
    handleResetStats,
    openAddRouteModal,
    openEditRouteModal,
    closeRouteModal,
    handleSaveRoute,
    handleDeleteRoute,
    handleResetRoutes,
    openAddFactModal,
    openEditFactModal,
    closeFactModal,
    handleSaveFact,
    handleDeleteFact,
    handleResetFacts,
    toggleMotionPaused,
  };
}
