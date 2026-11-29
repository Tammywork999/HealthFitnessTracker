const DB_NAME = 'my-health-fitness-planner';
const DB_VERSION = 2;

export const STORE_NAMES = Object.freeze([
  'settings', 'weight_entries', 'measurements', 'weekly_plans', 'daily_plans',
  'meal_records', 'recipes', 'exercise_library', 'workouts', 'activity_records',
  'habit_records', 'daily_notes', 'shopping_items', 'freezer_items',
  'backup_history', 'fasting_sessions'
]);

const DEFAULT_SETTINGS = Object.freeze({
  id: 'app',
  schemaVersion: DB_VERSION,
  fastingGoalMinutes: 14 * 60,
  weightUnit: 'kg',
  proteinGoalGrams: 120,
  fibreGoalGrams: 25,
  dailyMovementGoalMinutes: 30,
  weekStartsOn: 0,
  updatedAt: new Date().toISOString()
});

export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = event => {
      const db = event.target.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local database.'));
    request.onblocked = () => reject(new Error('Database upgrade is blocked by another open app tab. Close other app tabs and try again.'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('The database request failed.'));
  });
}

function transactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new Error('The database transaction was cancelled.'));
    transaction.onerror = () => reject(transaction.error || new Error('The database transaction failed.'));
  });
}

function validateFastingSession(record) {
  if (!['active', 'completed'].includes(record.status)) {
    throw new TypeError('A fasting session must be active or completed.');
  }
  const startedAt = Date.parse(record.startedAt);
  if (!Number.isFinite(startedAt)) throw new TypeError('A fasting session needs a valid start date and time.');
  if (!Number.isInteger(record.goalMinutesAtStart) || record.goalMinutesAtStart < 60 || record.goalMinutesAtStart > 48 * 60) {
    throw new RangeError('The fasting goal saved with a session must be between 1 and 48 hours.');
  }
  if (record.status === 'active' && record.endedAt != null) {
    throw new TypeError('An active fast cannot have an end time.');
  }
  if (record.status === 'completed') {
    const endedAt = Date.parse(record.endedAt);
    if (!Number.isFinite(endedAt) || endedAt < startedAt) {
      throw new TypeError('A completed fast needs a valid end time after its start time.');
    }
  }
}

export async function getRecord(storeName, id) {
  const db = await openDatabase();
  try {
    if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown data store: ${storeName}`);
    const tx = db.transaction(storeName, 'readonly');
    const done = transactionComplete(tx);
    const result = await requestResult(tx.objectStore(storeName).get(id));
    await done;
    return result;
  } finally {
    db.close();
  }
}

export async function getAllRecords(storeName) {
  const db = await openDatabase();
  try {
    if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown data store: ${storeName}`);
    const tx = db.transaction(storeName, 'readonly');
    const done = transactionComplete(tx);
    const result = await requestResult(tx.objectStore(storeName).getAll());
    await done;
    return result;
  } finally {
    db.close();
  }
}

export async function saveRecord(storeName, record) {
  if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown data store: ${storeName}`);
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('A record must be an object.');
  if (typeof record.id !== 'string' || !record.id.trim()) throw new TypeError('Every record must have a non-empty string id.');
  if (storeName === 'fasting_sessions') validateFastingSession(record);

  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const done = transactionComplete(tx);
    const result = await requestResult(tx.objectStore(storeName).put({ ...record, updatedAt: new Date().toISOString() }));
    await done;
    return result;
  } finally {
    db.close();
  }
}

export async function deleteRecord(storeName, id) {
  if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown data store: ${storeName}`);
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const done = transactionComplete(tx);
    await requestResult(tx.objectStore(storeName).delete(id));
    await done;
  } finally {
    db.close();
  }
}

export async function getSettings() {
  const existing = await getRecord('settings', 'app');
  if (existing) return { ...DEFAULT_SETTINGS, ...existing };
  await saveRecord('settings', DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(values) {
  const current = await getSettings();
  const next = { ...current, ...validateSettings(values), id: 'app', schemaVersion: DB_VERSION };
  await saveRecord('settings', next);
  return next;
}

export function validateSettings(values) {
  const clean = {};
  if ('fastingGoalMinutes' in values) {
    const value = Number(values.fastingGoalMinutes);
    if (!Number.isInteger(value) || value < 60 || value > 48 * 60) throw new RangeError('Fasting goal must be between 1 and 48 hours.');
    clean.fastingGoalMinutes = value;
  }
  if ('proteinGoalGrams' in values) clean.proteinGoalGrams = boundedNumber(values.proteinGoalGrams, 0, 500, 'Protein goal');
  if ('fibreGoalGrams' in values) clean.fibreGoalGrams = boundedNumber(values.fibreGoalGrams, 0, 150, 'Fibre goal');
  if ('dailyMovementGoalMinutes' in values) clean.dailyMovementGoalMinutes = boundedNumber(values.dailyMovementGoalMinutes, 0, 1440, 'Movement goal');
  if ('weightUnit' in values) {
    if (!['kg', 'lb'].includes(values.weightUnit)) throw new TypeError('Weight unit must be kg or lb.');
    clean.weightUnit = values.weightUnit;
  }
  return clean;
}

function boundedNumber(value, min, max, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new RangeError(`${label} must be between ${min} and ${max}.`);
  return number;
}

export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return false;
  return navigator.storage.persist();
}

export async function getStorageEstimate() {
  if (!navigator.storage?.estimate) return null;
  return navigator.storage.estimate();
}

export { DB_NAME, DB_VERSION, DEFAULT_SETTINGS };
