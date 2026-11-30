# My Health & Fitness Planner

Stage C implementation: local-first Today, Progress and Fasting features, built on the Stage A shell and Stage B IndexedDB foundation.

## Stage C features

- Weight readings: one reading per local calendar date, kg, editable and retrospective.
- Four separate Sunday–Saturday weekly averages, with reading count, coverage, and a provisional label for the current week. Missing dates are excluded.
- Measurements: named types and centimetre values, with retrospective correction.
- Configurable daily habits: check-in records are kept by date; removing a habit only deactivates it, preserving past check-ins.
- Optional daily note saved locally by calendar date.
- Fasting sessions: one active session, stored timestamps, elapsed display that recalculates after reopening, start/stop, historical time correction and deletion, duration/goal snapshot and outcome.
- Local device storage only; no accounts or external services.

Stage D (Nutrition), Stage E (Exercise), Stage F (planning), and Stage G (backup/restore) are not implemented. Do not rely on browser storage as a backup or enter important personal health data before backup and restore are available and tested.

## Run locally

From the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA install and service workers require HTTPS or localhost. On iOS, test via HTTPS hosting.

## Stage C test checklist

1. Open Settings; confirm DB version 4 and database status Ready.
2. Add a weight for today; verify Today shows it and Progress lists it.
3. Edit it and add a backdated entry. Try adding a second entry for the same date; the app should ask you to edit the existing entry.
4. Check weekly averages: one reading is not treated as zero for other days; count and coverage display; the current week is provisional. The view shows four weeks separately.
5. Add and edit multiple measurements.
6. Add a habit, check and uncheck it, refresh, remove/deactivate it, and confirm older check-ins are retained.
7. Write a daily note, refresh, edit/delete it (empty note removes today's note).
8. Start a fast; confirm elapsed time continues correctly after refresh. Delete an accidentally started fast from its history row and confirm it is removed. Start another, stop it, correct timestamps and confirm duration/goal result update.
9. Change the fasting goal in Settings; confirm completed sessions retain the saved goal snapshot. Verify the app prevents two active fasts.
10. Check browser console for errors; verify app shell works offline after it has loaded once.

These instructions describe the acceptance checks; actual Safari/iPhone/iPad checks must be performed by the user.
