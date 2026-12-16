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
import { exposedCount, noticeReady, openCard, recordAudio, recordExampleDwell, recordInteractionUse, recordRetention, recordRetrieval, recordSentenceUse, recordTransferUse } from '../learning/vocabulary/exposure';
import { afterImmediate, dueWords, openLessonEnd, recordReview } from '../learning/review/scheduler';
import * as T from '../learning/transfer/transfer';
import type { TransferDetails } from '../learning/transfer/transfer';
import type { CanDoId, CanDoLevel, PartnerType } from '../missions/map01-canteen/transfer';
import * as R from '../learning/retrieval/retrieval';
import * as B from '../learning/build/builder';
import * as M from '../learning/mission/mission';
import { turnWords } from '../learning/mission/turnWords';
import { cardFromChoices, checkChoices, DEFAULT_CHOICES, DEFAULT_CUSTOMER_CARD, type PersonalChoices } from '../learning/personalise/personalise';
import { turn as turnDef } from '../missions/map01-canteen/interaction';
import { LocalPassAndPlayAdapter, type JoinError, type PairRoomService } from '../pair/pairRoom';
import { word, type WordId } from '../missions/map01-canteen/content';
import { XP } from '../rewards/xp';
import * as S from '../assessment/speakingEvidence';
import { defaultAudioStore, type AudioStore } from '../audio/audioStore';
import { buildReport, reportFileName, type LearnerReport } from '../report/report';
import { readRecordingApproval } from '../assessment/recordingApproval';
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
  retrievalItemShown(which?: PracticeKind): void;
  retrievalHint(which?: PracticeKind): void;
  retrievalAudioFallback(which?: PracticeKind): void;
  retrievalAnswer(value: string, responseTimeMs: number, which?: PracticeKind): void;
  retrievalRetry(which?: PracticeKind): void;
  retrievalNext(which?: PracticeKind): void;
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
  // Stage 7 Transfer (Phase 07)
  transferPartner(type: PartnerType): void;
  transferDetail<K extends keyof TransferDetails>(key: K, value: TransferDetails[K]): void;
  /** Confirm the plan (≥ 2 changed details). Returns the errors, or [] when saved. */
  transferPlan(): T.PlanError[];
  transferShowSentences(): void;
  transferEvidence(e: { functionsDone: T.TransferFunction[]; partnerConfirmed: boolean }): T.EvidenceError[];
  /** Can-do reflection. `comment` must already be cleaned with `cleanText(…, 'comment')`. Completes Transfer and the map. */
  submitReflection(levels: Partial<Record<CanDoId, CanDoLevel>>, comment: string | null): T.ReflectionError[];
  // Spaced review (spec §10.2)
  /** Start (or resume) a review of the words due today. False when nothing is due. */
  startReview(): boolean;
  closeReview(): void;
  // Speaking evidence and Learning Report (Phase 08)
  /** The learner's recording choice. Refusing deletes any recording; every other route stays open (spec §20.3 scenario 9). */
  /** The teacher has turned recording on for this device (Gate 08, option C). Read fresh each time. */
  recordingApproved(): boolean;
  /** 'granted' is ignored unless recording is approved on this device; 'refused' always works (and deletes recordings). */
  setRecordingConsent(choice: 'granted' | 'refused'): Promise<void>;
  /** Add evidence. A recording is saved to this device's audio store only, never uploaded. Returns the errors, or [] when saved. */
  addSpeakingEvidence(input: S.EvidenceInput, recording?: Blob): Promise<S.EvidenceError[]>;
  deleteSpeakingEvidence(evidenceId: string): Promise<void>;
  /** Play back the learner's own recording (this device only). */
  loadRecording(evidenceId: string): Promise<Blob | null>;
  setShowNameToTeacher(show: boolean): void;
  /** The learner's report as an export file for their teacher (D4). Records that it was exported. */
  exportReport(): { report: LearnerReport; json: string; fileName: string } | null;
  /** Read-only access to the local evidence log (tests, teacher export later). */
  evidence: EvidenceRecorder;
}

/** Which practice set a retrieval action works on: Stage 3 Retrieve, or a spaced review session. */
export const REFLECTION_BADGE = 'map01-reflection';
export type PracticeKind = 'retrieve' | 'review';

