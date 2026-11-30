# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Meal-plan JSON template

Use **Plan → Download template** to download `weekly-meal-plan-template.json`. It uses the week selected in the app and includes all seven dates, each with **Breakfast, Lunch, Dinner and Snack** (28 meal slots total). Every slot includes `proteinGrams` and `fibreGrams` as optional fields, initially `null` because the app should not assume nutrition values.

Before importing, fill in a non-empty `mealName` for each meal you want to keep and delete rows you do not need. Keep dates within the template's Sunday–Saturday week. The top-level `weekStart` must remain that week's Sunday.

Each meal object uses:

- `date`: `YYYY-MM-DD` within the template week.
- `mealType`: exactly `breakfast`, `lunch`, `dinner`, or `snack`.
- `mealName`: required non-empty text for rows you import.
- `recipeName`: optional; exact match to a saved recipe to link it.
- `ingredients`: optional list of strings (or a comma-separated string if preferred).
- `proteinGrams`, `fibreGrams`: optional non-negative JSON numbers; keep `null` when unknown.

Example completed meal:

```json
{
  "date": "2026-11-29",
  "mealType": "breakfast",
  "mealName": "Oatmeal with berries",
  "recipeName": "Optional exact saved recipe name",
  "ingredients": ["Oats", "Berries"],
  "proteinGrams": 12,
  "fibreGrams": 8
}
```

Import via the Plan page, with the same week selected. The example date is illustrative; use dates from the downloaded template's actual week. Ask ChatGPT to preserve the JSON structure, use the four exact lowercase meal types, fill selected rows and remove unused rows.

## Phase 4: weekly plan actions

- **Copy another week** copies planned meal slots from an earlier Sunday-start week into the currently selected week. Matching target meal slots are replaced; unrelated target slots remain.
- **Clear this week’s meal plan** removes planned meals and the weekly plan metadata for the selected week. Shopping and freezer inventory are intentionally preserved.
- Both actions use an accessible confirmation dialog, show a live status, and write through the app database API so open views refresh.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. PWA installation and service workers require HTTPS or localhost. Keep downloaded backups secure; they may contain sensitive health information.

## Template verification checklist

1. Select the target week and download the template.
2. Confirm there are 28 rows, covering all seven dates and all four meal types, with `proteinGrams` and `fibreGrams` set to `null`.
3. Fill meal names, remove unused rows, and replace null nutrition fields with non-negative numbers when known.
4. Import the completed template into the same selected week and confirm entries appear under the intended categories.
