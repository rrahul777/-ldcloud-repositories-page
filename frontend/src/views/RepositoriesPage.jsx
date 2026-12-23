/**
 * =============================================================================
 * VIEW COMPONENT: Main Repositories Page (RepositoriesPage.jsx)
 * =============================================================================
 *
 * Dual-route application (`http://localhost:5175/`):
 *   - `/` (Public Visitor Mode): Read-only mirror index, fixed `Network` card
 *     (`10 Gbps`), live dynamic summary metrics, original 3D Nepal map, and
 *     Setup modals. Navbar `Login` redirects to the main LD Cloud portal.
 *   - `/admin` (Administrator Route): Protected by Admin login gate; unlocks
 *     inline hero stat card editing & `+ Add Stat`, `Cards` / `Table` view
 *     toggle, Add / Edit / Delete / Reset repository actions, and Nepal route editing.
 */

'use client';

import { useMemo } from 'react';
import {
  calculateMirroredTotal,
  resolveStatCardDisplay,
} from '@/models/repositoryModel';
import { useRepositoryController } from '@/controllers/repositoryController';
import { useScrollReveal } from '@/controllers/scrollRevealController';
import AddRepositoryModal from '@/views/AddRepositoryModal';
import AdminFactModal from '@/views/AdminFactModal';
import AdminRepositoryTable from '@/views/AdminRepositoryTable';
import AdminRouteModal from '@/views/AdminRouteModal';
import AdminStatModal from '@/views/AdminStatModal';
import {
  ArrowUpRightIcon,
  GridIcon,
  LogoutIcon,
  PlusIcon,
  ResetIcon,
  SearchIcon,
  SplitWords,
  TableIcon,
} from '@/views/BrandIcons';
import LoginModal from '@/views/LoginModal';
import NepalAsiaMapSection from '@/views/NepalAsiaMapSection';
import RepositoryCard from '@/views/RepositoryCard';
import RepositoryDetailModal from '@/views/RepositoryDetailModal';

const COMPANY_BASE_URL = 'http://163.128.128.206:3000';
const LDCLOUD_SITE_URL = 'https://ldcloudnp.com';
const PORTAL_LOGIN_URL = 'https://portal.ldcloudnp.com/signin?next=%2F';

const QUICK_SETUP_GUIDES = [
  {
    id: 'apt',
    title: 'Debian / Ubuntu (apt)',
    snippet: `# /etc/apt/sources.list
deb https://mirror.ldcloudnp.com/debian trixie main contrib non-free-firmware
# Ubuntu:
deb https://mirror.ldcloudnp.com/ubuntu noble main universe multiverse`,
    preview: (
      <>
        <span className="cm"># /etc/apt/sources.list</span>
        {'\n'}deb <span className="hl">https://mirror.ldcloudnp.com/debian</span> \
        {'\n'}    trixie main contrib non-free-firmware
        {'\n'}
        <span className="cm"># Ubuntu:</span>
        {'\n'}deb <span className="hl">https://mirror.ldcloudnp.com/ubuntu</span> \
        {'\n'}    noble main universe multiverse
      </>
    ),
  },
  {
    id: 'dnf',
    title: 'RHEL family (dnf/yum)',
    snippet: `# AlmaLinux / Rocky baseurl
baseurl=https://mirror.ldcloudnp.com/almalinux/$releasever/BaseOS/$basearch/os/
# Rocky Linux:
baseurl=https://mirror.ldcloudnp.com/rockylinux/$releasever/BaseOS/$basearch/os/`,
    preview: (
      <>
        <span className="cm"># AlmaLinux / Rocky baseurl</span>
        {'\n'}baseurl=<span className="hl">https://mirror.ldcloudnp.com/</span>\
        {'\n'}
        <span className="hl">almalinux</span>/$releasever/BaseOS/$basearch/os/
        {'\n'}
        <span className="cm"># Rocky Linux:</span>
        {'\n'}baseurl=<span className="hl">https://mirror.ldcloudnp.com/</span>\
        {'\n'}
        <span className="hl">rockylinux</span>/$releasever/BaseOS/$basearch/os/
      </>
    ),
  },
  {
    id: 'iso',
    title: 'Debian CD/ISO & rsync',
    snippet: `# Download Debian amd64 ISO images
wget https://mirror.ldcloudnp.com/debian-cd/current/amd64/iso-cd/
# Mirror tree locally:
rsync -avz --delete rsync://mirror.ldcloudnp.com/debian-cd/ /var/spool/mirror/debian-cd/`,
    preview: (
      <>
        <span className="cm"># Download Debian amd64 ISO images</span>
        {'\n'}wget <span className="hl">https://mirror.ldcloudnp.com/debian-cd</span>/\
        {'\n'}    current/amd64/iso-cd/
        {'\n'}
        <span className="cm"># Mirror tree locally:</span>
        {'\n'}rsync -avz <span className="hl">rsync://mirror.ldcloudnp.com/debian-cd/</span>
      </>
    ),
  },
];

