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
function toggleDay(card, button, collapsed) {
  card.classList.toggle('plan-day-collapsed', collapsed);
  button.setAttribute('aria-expanded', String(!collapsed));
  button.textContent = collapsed ? 'Show day' : 'Collapse day';
}
function watchDaySections() {
  const editor = $('#weeklyPlanEditor');
  if (!editor || editor.dataset.daySectionsReady) return;
  editor.dataset.daySectionsReady = 'true';
  const controls = document.createElement('div');
  controls.className = 'plan-day-controls';
  controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Weekly day display controls');
  controls.innerHTML = '<button type="button" class="button secondary" id="collapseAllPlanDays">Collapse all</button><button type="button" class="button secondary" id="showAllPlanDays">Show all</button>';
  editor.before(controls);

  const enhance = () => {
    [...editor.children].forEach((card, index) => {
      if (card.dataset.dayEnhanced) return;
      const heading = card.querySelector('h2,h3,h4');
      if (!heading) return;
      card.dataset.dayEnhanced = 'true'; card.classList.add('plan-day-card');
      // Keep the existing day heading/header intact and move it to the start of the card.
      let header = heading.closest('.section-heading') || heading.parentElement;
      while (header.parentElement && header.parentElement !== card) header = header.parentElement;
      header.classList.add('plan-day-heading-row');
      const contents = document.createElement('div'); contents.className = 'plan-day-content';
      const nodes = [...card.childNodes].filter(node => node !== header);
      nodes.forEach(node => contents.append(node));
      card.replaceChildren(header, contents);

      const label = heading.textContent.trim() || `Day ${index + 1}`;
      const button = document.createElement('button'); button.type = 'button'; button.className = 'plan-day-toggle';
      button.textContent = 'Collapse day'; button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-label', `Collapse ${label} meal slots`);
      button.addEventListener('click', () => {
        const collapsed = !card.classList.contains('plan-day-collapsed');
        toggleDay(card, button, collapsed);
        button.setAttribute('aria-label', `${collapsed ? 'Show' : 'Collapse'} ${label} meal slots`);
      });
      header.append(button);
    });
    controls.hidden = !editor.children.length;
  };
  controls.querySelector('#collapseAllPlanDays').addEventListener('click', () => {
    editor.querySelectorAll('.plan-day-card').forEach(card => {
      const button = card.querySelector('.plan-day-toggle'); if (button) toggleDay(card, button, true);
    });
  });
  controls.querySelector('#showAllPlanDays').addEventListener('click', () => {
    editor.querySelectorAll('.plan-day-card').forEach(card => {
      const button = card.querySelector('.plan-day-toggle'); if (button) toggleDay(card, button, false);
    });
  });
  enhance(); new MutationObserver(enhance).observe(editor, { childList: true });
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
    const observer = new MutationObserver(() => {
      if (!button?.disabled && status && /saved|success/i.test(status.textContent)) {
        dirty = false; delete button.dataset.hasUnsavedChanges; observer.disconnect();
      }
      if (!button?.disabled && status && /could not|failed|error/i.test(status.textContent)) observer.disconnect();
    });
    if (status) observer.observe(status, { childList: true, characterData: true, subtree: true });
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
