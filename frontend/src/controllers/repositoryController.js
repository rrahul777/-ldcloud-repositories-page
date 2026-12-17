/**
 * =============================================================================
 * CONTROLLER LAYER: User Interactions, Auth & State (repositoryController.js)
 * =============================================================================
 *
 * Connects user actions (search, filter, clipboard copy, detail view, motion
 * toggle), Admin authentication (`models/authModel.js`), and Admin-only CRUD
 * actions (repositories, hero stat cards, Nepal network routes, table view)
 * cleanly to the persistence layer.
 */

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  authenticateAdmin,
  clearAdminSession,
  getAdminSession,
} from '@/models/authModel';
import {
  INITIAL_DISTANCE_ROWS,
  createRouteRow,
  deleteRouteRow,
  getRoutesRows,
  resetRoutesRows,
  updateRouteRow,
} from '@/models/asiaMapData';
import {
  INITIAL_REPOSITORIES,
  INITIAL_STATS_CARDS,
  createRepository,
  createStatCard,
  deleteRepository,
  deleteStatCard,
  filterRepositories,
  getRepositories,
  getStatsCards,
  resetRepositories,
  resetStatsCards,
  updateRepository,
  updateStatCard,
} from '@/models/repositoryModel';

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
  if (!form.category || !form.category.trim()) {
    return 'Please enter or select a category / tag.';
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

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table' (Admin can toggle)

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRepo, setEditingRepo] = useState(null);
  const [selectedRepo, setSelectedRepo] = useState(null);

  const [isStatModalOpen, setIsStatModalOpen] = useState(false);
  const [editingStat, setEditingStat] = useState(null);

  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);

  const [copiedKey, setCopiedKey] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);

  const copyTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    setAdminSession(adminMode ? getAdminSession() : null);
    setAuthReady(true);
    setRepositories(getRepositories());
    setStatsCards(getStatsCards());
    setRoutes(getRoutesRows());
  }, [adminMode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 1800);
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
    (email, password) => {
      const result = authenticateAdmin(email, password);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setAdminSession(result.session);
      setIsLoginModalOpen(false);
      showToast(`Signed in as Admin (${result.session.email})`);
      return { ok: true, session: result.session };
    },
    [showToast]
  );

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setAdminSession(null);
    setViewMode('cards');
    setIsAddModalOpen(false);
    setEditingRepo(null);
    setIsStatModalOpen(false);
    setEditingStat(null);
    setIsRouteModalOpen(false);
    setEditingRoute(null);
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
    (formInput) => {
      if (!isAdmin) {
        return { ok: false, error: 'Admin authentication required.' };
      }

      const error = validateRepositoryForm(formInput);
      if (error) {
        return { ok: false, error };
      }

      if (editingRepo) {
        const { updatedItem, repositories: updatedList } = updateRepository(
          editingRepo.id,
          formInput,
          repositories
        );
        setRepositories(updatedList);
        setIsAddModalOpen(false);
        setEditingRepo(null);
        if (updatedItem) {
          showToast(`Updated ${updatedItem.name}`);
        }
        return { ok: true, created: updatedItem };
      }

      const { created, repositories: updated } = createRepository(formInput, repositories);
      setRepositories(updated);
      setActiveFilter('all');
      setSearchQuery('');
      setIsAddModalOpen(false);
      setEditingRepo(null);
      showToast(`Added ${created.name} — ${updated.length} Repositories active`);
      return { ok: true, created };
    },
    [isAdmin, editingRepo, repositories, showToast]
  );

  const handleDeleteRepository = useCallback(
    (id) => {
      if (!isAdmin) return;
      const target = repositories.find((r) => r.id === id);
      const updated = deleteRepository(id, repositories);
      setRepositories(updated);
      if (selectedRepo && selectedRepo.id === id) {
        setSelectedRepo(null);
      }
      if (target) {
        showToast(`Removed ${target.name}`);
      }
    },
    [isAdmin, repositories, selectedRepo, showToast]
  );

  const handleResetRepositories = useCallback(() => {
    if (!isAdmin) return;
    const defaults = resetRepositories();
    setRepositories(defaults);
    setSearchQuery('');
    setActiveFilter('all');
    setSelectedRepo(null);
    setIsAddModalOpen(false);
    setEditingRepo(null);
    showToast('Reset catalog to 6 default Repositories');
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
    (formInput) => {
      if (!isAdmin) return { ok: false, error: 'Admin authentication required.' };
      if (!formInput.label || !formInput.label.trim()) {
        return { ok: false, error: 'Please enter a metric label (e.g., Uptime SLA or Network).' };
      }
      if (formInput.kind === 'fixed' && (!formInput.fixedValue || !formInput.fixedValue.trim())) {
        return { ok: false, error: 'Please enter a value for this static card (e.g., 10 or 99.99%).' };
      }

      if (editingStat) {
        const updated = updateStatCard(editingStat.id, formInput, statsCards);
        setStatsCards(updated);
        setIsStatModalOpen(false);
        setEditingStat(null);
        showToast(`Updated metric: ${formInput.label.trim()}`);
        return { ok: true };
      }

      const { created, cards } = createStatCard(formInput, statsCards);
      setStatsCards(cards);
      setIsStatModalOpen(false);
      setEditingStat(null);
      showToast(`Added metric: ${created.label}`);
      return { ok: true };
    },
    [isAdmin, editingStat, statsCards, showToast]
  );

  const handleDeleteStat = useCallback(
    (id) => {
      if (!isAdmin) return;
      if (statsCards.length <= 1) {
        showToast('Keep at least one summary metric card');
        return;
      }
      const target = statsCards.find((s) => s.id === id);
      const next = deleteStatCard(id, statsCards);
      setStatsCards(next);
      if (target) showToast(`Removed metric: ${target.label}`);
    },
    [isAdmin, statsCards, showToast]
  );

  const handleResetStats = useCallback(() => {
    if (!isAdmin) return;
    setStatsCards(resetStatsCards());
    showToast('Reset summary cards to default');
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
    (formInput) => {
      if (!isAdmin) return { ok: false, error: 'Admin authentication required.' };
      if (!formInput.city || !formInput.city.trim()) {
        return { ok: false, error: 'Please enter a route / POP name (e.g., Dharan POP).' };
      }
      if (!formInput.distance || !formInput.distance.trim()) {
        return { ok: false, error: 'Please enter a latency / SLA readout (e.g., 12–16 ms).' };
      }

      if (editingRoute) {
        const next = updateRouteRow(editingRoute.id, formInput, routes);
        setRoutes(next);
        setIsRouteModalOpen(false);
        setEditingRoute(null);
        showToast(`Updated route: ${formInput.city.trim()}`);
        return { ok: true };
      }

      const { created, rows } = createRouteRow(formInput, routes);
      setRoutes(rows);
      setIsRouteModalOpen(false);
      setEditingRoute(null);
      showToast(`Added route: ${created.city}`);
      return { ok: true };
    },
    [isAdmin, editingRoute, routes, showToast]
  );

  const handleDeleteRoute = useCallback(
    (id) => {
      if (!isAdmin) return;
      if (routes.length <= 1) {
        showToast('Keep at least one Nepal route row');
        return;
      }
      const target = routes.find((r) => r.id === id);
      const next = deleteRouteRow(id, routes);
      setRoutes(next);
      if (target) showToast(`Removed route: ${target.city}`);
    },
    [isAdmin, routes, showToast]
  );

  const handleResetRoutes = useCallback(() => {
    if (!isAdmin) return;
    setRoutes(resetRoutesRows());
    showToast('Reset Nepal routes to LD Cloud defaults');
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
  }, [isLoginModalOpen, isStatModalOpen, isRouteModalOpen, isAddModalOpen, selectedRepo]);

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

  const hasChangesFromDefault = useMemo(() => {
    if (repositories.length !== INITIAL_REPOSITORIES.length) return true;
    return JSON.stringify(repositories) !== JSON.stringify(INITIAL_REPOSITORIES);
  }, [repositories]);

  const hasStatsChanges = useMemo(
    () => JSON.stringify(statsCards) !== JSON.stringify(INITIAL_STATS_CARDS),
    [statsCards]
  );

  const hasRoutesChanges = useMemo(
    () => JSON.stringify(routes) !== JSON.stringify(INITIAL_DISTANCE_ROWS),
    [routes]
  );

  return {
    adminSession,
    authReady,
    isAdmin,
    repositories,
    visibleRepositories,
    statsCards,
    routes,
    customCount,
    hasChangesFromDefault,
    hasStatsChanges,
    hasRoutesChanges,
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
    toggleMotionPaused,
  };
}
