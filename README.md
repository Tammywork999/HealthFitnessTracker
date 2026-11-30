# My Health & Fitness Planner

Local-first health and fitness PWA. Stages A–C provide the app shell, IndexedDB foundation, Today, Progress and fasting. Stage D adds a local recipe library and meal nutrition tracking. Stage E adds manual activity and exercise logging.

## Stage D features

- Create, edit and delete recipes, including category, ingredients, method, servings and protein/fibre per serving.
- Log a recipe or a custom meal to Breakfast, Lunch, Dinner or Snack. Recipe nutrition is calculated by servings; custom meals accept direct protein/fibre totals.
- Edit and delete meal records. Each record stores its nutrition totals as a snapshot, so later recipe edits/deletion do not silently rewrite logged history.
- Today shows protein and fibre totals against the editable Settings goals, progress bars, and today's meal list. Nutrition tab includes recipe library and today's meals.

## Stage E features

- Log manual activities such as walking, running, cycling, swimming, strength, yoga/mobility, sport or other movement.
- Store local date, duration, optional distance, optional effort level and notes; entries can be edited or deleted with confirmation.
- Today shows today's activity minutes and sessions; Exercise provides history; Progress shows weekly minutes for the last four Sunday–Saturday weeks.
- Activities are personal records only, do not estimate calories, and do not provide medical or exercise prescriptions.
- Uses the existing `activity_records` IndexedDB store, so no database version upgrade or destructive migration is required.

## Privacy and setup

All personal records are kept in the browser's local IndexedDB. No account, analytics or remote service. Stage F (planning) and Stage G (backup/restore) are not implemented. Browser storage is not a backup; avoid relying on it for important personal health data until backup and restore exist and have been tested.

From the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA installation and service workers require HTTPS or localhost. On iOS, test through HTTPS hosting.

## Stage E test checklist

1. Open Exercise and log a walk, run, strength session or other activity for today with duration; optionally include distance, effort and notes.
2. Confirm Today displays today's minutes and session list; log a second activity and verify the total adds up.
3. Edit an activity, save changes and verify Today, Exercise and Progress update.
4. Delete a test activity; confirm after the prompt and verify its removal and recalculated totals.
5. Log activities on dates in different weeks; Progress should show weekly minutes and counts for the last four Sunday–Saturday weeks.
6. Refresh and verify records persist. Confirm Stage C fasting/weight and Stage D recipes/meals continue to work; check console for errors.

Actual Safari/iPhone/iPad checks must be performed by the user. Changes on this app origin/device do not synchronize to other devices.
