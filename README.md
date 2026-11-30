# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Phase 1 stability improvements

- Shared, timezone-safe local date and Sunday week-start helpers are available from `js/date-utils.js`.
- Successful database writes notify the app refresh coordinator so open Today, Plan, Nutrition, Progress and Exercise views stay in sync without navigation/reload loops.
- The coordinator refreshes only the views affected by a change and the current page; it also refreshes date-sensitive views just after local midnight.
- Database write validation is centralized in `validateRecord`; invalid dates and out-of-range values are rejected before writes.
- The service worker uses a versioned cache, precaches the complete Stage G shell, removes old app caches, and uses network-first for HTML, scripts and styles so updates are not pinned to stale assets.

## Backup and restore

Settings provides local JSON backup export and guarded full restore. Restore validates the file before writing, asks for confirmation, and commits all stores in one IndexedDB transaction. Backups are not encrypted; keep them secure.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. PWA installation and service workers require HTTPS or localhost.

## Phase 1 manual test checklist

1. Add/edit a meal on Today; confirm Plan and Nutrition totals refresh without navigating away.
2. Add a meal in Plan; confirm Today and nutrition totals refresh when their views are open.
3. Add a weight, activity, habit check and measurement; verify corresponding summaries refresh.
4. Save an invalid date or out-of-range value through the database-backed forms; confirm it is rejected and an actionable form error appears.
5. Leave the app open across local midnight and confirm Today is refreshed for the new date.
6. Reload online and offline; confirm current assets load and an updated service worker replaces the previous cache.
7. Verify backup export/restore still works and test Stages A–G for regressions.
