# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Meal-plan JSON template

Use **Plan → Download template** to get `weekly-meal-plan-template.json`. It is valid JSON and ready to give to ChatGPT: `weekStart` is set to the current Sunday and `meals` starts empty, so importing it without edits will not create sample meals. Ask ChatGPT to preserve the top-level structure and return valid JSON only.

Each meal object uses these fields:

- `date`: real `YYYY-MM-DD` date from Sunday through Saturday of `weekStart`.
- `mealType`: exactly `breakfast`, `lunch`, `dinner`, or `snack`.
- `mealName`: required non-empty text.
- `recipeName`: optional; exact match to a saved recipe if you want to link one.
- `ingredients`: optional string array (recommended) or comma-separated string.
- `proteinGrams`, `fibreGrams`: optional non-negative JSON numbers.

Example meal object (replace dates with dates in the template's actual week):

```json
{
  "date": "2026-11-29",
  "mealType": "breakfast",
  "mealName": "Example meal",
  "recipeName": "Optional exact saved recipe name",
  "ingredients": ["Ingredient 1", "Ingredient 2"],
  "proteinGrams": 25,
  "fibreGrams": 6
}
```

Import via the Plan page. Check that the selected week matches `weekStart` before importing. A static illustrative date above is only an example; use real dates in the downloaded template's week.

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

1. Download the template and parse it as JSON; it should contain a real Sunday `weekStart` and an empty `meals` array.
2. Ask ChatGPT to add meal objects following the field guide, with dates within that specific Sunday–Saturday week.
3. Import the completed file and confirm the meals appear in the intended week.
4. Check a recipe link uses an exact saved recipe name and optional nutrition values are numbers.
