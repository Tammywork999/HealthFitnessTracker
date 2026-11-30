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
function installPlanStyles() {
  if (document.querySelector('#planScreenUXStyles')) return;
  const link = document.createElement('link');
  link.id = 'planScreenUXStyles'; link.rel = 'stylesheet'; link.href = './css/plan-screen-ux.css';
  document.head.append(link);
}
function planCards(editor) {
  return [...editor.children].filter(card => card.classList.contains('plan-day-card'));
}
function setCollapsed(card, collapsed) {
  card.classList.toggle('plan-day-collapsed', collapsed);
  const body = card.querySelector(':scope > .plan-day-content');
  if (body) body.hidden = collapsed;
  const button = card.querySelector('.plan-day-toggle');
  if (!button) return;
  const title = card.querySelector('.plan-day-heading-row h2, .plan-day-heading-row h3, .plan-day-heading-row h4')?.textContent.trim() || `day ${planCards(card.parentElement).indexOf(card) + 1}`;
  button.textContent = collapsed ? 'Show day' : 'Collapse day';
  button.setAttribute('aria-expanded', String(!collapsed));
  button.setAttribute('aria-label', `${collapsed ? 'Show' : 'Collapse'} ${title} meal slots`);
}
function installDayControls(editor) {
  let controls = $('#planDayControls');
  if (!controls || controls.dataset.editorId !== editor.id) {
    controls?.remove();
    controls = document.createElement('div');
    controls.id = 'planDayControls'; controls.className = 'plan-day-controls';
    controls.dataset.editorId = editor.id;
    controls.setAttribute('role', 'group'); controls.setAttribute('aria-label', 'Weekly plan day controls');
    controls.innerHTML = '<button type="button" class="button secondary" data-plan-collapse-all>Collapse all</button><button type="button" class="button secondary" data-plan-show-all>Show all</button>';
    editor.before(controls);
    controls.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-plan-collapse-all')) planCards(editor).forEach(card => setCollapsed(card, true));
      if (button.hasAttribute('data-plan-show-all')) planCards(editor).forEach(card => setCollapsed(card, false));
    });
  }
  controls.hidden = planCards(editor).length === 0;
}
function enhanceDayCard(card) {
  const heading = card.querySelector('h2,h3,h4');
  if (!heading) return;

  // Remove any duplicate header from the previous enhancement while preserving
  // the renderer's original heading and all meal controls.
  card.querySelectorAll(':scope > .plan-day-heading-row .plan-day-title').forEach(title => {
    const generatedHeader = title.closest('.plan-day-heading-row');
    if (generatedHeader && generatedHeader !== heading.closest('.plan-day-heading-row')) generatedHeader.remove();
  });
  card.classList.add('plan-day-card');

  let header = card.querySelector(':scope > .plan-day-heading-row');
  if (!header) {
    header = heading;
    while (header.parentElement && header.parentElement !== card) header = header.parentElement;
    if (header.parentElement !== card) return;
    header.classList.add('plan-day-heading-row');
    card.insertBefore(header, card.firstChild);
  }
  if (!header.querySelector('.plan-day-toggle')) {
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'plan-day-toggle';
    toggle.textContent = 'Collapse day'; toggle.setAttribute('aria-expanded', 'true');
    header.append(toggle);
  }

  let body = card.querySelector(':scope > .plan-day-content');
  if (!body) {
    body = document.createElement('div'); body.className = 'plan-day-content';
    [...card.children].filter(child => child !== header).forEach(child => body.append(child));
    card.append(body);
  }
  // Re-rendering creates fresh day cards; ensure the body begins expanded.
  body.hidden = card.classList.contains('plan-day-collapsed');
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
    const toggle = event.target.closest('.plan-day-toggle');
    if (!toggle || !editor.contains(toggle)) return;
    const card = toggle.closest('.plan-day-card');
    if (card) setCollapsed(card, !card.classList.contains('plan-day-collapsed'));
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
  initialized = true; installPlanStyles(); installDialog(); installGuards(); watchDaySections();
}
