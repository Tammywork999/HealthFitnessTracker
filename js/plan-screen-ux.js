import { refreshStageF } from './stage-f.js';

const $ = selector => document.querySelector(selector);
let initialized = false, dirty = false, replayNavigation = false, pendingWeek = null;

function installDialog() {
  if ($('#unsavedPlanDialog')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'unsavedPlanDialog'; dialog.className = 'modal';
  dialog.setAttribute('aria-labelledby', 'unsavedPlanTitle');
  dialog.innerHTML = `<form method="dialog"><div class="modal-heading"><h2 id="unsavedPlanTitle">Unsaved meal plan</h2></div><p>You have meal-plan changes that have not been saved.</p><div class="unsaved-plan-actions"><button class="button secondary" value="stay">Stay here</button><button class="button secondary" value="discard" id="discardPlanAndLeave">Discard and leave</button><button class="button primary" value="save" id="savePlanAndLeave">Save and leave</button></div></form>`;
  document.body.append(dialog);
}
function dayCards(editor) {
  return [...editor.children].filter(card => card.classList.contains('plan-day-card'));
}
function setDayCollapsed(card, collapsed) {
  card.classList.toggle('plan-day-collapsed', collapsed);
  const button = card.querySelector('.plan-day-toggle');
  if (!button) return;
  button.setAttribute('aria-expanded', String(!collapsed));
  button.textContent = collapsed ? 'Show day' : 'Collapse day';
  const title = card.querySelector('.plan-day-title')?.textContent.trim() || 'day';
  button.setAttribute('aria-label', `${collapsed ? 'Show' : 'Collapse'} ${title} meal slots`);
}
function installDayControls(editor) {
  let controls = $('#planDayControls');
  if (!controls) {
    controls = document.createElement('div');
    controls.id = 'planDayControls';
    controls.className = 'plan-day-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Weekly plan day controls');
    controls.innerHTML = '<button type="button" class="button secondary" data-collapse-all>Collapse all</button><button type="button" class="button secondary" data-show-all>Show all</button>';
    editor.before(controls);
    // One delegated handler survives rerenders and avoids depending on selector support.
    controls.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-collapse-all')) dayCards(editor).forEach(card => setDayCollapsed(card, true));
      if (button.hasAttribute('data-show-all')) dayCards(editor).forEach(card => setDayCollapsed(card, false));
    });
  }
  controls.hidden = dayCards(editor).length === 0;
}
function enhanceDayCard(card, index) {
  if (card.dataset.dayEnhanced) return;
  const heading = card.querySelector('h2,h3,h4');
  if (!heading) return;
  card.dataset.dayEnhanced = 'true';
  card.classList.add('plan-day-card');

  // Add a dedicated header without moving or replacing any existing day content.
  const header = document.createElement('div');
  header.className = 'plan-day-heading-row';
  const title = document.createElement('span');
  title.className = 'plan-day-title';
  title.textContent = heading.textContent.trim() || `Day ${index + 1}`;
  header.append(title);
  card.insertBefore(header, card.firstChild);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'plan-day-toggle';
  button.textContent = 'Collapse day';
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-label', `Collapse ${title.textContent} meal slots`);
  header.append(button);

  // Keep the original day nodes intact and only label the direct content wrapper(s).
  [...card.children].filter(child => child !== header).forEach(child => child.classList.add('plan-day-content'));
}
function watchDaySections() {
  const editor = $('#weeklyPlanEditor');
  if (!editor || editor.dataset.daySectionsReady) return;
  editor.dataset.daySectionsReady = 'true';
  const enhance = () => {
    [...editor.children].forEach(enhanceDayCard);
    installDayControls(editor);
  };
  editor.addEventListener('click', event => {
    const button = event.target.closest('.plan-day-toggle');
    if (!button || !editor.contains(button)) return;
    const card = button.closest('.plan-day-card');
    if (card) setDayCollapsed(card, !card.classList.contains('plan-day-collapsed'));
  });
  enhance();
  new MutationObserver(enhance).observe(editor, { childList: true });
}
function markDirty(event) {
  if (!event.target.closest('[data-plan-date], [data-manual-date]')) return;
  dirty = true;
  const status = $('#planStatus'); if (status) status.textContent = 'Unsaved changes — save this weekly plan before leaving.';
  const save = $('#saveWeeklyPlan'); if (save) save.dataset.hasUnsavedChanges = 'true';
}
function installGuards() {
  document.addEventListener('input', markDirty, true);
  document.addEventListener('change', markDirty, true);
  document.addEventListener('click', async event => {
    const nav = event.target.closest('.nav-item');
    if (!nav || replayNavigation || !dirty) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const leave = await resolveUnsaved();
    if (leave) { replayNavigation = true; nav.click(); replayNavigation = false; }
  }, true);
  const picker = $('#planWeekStart');
  picker?.addEventListener('change', async event => {
    if (replayNavigation || !dirty) return;
    event.stopImmediatePropagation();
    const requested = picker.value;
    const leave = await resolveUnsaved();
    if (!leave) { picker.value = pendingWeek || picker.value; pendingWeek = null; return; }
    pendingWeek = requested;
    dirty = false; picker.value = requested;
    replayNavigation = true; picker.dispatchEvent(new Event('change', { bubbles: true })); replayNavigation = false;
    pendingWeek = null;
  }, true);
  window.addEventListener('beforeunload', event => { if (!dirty) return; event.preventDefault(); event.returnValue = ''; });
  $('#saveWeeklyPlan')?.addEventListener('click', () => {
    const button = $('#saveWeeklyPlan'), status = $('#planStatus');
    const initial = status?.textContent || '';
    const observer = new MutationObserver(() => {
      if (!button?.disabled && status && status.textContent !== 'Saving plan…' && /saved|success/i.test(status.textContent)) {
        dirty = false; delete button.dataset.hasUnsavedChanges; observer.disconnect();
      }
      if (!button?.disabled && status && /could not|failed|error/i.test(status.textContent)) observer.disconnect();
    });
    if (status && initial !== 'Saving plan…') observer.observe(status, { childList: true, characterData: true, subtree: true });
    setTimeout(() => observer.disconnect(), 20000);
  }, true);
}
async function resolveUnsaved() {
  const dialog = $('#unsavedPlanDialog');
  if (!dialog) return false;
  return new Promise(resolve => {
    const finish = async () => {
      dialog.removeEventListener('close', finish);
      if (dialog.returnValue === 'save') {
        const button = $('#saveWeeklyPlan'), status = $('#planStatus');
        if (!button || button.disabled) { resolve(false); return; }
        const before = status?.textContent || '';
        button.click();
        const saved = await waitForSave(button, status, before);
        if (saved) dirty = false;
        resolve(saved);
      } else if (dialog.returnValue === 'discard') {
        dirty = false; if ($('#saveWeeklyPlan')) delete $('#saveWeeklyPlan').dataset.hasUnsavedChanges;
        await refreshStageF(); resolve(true);
      } else resolve(false);
    };
    dialog.addEventListener('close', finish, { once: true });
    dialog.showModal(); $('#savePlanAndLeave').focus();
  });
}
function waitForSave(button, status, before) {
  return new Promise(resolve => {
    let completed = false;
    const finish = result => { if (completed) return; completed = true; observer.disconnect(); clearTimeout(timer); resolve(result); };
    const observer = new MutationObserver(() => {
      const text = status?.textContent || '';
      if (!button.disabled && /saved|success/i.test(text) && text !== before) finish(true);
      else if (!button.disabled && /could not|failed|error/i.test(text)) finish(false);
    });
    if (status) observer.observe(status, { childList: true, characterData: true, subtree: true });
    const timer = setTimeout(() => finish(false), 20000);
  });
}
export function initialisePlanUX() {
  if (initialized) return;
  initialized = true; installDialog(); installGuards(); watchDaySections();
}
