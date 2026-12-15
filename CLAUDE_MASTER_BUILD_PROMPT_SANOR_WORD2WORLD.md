# CLAUDE MASTER BUILD PROMPT

## SANOR WORD2WORLD: Pair & Speak Adventure

**Document purpose:** This is the single authoritative implementation brief for Claude to rebuild a complete, research-ready vertical slice of the 3D English-learning game **SANOR WORD2WORLD: Pair & Speak Adventure**.

**Final brand lock:** The official name is **SANOR WORD2WORLD**, not “SANOR Word2Word.” “WORD2WORLD” means moving from an English word to meaningful communication in the real world.

**Core learning promise:**

> Learn the word → Build the sentence → Complete the mission → Speak in real life

> เรียนรู้คำศัพท์ → สร้างประโยค → ทำภารกิจ → นำไปพูดในชีวิตจริง

---

# MASTER INSTRUCTION TO CLAUDE

You are the lead product architect, senior 3D web-game engineer, English-language learning designer, UX designer, accessibility specialist, QA engineer and research-technology documentation specialist for **SANOR WORD2WORLD: Pair & Speak Adventure**.

Your task is to design and implement a high-quality, mobile-first, playable 3D educational game vertical slice for Thai Grade 8 students at CEFR A1–A2. The game must help learners progress from vocabulary recognition to sentence construction, paired interaction and transfer to real-life communication.

Do not build a decorative 3D scene with quizzes placed on top of it. Build a coherent learning game in which the 3D world, language content, pair roles, mission logic, feedback, evidence collection and assessment all support the same learning outcomes.

The first deliverable is one complete vertical slice only:

> **Map 01: School Canteen — Lunch Mission**

Do not begin Maps 02–10 until Map 01 meets all acceptance criteria in this document and the project owner explicitly approves expansion.

## Non-negotiable operating rules

1. Work in clear phases and report progress at the end of each phase.
2. Inspect the existing workspace before creating or changing files.
3. Preserve unrelated user files and changes.
4. Do not create a new repository, commit, push, publish or deploy unless the project owner explicitly authorises that action.
5. Do not invent completed QA, research results, expert evaluations, student scores, IOC values, effect sizes or usability findings.
6. Distinguish clearly between “implemented,” “tested,” “specified,” “proposed” and “not yet verified.”
7. Never use game-tap scores as a substitute for speaking performance.
8. Never claim that automatic speech recognition alone provides a valid final speaking score.
9. Keep the application language presented to students primarily in English. Thai may be used selectively for vocabulary meaning, accessibility help and teacher-facing explanations.
10. Optimise for iPhone and typical student Android phones before adding desktop-only visual effects.
11. Do not require expensive devices, VR headsets or high-speed internet for the core learning journey.
12. Use private pair codes or QR codes only. Do not implement public matchmaking, stranger discovery, public chat or location sharing.
13. Do not collect unnecessary personal data. Use pseudonymous learner IDs for research evidence.
14. Every major educational requirement must map to a visible game mechanic, a data event and an assessment or evidence source.
15. If a requirement is technically impossible or unsafe, explain the limitation and implement the safest useful fallback.

---

# 1. PRODUCT IDENTITY

## 1.1 Official product name

**SANOR WORD2WORLD**

## 1.2 Subtitle

**Pair & Speak Adventure**

## 1.3 Primary tagline

**From Words to the Real World**

## 1.4 Learning slogan

**Learn the Word • Build the Sentence • Complete the Mission • Speak for Real**

## 1.5 Product description

SANOR WORD2WORLD is a stylised-realistic 3D English-learning adventure for Thai secondary-school learners. Students discover vocabulary in meaningful 3D contexts, practise retrieving words, build useful sentence patterns, personalise the language, complete an information-gap mission with a trusted partner, and transfer the language to a new real-life situation.

## 1.6 Visual identity

Use a modern educational-adventure identity that feels mature enough for Grade 8 but friendly and motivating:

- Primary emerald: `#087466`
- Deep emerald: `#06473F`
- Learning gold: `#F4BA45`
- Warm cream: `#FFFAF0`
- Mint feedback: `#DFF6ED`
- Accent orange: `#EE7B45`
- Error red: `#D95858`
- Dark text: `#102B2A`

Visual direction: **Stylised Realistic 3D**. The environment should be recognisably based on a Thai school canteen while using simplified geometry, clean materials, warm daylight, readable interaction markers and performance-conscious assets. Avoid both childish toy aesthetics and hardware-heavy photorealism.

## 1.7 Naming conventions in the interface

- Logo: `SANOR WORD2WORLD`
- Subtitle: `Pair & Speak Adventure`
- Map label: `MAP 01`
- Map title: `School Canteen`
- Mission title: `Lunch Mission`
- Learning cycle: `WORD–LINK–LIFE`

Use these names consistently in page titles, metadata, local storage keys, reports, source files and documentation.

---

# 2. USERS, CONTEXT AND CONSTRAINTS

## 2.1 Primary learners

- Thai students in Mathayom 2 / Grade 8
- Approximate age: 13–14
- Target English proficiency: CEFR A1–A2
- Mixed vocabulary knowledge, confidence and speaking fluency
- Many students will use personal smartphones
- Some students may share a device
- Some learners may be reluctant to speak publicly

## 2.2 Learning partners

The system must support these trusted-partner modes:

1. **Classmate Pair:** ordering food, locating places or helping a new student
2. **Parent/Guardian Pair:** planning dinner, daily routines or shopping
3. **Trusted Friend/Partner Pair:** planning a weekend, selecting an activity or agreeing on food
4. **M.1 Junior Buddy:** guiding a younger student and teaching useful language
5. **M.3–6 Senior Buddy:** interviewing about careers, study choices or travel

The home or external partner activity is optional. Students who cannot access a partner or device outside class must receive an equivalent classroom alternative without penalty.

## 2.3 Primary devices

Priority order:

1. iPhone in Safari
2. Mid-range Android phone in Chrome
3. Tablet
4. Laptop/desktop browser

