/**
 * Stage 3 Retrieve (spec §3.4, §5, §10.1). Pure TypeScript.
 *
 * - A set of 15 items: one per word (10) + 5 delayed revisits of earlier words
 *   with a different item type (Gate 01 default). Order is shuffled per round,
 *   never the taught order W01…W10.
 * - The answer key never reaches the UI before the learner commits: the UI gets
 *   `presentItem(item)`, which has no `answer`.
 * - Every attempt is kept. First attempt and latest attempt are separate.
 * - Feedback ladder (spec §5): 1st wrong → focused clue + retry; 2nd wrong →
 *   model shown + retry; after the model a correct choice closes the item but
 *   is not counted as unaided.
 */
import { CLOZES, clozeFor } from '../../missions/map01-canteen/practice';
import { WORD_IDS, word, type WordId } from '../../missions/map01-canteen/content';
import { masterRecord } from '../../missions/map01-canteen/vocabularyMaster';
import { hashSeed, rng, shuffle } from '../random';

export const RETRIEVAL_TYPES = ['meaning-to-word', 'typed-recall', 'word-to-meaning', 'word-to-object', 'audio-to-word', 'cloze'] as const;
export type RetrievalType = (typeof RETRIEVAL_TYPES)[number];
/** Mastery dimension (spec §10.3) that an unaided first-attempt success on this type shows. */
export const TYPE_DIMENSION: Record<RetrievalType, 'meaningRecognised' | 'formRetrieved' | 'audioRecognised'> = {
  'meaning-to-word': 'meaningRecognised',
  'word-to-meaning': 'meaningRecognised',
  'word-to-object': 'meaningRecognised',
  cloze: 'meaningRecognised',
  'typed-recall': 'formRetrieved',
  'audio-to-word': 'audioRecognised',
};

export const SET_SIZE = 15;
export const REVISITS = 5;
export const MAX_HINT = 1;

export interface RetrievalItem {
  id: string; // e.g. "R1-07"
  wordId: WordId;
  type: RetrievalType;
  /** Word ids offered as options (choice types); empty for typed recall. */
  options: WordId[];
  revisit: boolean;
}

export interface Attempt {
  value: string;
  correct: boolean;
  hintLevel: number;
  /** True if the model answer was visible when this attempt was made. */
  afterModel: boolean;
  responseTimeMs: number;
  at: string;
}

export interface ItemRecord {
  startedAt: string | null;
  hintLevel: number;
  attempts: Attempt[];
  closed: boolean;
  /** The learner could not listen and asked for the written prompt instead (audio items). */
  audioFallback: boolean;
}

export interface RetrieveState {
  round: number;
  seed: number;
  items: RetrievalItem[];
  index: number;
  records: Record<string, ItemRecord>;
  finishedAt: string | null;
}

/**
 * What the UI may show before commitment. It carries the prompt content only,
 * never the target word id, and options are plain word ids in shuffled order
 * with nothing marking the right one.
 */
export interface ItemView {
  id: string;
  type: RetrievalType;
  revisit: boolean;
  /** Thai meaning shown as the prompt (meaning-to-word, typed-recall). */
  promptTh?: string;
  /** English word shown as the prompt (word-to-meaning, word-to-object). */
  promptEn?: string;
  /** Scene object icon shown with the Thai prompt (typed-recall). */
  promptObjectId?: string;
  /** Text spoken for audio-to-word. Not displayed before commitment. */
  audioText?: string;
  /** Sentence with one ___ (cloze). */
  sentence?: string;
  options: WordId[];
}
const PRIMARY_MIX: RetrievalType[] = ['meaning-to-word', 'meaning-to-word', 'typed-recall', 'typed-recall', 'word-to-meaning', 'word-to-meaning', 'word-to-object', 'audio-to-word', 'cloze', 'cloze'];

function optionsFor(type: RetrievalType, id: WordId, rand: () => number): WordId[] {
  if (type === 'typed-recall') return [];
  if (type === 'cloze') return shuffle(clozeFor(id).options, rand);
  const others = shuffle(WORD_IDS.filter((w) => w !== id), rand).slice(0, 3);
  return shuffle([id, ...others], rand);
}

