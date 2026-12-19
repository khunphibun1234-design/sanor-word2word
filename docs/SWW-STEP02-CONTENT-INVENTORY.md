# SWW-STEP02 · Content Inventory

## 1. How the inventory was made

A TypeScript-AST extractor (`tools/extract.mjs` in the review package) read every `.ts`/`.tsx` file under `src/`
and collected string literals, template literals and JSX text that look like human-readable text. It ran twice:
on the STEP 01 closed baseline and after the STEP 02 corrections. `tools/inventory.py` classifies each string into the
SWW-DEV-002 §6 categories by source file and marks whether STEP 02 changed it.

Extracted strings (after STEP 02): **1789** from **71** files ·
containing Thai: **183** · English-only: **1606**.
Before STEP 02 (STEP 01 closed baseline): **1498** strings, **132** containing Thai.

STEP 02 status: unchanged **1444** · changed or added **43** ·
new vocabulary-master strings **302** · old strings no longer present **54**.

| Category | Strings |
|---|---:|
| A. Application title and branding | 22 |
| AE–AG. Transfer Challenge, reflection, Can-do | 190 |
| AF. Summary and WORD–LINK–LIFE | 55 |
| AH/AI/AK. Speaking evidence and rubric | 113 |
| AJ/AK. Teacher report labels and assessment wording | 267 |
| AL. Accessibility labels | 9 |
| AM. Audio transcripts | 1 |
| AN. Error and status messages | 35 |
| B. Navigation and buttons | 74 |
| C. Mission briefing | 22 |
| E. How-to-play instructions | 42 |
| F/G. Scene object labels and descriptions | 41 |
| H–N. Vocabulary card content and patterns | 52 |
| H–N. Vocabulary master (examples, IPA, notes; teacher/review data) | 302 |
| K–M. Word card UI | 35 |
| Menu item names (scored mission facts) | 5 |
| N/O. Context clues and meaning predictions | 17 |
| P–R. Retrieval questions, answers, feedback | 88 |
| P–V. Clozes and build tasks (scored) | 55 |
| S–V, AB–AD. Sentence Builder | 44 |
| W. Personalised sentences and card choices | 28 |
| X–AA. Customer/Vendor turns, listener options, hints | 133 |
| X–AD. Interact screens (hints, feedback, pairing) | 159 |

The full per-string list (content ID, category, stage, file, line, kind, Thai yes/no, text, STEP 02 status) is
`export/content-inventory.csv` in the review package (1,789 rows). The strings that STEP 02 removed or replaced are
listed in `export/content-inventory-removed.txt` (54 rows) and explained item by item in
`SWW-STEP02-CONTENT-CHANGELOG.md`.

## 2. Category coverage (SWW-DEV-002 §6, A–AO)

| Cat. | Category | Where | Reviewed in |
|---|---|---|---|
| A | Application title and branding | brand.ts, Splash, Brand | Not changed (out of scope). Legacy slogan constant `BRAND.slogan` is not rendered. |
| B | Navigation and buttons | GameShell, StageRail, Hud, MenuPanel, screens.ts | Grammar audit §3–§6 |
| C | Mission briefing | Briefing, MissionSheet, payloads.ts | Can-do (cd0) updated; steps reviewed |
| D | Learning objectives | brand.ts MAP01.canDo, CAN_DO | CEFR alignment |
| E | How-to-play instructions | Tutorial, Welcome, RotateNotice | Grammar audit (no change) |
| F, G | Scene object labels and descriptions | game3d/assets/manifest.ts; master `sceneDescription` | Vocabulary master |
| H, I, J | Headwords, Thai meanings, parts of speech | content.ts, vocabularyMaster.ts | Vocabulary master, Thai audit |
| K, L | Example sentences and Thai | vocabularyMaster.ts (core → card) | Change log C01–C25 |
| M | Pronunciation information | content.ts syllables/stress; master IPA | Pronunciation audit |
| N, O | Context clues, meaning predictions | content.ts clue; ClueDialog | Change log C05, C12, C17, C22 |
| P, Q, R | Retrieval questions, answers, distractors | practice.ts clozes; retrieval.ts | Retrieval audit |
| S | Sentence patterns | content.ts patterns | Sentence patterns |
| T, U, V | Word ordering, missing word, pattern selection | practice.ts build tasks | Sentence Builder audit |
| W | Personalised sentences | personalise.ts | Dialogue audit §5 |
| X, Y, Z | Customer, vendor, listener options | interaction.ts, mission.ts | Dialogue audit |
| AA | Hint levels | interaction.ts, InteractScreen, SentenceBuilder, RetrievalScreen | Dialogue audit §3 |
| AB, AC, AD | Correct / incorrect feedback, retry instructions | Retrieval, Builder, Interact screens | Grammar audit §5 |
| AE | Transfer Challenge | transfer.ts (both) | Transfer audit |
| AF | Reflection statements | TransferScreen, Summary | Grammar audit §5 |
| AG | Can-do statements | transfer.ts CAN_DO | CEFR alignment |
| AH | Peer assessment statements | TransferScreen partner confirmation | Reviewed, no change |
| AI | Speaking evidence instructions | SpeakingScreen, speakingEvidence.ts | Reviewed, no change |
| AJ, AK | Teacher report labels, assessment instructions | ReportView, TeacherDashboard, rubric.ts, supportStatus.ts | Reviewed; STEP 01 wording not changed |
| AL | Accessibility labels | AccessibilityPanel, aria labels | Reviewed, no change |
| AM | Audio transcripts | useAudio captions | "Transcript: …" shows the spoken text verbatim |
| AN | Error messages | ErrorBoundary, ResetOffered, persist | Grammar audit §6 |
| AO | Dynamically generated sentences | personalise.ts, transfer.ts talkCard | 24 + 26,208 combinations enumerated |

## 3. Missing content (identified, not invented)

- No recorded British audio files (only Web Speech fallback).
- No Thai translation for the talk-card *lines* (only goals are in Thai) — by design (learners read English lines on
  request).
- No clarification-request turn (cd3 gap, see CEFR alignment).
- No dictionary-verified IPA (pending).

## 4. Per-entry fields

For the learning-content entries that matter for assessment (cards, clozes, build tasks, turns, generated
sentences, Can-do), the per-entry fields required by §6 (ID, English, Thai, file, location, stage, function, target
vocabulary, level, issue, correction, reason, status, validation) are in the change log and the machine-readable
exports (`content-export.json`, `clozes.csv`, `build-tasks.csv`, `turns.csv`, `examples-30.csv`,
`vocabulary-master.csv`, `can-do.csv`). UI chrome strings are listed in `content-inventory.csv` with category,
stage and status; issue fields are filled only where an issue was found.
