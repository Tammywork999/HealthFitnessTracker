import { getRecordsByIndex, getRecord, saveRecord, deleteRecord } from './database.js';
import { localDate, weekStartSunday, addLocalDays } from './date-utils.js';

const $ = selector => document.querySelector(selector);
let initialized = false, busy = false;
const meals = ['breakfast','lunch','dinner','snack'];

function installUI() {
  const picker = $('#planWeekStart');
  const editor = $('#weeklyPlanEditor');
  if (!picker || !editor || $('#planWeekActions')) return;
  const toolbar = document.createElement('div');
  toolbar.id = 'planWeekActions';
  toolbar.className = 'plan-week-actions';
  toolbar.innerHTML = `<fieldset class="week-copy-control"><legend>Copy another week</legend><label for="copyWeekSource">Copy plan from week starting</label><input id="copyWeekSource" type="date"><button id="copyWeekButton" class="button secondary" type="button">Copy into selected week</button></fieldset><button id="clearWeekButton" class="button danger" type="button">Clear this week’s meal plan</button><p id="planWeekActionStatus" class="helper-text" role="status" aria-live="polite"></p>`;
  const anchor = picker.closest('.plan-toolbar') || picker.parentElement;
  anchor?.insertAdjacentElement('afterend', toolbar);
  const dialog = document.createElement('dialog');
  dialog.id = 'planWeekConfirmDialog';
  dialog.className = 'modal';
  dialog.setAttribute('aria-labelledby', 'planWeekConfirmTitle');
  dialog.innerHTML = `<form method="dialog"><div class="modal-heading"><h2 id="planWeekConfirmTitle">Confirm plan change</h2></div><p id="planWeekConfirmMessage"></p><div class="modal-actions"><button class="button secondary" value="cancel">Cancel</button><button class="button primary" value="confirm" id="confirmPlanWeekAction">Continue</button></div></form>`;
  document.body.append(dialog);

  const selected = weekStartSunday(picker.value || localDate());
  $('#copyWeekSource').value = addLocalDays(selected, -7);
  $('#copyWeekSource').max = addLocalDays(selected, -7);
  picker.addEventListener('change', () => {
    const week = weekStartSunday(picker.value || localDate());
    $('#copyWeekSource').max = addLocalDays(week, -7);
    if (!$('#copyWeekSource').value || weekStartSunday($('#copyWeekSource').value) >= week) $('#copyWeekSource').value = addLocalDays(week, -7);
  });
  $('#copyWeekButton').addEventListener('click', copyWeek);
  $('#clearWeekButton').addEventListener('click', clearWeek);
}

export function initialisePlanWeekActions() {
  if (initialized) return;
  initialized = true;
  installUI();
}

function selectedWeek() {
  return weekStartSunday($('#planWeekStart')?.value || localDate());
}
function setStatus(message) {
  const status = $('#planWeekActionStatus');
  if (status) status.textContent = message;
}
function askConfirmation(title, message, buttonLabel) {
  const dialog = $('#planWeekConfirmDialog');
  if (!dialog) return Promise.resolve(false);
  $('#planWeekConfirmTitle').textContent = title;
  $('#planWeekConfirmMessage').textContent = message;
  $('#confirmPlanWeekAction').textContent = buttonLabel;
  return new Promise(resolve => {
    const done = event => {
      dialog.removeEventListener('close', done);
      resolve(dialog.returnValue === 'confirm');
    };
    dialog.addEventListener('close', done, { once: true });
    dialog.showModal();
    $('#confirmPlanWeekAction').focus();
  });
}

async function copyWeek() {
  if (busy) return;
  const button = $('#copyWeekButton'), targetWeek = selectedWeek();
  let sourceWeek;
  try { sourceWeek = weekStartSunday($('#copyWeekSource').value); }
  catch { setStatus('Choose a valid source week.'); return; }
  if (sourceWeek >= targetWeek) { setStatus('Choose a source week earlier than the selected target week.'); return; }
  busy = true; button.disabled = true; setStatus('Loading source week…');
  try {
    const sourceId = `week-${sourceWeek}`, targetId = `week-${targetWeek}`;
    const sourceRows = await getRecordsByIndex('daily_plans', 'weeklyPlanId', sourceId);
    const copyRows = sourceRows.filter(row => meals.includes(row.mealType) && typeof row.date === 'string');
    if (!copyRows.length) { setStatus('There are no planned meals in that source week to copy.'); return; }
    const existing = await getRecordsByIndex('daily_plans', 'weeklyPlanId', targetId);
    const incomingSlots = new Set(copyRows.map(row => `${addLocalDays(row.date, daysBetween(sourceWeek, targetWeek))}|${row.mealType}`));
    const replacements = existing.filter(row => incomingSlots.has(`${row.date}|${row.mealType}`)).length;
    const ok = await askConfirmation('Copy weekly meal plan?', `Copy ${copyRows.length} planned meal(s) from the week starting ${sourceWeek} into the week starting ${targetWeek}? ${replacements ? `${replacements} matching target slot(s) will be replaced.` : 'Existing target slots will be preserved unless a source meal uses that slot.'}`, 'Copy week');
    if (!ok) { setStatus('Copy cancelled; no plan data was changed.'); return; }
    const offset = daysBetween(sourceWeek, targetWeek);
    for (const row of copyRows) {
      const date = addLocalDays(row.date, offset), id = `plan-${date}-${row.mealType}`;
      await saveRecord('daily_plans', { ...row, id, date, weeklyPlanId: targetId });
    }
    await saveRecord('weekly_plans', { id: targetId, weekStartDate: targetWeek, status: 'planned' });
    setStatus(`Copied ${copyRows.length} meal(s) into the week starting ${targetWeek}.`);
    document.dispatchEvent(new CustomEvent('plan-week-action-complete', { detail: { action: 'copy', targetWeek } }));
  } catch (error) {
    console.error('Could not copy weekly plan:', error);
    setStatus(error.message || 'Could not copy the weekly plan.');
  } finally { busy = false; button.disabled = false; }
}

async function clearWeek() {
  if (busy) return;
  const button = $('#clearWeekButton'), week = selectedWeek(), id = `week-${week}`;
  busy = true; button.disabled = true; setStatus('Checking selected week…');
  try {
    const rows = await getRecordsByIndex('daily_plans', 'weeklyPlanId', id);
    if (!rows.length) { setStatus('This week has no planned meals to clear. Shopping and freezer items were not changed.'); return; }
    const ok = await askConfirmation('Clear this week’s meal plan?', `Remove ${rows.length} planned meal(s) from the week starting ${week}? This cannot be undone. Shopping and freezer items will be kept.`, 'Clear week');
    if (!ok) { setStatus('Clear cancelled; no plan data was changed.'); return; }
    for (const row of rows) await deleteRecord('daily_plans', row.id);
    if (await getRecord('weekly_plans', id)) await deleteRecord('weekly_plans', id);
    setStatus(`Cleared ${rows.length} planned meal(s) for the week starting ${week}. Shopping and freezer items were kept.`);
    document.dispatchEvent(new CustomEvent('plan-week-action-complete', { detail: { action: 'clear', targetWeek: week } }));
  } catch (error) {
    console.error('Could not clear weekly plan:', error);
    setStatus(error.message || 'Could not clear this week’s plan.');
  } finally { busy = false; button.disabled = false; }
}
function daysBetween(from, to) {
  const a = new Date(`${from}T12:00:00`), b = new Date(`${to}T12:00:00`);
  return Math.round((b - a) / 86400000);
}