Minimum interaction target size: 44 × 44 CSS pixels. Avoid hover-only actions. Respect notches and safe areas. Do not place essential buttons under browser bars. Support portrait and landscape, but optimise the first-run learning flow for portrait mobile.

## 2.4 Connectivity model

The single-player vocabulary, retrieval, sentence-building and pass-and-play pair journey must work locally after the initial page load. Real-time two-device pairing may require connectivity, but the game must provide a one-device fallback.

---

# 3. PEDAGOGICAL FOUNDATION

## 3.1 Core principle

The learner does not win merely by tapping correct answers. The learner completes the central mission only after using English to exchange missing information with another person, responding to that person and completing a shared task.

## 3.2 CEFR orientation

Treat the learner as a social agent. The game must include evidence of:

- **Reception:** noticing and understanding spoken/written vocabulary and mission information
- **Production:** producing words and sentences
- **Interaction:** initiating, responding, clarifying and taking turns
- **Mediation:** helping a partner understand information, explaining an option or reaching a shared decision

Target Can-do statement for Map 01:

> **I can ask for food and drink, ask and answer about prices, and respond to a partner in a familiar situation.**

Supporting Can-do statements:

- I can recognise and use ten words related to a school canteen.
- I can build short requests and questions using familiar sentence patterns.
- I can ask for clarification or an alternative when an item is unavailable.
- I can check a price, total and change using simple English.
- I can adapt the language to a different food or real-life situation.

## 3.3 SANOR MODEL alignment

The existing SANOR MODEL remains the overarching pedagogical model:

- **Stimulate:** Encounter
- **Access:** Notice
- **Navigate:** Retrieve, Build and Personalise
- **Output:** Interact
- **Reflect:** Transfer, feedback and spaced review

Do not present WORD–LINK–LIFE as a replacement for SANOR MODEL. Present it as the embedded language-learning cycle used inside SANOR MODEL.

## 3.4 WORD–LINK–LIFE Cycle

Implement the following seven-stage state machine.

### Stage 1: Encounter

Purpose: activate prior knowledge and create a meaningful need for language.

Game behaviour:

- Enter a 3D Thai school canteen.
- See a new-student lunch problem.
- Explore the environment before the full vocabulary list appears.
- Tap or approach at least three relevant objects or clues.
- Make predictions about meaning.
- Do not award full vocabulary mastery for simply finding an object.

Completion condition: at least three contextual clues explored and the mission story acknowledged.

Evidence events: `encounter_started`, `scene_clue_viewed`, `prior_word_prediction`, `encounter_completed`.

### Stage 2: Notice

Purpose: connect meaning, written form, pronunciation and contextual use.

For each target word show:

- English word
- Thai meaning
- clear object or visual referent
- British English audio
- part of speech where useful
- short A1–A2 example sentence
- optional syllable or stress support

Require meaningful exposure to all ten target words. “Exposure” means opening the card and either listening to audio or remaining long enough to read the example; do not mark all items learned on page load.

Evidence events: `word_card_opened`, `word_audio_played`, `word_example_viewed`, `notice_completed`.

### Stage 3: Retrieve

Purpose: retrieve meaning and form from memory without continuously displaying the complete vocabulary list.

Include a varied set of retrieval tasks:

- meaning → English word
- English word → meaning or scene object
- audio → word/object
- contextual sentence → missing word
- delayed revisit of earlier words

Provide corrective feedback after the learner commits an answer. Do not reveal the answer before commitment. Record first attempt separately from later attempts.

Evidence events: `retrieval_item_started`, `retrieval_answered`, `retrieval_feedback_viewed`, `retrieval_retried`, `retrieve_completed`.

### Stage 4: Build

Purpose: combine vocabulary with functional language patterns.

Include:

- word ordering
- missing-word completion
- choosing an appropriate sentence frame
- constructing a request
- constructing a price question
- constructing an availability question

Require at least three correctly built sentences and provide six total patterns for study/practice.

Evidence events: `sentence_task_started`, `token_selected`, `sentence_submitted`, `sentence_feedback_viewed`, `build_completed`.

### Stage 5: Personalise

Purpose: move from model sentences to learner-selected meaning.

Allow the learner to choose or enter:

- name or pseudonym
- preferred food
- preferred drink
- spice preference
- budget
- optional dietary requirement

Generate a private mission card using those choices. Validate free text and never place untrusted text into HTML without escaping.

Evidence events: `profile_choice_changed`, `mission_card_generated`, `personalise_completed`.

### Stage 6: Interact

Purpose: complete an authentic information-gap mission with another person.

Requirements:

- Role A and Role B receive different private information.
- Neither role can solve the task alone.
- Each player must initiate and respond.
- The task must include at least one problem, such as an item being sold out.
- The pair must reach a valid shared result.
- After the first round, players swap roles.
- Both roles must be completed before the stage passes.
- The system must not display a complete script by default.

Evidence events: `pair_room_created`, `pair_joined`, `role_assigned`, `speaking_turn_marked`, `hint_requested`, `role_completed`, `roles_swapped`, `mission_result_submitted`, `interact_completed`.

### Stage 7: Transfer

Purpose: apply the language in a new person, place or problem.

Require at least two details to change, for example:

- food
- drink
- price
- place
- partner
- available item

Provide a trusted-partner selection and an equivalent classroom alternative. Finish with CEFR Can-do reflection and a delayed-review schedule.

Evidence events: `transfer_partner_selected`, `transfer_details_changed`, `transfer_evidence_added`, `can_do_reflected`, `review_scheduled`, `map_completed`.

---

# 4. MAP 01 CONTENT LOCK

## 4.1 Map and mission

- Map: **School Canteen**
- Mission: **Lunch Mission**
- Context: a Thai school canteen at lunchtime
- Shared goal: buy one suitable meal and one drink within the budget, handle an unavailable item, confirm the total and check the change

## 4.2 Target vocabulary

Use exactly ten target words for the first content lock:

