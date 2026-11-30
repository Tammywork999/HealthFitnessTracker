# My Health & Fitness Planner

Private, local-first health and fitness planner. Stages A–G provide local tracking, nutrition, exercise, planning and backup/restore.

## Phase 2: accessibility and small-screen improvements

- Visible focus indicators and reduced-motion support are included in `css/accessibility.css`.
- Dialogs get an accessible name from their heading when none is already provided; focus is restored to the invoking control after close. Native dialog keyboard behaviour is retained.
- A polite live region announces runtime/unhandled-operation errors.
- Layout adjustments target widths down to 320px, including summary cards, dialogs, action controls and navigation.
- `tests/accessibility-smoke.js` provides lightweight checks for duplicate IDs, accessible names/labels, dialogs and landmarks. It is not a replacement for assistive-technology testing or a full WCAG audit.

## Manual Phase 2 checks

1. Run the app at 320px, 360px, 390px and desktop widths; check no horizontal scrolling and all controls remain reachable.
2. Use Tab/Shift+Tab to reach every control; verify focus is visible. Open and close each dialog using keyboard and verify focus returns to its trigger.
3. Enable reduced motion in the operating system and verify the app avoids motion-heavy transitions.
4. In DevTools, run `const {runAccessibilitySmokeTests}=await import('./tests/accessibility-smoke.js'); runAccessibilitySmokeTests();` and address any reported issues.
5. Test at least one full flow using VoiceOver or NVDA, including error/status announcements. Automated smoke checks cannot evaluate contrast or screen-reader usability.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. PWA installation and service workers require HTTPS or localhost. Backups are local JSON and are not encrypted; keep them secure.
