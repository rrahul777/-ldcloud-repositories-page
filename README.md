# LD Cloud — Repositories Catalog (`repositories, one source.`)

Two-tier **Static Next.js Frontend (`frontend/`) + Express & Local Self-Hosted MongoDB Backend (`backend/`)** application styled and engineered to match the live LD Cloud website (`https://ldcloudnp.com/`) with public mirror endpoints served on `https://mirror.ldcloudnp.com/`.

---

## 1. Architecture Overview (Strict Two-Folder Separation)

- **`frontend/`**: 100% static-exportable Next.js 16.5.2 App Router (`output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`) building into `frontend/out/`. Zero plaintext credentials, zero password hashes, and zero `localStorage` catalog state live in the static bundle.
  - Also includes `frontend/scripts/preview-server.mjs` (port `5175`), a hardened static gateway for staging (`10.10.109.102`) that serves `frontend/out/` and reverse-proxies `/api/*` requests to `backend/` (`127.0.0.1:5176`).
- **`backend/`**: Standalone Node.js + Express + Mongoose API server (port `5176`) connected strictly to **local self-hosted MongoDB** (`mongodb://127.0.0.1:27017/ldcloud_mirror`).
  - Automatically seeds the initial 6 repositories (without `category`), 5 hero summary cards, and 8 Nepal peering routes on startup **only when each collection is empty**.
  - Enforces server-side Admin authentication using salted SHA-256 verification, signed session-scoped `HttpOnly` cookies (with Bearer token fallback), MongoDB-backed `AdminSession` tracking with automatic 8-second logout after direct `/admin` tab close (`TAB_CLOSE_GRACE_MS=8000`), 5-attempt / 30s brute-force lockout protection, strict URL scheme sanitization (`https://`, `http://`, `rsync://` only), and `Cache-Control: no-store, no-cache, must-revalidate` on API responses so edits published in `/admin` immediately appear for all visitors across all devices.

---

## 2. Clean Project Tree

```text
LDCloud Repositories-page-Deployment/
├── .gitignore
├── README.md
├── context-prompt.txt
├── backend/
│   ├── .env                          # Local runtime config (gitignored)
│   ├── .env.example                  # Template environment variables
│   ├── .gitignore
│   ├── package.json                  # express, mongoose, cors, dotenv, cookie-parser
│   └── src/
│       ├── config/
│       │   └── db.js                 # Local MongoDB Mongoose connection & health helper
│       ├── controllers/
│       │   ├── authController.js     # login, me, logout, tab-open, tab-close
│       │   ├── catalogController.js  # GET /api/health, GET /api/catalog
│       │   ├── factController.js     # Facility specs CRUD + reset
│       │   ├── repositoryController.js
│       │   ├── routeController.js
│       │   └── statController.js
│       ├── middleware/
│       │   └── authMiddleware.js     # Salted SHA-256 check, session cookie, AdminSession grace & cleanup
│       ├── models/
│       │   ├── AdminSession.js       # Server-side admin session & activeTabs store (TTL indexed)
│       │   ├── FacilityFact.js       # Central Position facility spec schema (ordered)
│       │   ├── PeeringRoute.js       # Nepal peering route schema (ordered)
│       │   ├── Repository.js         # Repository schema (no category field, ordered)
│       │   ├── StatCard.js           # Hero summary card schema (ordered)
│       │   └── seedDefaults.js       # Idempotent startup seeding + reset helpers
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── catalogRoutes.js
│       │   ├── factRoutes.js
│       │   ├── repositoryRoutes.js
│       │   ├── routeRoutes.js
│       │   └── statRoutes.js
│       ├── utils/
│       │   ├── uniqueId.js
│       │   └── validators.js         # Input validation, URL sanitization & setup snippets
│       └── server.js                 # Express app entrypoint (0.0.0.0:5176)
└── frontend/
    ├── .gitignore
    ├── jsconfig.json
    ├── next.config.mjs               # output: 'export', trailingSlash: true
    ├── package.json
    ├── public/
    │   └── logo1.png
    ├── out/                          # Static HTML/CSS/JS export served by Nginx or preview gateway
    ├── scripts/
    │   └── preview-server.mjs        # Static gateway + /api/* reverse proxy on 0.0.0.0:5175
    └── src/
        ├── app/
        │   ├── layout.jsx            # Manrope Google font + metadata + styles
        │   ├── page.jsx              # Public `/` route
        │   └── admin/page.jsx        # Protected `/admin` route
        ├── controllers/
        │   ├── repositoryController.js
        │   └── scrollRevealController.js
        ├── models/
        │   ├── apiClient.js          # Same-origin / NEXT_PUBLIC_API_URL fetch client (no-store)
        │   ├── asiaMapData.js        # Official 7-province Nepal 3D geometry & routes API client
        │   ├── authModel.js          # Backend cookie session client
        │   └── repositoryModel.js    # Initial schemas, metric calculators & repos/stats API client
        ├── styles/
        │   ├── globals.css
        │   └── tokens.css
        └── views/
            ├── AddRepositoryModal.jsx    # Admin Add/Edit repository modal ("Save & Publish")
            ├── AdminFactModal.jsx        # Admin Facility Spec modal ("Save & Publish")
            ├── AdminRepositoryTable.jsx  # Admin spreadsheet table view
            ├── AdminRouteModal.jsx       # Admin Nepal route modal ("Save & Publish")
            ├── AdminStatModal.jsx        # Admin Hero Stat modal ("Save & Publish")
            ├── BrandIcons.jsx
            ├── LoginModal.jsx
            ├── NepalAsiaMapSection.jsx
            ├── RepositoriesPage.jsx
            ├── RepositoryCard.jsx
            └── RepositoryDetailModal.jsx
```

