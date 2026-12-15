# Privacy and data inventory (spec §17)

State at Phase 07 (build 0.7.0). **Everything listed here stays on the learner's device.** The app has no server, no account and no analytics service; nothing is uploaded.
No audio is recorded in this build. There is no public matchmaking, stranger discovery, public chat, public profile or location. Pairing is a private code between two people at the same device (`Trusted Friend/Partner`).

Storage: browser `localStorage` on the device, keys `sanor-word2world:state` (progress), `sanor-word2world:events` (evidence log, max 3,000, oldest dropped) and, only after unreadable data was found, `sanor-word2world:state-backup`.
**Deletion for every row:** pause menu → "Erase my data on this device" removes all three keys. Clearing the browser's site data or uninstalling the app does the same.

| Field | Purpose | Storage | Retention | Deletion |
|---|---|---|---|---|
| `learner.learnerId` | Random pseudonymous ID (UUID) that links progress and evidence. Not derived from the person | state | Until erased | Erase my data |
| `learner.displayName` (optional nickname, ≤ 30 chars) | Greeting on screen | state | Until erased | Erase my data, or edit the learner card |
| `learner.languageLevel` | Choose A1/A2 support | state | Until erased | Erase my data |
| `learner.classCode`, `studentNumber` | Defined for the teacher report (Phase 08). **Not asked for in this build** | state (empty) | — | — |
| `session` (sessionId, map, versions, start time, device category phone/tablet/desktop) | Group evidence by session; know which build produced it | state | Until erased | Erase my data |
| `cycle`, `rewards` (XP, stars) | Progress and motivation. Not assessment | state | Until erased | Erase my data |
| `settings` (motion, contrast, text size, sound) | Accessibility | state | Until erased | Erase my data |
| `encounter`, `vocabulary` | Prior-knowledge predictions and word exposure per word (ids, true/false, counts, times) | state | Until erased | Erase my data |
| `retrieve`, `build`, `responses` | Practice attempts (option ids, normalised single English words or `other`, correct/hint/time). Max 600 responses | state | Until erased (oldest responses dropped after 600) | Erase my data |
| `personalise.choices.cardName` (optional, ≤ 20 letters) | Name printed on the learner's own Customer card | state only. **Never in events** (events record `provided: true/false`) | Until erased | Erase my data, or clear the field |
| `personalise.choices.foodNote` (optional, ≤ 40 chars, letters/numbers/simple punctuation) | Personal note on the Customer card | state only. **Never in events** | Until erased | Erase my data, or clear the field |
| `personalise.choices` (plan-B meal, drink, spice preference, budget) | Build the learner's private Customer card | state; events record only the menu id or number chosen | Until erased | Erase my data |
| `pair.room.roomId`, `hostParticipantId`, `guestParticipantId` | Random UUIDs for the local room and its two seats | state | Until erased; room expires after 2 h and is closed when the mission ends | Erase my data |
| `pair.room.visibleCode` (6 characters) | Shown to Player 1 to say aloud, then hidden. Not a secret on its own: joining also needs the device and is locked for 30 s after 5 wrong tries | state. **Never in events** | Room expires after 2 h; closed at mission end | Erase my data |
| Secret room token (128 bits) | Proof that a join belongs to this room | **Not stored.** Only its SHA-256 hash (`internalTokenHash`) is kept | Hash: as the room | Erase my data |
| `pair.mission` (rounds, cards, turn records: hint level, spoken time, listener picks as option ids/numbers, selection, result) | Run and resume the pass-and-play mission | state | Until erased | Erase my data |
| `transfer` (partner **type** only, chosen place/food/drink/budget/sold-out ids, plan time, evidence: functions ticked, partner confirmed) | Run and resume the Transfer challenge | state; events record the same ids and counts. **No partner name or contact is asked** | Until erased | Erase my data |
| `reflections` (Can-do levels, partner type, changed detail keys, time) | Learner's self-assessment; stored apart from XP and score | state; events record the levels and `commentProvided` | Until erased (max 20) | Erase my data |
| `reflections[].learnerComment` (optional, ≤ 120 chars, letters/numbers/simple punctuation) | The learner's own note on the reflection | state only. **Never in events** | Until erased | Erase my data |
| `review` (per word: step, due day, review results; current session) | Spaced review queue | state | Until erased | Erase my data |
| Evidence events (spec §14) | Learning evidence for the future teacher report | events key. Payload values are ids, codes, numbers and true/false only, enforced by `payloadSchema` (string values must match `[A-Za-z0-9_.:-]`, ≤ 64) | Until erased; oldest dropped after 3,000 | Erase my data |
| `state-backup` | Copy of unreadable data so the learner can download it before a reset | backup key, only if a reset was needed | Until erased or the next reset | Erase my data |

## What is never collected

Real names (the nickname and card name are optional and may be invented), contact details, photos, voice or audio, location, contacts, device identifiers, advertising IDs, free text inside evidence events, the raw room token.

## Tests that guard this

- Unit `evidence.test.ts`: payload schema rejects free text, spaces, names.
- Unit `missionFlow.test.ts`: personalise and pairing events contain no card name, note, code, token or hash; the room is closed after the mission.
- Unit `pairRoom.test.ts`: only the token hash is stored; wrong-code lock; expiry.
- E2E `interact.spec.ts`: card name and note absent from the event log; code absent from events and from the page after hiding; private cards unmounted after hiding and when the app goes to the background; no history entries.
