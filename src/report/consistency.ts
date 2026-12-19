/**
 * STEP 01.2 (GPT-F02, GPT-F04): item metrics and cross-field consistency of a learner report.
 *
 * The Zod schema checks each field on its own (type, range). These checks look at fields TOGETHER, at the
 * data boundary where a teacher imports a learner's file. A report whose numbers contradict each other is
 * refused on import (the file itself is left untouched) and never gets a learner-support band. Three
 * conditions stay apart:
 *   missing historical information  → "unavailable" / "unknown" (older builds, lost records);
 *   incomplete learning progress    → "not attempted" / "Not Enough Data";
 *   invalid or contradictory data   → "Data inconsistent — review required".
 */
import type { LearnerReport } from './report';
import { evidenceIssues } from '../learning/support/supportStatus';
import { MAP01_SUPPORT_RULE } from '../missions/map01-canteen/support';

type Items = NonNullable<LearnerReport['retrieval']['items']>;
/** A ratio with its denominator; `pct` rounded to 2 decimals. */
export interface Ratio {
  n: number;
  d: number;
  pct: number;
}
/** 'unavailable' = the file does not record the denominator (older build); 'not attempted' = denominator 0. */
export type Metric = Ratio | 'not attempted' | 'unavailable';

const ratio = (n: number, d: number): Ratio => ({ n, d, pct: Math.round((n / d) * 10000) / 100 });
const metric = (n: number | undefined, d: number | undefined): Metric => (n === undefined || d === undefined ? 'unavailable' : d === 0 ? 'not attempted' : ratio(n, d));

/**
 * Retrieval practice ITEMS (15 in Map 01; never the 10 words). Accuracy is out of the items ATTEMPTED
 * (at least one submitted answer); progress is attempted out of all items. An unanswered item is never wrong.
 *   15 items, 1 attempted, 1 right → accuracy 1/1 (100%), progress 1/15 (6.67%), unanswered 14, incomplete.
 *   15 items, 0 attempted          → accuracy "not attempted", progress 0/15, not started.
 */
export function itemMetrics(items: Items | undefined) {
  const attempted = items?.attempted;
  const total = items?.total;
  return {
    totalItems: total ?? null,
    attemptedItems: attempted ?? null,
    unansweredItems: attempted === undefined || total === undefined ? null : total - attempted,
    firstCorrectItems: items?.firstCorrect ?? null,
    firstUnaidedCorrectItems: items?.firstUnaided ?? null,
    latestCorrectItems: items?.latestCorrect ?? null,
    firstAttemptAccuracy: metric(items?.firstCorrect, attempted),
    unaidedFirstAttemptAccuracy: metric(items?.firstUnaided, attempted),
    latestAttemptAccuracy: metric(items?.latestCorrect, items?.latestCorrect === undefined ? undefined : attempted),
    completionProgress: metric(attempted, total === 0 ? undefined : total),
    status: attempted === undefined || total === undefined ? ('unavailable' as const) : attempted === 0 ? ('not started' as const) : attempted < total ? ('incomplete' as const) : ('complete' as const),
  };
}

/** "6/10 (60%)", "not attempted" or "unavailable". */
export const metricText = (m: Metric) => (typeof m === 'string' ? m : `${m.n}/${m.d}`);
export const metricPct = (m: Metric) => (typeof m === 'string' ? m : m.pct.toFixed(2));

