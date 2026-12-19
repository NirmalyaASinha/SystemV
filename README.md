# SystemV (`sv.learnvlsi.in`)

Cloud **SystemVerilog & Design Verification** learning platform powered by a zero-dependency frontend server, an Express + **MongoDB Atlas** unified backend, **Firebase Auth** (Google & GitHub OAuth + Custom Claims), disk-based course content CMS, an **`/admin`** console, and a context-aware **Google Gemini AI Tutor**.

## Architecture

| Layer | Runtime | Port | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend & Static Proxy** | Node.js v20 (`server.mjs`) | `127.0.0.1:3040` | Serves `index.html`, `assets/`, `favicon.svg`, `labs/`, `/login`, `/signup`, `/api/health`; blocks internal dirs & `.env`/`.zip` files; proxies `/api/v1/*` and `/admin*` → `:4100`. |
| **Backend API & Admin Console** | Node.js v20 + Express (`backend/src/server.js`) | `127.0.0.1:4100` | Course CMS API, Auth middleware, MongoDB Atlas persistence, Billing webhook skeleton, Gemini AI Tutor, and `/admin` console. |
| **Primary Database** | MongoDB Atlas (`learnvlsi`) | — | Unified multi-app LearnVLSI schema shared across `systemv`, `esim`, and `vplay`. |
| **Authentication** | Firebase Auth (Auth-only Admin SDK) | — | Google & GitHub OAuth on the client; `verifyIdToken` + `setCustomUserClaims` on the server (no Firestore DB writes). |
| **Course Content** | Local Disk (`content/`) | — | 8 modules, 40 lessons, 240 MCQs, 16 RTL quests, 16 DV/Bug Hunt quests, 13 starter & 13 solution `.sv` labs, 9 study guides, and 5 waveform presets. |
| **Reverse Proxy** | Caddy v2 | `80` / `443` | Routes `sv.learnvlsi.in` (`/api/*` & `/admin*` → `:4100`, rest → `:3040`) with security headers. |

## Guest Preview vs. Signed-In Users

- **Guest Preview (zero DB writes, no anonymous Firebase accounts):**
  - Starts fresh at **0 XP · Lv 1 Gate Novice · 0 lessons · empty history** (only `systemv_theme` is stored in `localStorage`).
  - Up to **3 free lab runs** and **3 free AI prompts** per session (`sessionStorage`).
  - Explore modules (M01–M02 free, M03–M08 Pro-locked), browse labs, and inspect waveforms.
- **Signed-In Users (Google / GitHub OAuth):**
  - Profile, XP, streak, progress, saved `.sv` sandbox drafts, Pro upgrade requests, and daily AI quotas persist in **MongoDB Atlas (`learnvlsi`)**.
  - Cloud-synced username, 16 illustrated avatars, `.sv` downloads, multi-seed verification blasts, and dynamic Verification Badge ID (`sv.learnvlsi.in/verify/SV-<UID8>`).

## MongoDB Atlas Collections & Indexes (`learnvlsi`)

Indexes are automatically created on backend startup via `backend/src/config/mongo.js`:

- `users` (`_id: uid`): unique `{ email: 1 }` — stores `entitlements` (`allAccess`, `systemv`, `esim`, `vplay`), `stats` (`totalXp`, `streakDays`, `lastActiveAt`).
- `orders`: unique `{ gatewayOrderId: 1 }` — idempotent payment gateway orders.
- `pro_requests`: unique sparse `{ paymentRef: 1 }`, `{ status: 1, createdAt: -1 }` — manual UPI UTR / coupon requests with `targetApp`.
- `ai_usage`: unique `{ uid: 1, date: 1, app: 1 }`, TTL `{ createdAt: 1 }` (`90 days`).
- `audit_logs`: `{ createdAt: -1 }` — admin approvals, entitlement updates, CMS edits, and backups.
- `systemv_progress`: unique `{ uid: 1, itemType: 1, itemId: 1 }` — first-completion XP enforcement.
- `systemv_sandbox_drafts`: unique `{ uid: 1, filename: 1 }` — signed-in `.sv` drafts (200 KB cap).

## Repository Layout

