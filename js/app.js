import {
  openDatabase,
  requestPersistentStorage,
  getSettings,
  saveSettings,
  getStorageEstimate,
  DB_VERSION
} from './database.js';

const pages = [...document.querySelectorAll('.page')];
const navItems = [...document.querySelectorAll('.nav-item')];
const settingsButton = document.querySelector('#settingsButton');
const weightDialog = document.querySelector('#weightDialog');
const addWeightButton = document.querySelector('#addWeightButton');
const weightDate = document.querySelector('#weightDate');
const goalsForm = document.querySelector('#goalsForm');
const goalsStatus = document.querySelector('#goalsStatus');

function showPage(name) {
  pages.forEach(page => page.classList.toggle('active', page.dataset.page === name));
  navItems.forEach(item => item.classList.toggle('selected', item.dataset.target === name));
  document.querySelector('#mainContent').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

navItems.forEach(item => item.addEventListener('click', () => showPage(item.dataset.target)));
settingsButton.addEventListener('click', () => showPage('settings'));
addWeightButton.addEventListener('click', () => {
  weightDate.value = localDateString(new Date());
  weightDialog.showModal();
});

goalsForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitButton = goalsForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  goalsStatus.textContent = 'Saving…';
  try {
    const saved = await saveSettings({
      fastingGoalMinutes: Number(goalsForm.elements.fastingGoal.value) * 60,
      proteinGoalGrams: Number(goalsForm.elements.proteinGoal.value),
      fibreGoalGrams: Number(goalsForm.elements.fibreGoal.value),
      dailyMovementGoalMinutes: Number(goalsForm.elements.movementGoal.value)
    });
    renderGoals(saved);
    goalsStatus.textContent = 'Goals saved on this device.';
  } catch (error) {
    goalsStatus.textContent = error.message || 'Could not save goals. Please try again.';
  } finally {
    submitButton.disabled = false;
  }
});

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function renderGoals(settings) {
  goalsForm.elements.fastingGoal.value = settings.fastingGoalMinutes / 60;
  goalsForm.elements.proteinGoal.value = settings.proteinGoalGrams;
  goalsForm.elements.fibreGoal.value = settings.fibreGoalGrams;
  goalsForm.elements.movementGoal.value = settings.dailyMovementGoalMinutes;
}

const date = new Date();
document.querySelector('#todayDate').textContent = new Intl.DateTimeFormat('en-AU', {
  weekday: 'long', day: 'numeric', month: 'long'
}).format(date).toUpperCase();

async function initialise() {
  try {
    const db = await openDatabase();
    document.querySelector('#dbStatus').textContent = 'Ready';
    document.querySelector('#versionStatus').textContent = `Version ${DB_VERSION}`;
    db.close();

    const settings = await getSettings();
    renderGoals(settings);
  } catch (error) {
    console.error('Database initialisation failed:', error);
    document.querySelector('#dbStatus').textContent = 'Unavailable';
    document.querySelector('#versionStatus').textContent = 'Unavailable';
    goalsStatus.textContent = 'Settings could not be loaded because the local database is unavailable.';
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    try {
      await navigator.serviceWorker.register('./service-worker.js');
      document.querySelector('#offlineStatus').textContent = 'Available after first load';
    } catch (error) {
      console.warn('Service worker registration failed:', error);
      document.querySelector('#offlineStatus').textContent = 'Not registered';
    }
  } else {
    document.querySelector('#offlineStatus').textContent = 'Requires HTTPS or localhost';
  }

  if (navigator.storage?.persist) {
    try {
      const granted = await requestPersistentStorage();
      document.querySelector('#persistStatus').textContent = granted ? 'Granted' : 'Not granted';
    } catch {
      document.querySelector('#persistStatus').textContent = 'Unavailable';
    }
  } else {
    document.querySelector('#persistStatus').textContent = 'Not supported';
  }

  try {
    const estimate = await getStorageEstimate();
    const used = estimate?.usage;
    const quota = estimate?.quota;
    document.querySelector('#storageStatus').textContent = Number.isFinite(used) && Number.isFinite(quota)
      ? `${formatBytes(used)} of ${formatBytes(quota)}`
      : 'Unavailable';
  } catch {
    document.querySelector('#storageStatus').textContent = 'Unavailable';
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 ** 2)).toFixed(1)} MB`;
}

initialise();
