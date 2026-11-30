import { openDatabase, getSettings, saveSettings, getStorageEstimate, requestPersistentStorage, DB_VERSION } from './database.js';
import { initialiseStageC, refreshStageC } from './stage-c.js';
import { initialiseStageD, refreshStageD } from './stage-d.js';
import { initialiseStageE, refreshStageE } from './stage-e.js';
import { initialiseStageF, refreshStageF } from './stage-f.js';
import { initialiseStageFToday, refreshTodayPlan } from './stage-f-today.js';

const pages = [...document.querySelectorAll('.page')], navItems = [...document.querySelectorAll('.nav-item')];
function showPage(name) {
  pages.forEach(page => page.classList.toggle('active', page.dataset.page === name));
  navItems.forEach(item => item.classList.toggle('selected', item.dataset.target === name));
  document.querySelector('#mainContent').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'progress' || name === 'today') refreshStageC();
  if (name === 'nutrition' || name === 'today') refreshStageD();
  if (name === 'exercise' || name === 'progress' || name === 'today') refreshStageE();
  if (name === 'plan') refreshStageF();
  if (name === 'today' || name === 'plan') refreshTodayPlan();
}
navItems.forEach(item => item.addEventListener('click', () => showPage(item.dataset.target)));
document.querySelector('#settingsButton').addEventListener('click', () => showPage('settings'));
const goalsForm = document.querySelector('#goalsForm'), goalsStatus = document.querySelector('#goalsStatus');
goalsForm.addEventListener('submit', async event => {
  event.preventDefault(); const button = goalsForm.querySelector('[type=submit]'); button.disabled = true; goalsStatus.textContent = 'Saving…';
  try {
    const values = await saveSettings({ fastingGoalMinutes: Number(goalsForm.elements.fastingGoal.value) * 60, proteinGoalGrams: Number(goalsForm.elements.proteinGoal.value), fibreGoalGrams: Number(goalsForm.elements.fibreGoal.value), dailyMovementGoalMinutes: Number(goalsForm.elements.movementGoal.value) });
    renderGoals(values); goalsStatus.textContent = 'Goals saved on this device.'; await refreshStageC(); await refreshStageD();
  } catch (error) { goalsStatus.textContent = error.message || 'Could not save goals.'; }
  finally { button.disabled = false; }
});
function renderGoals(s) { goalsForm.elements.fastingGoal.value = s.fastingGoalMinutes / 60; goalsForm.elements.proteinGoal.value = s.proteinGoalGrams; goalsForm.elements.fibreGoal.value = s.fibreGoalGrams; goalsForm.elements.movementGoal.value = s.dailyMovementGoalMinutes; document.querySelector('#movementGoalDisplay').innerHTML = `${s.dailyMovementGoalMinutes} <span>min</span>`; }
async function initialise() {
  const now = new Date(); document.querySelector('#todayDate').textContent = new Intl.DateTimeFormat('en-AU',{weekday:'long',day:'numeric',month:'long'}).format(now).toUpperCase();
  try { const db = await openDatabase(); document.querySelector('#dbStatus').textContent = 'Ready'; document.querySelector('#versionStatus').textContent = `Version ${DB_VERSION}`; db.close(); renderGoals(await getSettings()); }
  catch(error) { console.error(error); document.querySelector('#dbStatus').textContent='Unavailable'; document.querySelector('#versionStatus').textContent='Unavailable'; goalsStatus.textContent='Settings could not be loaded: '+error.message; }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { try { await navigator.serviceWorker.register('./service-worker.js'); document.querySelector('#offlineStatus').textContent='Available after first load'; } catch { document.querySelector('#offlineStatus').textContent='Not registered'; } }
  else document.querySelector('#offlineStatus').textContent='Requires HTTPS or localhost';
  try { document.querySelector('#persistStatus').textContent = await requestPersistentStorage() ? 'Granted' : 'Not granted'; } catch { document.querySelector('#persistStatus').textContent='Unavailable'; }
  try { const estimate=await getStorageEstimate(); document.querySelector('#storageStatus').textContent=estimate&&Number.isFinite(estimate.usage)&&Number.isFinite(estimate.quota)?`${formatBytes(estimate.usage)} of ${formatBytes(estimate.quota)}`:'Unavailable'; } catch { document.querySelector('#storageStatus').textContent='Unavailable'; }
  await initialiseStageC(); await initialiseStageD(); await initialiseStageE(); await initialiseStageF(); await initialiseStageFToday();
}
function formatBytes(n) { return n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(1)} MB`; }
initialise();
