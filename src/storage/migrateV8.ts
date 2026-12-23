/**
 * Schema v7 → v8 (STEP 01 Data Integrity & Learning Evidence).
 *
 * Re-derives learning evidence that earlier builds recorded too generously, using ONLY records the
 * device already holds. Nothing is invented: where the stored records cannot settle a value, it
 * becomes null (unknown) or keeps its legacy value and the audit marker says so.
 *
 *  - vocabulary[w].firstRetrievalUnaided (new field):
 *      never attempted → null; first attempt wrong → false; first attempt right → true/false from the
 *      stored round-1 Retrieve record (hint level 0 = unaided), or null when that record is gone (a replay).
 *  - review immediate entries: earlier builds wrote correct: true for every word (fabricated). They now
 *      carry the derived unaided first answer, or null.
 *  - vocabulary[w].interactionUseObserved: when the Lunch Mission record is still stored, recomputed from
 *      the turns the learner's own player spoke and the partner understood (revealed turns do not count).
 *      Without a stored mission the legacy value is kept and marked 'legacy-unverified'.
 *  - vocabulary[w].transferUseObserved: when Transfer evidence is stored, recomputed from the learner's
 *      own lines of the steps done. Otherwise unchanged.
 *
 * Idempotent: the result is a pure function of stored records, so running it on its own output changes
 * nothing (apart from schemaVersion, which the runner checks).
 */
import type { WordId } from '../missions/map01-canteen/content';
import { turnWords } from '../learning/mission/turnWords';
import { talkCard, wordsUsed, type TransferDetails, type TransferFunction } from '../learning/transfer/transfer';

type Obj = Record<string, unknown>;
type Attempt = { correct?: boolean; hintLevel?: number; afterModel?: boolean };
export type AuditSource = 'recomputed' | 'legacy-unverified' | 'none';
export interface EvidenceAudit {
  migratedFromSchema: number;
  migratedAt: string;
  firstUnaided: 'derived' | 'partly-unknown' | 'none';
  interactionUse: AuditSource;
  transferUse: AuditSource;
}

/**
 * Unaided first answer per word from a stored round-1 Retrieve record (STEP 01.2, GPT-F03).
 *   true  = verified: right, hint level recorded as 0, model recorded as not shown;
 *   false = wrong, or right with a recorded hint or a recorded model;
 *   null  = attempted, but the help record is incomplete (hint level or model flag missing): UNKNOWN.
 *   (absent) = no first submission for the word in this record: not attempted here.
 * Missing help metadata is never read as "no help".
 *
 * Supported data cannot be incomplete: every schema that stored Retrieve (v3 Phase 05 … v9) required
 * `hintLevel` and `afterModel` on each attempt, and a state that fails the schema after migration is not
 * loaded (it is copied to the backup key and the app starts fresh). The null branch protects hand-edited
 * or damaged data and any future caller; see tests SWW-088…093.
 */
export function firstUnaidedFromRetrieve(retrieve: unknown): Partial<Record<WordId, boolean | null>> {
  const r = retrieve as { round?: number; items?: { id: string; wordId: WordId }[]; records?: Record<string, { attempts?: Attempt[] }> } | null;
  const out: Partial<Record<WordId, boolean | null>> = {};
  if (!r || r.round !== 1 || !Array.isArray(r.items) || !r.records) return out;
  for (const item of r.items) {
    if (item.wordId in out) continue;
    const first = r.records[item.id]?.attempts?.[0];
    if (!first) continue;
    if (first.correct !== true) {
      out[item.wordId] = first.correct === false ? false : null;
      continue;
    }
    const hintKnown = typeof first.hintLevel === 'number';
    const modelKnown = typeof first.afterModel === 'boolean';
    if ((hintKnown && first.hintLevel! > 0) || (modelKnown && first.afterModel)) out[item.wordId] = false; // help recorded: aided
    else if (hintKnown && modelKnown) out[item.wordId] = true; // both recorded as no help
    else out[item.wordId] = null; // a help field is missing: unknown
  }
  return out;
}

