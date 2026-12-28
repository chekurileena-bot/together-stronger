# Together Stronger

A calm, pastel-themed local-first habit tracker, life planner, wellness journal, and shared scrapbook designed for two local profiles (`Female` and `Male`) on the same device and browser.

## Local-First Architecture

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + shadcn/ui + Lucide React
- **Primary Database:** IndexedDB via **Dexie.js** (`src/lib/database/`, 31 structured stores + versioned migrations v1–v4)
- **Lightweight Preferences:** Browser `localStorage` (active profile selection, theme preference, and last backup timestamp only)
- **Charts:** Recharts
- **Offline Support:** Service Worker (`public/sw.js`) + `/offline` fallback page + live offline status indicator
- **No Backend Required:** No Supabase, Firebase, cloud database, or external authentication configuration is required.

> **Important Storage & Privacy Notice:**
> - Local profiles (`Female` and `Male`) are convenient device profiles for switching perspectives on one browser—they are not encrypted or cloud-authenticated accounts.
> - Your information is stored on this device and browser only and does not automatically synchronize with another phone or computer.
> - Clearing browser site data or uninstalling the browser can permanently delete IndexedDB records and photos unless you have exported a backup. **Regular JSON backups are strongly recommended.**

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Run the development server**

   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Backing Up & Restoring Data

1. Open **Settings** (`/settings`) from the sidebar or top navigation bar.
2. Under **Versioned Backup & Restore**, choose whether to include compressed photos, then click **Export JSON backup** to download a portable `.json` backup file.
3. To restore on the same or another browser, click **Import JSON backup**, review the validation and duplicate detection summary, and confirm **Merge (skip duplicates)** or **Replace all existing data**.

## Verification Commands

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```
