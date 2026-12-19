/**
 * Stage 4 Build (spec §3.4, §5, §8 locked patterns). Pure TypeScript.
 *
 * Six tasks, one per core pattern P01–P06: word ordering, missing word and
 * sentence-frame choice. Hint ladder (spec §5): L1 keywords → L2 sentence
 * frame → L3 audio model. Feedback ladder: 1st wrong → the specific problem
 * and another try; 2nd wrong → the model is shown and the learner rebuilds it.
 *
 * "Correctly built" = correct before the model was shown (hints allowed and
 * recorded separately). Build completes when every queued task is closed and
 * at least MIN_BUILT sentences were correctly built. If a learner finishes the
 * queue with fewer, the tasks they only finished after seeing the model come
 * back once more, so the rule can still be met without a dead end.
 */
import { BUILD_TASKS, buildTask, type BuildTask } from '../../missions/map01-canteen/practice';
import { hashSeed, rng, shuffle } from '../random';

export const MIN_BUILT = 3;
export const MAX_BUILD_HINT = 3;

export interface BuildAttempt {
  /** Order tasks: token ids joined with "-"; missing: the chosen option; frame: the pattern id. */
  value: string;
  correct: boolean;
  hintLevel: number;
  afterModel: boolean;
  responseTimeMs: number;
  at: string;
}
export interface BuildRecord {
  taskId: string;
  pass: number;
  startedAt: string | null;
  hintLevel: number;
  attempts: BuildAttempt[];
  closed: boolean;
}
export interface BuildState {
  /** Queue keys like "B03.1" (task id + pass). */
  queue: string[];
  index: number;
  records: Record<string, BuildRecord>;
  finishedAt: string | null;
  /** Token order shown in the word bank, per order task (shuffled once, stored). */
  bankOrder: Record<string, string[]>;
}

export const keyOf = (taskId: string, pass: number) => `${taskId}.${pass}`;

export function createBuildSet(seedText: string): BuildState {
  const rand = rng(hashSeed(`${seedText}:build`));
  const bankOrder: Record<string, string[]> = {};
  for (const t of BUILD_TASKS) {
    if (t.kind !== 'order') continue;
    let order = shuffle(t.tokens.map((x) => x.id), rand);
    // Never show the bank already in a correct order.
    if (t.accepted.some((seq) => seq.every((id, i) => order[i] === id))) order = [...order.slice(1), order[0]!];
    bankOrder[t.id] = order;
  }
  return { queue: BUILD_TASKS.map((t) => keyOf(t.id, 1)), index: 0, records: {}, finishedAt: null, bankOrder };
}

const newRecord = (key: string): BuildRecord => {
  const [taskId, pass] = key.split('.');
  return { taskId: taskId!, pass: Number(pass), startedAt: null, hintLevel: 0, attempts: [], closed: false };
};
export const buildRecordOf = (s: BuildState, key: string): BuildRecord => s.records[key] ?? newRecord(key);
export const currentKey = (s: BuildState): string | null => s.queue[s.index] ?? null;
export const currentTask = (s: BuildState): BuildTask | null => {
  const k = currentKey(s);
  return k ? buildTask(k.split('.')[0]!) : null;
};
const put = (s: BuildState, r: BuildRecord): BuildState => ({ ...s, records: { ...s.records, [keyOf(r.taskId, r.pass)]: r } });

export function startTask(s: BuildState, at: string): BuildState {
  const k = currentKey(s);
  if (!k) return s;
  const r = buildRecordOf(s, k);
  return r.startedAt ? s : put(s, { ...r, startedAt: at });
}

export function requestBuildHint(s: BuildState): { state: BuildState; level: number } | null {
  const k = currentKey(s);
  if (!k) return null;
  const r = buildRecordOf(s, k);
  if (r.closed || r.hintLevel >= MAX_BUILD_HINT) return null;
  const level = r.hintLevel + 1;
  return { state: put(s, { ...r, hintLevel: level }), level };
}

export type BuildProblem = 'wrong-order' | 'extra-word' | 'missing-words' | 'wrong-choice';

/** Tile counts of a sequence (a multiset). */
function tileCounts(ids: readonly string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}
/** True when every tile of `a` is also in `b`, at least as many times. */
const within = (a: Map<string, number>, b: Map<string, number>) => [...a].every(([id, n]) => (b.get(id) ?? 0) >= n);

/**
 * Why an answer is not right yet (spec §5: identify the problem). Null if correct.
 *
 * STEP 02.1 (GPT-F06): order tasks are compared with EVERY accepted answer, as tile multisets, in this order:
 * 1. exactly an accepted sequence → right (null; unchanged, so correctness and saved scores are unchanged);
 * 2. a tile used more times than any accepted answer uses it (a duplicate), or a tile that is in no accepted answer
 *    (a distractor) → 'extra-word';
 * 3. the same tiles as some accepted answer, in another order → 'wrong-order';
 * 4. only tiles of some accepted answer, but not all of them → 'missing-words';
 * 5. all the tiles of some accepted answer plus more → 'extra-word';
 * 6. otherwise (valid tiles mixed from two different answers, so one does not belong) → 'extra-word'.
 * No accepted answer is assumed to set the minimum length (B05 accepts four or five tiles).
 */