/** Every failed cross-field constraint of a report (empty = consistent). Codes are short English phrases. */
export function reportInconsistencies(r: LearnerReport): string[] {
  const out: string[] = [];
  const check = (ok: boolean, what: string) => {
    if (!ok) out.push(what);
  };
  const rt = r.retrieval;
  check(rt.words === MAP01_SUPPORT_RULE.totalWords, 'retrieval: words ≠ map words');
  out.push(...evidenceIssues({ attempted: rt.attempted, known: rt.firstUnaidedKnown, unaided: rt.firstUnaided, firstCorrect: rt.firstCorrect }, rt.words).map((x) => `retrieval: ${x}`));
  check(rt.latestCorrect <= rt.attempted, 'retrieval: latest correct > attempted');

  const it = rt.items;
  if (it) {
    check(it.firstUnaided <= it.firstCorrect, 'items: first unaided > first correct');
    if (it.attempted !== undefined) {
      check(it.attempted <= it.total, 'items: attempted > total');
      check(it.firstCorrect <= it.attempted, 'items: first correct > attempted');
      if (it.latestCorrect !== undefined) check(it.latestCorrect <= it.attempted, 'items: latest correct > attempted');
      if (it.unanswered !== undefined) check(it.unanswered === it.total - it.attempted, 'items: unanswered ≠ total − attempted');
    } else {
      check(it.firstCorrect <= it.total, 'items: first correct > total');
    }
  }

  const b = r.build;
  check(b.attempted <= b.tasks, 'build: attempted > tasks');
  check(b.firstCorrect <= b.attempted, 'build: first correct > attempted');
  check(b.latestCorrect <= b.attempted, 'build: latest correct > attempted');
  if (b.firstUnaided !== undefined) check(b.firstUnaided <= b.firstCorrect, 'build: first unaided > first correct');
  // beforeModel and afterModel are mutually exclusive outcomes of a finished first pass; afterHint is a subset of beforeModel.
  if (b.beforeModel !== undefined && b.afterModel !== undefined) check(b.beforeModel + b.afterModel <= b.attempted, 'build: before-model + after-model > attempted');
  if (b.afterHint !== undefined && b.beforeModel !== undefined) check(b.afterHint <= b.beforeModel, 'build: after-hint > before-model');

  const h = r.hints;
  check(h.total === h.retrieve + h.build + h.interact + h.transfer, 'hints: total ≠ sum of stages');

  const m = r.missions;
  if (m) {
    const ids = new Set(m.attempts.map((a) => a.attemptId));
    check(ids.size === m.attempts.length, 'missions: duplicate attempt id');
    for (const a of m.attempts) {
      check(a.learnerTurnsUnaided <= a.learnerTurnsUnderstood, `missions: ${a.attemptId} unaided turns > understood turns`);
      check(a.learnerTurnsUnderstood <= a.learnerTurns, `missions: ${a.attemptId} understood turns > completed turns`);
    }
    check(m.attempts.filter((a) => a.status === 'in-progress').length <= 1, 'missions: more than one attempt in progress');
    const refers = (id: string | null) => id === null || ids.has(id);
    check(refers(m.firstAttemptId) && refers(m.latestStartedAttemptId) && refers(m.latestCompletedAttemptId), 'missions: first/latest id not a stored attempt');
    check((m.firstAttemptId === null) === (m.attempts.length === 0), 'missions: first attempt missing');
    if (m.latestCompletedAttemptId) check(m.attempts.find((a) => a.attemptId === m.latestCompletedAttemptId)?.status === 'completed', 'missions: latest completed is not completed');
    if (m.best) {
      const ba = m.attempts.find((a) => a.attemptId === m.best!.attemptId);
      check(!!ba && ba.status === 'completed' && ba.learnerTurnsUnaided === m.best.value, 'missions: best is not a stored completed attempt with that value');
      check(m.attempts.every((a) => a.status !== 'completed' || a.learnerTurnsUnaided <= m.best!.value), 'missions: a stored attempt beats the best');
    } else {
      check(!m.attempts.some((a) => a.status === 'completed'), 'missions: completed attempts but no best');
    }
    if (m.stored !== undefined) check(m.stored === m.attempts.length, 'missions: stored ≠ attempts listed');
    const L = m.lifetime;
    if (L) {
      check(L.completed + L.abandoned + L.inProgress === L.started, 'missions: completed + abandoned + in progress ≠ started');
      check(L.completed <= L.started, 'missions: completed > started');
      check(L.started >= m.attempts.length, 'missions: started < stored attempts');
      check(L.completed >= m.attempts.filter((a) => a.status === 'completed').length, 'missions: lifetime completed < stored completed');
      check(L.learnerHints >= m.attempts.reduce((n, a) => n + a.learnerHints, 0), 'missions: lifetime learner hints < stored');
      check(L.partnerHints >= m.attempts.reduce((n, a) => n + a.partnerHints, 0), 'missions: lifetime partner hints < stored');
      // The report's hint counts are the lifetime ones (one time scope, not mixed windows).
      check(h.interact === L.learnerHints, 'missions: hints.interact ≠ lifetime learner hints');
      if (h.interactPartner !== undefined) check(h.interactPartner === L.partnerHints, 'missions: hints.interactPartner ≠ lifetime partner hints');
      if (m.removedByRetention !== undefined && m.removedByRetention !== null) check(L.started === m.removedByRetention + m.attempts.length, 'missions: started ≠ removed + stored');
      if (m.coverage === 'complete' || m.coverage === 'earlier-attempts-unknown') check(m.removedByRetention === 0 || m.removedByRetention === undefined, 'missions: removed attempts but coverage says not truncated');
      if (L.scope === 'stored-attempts-only') check(m.removedByRetention === null, 'missions: scope stored-only needs unknown removed count');
    }
  }
  return out;
}
