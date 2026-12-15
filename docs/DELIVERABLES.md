# Deliverables status (spec §22)

Updated at the end of Phase 05. COMPLETE / PARTIAL / SPECIFIED / NOT STARTED.

| # | Deliverable | Status | Evidence |
|---|---|---|---|
| 1 | Playable Map 01 application | PARTIAL | Stages 1–4 (Encounter, Notice, Retrieve, Build) playable end to end; Stages 5–7 in Phases 06–07. |
| 2 | Responsive mobile/desktop UI | PARTIAL | Shell and 3D scene pass 6 viewport projects (emulated). Real devices not verified. |
| 3 | 3D School Canteen scene | COMPLETE (Phase 03 scope; awaiting Gate 03 and real-device check) | Procedural low-poly canteen, 10 word objects + vendor, guided orbit camera, markers, clustering, asset fallback, on-demand rendering. `src/game3d/`, `tests/e2e/scene.spec.ts` |
| 4 | Content data for ten words and patterns | COMPLETE (awaiting Thai native-speaker check) | `src/missions/map01-canteen/content.ts` (10 words, 12 patterns, menu, budget; Zod-validated) |
| 5 | Local Pair Room and pass-and-play | SPECIFIED | Gap analysis §5.3 (Phase 06) |
| 6 | Pair-service abstraction | SPECIFIED | Phase 06 |
| 7 | Hint/feedback engine | PARTIAL | Retrieve (focused clue, 2-step feedback) and Build (L1 keywords → L2 frame → L3 audio model; problem-specific feedback) in `src/learning/`. Interaction hints in Phase 06. |
| 8 | Learning-state and evidence system | PARTIAL | Event contract (all 36 spec event names), local evidence log, VocabularyProgress, schema v3 migration, ActivityResponse per attempt, first/latest retrieval and separate mastery dimensions. Later stages add their events. |
| 9 | Basic Teacher Dashboard | NOT STARTED | Entry point only (Phase 08) |
| 10 | Printable/exportable learning report | NOT STARTED | Phase 08 |
| 11 | Automated test suite | PARTIAL | 136 unit/integration + 288 E2E (shell, 3D scene, Encounter, Notice, Retrieve, Build) |
| 12 | Accessible alternative to 3D interaction | COMPLETE (Phase 03 scope) | Object list (always available, keyboard and screen reader), list mode when WebGL is missing or lost, named marker buttons, keyboard camera. `tests/e2e/no-webgl.spec.ts` |
| 13 | README with setup and test commands | COMPLETE (for current scope) | `README.md` |
| 14 | Architecture document | PARTIAL | `docs/ARCHITECTURE.md` describes what exists |
| 15 | Content and grammar audit | PARTIAL | `docs/CONTENT-AUDIT.md` (developer audit; native-speaker and expert review still needed) |
| 16 | QA checklist and actual results | PARTIAL | `docs/QA-RESULTS.md` |
| 17 | Game–Lesson–Assessment–Evidence alignment matrix | PARTIAL | `docs/ALIGNMENT-MATRIX.md`: vocabulary, retrieval and sentence rows implemented, others planned |
| 18 | Known limitations and next step | PARTIAL | `docs/QA-RESULTS.md`, phase reports |
