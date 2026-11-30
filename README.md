# My Health & Fitness Planner

Local-first health and fitness PWA. Stages A–C provide the app shell, IndexedDB foundation, Today, Progress and fasting. Stage D adds the recipe library and meal nutrition tracking. Stage E adds manual activity logging. Stage F adds weekly meal planning, shopping and freezer inventory.

## Stage F features

- Plan breakfast, lunch, dinner and snacks for each day of a selected Sunday–Saturday week using saved recipes.
- Save/edit weekly plans locally, switch weeks, and log a planned recipe as a meal record with its nutrition snapshot.
- Generate missing shopping-list entries from ingredients in the planned recipes, without removing existing or checked items.
- Add shopping items by category, check them off, and remove items; lists are kept per selected week.
- Track freezer items with optional quantities and use-by dates; remove entries as stock is used.
- Uses the existing `weekly_plans`, `daily_plans`, `shopping_items` and `freezer_items` IndexedDB stores. No schema upgrade or destructive migration.

## Privacy and setup

All personal records are kept in the browser's local IndexedDB. No account, analytics or remote service. Stage G (backup/restore) is not implemented. Browser storage is not a backup; avoid relying on it for important personal health data until backup and restore exist and have been tested.

From the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA installation and service workers require HTTPS or localhost. On iOS, test through HTTPS hosting.

## Stage F test checklist

1. Create a recipe in Nutrition with ingredients. Open Plan, choose a week and assign recipes to several meal slots; save, switch weeks and return to verify persistence.
2. Use “Log meal” beside a planned slot. Confirm the meal appears in Nutrition/Today and contributes the recipe's per-serving protein and fibre.
3. Generate shopping items from the plan; verify ingredients are added once and existing checked shopping items are preserved.
4. Add a categorized shopping item, check it off, remove it, refresh and verify state persists. Switch weeks and confirm lists are scoped per week.
5. Add freezer inventory with optional quantity and use-by date; refresh and verify it remains. Remove an item and confirm removal.
6. Confirm Stages C–E still work, and check browser console for errors. Actual Safari/iPhone/iPad checks must be performed by the user.

Changes on this app origin/device do not synchronize to other devices. Browser storage is not a permanent backup.