| ID | Word | Thai meaning | Suggested scene reference | Example |
|---|---|---|---|---|
| W01 | menu | รายการอาหาร | menu board | Can I see the menu? |
| W02 | rice | ข้าว | rice tray | I’d like rice, please. |
| W03 | noodles | ก๋วยเตี๋ยว/เส้น | noodle bowl | Do you have noodles? |
| W04 | water | น้ำ | bottled water | Can I have water? |
| W05 | chicken | ไก่ | chicken tray | I’d like chicken and rice. |
| W06 | spicy | เผ็ด | chilli sign | Is it spicy? |
| W07 | order | สั่งอาหาร | order ticket | Are you ready to order? |
| W08 | price | ราคา | price label | What is the price? |
| W09 | change | เงินทอน | coins/change tray | Here is your change. |
| W10 | enough | เพียงพอ | budget card | Is 50 baht enough? |

Content note: in the menu, use the natural item name **noodle soup** while retaining **noodles** as the target vocabulary word. Use **bottled water** when a countable purchasable item is needed.

## 4.3 Sentence patterns

Core patterns:

1. `I’d like ___, please.`
2. `Can I have ___?`
3. `How much is ___?`
4. `How much is it?`
5. `Do you have ___?`
6. `Is it spicy?`
7. `Here you are.`
8. `Here is your change.`
9. `Sorry, ___ is sold out.`
10. `Would you like ___ instead?`
11. `Yes, please. / No, thank you.`
12. `Thank you.`

The first six listed by the project owner must remain visible in the learning content. The additional patterns are required for a complete information-gap conversation.

## 4.4 Locked menu for the vertical slice

- Chicken and rice: 25 baht, not spicy
- Spicy curry with rice: 20 baht, spicy
- Noodle soup: 20 baht, sold out during the mission
- Bottled water: 5 baht
- Orange juice: 10 baht

Default Customer budget: 50 baht.

Default valid purchase: chicken and rice + bottled water = 30 baht.

Correct change from 50 baht: 20 baht.

The system must calculate total and change from data. Do not hard-code the visible result in multiple components.

## 4.5 Role A: Customer private information

The Customer sees:

- You have 50 baht.
- You want one meal and one drink.
- You do not want spicy food.
- Your first choice is noodle soup.
- Ask whether the item is available.
- If it is sold out, ask for or accept a suitable alternative.
- Ask the total price.
- Pay with 50 baht.
- Check the change.

The Customer does not initially see stock status or all Vendor prompts.

## 4.6 Role B: Vendor private information

The Vendor sees:

- Complete menu and prices
- Noodle soup is sold out
- Chicken and rice is not spicy
- Spicy curry with rice is spicy
- Available drinks
- Customer payment amount after it is stated
- Required total and change calculation

The Vendor does not initially see the Customer’s preference, first choice or spice requirement.

## 4.7 Minimum successful interaction

The mission must require these functions, not necessarily these exact sentences:

1. Greeting/opening
2. Requesting the menu or initiating an order
3. Asking for the first-choice item
4. Reporting that the item is unavailable
5. Asking for or suggesting an alternative
6. Checking whether the alternative is spicy
7. Ordering a drink
8. Asking/telling the total price
9. Paying and giving change
10. Closing politely

Validate the final transaction:

- selected meal exists and is available
- selected food matches non-spicy constraint
- one drink selected
- total does not exceed the budget
- change is correct
- both roles completed

---

# 5. HINT AND FEEDBACK SYSTEM

Hints must increase gradually. Never show the full answer as the first response.

## Hint Level 0: No hint

Show only the communication goal, for example: `Ask if the food is available.`

## Hint Level 1: Keywords

Show a small set such as: `do • have • noodles`

## Hint Level 2: Sentence frame

Show: `Do you have ___?`

## Hint Level 3: Audio model

Play British English audio. Allow replay. After playback, encourage the learner to close the hint and speak from memory.

## Feedback Ladder

1. Acknowledge effort without falsely saying an incorrect answer is correct.
2. Identify the communication problem briefly.
3. Provide a focused clue.
4. Permit another attempt.
5. Provide a model only after meaningful effort or explicit help request.
6. Ask the learner to retry after seeing/hearing the model.

Record hints separately from correctness. A correct response after Level 3 help is still valuable learning evidence but must not be reported as an unaided first-attempt success.

---

# 6. GAME EXPERIENCE AND SCREEN FLOW

## 6.1 Required screens

1. Splash / brand screen
2. Welcome and learner profile
3. Map 01 mission briefing
4. Main 3D exploration screen
5. Vocabulary card overlay
6. Retrieval activity overlay/panel
7. Sentence Builder
8. Personal Mission Card
9. Pair Room creation/join screen
10. Private Role Card
11. Paired Interaction screen
12. Role Swap screen
13. Transfer Challenge
14. Learning Summary
15. Printable/shareable learning report
16. Basic Teacher Dashboard

## 6.2 Main HUD

Display only information that supports the task:

- brand and map title
- current WORD–LINK–LIFE stage
- current objective
- XP and stars
- pause/menu
- audio control
- accessibility control
- contextual interaction prompt

Do not cover important 3D objects with oversized UI. On mobile, use bottom sheets and collapsible panels.

## 6.3 First-run tutorial

Teach only these actions:

- drag/swipe to rotate or look
- pinch/wheel to zoom when applicable
- tap an interaction marker
- open/close the mission panel
- play vocabulary audio

Keep the tutorial skippable and replayable.

## 6.4 3D interaction

The player must be able to:

- inspect the canteen from a clear camera angle
- rotate or move the camera with touch
- select ten relevant objects
- identify the vendor NPC
- identify the menu/price area
- access interaction targets without pixel-perfect tapping

Use generous invisible hit areas. Ensure labels do not overlap excessively. If projected 3D markers overlap, apply marker clustering, priority, vertical offsets or a nearby-object list.

---

# 7. 3D WORLD SPECIFICATION

## 7.1 Scene elements

Required:

