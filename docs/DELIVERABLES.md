# Deliverables status (spec §22)

Updated at the end of Phase 03. COMPLETE / PARTIAL / SPECIFIED / NOT STARTED.

| # | Deliverable | Status | Evidence |
|---|---|---|---|
| 1 | Playable Map 01 application | PARTIAL | Shell, profile, briefing, locks and an explorable 3D canteen run. No learning activity yet (Phase 04). |
| 2 | Responsive mobile/desktop UI | PARTIAL | Shell and 3D scene pass 6 viewport projects (emulated). Real devices not verified. |
| 3 | 3D School Canteen scene | COMPLETE (Phase 03 scope; awaiting Gate 03 and real-device check) | Procedural low-poly canteen, 10 word objects + vendor, guided orbit camera, markers, clustering, asset fallback, on-demand rendering. `src/game3d/`, `tests/e2e/scene.spec.ts` |
| 4 | Content data for ten words and patterns | SPECIFIED | Gap analysis §5.1 (Phase 04) |
| 5 | Local Pair Room and pass-and-play | SPECIFIED | Gap analysis §5.3 (Phase 06) |
| 6 | Pair-service abstraction | SPECIFIED | Phase 06 |
| 7 | Hint/feedback engine | SPECIFIED | Phases 05–06 |
| 8 | Learning-state and evidence system | PARTIAL | Cycle machine, versioned storage done; event recorder in Phase 04 |
| 9 | Basic Teacher Dashboard | NOT STARTED | Entry point only (Phase 08) |
| 10 | Printable/exportable learning report | NOT STARTED | Phase 08 |
| 11 | Automated test suite | PARTIAL | 70 unit/integration + 231 E2E (shell and 3D scene) |
| 12 | Accessible alternative to 3D interaction | COMPLETE (Phase 03 scope) | Object list (always available, keyboard and screen reader), list mode when WebGL is missing or lost, named marker buttons, keyboard camera. `tests/e2e/no-webgl.spec.ts` |
| 13 | README with setup and test commands | COMPLETE (for current scope) | `README.md` |
| 14 | Architecture document | PARTIAL | `docs/ARCHITECTURE.md` describes what exists |
| 15 | Content and grammar audit | NOT STARTED | Phase 04 |
| 16 | QA checklist and actual results | PARTIAL | `docs/QA-RESULTS.md` |
| 17 | Game–Lesson–Assessment–Evidence alignment matrix | NOT STARTED | Phase 10 (drafted progressively) |
| 18 | Known limitations and next step | PARTIAL | `docs/QA-RESULTS.md`, phase reports |
