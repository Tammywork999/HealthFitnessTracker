import { DB_NAME, DB_VERSION, STORE_NAMES } from './database.js';

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const FORMAT = 'health-fitness-planner-backup';
const $ = selector => document.querySelector(selector);
let initialized = false;

function installBackupUI() {
  const settings = $('#page-settings');
  if (!settings || $('#backupRestoreCard')) return;
  const card = document.createElement('section');
  card.className = 'surface content-card';
  card.id = 'backupRestoreCard';
  card.innerHTML = `<h2>Backup and restore</h2><p class="muted">Export a copy of your local app data to a JSON file, or restore a backup. Keep backup files somewhere safe; they may contain sensitive health information.</p><div class="backup-actions"><button class="button primary" id="exportBackup" type="button">Download backup</button><label class="button secondary backup-file-label" for="importBackupFile">Choose backup file</label><input id="importBackupFile" type="file" accept="application/json,.json"></div><p id="backupStatus" class="helper-text" role="status" aria-live="polite">Backups are created and restored on this device only.</p>`;
  const privacyCard = [...settings.querySelectorAll('.content-card')].find(item => item.querySelector('#dbStatus'));
  (privacyCard || settings.lastElementChild).after(card);
  $('#exportBackup').addEventListener('click', exportBackup);
  $('#importBackupFile').addEventListener('change', importBackup);
}

export async function initialiseStageG() {
  if (initialized) return;
  initialized = true;
  installBackupUI();
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => db.close(); resolve(db); };
    request.onerror = () => reject(request.error || new Error('Could not open the local database.'));
    request.onblocked = () => reject(new Error('Database access is blocked. Close other app tabs and try again.'));
  });
}
function requestValue(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not read the local database.'));
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('The database transaction was cancelled.'));
    tx.onerror = () => reject(tx.error || new Error('The database transaction failed.'));
  });
}
async function readDatabase() {
  const db = await openDB();
  try {
    const tx = db.transaction(STORE_NAMES, 'readonly');
    const done = transactionDone(tx);
    const records = {};
    await Promise.all(STORE_NAMES.map(async name => { records[name] = await requestValue(tx.objectStore(name).getAll()); }));
    await done;
    return records;
  } finally { db.close(); }
}
async function exportBackup() {
  const button = $('#exportBackup'), status = $('#backupStatus');
  button.disabled = true; status.textContent = 'Preparing backup…';
  try {
    const backup = { format: FORMAT, formatVersion: 1, app: 'My Health & Fitness Planner', databaseVersion: DB_VERSION, exportedAt: new Date().toISOString(), stores: await readDatabase() };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `health-fitness-planner-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = `Backup downloaded (${formatBytes(blob.size)}). Store it somewhere safe; it contains private data.`;
  } catch (error) { status.textContent = error.message || 'Could not create the backup.'; }
  finally { button.disabled = false; }
}
function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
function validateBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.format !== FORMAT || data.formatVersion !== 1) throw new Error('This is not a supported Health & Fitness Planner backup.');
  if (data.databaseVersion !== DB_VERSION) throw new Error(`This backup uses database version ${data.databaseVersion}; this app requires version ${DB_VERSION}.`);
  if (!data.stores || typeof data.stores !== 'object' || Array.isArray(data.stores)) throw new Error('The backup is missing its data stores.');
  const keys = Object.keys(data.stores);
  if (keys.some(key => !STORE_NAMES.includes(key))) throw new Error('The backup contains unknown data stores and cannot be safely restored by this app version.');
  for (const name of STORE_NAMES) {
    const records = data.stores[name];
    if (!Array.isArray(records)) throw new Error(`The backup is missing the “${name}” store or it is not a list.`);
    const ids = new Set();
    for (const record of records) {
      if (!record || typeof record !== 'object' || Array.isArray(record) || typeof record.id !== 'string' || !record.id.trim()) throw new Error(`The “${name}” store contains an invalid record.`);
      if (ids.has(record.id)) throw new Error(`The “${name}” store has duplicate record IDs.`);
      ids.add(record.id);
    }
  }
  const weights = data.stores.weight_entries, weightDates = new Set();
  for (const item of weights) {
    const value = Number(item.weight);
    if (!isCalendarDate(item.date) || !Number.isFinite(value) || value < 1 || value > 500) throw new Error('The backup contains an invalid weight entry.');
    if (weightDates.has(item.date)) throw new Error('The backup contains multiple weight entries for one date.');
    weightDates.add(item.date);
  }
  let activeFasts = 0;
  for (const item of data.stores.fasting_sessions) {
    const started = Date.parse(item.startedAt), goal = item.goalMinutesAtStart ?? item.goalMinutesSnapshot;
    if (!['active','completed'].includes(item.status) || !Number.isFinite(started) || !Number.isInteger(goal) || goal < 60 || goal > 2880) throw new Error('The backup contains an invalid fasting session.');
    if (item.status === 'active') { activeFasts++; if (item.endedAt != null) throw new Error('The backup contains an active fast with an end time.'); }
    if (item.status === 'completed' && (!Number.isFinite(Date.parse(item.endedAt)) || Date.parse(item.endedAt) < started)) throw new Error('The backup contains a completed fast with invalid times.');
  }
  if (activeFasts > 1) throw new Error('The backup contains more than one active fast.');
  return data.stores;
}
function formatBytes(bytes) { return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes/1024).toFixed(1)} KB` : `${(bytes/1048576).toFixed(1)} MB`; }
async function importBackup(event) {
  const input = event.target, file = input.files?.[0], status = $('#backupStatus');
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup file is larger than 20 MB.');
    const stores = validateBackup(JSON.parse(await file.text()));
    const count = STORE_NAMES.reduce((sum, name) => sum + stores[name].length, 0);
    const confirmed = confirm(`Restore ${count} records from this backup? This REPLACES all current app data on this device. This cannot be undone. Download a backup of your current data first if you may need it.`);
    if (!confirmed) { status.textContent = 'Restore cancelled; your current data was not changed.'; return; }
    const db = await openDB();
    try {
      const tx = db.transaction(STORE_NAMES, 'readwrite');
      const done = transactionDone(tx);
      for (const name of STORE_NAMES) {
        const store = tx.objectStore(name);
        store.clear();
        for (const record of stores[name]) store.put(record);
      }
      await done;
    } finally { db.close(); }
    status.textContent = 'Restore complete. Reloading the app…';
    setTimeout(() => location.reload(), 500);
  } catch (error) { status.textContent = error instanceof SyntaxError ? 'The selected file is not valid JSON.' : error.message || 'Could not restore this backup.'; }
  finally { input.value = ''; }
}