---

## 3. Key Capabilities (Public Visitor vs. Authenticated Admin)

| Capability | Public Visitor (`/` Route) | Authenticated Admin (`/admin` Route) |
| :--- | :--- | :--- |
| **Navbar Links** | `Home` (`https://ldcloudnp.com/`), `Repositories`, `Contact Us`, `Client portal ↗` | `Home`, `Repositories`, `Contact Us`, `Public View` (`/`), `Admin` pill + `Logout` |
| **Hero Summary Cards** | Dynamic `Repositories` (`6`), `Mirrored Total` (`8.2 TB`), `Official` (`4`); `Network` (`10 Gbps`) & `Auto-sync` (`Daily`) | Full **Edit / `+ Add Stat` / Delete / Reset** persisted in MongoDB via `Save & Publish` |
| **Central Position & 3D Nepal Map** | Interactive 3D extruded relief map of Nepal (7 provinces + outer border) centered on Kathmandu (`Bishalnagar`, `6–10ms` avg domestic latency) with exact city POPs and hover/tap tooltips | Full Facility Specs (`Core Facility`, `Avg Domestic Latency`, `Routing`, `Connectivity`) & Nepal route rows **Edit / `+ Add` / Delete / Reset** persisted in MongoDB via `Save & Publish` |
| **Repositories Catalog** | 6 real cards (`Ubuntu`, `AlmaLinux`, `Rocky Linux`, `OPNsense`, `Debian`, `Debian CD/ISO`), live search, badge filters, URL copy, Setup modal | Full **Add / Edit / Delete / Reset** repositories persisted in MongoDB via `Save & Publish` + **`Cards` / `Table` View Switcher** |
| **Footer** | Exact 1:1 LD Cloud footer | Exact 1:1 LD Cloud footer + Pause/Resume motion toggle |

> **Admin Credentials:**
> - **Email:** `ldcloude@gmail.com.np`
> - **Password:** `<configured-admin-password>` *(masked for security; verified strictly server-side in `backend/src/middleware/authMiddleware.js` via salted SHA-256 digests — `0` credentials or hashes shipped in `frontend/out/`)*

### Admin Session & Automatic 8-Second Tab-Close Logout

- **Browser session cookie (`ldcloud_admin_token`):** Issued without `Max-Age` or `Expires` so it remains a true browser session cookie. Cookie attributes are `HttpOnly: true`, `SameSite: 'lax'`, `Path: '/'`, and `Secure` enabled dynamically only when the request is HTTPS (`req.secure` or `x-forwarded-proto === 'https'`), keeping plain HTTP staging (`http://10.10.109.102:5175`) working seamlessly alongside HTTPS production. `POST /api/auth/logout` clears the cookie with matching flags and revokes the server-side session (`sid`) immediately.
- **Server-side `AdminSession` store & `TAB_CLOSE_GRACE_MS=8000`:** Every login embeds a unique `sid` in the signed token and creates a MongoDB `AdminSession` document (`sid`, `activeTabs` of `{ tabId, lastSeenAt, gen }`, `closedAt`, `revoked`, `createdAt`, `expiresAt` with TTL index). A lightweight cleanup job periodically marks expired sessions revoked and purges old entries; expired or revoked sessions are also rejected immediately on read and clear the client cookie.
- **Direct tab close vs. `F5` reload vs. multi-tab (`tabId` + `sendBeacon`):**
  - Each `/admin` tab generates a unique `tabId` in `sessionStorage` (persists across `F5` reloads in that tab, unique across separate tabs).
  - On `/admin` mount and `pageshow` (when authenticated), the client calls `POST /api/auth/tab-open` to register `tabId` and clear `closedAt`.
  - On `pagehide` (leaving or closing `/admin`), the client sends `navigator.sendBeacon('/api/auth/tab-close', ...)` (accepting both `application/json` and `text/plain` JSON blobs). The backend removes `tabId` from `activeTabs` and sets `closedAt = Date.now()` **only when `activeTabs` becomes empty**.
  - **Direct tab close:** Once no `/admin` tabs remain open and `Date.now() - closedAt >= TAB_CLOSE_GRACE_MS` (default `8000` ms, configurable e.g. `5000–10000`), the session is revoked and reopening `/admin` shows the login form with no Admin UI flash.
  - **`F5` refresh survival:** `sessionStorage` keeps `tabId`, and `GET /api/auth/me?tabId=...&gen=...` immediately re-registers the tab and cancels the countdown (with monotonic `gen` ignoring out-of-order stale beacons).
  - **Multi-tab & background tab safety:** Opening `/admin` in two tabs tracks two separate `tabId`s; closing Tab 1 leaves Tab 2 in `activeTabs` (`closedAt` stays `null`), so Tab 2 remains authenticated. Because there is no aggressive `setInterval` heartbeat timeout, switching to `/` while `/admin` stays open in a throttled background tab never causes accidental logouts.

