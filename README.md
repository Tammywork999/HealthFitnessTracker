# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Phase 3: data tools and safety

- Backups can include selected categories; the default is all categories. Export files are JSON, local to the device and unencrypted.
- Import previews the filename, export date, category list and record counts before restore.
- Restore can replace selected categories or merge. Merge updates matching IDs, keeps unrelated existing records and skips a different-ID weight on an already-used date or an additional active fasting session.
- A configurable 30-day reminder uses local browser storage to track whether an export was recorded. It cannot verify the downloaded file remains available and does not send notifications.
- Settings displays an approximate browser storage estimate and warns near capacity when the browser supports the Storage API.
- `js/schema-migrations.js` provides a version-step registry for future IndexedDB upgrades. Migration callbacks run synchronously inside `onupgradeneeded`; no schema version is changed by this groundwork commit.

## Phase 3 manual checks

1. Select one category and export; verify the JSON contains only the selected store(s). Select all and verify all current stores are included.
2. Choose a valid backup; check preview counts and dates. Cancel and verify no data changed.
3. Try Replace on a disposable category and verify only selected categories are replaced.
4. Try Merge with matching IDs, unrelated IDs, duplicate weight dates and active fasting sessions; verify same-ID records update while date/active-fast conflicts are skipped.
5. Toggle the 30-day reminder; verify status text, then clear the recorded date in localStorage to test the overdue/no-backup message.
6. Review the storage estimate/warning and confirm unavailable estimates are explained without blocking the app.
7. Verify Stage G export/import and Stages A–F at desktop/mobile sizes. Actual browser and device tests must be run by the user.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. PWA installation and service workers require HTTPS or localhost. Keep downloaded backups secure; they may contain sensitive health information.
