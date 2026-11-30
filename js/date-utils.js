const pad = value => String(value).padStart(2, '0');

export function localDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError('A valid date is required.');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseLocalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError('Date must use YYYY-MM-DD format.');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (localDate(date) !== value) throw new TypeError('Date is not a valid calendar date.');
  return date;
}

export function weekStartSunday(value = new Date()) {
  const date = typeof value === 'string' ? parseLocalDate(value) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError('A valid date is required.');
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - date.getDay());
  return localDate(date);
}

export function addLocalDays(value, days) {
  if (!Number.isInteger(days)) throw new TypeError('The day offset must be a whole number.');
  const date = typeof value === 'string' ? parseLocalDate(value) : new Date(value);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
