const DB_NAME = 'my-health-fitness-planner';
const DB_VERSION = 3;

export const STORE_NAMES = Object.freeze([
  'settings', 'weight_entries', 'measurements', 'weekly_plans', 'daily_plans',
  'meal_records', 'recipes', 'exercise_library', 'workouts', 'activity_records',
  'habit_records', 'daily_notes', 'shopping_items', 'freezer_items',
  'backup_history', 'fasting_sessions'
]);

// Indexes are added non-destructively during upgrades. Date values are stored as
// local calendar-date strings (YYYY-MM-DD) where a record is date-only, and
// ISO-8601 timestamps for timed records.
const STORE_INDEXES = Object.freeze({
  settings: [['updatedAt', 'updatedAt']],
  weight_entries: [['date', 'date']],
  measurements: [['date', 'date'], ['measurementType', 'measurementType']],
  weekly_plans: [['weekStartDate', 'weekStartDate'], ['status', 'status']],
  daily_plans: [['weeklyPlanId', 'weeklyPlanId'], ['date', 'date'], ['status', 'status']],
  meal_records: [['date', 'date'], ['recipeId', 'recipeId'], ['mealType', 'mealType']],
  recipes: [['name', 'name'], ['category', 'category']],
  exercise_library: [['name', 'name'], ['category', 'category']],
  workouts: [['date', 'date']],
  activity_records: [['date', 'date'], ['activityType', 'activityType'], ['source', 'source']],
  habit_records: [['date', 'date'], ['habitId', 'habitId']],
  daily_notes: [['date', 'date'], ['category', 'category']],
  shopping_items: [['weeklyPlanId', 'weeklyPlanId'], ['category', 'category'], ['checked', 'checked']],
  freezer_items: [['name', 'name'], ['useByDate', 'useByDate']],
  backup_history: [['backupDate', 'backupDate']],
  fasting_sessions: [['status', 'status'], ['startedAt', 'startedAt'], ['endedAt', 'endedAt']]
});

