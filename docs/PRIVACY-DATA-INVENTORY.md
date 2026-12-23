# Privacy and data inventory (spec §17)

State at Phase 10 (build 0.10.0; unchanged since Phase 09 except that the game is now hosted on GitHub Pages). **Everything listed here stays on the device where it was made, except the two-phone room data in the server section below**, which is sent only when learners choose to play on two phones. The app has no account and no analytics service; nothing else is uploaded. A report file leaves the device only when the learner saves it and hands it to the teacher themselves.
Audio is recorded only if the learner chooses the optional recording and says Yes to the consent box; recordings stay on the device and are never uploaded. There is no public matchmaking, stranger discovery, public chat, public profile or location. Pairing is a private code (or QR link) between two people who are together (`Trusted Friend/Partner`), on one phone or on two phones.

Storage: browser `localStorage` on the device, keys `sanor-word2world:state` (progress), `sanor-word2world:events` (evidence log, max 3,000, oldest dropped) and, only after unreadable data was found, `sanor-word2world:state-backup`.
Recordings: IndexedDB database `sanor-word2world-audio` (store `recordings`). Teacher data: `localStorage` key `sanor-word2world:teacher` (and `-backup` only after unreadable teacher data was found).
**Deletion for every learner row:** pause menu → "Erase my data on this device" removes all three keys **and every recording**. Clearing the browser's site data or uninstalling the app does the same.

| Field | Purpose | Storage | Retention | Deletion |
|---|---|---|---|---|
| `learner.learnerId` | Random pseudonymous ID (UUID) that links progress and evidence. Not derived from the person | state | Until erased | Erase my data |
| `learner.displayName` (optional nickname, ≤ 30 chars) | Greeting on screen | state | Until erased | Erase my data, or edit the learner card |
| `learner.languageLevel` | Choose A1/A2 support | state | Until erased | Erase my data |
| `learner.classCode`, `studentNumber` | Defined in the spec. **Not asked for from learners**: the teacher types a class code in the dashboard instead (row below) | state (empty) | — | — |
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
| `speaking.recordingConsent`, `consentAt` | Whether the learner said Yes or No to the optional recording | state; event `recording_consent_changed` (`choice`, `recordingsDeleted`) | Until erased | Erase my data; "Stop recording and delete my recording" sets it to refused |
| `speaking.evidence[]` (mode, consent status, duration, peer-check ids, self-confirmed, time, `local:<id>` reference, deleted time) | Speaking evidence for the teacher; **not a score** | state (max 10); events record mode, counts and true/false only | Until erased | Delete button per item; Erase my data |
| **Speaking recording** (audio, ≤ 60 s, browser format WebM/MP4) | Lets the teacher listen on the learner's device | IndexedDB on this device only. **Never uploaded, never in events, never in the report file** | Until deleted, re-recorded (old one deleted), consent withdrawn or erased | Delete (with confirmation); record again; "Stop recording and delete my recording"; Erase my data |
| `speaking.showNameToTeacher` | The learner's choice to put their nickname in the report file | state | Until erased | Untick; Erase my data |
| **Learner report file** (`word2word-<8 chars of id>-<date>.json`; files from before 0.12.0 are named `word2world-…` and still import) | Progress for the teacher: numbers, ids, yes/no; nickname only if ticked. **No free text, no audio, no card name, no note, no comment** | Downloaded by the learner; then wherever they put it | Controlled by the learner and teacher | Delete the file; the teacher can remove the learner from the dashboard |
| Teacher store: imported reports, `classCode` (typed by the teacher), source, update time | The teacher's class roster | `sanor-word2world:teacher` on the teacher's device (max 200 learners) | Until the teacher removes the learner or erases | Remove learner; "Erase teacher data" |
| Teacher store: rubric scores (first, latest), basis, assessor id `T-XXXXXX` (random), time, assessment note | Formal speaking assessment by the teacher | teacher key only. **Never in learner state or events** | Until removed or erased | Remove learner; Erase teacher data |
| Teacher note (≤ 300 chars, letters/numbers/simple punctuation) | The teacher's own note | teacher key only | Until changed or erased | Clear the note; Erase teacher data |
| Recording approval (`sanor-word2world:recording-approval`: approval time, random assessor id) | The teacher's statement that the school allows recording on this device (Gate 08, option C). Without it, recording is off | own key on the device | Until the teacher switches it off or erases teacher data (the learner's erase keeps it) | Teacher Dashboard switch; Erase teacher data |
| Teacher PIN | Keeps learners out of the scores on a shared device | **Not stored.** Only a random salt and SHA-256 hash; failed-try count and lock time | Until erased | Erase teacher data |
| CSV / printed class list | The teacher's own export | Downloaded/printed by the teacher; nicknames only if the learner allowed it **and** the teacher ticks "include nicknames" | Controlled by the teacher | — |
| STEP 01 additions (0.13.0): report version 2 fields and 14 CSV columns (unaided counts, before/after model, own vs partner mission hints, talk card shown, one/two devices, learner player, evidence origin); state `evidenceAudit` | Separate independent from assisted evidence and the learner's from the partner's | Same places as the report / CSV / state above | Same | Same |

STEP 01.2 added `pair.historyRetired` (counts and two true/false role flags only) and CSV columns with counts, percentages and a consistency note; no new personal data. "Erase my data" removes it.

