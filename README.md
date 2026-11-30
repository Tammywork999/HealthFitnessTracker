# My Health & Fitness Planner

Local-first health and fitness PWA. Stage F keeps weekly plans in the existing IndexedDB stores and provides a daily Today-screen view/edit for the current plan.

## Today and Plan stay in sync

Today’s **Today’s planned meals** card shows each planned breakfast, lunch, dinner and snack. Select a saved recipe or enter a meal manually, then save that meal. The change is written to the same `daily_plans` record used by the weekly Plan screen; opening Plan shows the update, and changing/saving the same slot in Plan is reflected on Today when you return. Clearing the meal name and saving removes that planned slot. This does not create a logged meal in Nutrition; use Plan’s **Log meal** action when you actually want a meal record and nutrition totals.

## Test checklist

1. In Plan, set a recipe or manual meal for today and save; open Today and confirm it is displayed.
2. Change that meal on Today, save, then open Plan and confirm the same slot changed.
3. Edit the slot in Plan and save, return to Today and verify the updated meal appears.
4. Clear a meal name and save to remove the slot; check both screens.
5. Confirm another day/week and Stages A–E data are unchanged.

Meal planning, recipes, shopping and freezer inventory remain stored locally in this browser. Changes do not sync across devices; browser storage is not a permanent backup.
