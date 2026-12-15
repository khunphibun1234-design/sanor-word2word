# Deliverables status (spec §22)

Updated at the end of Phase 06. COMPLETE / PARTIAL / SPECIFIED / NOT STARTED.

| # | Deliverable | Status | Evidence |
|---|---|---|---|
| 1 | Playable Map 01 application | PARTIAL | Stages 1–6 (Encounter → Interact) playable end to end on one device; Stage 7 Transfer in Phase 07. |
| 2 | Responsive mobile/desktop UI | PARTIAL | Shell and 3D scene pass 6 viewport projects (emulated). Real devices not verified. |
| 3 | 3D School Canteen scene | COMPLETE (Phase 03 scope; awaiting Gate 03 and real-device check) | Procedural low-poly canteen, 10 word objects + vendor, guided orbit camera, markers, clustering, asset fallback, on-demand rendering. `src/game3d/`, `tests/e2e/scene.spec.ts` |
| 4 | Content data for ten words and patterns | COMPLETE (awaiting Thai native-speaker check) | `src/missions/map01-canteen/content.ts` (10 words, 12 patterns, menu, budget; Zod-validated) |
| 5 | Local Pair Room and pass-and-play | COMPLETE (Phase 06 scope; emulated devices only) | Private code, hide-and-handoff, private role cards, 13-turn mission, role swap. `src/screens/interact/`, `src/learning/mission/`, `tests/e2e/interact.spec.ts` |
| 6 | Pair-service abstraction | PARTIAL | `PairRoomService` + `LocalPassAndPlayAdapter` implemented; `RealtimePairAdapter` is a refusing stub until a backend is authorised (Phase 09). `src/pair/pairRoom.ts` |
| 7 | Hint/feedback engine | PARTIAL | Retrieve (focused clue, 2-step feedback) and Build (L1 keywords → L2 frame → L3 audio model; problem-specific feedback) in `src/learning/`. Interact (L0 goal → L1 key words → L2 frame → L3 neutral audio model; reveal after 3 misses). |
| 8 | Learning-state and evidence system | PARTIAL | Event contract (all 36 spec event names), local evidence log, VocabularyProgress, schema v4 migration, ActivityResponse per attempt, first/latest retrieval and separate mastery dimensions. Later stages add their events. |
| 9 | Basic Teacher Dashboard | NOT STARTED | Entry point only (Phase 08) |
| 10 | Printable/exportable learning report | NOT STARTED | Phase 08 |
| 11 | Automated test suite | PARTIAL | 178 unit/integration + 330 E2E (shell, 3D scene, Encounter, Notice, Retrieve, Build, Personalise, Interact) |
| 12 | Accessible alternative to 3D interaction | COMPLETE (Phase 03 scope) | Object list (always available, keyboard and screen reader), list mode when WebGL is missing or lost, named marker buttons, keyboard camera. `tests/e2e/no-webgl.spec.ts` |
| 13 | README with setup and test commands | COMPLETE (for current scope) | `README.md` |
| 14 | Architecture document | PARTIAL | `docs/ARCHITECTURE.md` describes what exists |
| 15 | Content and grammar audit | PARTIAL | `docs/CONTENT-AUDIT.md` (developer audit; native-speaker and expert review still needed) |
| 16 | QA checklist and actual results | PARTIAL | `docs/QA-RESULTS.md` |
| 17 | Game–Lesson–Assessment–Evidence alignment matrix | PARTIAL | `docs/ALIGNMENT-MATRIX.md`: vocabulary, retrieval, sentence, personalisation, interaction and task-achievement rows implemented; transfer planned |
| 18 | Known limitations and next step | PARTIAL | `docs/QA-RESULTS.md`, phase reports |
| — | Privacy and data inventory (spec §17) | COMPLETE (current scope) | `docs/PRIVACY-DATA-INVENTORY.md` |