const DEFAULT_SETTINGS = Object.freeze({
  id: 'app',
  schemaVersion: DB_VERSION,
  fastingGoalMinutes: 14 * 60,
  weightUnit: 'kg',
  measurementUnit: 'cm',
  proteinGoalGrams: 120,
  fibreGoalGrams: 25,
  dailyMovementGoalMinutes: 30,
  weekStartsOn: 0,
  updatedAt: new Date().toISOString()
});

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  // UUID v4 fallback for older browsers. Randomness comes from Web Crypto.
  const bytes = new Uint8Array(16);
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure ID generation is unavailable in this browser.');
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = event => {
      const db = event.target.result;
      const tx = event.target.transaction;
      try {
        for (const name of STORE_NAMES) {
          const store = db.objectStoreNames.contains(name)
            ? tx.objectStore(name)
            : db.createObjectStore(name, { keyPath: 'id' });
          for (const [indexName, keyPath] of STORE_INDEXES[name] || []) {
            if (!store.indexNames.contains(indexName)) {
              store.createIndex(indexName, keyPath, { unique: false });
            }
          }
        }
      } catch (error) {
        // Abort rather than leave a partially upgraded schema behind.
        try { tx.abort(); } catch { /* transaction may already be aborting */ }
        throw error;
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Could not open the local database.'));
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

function assertStore(storeName) {
  if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown data store: ${storeName}`);
}

function assertRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('A record must be an object.');
  }
  if (typeof record.id !== 'string' || !record.id.trim()) {
    throw new TypeError('Every record must have a non-empty string id.');
  }
}

function validateFastingSession(record) {
  if (!['active', 'completed'].includes(record.status)) {
    throw new TypeError('A fasting session must be active or completed.');
  }
  const startedAt = Date.parse(record.startedAt);
  if (!Number.isFinite(startedAt)) throw new TypeError('A fasting session needs a valid start date and time.');
  const goal = record.goalMinutesAtStart ?? record.goalMinutesSnapshot;
  if (!Number.isInteger(goal) || goal < 60 || goal > 48 * 60) {
    throw new RangeError('The fasting goal saved with a session must be between 1 and 48 hours.');
  }
  if (record.status === 'active' && record.endedAt != null) {
    throw new TypeError('An active fast cannot have an end time.');
  }
  if (record.status === 'completed') {
    const endedAt = Date.parse(record.endedAt);
    if (!Number.isFinite(endedAt) || endedAt < startedAt) {
      throw new TypeError('A completed fast needs a valid end time at or after its start time.');
    }
  }
}

export async function getRecord(storeName, id) {
  assertStore(storeName);
  const db = await openDatabase();
  try {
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
  assertStore(storeName);
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readonly');
    const done = transactionComplete(tx);
    const result = await requestResult(tx.objectStore(storeName).getAll());
    await done;
    return result;
  } finally {
    db.close();
  }
}

export async function getRecordsByIndex(storeName, indexName, query) {
  assertStore(storeName);
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readonly');
    const done = transactionComplete(tx);
    const store = tx.objectStore(storeName);
    if (!store.indexNames.contains(indexName)) throw new Error(`Unknown index ${indexName} on ${storeName}.`);
    const records = await requestResult(store.index(indexName).getAll(query));
    await done;
    return records;
  } finally {
    db.close();
  }
}

export async function saveRecord(storeName, record) {
  assertStore(storeName);
  assertRecord(record);
  if (storeName === 'fasting_sessions') validateFastingSession(record);

  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const done = transactionComplete(tx);
    const store = tx.objectStore(storeName);
    const existingRequest = store.get(record.id);
    const resultPromise = new Promise((resolve, reject) => {
      existingRequest.onsuccess = () => {
        const existing = existingRequest.result;
        const now = new Date().toISOString();
        const saved = {
          ...(existing || {}),
          ...record,
          id: record.id,
          createdAt: record.createdAt || existing?.createdAt || now,
          updatedAt: now
        };

        if (storeName === 'fasting_sessions') {
          const allRequest = store.getAll();
          allRequest.onsuccess = () => {
            const otherActive = allRequest.result.some(item => item.id !== saved.id && item.status === 'active');
            if (saved.status === 'active' && otherActive) {
              try { tx.abort(); } catch { /* transaction may already be inactive */ }
              reject(new Error('Only one active fasting session is allowed. Finish the current fast before starting another.'));
              return;
            }
            if (saved.status === 'completed') {
              const duration = Math.max(0, Math.round((Date.parse(saved.endedAt) - Date.parse(saved.startedAt)) / 60000));
              saved.durationMinutes = duration;
              saved.goalMinutesAtStart = saved.goalMinutesAtStart ?? saved.goalMinutesSnapshot;
              saved.goalReached = duration >= saved.goalMinutesAtStart;
            } else {
              saved.durationMinutes = null;
              saved.goalReached = null;
            }
            const putRequest = store.put(saved);
            putRequest.onsuccess = () => resolve(putRequest.result);
            putRequest.onerror = () => reject(putRequest.error || new Error('Could not save the fasting session.'));
          };
          allRequest.onerror = () => reject(allRequest.error || new Error('Could not check active fasting sessions.'));
          return;
        }

        const putRequest = store.put(saved);
        putRequest.onsuccess = () => resolve(putRequest.result);
        putRequest.onerror = () => reject(putRequest.error || new Error('Could not save the record.'));
      };
      existingRequest.onerror = () => reject(existingRequest.error || new Error('Could not read the existing record.'));
    });

    const result = await resultPromise;
    await done;
    return result;
  } catch (error) {
    try { if (db.objectStoreNames.contains(storeName)) { /* transaction aborts on request errors */ } } catch { /* no-op */ }
    throw error;
  } finally {
    db.close();
  }
}

export async function deleteRecord(storeName, id) {
  assertStore(storeName);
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
  await saveRecord('settings', { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() });
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) {
    throw new TypeError('Settings must be provided as an object.');
  }
  const current = await getSettings();
  const next = { ...current, ...validateSettings(values), id: 'app', schemaVersion: DB_VERSION };
  await saveRecord('settings', next);
  return getSettings();
}

export function validateSettings(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new TypeError('Settings must be provided as an object.');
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
    if (values.weightUnit !== 'kg') throw new TypeError('Weight is stored in kilograms.');
    clean.weightUnit = 'kg';
  }
  if ('measurementUnit' in values) {
    if (values.measurementUnit !== 'cm') throw new TypeError('Measurements are stored in centimetres.');
    clean.measurementUnit = 'cm';
  }
  if ('weekStartsOn' in values) {
    if (values.weekStartsOn !== 0) throw new RangeError('Reporting weeks start on Sunday.');
    clean.weekStartsOn = 0;
  }
  return clean;
}

function boundedNumber(value, min, max, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new RangeError(`${label} must be between ${min} and ${max}.`);
  return number;
}

export async function getActiveFastingSession() {
  const active = await getRecordsByIndex('fasting_sessions', 'status', 'active');
  if (active.length > 1) throw new Error('More than one active fasting session exists. Review the fasting history before continuing.');
  return active[0] || null;
}

export async function requestPersistentStorage() {
  if (!globalThis.navigator?.storage?.persist) return false;
  return navigator.storage.persist();
}

export async function getStorageEstimate() {
  if (!globalThis.navigator?.storage?.estimate) return null;
  return navigator.storage.estimate();
}

export { DB_NAME, DB_VERSION, DEFAULT_SETTINGS };