---

## 4. Local Development Quick Start

### A. Backend API (Local MongoDB required on `127.0.0.1:27017`)

```bash
cd backend
cp .env.example .env   # Edit SESSION_SECRET for production
npm install
npm start              # Connects to mongodb://127.0.0.1:27017/ldcloud_mirror, auto-seeds, listens on 0.0.0.0:5176
```

### B. Static Frontend & Preview Gateway

```bash
cd frontend
npm install
npm run build          # Builds static bundle into frontend/out/
npm run preview        # Serves frontend/out/ on 0.0.0.0:5175 and proxies /api/* -> http://127.0.0.1:5176
```

---

## 5. Ubuntu Server Setup (Local MongoDB + PM2 Staging on `10.10.109.102`)

### Step 1: Install & Start Local Self-Hosted MongoDB (`mongod`)

On Ubuntu 22.04 / 24.04 LTS:

```bash
# Import MongoDB 8.0 GPG key & repository (adjust jammy/noble for your Ubuntu release)
sudo apt-get update && sudo apt-get install -y gnupg curl
curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-8.0.gpg --dearmor

echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/8.0 multiverse" | \
  sudo tee /etc/apt/sources.list.d/mongodb-org-8.0.list

sudo apt-get update
sudo apt-get install -y mongodb-org

# Enable and start local mongod service (bound to 127.0.0.1:27017 by default)
sudo systemctl enable --now mongod
sudo systemctl status mongod --no-pager
```

### Step 2: Configure `backend/.env`

```bash
cd /opt/ldcloud-repositories/backend
cat << 'EOF' > .env
PORT=5176
HOST=0.0.0.0
MONGODB_URI=mongodb://127.0.0.1:27017/ldcloud_mirror
CORS_ORIGIN=*
SESSION_SECRET=$(openssl rand -hex 32)
TAB_CLOSE_GRACE_MS=8000
EOF
chmod 600 .env
```

*(If running the command above in a shell where single quotes prevent `$(openssl rand -hex 32)` expansion, generate the secret first with `openssl rand -hex 32` and paste it into `SESSION_SECRET=`.)*

### Step 3: Build Frontend & Start Services with PM2 (`ldcloud@10.10.109.102`)

```bash
# 1. Install backend deps
cd /opt/ldcloud-repositories/backend
npm ci --omit=dev

# 2. Build static frontend export
cd /opt/ldcloud-repositories/frontend
npm ci
npm run build

# 3. Start Backend API (port 5176) and Frontend Preview Gateway (port 5175) via PM2
cd /opt/ldcloud-repositories/backend
pm2 start src/server.js --name ldcloud-mirror-api

cd /opt/ldcloud-repositories/frontend
API_TARGET=http://127.0.0.1:5176 pm2 start scripts/preview-server.mjs --name ldcloud-mirror-web

pm2 save
pm2 startup
```

Verify staging health:

```bash
curl -i http://127.0.0.1:5176/api/health
curl -i http://127.0.0.1:5175/api/catalog
```

---

## 6. Production Nginx Configuration (`mirror.ldcloudnp.com` on `163.128.128.28`)

On production (`163.128.128.28`), **zero Node.js processes** are required on `.28`. Pure Nginx serves the static files copied from `frontend/out/` and reverse-proxies `/api/` to the backend API server (e.g., `http://10.10.109.102:5176` or your private upstream IP/port):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name mirror.ldcloudnp.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mirror.ldcloudnp.com;

    # TLS certificates managed by Certbot / internal PKI
    ssl_certificate     /etc/letsencrypt/live/mirror.ldcloudnp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mirror.ldcloudnp.com/privkey.pem;

    # Static export directory copied from frontend/out/
    root /var/www/mirror.ldcloudnp.com/out;
    index index.html;

    # Security headers matching preview gateway
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Reverse-proxy all API calls to the Node/Express + MongoDB backend
    location /api/ {
        proxy_pass http://10.10.109.102:5176;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;

        # Always pass live uncached database responses through
        proxy_no_cache 1;
        proxy_cache_bypass 1;
    }

    # Static Next.js assets (immutable cache)
    location /_next/static/ {
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        try_files $uri =404;
    }

    # Clean trailing-slash routing for `/` and `/admin/`
    location / {
        add_header Cache-Control "no-cache" always;
        try_files $uri $uri/ $uri/index.html =404;
    }
}
```

---

## 7. Preview

<img width="1905" height="1027" alt="image" src="https://github.com/user-attachments/assets/2152f709-3ad0-4398-8ad3-a9d6324a509d" />