```text
SystemV/
├── index.html                  # Standalone UI (Astryx tokens, Light/Dark, animated OAuth modal)
├── server.mjs                  # Zero-dep static server + /api/v1 & /admin proxy
├── favicon.svg                 # Emerald V. icon
├── ecosystem.config.cjs        # PM2 config for `systemv` (:3040)
├── caddy-systemv.conf          # Reference Caddy site block for sv.learnvlsi.in
├── lib/systemvApi.js           # Frontend API client SDK
├── assets/                     # Artwork + 16 avatars (assets/avatars/)
├── labs/                       # Starter SystemVerilog lab files
├── astryx/                     # React 19 + StyleX Astryx starter tokens/shell
├── content/                    # Disk-based Course Content CMS (JSON, .sv labs, study guides)
└── backend/
    ├── .env.example            # Required env template (copy to backend/.env)
    ├── ecosystem.systemv.config.cjs  # PM2 config for `systemv-api` (:4100)
    ├── admin/                  # Admin Console UI served at /admin
    ├── frontend-sdk/           # Source copy of systemv-api-client.js
    └── src/
        ├── config/             # env.js, mongo.js, firebase.js (Auth-only)
        ├── middleware/         # auth.js, rateLimit.js
        ├── routes/             # content.js, users.js, ai.js, billing.js, admin.js
        ├── services/           # userStore.js, contentStore.js, geminiService.js
        └── server.js           # Express entrypoint
```

## Setup & Deployment

### 1. Configure Environment
```bash
cd backend
cp .env.example .env
chmod 600 .env
```
Fill in:
- `MONGODB_URI` and `MONGODB_DB=learnvlsi`
- `FIREBASE_SERVICE_ACCOUNT_PATH=/home/civo/SystemV/secrets/firebase-service-account.json` (`chmod 600`)
- `FIREBASE_WEB_API_KEY`, `FIREBASE_WEB_AUTH_DOMAIN`, `FIREBASE_WEB_PROJECT_ID`, `FIREBASE_WEB_APP_ID`
- `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.5-flash`
- `ADMIN_EMAILS=nirmalyasinha@learnvlsi.in,contact@learnvlsi.in`
- *(Optional)* `BILLING_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `BILLING_WEBHOOK_SECRET`

### 2. Install Backend Dependencies & Syntax Check
```bash
cd backend
npm install --omit=dev
npm run check
```

### 3. Run with PM2
```bash
# Frontend (:3040)
pm2 start /home/civo/SystemV/ecosystem.config.cjs

# Backend API & Admin (:4100)
cd /home/civo/SystemV/backend
pm2 start ecosystem.systemv.config.cjs

pm2 save
```

### 4. Firebase Console Configuration
1. **Authentication → Sign-in method:** Enable **Google** and **GitHub** (OAuth only).
2. **Authentication → Settings → Authorized domains:** Add `sv.learnvlsi.in`.

### 5. Health Check
```bash
curl -s http://127.0.0.1:4100/api/v1/health
curl -sI http://127.0.0.1:3040/
curl -sI http://127.0.0.1:4100/admin/
```

## Core API Endpoints

- `GET /api/v1/health` — Live status for content counts, MongoDB Atlas, Firebase Auth, and Gemini API.
- `GET /api/v1/content/modules` & `/modules/:id` — Server-side Pro gating (`m01`–`m02` free, `m03`–`m08` locked unless Pro/Admin).
- `GET /api/v1/content/{quizzes,arena,labs,study-guides,waveforms}` — Dynamic course content APIs.
- `GET|PATCH /api/v1/users/me` — Profile & unified entitlements.
- `POST /api/v1/users/progress` — Record lesson, MCQ, RTL/DV quest completion (first-completion XP).
- `GET|PUT /api/v1/users/drafts` — Load/save signed-in `.sv` sandbox drafts.
- `POST /api/v1/users/pro-requests` — Submit manual UPI UTR / coupon request (`targetApp`).
- `GET /api/v1/ai/quota` & `POST /api/v1/ai/chat` — Gemini AI Tutor with live `pageContext` & atomic daily quotas.
- `POST /api/v1/billing/{create-order,webhook}` — Webhook-ready billing skeleton with HMAC-SHA256 verification.
- `/admin` & `/api/v1/admin/*` — Admin Console for Pro approvals (syncing Firebase Custom Claims across `systemv`/`esim`/`vplay`/`all_access`), user entitlements, CMS editors, Gemini draft generator, audit logs, and backup ZIP export.

## Security Notes

- Never commit `.env`, `*.env`, `secrets/`, `*service-account*.json`, `*.zip`, or `logs/`. All are excluded in `.gitignore`.
- `server.mjs` explicitly returns `403 Forbidden` for `backend/`, `content/`, `logs/`, `secrets/`, dotfiles, `.zip` archives, and any `*.env` file.
- `DEV_BYPASS_AUTH` is hardcoded disabled whenever `NODE_ENV=production`.
