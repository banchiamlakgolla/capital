# Capital Pro — Multi-Content Discovery, Promotion & Referral Platform

Implementation of the baseline architecture, database schema, REST API, React admin dashboard, and Flutter mobile app specified under [`docs/`](./docs/).

> **Scope note:** All documents under `docs/` are marked *Version 1.0/1.1 — proposed baseline pending owner confirmation*. Accordingly, this implementation includes all confirmed features and **explicitly excludes** unresolved behaviors:
> - No public visitor login/accounts table
> - No `saved_posts` / bookmarking backend (the **Saved** tab is a clear placeholder)
> - No SMS / short-code `8186` integration (the **Play** tab is a clear placeholder, and `sms:` URLs are blocked by URL validation)
> - No inferred installs or ad revenue (outbound link clicks are tracked separately from external ad-provider metrics)
> - Launch partner branding (e.g., partner name, headline, image, Open URL, footer credit) is **100% configurable** via the backend and admin dashboard — nothing is hardcoded.

---

## Repository Structure

```text
capitalPro/
├── docs/                  # Source SRS, architecture, DB design, API spec, UI/UX, ERD & wireframes
├── database/
│   ├── schema.sql         # PostgreSQL DDL (tables, CHECK constraints, indexes, FKs)
│   └── seed.sql           # Roles, 6 confirmed categories, default ad placements
├── backend/               # Node.js + Express REST API (/api/v1)
├── admin/                 # React.js (Vite) private admin dashboard
├── mobile/                # Flutter mobile app (Android / iOS / Web)
└── docker-compose.yml     # Local PostgreSQL 16 service
```

---

## 1. Database Setup (PostgreSQL)

Option A — **Docker Compose** (easiest):
```bash
docker compose up -d postgres
```
This starts PostgreSQL on `localhost:5432` and automatically runs `database/schema.sql` and `database/seed.sql`.

Option B — **Local PostgreSQL**:
Create a database named `capital_db` and user `capital`, then point `backend/.env` `DATABASE_URL` to it and run the backend migrate & seed scripts below.

---

## 2. Backend API (`backend/`)

```bash
cd backend
cp .env.example .env       # edit DATABASE_URL and JWT_SECRET as needed
npm install
npm run db:migrate         # applies database/schema.sql
npm run db:seed            # seeds roles, 6 categories, ad placements, sample posts, promo, and admin accounts
npm run dev                # http://localhost:4000/api/v1
```

**Default local seed accounts** (override via `.env` before seeding, and change immediately in production):
- **Owner:** `admin@capitalplatform.local` / `ChangeMe123!`
- **Content Manager:** `editor@capitalplatform.local` / `EditorPass123!`

**Run backend unit tests:**
```bash
cd backend
npm test
```

### Key API Endpoints (`/api/v1`)

| Group | Method & Path | Description |
|---|---|---|
| Public | `GET /health` | API + DB health check |
| Public | `GET /launch-promotions/active` | Active launch interstitial config (or `promotion: null`) |
| Public | `GET /ad-placements/active` | Active ad slot configs |
| Public | `GET /categories` | Active categories with published counts |
| Public | `GET /categories/:slug/posts` | Paginated published posts in category |
| Public | `GET /posts` | Paginated published feed (`category`, `post_type`, `sort`, `featured`, `page`, `limit`) |
| Public | `GET /posts/:id` | Full post by UUID or slug |
| Public | `POST /posts/:id/view` | Best-effort view tracking |
| Public | `GET /posts/:id/related` | Related published posts |
| Public | `GET /search?q=` | Search published titles, excerpts, and bodies |
| Public | `POST /click-events` | Best-effort `outbound_click` / `promotion_click` tracking |
| Admin | `POST /admin/auth/login`, `/logout`, `GET /me` | JWT auth + server-side token revocation (`revoked_tokens`) |
| Admin | `GET/POST/PATCH/DELETE /admin/posts` | CRUD + `/publish`, `/unpublish`, `/archive` |
| Admin | `GET/POST/DELETE /admin/media` | Multipart media upload (JPEG/PNG/WebP/GIF/MP4/WebM) |
| Admin | `GET/POST/PATCH/DELETE /admin/categories` | Category management & ordering |
| Admin | `GET/POST/PATCH/DELETE /admin/launch-promotions` | Launch interstitial campaigns (owner write) |
| Admin | `GET /admin/analytics/summary`, `/posts/:id` | Views, outbound clicks & external provider disclaimer |
| Admin | `GET/PATCH /admin/ad-placements` | Ad placement settings (owner write) |
| Admin | `GET/POST/PATCH /admin/users`, `GET /admin/roles` | RBAC user management (owner only) |
| Admin | `GET /admin/audit-logs` | Administrative audit trail (owner only) |

---

## 3. Admin Dashboard (`admin/`)

```bash
cd admin
cp .env.example .env       # defaults to Vite proxy -> http://localhost:4000
npm install
npm run dev                # http://localhost:5173
```

**Production build:**
```bash
npm run build
```

Includes: Login (no public registration), Overview, Posts list & filters, Post Editor with media upload & multi-link management + Mobile Preview modal, Categories, Media Library, Launch Promotions with **live v1.1 wireframe phone preview**, Analytics (bar chart + per-post link breakdown), Admin Users & Roles (owner only), and Settings (Ad Placements + Audit Logs).

---

## 4. Mobile App (`mobile/`)

```bash
cd mobile
flutter pub get
# Android emulator (targets host http://10.0.2.2:4000/api/v1 by default):
flutter run
# Physical device / web / custom server:
flutter run --dart-define=API_BASE_URL=http://YOUR_LAN_IP:4000/api/v1
```

Screens implemented:
1. **Launch Advertisement Interstitial (v1.1)**: dimmed splash backdrop, persistent top `Continue to app` bar, configurable card with `Advertisement` badge, partner name, `Open →` CTA, configurable footer credit, and automatic fallback straight to Home on API error.
2. **Home**: search entry bar, paginated feed cards, in-feed & bottom banner ad slots (clearly labelled).
3. **Categories**: six confirmed categories (`Apps`, `Videos`, `Free Airdrops`, `World`, `Entertainment`, `Technology`) with filtered post lists.
4. **Search**: debounced search with loading/empty/error/retry states.
5. **Post Details**: full description, media, primary contextual external action (`Download`/`Watch`/`Participate`/`Read More`), secondary links, non-blocking outbound click tracking, and related posts.
6. **Play & Saved**: honest placeholder screens pending owner confirmation.

> **Platform folders:** The Flutter Dart application (`lib/`, `test/`, `pubspec.yaml`) is ready. Run `flutter create . --platforms=android,ios` inside `mobile/` if you want Flutter to regenerate native Android/iOS runner shells for your local SDK version.

---

## Pending Project-Owner Decisions (from `docs/`)

1. Android-only vs. Android & iOS release target.
2. Launch promotion display frequency (every launch vs. once per session) and countdown duration.
3. Exact footer publisher credit wording.
4. Purpose, provider, consent, and cost of the **Play** (SMS short code `8186`) tab.
5. Intended behavior of the **Saved** tab.
6. Selected ad network provider, ad formats, and commercial model (CPC / CPI / CPM / sponsorship).
7. Video hosting/embedding strategy and analytics retention policy.