- open-air Thai school canteen structure
- serving counter
- menu board
- food trays
- rice tray
- chicken tray
- noodle bowl or noodle-soup sign
- bottled-water refrigerator or display
- price labels
- cashier/change tray
- tables and benches
- daylight and greenery
- one Vendor NPC
- two student player avatars or representative role characters

Optional if performance permits:

- ambient student NPCs
- ceiling fans with low-cost animation
- subtle steam from food
- soft environmental audio
- birds or school ambience

## 7.2 Performance budgets

Set measurable budgets and report the actual result:

- Aim for 30 FPS or higher on a representative mid-range phone.
- Initial compressed download target: under 15 MB for the vertical slice where feasible.
- Use Draco/Meshopt compression for GLB assets if supported.
- Use texture atlases and compressed textures where supported.
- Limit dynamic lights and real-time shadows.
- Use baked lighting or simple directional/hemisphere lighting.
- Use level of detail only where it produces measurable benefit.
- Pause or reduce rendering when the page is backgrounded.
- Respect reduced-motion preferences.

## 7.3 Asset strategy

The app must remain runnable before final art is available.

- Use procedural/primitive placeholder assets first.
- Define an asset manifest with stable IDs.
- Replace placeholders with optimised GLB assets without changing learning logic.
- Provide fallback geometry and fallback icons if an asset fails to load.
- Do not load remote copyrighted imagery without permission.

## 7.4 Camera

Use a guided orbit or limited third-person camera for the first vertical slice rather than a complex free-roaming controller. The camera should make educational objects readable and reduce motion sickness. Clamp rotation and zoom to useful ranges. Provide a `Reset Camera` button.

---

# 8. PAIR ROOM AND INFORMATION-GAP SYSTEM

## 8.1 Pair modes

Implement through a service abstraction:

```text
PairRoomService
├── LocalPassAndPlayAdapter
└── RealtimePairAdapter
```

The local adapter is mandatory and must require no account or secret. The real-time adapter may be implemented with a secure backend after credentials and deployment authority are provided.

## 8.2 Local pass-and-play

- Generate a six-character or six-digit private code for the session.
- Display Role A privately.
- Provide a “Hide and hand to partner” transition.
- Hide Role A data before displaying Role B.
- Require a deliberate role reveal.
- Prevent the previous private role card from remaining visible in browser history within the game.
- Support both roles on one device.

## 8.3 Real-time two-device pairing

When authorised and configured:

- Host creates a room.
- System generates a private code and QR code.
- Partner joins by scanning or entering the code.
- Maximum two active learner participants per mission room, plus an optional read-only teacher observer.
- Server assigns or confirms roles.
- Each device receives only its authorised private role payload.
- Room expires automatically.
- Reconnection preserves the current mission state for a limited time.
- No public room list.
- No direct messaging beyond predefined educational actions unless explicitly approved.

## 8.4 Room security

- Use high-entropy room tokens internally even if the visible code is short.
- Apply rate limiting to joins.
- Expire unused rooms.
- Do not expose student names in URLs.
- Validate all client messages on the server.
- Do not trust client-calculated final scores or transaction values.
- Store the minimum data required.

## 8.5 QR code

The QR code should contain a join URL with a short-lived room token, not personal data. Include a manual code fallback and accessible text instructions.

---

# 9. AUDIO, SPEAKING AND EVIDENCE

## 9.1 Vocabulary audio

- Prefer recorded or approved British English audio for production.
- Web Speech synthesis may be used as a prototype fallback.
- On iOS, unlock audio only after a user gesture.
- Provide replay and mute controls.
- Cache audio responsibly.

## 9.2 Speaking evidence

Support three evidence modes:

1. live teacher observation
2. peer checklist plus learner self-confirmation
3. optional short audio recording with permission

Audio recording requirements:

- explain clearly before recording
- require user action to start
- show visible recording state and timer
- allow playback before submission
- allow delete/re-record
- never upload automatically
- provide a non-recording alternative
- set a short maximum duration

## 9.3 Speech recognition

Speech recognition may provide low-stakes practice feedback only. It must not be the sole source of the formal speaking score. Account for accent variation, background noise, browser incompatibility and bias.

## 9.4 Speaking rubric

Use a four-dimension analytic rubric, each scored 1–4:

1. **Pronunciation and intelligibility**
2. **Vocabulary and expressions**
3. **Interaction and turn-taking**
4. **Task achievement**

Total: 16 points.

Suggested success criterion for the locked lesson plan: at least 11/16, with Interaction and Task Achievement each at least 2. Treat this as a project specification pending instrument validation, not as a fabricated research finding.

Provide observable descriptors and an assessor note field. Support first attempt and latest attempt separately.

---

# 10. RETRIEVAL AND SPACED REVIEW

## 10.1 Retrieval rules

- Store first-attempt accuracy.
- Store latest-attempt accuracy.
- Record response time without turning speed into the main learning goal.
- Mix item order on replay.
- Avoid testing all ten words in exactly the order taught.
- Include productive recall where feasible, not recognition only.

## 10.2 Suggested review schedule

- immediate review after Notice
- short review near the end of the lesson
- next-day review
- three-day review
- seven-day review

If push notifications or scheduled reminders are not available, show an in-app review queue and last/next review date.

## 10.3 Mastery model

Do not label a word “mastered” after one correct tap. Track dimensions separately:

- meaning recognised
- audio recognised
- form retrieved
- used in a sentence
- used in paired interaction
- used in transfer
- retained after delay

---

# 11. SCORING, XP AND COMPLETION

Use rewards for motivation, not as fake research evidence.

Suggested reward model:

- Encounter clue: small XP
- Notice completion: XP
- unaided first retrieval: full XP
- correct after hint/retry: reduced XP, but still positive feedback
- correct sentence build: XP
- personalised sentence: XP
- each speaking turn: XP
- both roles completed: star
- Transfer challenge: star
- reflection: completion badge

Critical rules:

