import { localDate, weekStartSunday } from './date-utils.js';

const $ = selector => document.querySelector(selector);
const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'];
let installed = false;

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
  hint.textContent = 'Downloads a valid JSON starter with this week’s Sunday date and an empty meals list. Add meal entries using the field guide below, then import it.';
  button.insertAdjacentElement('afterend', hint);
  const guide = document.createElement('details');
  guide.className = 'plan-template-guide';
  guide.innerHTML = `<summary>Meal plan JSON field guide</summary><p>Use a real date within the Sunday–Saturday week. mealType must be breakfast, lunch, dinner, or snack. mealName is required. recipeName is optional and should exactly match a saved recipe to link it. ingredients may be a list of strings or a comma-separated string. proteinGrams and fibreGrams are optional non-negative numbers.</p><pre><code>{
  "date": "2026-11-29",
  "mealType": "breakfast",
  "mealName": "Example meal",
  "recipeName": "Optional exact saved recipe name",
  "ingredients": ["Ingredient 1", "Ingredient 2"],
  "proteinGrams": 25,
  "fibreGrams": 6
}</code></pre></details>`;
  hint.insertAdjacentElement('afterend', guide);
}

function downloadTemplate() {
  const start = weekStartSunday(localDate());
  const template = {
    weekStart: start,
    meals: []
  };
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

export function isSupportedMealType(value) { return mealTypes.includes(value); }
