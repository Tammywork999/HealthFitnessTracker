const migrations = new Map();

/** Register a synchronous IndexedDB upgrade step for a target database version. */
export function registerMigration(version, migrate) {
  if (!Number.isInteger(version) || version < 1 || typeof migrate !== 'function') throw new TypeError('Migration needs a positive integer version and function.');
  if (migrations.has(version)) throw new Error(`A migration for database version ${version} is already registered.`);
  migrations.set(version, migrate);
}

/** Run version steps inside the onupgradeneeded transaction; callbacks must remain synchronous. */
export function runMigrations({ oldVersion, newVersion, db, transaction }) {
  for (let version = oldVersion + 1; version <= newVersion; version++) {
    migrations.get(version)?.({ db, transaction, fromVersion: version - 1, toVersion: version });
  }
}

/** Snapshot registered versions for diagnostics and upgrade tests. */
export function migrationVersions() { return [...migrations.keys()].sort((a,b) => a-b); }
