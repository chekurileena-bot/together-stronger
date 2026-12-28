# Tests

Run the automated test suite:

```bash
npm test
```

- `tests/stage4-habits.test.mts` — Verifies Stage 4 Habit Tracker (CRUD, archive, daily/weekday/weekly/custom scheduling, duplicate log prevention, frequency-aware streaks, weekly/monthly rates, calendar heatmap, Dexie v3→v4 migration, persistence, and backup compatibility).
- `tests/stage3-planner.test.mts` — Verifies Stage 3 To-do List (CRUD, recurrence, reminders, visibility, sorting/filtering), Assignments (deadlines, overdue, separate completed vs submitted, calendar grouping), Monthly Goals (numeric/percentage tracking, milestones, achievements, monthly review), persistence, and backup compatibility.
- `tests/stage2-dashboard.test.mts` — Verifies Stage 2 sidebar navigation routes, reusable component inventory, and real dashboard metric calculations.
- `tests/indexeddb-architecture.test.mts` — Verifies IndexedDB initialization, all 31 stores, v1→v4 schema migrations, CRUD + search + filters + Dexie transactions, two-profile visibility & separation, Blob image validation & deletion, offline/refresh persistence, service worker shell presence, storage manager metrics, and versioned backup/restore with duplicate detection.
- `tests/local-storage.test.mts` — Verifies lightweight `localStorage` preferences and profile switching helpers.
