# Gaming Zone — Reservation System & Admin Dashboard

Mobile-first customer PlayStation reservation site and protected owner admin dashboard for **Gaming Zone** (`Asia/Kolkata`, INR `₹`).

## Architecture

- **Frontend (`client/`):** React + TypeScript + Vite + Tailwind CSS + TanStack Query + React Router + React Hook Form + Zod.
- **Backend (`server/`):** Node.js (ESM) + Express + Mongoose + Zod + Luxon + Helmet + CORS + Pino.
- **Database:** MongoDB Atlas (M0 replica set).

## Environment & Database Isolation

1. Copy `server/.env.example` to `server/.env`.
2. Configure two separate database names on your MongoDB Atlas M0 cluster:
   - `MONGODB_URI`: primary database (e.g. `.../gamingzone?retryWrites=true&w=majority`).
   - `MONGODB_TEST_URI`: isolated test database (`.../gamingzone_test?retryWrites=true&w=majority`).
3. Set `ADMIN_SESSION_SECRET` to a random string of at least 32 characters.

> **Isolation Guarantee:** `env.js` and `db.js` enforce that `NODE_ENV=test` can only connect to `gamingzone_test`, while `development` and `production` refuse to connect to `gamingzone_test`.

## Setup & Commands

Install dependencies in both packages:

```bash
cd server && npm install
cd ../client && npm install
```

Verify Atlas M0 ACID transaction support (both primary and `gamingzone_test` databases):

```bash
npm --prefix server run verify:tx
npm --prefix server run verify:tx -- --test-db
```

Seed initial gaming systems (`GTA6`, `MULTI_GAME`) and `Gaming Zone` settings:

```bash
npm --prefix server run seed
```

Create the initial super-admin user (reads `ADMIN_BOOTSTRAP_USERNAME` / `ADMIN_BOOTSTRAP_PASSWORD` from env or prompts interactively):

```bash
npm --prefix server run bootstrap-admin
```

Run locally:

```bash
npm run dev:server
npm run dev:client
```

Run tests & client build:

```bash
npm --prefix server run test:unit
npm --prefix client run build
```

## Atlas M0 Backup & Restore Strategy

MongoDB Atlas **M0** free-tier clusters do **not** include automated continuous cloud backups. Use the built-in EJSON export/restore scripts (which preserve `ObjectId` and `Date` types plus SHA-256 checksums):

- **Manual export:**
  ```bash
  npm --prefix server run backup:export
  ```
  Exports all collections (`resources`, `venueSettings`, `bookings`, `resourceBlocks`, `adminUsers`, `adminAuditLogs`, `bookingGuards`) into `server/backups/backup-<timestamp>/` and prunes older snapshots beyond `BACKUP_RETENTION_COUNT` (default `14`).
- **Scheduled daily export (recommended before launch):**
  - **Windows Task Scheduler:** Run PowerShell as needed:
    ```powershell
    powershell -ExecutionPolicy Bypass -File d:\HobbyProjects\GamingZone\server\scripts\register-backup-task.ps1
    ```
    Then sync `server/backups/` to cloud storage (Google Drive / OneDrive / S3).
  - **Linux/Render/GitHub Actions cron:** Run `npm --prefix server run backup:export` on a daily schedule.
- **Restore from a snapshot (transactional + checksum-verified):**
  ```bash
  npm --prefix server run backup:restore -- --dir ./backups/backup-<timestamp> --confirm
  ```

## Production Deployment Checklist

1. **Database (MongoDB Atlas M0):**
   - Configure `MONGODB_URI` pointing to your production DB (not `gamingzone_test`).
   - Run `npm --prefix server run verify:tx` and `npm --prefix server run seed`.
   - Run `npm --prefix server run bootstrap-admin` to create the owner login.
2. **Backend (Render / Railway / Node Host):**
   - Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `VENUE_TIMEZONE=Asia/Kolkata`, `CLIENT_ORIGIN=https://<your-vercel-domain>`, and a strong `ADMIN_SESSION_SECRET` (32+ chars).
3. **Frontend (Vercel / Static Host):**
   - Set `VITE_API_BASE_URL=https://<your-api-domain>/api/v1`.
   - `client/vercel.json` is configured for SPA rewrites (`/admin/*`).
4. **QR Poster:**
   - Once your production domain is live, open `/admin/settings` and download the **Venue QR Code Poster** pointing to your production URL.