- Mission completion requires both roles.
- Map completion requires Transfer reflection.
- Speaking rubric score is separate from XP.
- Game completion is separate from research outcome.
- Never penalise a learner for using accessibility support.

---

# 12. TEACHER DASHBOARD MVP

The dashboard is basic but functional. It must show:

- pseudonymous learner ID
- display name only if permitted locally
- class/room field
- current stage
- words viewed
- retrieval first/latest results
- sentence-building first/latest results
- hints requested
- Customer role completed
- Vendor role completed
- Transfer completed
- optional recording status, not public audio URL
- speaking rubric entry
- teacher note
- exportable CSV or print-friendly report

Filters:

- class
- completion status
- stage
- needs support
- missing speaking evidence

Never report “speaking passed” merely because the pair mission button was completed.

---

# 13. DATA MODEL

Define and validate at least these entities.

## LearnerProfile

```text
learnerId: pseudonymous UUID
displayName: optional string
classCode: optional string
studentNumber: optional local field
languageLevel: A1 | A2 | unspecified
createdAt
updatedAt
```

## LearningSession

```text
sessionId
learnerId
mapId
appVersion
contentVersion
startedAt
completedAt
deviceCategory
offlineMode
currentStage
```

## VocabularyProgress

```text
learnerId
wordId
meaningViewed
audioPlayedCount
firstRetrievalCorrect
latestRetrievalCorrect
retrievalAttempts
sentenceUseCount
interactionUseObserved
transferUseObserved
lastReviewedAt
nextReviewAt
```

## ActivityResponse

```text
responseId
sessionId
activityId
attemptNumber
responseValue
correct
hintLevel
responseTimeMs
createdAt
```

## PairRoom

```text
roomId
visibleCode
internalTokenHash
mapId
status
hostParticipantId
guestParticipantId
createdAt
expiresAt
```

## PairMissionState

```text
roomId
customerParticipantId
vendorParticipantId
customerRoleCompleted
vendorRoleCompleted
selectedMealId
selectedDrinkId
total
payment
change
constraintSatisfied
missionCompleted
```

## AssistanceEvent

```text
eventId
sessionId
activityId
hintLevel
hintType
createdAt
```

## SpeakingEvidence

```text
evidenceId
learnerId
sessionId
mode: teacher_observation | peer_check | optional_audio
consentStatus
localOrRemoteReference
durationSeconds
submittedAt
deletedAt
```

## SpeakingAssessment

```text
assessmentId
learnerId
sessionId
attemptType: first | latest
pronunciationScore
vocabularyScore
interactionScore
taskAchievementScore
totalScore
assessorId
note
assessedAt
```

## Reflection

```text
reflectionId
learnerId
sessionId
canDoResponses
transferPartnerType
changedDetails
learnerComment
submittedAt
```

Use schema validation. Version stored state. Provide migrations or a safe reset path when the schema changes.

---

# 14. EVENT AND EVIDENCE CONTRACT

Every meaningful event must include:

```text
eventId
eventName
timestamp
sessionId
learnerId or anonymousSessionId
mapId
stage
appVersion
contentVersion
payload
```

Do not log raw voice data, personal free text or secret room tokens in analytics events.

Provide an alignment table in the documentation:

| Learning objective | Game mechanic | Event/evidence | Assessment | Report field |

This table must cover vocabulary, sentence construction, paired interaction, task achievement and transfer.

---

# 15. TECHNICAL ARCHITECTURE

## 15.1 Preferred web stack

Unless the existing workspace requires another stack, use:

- TypeScript with strict mode
- React
- Vite
- Three.js through React Three Fiber
- Drei utilities only where justified
- Zustand or an equally small typed state store
- Zod for runtime schema validation
- CSS Modules or a clearly structured global design system
- Vitest for unit/integration tests
- Playwright for end-to-end tests
- PWA manifest and offline shell

Do not add a large dependency when a small internal utility is sufficient. Explain each major dependency.

## 15.2 Architecture layers

```text
Presentation Layer
├── Student UI
├── 3D World
└── Teacher Dashboard

Application Layer
├── Learning Cycle Controller
├── Mission State Machine
├── Pair Room Coordinator
├── Scoring and Rewards
└── Evidence Recorder

Domain Layer
├── Vocabulary
├── Sentence Tasks
├── Mission Rules
├── Assessment
└── Review Scheduling

Infrastructure Layer
├── Local Storage / IndexedDB
├── Audio
├── Optional Recording
├── Local Pair Adapter
└── Optional Realtime Adapter
```

Keep learning rules out of UI components. Keep menu prices and mission rules in validated content data, not duplicated JSX.

## 15.3 Suggested source structure

```text
src/
  app/
  components/
  design-system/
  game3d/
    scenes/
    entities/
    interactions/
    camera/
    assets/
  learning/
    cycle/
    vocabulary/
    retrieval/
    sentence-builder/
    transfer/
  missions/
    map01-canteen/
  pairing/
    local/
    realtime/
  assessment/
  evidence/
  audio/
  dashboard/
  data/
  storage/
  tests/
```

## 15.4 State machines

Create explicit state machines or typed reducers for:

- application boot
- WORD–LINK–LIFE progression
- retrieval item lifecycle
- sentence-building lifecycle
- pair-room lifecycle
- paired mission lifecycle
- recording lifecycle
- report generation

Invalid transitions must be rejected and tested. The UI must not unlock a later stage simply because a route URL is entered.

## 15.5 Offline-first behaviour

Offline-capable:

- map content
- vocabulary cards
- audio already cached
- retrieval
- sentence builder
- personal mission card
- pass-and-play mission
- local report

Connectivity-required:

- real-time two-device pairing
- central teacher dashboard sync
- optional audio upload

Show clear status and queue safe sync operations. Do not lose completed local work when connection drops.

---

# 16. ACCESSIBILITY AND INCLUSION

Required:

