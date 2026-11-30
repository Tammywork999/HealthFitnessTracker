const subscribers = new Set();
const pending = new Set();
let scheduled = false;
const affected = {
  settings: ['stage-c','stage-d','today-plan'], weight_entries: ['stage-c'], measurements: ['stage-c'],
  weekly_plans: ['stage-f','today-plan'], daily_plans: ['stage-f','stage-d','today-plan'],
  meal_records: ['stage-d','today-plan'], recipes: ['stage-d','stage-f','today-plan'],
  exercise_library: ['stage-e'], workouts: ['stage-e'], activity_records: ['stage-e'],
  habit_records: ['stage-c'], habits: ['stage-c'], daily_notes: ['stage-c'],
  shopping_items: ['stage-f'], freezer_items: ['stage-f'], backup_history: [], fasting_sessions: ['stage-c']
};
export function subscribeDataChanges(listener) { subscribers.add(listener); return () => subscribers.delete(listener); }
export function notifyDataChanged(store, operation='write') {
  const detail = { store, operation, affected: affected[store] || [] };
  globalThis.dispatchEvent?.(new CustomEvent('app:data-changed', { detail }));
  for (const screen of detail.affected) pending.add(screen);
  if (scheduled || !pending.size) return;
  scheduled = true;
  queueMicrotask(async () => {
    scheduled = false;
    const screens = [...pending]; pending.clear();
    for (const listener of subscribers) { try { await listener({ ...detail, screens }); } catch (error) { console.error('Data refresh subscriber failed:', error); } }
  });
}
