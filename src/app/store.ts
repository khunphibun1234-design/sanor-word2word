/**
 * Application store. Thin Zustand wrapper around the pure machines:
 * all rules live in learning/, app/screens.ts and storage/. This file only
 * wires them together and persists after every committed change.
 */
import { create } from 'zustand';
import { APP_VERSION, CONTENT_VERSION, MAP01 } from '../data/brand';
import { displayNameSchema, MAX_RESPONSES, type ActivityResponse, type AppState, type Settings } from '../data/schemas';
import type { PlayResult } from '../audio/audio';
import type { EventPayload, EvidenceEventName } from '../evidence/eventContract';
import { createRecorder, type EvidenceRecorder } from '../evidence/recorder';
import { completeStage, enterStage, frontier, STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
import { encounterReady, exploredCount, predict, viewClue, type Prediction } from '../learning/encounter/encounter';
import { exposedCount, noticeReady, openCard, recordAudio, recordExampleDwell, recordRetrieval, recordSentenceUse } from '../learning/vocabulary/exposure';
import * as R from '../learning/retrieval/retrieval';
import * as B from '../learning/build/builder';
import * as M from '../learning/mission/mission';
import { cardFromChoices, checkChoices, DEFAULT_CHOICES, DEFAULT_CUSTOMER_CARD, type PersonalChoices } from '../learning/personalise/personalise';
import { turn as turnDef } from '../missions/map01-canteen/interaction';
import { LocalPassAndPlayAdapter, type JoinError, type PairRoomService } from '../pair/pairRoom';
import { word, type WordId } from '../missions/map01-canteen/content';
import { XP } from '../rewards/xp';
import { clearBackup, createInitialState, loadState, saveState, STATE_KEY, type KeyValueStore, type LoadResult } from '../storage/persist';
import { navigate, screenFromHash, SCREEN_META, STAGE_SCREEN, type NavError, type ScreenId } from './screens';

export type BootPhase = 'loading' | 'ready' | 'resetOffered';

export interface Notice {
  id: number;
  text: string;
}

export interface AppStore {
  boot: BootPhase;
  resetReason: Extract<LoadResult, { kind: 'reset' }>['reason'] | null;
  data: AppState;
  screen: ScreenId;
  notice: Notice | null;
  /** Read storage and decide where to start. `hash` is location.hash. */
  start(hash: string): void;
  /** React to a URL hash typed while the app is open. Only #teacher is honoured. */
  handleHash(hash: string): void;
  acceptReset(): void;
  createLearner(input: { displayName?: string; languageLevel: 'A1' | 'A2' | 'unspecified' }): void;
  acknowledgeBriefing(): void;
  go(screen: ScreenId): boolean;
  openStage(stage: StageId): boolean;
  updateSettings(patch: Partial<Settings>): void;
  showNotice(text: string): void;
  dismissNotice(): void;
  eraseAllData(): void;

  // Stage 1 Encounter
  viewClue(wordId: WordId): void;
  predictClue(wordId: WordId, prediction: Prediction): void;
  // Stage 2 Notice
  openWordCard(wordId: WordId): void;
  wordAudioPlayed(wordId: WordId, clip: 'word' | 'example', result: PlayResult, rate: 'normal' | 'slow'): void;
  exampleDwell(wordId: WordId, dwellMs: number): void;
  // Stage 3 Retrieve
  /** Create the retrieval set if there is none (stored, so a reload resumes the same items). */
  ensureRetrieve(): void;
  retrievalItemShown(): void;
  retrievalHint(): void;
  retrievalAudioFallback(): void;
  retrievalAnswer(value: string, responseTimeMs: number): void;
  retrievalRetry(): void;
  retrievalNext(): void;
  /** A new round with new order (replay). Only after a finished round. */
  retrievalReplay(): void;
  // Stage 4 Build
  ensureBuild(): void;
  buildTaskShown(): void;
  tokenSelected(tokenId: string, action: 'add' | 'remove'): void;
  buildHint(): void;
  buildSubmit(value: string, responseTimeMs: number): void;
  buildNext(): void;
  // Stage 5 Personalise
  /** Change one personal choice. Text fields must already be cleaned with `cleanText`. */
  setChoice<K extends keyof PersonalChoices>(field: K, value: PersonalChoices[K]): void;
  generateMissionCard(): boolean;
  confirmMissionCard(): void;
  // Stage 6 Interact (local pass-and-play)
  createPairRoom(): Promise<void>;
  joinPairRoom(code: string): JoinError | null;
  briefingNext(): void;
  missionHint(): void;
  missionSpoken(): void;
  missionConfirm(value: string): void;
  missionReveal(): void;
  swapRoles(): void;
  /** Read-only access to the local evidence log (tests, teacher export later). */
  evidence: EvidenceRecorder;
}

export function describeNavError(e: NavError): string {
  switch (e.code) {
    case 'STAGE_LOCKED':
      return `${STAGE_META[e.stage].label} is locked. Finish the earlier stages first.`;
    case 'NEEDS_LEARNER':
      return 'Please start your profile first.';
    case 'MAP_NOT_COMPLETED':
      return 'The Learning Summary opens when you finish Map 01.';
    case 'UNKNOWN_SCREEN':
      return 'That page does not exist.';
  }
}

function deviceCategory(): 'phone' | 'tablet' | 'desktop' | 'unknown' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'unknown';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const w = Math.min(window.screen?.width ?? window.innerWidth, window.screen?.height ?? window.innerHeight);
  if (!coarse) return 'desktop';
  return w < 600 ? 'phone' : 'tablet';
}