export default function RepositoriesPage({ adminMode = false }) {
  const {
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
    viewMode,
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
  } = useRepositoryController({ adminMode });

  const officialCount = repositories.filter((r) => r.badge === 'official').length;
  const publicCount = repositories.filter((r) => r.badge === 'public').length;
  const mirroredTotal = useMemo(
    () => calculateMirroredTotal(repositories),
    [repositories]
  );

  const anyModalOpen = Boolean(
    isLoginModalOpen ||
      isAddModalOpen ||
      isStatModalOpen ||
      isRouteModalOpen ||
      isFactModalOpen ||
      selectedRepo
  );

  useScrollReveal({
    motionPaused,
    dependencyKey: `${repositories.length}-${visibleRepositories.length}-${activeFilter}-${searchQuery}-${viewMode}-${isAdmin}-${statsCards.length}-${routes.length}-${facts.length}-${catalogUpdatedAt}`,
  });

  if (adminMode && !authReady) {
    return (
      <div className="admin-login-screen" aria-busy="true" />
    );
  }

  if (adminMode && !isAdmin) {
    return (
      <>
        <header className="site-header">
          <div className="wrap header-row">
            <a
              className="brand"
              href={LDCLOUD_SITE_URL}
              aria-label="LD Cloud official site"
            >
              <img src="/logo1.png" alt="LD Cloud" width={44} height={44} />
              <span className="brand-name">
                LD Cloud
                <small>NEPAL. CONNECTED.</small>
              </span>
            </a>

            <nav className="main-nav" aria-label="Main navigation">
              <a className="nav-link" href={LDCLOUD_SITE_URL}>
                Home
              </a>
              <a className="nav-link" href="/">
                Repositories
              </a>
              <a className="nav-link" href={`${LDCLOUD_SITE_URL}/contact`}>
                Contact Us
              </a>
            </nav>

            <div className="header-tools">
              <a
                id="nav-login-btn"
                className="portal-link"
                href={PORTAL_LOGIN_URL}
              >
                Client portal ↗
              </a>
              <a className="btn lime" href={`${LDCLOUD_SITE_URL}/contact`}>
                Let’s talk
                <ArrowUpRightIcon small />
              </a>
            </div>
          </div>
        </header>

        <LoginModal
          isOpen
          standalone
          onClose={() => {}}
          onLogin={handleLogin}
        />
      </>
    );
  }

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      {/* Header Navbar matching ldcloudnp.com destinations requested by user */}
      <header className="site-header">
        <div className="wrap header-row">
          <a
            className="brand"
            href={LDCLOUD_SITE_URL}
            aria-label="LD Cloud official site"
          >
            <img src="/logo1.png" alt="LD Cloud" width={44} height={44} />
            <span className="brand-name">
              LD Cloud
              <small>NEPAL. CONNECTED.</small>
            </span>
          </a>

          <nav className="main-nav" aria-label="Main navigation">
            <a className="nav-link" href={LDCLOUD_SITE_URL}>
              Home
            </a>
            <a className="nav-link is-active" href="#repositories">
              Repositories
            </a>
            <a className="nav-link" href={`${LDCLOUD_SITE_URL}/contact`}>
              Contact Us
            </a>

            {adminMode && isAdmin ? (
              <div className="nav-auth-group">
                <a className="nav-link" href="/">
                  Public View
                </a>
                <span
                  className="admin-mode-badge nav-admin-pill"
                  title={adminSession?.email}
                >
                  Admin
                </span>
                <button
                  type="button"
                  id="nav-logout-btn"
                  className="nav-login-btn is-logout"
                  onClick={handleLogout}
                >
                  <LogoutIcon />
                  Logout
                </button>
              </div>
            ) : null}
          </nav>

          <div className="header-tools">
            <a
              id="nav-login-btn"
              className="portal-link"
              href={PORTAL_LOGIN_URL}
            >
              Client portal ↗
            </a>
            <a className="btn lime" href={`${LDCLOUD_SITE_URL}/contact`}>
              Let’s talk
              <ArrowUpRightIcon small />
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Dark Hero matching http://163.128.128.206:3000/ */}
        <section id="top" className="repo-hero dark">
          <div className="wrap hero-top-grid">
            <div className="hero-copy">
              <div className="kicker" data-reveal="up">
                PUBLIC LINUX MIRROR · OPEN REPOSITORIES INDEX
              </div>
              <h1 className="reveal-heading">
                <SplitWords text="Big ideas." offset={0} />
                <br />
                <em>
                  <SplitWords text="Local cloud." offset={2} accent />
                </em>
              </h1>
              <p data-reveal="up" style={{ '--reveal-delay': '120ms' }}>
                Fast, unauthenticated Linux distribution and infrastructure package
                repositories served over HTTP, HTTPS, and rsync — powered by
                LD Cloud Core in Bishalnagar, Kathmandu for Nepal-first routing.
              </p>

              <div className="hero-actions" data-reveal="up" style={{ '--reveal-delay': '200ms' }}>
                <a className="btn lime" href="#repositories">
                  Browse repositories
                  <ArrowUpRightIcon small />
                </a>
                <button
                  type="button"
                  className="btn outline"
                  onClick={() =>
                    handleCopy('rsync://mirror.ldcloudnp.com', 'hero-rsync')
                  }
                >
                  {copiedKey === 'hero-rsync'
                    ? '✓ Copied rsync://mirror.ldcloudnp.com'
                    : 'rsync://mirror.ldcloudnp.com'}
                </button>
              </div>

              <div className="hero-micro" data-reveal="up" style={{ '--reveal-delay': '280ms' }}>
                <span className="mini-line" aria-hidden="true" />
                <span>HTTP · HTTPS · RSYNC · AUTO-SYNCED DAILY</span>
              </div>
            </div>

            <div
              className="hero-stats-panel"
              aria-label="Mirror summary metrics"
              data-reveal="up"
              style={{ '--reveal-delay': '160ms' }}
            >
              {isAdmin ? (
                <div className="hero-stats-admin-bar">
                  <span className="hero-stats-admin-title">
                    ADMIN · SUMMARY CARDS
                  </span>
                  <div className="hero-stats-admin-actions">
                    {hasStatsChanges ? (
                      <button
                        type="button"
                        className="hero-stat-tool-btn"
                        onClick={handleResetStats}
                      >
                        Reset
                      </button>
                    ) : null}
                    <button
                      type="button"
                      id="add-stat-btn"
                      className="hero-stat-tool-btn accent"
                      onClick={openAddStatModal}
                    >
                      + Add Stat
                    </button>
                  </div>
                </div>
              ) : null}

              {statsCards.map((card, index) => {
                const resolved = resolveStatCardDisplay(card, {
                  repositories,
                  mirroredTotal,
                  officialCount,
                });
                const isOddLast =
                  statsCards.length % 2 === 1 && index === statsCards.length - 1;

                return (
                  <div
                    key={card.id}
                    data-stat-id={card.id}
                    className={`hero-stat-box${isOddLast ? ' is-wide' : ''}`}
                    style={{ '--stat-idx': index }}
                  >
                    <div className="hero-stat-top">
                      <div className="hero-stat-value">
                        {resolved.value}
                        {resolved.unit ? <span>{resolved.unit}</span> : null}
                      </div>
                      {isAdmin ? (
                        <div className="hero-stat-edit-controls">
                          <button
                            type="button"
                            className="hero-stat-mini-btn"
                            onClick={() => openEditStatModal(card)}
                            title={`Edit ${card.label}`}
                          >
                            Edit
                          </button>
                          {statsCards.length > 1 ? (
                            <button
                              type="button"
                              className="hero-stat-mini-btn danger"
                              onClick={() => handleDeleteStat(card.id)}
                              title={`Remove ${card.label}`}
                            >
                              ✕
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <div className="hero-stat-label">
                      {card.label}
                      {isAdmin ? (
                        <span className="hero-stat-kind-pill">
                          {resolved.isDynamic ? 'Dynamic' : 'Fixed'}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Central Position & Nepal 3D Globe with Real LD Cloud Data */}
        <NepalAsiaMapSection
          motionPaused={motionPaused}
          suspended={anyModalOpen}
          isAdmin={isAdmin}
          routes={routes}
          facts={facts}
          hasRoutesChanges={hasRoutesChanges}
          hasFactsChanges={hasFactsChanges}
          onAddRoute={openAddRouteModal}
          onEditRoute={openEditRouteModal}
          onDeleteRoute={handleDeleteRoute}
          onResetRoutes={handleResetRoutes}
          onAddFact={openAddFactModal}
          onEditFact={openEditFactModal}
          onDeleteFact={handleDeleteFact}
          onResetFacts={handleResetFacts}
        />

        {/* Main Repositories Catalog Section */}
        <section id="repositories" className="section paper">
          <div className="wrap">
            <div className="catalog-header">
              <div className="catalog-header-copy" data-reveal="up">
                <div className="kicker">REPOSITORIES CATALOG</div>
                <h2 className="reveal-heading">
                  <SplitWords
                    text={`${repositories.length} repositories, one source.`}
                  />
                </h2>
                <p>
                  HTTP · HTTPS · rsync — all open, no authentication. Click any
                  card for full setup commands or copy a mirror URL directly.
                </p>
              </div>

              {/* Admin-only controls: visible strictly after signing in */}
              {isAdmin ? (
                <div className="catalog-header-actions">
                  <div className="view-toggle" role="group" aria-label="Catalog view mode">
                    <button
                      type="button"
                      id="view-mode-cards"
                      className={`view-toggle-btn${viewMode === 'cards' ? ' is-active' : ''}`}
                      onClick={() => setViewMode('cards')}
                    >
                      <GridIcon />
                      Cards
                    </button>
                    <button
                      type="button"
                      id="view-mode-table"
                      className={`view-toggle-btn${viewMode === 'table' ? ' is-active' : ''}`}
                      onClick={() => setViewMode('table')}
                    >
                      <TableIcon />
                      Table
                    </button>
                  </div>

                  {hasChangesFromDefault ? (
                    <button
                      type="button"
                      className="btn ghost compact"
                      onClick={handleResetRepositories}
                      title="Restore the original 6 repositories"
                    >
                      <ResetIcon />
                      Reset to default (6)
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="btn lime"
                    id="add-repository-btn"
                    onClick={openAddModal}
                  >
                    <PlusIcon small />
                    Add Repository
                    <ArrowUpRightIcon small />
                  </button>
                </div>
              ) : null}
            </div>

            {/* Search & Filter Controls */}
            <div className="catalog-toolbar" data-reveal="up" style={{ '--reveal-delay': '80ms' }}>
              <label className="search-box" aria-label="Search repositories">
                <SearchIcon />
                <input
                  ref={searchInputRef}
                  type="search"
                  placeholder="Search repositories, protocols, or URLs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>

              <div className="filter-pills" role="group" aria-label="Filter repositories">
                <button
                  type="button"
                  className={`filter-pill${activeFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => setActiveFilter('all')}
                >
                  All ({repositories.length})
                </button>
                <button
                  type="button"
                  className={`filter-pill${
                    activeFilter === 'official' ? ' is-active' : ''
                  }`}
                  onClick={() => setActiveFilter('official')}
                >
                  Official ({officialCount})
                </button>
                <button
                  type="button"
                  className={`filter-pill${
                    activeFilter === 'public' ? ' is-active' : ''
                  }`}
                  onClick={() => setActiveFilter('public')}
                >
                  Public ({publicCount})
                </button>
                {isAdmin && customCount > 0 ? (
                  <button
                    type="button"
                    className={`filter-pill${
                      activeFilter === 'custom' ? ' is-active' : ''
                    }`}
                    onClick={() => setActiveFilter('custom')}
                  >
                    Added ({customCount})
                  </button>
                ) : null}
              </div>
            </div>

            {/* Repository Cards Grid OR Admin Table View */}
            {visibleRepositories.length > 0 ? (
              isAdmin && viewMode === 'table' ? (
                <AdminRepositoryTable
                  repositories={visibleRepositories}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  onSelect={openDetailModal}
                  onEdit={openEditModal}
                  onDelete={handleDeleteRepository}
                  onAddNew={openAddModal}
                />
              ) : (
                <div className="repo-grid" id="repo-grid">
                  {visibleRepositories.map((repo, index) => (
                    <RepositoryCard
                      key={repo.id}
                      repository={repo}
                      revealIndex={index}
                      isAdmin={isAdmin}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                      onSelect={openDetailModal}
                      onEdit={isAdmin ? openEditModal : undefined}
                      onDelete={isAdmin ? handleDeleteRepository : undefined}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="empty-state">
                <h3>No matching repositories</h3>
                <p>
                  {isAdmin
                    ? 'Try clearing your search filter or add new repositories directly to the catalog.'
                    : 'Try clearing your search filter to view available repositories.'}
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn ghost compact"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveFilter('all');
                    }}
                  >
                    Clear filters
                  </button>
                  {isAdmin ? (
                    <button
                      type="button"
                      className="btn lime compact"
                      onClick={openAddModal}
                    >
                      + Add Repository
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Quick Setup Section (#usage) */}
        <section id="usage" className="section light usage-section">
          <div className="wrap">
            <div className="catalog-header">
              <div className="catalog-header-copy" data-reveal="up">
                <div className="kicker">QUICK SETUP</div>
                <h2 className="reveal-heading">
                  <SplitWords text="Point your package manager here." />
                </h2>
                <p>
                  Replace your upstream base URL with our open mirror endpoints for
                  APT, DNF/YUM, and ISO/rsync clients.
                </p>
              </div>
            </div>

            <div className="usage-grid">
              {QUICK_SETUP_GUIDES.map((guide, index) => {
                const key = `guide-${guide.id}`;
                const copied = copiedKey === key;
                return (
                  <article
                    key={guide.id}
                    className="usage-card"
                    data-reveal="up"
                    style={{ '--reveal-delay': `${index * 90}ms` }}
                  >
                    <div className="usage-card-head">
                      <h4>{guide.title}</h4>
                      <button
                        type="button"
                        className={`copy-btn${copied ? ' ok' : ''}`}
                        onClick={() => handleCopy(guide.snippet, key)}
                      >
                        {copied ? '✓' : 'Copy'}
                      </button>
                    </div>
                    <pre>{guide.preview}</pre>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Exact 1:1 Footer from http://163.128.128.206:3000/ */}
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <a className="brand" aria-label="LD Cloud home" href={COMPANY_BASE_URL}>
              <img alt="" width={44} height={44} src="/logo1.png" />
              <span className="brand-name">
                LD Cloud<small>NEPAL. CONNECTED.</small>
              </span>
            </a>
            <p className="footer-blurb">
              A local foundation for the next thing you build.
            </p>
          </div>
          <div className="footer-col">
            <strong>Build in the cloud</strong>
            <a href={`${COMPANY_BASE_URL}/cloud-servers`}>Cloud servers</a>
            <a href={`${COMPANY_BASE_URL}/private-cloud`}>Private cloud</a>
            <a href={`${COMPANY_BASE_URL}/storage-backup`}>Storage &amp; backup</a>
            <a href={`${COMPANY_BASE_URL}/security`}>Cloud security</a>
            <a href={`${COMPANY_BASE_URL}/marketplace`}>AI &amp; applications</a>
            <a href={`${COMPANY_BASE_URL}/pricing`}>Pricing &amp; quotes</a>
          </div>
          <div className="footer-col">
            <strong>Explore the data centre</strong>
            <a href={`${COMPANY_BASE_URL}/solutions/facility-overview`}>
              Facility overview
            </a>
            <a href={`${COMPANY_BASE_URL}/solutions/enterprise-colocation`}>
              Colocation
            </a>
            <a href={`${COMPANY_BASE_URL}/solutions/network-connectivity`}>
              Network &amp; connectivity
            </a>
            <a href={`${COMPANY_BASE_URL}/solutions/power-infrastructure`}>
              Power infrastructure
            </a>
            <a href={`${COMPANY_BASE_URL}/solutions/physical-security`}>
              Physical security
            </a>
            <a href={`${COMPANY_BASE_URL}/solutions/monitoring-operations`}>
              Monitoring &amp; operations
            </a>
          </div>
          <div className="footer-col">
            <strong>Stay connected</strong>
            <a href={`${COMPANY_BASE_URL}/about`}>About LD Cloud</a>
            <a href={`${COMPANY_BASE_URL}/resources`}>Guides &amp; resources</a>
            <a href={`${COMPANY_BASE_URL}/startups`}>For startups</a>
            <a href={`${COMPANY_BASE_URL}/support`}>Get support</a>
            <a href="mailto:info@ldgroups.com">info@ldgroups.com</a>
            <a href="tel:+97715971996">+977-01-5971996</a>
          </div>
        </div>
        <div className="wrap footer-bottom">
          <span>© 2026 L.D Infinity Pvt. Ltd.</span>
          <span>Bishalnagar, Kathmandu, Nepal</span>
          <button
            type="button"
            aria-pressed={motionPaused}
            onClick={toggleMotionPaused}
          >
            {motionPaused ? 'Resume motion' : 'Pause motion'}
          </button>
          <a
            href={`${COMPANY_BASE_URL}/contact?service=Service+terms+%26+privacy+enquiry#enquiry-form`}
          >
            Service terms &amp; privacy enquiries ↗
          </a>
        </div>
      </footer>

      {/* Global Toast */}
      <div
        className={`toast${toastVisible ? ' show' : ''}`}
        role="status"
        aria-live="polite"
      >
        {toastMessage || 'Copied'}
      </div>

      {/* Modals */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={closeLoginModal}
        onLogin={handleLogin}
      />

      {isAdmin ? (
        <>
          <AddRepositoryModal
            isOpen={isAddModalOpen}
            editingRepo={editingRepo}
            onClose={closeAddModal}
            onSave={handleSaveRepository}
          />
          <AdminStatModal
            isOpen={isStatModalOpen}
            editingStat={editingStat}
            onClose={closeStatModal}
            onSave={handleSaveStat}
          />
          <AdminRouteModal
            isOpen={isRouteModalOpen}
            editingRoute={editingRoute}
            onClose={closeRouteModal}
            onSave={handleSaveRoute}
          />
          <AdminFactModal
            isOpen={isFactModalOpen}
            editingFact={editingFact}
            onClose={closeFactModal}
            onSave={handleSaveFact}
          />
        </>
      ) : null}

      <RepositoryDetailModal
        repository={selectedRepo}
        isAdmin={isAdmin}
        copiedKey={copiedKey}
        onCopy={handleCopy}
        onClose={closeDetailModal}
        onEdit={isAdmin ? openEditModal : undefined}
        onDelete={isAdmin ? handleDeleteRepository : undefined}
      />
    </>
  );
}