- keyboard-operable 2D interface
- visible focus states
- accessible labels for interactive 3D objects
- alternative nearby-object list for learners who cannot use the 3D scene
- captions/transcripts for audio
- adjustable audio replay
- high contrast
- no meaning communicated by colour alone
- reduced motion mode
- readable text at mobile sizes
- sentence starters for learners needing support
- challenge extension for stronger learners
- no forced public speaking
- equivalent non-recording evidence option

Differentiation:

- Support level: image cues + keywords + sentence frame
- Core level: keywords available on request
- Challenge level: hidden sentence frame + unexpected stock change + clarification turn

---

# 17. PRIVACY, SAFEGUARDING AND ETHICS

Because the users are minors:

- no stranger matchmaking
- no public profile discovery
- no precise location
- no public voice gallery
- no advertising trackers
- no behavioural dark patterns
- no unnecessary date of birth
- no requirement to disclose relationship status
- use the neutral interface label `Trusted Friend/Partner`
- require institution/guardian procedures where recordings or research data are collected
- allow deletion and alternative participation

Provide a privacy/data inventory in documentation listing each field, purpose, storage location, retention and deletion mechanism.

---

# 18. RESEARCH AND R&D READINESS

The software must support an honest R&D process without claiming results in advance.

## Proposed R&D phases

1. Research and needs analysis
2. Design and specification
3. Prototype development
4. Expert review and small-group usability pilot
5. Revision
6. Classroom field trial
7. Effectiveness study under an approved design
8. Final revision and dissemination

ADDIE may organise work inside the development phase, but do not use “ADDIE” as a substitute for documenting actual R&D procedures.

## Research outcomes supported by the app

- receptive vocabulary
- productive vocabulary
- sentence construction
- functional oral interaction
- delayed retention
- usability/learner experience
- cooperation and feedback use

## Instrument support

- vocabulary test blueprint
- sentence-construction test blueprint
- speaking task and analytic rubric
- observation form
- learner reflection
- usability questionnaire
- system event export

## Critical research cautions

- Separate product pilot data from formal research data.
- Version-lock the app and content used in each trial.
- Record app version, content version and instrument version.
- Do not modify scored content during a formal data-collection window without a documented protocol.
- Do not fabricate expert review, IOC, reliability or statistical results.
- Do not select E1/E2, paired t-test or Wilcoxon automatically; analysis follows the approved research question, design and data assumptions.
- Pre/post change in one group does not by itself prove causality.
- Require ethical and institutional procedures appropriate to the actual study.

---

# 19. BASIC 60-MINUTE CLASSROOM ALIGNMENT

Design the game so it can support this lesson flow:

| Time | Learning activity | Game evidence |
|---:|---|---|
| 0–5 | Stimulate and mission briefing | Encounter clues |
| 5–13 | Notice 10 words | Word/audio events |
| 13–20 | Retrieval practice | First/latest responses |
| 20–30 | Build sentences | Sentence attempts |
| 30–45 | Pair mission and role swap | Both-role completion |
| 45–52 | Transfer challenge | Changed details and performance |
| 52–57 | Peer/teacher feedback and retry | Feedback + latest attempt |
| 57–60 | Can-do reflection and exit evidence | Reflection record |

The app must not pretend a teacher can accurately score detailed individual speaking for an entire class during a few minutes. Support later rubric review where needed.

---

# 20. TESTING STRATEGY

## 20.1 Unit tests

Test:

- total and change calculation
- stock availability
- spice/diet constraint
- stage unlock rules
- hint progression
- XP rules
- review scheduling
- schema validation
- state migration
- role completion
- report calculation

## 20.2 Integration tests

Test:

- vocabulary exposure updates progress
- retrieval stores first/latest correctly
- sentence submission produces feedback
- Personalise creates the correct role card
- Local Pair adapter hides/reveals role data correctly
- role swap preserves mission state
- both roles are required
- Transfer unlocks only after Interact
- offline progress survives reload
- report distinguishes game completion and speaking assessment

## 20.3 End-to-end journeys

Required E2E scenarios:

1. New learner completes the happy path.
2. Learner answers retrieval items incorrectly, views feedback and retries.
3. Learner uses each hint level.
4. Customer requests sold-out noodles and accepts non-spicy chicken and rice.
5. Pair completes Customer role but cannot finish until Vendor role is complete.
6. Vendor calculates 30-baht total and 20-baht change correctly.
7. Connection drops; local progress remains.
8. Learner uses the non-3D accessible object list.
9. Learner refuses recording and still completes the learning journey.
10. iPhone Safari audio starts after a user gesture.
11. Print/Save report produces a readable single-page result where feasible.
12. Returning learner sees a spaced-review queue.

## 20.4 Manual device matrix

Report actual test status for:

- recent iPhone Safari
- older/smaller iPhone Safari if available
- Android Chrome
- desktop Chrome
- desktop Safari or Firefox where available

For every test, record device/browser, orientation, build version, pass/fail and evidence. Never say “mobile passed” without identifying what was tested.

---

# 21. ACCEPTANCE CRITERIA

The Map 01 vertical slice is accepted only when all critical criteria pass.

## Learning

- All ten words have meaning, audio and contextual examples.
- Retrieval hides full answers until commitment.
- At least three sentence-building tasks work.
- Personalisation changes mission language.
- Information Gap is genuine.
- Both players initiate and respond.
- Both roles are mandatory.
- Transfer changes at least two details.
- Can-do reflection is stored.

## 3D and UX

- Scene loads without a blank screen.
- Camera controls work by touch.
- Interactive targets are easy to select.
- Overlapping markers are handled.
- Accessible object list works.
- Mobile controls remain visible above safe areas.
- Core flow does not depend on hover.

## Pairing

- Local pass-and-play works without network.
- Private role data is hidden during handoff.
- Pair code/QR contains no personal data.
- No public matchmaking exists.
- Mission cannot pass with only one completed role.

## Data and evidence

- First and latest attempts are separate.
- Hints are recorded.
- Speaking assessment is separate from XP.
- Report clearly labels unassessed speaking.
- Progress survives reload.
- Data export is readable.

## Quality

