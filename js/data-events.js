const subscribers = new Set();
const pendingStores = new Set();
const pendingScreens = new Set();
let scheduled = false;
const affected = {
  settings: ['stage-c','stage-d','today-plan'], weight_entries: ['stage-c'], measurements: ['stage-c'],
  weekly_plans: ['stage-f','today-plan'], daily_plans: ['stage-f','stage-d','today-plan'],
  meal_records: ['stage-d','today-plan'], recipes: ['stage-d','stage-f','today-plan'],
  exercise_library: ['stage-e'], workouts: ['stage-e'], activity_records: ['stage-e'],
  habit_records: ['stage-c'], habits: ['stage-c'], daily_notes: ['stage-c'],
  shopping_items: ['stage-f'], freezer_items: ['stage-f'], backup_history: [], fasting_sessions: ['stage-c']
};

export function subscribeDataChanges(listener) {
  if (typeof listener !== 'function') throw new TypeError('A data change listener must be a function.');
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

export function notifyDataChanged(store, operation = 'write') {
  const detail = { store, operation, affected: affected[store] || [] };
  if (typeof globalThis.CustomEvent === 'function') {
    globalThis.dispatchEvent?.(new CustomEvent('app:data-changed', { detail }));
  }
  pendingStores.add(store);
  detail.affected.forEach(screen => pendingScreens.add(screen));
  if (scheduled || !pendingScreens.size) return;
  scheduled = true;
  queueMicrotask(async () => {
    scheduled = false;
    const update = { stores: [...pendingStores], screens: [...pendingScreens] };
    pendingStores.clear();
    pendingScreens.clear();
    for (const listener of [...subscribers]) {
      try { await listener(update); }
      catch (error) { console.error('Data refresh subscriber failed:', error); }
    }
  });
}