STEP 01.1 added `pair.history` (≤ 20 mission attempt summaries: ids, codes, counts, timestamps), `historyCoverage`, report `missions`, CSV `support_status`, `support_rule`, `mission_attempts`, `mission_attempts_completed`, `mission_history_coverage`, and the event `mission_attempt_archived` (codes and counts). "Erase my data" removes the history with the rest of the state.

STEP 01 added **numbers, codes and true/false only**: no name, free text, audio or token. Event payloads gained `player`, `evidenceOwner`, `learnerPlayer`, `learnerRole` (codes).

## Two-phone pairing: data on the server (Phase 09)

Supabase project `sanor-word2world`, region **Singapore (ap-southeast-1)**. Sent only when the learners choose "two phones". No name, nickname, card name, food note, comment, audio, IP address or location is stored by the app.

| Field | Purpose | Storage | Retention | Deletion |
|---|---|---|---|---|
| Anonymous user (random uid, created time) | Lets the server know which phone is which player | Supabase Auth (anonymous, no email or phone) | Deleted by housekeeping after 24 h when not in a live room | Automatic; "Erase my data" also removes the phone's session (`sanor-word2world:pair-auth`) |
| `pair_rooms`: room id, code hash, token hash, host uid, guest uid, status, closed reason, mission (rounds, menu ids, prices, turn records with listener picks as option ids/numbers, result), ready flags, version, times | Run the shared mission on the server | Postgres, RLS on and no access for apps | Closed rooms deleted after 1 h; any room after 24 h | Automatic; "Leave" closes the room at once |
| `pair_views`: one row per player with that player's view (partner's Customer card replaced by a hidden card) | Push updates to each phone | Postgres + Realtime; RLS: a phone can read only its own row | Deleted with the room | Automatic |
| `pair_join_failures`: uid, time | Rate limit wrong codes | Postgres, no app access | 1 day | Automatic |
| Supabase platform logs (request metadata such as IP and time) | Run and secure the service | Supabase, not read by the app | Supabase's log retention (free plan: short) | Supabase |
| On the phone: `pair.link` (room id, player slot, status, version, expiry, ready flags) | Resume after a reload | state | Until erased or "Start again" | Erase my data |
| On the phone: code and QR link of the host | Show to the partner | **Memory only**, never stored; cleared once paired | Until paired or reload | Automatic |

## What is never collected

Real names (the nickname and card name are optional and may be invented), contact details, photos, voice or audio, location, contacts, device identifiers, advertising IDs, free text inside evidence events, the raw room token, the teacher PIN in clear. Voice is recorded **only** with the learner's explicit Yes and stays on the device.

School procedure (spec §17): the app cannot check whether a school or guardian has allowed recording. Since Gate 08 (option C) recording is **off** on a device until the teacher, behind the PIN, confirms that the school / guardian procedure allows it; each learner then still chooses Yes or No. The two other ways (teacher observation, partner checklist) always work without recording.

## Tests that guard this

- Unit `evidence.test.ts`: payload schema rejects free text, spaces, names.
- Unit `missionFlow.test.ts`: personalise and pairing events contain no card name, note, code, token or hash; the room is closed after the mission.
- Unit `pairRoom.test.ts`: only the token hash is stored; wrong-code lock; expiry.
- E2E `interact.spec.ts`: card name and note absent from the event log; code absent from events and from the page after hiding; private cards unmounted after hiding and when the app goes to the background; no history entries.
- Unit `assessment.test.ts` / `speakingFlow.test.ts`: refusing permission deletes every recording; re-recording replaces (and deletes) the old audio; erase my data clears the audio store; the export file has no free text, no audio and no nickname unless the learner allows it.
- Unit `dashboard.test.ts`: invalid report files are refused without importing any part; no names in the CSV unless asked; CSV formula guard; only a salted PIN hash is stored.
- E2E `speaking.spec.ts`: no network request during recording, saving and playback; export file has no free text; withdrawing consent empties IndexedDB.
- E2E `teacher.spec.ts`: PIN absent from storage; unlocking not remembered after reload.
- Unit `realtime.test.ts` / `pairFlow.test.ts`: only hashes of code and token are stored on the server; every view a phone receives hides the partner's card; card name and note never reach the server or the partner's phone; the code and token are never stored on either phone.
- E2E `tests/e2e-pair/pair.spec.ts` (two browser contexts): the guest page never contains the host's card name or note; neither phone stores the code; the join link leaves the address bar at once.
- Database check (2026-12-16, in a rolled-back transaction on the real project): each signed-in player reads only its own `pair_views` row; an anonymous (signed-out) request reads none; apps have no privileges on `pair_rooms` and `pair_join_failures`.

## Hosting (added in Phase 10)

- The game files are served by **GitHub Pages**. As with any website, the host receives standard request data (IP address, browser user agent, time) in its own logs, under GitHub's privacy statement. The app sends nothing else to GitHub: no learner ID, name, progress or events.
- The app contains **no analytics, advertising or tracking scripts**. In one-phone play it makes no network requests outside its own site (checked in `tests/e2e/journey.spec.ts`: the whole Map 01 journey makes zero requests to other hosts).
- The Supabase publishable key in the build is public by design (it only allows what RLS and the Edge Function permit). No secret key is in the repository or the build (Phase 10 scan of the production bundle and the git history).
