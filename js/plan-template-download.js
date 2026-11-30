import { localDate, weekStartSunday, addLocalDays } from './date-utils.js';

const $ = selector => document.querySelector(selector);
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
let installed = false;

/** Build a fill-in template with all four meal categories for every day. */
export function createMealPlanTemplate(value = new Date()) {
  const weekStart = weekStartSunday(value);
  const meals = [];
  for (let day = 0; day < 7; day++) {
    const date = addLocalDays(weekStart, day);
    for (const mealType of MEAL_TYPES) {
      meals.push({
        date,
        mealType,
        mealName: '',
        recipeName: '',
        ingredients: [],
        proteinGrams: null,
        fibreGrams: null
      });
    }
  }
  return { weekStart, meals };
}

export function installPlanTemplateDownload() {
  if (installed) return;
  installed = true;
  const button = $('#downloadPlanTemplate');
  if (!button) return;

  // Capture before the legacy Stage F handler to replace its placeholder-only file.
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    downloadTemplate();
  }, true);

  const hint = document.createElement('p');
  hint.className = 'muted small';
  hint.id = 'planTemplateHelp';
  hint.textContent = 'Downloads a Sunday–Saturday template with Breakfast, Lunch, Dinner and Snack rows for every day. Fill mealName, remove unused rows, and add optional recipe, ingredients, protein and fibre before importing.';
  button.insertAdjacentElement('afterend', hint);
  const guide = document.createElement('details');
  guide.className = 'plan-template-guide';
  guide.innerHTML = `<summary>Meal plan JSON field guide</summary><p>The downloaded file includes 28 meal slots (four categories for each day). Keep dates within the displayed Sunday–Saturday week. mealType must be exactly breakfast, lunch, dinner, or snack. Fill in a non-empty mealName for each row you want to import; delete rows you do not need. recipeName is optional and should exactly match a saved recipe to link it. ingredients may be a list of strings. proteinGrams and fibreGrams are optional non-negative JSON numbers; leave null if unknown or replace with a number.</p><pre><code>{
  "date": "2026-11-29",
  "mealType": "breakfast",
  "mealName": "Oatmeal with berries",
  "recipeName": "Optional exact saved recipe name",
  "ingredients": ["Oats", "Berries"],
  "proteinGrams": 12,
  "fibreGrams": 8
}</code></pre></details>`;
  hint.insertAdjacentElement('afterend', guide);
}

function downloadTemplate() {
  const selectedWeek = $('#planWeekStart')?.value || localDate();
  const template = createMealPlanTemplate(selectedWeek);
  const blob = new Blob([`${JSON.stringify(template, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'weekly-meal-plan-template.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isSupportedMealType(value) { return MEAL_TYPES.includes(value); }
