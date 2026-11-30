import { openDatabase, getSettings, saveSettings, getStorageEstimate, requestPersistentStorage, DB_VERSION } from './database.js';
import { initialiseStageC, refreshStageC } from './stage-c.js';
import { initialiseStageD, refreshStageD } from './stage-d.js';
import { initialiseStageE, refreshStageE } from './stage-e.js';
import { initialiseStageF, refreshStageF } from './stage-f.js';
import { initialiseStageFToday, refreshTodayPlan } from './stage-f-today.js';
import { initialiseStageG } from './stage-g.js';
import { subscribeDataChanges } from './data-events.js';
import { localDate, weekStartSunday } from './date-utils.js';
import { installAccessibility } from './accessibility.js';

const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const refreshers = { 'stage-c': refreshStageC, 'stage-d': refreshStageD, 'stage-e': refreshStageE, 'stage-f': refreshStageF, 'today-plan': refreshTodayPlan };
let currentPage = 'today', refreshQueue = Promise.resolve();

function showPage(name) {
  currentPage = name;
  pages.forEach(page => page.classList.toggle('active', page.dataset.page === name));
  navItems.forEach(item => item.classList.toggle('selected', item.dataset.target === name));
  document.querySelector('#mainContent').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  refreshPage(name);
}
function refreshPage(name) {
  const tasks = [];
  if (name === 'today' || name === 'progress') tasks.push(refreshStageC());
  if (name === 'today' || name === 'nutrition') tasks.push(refreshStageD());
  if (name === 'today' || name === 'exercise' || name === 'progress') tasks.push(refreshStageE());
  if (name === 'plan') tasks.push(refreshStageF());
  if (name === 'today' || name === 'plan') tasks.push(refreshTodayPlan());
  return Promise.allSettled(tasks);
}
function subscribeRefreshes() {
  subscribeDataChanges(({ screens }) => {
    const targets = new Set(screens);
    if (targets.has('stage-d') && currentPage === 'today') targets.add('today-plan');
    const work = [...targets].filter(screen => {
      if (screen === 'stage-c') return ['today','progress'].includes(currentPage);
      if (screen === 'stage-d') return ['today','nutrition'].includes(currentPage);
      if (screen === 'stage-e') return ['today','exercise','progress'].includes(currentPage);
      if (screen === 'stage-f') return currentPage === 'plan';
      if (screen === 'today-plan') return ['today','plan'].includes(currentPage);
      return false;
    }).map(screen => refreshers[screen]()).filter(Boolean);
    refreshQueue = refreshQueue.then(() => Promise.allSettled(work));
    return refreshQueue;
  });
}

navItems.forEach(item => item.addEventListener('click', () => showPage(item.dataset.target)));
document.querySelector('#settingsButton').addEventListener('click', () => showPage('settings'));
const goalsForm = document.querySelector('#goalsForm'), goalsStatus = document.querySelector('#goalsStatus');
goalsForm.addEventListener('submit', async event => {
  event.preventDefault(); const button = goalsForm.querySelector('[type=submit]'); button.disabled = true; goalsStatus.textContent = 'Saving…';
  try {
    const values = await saveSettings({ fastingGoalMinutes: Number(goalsForm.elements.fastingGoal.value) * 60, proteinGoalGrams: Number(goalsForm.elements.proteinGoal.value), fibreGoalGrams: Number(goalsForm.elements.fibreGoal.value), dailyMovementGoalMinutes: Number(goalsForm.elements.movementGoal.value) });
    renderGoals(values); goalsStatus.textContent = 'Goals saved on this device.';
  } catch (error) { goalsStatus.textContent = error.message || 'Could not save goals.'; }
  finally { button.disabled = false; }
});
function renderGoals(settings) {
  goalsForm.elements.fastingGoal.value = settings.fastingGoalMinutes / 60;
  goalsForm.elements.proteinGoal.value = settings.proteinGoalGrams;
  goalsForm.elements.fibreGoal.value = settings.fibreGoalGrams;
  goalsForm.elements.movementGoal.value = settings.dailyMovementGoalMinutes;
  document.querySelector('#movementGoalDisplay').innerHTML = `${settings.dailyMovementGoalMinutes} <span>min</span>`;
}
async function initialise() {
  installAccessibility();
  if (!document.querySelector('#accessibilityStyles')) { const link = document.createElement('link'); link.id = 'accessibilityStyles'; link.rel = 'stylesheet'; link.href = './css/accessibility.css'; document.head.append(link); }
  document.querySelector('#todayDate').textContent = new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toUpperCase();
  try {
    const db = await openDatabase();
    document.querySelector('#dbStatus').textContent = 'Ready';
    document.querySelector('#versionStatus').textContent = `Version ${DB_VERSION}`;
    db.close(); renderGoals(await getSettings());
  } catch (error) {
    console.error('App database initialization failed:', error);
    document.querySelector('#dbStatus').textContent = 'Unavailable';
    document.querySelector('#versionStatus').textContent = 'Unavailable';
    goalsStatus.textContent = `App data could not be loaded: ${error.message}`;
    const banner = document.querySelector('#appStatus');
    if (banner) { banner.hidden = false; banner.textContent = `Database unavailable: ${error.message}`; banner.dataset.state = 'error'; }
    return;
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    try { const registration = await navigator.serviceWorker.register('./service-worker.js'); document.querySelector('#offlineStatus').textContent = 'Available after first load'; registration.update().catch(() => {}); }
    catch (error) { console.error('Service worker registration failed:', error); document.querySelector('#offlineStatus').textContent = 'Not registered'; }
  } else document.querySelector('#offlineStatus').textContent = 'Requires HTTPS or localhost';
  try { document.querySelector('#persistStatus').textContent = await requestPersistentStorage() ? 'Granted' : 'Not granted'; }
  catch (error) { console.warn('Persistent storage is unavailable:', error); document.querySelector('#persistStatus').textContent = 'Unavailable'; }
  try { const estimate = await getStorageEstimate(); document.querySelector('#storageStatus').textContent = estimate && Number.isFinite(estimate.usage) && Number.isFinite(estimate.quota) ? `${formatBytes(estimate.usage)} of ${formatBytes(estimate.quota)}` : 'Unavailable'; }
  catch (error) { console.warn('Storage estimate unavailable:', error); document.querySelector('#storageStatus').textContent = 'Unavailable'; }
  await initialiseStageC(); await initialiseStageD(); await initialiseStageE(); await initialiseStageF(); await initialiseStageFToday(); await initialiseStageG();
  subscribeRefreshes(); refreshPage(currentPage); scheduleDateRollover();
}
function scheduleDateRollover() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
  setTimeout(async () => { document.querySelector('#todayDate').textContent = new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toUpperCase(); await refreshPage(currentPage); scheduleDateRollover(); }, Math.max(1000, next.getTime() - now.getTime()));
}
function formatBytes(bytes) { return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
export { localDate, weekStartSunday };
initialise();
