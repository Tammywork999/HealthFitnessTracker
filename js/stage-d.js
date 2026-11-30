import { createId, getAllRecords, getRecordsByIndex, getRecord, saveRecord, deleteRecord } from './database.js';

const $ = selector => document.querySelector(selector);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mealNames = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
let editingRecipeId = null, editingMealId = null, recipesCache = [];

export async function initialiseStageD() {
  $('#addRecipe').addEventListener('click', () => openRecipe());
  $('#recipeForm').addEventListener('submit', saveRecipe);
  $('#addMealToday').addEventListener('click', () => openMeal());
  $('#addMealNutrition').addEventListener('click', () => openMeal());
  $('#mealForm').addEventListener('submit', saveMeal);
  $('#mealRecipe').addEventListener('change', fillRecipeNutrition);
  $('#mealServings').addEventListener('input', fillRecipeNutrition);
  await refreshStageD();
}

export async function refreshStageD() {
  try {
    const [recipes, todayMeals, settings] = await Promise.all([
      getAllRecords('recipes'), getRecordsByIndex('meal_records', 'date', today()),
      import('./database.js').then(module => module.getSettings())
    ]);
    recipesCache = recipes.sort((a,b) => a.name.localeCompare(b.name));
    renderRecipes(); renderMealLists(todayMeals); renderNutritionTotals(todayMeals, settings);
  } catch (error) { console.error('Could not refresh Stage D nutrition data:', error); }
}

