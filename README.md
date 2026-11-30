# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Phase 4: weekly plan actions

- **Copy another week** copies planned meal slots from an earlier Sunday-start week into the currently selected week. Matching target meal slots are replaced; unrelated target slots remain.
- **Clear this week’s meal plan** removes planned meals and the weekly plan metadata for the selected week. Shopping and freezer inventory are intentionally preserved.
- Both actions use an accessible confirmation dialog, show a live status, and write through the app database API so open views refresh.

## Test Phase 4

1. Create a few planned meals across the source week, then select a later target week and copy. Verify day/meal slots, recipe/nutrition snapshots and week IDs are correct.
2. Add an unrelated target meal; copy another source plan and confirm the unrelated slot remains while colliding slots are replaced.
3. Cancel a copy confirmation and verify no changes. Try invalid/current/future source weeks.
4. Clear a test week. Confirm cancellation preserves it, confirmation removes its planned meals, and shopping/freezer items remain.
5. Test keyboard operation and responsive layouts for these controls.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. PWA installation and service workers require HTTPS or localhost. Keep downloaded backups secure; they may contain sensitive health information.
