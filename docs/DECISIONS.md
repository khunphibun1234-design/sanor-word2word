# Project owner decision record

## Approved at APPROVAL GATE 01 (2026-12-15)

| ID | Decision | Approved |
|---|---|---|
| D1 | Standalone project with the Master Prompt stack; port ideas, not code, from SANOR-Quest | Yes |
| D2 | Private GitHub repository `sanor-word2world`; push at approval gates | Yes |
| D3 | Pass-and-play mechanic "Speak, then the listener confirms" (gap analysis §5.3) | Yes |
| D4 | Teacher dashboard MVP: same device + import of learner export files | Yes |
| D5 | Web Speech en-GB audio as prototype, with an audio manifest for recorded MP3s | Yes |
| D6 | Typographic logo + procedural 3D (no external artwork) for now | Default applied; not separately confirmed |
| D7 | Real-time backend deferred to Phase 09 | Default applied; not separately confirmed |

## Implementation defaults (accepted at Gate 01, used from the phase noted)

| Setting | Value | Phase |
|---|---|---|
| Notice exposure dwell | 5 s on the example sentence, or audio played | 04 |
| Recording maximum | 60 s | 08 |
| Pair code alphabet | excludes 0/O, 1/I/L | 06 |
| Retrieval set | 15 items (10 + 5 delayed revisits) | 05 |
| XP for correct after hint/retry | 50 % of full XP | 05 |

## Decisions made in Phase 02 (documented, low impact)

| Decision | Reason |
|---|---|
| No URL router; only `#teacher` is honoured | Spec §15.4: a URL must never unlock a stage. |
| Nickname optional, max 30 chars, control characters stripped, never in URLs | Spec §13, §17 data minimisation. |
| XP and stars shown in the stage-rail row instead of the top bar | On 320–375 px phones the top bar could not hold brand, map title, XP and three buttons without truncation. They remain always visible. |
| "MAP 01" label hidden visually below 420 px width (still read by screen readers) | Keeps "School Canteen" fully readable on small phones. |
| Headings receive focus on screen change but show no focus ring; all controls keep a visible ring | Screen-reader context without a confusing outline on non-interactive text. |
| Font: Lexend (Latin) + Noto Sans Thai, self-hosted | Offline support; Lexend was designed for reading proficiency. |
