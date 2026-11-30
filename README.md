# My Health & Fitness Planner

Stage B database and settings foundation for an iPhone-first, local-first Progressive Web App.

## Current stage

Stage B is implemented in the repository. The app preserves the Stage A visual shell and navigation while adding a versioned IndexedDB foundation and persistent settings. The weight dialog and other later-stage controls remain previews and do not yet save health records.

## Current contents

- Teal and warm-neutral visual theme with five-section navigation.
- PWA manifest, app icon and versioned service-worker app-shell cache.
- IndexedDB database version 3 with all planned object stores and non-unique lookup indexes.
- Upgrade-safe creation of missing stores and indexes; existing records are not intentionally deleted.
- Reusable record helpers, ID generation, timestamps and input validation.
- Persisted settings for fasting, protein, fibre and movement goals.
- Fasting session validation and a transactional guard against saving a second active fast.
- Storage estimate and persistent-storage request where browser APIs support them.
- No analytics, advertising, accounts, remote database or third-party data services.

## Important limitations

- Stage C onward features—including recording weights, fasting timer controls, recipes, activities and plans—are not yet implemented.
- IndexedDB is device/browser-local. It does not synchronise between iPhone and iPad and its retention is not guaranteed.
- Backup and restore are not implemented. Future backups are planned as unencrypted user-managed files, with explicit confirmation and atomic replacement/rollback protection. Do not enter important personal health data until backup and restore are implemented and tested.
- Home Screen installation and service workers require HTTPS or localhost. Opening `index.html` directly as a file will not work as a PWA.

## Run locally on your Mac

From the project directory, run:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Stop the server with Control + C. For iPhone or iPad installation, serve the app over HTTPS.

## Project structure

- `index.html` — app screens and navigation
- `css/styles.css` — responsive visual theme
- `js/app.js` — navigation, application startup and settings UI
- `js/database.js` — IndexedDB schema, migrations, CRUD, settings and storage helpers
- `service-worker.js` — versioned offline app-shell cache
- `manifest.webmanifest` — Home Screen app metadata
- `assets/app-icon.svg` — app icon
- `docs/database.md` — schema and migration notes

## Stage B verification checklist

1. Serve the repository over localhost or HTTPS and open the app.
2. Open Settings; confirm database status is Ready and database version is 3.
3. Change one or more goals and save; verify the saved message.
4. Refresh the page; verify the values remain.
5. Change the values again and refresh once more.
6. In browser developer tools, inspect IndexedDB `my-health-fitness-planner`; confirm all 16 stores and their indexes exist.
7. Confirm storage-used/quota, persistent storage, and offline status show values or a graceful “Unavailable/Not supported” state.
8. Check the browser console for JavaScript errors.

A browser can grant or decline persistent storage; a declined request is not an application failure. Storage usage estimates are informational and browser-dependent.

## Development stages

A: application scaffold; B: database and settings; C: Today, Progress and Fasting; D: Nutrition; E: Exercise; F: Weekly Plan, Shopping and Freezer; G: unencrypted backup and atomic restore; H: final iPhone/iPad testing and deployment. Continue only after the user reviews and approves each stage.
