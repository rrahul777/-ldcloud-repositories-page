# LD Cloud — Repositories Catalog (`repositories, one source.`)

Standalone **frontend-only** web application inside [`frontend/`](file:///D:/Personal/Project/LDCloud%20Repositories-page-Deployment/frontend) styled and engineered to match the live LD Cloud website (`https://ldcloudnp.com/`) with public mirror endpoints served on `https://mirror.ldcloudnp.com/`.

---

## 1. Key Capabilities (Public Visitor vs. Authenticated Admin)

This application runs on **two routes (`/` and `/admin`)** with clean, role-aware behavior controlled through browser authentication (`frontend/src/models/authModel.js`):

| Capability | Public Visitor (`/` Route) | Authenticated Admin (`/admin` Route) |
| :--- | :--- | :--- |
| **Navbar Links** | `Home` (`https://ldcloudnp.com/`), `Repositories`, `Contact Us`, `Login` (`https://portal.ldcloudnp.com/signin?next=%2F`) | `Home`, `Repositories`, `Contact Us`, `Public View` (`/`), `Admin` pill + `Logout` |
| **Hero Summary Cards** | Dynamic `Repositories` (`6`), `Mirrored Total` (`8.2 TB`), `Official` (`4`); **Fixed** `Network` (`10 Gbps`) & `Auto-sync` (`Daily`) | **Full Edit / `+ Add Stat` / Delete / Reset** on all summary cards (can change fixed values like `10 Gbps` or add metrics like `Uptime SLA`) |
| **Central Position & 3D Nepal Map** | Interactive 3D extruded relief map of Nepal (7 provinces + outer border) focused on Kathmandu (`Bishalnagar`) with exact city POP locations (`Janakpur`, `Biratnagar`, `Birgunj`, `Butwal`, `Chitwan`, `Pokhara`, `Nepalgunj`) and authentic `ldcloudnp.com` latency | Full Nepal route rows **Edit / `+ Add Route` / Delete / Reset** |
| **Repositories Catalog** | 6 real cards (`Ubuntu`, `AlmaLinux`, `Rocky Linux`, `OPNsense`, `Debian`, `Debian CD/ISO`), live search, badge filters, URL copy, Setup modal | Full **Add / Edit / Delete / Reset** repositories + **`Cards` / `Table` View Switcher** (spreadsheet-style `AdminRepositoryTable`) |
| **Footer** | Exact 1:1 LD Cloud footer matching `http://163.128.128.206:3000/` | Exact 1:1 LD Cloud footer + Pause/Resume motion control |

> **Demo Admin Credentials (Frontend-Only Validation via Salted SHA-256):**
> - **Email:** `ldcloude@gmail.com.np` *(starts with lowercase `l`)*
> - **Password:** `ldcloud#90i_` *(starts with lowercase `l`)*
>
> `frontend/src/models/authModel.js` validates normalized email + password against **salted SHA-256 hashes** (`sha256Hex`) so no plaintext credentials ship in the built JS bundle, verifies `sessionStorage` with a cryptographic integrity tag, and enforces a 5-attempt / 30-second brute-force lockout. Replace `authenticateAdmin`, `getAdminSession`, and `clearAdminSession` in `authModel.js` with your real `/api/auth/login` endpoint before production deployment.

---

## 2. Tech Stack & Design System (Matched from `163.128.128.206:3000`)

- **Framework:** Next.js `16.5.2` (App Router, `output: 'export'`, `devIndicators: false`)
- **UI Library:** React `19.3.1` (`'use client'` MVC modules, single `/` entry)
- **Styling:** Pure Vanilla CSS (`tokens.css` + `globals.css`) matching LD Cloud exact tokens:
  - Dark hero / header / footer surface: `#07111e`, `#0d1d2d`, `#0b1725`
  - Paper & surface panels: `#f4f6f3`, `#ffffff`, border `#e0e6e1`
  - Accents: Electric Lime (`#dbff80` primary CTA/badges), Ice Cyan (`#68e3e0` secondary accent), Featured Cobalt (`#2962ff`)
  - Fonts: `Manrope` (`next/font/google`) + monospace technical metadata (`SFMono-Regular, Consolas, monospace`)
- **Icons:** 24×24 inline stroke SVGs (`stroke="currentColor"`, `strokeWidth="1.5"`)
- **Scroll Reveal Motion:** Custom IntersectionObserver + pointer spotlight + magnetic buttons + word-split hero reveal (`scrollRevealController.js`) matching `163.128.128.206:3000`
- **Dev / Preview Server:** Configured on `host: '0.0.0.0'` and `port: 5175`

### Quick Start Commands

```bash
cd frontend
npm install
npm run dev       # Development server at http://localhost:5175/
npm run build     # Builds static site into frontend/out/
npm run preview   # Serves frontend/out/ on http://0.0.0.0:5175/
```

---

## 3. Clean MVC Folder Structure

Every file inside `frontend/src/` follows strict **Model – View – Controller** separation so both backend engineers and non-coders immediately know where data, actions, and screens live:

```text
frontend/src/
├── app/
│   ├── layout.jsx                  # Loads Google font (Manrope), metadata & globals.css
│   ├── page.jsx                    # Public `/` entry route rendering <RepositoriesPage />
│   └── admin/page.jsx              # Protected `/admin` route rendering <RepositoriesPage adminMode />
├── models/                         # LAYER 1: DATA, SCHEMAS & PERSISTENCE (SWAP FOR API HERE)
│   ├── authModel.js                # Admin login validator & sessionStorage state
│   ├── repositoryModel.js          # Initial 6 mirror.ldcloudnp.com cards, dynamic stats & CRUD storage
│   └── asiaMapData.js              # Official Nepal 7-province 3D geometry, exact POP coords & routes storage
├── controllers/                    # LAYER 2: STATE, AUTH HANDLERS & INTERACTIONS
│   ├── repositoryController.js     # Central MVC hook connecting Views <-> Models (auth, stats, repos, table)
│   └── scrollRevealController.js   # Scroll-reveal word split, spotlight, parallax & reduced-motion logic
├── views/                          # LAYER 3: PURE UI COMPONENTS & MODALS
│   ├── RepositoriesPage.jsx        # Navbar, Hero summary metrics, Catalog & 1:1 Footer
│   ├── RepositoryCard.jsx          # Repository card (clickable setup, URL copy, Admin Edit/Delete)
│   ├── AdminRepositoryTable.jsx    # Admin-only spreadsheet table view with inline Copy/Setup/Edit/Delete
│   ├── NepalAsiaMapSection.jsx     # Interactive 3D globe centered on Bishalnagar, Kathmandu + Nepal routes
│   ├── LoginModal.jsx              # Navbar "Login" modal authenticating Admin access on `/`
│   ├── AddRepositoryModal.jsx      # Admin Add / Edit Repository modal (instant grid/table update)
│   ├── AdminStatModal.jsx          # Admin modal to edit existing Hero Stats or "+ Add Stat"
│   ├── AdminRouteModal.jsx         # Admin modal to edit/add Nepal peering latency rows
│   ├── RepositoryDetailModal.jsx   # Package manager setup snippets & mirror endpoints modal
│   └── BrandIcons.jsx              # Minimal inline 24x24 vector icon suite & SplitWords animator
└── styles/                         # LAYER 4: THEME TOKENS & GLOBAL STYLESHEET
    ├── tokens.css                  # Extracted palette, typography & shadow variables
    └── globals.css                 # Full responsive layout, modals, 3D globe, table & animations
```

---

## 4. Authentic Data Sources

### A. Initial 6 Repositories (Served on `https://mirror.ldcloudnp.com/`)
1. **Ubuntu** (`official`, `4.7 TB`, `19 Aug 2026`, `HTTP · HTTPS · RSYNC`)
2. **AlmaLinux** (`official`, `1.5 TB`, `19 Aug 2026`, `HTTP · HTTPS · RSYNC`)
3. **Rocky Linux** (`official`, `646 GB`, `19 Aug 2026`, `HTTP · HTTPS · RSYNC`)
4. **OPNsense** (`official`, `233 GB`, `19 Aug 2026`, `HTTP · HTTPS · RSYNC`)
5. **Debian** (`public`, `1.1 TB`, `19 Aug 2026`, `HTTP · HTTPS · RSYNC`)
6. **Debian CD/ISO** (`public`, `56 GB`, `18 Aug 2026`, `HTTP · HTTPS · RSYNC`)

Calculated live initial footprint: `4.7 TB + 1.5 TB + 646 GB + 233 GB + 1.1 TB + 56 GB = 8.2 TB`.

### B. Authentic Network & Facility Data (from `https://ldcloudnp.com/`)
- **Core Facility:** Bishalnagar, Kathmandu, Nepal (`27.72°N, 85.32°E`)
- **Avg Domestic Latency:** `12–18ms` (Nepal-first routes across Kathmandu IX, Chitwan, Pokhara, Birgunj/Butwal, Biratnagar, Nepalgunj)
- **Uptime SLA:** `99.99%` · **Capacity:** `48+ Racks · 500kVA` · **Support:** `24/7 NOC`
- **Architecture:** `Carrier-neutral · BGP-ready`, `Multi-ISP resilience`, `10G/40G capable`, `IPv4 / IPv6`

---

## 5. Backend Developer Integration Guide (Swapping Local Storage for REST APIs)

All persistence lives exclusively inside `frontend/src/models/`. **You never need to rewrite `views/` or visual components when wiring PostgreSQL/MySQL/MongoDB or REST APIs.**

### Step 1: Connect Admin Authentication (`models/authModel.js`)
Replace `authenticateAdmin`, `getAdminSession`, and `clearAdminSession` (which currently check salted SHA-256 digests locally with signed `sessionStorage` + attempt rate limiting) with real HTTP-only cookie / JWT calls:
- `POST /api/auth/login` -> validates hashed bcrypt/argon2 credentials in your `admin_users` table and returns session payload `{ email, role: 'admin', loggedInAt }`.
- `GET /api/auth/me` -> checks cookie/token on page load so Admins stay logged in across refreshes.
- `POST /api/auth/logout` -> revokes cookie/session server-side.

### Step 2: Connect Repositories & Hero Summary Stats (`models/repositoryModel.js`)
Swap the localStorage helpers with your REST endpoints:
- `GET /api/repositories` -> returns `RepositoryItem[]` matching:
  ```json
  {
    "id": "ubuntu",
    "name": "Ubuntu",
    "category": "Debian / APT",
    "badge": "official",
    "badgeLabel": "Official mirror",
    "featured": true,
    "iconKey": "ubuntu",
    "description": "Official Ubuntu archive mirror...",
    "size": "4.7 TB",
    "lastSynced": "19 Aug 2026",
    "protocols": ["HTTP", "HTTPS", "RSYNC"],
    "httpsUrl": "https://mirror.ldcloudnp.com/ubuntu/",
    "httpUrl": "http://mirror.ldcloudnp.com/ubuntu/",
    "rsyncUrl": "rsync://mirror.ldcloudnp.com/ubuntu/",
    "syncCommand": "rsync -avz --delete rsync://mirror.ldcloudnp.com/ubuntu/ /var/spool/mirror/ubuntu/",
    "setupSnippetTitle": "Debian / Ubuntu (/etc/apt/sources.list)",
    "setupInstructions": "deb https://mirror.ldcloudnp.com/ubuntu noble main",
    "browseUrl": "https://mirror.ldcloudnp.com/ubuntu/",
    "isCustom": false
  }
  ```
- `POST /api/repositories`, `PUT /api/repositories/:id`, `DELETE /api/repositories/:id`, `POST /api/repositories/reset`
- `GET /api/stats`, `POST /api/stats`, `PUT /api/stats/:id`, `DELETE /api/stats/:id`, `POST /api/stats/reset`

### Step 3: Connect Nepal Peering Routes (`models/asiaMapData.js`)
Swap `getRoutesRows`, `createRouteRow`, `updateRouteRow`, `deleteRouteRow`, and `resetRoutesRows` with:
- `GET /api/routes`, `POST /api/routes`, `PUT /api/routes/:id`, `DELETE /api/routes/:id`

### Step 4: Embedding into the Main LD Cloud Site (`163.128.128.206:3000` / `ldcloudnp.com`)
To embed this Repositories page directly as a native route inside the company's Next.js app (e.g., `/repositories`):
1. Copy `frontend/src/models/`, `frontend/src/controllers/`, and `frontend/src/views/` into your main app's `src/`.
2. Merge `frontend/src/styles/tokens.css` and `frontend/src/styles/globals.css` rules into your main stylesheet.
3. Mount `<RepositoriesPage />` in `src/app/repositories/page.jsx` (and reuse your existing main navbar/footer components if desired).

<img width="1905" height="1027" alt="image" src="https://github.com/user-attachments/assets/2152f709-3ad0-4398-8ad3-a9d6324a509d" />

