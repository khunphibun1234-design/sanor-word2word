# Deliverables status (spec §22)

Updated at the end of Phase 09. COMPLETE / PARTIAL / SPECIFIED / NOT STARTED.

| # | Deliverable | Status | Evidence |
|---|---|---|---|
| 1 | Playable Map 01 application | COMPLETE (vertical slice; emulated devices only) | All 7 stages playable end to end on one device, then the Learning Summary and spaced review. |
| 2 | Responsive mobile/desktop UI | PARTIAL | Shell and 3D scene pass 6 viewport projects (emulated). Real devices not verified. |
| 3 | 3D School Canteen scene | COMPLETE (Phase 03 scope; awaiting Gate 03 and real-device check) | Procedural low-poly canteen, 10 word objects + vendor, guided orbit camera, markers, clustering, asset fallback, on-demand rendering. `src/game3d/`, `tests/e2e/scene.spec.ts` |
| 4 | Content data for ten words and patterns | COMPLETE (awaiting Thai native-speaker check) | `src/missions/map01-canteen/content.ts` (10 words, 12 patterns, menu, budget; Zod-validated) |
| 5 | Local Pair Room and pass-and-play | COMPLETE (emulated devices only) | Private code, hide-and-handoff, private role cards, 13-turn mission, role swap; unchanged by Phase 09 and always available. `src/screens/interact/`, `src/learning/mission/`, `tests/e2e/interact.spec.ts` |
| 6 | Pair-service abstraction | COMPLETE (backend deployed; **not tested live from this machine**; game not deployed) | `LocalPassAndPlayAdapter` + `RealtimePairAdapter` with a Supabase transport; server rules shared with the Edge Function `pair` (deployed, Singapore); private code and QR, two roles, reconnection, expiry, rate limits. `src/pair/`, `supabase/`, `tests/unit/realtime.test.ts`, `tests/unit/pairFlow.test.ts`, `tests/e2e-pair/` |
| 7 | Hint/feedback engine | PARTIAL | Retrieve (focused clue, 2-step feedback) and Build (L1 keywords → L2 frame → L3 audio model; problem-specific feedback) in `src/learning/`. Interact (L0 goal → L1 key words → L2 frame → L3 neutral audio model; reveal after 3 misses). |
| 8 | Learning-state and evidence system | PARTIAL | Event contract (all 36 spec event names + 4 for speaking evidence and report export + 1 for two-phone rooms), local evidence log, VocabularyProgress, schema v7 migration, SpeakingEvidence (teacher observation / peer checklist / optional on-device recording), ActivityResponse per attempt, first/latest retrieval and separate mastery dimensions. Transfer, reflection and review events; seven word-learning dimensions. |
| 9 | Basic Teacher Dashboard | COMPLETE (D4 scope: same device + imported learner files; emulated devices only; no real teacher yet) | `#teacher`: local PIN, roster, filters (class, completion, stage, needs support, missing speaking), 16-point rubric with first/latest attempts, notes, CSV, print. `src/teacher/`, `src/screens/teacher/`, `tests/e2e/teacher.spec.ts` |
| 10 | Printable/exportable learning report | COMPLETE (emulated devices only) | Learning Report screen (print / save as PDF on 1 A4 page) and a JSON report file for the teacher; speaking clearly labelled "not assessed" until scored. `src/report/`, `src/screens/report/` |
| 11 | Automated test suite | PARTIAL | 265 unit/integration + 450 E2E (6 emulated viewports) + 4 two-browser pairing E2E against a local test server |
| 12 | Accessible alternative to 3D interaction | COMPLETE (Phase 03 scope) | Object list (always available, keyboard and screen reader), list mode when WebGL is missing or lost, named marker buttons, keyboard camera. `tests/e2e/no-webgl.spec.ts` |
| 13 | README with setup and test commands | COMPLETE (for current scope) | `README.md` |
| 14 | Architecture document | PARTIAL | `docs/ARCHITECTURE.md` describes what exists |
| 15 | Content and grammar audit | PARTIAL | `docs/CONTENT-AUDIT.md` (developer audit; native-speaker and expert review still needed) |
| 16 | QA checklist and actual results | PARTIAL | `docs/QA-RESULTS.md` |
| 17 | Game–Lesson–Assessment–Evidence alignment matrix | PARTIAL | `docs/ALIGNMENT-MATRIX.md`: vocabulary, retrieval, sentence, personalisation, interaction, task-achievement, transfer, retention and speaking-assessment rows implemented |
| 18 | Known limitations and next step | PARTIAL | `docs/QA-RESULTS.md`, phase reports |
| — | Privacy and data inventory (spec §17) | COMPLETE (current scope) | `docs/PRIVACY-DATA-INVENTORY.md` |
