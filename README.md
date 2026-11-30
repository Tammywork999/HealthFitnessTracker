# My Health & Fitness Planner

Local-first health and fitness PWA. Stages A–C provide the app shell, IndexedDB foundation, Today, Progress and fasting. Stage D adds the recipe library and meal nutrition tracking. Stage E adds manual activity logging. Stage F adds weekly planning, shopping and freezer inventory.

## Stage F features

- Plan breakfast, lunch, dinner and snacks for each day of a selected Sunday–Saturday week using saved recipes or manual meal names.
- Import a ChatGPT-generated JSON plan with a chosen week, dates, meal types, names, ingredients and optional protein/fibre values. Download the included JSON template from Plan. Import replaces matching date/meal slots and leaves other saved slots intact; matching saved recipe names link the plan to recipes.
- Log a planned meal to the Nutrition meal records, including its nutrition snapshot.
- Add planned ingredients to the selected week's shopping list. Duplicate ingredient names are skipped; existing checked items remain checked.
- Shopping list has a single full-width item field and Add item button; entries can be checked or removed and are saved per week.
- Freezer inventory supports item name, numeric quantity, unit, optional use-by date, and accessible plus/minus quantity controls.
- Uses the existing `weekly_plans`, `daily_plans`, `shopping_items` and `freezer_items` IndexedDB stores. No schema upgrade or destructive migration.

### Meal plan JSON format

```json
{
  "weekStart": "2026-11-29",
  "meals": [
    {
      "date": "2026-11-30",
      "mealType": "breakfast",
      "mealName": "Overnight oats",
      "ingredients": ["Rolled oats", "Milk", "Berries"],
      "proteinGrams": 20,
      "fibreGrams": 8
    }
  ]
}
```

`weekStart` should be the Sunday for the week. Meal types are `breakfast`, `lunch`, `dinner`, or `snack`; each meal date must fall within that Sunday–Saturday week. `recipeName` can optionally match a saved recipe. Protein and fibre are optional and default to the matched recipe's per-serving values, or zero for a manual meal. You may create the JSON with ChatGPT, save it as a `.json` file, then choose **Import meal plan JSON**. Review the entries after import; manual edits still work in the planner.

## Privacy and setup

All personal records are kept in the browser's local IndexedDB. No account, analytics or remote service. Stage G (backup/restore) is not implemented. Browser storage is not a backup; avoid relying on it for important personal health data until backup and restore exist and have been tested.

From the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA installation and service workers require HTTPS or localhost. On iOS, test through HTTPS hosting.

## Stage F test checklist

1. Download the plan JSON template and import a completed plan containing several meal types. Verify the selected week, meals, optional ingredients and nutrition values.
2. Manually add a meal in another slot, save the plan, switch weeks and return; verify it persists.
3. Use Log meal on a planned entry; verify it appears in Nutrition/Today and nutrition totals update.
4. Add planned ingredients to shopping; verify duplicates are skipped and checked items stay checked.
5. Add a shopping item using the wide one-line form, check it off, remove it, refresh and verify persistence. Switch weeks to confirm the lists are scoped per week.
6. Add freezer inventory with a quantity and unit. Use plus/minus as items are stocked/consumed; quantity never goes below zero. Confirm the label/input alignment and remove a test item.
7. Confirm Stages C–E still work and check the browser console. Actual Safari/iPhone/iPad checks must be performed by the user.

Changes on this app origin/device do not synchronize to other devices. Browser storage is not a permanent backup.
