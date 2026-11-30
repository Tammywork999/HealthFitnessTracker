# Database foundation (Stage B)

## Database and migration strategy

The database is named `my-health-fitness-planner` and is currently schema version 3. Version 2 was the uploaded Stage A foundation. Opening version 3 creates only missing stores and indexes in the IndexedDB upgrade transaction; existing records are retained. The next schema change must increment `DB_VERSION` and add a guarded migration in `openDatabase()`'s `onupgradeneeded` handler. A failed upgrade aborts the transaction instead of intentionally leaving a partially upgraded schema.

Each store uses the stable string `id` as its primary key. IDs can be generated with `createId()`. Record saves preserve `createdAt`, set `updatedAt`, and use IndexedDB transactions. The app does not use array positions as identifiers.

## Object stores and indexes

All sixteen planned stores are created. Date/status/name lookup indexes are non-unique so migrations cannot fail merely because previously stored data contains duplicates. Stage C must enforce one weight reading per local calendar date in the weight-entry workflow. Date-only values should be `YYYY-MM-DD`; timed events should be ISO-8601 timestamps.

Fasting sessions are stored in `fasting_sessions` whether active or completed. An active session has `status: "active"` and no `endedAt`; a completed session stores both timestamps, its goal snapshot, calculated duration, and `goalReached`. `saveRecord()` checks for another active session inside the same read/write transaction, preventing concurrent starts from both succeeding. `getActiveFastingSession()` provides a checked lookup.

## Public helpers

- `openDatabase()` — opens/creates the current version and installs missing schema elements.
- `createId()` — returns a cryptographically random UUID where supported.
- `getRecord(storeName, id)` / `getAllRecords(storeName)` — read operations.
- `getRecordsByIndex(storeName, indexName, query)` — indexed lookup.
- `saveRecord(storeName, record)` / `deleteRecord(storeName, id)` — validated CRUD with transaction completion.
- `getSettings()` / `saveSettings(values)` — app settings with validation and defaults.
- `getActiveFastingSession()` — returns the active fast or `null`, and reports duplicate active state.
- `requestPersistentStorage()` / `getStorageEstimate()` — graceful feature-detected browser storage APIs.

## Settings defaults

Defaults are configurable examples only: fasting 840 minutes, protein 120 g, fibre 25 g, daily movement 30 minutes. Weight is stored in kilograms, body measurements in centimetres, and reporting week start is Sunday. Historical fasting sessions retain their goal at session start.

## Safety notes

IndexedDB and service-worker caches are separate. Changing the service-worker cache version does not clear the database. Browser-managed local storage is not a permanent backup and does not synchronise devices. The app must not be used as the sole copy of important health records until backup and restore have been implemented and tested.