export function describeNavError(e: NavError): string {
  switch (e.code) {
    case 'STAGE_LOCKED':
      return `${STAGE_META[e.stage].label} is locked. Finish the earlier stages first.`;
    case 'NEEDS_LEARNER':
      return 'Please start your profile first.';
    case 'STAGE_NOT_DONE':
      return `${SCREEN_META[e.screen].title} opens after you finish ${STAGE_META[e.stage].label}.`;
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

export const createAppStore = (storage: KeyValueStore | null = browserStore(), audio: AudioStore = defaultAudioStore()) =>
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

    const practiceSet = (data: AppState, which: PracticeKind) => (which === 'review' ? data.review.session : data.retrieve);
    const putPractice = (data: AppState, which: PracticeKind, st: R.RetrieveState): AppState => (which === 'review' ? { ...data, review: { ...data.review, session: st } } : { ...data, retrieve: st });
    /** Review items are retrieval evidence too; the payload says it was a spaced review and which step. */
    const modeOf = (data: AppState, which: PracticeKind, wordId: WordId): EventPayload => (which === 'review' ? { mode: 'review', reviewStep: data.review.words[wordId]?.step ?? null } : {});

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
        void audio.clear().catch(() => undefined);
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

      retrievalItemShown(which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        const item = st && R.currentItem(st);
        if (!st || !item || R.recordOf(st, item.id).startedAt) return;
        record('retrieval_item_started', 'retrieve', { itemId: item.id, wordId: item.wordId, itemType: item.type, revisit: item.revisit, round: st.round, ...modeOf(data, which, item.wordId) });
        commit(putPractice(data, which, R.startItem(st, new Date().toISOString())));
      },

      retrievalHint(which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        const item = st && R.currentItem(st);
        if (!st || !item) return;
        const r = R.requestHint(st);
        if (!r) return;
        record('hint_requested', 'retrieve', { activityId: item.id, wordId: item.wordId, level: r.level, ...modeOf(data, which, item.wordId) });
        commit(putPractice(data, which, r.state));
      },

      retrievalAudioFallback(which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        if (!st) return;
        commit(putPractice(data, which, R.chooseAudioFallback(st)));
      },

      retrievalAnswer(raw, responseTimeMs, which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        const item = st && R.currentItem(st);
        if (!st || !item || !data.learner) return;
        // Typed answers are kept only as a normalised a–z word; anything else is stored as "other" (no free text).
        const value = item.type === 'typed-recall' ? (/^[a-z]{1,20}$/.test(R.normaliseTyped(raw)) ? R.normaliseTyped(raw) : 'other') : raw;
        const now = new Date();
        const at = now.toISOString();
        const r = R.commit(st, value, at, responseTimeMs);
        if (!r.ok) return;
        const n = r.record.attempts.length;
        const rec = r.record;
        const fallback = item.type === 'audio-to-word' && rec.audioFallback;
        const mode = modeOf(data, which, item.wordId);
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
          ...mode,
        });
        const fb = R.feedbackFor(rec)!;
        record('retrieval_feedback_viewed', 'retrieve', { itemId: item.id, feedback: fb.kind, ...mode });
        const unaidedFirst = n === 1 && r.attempt.correct && r.attempt.hintLevel === 0;
        const dimension = fallback ? 'meaningRecognised' : R.TYPE_DIMENSION[item.type];
        let next: AppState = putPractice(data, which, r.state);
        next = { ...next, vocabulary: recordRetrieval(next.vocabulary, data.learner.learnerId, item.wordId, { correct: r.attempt.correct, at, unaidedFirst, dimension }) };
        if (which === 'review' && n === 1) {
          // The first attempt decides the next review date (spec §10.2).
          const w = next.review.words[item.wordId];
          if (w) {
            const rv = recordReview(w, unaidedFirst, now);
            next = { ...next, review: { ...next.review, words: { ...next.review.words, [item.wordId]: rv.word } }, vocabulary: recordRetention(next.vocabulary, data.learner.learnerId, item.wordId, at, rv.retained) };
            record('review_scheduled', 'retrieve', { wordId: item.wordId, reviewed: w.step, correct: unaidedFirst, nextStep: rv.word.step, dueOn: rv.word.dueOn, retained: rv.retained });
          }
        }
        next = addResponse(next, item.id, n, { ...r.attempt });
        if (r.attempt.correct) next = { ...next, rewards: { ...next.rewards, xp: next.rewards.xp + (unaidedFirst ? XP.practiceFull : XP.practiceReduced) } };
        commit(next);
      },

      retrievalRetry(which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        const item = st && R.currentItem(st);
        if (!st || !item) return;
        const rec = R.recordOf(st, item.id);
        if (rec.closed || rec.attempts.length === 0) return;
        record('retrieval_retried', 'retrieve', { itemId: item.id, wordId: item.wordId, attemptNumber: rec.attempts.length + 1, modelShown: R.modelShown(rec), ...modeOf(data, which, item.wordId) });
      },

      retrievalNext(which = 'retrieve') {
        const data = get().data;
        const st = practiceSet(data, which);
        if (!st) return;
        const moved = R.next(st, new Date().toISOString());
        if (moved === st) return;
        let next: AppState = putPractice(data, which, moved);
        if (which === 'retrieve' && moved.finishedAt) {
          const sum = R.summarise(moved);
          const before = next;
          next = completeIfReady(next, 'retrieve', true, 'retrieve_completed', { items: sum.items, firstAttemptCorrect: sum.firstAttemptCorrect, unaidedFirstAttempt: sum.unaidedFirstAttempt, hintsUsed: sum.hintsUsed, round: moved.round }, XP.retrieveComplete);
          // Retrieve is the immediate review (spec §10.2); every word now waits for the end-of-lesson review.
          if (next !== before) next = { ...next, review: { ...next.review, words: afterImmediate(next.review.words, moved.finishedAt) } };
        }
        commit(next);
      },

      retrievalReplay() {
        const data = get().data;
        const st = data.retrieve;
        if (!st || !st.finishedAt || !data.session) return;
        commit({ ...data, retrieve: R.createRetrieveSet(data.session.sessionId, st.round + 1) });
      },

      startReview() {
        const data = get().data;
        if (!data.session || !data.learner) return false;
        if (data.review.session && !data.review.session.finishedAt) return true;
        const due = dueWords(data.review.words, new Date());
        if (due.length === 0) return false;
        const round = data.review.sessionStep.round + 1;
        commit({ ...data, review: { ...data.review, session: R.createReviewSet(data.learner.learnerId, due, round), sessionStep: { round } } });
        return true;
      },

      recordingApproved() {
        return readRecordingApproval(storage) !== null;
      },

      async setRecordingConsent(choice) {
        const data = get().data;
        if (!data.learner) return;
        if (choice === 'granted' && !readRecordingApproval(storage)) return;
        const at = new Date().toISOString();
        const r = S.setConsent(data.speaking, choice, at);
        for (const ref of r.audioRefs) await audio.delete(ref).catch(() => undefined);
        record('recording_consent_changed', 'interact', { choice, recordingsDeleted: r.audioRefs.length });
        if (r.audioRefs.length) record('speaking_evidence_deleted', 'interact', { mode: 'optional_audio', reason: 'consent-refused', count: r.audioRefs.length });
        commit({ ...get().data, speaking: r.state });
      },

      async addSpeakingEvidence(input, recording) {
        const data = get().data;
        if (!data.learner || !data.session) return ['NOT_READY'];
        const errors = S.checkEvidence(data.speaking, !!data.cycle.completed.interact, input);
        if (input.mode === 'optional_audio' && !readRecordingApproval(storage)) errors.push('NOT_APPROVED');
        if (input.mode === 'optional_audio' && !recording) errors.push('NO_RECORDING');
        if (errors.length) return [...new Set(errors)];
        const evidenceId = crypto.randomUUID();
        const at = new Date().toISOString();
        const before = S.activeRecording(data.speaking);
        if (input.mode === 'optional_audio' && recording) {
          try {
            await audio.put(`local:${evidenceId}`, recording);
          } catch {
            return ['NO_RECORDING'];
          }
          // Re-record: the previous recording is removed from the device.
          if (before?.localOrRemoteReference) await audio.delete(before.localOrRemoteReference).catch(() => undefined);
        }
        const fresh = get().data;
        const speaking = S.addEvidence(fresh.speaking, { evidenceId, learnerId: data.learner.learnerId, sessionId: data.session.sessionId }, input, at);
        const ev = speaking.evidence.at(-1)!;
        if (before && input.mode === 'optional_audio') record('speaking_evidence_deleted', 'interact', { mode: 'optional_audio', reason: 're-record', count: 1 });
        record('speaking_evidence_added', 'interact', {
          evidenceId,
          mode: ev.mode,
          consentStatus: ev.consentStatus,
          durationSeconds: ev.durationSeconds,
          peerChecks: ev.peerChecks.length,
          selfConfirmed: ev.selfConfirmed,
          stored: ev.localOrRemoteReference ? 'device' : 'none',
        });
        commit({ ...fresh, speaking });
        return [];
      },

      async deleteSpeakingEvidence(evidenceId) {
        const data = get().data;
        const r = S.deleteEvidence(data.speaking, evidenceId, new Date().toISOString());
        if (r.state === data.speaking) return;
        if (r.audioRef) await audio.delete(r.audioRef).catch(() => undefined);
        const mode = data.speaking.evidence.find((x) => x.evidenceId === evidenceId)!.mode;
        record('speaking_evidence_deleted', 'interact', { evidenceId, mode, reason: 'learner', count: 1 });
        commit({ ...get().data, speaking: r.state });
      },

      async loadRecording(evidenceId) {
        const ev = S.activeEvidence(get().data.speaking).find((x) => x.evidenceId === evidenceId);
        return ev?.localOrRemoteReference ? audio.get(ev.localOrRemoteReference).catch(() => null) : null;
      },

      setShowNameToTeacher(show) {
        const data = get().data;
        commit({ ...data, speaking: { ...data.speaking, showNameToTeacher: show } });
      },

      exportReport() {
        const data = get().data;
        const report = buildReport(data);
        if (!report) return null;
        record('learning_report_exported', data.cycle.current, { mapCompleted: report.progress.mapCompleted, nameIncluded: report.displayName !== null });
        return { report, json: JSON.stringify(report, null, 2), fileName: reportFileName(report) };
      },

      closeReview() {
        const data = get().data;
        if (!data.review.session?.finishedAt) return;
        commit({ ...data, review: { ...data.review, session: null } });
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
        // Words really used in a turn the listener understood (spec §10.3). A revealed turn does not count.
        if (r.state.correct && data.learner) next = { ...next, vocabulary: recordInteractionUse(next.vocabulary, data.learner.learnerId, turnWords(t.turnId, value)) };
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

      transferPartner(type) {
        const data = get().data;
        if (!data.learner || !data.cycle.completed.interact) return;
        record('transfer_partner_selected', 'transfer', { partnerType: type, classroom: type === 'classroom' });
        commit({ ...data, transfer: { ...data.transfer, partnerType: type, plannedAt: null } });
      },

      transferDetail(key, value) {
        const data = get().data;
        if (!data.learner || data.transfer.evidence) return;
        commit({ ...data, transfer: { ...data.transfer, details: { ...data.transfer.details, [key]: value }, plannedAt: null } });
      },

      transferPlan() {
        const data = get().data;
        const t = data.transfer;
        const personal = data.personalise.choices?.budget ?? null;
        const errors = T.checkPlan(t.partnerType, t.details, personal);
        if (errors.length || !t.partnerType) return errors.length ? errors : ['NO_PARTNER'];
        const changed = T.changedDetails(t.partnerType, t.details, personal);
        record('transfer_details_changed', 'transfer', {
          changedCount: changed.length,
          changed: changed.join('.'),
          partnerType: t.partnerType,
          place: t.details.place,
          food: t.details.food,
          drink: t.details.drink,
          budget: t.details.budget,
          soldOut: t.details.soldOut,
        });
        commit({ ...data, transfer: { ...t, plannedAt: new Date().toISOString() } });
        return [];
      },

      transferShowSentences() {
        const data = get().data;
        if (!data.transfer.plannedAt || data.transfer.sentencesShown) return;
        record('hint_requested', 'transfer', { activityId: 'transfer-talk-card', level: 2 });
        commit({ ...data, transfer: { ...data.transfer, sentencesShown: true } });
      },

      transferEvidence(e) {
        const data = get().data;
        const t = data.transfer;
        if (!data.learner || !t.plannedAt || !t.partnerType) return ['NOT_PLANNED'];
        if (t.evidence) return [];
        const steps = T.talkCard(t.details);
        const errors = T.checkEvidence(steps, e);
        if (errors.length) return errors;
        const evidence: T.TransferEvidence = { mode: t.partnerType === 'classroom' ? 'classroom' : 'partner', functionsDone: T.TRANSFER_FUNCTIONS.filter((f) => e.functionsDone.includes(f)), partnerConfirmed: true, talkCardUsed: t.sentencesShown, addedAt: new Date().toISOString() };
        record('transfer_evidence_added', 'transfer', {
          mode: evidence.mode,
          partnerType: t.partnerType,
          functions: evidence.functionsDone.length,
          functionsDone: evidence.functionsDone.join('.'),
          partnerConfirmed: true,
          talkCardUsed: evidence.talkCardUsed,
        });
        const vocabulary = recordTransferUse(data.vocabulary, data.learner.learnerId, T.wordsUsed(steps, evidence.functionsDone));
        // Transfer challenge: a star (spec §11). The classroom activity earns exactly the same.
        const rewards = { ...data.rewards, xp: data.rewards.xp + XP.transferEvidence, stars: Math.min(3, data.rewards.stars + 1) };
        commit({ ...data, vocabulary, rewards, transfer: { ...t, evidence } });
        return [];
      },

      submitReflection(levels, comment) {
        const data = get().data;
        const t = data.transfer;
        if (!data.learner || !data.session || !t.evidence || !t.partnerType) return ['INCOMPLETE'];
        const errors = T.checkReflection(levels);
        if (errors.length) return errors;
        const canDo = levels as Record<CanDoId, CanDoLevel>;
        const reflection: T.Reflection = {
          reflectionId: crypto.randomUUID(),
          learnerId: data.learner.learnerId,
          sessionId: data.session.sessionId,
          canDoResponses: { cd0: canDo.cd0, cd1: canDo.cd1, cd2: canDo.cd2, cd3: canDo.cd3, cd4: canDo.cd4, cd5: canDo.cd5 },
          transferPartnerType: t.partnerType,
          changedDetails: T.changedDetails(t.partnerType, t.details, data.personalise.choices?.budget ?? null),
          learnerComment: comment,
          submittedAt: new Date().toISOString(),
        };
        // The self-assessment is stored apart from XP and from any score; the comment never goes into evidence.
        let next: AppState = { ...data, reflections: [...data.reflections, reflection].slice(-20) };
        const payload: EventPayload = { ...reflection.canDoResponses, commentProvided: comment !== null, partnerType: t.partnerType, reflectionNumber: next.reflections.length };
        if (!data.cycle.completed.transfer) {
          next = completeIfReady(next, 'transfer', true, 'can_do_reflected', payload, XP.reflection);
          // Reflection: a completion badge (spec §11), whatever the answers are.
          if (!next.rewards.badges.includes(REFLECTION_BADGE)) next = { ...next, rewards: { ...next.rewards, badges: [...next.rewards.badges, REFLECTION_BADGE] } };
          if (next.cycle.mapCompleted) {
            record('map_completed', 'transfer', { stagesCompleted: 7, stars: next.rewards.stars, partnerType: t.partnerType });
            if (next.session) next = { ...next, session: { ...next.session, completedAt: new Date().toISOString() } };
          }
        } else {
          record('can_do_reflected', 'transfer', payload);
        }
        commit(next);
        return [];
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
      if (done === next) return done;
      // Near the end of the lesson: the end-of-lesson review becomes due (spec §10.2).
      const lessonEnd = openLessonEnd(done.review.words, new Date());
      for (const id of lessonEnd.scheduled) record('review_scheduled', 'interact', { wordId: id, nextStep: 'lesson-end', dueOn: lessonEnd.words[id]!.dueOn });
      // Both roles completed: a star (spec §11), motivation only.
      return { ...done, review: { ...done.review, words: lessonEnd.words }, rewards: { ...done.rewards, stars: Math.min(3, done.rewards.stars + 1) } };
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