/** Words of turns the learner's own player spoke that the partner understood, from a stored mission. */
export function learnerInteractionWords(mission: unknown, learnerPlayer: 'p1' | 'p2'): Set<WordId> {
  const words = new Set<WordId>();
  const m = mission as { rounds?: { customer: 'p1' | 'p2'; turns?: { turnId: string; speaker: 'customer' | 'vendor'; revealed?: boolean; attempts?: { value: string; correct: boolean }[] }[] }[] } | null;
  for (const round of m?.rounds ?? []) {
    for (const t of round.turns ?? []) {
      const speaker = t.speaker === 'customer' ? round.customer : round.customer === 'p1' ? 'p2' : 'p1';
      if (speaker !== learnerPlayer || t.revealed) continue;
      const ok = (t.attempts ?? []).find((a) => a.correct);
      if (ok) turnWords(t.turnId, ok.value).forEach((w) => words.add(w));
    }
  }
  return words;
}

export function migrateV7toV8(s: Obj, now: Date = new Date()): Obj {
  const vocab = (s.vocabulary ?? {}) as Record<string, Obj>;
  const derived = firstUnaidedFromRetrieve(s.retrieve);
  const pair = (s.pair ?? {}) as { mission?: unknown; link?: { me?: 'p1' | 'p2' } | null };
  const learnerPlayer = pair.link?.me ?? 'p1';
  const interaction = pair.mission ? learnerInteractionWords(pair.mission, learnerPlayer) : null;
  const transfer = s.transfer as { details?: TransferDetails; evidence?: { functionsDone?: TransferFunction[] } | null } | undefined;
  const transferWords = transfer?.evidence && transfer.details ? new Set(wordsUsed(talkCard(transfer.details), transfer.evidence.functionsDone ?? [])) : null;

  let unknownFirst = 0;
  let attempted = 0;
  const firstUnaided: Partial<Record<string, boolean | null>> = {};
  const vocabulary = Object.fromEntries(
    Object.entries(vocab).map(([id, v]) => {
      const first = v.firstRetrievalCorrect as boolean | null | undefined;
      let fu: boolean | null;
      if (typeof v.firstRetrievalUnaided === 'boolean' || (v.firstRetrievalUnaided === null && 'firstRetrievalUnaided' in v)) fu = v.firstRetrievalUnaided as boolean | null;
      else if (first === null || first === undefined) fu = null;
      else if (first === false) fu = false;
      else fu = derived[id as WordId] ?? null;
      if (first !== null && first !== undefined) {
        attempted++;
        if (fu === null) unknownFirst++;
      }
      firstUnaided[id] = fu;
      const next: Obj = { ...v, firstRetrievalUnaided: fu };
      if (interaction) next.interactionUseObserved = interaction.has(id as WordId);
      if (transferWords) next.transferUseObserved = transferWords.has(id as WordId);
      return [id, next];
    }),
  );

  const review = s.review as { words?: Record<string, { reviews?: { step: string; correct: boolean | null }[] }> } | undefined;
  const reviewWords = Object.fromEntries(
    Object.entries(review?.words ?? {}).map(([id, w]) => [
      id,
      { ...w, reviews: (w.reviews ?? []).map((e) => (e.step === 'immediate' ? { ...e, correct: firstUnaided[id] ?? null } : e)) },
    ]),
  );

  const anyInteraction = Object.values(vocab).some((v) => v.interactionUseObserved === true);
  const anyTransfer = Object.values(vocab).some((v) => v.transferUseObserved === true);
  const prior = s.evidenceAudit as EvidenceAudit | undefined;
  const audit: EvidenceAudit = prior ?? {
    migratedFromSchema: typeof s.schemaVersion === 'number' ? s.schemaVersion : 7,
    migratedAt: now.toISOString(),
    firstUnaided: attempted === 0 ? 'none' : unknownFirst > 0 ? 'partly-unknown' : 'derived',
    interactionUse: interaction ? 'recomputed' : anyInteraction ? 'legacy-unverified' : 'none',
    transferUse: transferWords ? 'recomputed' : anyTransfer ? 'legacy-unverified' : 'none',
  };

  return { ...s, schemaVersion: 8, vocabulary, review: review ? { ...review, words: reviewWords } : review, evidenceAudit: audit };
}