export function createRetrieveSet(seedText: string, round = 1): RetrieveState {
  const seed = hashSeed(`${seedText}:retrieve:${round}`);
  const rand = rng(seed);
  let order = shuffle(WORD_IDS, rand);
  // Never present the words in exactly the taught order.
  if (order.every((w, i) => w === WORD_IDS[i])) order = [...order.slice(1), order[0]!];
  const types = shuffle(PRIMARY_MIX, rand);
  const primary: RetrievalItem[] = order.map((wordId, i) => ({ id: '', wordId, type: types[i]!, options: [], revisit: false }));
  // Delayed revisits: words from the first half of the set, tested again at the end with another type.
  const revisitWords = shuffle(order.slice(0, 7), rand).slice(0, REVISITS);
  const revisits: RetrievalItem[] = revisitWords.map((wordId) => {
    const first = primary.find((p) => p.wordId === wordId)!.type;
    const alt = shuffle(RETRIEVAL_TYPES.filter((t) => t !== first), rand)[0]!;
    return { id: '', wordId, type: alt, options: [], revisit: true };
  });
  const items = [...primary, ...revisits].map((it, i) => ({ ...it, id: `R${round}-${String(i + 1).padStart(2, '0')}`, options: optionsFor(it.type, it.wordId, rand) }));
  return { round, seed, items, index: 0, records: {}, finishedAt: null };
}

/**
 * A spaced-review set (spec §10.2): one item for each due word, in a shuffled
 * order. Review favours productive recall: about half the items are typed
 * recall or listening; the rest rotate through the other types.
 */
export function createReviewSet(seedText: string, wordIds: readonly WordId[], round: number): RetrieveState {
  const seed = hashSeed(`${seedText}:review:${round}`);
  const rand = rng(seed);
  const order = shuffle(wordIds, rand);
  const mix: RetrievalType[] = ['typed-recall', 'meaning-to-word', 'audio-to-word', 'cloze', 'word-to-meaning', 'typed-recall', 'word-to-object'];
  const start = Math.floor(rand() * mix.length);
  const items = order.map((wordId, i) => {
    const type = mix[(start + i) % mix.length]!;
    return { id: `V${round}-${String(i + 1).padStart(2, '0')}`, wordId, type, options: optionsFor(type, wordId, rand), revisit: false };
  });
  return { round, seed, items, index: 0, records: {}, finishedAt: items.length ? null : new Date(0).toISOString() };
}

export function presentItem(item: RetrievalItem): ItemView {
  const w = word(item.wordId);
  const base = { id: item.id, type: item.type, revisit: item.revisit, options: item.options };
  switch (item.type) {
    case 'meaning-to-word':
      return { ...base, promptTh: w.th };
    case 'typed-recall':
      return { ...base, promptTh: w.th, promptObjectId: w.sceneObjectId };
    case 'word-to-meaning':
    case 'word-to-object':
      return { ...base, promptEn: w.en };
    case 'audio-to-word':
      return { ...base, audioText: w.en };
    case 'cloze':
      return { ...base, sentence: clozeFor(item.wordId).text };
  }
}

/** Typed answers: case, spaces and a final full stop are ignored; spelling must be exact. */
export const normaliseTyped = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]$/, '');

export function isCorrect(item: RetrievalItem, value: string): boolean {
  if (item.type === 'typed-recall') {
    // STEP 02 owner decision: approved variants from the vocabulary master are also correct (W03: "noodle").
    const typed = normaliseTyped(value);
    return typed === word(item.wordId).en.toLowerCase() || masterRecord(item.wordId).typedRecallVariants.includes(typed);
  }
  return value === item.wordId;
}

const emptyRecord = (): ItemRecord => ({ startedAt: null, hintLevel: 0, attempts: [], closed: false, audioFallback: false });
export const recordOf = (s: RetrieveState, id: string): ItemRecord => s.records[id] ?? emptyRecord();
export const currentItem = (s: RetrieveState): RetrievalItem | null => s.items[s.index] ?? null;

const put = (s: RetrieveState, id: string, r: ItemRecord): RetrieveState => ({ ...s, records: { ...s.records, [id]: r } });

export function startItem(s: RetrieveState, at: string): RetrieveState {
  const item = currentItem(s);
  if (!item) return s;
  const r = recordOf(s, item.id);
  return r.startedAt ? s : put(s, item.id, { ...r, startedAt: at });
}

