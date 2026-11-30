import { getAllRecords } from './database.js';
import { localDate } from './date-utils.js';

const $ = selector => document.querySelector(selector);
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
const observers = new WeakMap();
let installed = false;

function readState(key, fallback) {
  try { const value = sessionStorage.getItem(`mhfp-phase5-${key}`); return value == null ? fallback : value; }
  catch { return fallback; }
}
function writeState(key, value) {
  try { sessionStorage.setItem(`mhfp-phase5-${key}`, value); } catch { /* Session persistence may be disabled. */ }
}
function makeControls(id, fields) {
  const wrapper = document.createElement('div');
  wrapper.className = 'filter-toolbar'; wrapper.id = `${id}Filters`;
  for (const field of fields) {
    const label = document.createElement('label'); label.className = 'filter-field';
    const caption = document.createElement('span'); caption.textContent = field.label;
    let input;
    if (field.type === 'select') {
      input = document.createElement('select');
      for (const [value, text] of field.options) { const option = document.createElement('option'); option.value = value; option.textContent = text; input.append(option); }
    } else { input = document.createElement('input'); input.type = field.type || 'search'; input.placeholder = field.placeholder || ''; }
    input.id = `${id}-${field.name}`; input.name = field.name; input.value = readState(`${id}-${field.name}`, field.defaultValue || '');
    label.htmlFor = input.id; label.append(caption, input); wrapper.append(label);
  }
  const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'button secondary filter-clear'; clear.textContent = 'Clear filters'; clear.setAttribute('aria-label', `Clear ${id.replaceAll('-', ' ')} filters`); wrapper.append(clear);
  return { wrapper, clear };
}
function attachListFilters(list, controls, filter) {
  if (!list || observers.has(list)) return;
  const update = () => {
    for (const child of list.children) {
      if (!child.matches('article')) continue;
      child.hidden = !filter(child);
    }
  };
  controls.wrapper.querySelectorAll('input,select').forEach(input => {
    const saveAndUpdate = () => { writeState(`${controls.wrapper.id.replace(/Filters$/, '')}-${input.name}`, input.value); update(); };
    input.addEventListener(input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input', saveAndUpdate);
  });
  controls.clear.addEventListener('click', () => {
    controls.wrapper.querySelectorAll('input,select').forEach(input => {
      input.value = input.tagName === 'SELECT' ? (input.options[0]?.value || '') : '';
      writeState(`${controls.wrapper.id.replace(/Filters$/, '')}-${input.name}`, input.value);
    });
    update();
    controls.wrapper.querySelector('input,select')?.focus();
  });
  const observer = new MutationObserver(update); observer.observe(list, { childList: true, subtree: false }); observers.set(list, observer); update();
}
function installRecipeFilters() {
  const list = $('#recipeLibrary'); if (!list) return;
  const controls = makeControls('recipe', [{ name: 'query', label: 'Search recipes', placeholder: 'Name, category or ingredients' }]);
  list.before(controls.wrapper);
  attachListFilters(list, controls, row => row.textContent.toLocaleLowerCase().includes(controls.wrapper.querySelector('input').value.trim().toLocaleLowerCase()));
}
function installTodayMealFilters() {
  for (const id of ['todayMeals', 'nutritionMeals']) {
    const list = $(`#${id}`); if (!list) continue;
    const controls = makeControls(id, [{ name: 'type', label: 'Meal type', type: 'select', defaultValue: 'all', options: [['all','All meal types'], ...MEAL_TYPES.map(type => [type, MEAL_LABELS[type]])] }]);
    list.before(controls.wrapper);
    attachListFilters(list, controls, row => controls.wrapper.querySelector('select').value === 'all' || row.textContent.toLocaleLowerCase().includes(MEAL_LABELS[controls.wrapper.querySelector('select').value].toLocaleLowerCase()));
  }
}
function installMealHistory() {
  const nutritionList = $('#nutritionMeals'); if (!nutritionList || $('#mealHistoryFilters')) return;
  const section = document.createElement('section'); section.className = 'surface content-card phase5-history'; section.id = 'phase5MealHistory';
  section.innerHTML = '<div class="section-heading"><div><p class="eyebrow">YOUR RECORDS</p><h2>Meal history</h2></div></div><p id="phase5HistoryStatus" class="muted small" role="status" aria-live="polite"></p><div id="phase5HistoryList" class="phase5-history-list"></div>';
  (nutritionList.closest('.content-card') || nutritionList).insertAdjacentElement('afterend', section);
  const list = $('#phase5HistoryList');
  const controls = makeControls('meal-history', [
    { name: 'type', label: 'Meal type', type: 'select', defaultValue: 'all', options: [['all','All meal types'], ...MEAL_TYPES.map(type => [type, MEAL_LABELS[type]])] },
    { name: 'from', label: 'From date', type: 'date' }, { name: 'to', label: 'To date', type: 'date' },
    { name: 'query', label: 'Search meals', placeholder: 'Meal name or notes' }
  ]);
  section.insertBefore(controls.wrapper, $('#phase5HistoryStatus'));
  let records = [];
  const render = () => {
    const type = controls.wrapper.querySelector('[name=type]').value, from = controls.wrapper.querySelector('[name=from]').value, to = controls.wrapper.querySelector('[name=to]').value;
    const query = controls.wrapper.querySelector('[name=query]').value.trim().toLocaleLowerCase();
    const filtered = records.filter(row => (type === 'all' || row.mealType === type) && (!from || row.date >= from) && (!to || row.date <= to) && (!query || `${row.mealName || ''} ${row.notes || ''}`.toLocaleLowerCase().includes(query)));
    list.innerHTML = filtered.length ? filtered.map(row => `<article class="phase5-history-row"><strong>${escapeHTML(MEAL_LABELS[row.mealType] || row.mealType)} · ${escapeHTML(row.mealName || 'Meal')}</strong><span>${escapeHTML(row.date)}${row.proteinGrams != null ? ` · Protein ${escapeHTML(row.proteinGrams)} g` : ''}${row.fibreGrams != null ? ` · Fibre ${escapeHTML(row.fibreGrams)} g` : ''}</span>${row.notes ? `<small>${escapeHTML(row.notes)}</small>` : ''}</article>`).join('') : '<p class="muted">No meals match these filters.</p>';
    $('#phase5HistoryStatus').textContent = `${filtered.length} of ${records.length} meals shown.`;
  };
  controls.wrapper.querySelectorAll('input,select').forEach(input => input.addEventListener(input.type === 'search' ? 'input' : 'change', () => { writeState(`meal-history-${input.name}`, input.value); render(); }));
  controls.clear.addEventListener('click', () => { controls.wrapper.querySelectorAll('input,select').forEach(input => { input.value = input.tagName === 'SELECT' ? 'all' : ''; writeState(`meal-history-${input.name}`, input.value); }); render(); controls.wrapper.querySelector('select')?.focus(); });
  getAllRecords('meal_records').then(rows => { records = rows.sort((a,b) => b.date.localeCompare(a.date) || (a.mealType || '').localeCompare(b.mealType || '')); render(); }).catch(error => { $('#phase5HistoryStatus').textContent = error.message || 'Could not load meal history.'; });
}
function installStageFFilters() {
  const shopping = $('#shoppingList');
  if (shopping) {
    const controls = makeControls('shopping', [{ name: 'query', label: 'Search shopping list', placeholder: 'Item name or category' }, { name: 'status', label: 'Completion', type: 'select', defaultValue: 'all', options: [['all','All items'],['open','Not checked'],['checked','Checked']] }]);
    shopping.before(controls.wrapper);
    attachListFilters(shopping, controls, row => {
      const query = controls.wrapper.querySelector('[name=query]').value.trim().toLocaleLowerCase(), status = controls.wrapper.querySelector('[name=status]').value;
      const checked = Boolean(row.querySelector('input[type=checkbox]')?.checked);
      return (!query || row.textContent.toLocaleLowerCase().includes(query)) && (status === 'all' || (status === 'checked') === checked);
    });
  }
  const freezer = $('#freezerList');
  if (freezer) {
    const controls = makeControls('freezer', [{ name: 'query', label: 'Search freezer', placeholder: 'Item name' }, { name: 'dateStatus', label: 'Use-by date', type: 'select', defaultValue: 'all', options: [['all','All items'],['soon','Use within 7 days'],['expired','Past use-by date'],['undated','No use-by date']] }]);
    freezer.before(controls.wrapper);
    attachListFilters(freezer, controls, row => {
      const query = controls.wrapper.querySelector('[name=query]').value.trim().toLocaleLowerCase(), status = controls.wrapper.querySelector('[name=dateStatus]').value;
      const dates = row.textContent.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [], date = dates[0] || '', today = localDate(), soon = localDate(new Date(Date.now() + 7 * 86400000));
      return (!query || row.textContent.toLocaleLowerCase().includes(query)) && (status === 'all' || (status === 'undated' ? !date : status === 'expired' ? Boolean(date && date < today) : Boolean(date && date >= today && date <= soon)));
    });
  }
}
function escapeHTML(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char])); }

export function initialisePhase5Filters() {
  if (installed) return;
  installed = true;
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = './css/phase5-filters.css'; document.head.append(link);
  installRecipeFilters(); installTodayMealFilters(); installMealHistory(); installStageFFilters();
}
