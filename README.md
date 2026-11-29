# My Health & Fitness Planner

Initial Stage A development scaffold for an iPhone-first, local-first Progressive Web App.

## Current contents

- Teal and warm-neutral visual theme.
- Five-section bottom navigation: Today, Plan, Nutrition, Exercise and Progress.
- Settings screen with database, service-worker and storage-persistence status.
- IndexedDB database initialisation with the planned data stores.
- Service worker and web app manifest for installability and offline app-shell caching.
- No analytics, advertising, user accounts or external data services.

## Important development-preview limitations

This is the Stage A foundation only. Most controls are intentionally placeholders and do not yet save health information. The weight entry dialog is a visual preview; saving is disabled. Do not use this build as your only record of health information.

Offline use and Home Screen installation require the app to be served over HTTPS (or localhost for development). Opening `index.html` directly as a file will not enable service workers.

Local browser storage is not a guaranteed permanent backup. The planned encrypted export and restore workflow is not implemented yet. Keep real information out of this development build until backup and recovery have been implemented and tested.

## Run locally on your Mac

1. Unzip the project.
2. Open the folder in Visual Studio Code.
3. Start a local web server from the project folder. If Python 3 is installed, run:

   ```bash
   python3 -m http.server 8000
   ```

4. On your Mac, open `http://localhost:8000`.

For testing on an iPhone, the project must be served over HTTPS from a hosting provider or through a suitable secure local development setup. The production hosting provider has not yet been selected.

## Project structure

- `index.html` - app screens and navigation
- `css/styles.css` - responsive visual theme
- `js/app.js` - navigation and application startup
- `js/database.js` - IndexedDB setup and storage persistence request
- `service-worker.js` - offline app-shell cache
- `manifest.webmanifest` - Home Screen app metadata
- `assets/app-icon.svg` - app icon

## Next development stages

B: database operations and settings; C: Today and Progress; D: Nutrition; E: Exercise; F: Weekly Plan, Shopping and Freezer; G: encrypted backup and restore; H: iPhone testing and deployment.

## Stage B additions

- IndexedDB schema version 2 with a migration-safe store creation process.
- Reusable local record operations for reading, saving and deleting records.
- App settings persisted locally, with editable fasting, protein, fibre and movement goals.
- A dedicated `fasting_sessions` store for future active and completed fast records. A session will retain its start and end timestamps, goal snapshot, status and optional notes; timer display will be calculated from timestamps rather than a continuously running timer.
- Browser storage estimate displayed in Settings where supported.
- Input validation for saved personal goals and record identifiers.

The fasting timer interface and start/stop/edit actions are scheduled for Stage C. This stage creates the persistent data foundation only.