export function requestHint(s: RetrieveState): { state: RetrieveState; level: number } | null {
  const item = currentItem(s);
  if (!item) return null;
  const r = recordOf(s, item.id);
  if (r.closed || r.hintLevel >= MAX_HINT) return null;
  const level = r.hintLevel + 1;
  return { state: put(s, item.id, { ...r, hintLevel: level }), level };
}

export function chooseAudioFallback(s: RetrieveState): RetrieveState {
  const item = currentItem(s);
  if (!item || item.type !== 'audio-to-word') return s;
  return put(s, item.id, { ...recordOf(s, item.id), audioFallback: true });
}

/** Where the learner is on the feedback ladder after the latest attempt. */
export type Feedback =
  | { kind: 'correct'; firstTry: boolean; unaided: boolean }
  | { kind: 'clue' } // 1st wrong: focused clue, try again
  | { kind: 'model' }; // 2nd+ wrong: the answer is shown, choose it yourself

export function feedbackFor(r: ItemRecord): Feedback | null {
  const last = r.attempts.at(-1);
  if (!last) return null;
  if (last.correct) return { kind: 'correct', firstTry: r.attempts.length === 1, unaided: r.attempts.length === 1 && last.hintLevel === 0 };
  const wrong = r.attempts.filter((a) => !a.correct).length;
  return wrong === 1 ? { kind: 'clue' } : { kind: 'model' };
}

export const modelShown = (r: ItemRecord) => r.attempts.filter((a) => !a.correct).length >= 2;

export type CommitError = 'NO_ITEM' | 'CLOSED' | 'EMPTY';
export function commit(s: RetrieveState, value: string, at: string, responseTimeMs: number): { ok: true; state: RetrieveState; attempt: Attempt; item: RetrievalItem; record: ItemRecord } | { ok: false; error: CommitError } {
  const item = currentItem(s);
  if (!item) return { ok: false, error: 'NO_ITEM' };
  const r = recordOf(s, item.id);
  if (r.closed) return { ok: false, error: 'CLOSED' };
  if (!value.trim()) return { ok: false, error: 'EMPTY' };
  const correct = isCorrect(item, value);
  const attempt: Attempt = { value, correct, hintLevel: r.hintLevel, afterModel: modelShown(r), responseTimeMs: Math.max(0, Math.round(responseTimeMs)), at };
  const record: ItemRecord = { ...r, attempts: [...r.attempts, attempt], closed: correct };
  return { ok: true, state: put(s, item.id, record), attempt, item, record };
}

/** Move on after a correct answer. Returns the same state if the item is still open. */
export function next(s: RetrieveState, at: string): RetrieveState {
  const item = currentItem(s);
  if (!item || !recordOf(s, item.id).closed) return s;
  const index = s.index + 1;
  return { ...s, index, finishedAt: index >= s.items.length ? at : s.finishedAt };
}

export interface RetrieveSummary {
  items: number;
  firstAttemptCorrect: number;
  unaidedFirstAttempt: number;
  afterHelp: number;
  hintsUsed: number;
  /** Words with any item not right on the first try: suggested for review. */
  reviewWords: WordId[];
}
export function summarise(s: RetrieveState): RetrieveSummary {
  let first = 0;
  let unaided = 0;
  let hints = 0;
  const review = new Set<WordId>();
  for (const it of s.items) {
    const r = recordOf(s, it.id);
    const a0 = r.attempts[0];
    if (a0?.correct) first++;
    if (a0?.correct && a0.hintLevel === 0) unaided++;
    hints += r.hintLevel;
    if (!a0?.correct) review.add(it.wordId);
  }
  return { items: s.items.length, firstAttemptCorrect: first, unaidedFirstAttempt: unaided, afterHelp: s.items.length - unaided, hintsUsed: hints, reviewWords: WORD_IDS.filter((w) => review.has(w)) };
}

/** Focused clue (hint level 1 and first-wrong feedback), without giving the answer away. */
export function clueFor(item: RetrievalItem): { kind: 'letters'; first: string; length: number } | { kind: 'meaning'; th: string } | { kind: 'picture'; wordId: WordId } {
  const w = word(item.wordId);
  if (item.type === 'word-to-object') return { kind: 'meaning', th: w.th };
  if (item.type === 'word-to-meaning') return { kind: 'picture', wordId: w.id };
  return { kind: 'letters', first: w.en[0]!, length: w.en.length };
}

export { CLOZES };