export function diagnose(task: BuildTask, value: string): BuildProblem | null {
  if (task.kind === 'missing') return value === task.answer ? null : 'wrong-choice';
  if (task.kind === 'frame') return value === task.patternId ? null : 'wrong-choice';
  const ids = value ? value.split('-') : [];
  if (task.accepted.some((seq) => seq.length === ids.length && seq.every((id, i) => ids[i] === id))) return null;
  const given = tileCounts(ids);
  const answers = task.accepted.map(tileCounts);
  const most = (id: string) => Math.max(0, ...answers.map((a) => a.get(id) ?? 0));
  if ([...given].some(([id, n]) => n > most(id))) return 'extra-word';
  if (answers.some((a) => within(given, a) && within(a, given))) return 'wrong-order';
  if (answers.some((a) => within(given, a))) return 'missing-words';
  // Steps 5 and 6: more tiles than an answer needs, or tiles that never appear together in one answer.
  return 'extra-word';
}

export const buildModelShown = (r: BuildRecord) => r.attempts.filter((a) => !a.correct).length >= 2;
/** Built correctly by the learner before the model appeared. */
export const builtUnaidedByModel = (r: BuildRecord) => r.closed && !r.attempts.at(-1)!.afterModel;

export type BuildFeedback = { kind: 'correct'; firstTry: boolean } | { kind: 'problem'; problem: BuildProblem } | { kind: 'model'; problem: BuildProblem };
export function buildFeedbackFor(task: BuildTask, r: BuildRecord): BuildFeedback | null {
  const last = r.attempts.at(-1);
  if (!last) return null;
  if (last.correct) return { kind: 'correct', firstTry: r.attempts.length === 1 };
  const problem = diagnose(task, last.value) ?? 'wrong-order';
  return buildModelShown(r) ? { kind: 'model', problem } : { kind: 'problem', problem };
}

export type BuildCommitError = 'NO_TASK' | 'CLOSED' | 'EMPTY' | 'BAD_VALUE';
export function submit(s: BuildState, value: string, at: string, responseTimeMs: number):
  | { ok: true; state: BuildState; attempt: BuildAttempt; task: BuildTask; record: BuildRecord }
  | { ok: false; error: BuildCommitError } {
  const k = currentKey(s);
  const task = currentTask(s);
  if (!k || !task) return { ok: false, error: 'NO_TASK' };
  const r = buildRecordOf(s, k);
  if (r.closed) return { ok: false, error: 'CLOSED' };
  if (!value) return { ok: false, error: 'EMPTY' };
  if (task.kind === 'order' && !value.split('-').every((id) => task.tokens.some((t) => t.id === id))) return { ok: false, error: 'BAD_VALUE' };
  if (task.kind === 'missing' && !task.options.includes(value)) return { ok: false, error: 'BAD_VALUE' };
  if (task.kind === 'frame' && !(task.options as readonly string[]).includes(value)) return { ok: false, error: 'BAD_VALUE' };
  const correct = diagnose(task, value) === null;
  const attempt: BuildAttempt = { value, correct, hintLevel: r.hintLevel, afterModel: buildModelShown(r), responseTimeMs: Math.max(0, Math.round(responseTimeMs)), at };
  const record: BuildRecord = { ...r, attempts: [...r.attempts, attempt], closed: correct };
  return { ok: true, state: put(s, record), attempt, task, record };
}

export const correctlyBuiltCount = (s: BuildState) => {
  const tasks = new Set<string>();
  for (const r of Object.values(s.records)) if (builtUnaidedByModel(r)) tasks.add(r.taskId);
  return tasks.size;
};
export const buildReady = (s: BuildState) => s.finishedAt !== null && correctlyBuiltCount(s) >= MIN_BUILT;

/** Move on after a correct answer. At the end of the queue, re-queue model-only tasks if fewer than MIN_BUILT were built. */
export function nextTask(s: BuildState, at: string): BuildState {
  const k = currentKey(s);
  if (!k || !buildRecordOf(s, k).closed) return s;
  const index = s.index + 1;
  if (index < s.queue.length) return { ...s, index };
  if (correctlyBuiltCount(s) >= MIN_BUILT) return { ...s, index, finishedAt: at };
  const built = new Set(Object.values(s.records).filter(builtUnaidedByModel).map((r) => r.taskId));
  const latestPass = new Map<string, number>();
  for (const q of s.queue) {
    const [id, p] = q.split('.');
    latestPass.set(id!, Math.max(latestPass.get(id!) ?? 0, Number(p)));
  }
  const again = BUILD_TASKS.filter((t) => !built.has(t.id)).map((t) => keyOf(t.id, (latestPass.get(t.id) ?? 0) + 1));
  return { ...s, queue: [...s.queue, ...again], index };
}

/** Text the learner has built so far, for display (order tasks). */
export function tokensText(task: BuildTask, ids: readonly string[]): string {
  if (task.kind !== 'order') return '';
  return ids.map((id) => task.tokens.find((t) => t.id === id)?.text ?? '').join(' ');
}