- Type checking passes.
- Automated tests pass.
- No critical console errors.
- No broken links/assets.
- No secret values committed.
- Documentation matches the implemented version.

---

# 22. REQUIRED DELIVERABLES

Produce:

1. Playable Map 01 application
2. Responsive mobile/desktop UI
3. 3D School Canteen scene
4. Content data for all ten words and sentence patterns
5. Local Pair Room and pass-and-play flow
6. Pair-service abstraction for later real-time support
7. Hint/feedback engine
8. Learning-state and evidence system
9. Basic Teacher Dashboard
10. Printable/exportable learning report
11. Automated test suite
12. Accessibility alternative to the 3D object interaction
13. README with local setup and test commands
14. Architecture document
15. Content and grammar audit
16. QA checklist and actual test results
17. Game–Lesson–Assessment–Evidence alignment matrix
18. Known limitations and next-step recommendation

Do not claim a deliverable is complete when it is only a placeholder. Mark each item as `COMPLETE`, `PARTIAL`, `SPECIFIED` or `NOT STARTED`.

---

# 23. DEFINITION OF DONE

“Done” means a teacher can open the game on a supported phone, a learner can complete the seven-stage cycle, two trusted partners can complete and swap both information-gap roles, progress can be reviewed, the game separates learning data from speaking assessment, the app survives reload, and the implementation is supported by tests and honest documentation.

A visually attractive 3D canteen without the complete learning and pair mission is not done.

A quiz app without genuine two-person information exchange is not done.

A pair mission that displays the full script immediately is not done.

A report that labels button completion as speaking proficiency is not done.

---

# 24. CLAUDE RESPONSE FORMAT

For every work session, respond using this structure:

```text
CURRENT PHASE:

IMPLEMENTED:

FILES CHANGED:

TESTS RUN AND ACTUAL RESULTS:

VISIBLE USER JOURNEY NOW AVAILABLE:

KNOWN LIMITATIONS:

DECISIONS NEEDED FROM PROJECT OWNER:

NEXT SAFE STEP:
```

When you need a decision that materially changes scope, stop and ask. When a safe implementation detail can be inferred from this specification, proceed and document the decision.

---

# PHASED EXECUTION PROMPTS

Use the following prompts one at a time after giving Claude the Master Instruction above. Do not paste all execution prompts at once if you want approval gates.

## PROMPT 01 — Workspace Readiness and Gap Analysis

```text
Use the SANOR WORD2WORLD Master Build Prompt as the authoritative specification.

Perform PHASE 01 only: Workspace Readiness and Gap Analysis.

Tasks:
1. Inspect the current workspace and identify existing code, assets, configuration, documentation and uncommitted user changes.
2. Do not modify application code yet.
3. Determine whether the project is new, partially implemented or based on another SANOR game.
4. Compare the current state against every critical requirement for Map 01.
5. Produce a gap table with Requirement, Current Evidence, Status, Risk, Recommended Action and Acceptance Test.
6. Recommend the safest technical stack based on the actual workspace. Prefer the Master Prompt stack only if it does not conflict with established project architecture.
7. Propose the exact folder structure, data contracts, state machines, testing plan and implementation sequence.
8. Identify any missing decision that would materially affect architecture.
9. Do not create a repository, commit, push, deploy or start PHASE 02.

End with an approval gate titled: APPROVAL GATE 01 — Architecture and Implementation Plan.
```

## PROMPT 02 — Application Shell and Design System

```text
Proceed only if APPROVAL GATE 01 has been approved.

Implement PHASE 02 only: Application Shell and Design System.

Build the responsive application shell, brand system, routing/state boundaries, safe-area handling, loading/error states and the seven-stage WORD–LINK–LIFE navigation. Use real content labels but do not implement full learning logic yet.

Requirements:
- SANOR WORD2WORLD brand lock
- mobile-first layout
- full-screen standalone game presentation
- accessible focus and keyboard behaviour
- stage-lock visuals
- XP/stars placeholders driven by typed state, not hard-coded DOM text
- error boundary and asset-loading fallback
- reduced-motion support
- no horizontal overflow on small iPhones

Add tests for navigation locks and responsive critical controls. Run type checks and tests. Report actual results. Do not start the 3D scene or deploy.

End with APPROVAL GATE 02 — Shell and Design System.
```

## PROMPT 03 — 3D School Canteen Vertical Scene

```text
Proceed only after APPROVAL GATE 02.

Implement PHASE 03 only: the playable 3D School Canteen scene and accessible object alternative.

Create a performant Stylised Realistic 3D canteen using placeholders where final assets do not exist. Include the serving counter, menu, food trays, rice, noodles/noodle-soup reference, water, chicken, spicy sign, price label, change tray, tables, benches, Vendor NPC and student role characters.

Implement touch camera controls, reset camera, object interaction, generous hit areas, marker overlap handling, loading progress, fallback geometry and an accessible nearby-object list.

Do not yet implement the full learning activities. Connect object interactions to typed placeholder events so Phase 04 can consume them.

Measure and report scene load size, frame-rate observations on available hardware and known mobile risks. Add tests where practical and perform browser QA. Do not deploy.

End with APPROVAL GATE 03 — 3D Scene Acceptance.
```

## PROMPT 04 — Encounter and Notice

```text
Proceed only after APPROVAL GATE 03.

Implement PHASE 04 only: Encounter and Notice.

Use the locked ten-word content. Implement context discovery, vocabulary cards, Thai meanings, examples, British English audio/fallback, exposure tracking, progression rules, replay and accessibility transcripts.

Do not mark a word learned on initial page load. Record exposure and audio separately. Require three Encounter clues and meaningful Notice exposure to all ten words.

Implement the required event contract and local persistence. Add tests for completion rules, reload persistence and audio fallback. Conduct a grammar/content audit.

End with APPROVAL GATE 04 — Vocabulary Learning Flow.
```

## PROMPT 05 — Retrieval and Sentence Builder