function openRecipe(recipe = null) {
  editingRecipeId = recipe?.id || null;
  $('#recipeDialogTitle').textContent = recipe ? 'Edit recipe' : 'Add recipe';
  $('#recipeName').value = recipe?.name || ''; $('#recipeCategory').value = recipe?.category || '';
  $('#recipeServings').value = recipe?.servings ?? 1; $('#recipeIngredients').value = recipe?.ingredients || '';
  $('#recipeInstructions').value = recipe?.instructions || ''; $('#recipeProtein').value = recipe?.proteinPerServing ?? 0;
  $('#recipeFibre').value = recipe?.fibrePerServing ?? 0; $('#recipeError').textContent = '';
  $('#recipeDialog').showModal();
}
async function saveRecipe(event) {
  event.preventDefault(); const button = $('#recipeForm [type=submit]'); button.disabled = true;
  try {
    const name = $('#recipeName').value.trim(); if (!name) throw new Error('Enter a recipe name.');
    const protein = Number($('#recipeProtein').value), fibre = Number($('#recipeFibre').value);
    if (!Number.isFinite(protein) || protein < 0 || protein > 500 || !Number.isFinite(fibre) || fibre < 0 || fibre > 150) throw new Error('Check the per-serving protein and fibre values.');
    await saveRecord('recipes', { id: editingRecipeId || createId(), name, category: $('#recipeCategory').value.trim(), servings: Number($('#recipeServings').value), ingredients: $('#recipeIngredients').value.trim(), instructions: $('#recipeInstructions').value.trim(), proteinPerServing: protein, fibrePerServing: fibre });
    $('#recipeDialog').close(); await refreshStageD();
  } catch (error) { $('#recipeError').textContent = error.message || 'Could not save this recipe.'; }
  finally { button.disabled = false; }
}
function renderRecipes() {
  const list = $('#recipeLibrary');
  list.innerHTML = recipesCache.length ? recipesCache.map(recipe => `<article class="recipe-row"><div class="recipe-main"><strong>${esc(recipe.name)}</strong><small>${esc(recipe.category || 'Recipe')} · ${Number(recipe.proteinPerServing || 0).toFixed(1)} g protein · ${Number(recipe.fibrePerServing || 0).toFixed(1)} g fibre per serving</small>${recipe.ingredients ? `<details><summary>Ingredients and method</summary><p>${esc(recipe.ingredients).replace(/\n/g,'<br>')}</p>${recipe.instructions ? `<p>${esc(recipe.instructions).replace(/\n/g,'<br>')}</p>` : ''}</details>` : ''}</div><div class="record-actions"><button class="text-button" type="button" data-edit-recipe="${esc(recipe.id)}">Edit</button><button class="text-button delete-action" type="button" data-delete-recipe="${esc(recipe.id)}">Delete</button></div></article>`).join('') : '<p class="muted small">No recipes yet. Add one to start your library.</p>';
  list.querySelectorAll('[data-edit-recipe]').forEach(button => button.addEventListener('click', async () => { const record = await getRecord('recipes', button.dataset.editRecipe); if (record) openRecipe(record); }));
  list.querySelectorAll('[data-delete-recipe]').forEach(button => button.addEventListener('click', async () => { const record = await getRecord('recipes', button.dataset.deleteRecipe); if (record && confirm(`Delete recipe “${record.name}”? Existing meal records and their nutrition snapshots will remain.`)) { await deleteRecord('recipes', record.id); await refreshStageD(); } }));
}
function openMeal(meal = null) {
  editingMealId = meal?.id || null; $('#mealDialogTitle').textContent = meal ? 'Edit meal' : 'Add meal';
  $('#mealDate').value = meal?.date || today(); $('#mealType').value = meal?.mealType || 'breakfast';
  $('#mealRecipe').innerHTML = '<option value="">Custom meal / no recipe</option>' + recipesCache.map(recipe => `<option value="${esc(recipe.id)}">${esc(recipe.name)}</option>`).join('');
  $('#mealRecipe').value = meal?.recipeId || ''; $('#mealName').value = meal?.mealName || '';
  $('#mealServings').value = meal?.servings ?? 1; $('#mealProtein').value = meal?.proteinGrams ?? 0;
  $('#mealFibre').value = meal?.fibreGrams ?? 0; $('#mealNotes').value = meal?.notes || ''; $('#mealError').textContent = '';
  if (meal?.recipeId) { const recipe = recipesCache.find(item => item.id === meal.recipeId); if (recipe) $('#mealName').value = recipe.name; }
  $('#mealDialog').showModal();
}
function fillRecipeNutrition() {
  const recipe = recipesCache.find(item => item.id === $('#mealRecipe').value);
  if (!recipe) return;
  const servings = Number($('#mealServings').value) || 0;
  $('#mealName').value = recipe.name;
  $('#mealProtein').value = (Number(recipe.proteinPerServing || 0) * servings).toFixed(1);
  $('#mealFibre').value = (Number(recipe.fibrePerServing || 0) * servings).toFixed(1);
}
async function saveMeal(event) {
  event.preventDefault(); const button = $('#mealForm [type=submit]'); button.disabled = true;
  try {
    const servings = Number($('#mealServings').value), protein = Number($('#mealProtein').value), fibre = Number($('#mealFibre').value);
    if (!Number.isFinite(servings) || servings <= 0 || !Number.isFinite(protein) || protein < 0 || !Number.isFinite(fibre) || fibre < 0) throw new Error('Enter a valid serving amount and non-negative nutrition values.');
    const recipeId = $('#mealRecipe').value || null;
    await saveRecord('meal_records', { id: editingMealId || createId(), date: $('#mealDate').value, mealType: $('#mealType').value, recipeId, mealName: $('#mealName').value.trim(), servings, proteinGrams: protein, fibreGrams: fibre, notes: $('#mealNotes').value.trim() });
    $('#mealDialog').close(); await refreshStageD();
  } catch (error) { $('#mealError').textContent = error.message || 'Could not save this meal.'; }
  finally { button.disabled = false; }
}
function renderMealLists(meals) {
  const ordered = meals.slice().sort((a,b) => ['breakfast','lunch','dinner','snack'].indexOf(a.mealType) - ['breakfast','lunch','dinner','snack'].indexOf(b.mealType));
  const html = ordered.length ? ordered.map(meal => `<article class="meal-row"><div class="meal-main"><strong>${esc(mealNames[meal.mealType] || meal.mealType)} · ${esc(meal.mealName)}</strong><small>${Number(meal.servings).toLocaleString('en-AU')} serving${Number(meal.servings) === 1 ? '' : 's'} · ${Number(meal.proteinGrams || 0).toFixed(1)} g protein · ${Number(meal.fibreGrams || 0).toFixed(1)} g fibre${meal.notes ? ` · ${esc(meal.notes)}` : ''}</small></div><div class="record-actions"><button class="text-button" type="button" data-edit-meal="${esc(meal.id)}">Edit</button><button class="text-button delete-action" type="button" data-delete-meal="${esc(meal.id)}">Delete</button></div></article>`).join('') : '<p class="muted small">No meals logged for today.</p>';
  for (const id of ['todayMeals','nutritionMeals']) { const list = $('#'+id); list.innerHTML = html; list.querySelectorAll('[data-edit-meal]').forEach(button => button.addEventListener('click', async () => { const record = await getRecord('meal_records', button.dataset.editMeal); if (record) openMeal(record); })); list.querySelectorAll('[data-delete-meal]').forEach(button => button.addEventListener('click', async () => { const record = await getRecord('meal_records', button.dataset.deleteMeal); if (record && confirm(`Delete meal “${record.mealName}”?`)) { await deleteRecord('meal_records', record.id); await refreshStageD(); } })); }
}
function renderNutritionTotals(meals, settings) {
  const protein = meals.reduce((sum,item) => sum + Number(item.proteinGrams || 0), 0);
  const fibre = meals.reduce((sum,item) => sum + Number(item.fibreGrams || 0), 0);
  const proteinGoal = Number(settings.proteinGoalGrams) || 0, fibreGoal = Number(settings.fibreGoalGrams) || 0;
  $('#proteinSummary').textContent = `${protein.toFixed(1)} / ${proteinGoal} g`;
  $('#fibreSummary').textContent = `${fibre.toFixed(1)} / ${fibreGoal} g`;
  $('#proteinProgress').style.width = `${proteinGoal ? Math.min(100,protein / proteinGoal * 100) : 0}%`;
  $('#fibreProgress').style.width = `${fibreGoal ? Math.min(100,fibre / fibreGoal * 100) : 0}%`;
}
