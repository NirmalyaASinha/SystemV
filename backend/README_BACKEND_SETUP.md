# SystemV Backend & Admin Console Setup Guide (100% Cloud Firestore Edition)

This package provides a stateless Node.js 20 + Express + **Cloud Firestore** + Firebase Auth + Google Gemini API backend and a standalone `/admin` console for **SystemV** (`sv.learnvlsi.in`). It has **zero SQLite / native C++ dependencies** and does not touch existing `~/Vplay`, `~/Esim`, or `~/Ops` services.

## 1. Firestore Collections (Prefix: `FIRESTORE_PREFIX=systemv_`)

- `systemv_users/{uid}` — Profile, Gen-Z avatar, role (`user`/`admin`), plan (`free`/`pro`), `proExpiresAt`, `xp`, `streakDays`
- `systemv_users/{uid}/progress/{itemType}_{itemId}` — Completed lessons, solved Arena quests, quiz scores
- `systemv_users/{uid}/ai_usage/{YYYY-MM-DD}` — Daily Gemini AI request & token counters
- `systemv_pro_requests/{id}` — Student Pro upgrade requests (UPI UTR / Txn ID, status, admin review)
- `systemv_audit_logs/{id}` — Full admin audit trail

> Deploy `firestore.rules` in Firebase Console so students can read their own profile/progress while all writes (especially `plan`, `role`, and `pro_requests` approvals) happen strictly through this backend.

## 2. Quick Install & Start on Civo VM (`/home/civo/SystemV`)

```bash
mkdir -p /home/civo/SystemV/{backend,content,logs,secrets}

# 1. Unzip course content & backend
unzip -o SystemV_course_content.zip -d /home/civo/SystemV/content
unzip -o SystemV_backend_admin.zip -d /home/civo/SystemV/backend

# 2. Install pure-JS dependencies
cd /home/civo/SystemV/backend
npm install --omit=dev

# 3. Configure environment variables
cp .env.example .env
nano .env   # Add GEMINI_API_KEY, FIREBASE_SERVICE_ACCOUNT_PATH, FIREBASE_WEB_* & ADMIN_EMAILS

# 4. Start via PM2 (additive — does NOT restart Vplay, Esim, or Ops)
pm2 start ecosystem.systemv.config.cjs
pm2 save
```

## 3. Caddy Reverse Proxy (Additive Only)

Append `Caddyfile.systemv.snippet` to `/etc/caddy/Caddyfile`, validate, and reload:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```