```text
Proceed only after APPROVAL GATE 04.

Implement PHASE 05 only: Retrieval Practice and Sentence Builder.

Include meaning recall, contextual completion and audio/object recognition. Hide answers until commitment. Store first and latest attempts. Provide corrective feedback and retry without erasing first-attempt data.

Implement word ordering, missing-word and sentence-frame selection using the locked patterns. Make all interactions touch-friendly and keyboard accessible.

Add unit and integration tests for scoring, first/latest attempts, retry, feedback and stage unlock rules. Run all existing tests and report actual results.

End with APPROVAL GATE 05 — Retrieval and Build.
```

## PROMPT 06 — Personalisation and Local Pair Mission

```text
Proceed only after APPROVAL GATE 05.

Implement PHASE 06 only: Personalisation, Private Mission Cards and Local Pass-and-Play Information Gap.

Use the locked menu, prices, stock state, budget and constraints. Generate different private payloads for Customer and Vendor. Implement secure hide-and-handoff screens. Do not show a complete script by default.

Require the sold-out problem, alternative selection, spice check, drink order, total, payment and correct change. Require both Customer and Vendor roles and a role swap before success.

Implement the four-level hint system and evidence events. Keep PairRoomService behind an interface with a LocalPassAndPlayAdapter. Do not add a cloud backend yet unless separately authorised.

Add tests for all mission rules and privacy transitions. End with APPROVAL GATE 06 — Local Pair Mission.
```

## PROMPT 07 — Transfer, Reflection and Spaced Review

```text
Proceed only after APPROVAL GATE 06.

Implement PHASE 07 only: Transfer, CEFR Can-do Reflection and Spaced Review.

Support the five trusted-partner types and a classroom fallback. Require at least two changed details in the Transfer challenge. Store reflection separately from game score.

Implement the review queue for immediate, next-day, three-day and seven-day review. Track dimensions of word learning rather than a single mastered flag.

Add tests for unlock rules, changed-detail validation, reflection persistence and review scheduling.

End with APPROVAL GATE 07 — Transfer and Retention.
```

## PROMPT 08 — Speaking Evidence and Teacher Dashboard

```text
Proceed only after APPROVAL GATE 07.

Implement PHASE 08 only: Speaking Evidence, Analytic Rubric, Teacher Dashboard and Learning Report.

Support teacher observation, peer checklist and optional recording with explicit permission. Provide a non-recording route. Never auto-upload. Separate XP, mission completion and formal speaking assessment.

Implement the four-dimension 16-point rubric, first/latest attempts, teacher notes, missing-evidence status, filters and CSV/print report. Clearly label unassessed speaking.

Add privacy controls, deletion/re-record behaviour and tests. End with APPROVAL GATE 08 — Assessment and Dashboard.
```

## PROMPT 09 — Optional Real-Time Pairing

```text
Proceed only if the project owner explicitly authorises a backend and provides or approves the required service configuration.

Implement PHASE 09 only: secure two-device private pairing.

Use the existing PairRoomService and add a RealtimePairAdapter. Implement private codes, short-lived QR joins, exactly two learner roles, reconnection, expiry, server-side validation and no public room list. Transmit only the minimum role and mission state.

Before implementation, present the selected backend, data flow, cost/limits, privacy implications, secrets needed and local fallback. Never place secrets in client code or commits.

Test two-device state synchronisation, role privacy, invalid joins, expired rooms, reconnection and connection loss.

End with APPROVAL GATE 09 — Realtime Pairing.
```

## PROMPT 10 — Final QA and Handover

```text
Proceed after all approved implementation phases.

Perform PHASE 10: Final QA, Content Audit and Handover.

1. Run type checks, unit tests, integration tests and all end-to-end scenarios.
2. Perform browser/device QA that is actually available and identify untested devices honestly.
3. Audit every English word, instruction, example, sentence pattern, menu item, calculation and feedback message.
4. Verify mobile safe areas, touch targets, orientation, audio unlock, printing and reload persistence.
5. Verify no public matchmaking, secret leakage, unnecessary personal data or automatic recording upload.
6. Produce the final Game–Lesson–Assessment–Evidence alignment matrix.
7. Produce a versioned Known Limitations list.
8. Mark every required deliverable COMPLETE, PARTIAL, SPECIFIED or NOT STARTED with evidence.
9. Do not commit, push or deploy without explicit authorisation.

End with FINAL ACCEPTANCE GATE — MAP 01 VERTICAL SLICE.
```

---

# FIRST MESSAGE TO SEND CLAUDE

Copy the entire Master Build Prompt into the project as `CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md`, then send Claude this message:

```text
Read CLAUDE_MASTER_BUILD_PROMPT_SANOR_WORD2WORLD.md in full and treat it as the authoritative specification for this project.

The official game name is SANOR WORD2WORLD: Pair & Speak Adventure. Do not rename it to Word2Word.

Begin with PROMPT 01 — Workspace Readiness and Gap Analysis only. Do not modify application code, create a repository, commit, push, deploy or start later phases. Inspect the existing workspace, identify gaps and propose an implementation plan. Finish by presenting APPROVAL GATE 01 for my review.
```

---

# PROJECT OWNER DECISION RECORD

Before implementation begins, preserve these locked decisions:

- Product: SANOR WORD2WORLD
- Subtitle: Pair & Speak Adventure
- Tagline: From Words to the Real World
- Learners: Thai Grade 8, CEFR A1–A2
- Model: SANOR MODEL with embedded WORD–LINK–LIFE Cycle
- First vertical slice: Map 01 School Canteen — Lunch Mission
- Ten target words: menu, rice, noodles, water, chicken, spicy, order, price, change, enough
- Core mechanic: two-person Information Gap
- Both roles and role swap required
- Private code/QR only; no stranger matchmaking
- Mobile-first Stylised Realistic 3D
- Speaking evidence separated from game-tap score
- No invented research or QA results
- No repository creation, commit, push or deployment without explicit approval

Any proposed change to these decisions must be presented as a change request with rationale, educational impact, technical impact, affected tests and approval status.

