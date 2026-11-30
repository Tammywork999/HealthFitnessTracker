# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–F provide the app shell, IndexedDB foundation, daily tracking, nutrition, exercise, weekly meal plans, shopping and freezer inventory. Stage G provides local backup and restore.

## Stage G: backup and restore

- Download all current IndexedDB stores to a portable JSON backup file.
- Restore validates the format, database version, record identities, duplicate daily weights and fasting-session constraints before changing data.
- Restore replaces all app data on this device. It requires explicit confirmation, runs as a single IndexedDB transaction (so a failed restore is rolled back), then reloads the app.
- Backups are not encrypted. Store the downloaded file securely; it may contain sensitive health information. No data is uploaded or transmitted.
- Import accepts JSON files up to 20 MB and only backups produced for this app/database version. Keep a separate backup before restoring; restore cannot be undone.

## Use the app

Run locally from the repository folder:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Stop with Control + C. PWA installation and service workers require HTTPS or localhost. On iOS, test through HTTPS hosting.

## Stage G test checklist

1. Add test records across a few features (weight, recipe, meal, activity, weekly plan, shopping and freezer), then open Settings → Backup and restore → Download backup.
2. Confirm a dated JSON file downloads and contains a `stores` object with the current app records. Keep it private.
3. Make a harmless test change, then choose the backup file. Confirm the warning; after reload verify the change is gone and the backed-up records are restored.
4. Try cancelling the confirmation; current data should remain unchanged.
5. Try invalid JSON, a wrong format/version, and a file over 20 MB; each should show an error without altering local data.
6. Confirm Stages A–F remain functional and inspect the console. Actual Safari/iPhone/iPad checks must be performed by the user.

Browser storage and downloaded backup files are controlled by the device/user; keep backups in a secure location and verify them periodically.
