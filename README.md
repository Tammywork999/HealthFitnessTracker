# My Health & Fitness Planner

Local-first health and fitness PWA. Stages A–C provide the app shell, IndexedDB foundation, Today, Progress and fasting. Stage D adds a local recipe library and meal nutrition tracking.

## Stage D features

- Create, edit and delete recipes, including category, ingredients, method, servings and protein/fibre per serving.
- Log a recipe or a custom meal to Breakfast, Lunch, Dinner or Snack. Recipe nutrition is calculated by servings; custom meals accept direct protein/fibre totals.
- Edit and delete meal records. Each record stores its nutrition totals as a snapshot, so later recipe edits/deletion do not silently rewrite logged history.
- Today shows protein and fibre totals against the editable Settings goals, progress bars, and today's meal list. Nutrition tab includes recipe library and today's meals.
- All personal records are kept in the browser's local IndexedDB. No account, analytics or remote service.

Stage E (Exercise), Stage F (planning), and Stage G (backup/restore) are not implemented. Browser storage is not a backup; avoid relying on it for important personal health data until backup and restore exist and have been tested.

## Run locally

From the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA installation and service workers require HTTPS or localhost. On iOS, test through HTTPS hosting.

## Stage D test checklist

1. Open Settings and confirm the database is Ready; Stage D uses the existing `recipes` and `meal_records` stores and does not require destructive migration.
2. In Nutrition, create a recipe with ingredients, method, servings, protein and fibre per serving; refresh and confirm it persists.
3. Edit its nutrition and details; verify recipe displays the updated information. Delete a test recipe and confirm existing meal records (if any) remain.
4. Log that recipe as breakfast with 1 serving; confirm Today totals match per-serving amounts. Change serving count to 2 and verify values double.
5. Log a custom snack and enter direct protein/fibre amounts; confirm daily totals add both records.
6. Edit and delete meal entries; confirm totals recalculate and lists update.
7. Set protein/fibre goals under Settings; confirm progress labels and bars update without exceeding 100%.
8. Refresh and verify recipes and today's meals persist. Check the browser console and confirm prior Stage C fasting, weight, habits, notes and measurements still work.

Actual Safari/iPhone/iPad checks must be performed by the user. Changes on this app origin/device do not synchronize to other devices.