const browserStore = (): KeyValueStore | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

let noticeSeq = 0;
/** Pair mode. Only the local pass-and-play adapter exists until real-time pairing is authorised (spec §8.1, D7). */
const pairService: PairRoomService = new LocalPassAndPlayAdapter();

export const createAppStore = (storage: KeyValueStore | null = browserStore()) =>
  create<AppStore>()((set, get) => {
    const commit = (data: AppState) => {
      set({ data });
      if (storage) saveState(storage, data);
    };

    const evidence = createRecorder(storage, () => {
      const { session } = get().data;
      return session ? { sessionId: session.sessionId, learnerId: session.learnerId, appVersion: APP_VERSION, contentVersion: CONTENT_VERSION } : null;
    });
    /** Record an evidence event; returns its id (used as the stage-completion evidence reference). */
    const record = (name: EvidenceEventName, stage: StageId, payload: EventPayload): string | null => {
      const r = evidence.record(name, stage, payload);
      return r.ok ? r.event.eventId : null;
    };

    /** Complete `stage` if it is the frontier and `ready`; records the completion event first (spec §15.4: no completion without evidence). */
    const completeIfReady = (data: AppState, stage: StageId, ready: boolean, name: EvidenceEventName, payload: EventPayload, xp: number): AppState => {
      if (!ready || frontier(data.cycle) !== stage) return data;
      const ref = record(name, stage, payload);
      if (!ref) return data;
      const r = completeStage(data.cycle, stage, ref, new Date().toISOString());
      if (!r.ok) return data;
      const session = data.session ? { ...data.session, currentStage: r.state.current } : null;
      return { ...data, cycle: r.state, session, rewards: { ...data.rewards, xp: data.rewards.xp + xp } };
    };

    return {
      boot: 'loading',
      resetReason: null,
      data: createInitialState(),
      screen: 'splash',
      notice: null,

      start(hash) {
        const result: LoadResult = storage ? loadState(storage) : { kind: 'fresh', state: createInitialState() };
        if (result.kind === 'reset') {
          set({ boot: 'resetOffered', resetReason: result.reason, data: result.state, screen: 'splash' });
          return;
        }
        set({ boot: 'ready', data: result.state, screen: 'splash' });
        if (result.kind === 'loaded' && storage) saveState(storage, result.state);
        get().handleHash(hash);
      },

      handleHash(hash) {
        const fromHash = screenFromHash(hash);
        if (!fromHash) return;
        if ('screen' in fromHash) get().go(fromHash.screen);
        else get().showNotice('That link cannot open a stage. Stages unlock as you learn.');
      },

      acceptReset() {
        const fresh = createInitialState();
        if (storage) saveState(storage, fresh);
        set({ boot: 'ready', resetReason: null, data: fresh, screen: 'splash' });
      },

      createLearner({ displayName, languageLevel }) {
        const now = new Date().toISOString();
        const name = displayName === undefined ? undefined : displayNameSchema.safeParse(displayName);
        const learnerId = crypto.randomUUID();
        const data = get().data;
        commit({
          ...data,
          learner: {
            learnerId,
            ...(name?.success && name.data ? { displayName: name.data } : {}),
            languageLevel,
            createdAt: now,
            updatedAt: now,
          },
          session: {
            sessionId: crypto.randomUUID(),
            learnerId,
            mapId: MAP01.id,
            appVersion: APP_VERSION,
            contentVersion: CONTENT_VERSION,
            startedAt: now,
            deviceCategory: deviceCategory(),
            offlineMode: typeof navigator !== 'undefined' ? !navigator.onLine : false,
            currentStage: data.cycle.current,
          },
        });
        set({ screen: 'briefing' });
      },

      acknowledgeBriefing() {
        const data = get().data;
        if (!data.briefingAcknowledged && !data.cycle.completed.encounter) record('encounter_started', 'encounter', { storyAcknowledged: true });
        commit({ ...data, briefingAcknowledged: true });
        get().go('explore');
      },

      go(screen) {
        const { data } = get();
        const r = navigate({ hasLearner: data.learner !== null, cycle: data.cycle }, screen);
        if (!r.ok) {
          get().showNotice(describeNavError(r.error));
          return false;
        }
        set({ screen: r.screen });
        return true;
      },

      openStage(stage) {
        const { data } = get();
        const r = enterStage(data.cycle, stage);
        if (!r.ok) {
          get().showNotice(`${STAGE_META[stage].label} is locked. Finish the earlier stages first.`);
          return false;
        }
        const session = data.session ? { ...data.session, currentStage: r.state.current } : null;
        commit({ ...data, cycle: r.state, session });
        return get().go(STAGE_SCREEN[stage]);
      },

      updateSettings(patch) {
        const data = get().data;
        commit({ ...data, settings: { ...data.settings, ...patch } });
      },

      showNotice(text) {
        set({ notice: { id: ++noticeSeq, text } });
      },

      dismissNotice() {
        set({ notice: null });
      },

      eraseAllData() {
        evidence.clear();
        if (storage) {
          storage.removeItem(STATE_KEY);
          clearBackup(storage);
        }
        set({ boot: 'ready', data: createInitialState(), screen: 'splash', notice: null });
      },

      evidence,

      viewClue(wordId) {
        const data = get().data;
        if (!data.learner) return;
        const first = !data.encounter.clues[wordId];
        const encounter = viewClue(data.encounter, wordId, new Date().toISOString());
        record('scene_clue_viewed', 'encounter', { wordId, objectId: word(wordId).sceneObjectId, firstView: first });
        if (first) commit({ ...data, encounter });
      },

      predictClue(wordId, prediction) {
        const data = get().data;
        if (!data.learner) return;
        const r = predict(data.encounter, wordId, prediction, new Date().toISOString());
        if (!r.ok) return;
        // Prior knowledge only: `matches` is evidence for the teacher, never mastery or a score shown as right/wrong.
        record('prior_word_prediction', 'encounter', { wordId, prediction, matches: prediction === 'unsure' ? null : prediction === wordId });
        let next: AppState = { ...data, encounter: r.state, rewards: { ...data.rewards, xp: data.rewards.xp + XP.encounterClue } };
        next = completeIfReady(next, 'encounter', encounterReady(r.state, next.briefingAcknowledged), 'encounter_completed', { cluesExplored: exploredCount(r.state) }, XP.encounterComplete);
        commit(next);
      },

      openWordCard(wordId) {
        const data = get().data;
        if (!data.learner) return;
        const vocabulary = openCard(data.vocabulary, data.learner.learnerId, wordId);
        record('word_card_opened', 'notice', { wordId, openCount: vocabulary[wordId]!.cardOpenedCount });
        commit({ ...data, vocabulary });
      },

      wordAudioPlayed(wordId, clip, result, rate) {
        // Only audio that really played counts. Muted or unavailable audio is not evidence of listening.
        if (result.mode !== 'tts' && result.mode !== 'recorded') return;
        const data = get().data;
        const r = recordAudio(data.vocabulary, wordId, new Date().toISOString());
        if (!r.ok) return;
        record('word_audio_played', 'notice', { wordId, clip, mode: result.mode, voiceLang: result.voiceLang, rate });
        afterExposure({ ...data, vocabulary: r.state });
      },

      exampleDwell(wordId, dwellMs) {
        const data = get().data;
        const before = data.vocabulary[wordId];
        if (!before || before.exampleViewed) return;
        const r = recordExampleDwell(data.vocabulary, wordId, dwellMs, new Date().toISOString());
        if (!r.ok || !r.state[wordId]?.exampleViewed) return;
        record('word_example_viewed', 'notice', { wordId, dwellMs: Math.round(dwellMs) });
        afterExposure({ ...data, vocabulary: r.state });
      },

      ensureRetrieve() {
        const data = get().data;
        if (!data.session || data.retrieve) return;
        commit({ ...data, retrieve: R.createRetrieveSet(data.session.sessionId, 1) });
      },

      retrievalItemShown() {
        const data = get().data;
        const st = data.retrieve;
        const item = st && R.currentItem(st);
        if (!st || !item || R.recordOf(st, item.id).startedAt) return;
        record('retrieval_item_started', 'retrieve', { itemId: item.id, wordId: item.wordId, itemType: item.type, revisit: item.revisit, round: st.round });
        commit({ ...data, retrieve: R.startItem(st, new Date().toISOString()) });
      },

      retrievalHint() {
        const data = get().data;
        const st = data.retrieve;
        const item = st && R.currentItem(st);
        if (!st || !item) return;
        const r = R.requestHint(st);
        if (!r) return;
        record('hint_requested', 'retrieve', { activityId: item.id, wordId: item.wordId, level: r.level });
        commit({ ...data, retrieve: r.state });
      },

      retrievalAudioFallback() {
        const data = get().data;
        if (!data.retrieve) return;
        commit({ ...data, retrieve: R.chooseAudioFallback(data.retrieve) });
      },

      retrievalAnswer(raw, responseTimeMs) {
        const data = get().data;
        const st = data.retrieve;
        const item = st && R.currentItem(st);
        if (!st || !item || !data.learner) return;
        // Typed answers are kept only as a normalised a–z word; anything else is stored as "other" (no free text).
        const value = item.type === 'typed-recall' ? (/^[a-z]{1,20}$/.test(R.normaliseTyped(raw)) ? R.normaliseTyped(raw) : 'other') : raw;
        const at = new Date().toISOString();
        const r = R.commit(st, value, at, responseTimeMs);
        if (!r.ok) return;
        const n = r.record.attempts.length;
        const rec = r.record;
        const fallback = item.type === 'audio-to-word' && rec.audioFallback;
        record('retrieval_answered', 'retrieve', {
          itemId: item.id,
          wordId: item.wordId,
          itemType: item.type,
          attemptNumber: n,
          correct: r.attempt.correct,
          hintLevel: r.attempt.hintLevel,
          afterModel: r.attempt.afterModel,
          responseTimeMs: r.attempt.responseTimeMs,
          modality: item.type === 'audio-to-word' ? (fallback ? 'text-fallback' : 'audio') : 'text',
        });
        const fb = R.feedbackFor(rec)!;
        record('retrieval_feedback_viewed', 'retrieve', { itemId: item.id, feedback: fb.kind });
        const unaidedFirst = n === 1 && r.attempt.correct && r.attempt.hintLevel === 0;
        const dimension = fallback ? 'meaningRecognised' : R.TYPE_DIMENSION[item.type];
        let next: AppState = { ...data, retrieve: r.state, vocabulary: recordRetrieval(data.vocabulary, data.learner.learnerId, item.wordId, { correct: r.attempt.correct, at, unaidedFirst, dimension }) };
        next = addResponse(next, item.id, n, { ...r.attempt });
        if (r.attempt.correct) next = { ...next, rewards: { ...next.rewards, xp: next.rewards.xp + (unaidedFirst ? XP.practiceFull : XP.practiceReduced) } };
        commit(next);
      },

      retrievalRetry() {
        const data = get().data;
        const st = data.retrieve;
        const item = st && R.currentItem(st);
        if (!st || !item) return;
        const rec = R.recordOf(st, item.id);
        if (rec.closed || rec.attempts.length === 0) return;
        record('retrieval_retried', 'retrieve', { itemId: item.id, wordId: item.wordId, attemptNumber: rec.attempts.length + 1, modelShown: R.modelShown(rec) });
      },

      retrievalNext() {
        const data = get().data;
        if (!data.retrieve) return;
        const retrieve = R.next(data.retrieve, new Date().toISOString());
        if (retrieve === data.retrieve) return;
        let next: AppState = { ...data, retrieve };
        if (retrieve.finishedAt) {
          const sum = R.summarise(retrieve);
          next = completeIfReady(next, 'retrieve', true, 'retrieve_completed', { items: sum.items, firstAttemptCorrect: sum.firstAttemptCorrect, unaidedFirstAttempt: sum.unaidedFirstAttempt, hintsUsed: sum.hintsUsed, round: retrieve.round }, XP.retrieveComplete);
        }
        commit(next);
      },

      retrievalReplay() {
        const data = get().data;
        const st = data.retrieve;
        if (!st || !st.finishedAt || !data.session) return;
        commit({ ...data, retrieve: R.createRetrieveSet(data.session.sessionId, st.round + 1) });
      },

      ensureBuild() {
        const data = get().data;
        if (!data.session || data.build) return;
        commit({ ...data, build: B.createBuildSet(data.session.sessionId) });
      },

      buildTaskShown() {
        const data = get().data;
        const st = data.build;
        const key = st && B.currentKey(st);
        const task = st && B.currentTask(st);
        if (!st || !key || !task || B.buildRecordOf(st, key).startedAt) return;
        record('sentence_task_started', 'build', { taskId: task.id, patternId: task.patternId, taskKind: task.kind, goal: task.goal, pass: Number(key.split('.')[1]) });
        commit({ ...data, build: B.startTask(st, new Date().toISOString()) });
      },

      tokenSelected(tokenId, action) {
        const st = get().data.build;
        const task = st && B.currentTask(st);
        if (!task || task.kind !== 'order' || !task.tokens.some((t) => t.id === tokenId)) return;
        record('token_selected', 'build', { taskId: task.id, tokenId, action });
      },

      buildHint() {
        const data = get().data;
        const st = data.build;
        const task = st && B.currentTask(st);
        if (!st || !task) return;
        const r = B.requestBuildHint(st);
        if (!r) return;
        record('hint_requested', 'build', { activityId: task.id, patternId: task.patternId, level: r.level });
        commit({ ...data, build: r.state });
      },

      buildSubmit(value, responseTimeMs) {
        const data = get().data;
        const st = data.build;
        const key = st && B.currentKey(st);
        if (!st || !key || !data.learner) return;
        const at = new Date().toISOString();
        const r = B.submit(st, value, at, responseTimeMs);
        if (!r.ok) return;
        const n = r.record.attempts.length;
        const problem = B.diagnose(r.task, value);
        record('sentence_submitted', 'build', {
          taskId: r.task.id,
          patternId: r.task.patternId,
          attemptNumber: n,
          correct: r.attempt.correct,
          problem,
          hintLevel: r.attempt.hintLevel,
          afterModel: r.attempt.afterModel,
          responseTimeMs: r.attempt.responseTimeMs,
        });
        const fb = B.buildFeedbackFor(r.task, r.record)!;
        record('sentence_feedback_viewed', 'build', { taskId: r.task.id, feedback: fb.kind, problem });
        let next: AppState = { ...data, build: r.state };
        next = addResponse(next, key, n, r.attempt);
        if (r.attempt.correct && !r.attempt.afterModel) next = { ...next, vocabulary: recordSentenceUse(next.vocabulary, data.learner.learnerId, r.task.wordIds) };
        if (r.attempt.correct) {
          const full = n === 1 && r.attempt.hintLevel === 0;
          next = { ...next, rewards: { ...next.rewards, xp: next.rewards.xp + (full ? XP.practiceFull : XP.practiceReduced) } };
        }
        commit(next);
      },

      buildNext() {
        const data = get().data;
        if (!data.build) return;
        const build = B.nextTask(data.build, new Date().toISOString());
        if (build === data.build) return;
        let next: AppState = { ...data, build };
        next = completeIfReady(next, 'build', B.buildReady(build), 'build_completed', { sentencesBuilt: B.correctlyBuiltCount(build), tasksDone: Object.values(build.records).filter((r) => r.closed).length }, XP.buildComplete);
        commit(next);
      },

      setChoice(field, value) {
        const data = get().data;
        if (!data.learner) return;
        const choices = { ...(data.personalise.choices ?? DEFAULT_CHOICES), [field]: value };
        // Free text never goes into evidence: only whether it was given.
        const code = field === 'cardName' || field === 'foodNote' ? { provided: value !== null } : { value: value as string | number };
        record('profile_choice_changed', 'personalise', { field, ...code });
        commit({ ...data, personalise: { choices, cardGeneratedAt: null } });
      },

      generateMissionCard() {
        const data = get().data;
        const choices = data.personalise.choices ?? DEFAULT_CHOICES;
        if (!data.learner || checkChoices(choices).length > 0) return false;
        const first = data.personalise.cardGeneratedAt === null && !data.cycle.completed.personalise;
        record('mission_card_generated', 'personalise', { backupMealId: choices.backupMealId, drinkId: choices.drinkId, spice: choices.spice, budget: choices.budget, hasCardName: choices.cardName !== null, hasFoodNote: choices.foodNote !== null });
        const rewards = first ? { ...data.rewards, xp: data.rewards.xp + XP.missionCard } : data.rewards;
        commit({ ...data, rewards, personalise: { choices, cardGeneratedAt: new Date().toISOString() } });
        return true;
      },

      confirmMissionCard() {
        const data = get().data;
        if (!data.personalise.cardGeneratedAt || !data.personalise.choices) return;
        const c = data.personalise.choices;
        commit(completeIfReady(data, 'personalise', true, 'personalise_completed', { backupMealId: c.backupMealId, drinkId: c.drinkId, spice: c.spice, budget: c.budget }, XP.personaliseComplete));
      },

      async createPairRoom() {
        const data = get().data;
        if (!data.learner || !data.cycle.completed.personalise || data.pair.room) return;
        const room = await pairService.createRoom(data.learner.learnerId, new Date());
        record('pair_room_created', 'interact', { mode: room.mode });
        const now = get().data; // state may have changed while hashing
        commit({ ...now, pair: { room, mission: null } });
      },

      joinPairRoom(code) {
        const data = get().data;
        const room = data.pair.room;
        if (!room) return 'CLOSED';
        const r = pairService.joinRoom(room, code, crypto.randomUUID(), new Date());
        if (!r.ok) {
          commit({ ...data, pair: { ...data.pair, room: r.room } });
          return r.error;
        }
        const choices = data.personalise.choices ?? DEFAULT_CHOICES;
        const mission = M.createMission(cardFromChoices(choices));
        record('pair_joined', 'interact', { mode: r.room.mode });
        record('role_assigned', 'interact', { round: 1, player: 'p1', role: 'customer' });
        record('role_assigned', 'interact', { round: 1, player: 'p2', role: 'vendor' });
        commit({ ...data, pair: { room: r.room, mission } });
        return null;
      },

      briefingNext() {
        const data = get().data;
        const m = data.pair.mission;
        if (!m) return;
        const r = M.briefingNext(m);
        if (r.ok) commit({ ...data, pair: { ...data.pair, mission: r.state } });
      },

      missionHint() {
        const data = get().data;
        const m = data.pair.mission;
        if (!m) return;
        const t = M.openTurn(m);
        const r = M.requestHint(m);
        if (!r.ok || !t) return;
        record('hint_requested', 'interact', { activityId: t.turnId, round: M.currentRound(m).round, role: t.speaker, level: r.state.level });
        commit({ ...data, pair: { ...data.pair, mission: r.state.mission } });
      },

      missionSpoken() {
        const data = get().data;
        const m = data.pair.mission;
        if (!m) return;
        const r = M.markSpoken(m, new Date().toISOString());
        if (r.ok) commit({ ...data, pair: { ...data.pair, mission: r.state } });
      },

      missionConfirm(value) {
        const data = get().data;
        const m = data.pair.mission;
        const t = m && M.openTurn(m);
        if (!m || !t) return;
        const at = new Date().toISOString();
        const round = M.currentRound(m);
        const r = M.confirm(m, value, at);
        if (!r.ok) return;
        const def = turnDef(t.turnId);
        const n = r.state.record.attempts.length;
        // Interaction evidence, not a speaking score (spec §9.2): who spoke, which function, help used, whether the listener understood.
        record('speaking_turn_marked', 'interact', { round: round.round, turnId: t.turnId, fn: def.fn, speakerRole: t.speaker, speaker: M.playerFor(round, t.speaker), hintLevel: t.hintLevel, attempt: n, listenerCorrect: r.state.correct, revealed: false });
        let next: AppState = { ...data, pair: { ...data.pair, mission: r.state.mission } };
        next = addResponse(next, `M${round.round}-${t.turnId}-${t.seq}`, n, { value, correct: r.state.correct, hintLevel: t.hintLevel, responseTimeMs: 0, at });
        if (r.state.correct) next = { ...next, rewards: { ...next.rewards, xp: next.rewards.xp + XP.speakingTurn } };
        commit(afterTurn(next, m));
      },

      missionReveal() {
        const data = get().data;
        const m = data.pair.mission;
        const t = m && M.openTurn(m);
        if (!m || !t) return;
        const round = M.currentRound(m);
        const r = M.reveal(m, new Date().toISOString());
        if (!r.ok) return;
        record('speaking_turn_marked', 'interact', { round: round.round, turnId: t.turnId, fn: turnDef(t.turnId).fn, speakerRole: t.speaker, speaker: M.playerFor(round, t.speaker), hintLevel: t.hintLevel, attempt: t.attempts.length, listenerCorrect: false, revealed: true });
        const next: AppState = { ...data, pair: { ...data.pair, mission: r.state.mission }, rewards: { ...data.rewards, xp: data.rewards.xp + XP.speakingTurnRevealed } };
        commit(afterTurn(next, m));
      },

      swapRoles() {
        const data = get().data;
        const m = data.pair.mission;
        if (!m) return;
        const r = M.swapRoles(m, DEFAULT_CUSTOMER_CARD);
        if (!r.ok) return;
        record('roles_swapped', 'interact', { round: 2 });
        record('role_assigned', 'interact', { round: 2, player: 'p2', role: 'customer' });
        record('role_assigned', 'interact', { round: 2, player: 'p1', role: 'vendor' });
        commit({ ...data, pair: { ...data.pair, mission: r.state } });
      },
    };

    // Declared after `return` but hoisted: evidence when a round ends, and Interact completion when both roles are done.
    function afterTurn(next: AppState, before: M.MissionState): AppState {
      const m = next.pair.mission;
      if (!m) return next;
      const r = M.currentRound(m);
      const was = before.rounds[r.round - 1];
      if (!r.result || was?.result) return next;
      const failures = r.result.failures;
      record('mission_result_submitted', 'interact', { round: r.round, ok: r.result.ok, mealId: r.selection.mealId, drinkId: r.selection.drinkId, total: r.result.total, payment: r.selection.payment, change: r.result.change, failure: failures[0] ?? null });
      if (r.result.ok) {
        record('role_completed', 'interact', { round: r.round, player: r.customer, role: 'customer' });
        record('role_completed', 'interact', { round: r.round, player: M.other(r.customer), role: 'vendor' });
      }
      if (!m.completedAt) return next;
      // The mission is over: close the room so its code can no longer be joined.
      if (next.pair.room) next = { ...next, pair: { ...next.pair, room: pairService.closeRoom(next.pair.room) } };
      const turns = m.rounds.flatMap((x) => x.turns);
      const done = completeIfReady(next, 'interact', M.bothRolesDone(m), 'interact_completed', { rounds: m.rounds.length, turns: turns.length, revealedTurns: turns.filter((t) => t.revealed).length }, XP.interactComplete);
      // Both roles completed: a star (spec §11), motivation only.
      return done === next ? done : { ...done, rewards: { ...done.rewards, stars: Math.min(3, done.rewards.stars + 1) } };
    }

    // Declared after `return` but hoisted: one ActivityResponse per committed attempt (spec §13).
    function addResponse(data: AppState, activityId: string, attemptNumber: number, a: { value: string; correct: boolean; hintLevel: number; responseTimeMs: number; at: string }): AppState {
      if (!data.session) return data;
      const r: ActivityResponse = {
        responseId: crypto.randomUUID(),
        sessionId: data.session.sessionId,
        activityId,
        attemptNumber,
        responseValue: a.value,
        correct: a.correct,
        hintLevel: a.hintLevel,
        responseTimeMs: a.responseTimeMs,
        createdAt: a.at,
      };
      return { ...data, responses: [...data.responses, r].slice(-MAX_RESPONSES) };
    }

    // Declared after `return` but hoisted: completes Notice once all ten words are exposed.
    function afterExposure(next: AppState) {
      commit(completeIfReady(next, 'notice', noticeReady(next.vocabulary), 'notice_completed', { wordsExposed: exposedCount(next.vocabulary) }, XP.noticeComplete));
    }
  });

export const useApp = createAppStore();

/** Title shown in the browser tab for the current screen. */
export const screenTitle = (s: ScreenId) => SCREEN_META[s].title;
