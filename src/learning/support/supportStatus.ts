/**
 * Provisional learner-support classification from unaided first-attempt vocabulary evidence
 * (owner decision 01). Pure and map-independent: the bands come from the map's rule
 * (see missions/map01-canteen/support.ts). Thresholds are never repeated in UI code.
 *
 * Evidence per target word = its FIRST retrieval attempt, ever: right with no hint and no model = unaided.
 * A retry, a revisit or a review never replaces it. Accessibility support (audio fallback to text,
 * audio replay, larger text) is not instructional help and does not make an answer "aided".
 *
 * A complete classification needs, for EVERY target word, a first attempt whose help history is known.
 * Otherwise the result is 'not-enough-data' (never "poor performance"); unknown history is never counted
 * as unaided or as aided. A report from a build that did not record help at all is 'unavailable'.
 *
 * STEP 01.2 (GPT-F04): the counts are checked against each other first
 * (0 ≤ unaided ≤ known ≤ attempted ≤ totalWords, unaided ≤ firstCorrect ≤ attempted). Contradictory counts
 * give 'data-inconsistent' — never a band, never zero. Three different conditions stay apart:
 *   missing historical information → 'unavailable' / unknown words;
 *   incomplete learning progress   → 'not-enough-data';
 *   invalid or contradictory data  → 'data-inconsistent'.
 */
export const SUPPORT_STATUSES = ['highly-independent', 'independent', 'developing', 'needs-support', 'needs-more-support', 'not-enough-data', 'unavailable', 'data-inconsistent'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export type BandStatus = Exclude<SupportStatus, 'not-enough-data' | 'unavailable' | 'data-inconsistent'>;

export interface SupportRule {
  ruleId: string;
  totalWords: number;
  practicePercent: number;
  bands: readonly { status: BandStatus; minPercent: number }[];
}

/** Unaided first-attempt counts over the map's unique target words. `unaided`/`known` undefined = not recorded. */
export interface UnaidedEvidence {
  attempted: number;
  known: number | undefined;
  unaided: number | undefined;
  /** Words right on the first submission (with or without help), when the source has it. */
  firstCorrect?: number;
}

export interface SupportResult {
  status: SupportStatus;
  ruleId: string;
  totalWords: number;
  /** Words answered right first time without help (known histories only); null when not recorded. */
  unaided: number | null;
  /** Words with a first attempt whose help history is known. */
  known: number | null;
  notAttempted: number;
  /** Attempted words whose help history is unknown (older builds). */
  unknown: number | null;
  /** True only for a complete classification below the practice threshold. */
  practiceSuggested: boolean;
  /** Which constraints failed (empty unless 'data-inconsistent'). */
  issues: string[];
}

const isCount = (n: number | undefined) => n === undefined || (Number.isInteger(n) && n >= 0);

/** Cross-field checks of the word-level evidence (GPT-F04). Returns the failed constraints, empty when consistent. */
export function evidenceIssues(e: UnaidedEvidence, totalWords: number): string[] {
  const out: string[] = [];
  if (![e.attempted, e.known, e.unaided, e.firstCorrect].every(isCount)) out.push('counts must be whole numbers ≥ 0');
  if (e.attempted > totalWords) out.push('attempted > total words');
  if (e.known !== undefined && e.known > e.attempted) out.push('known help histories > attempted');
  if (e.unaided !== undefined && e.known !== undefined && e.unaided > e.known) out.push('unaided > known');
  if (e.unaided !== undefined && e.known === undefined) out.push('unaided without known');
  if (e.firstCorrect !== undefined && e.firstCorrect > e.attempted) out.push('first correct > attempted');
  if (e.firstCorrect !== undefined && e.unaided !== undefined && e.unaided > e.firstCorrect) out.push('unaided > first correct');
  return out;
}

export function classifySupport(e: UnaidedEvidence, rule: SupportRule): SupportResult {
  const issues = evidenceIssues(e, rule.totalWords);
  const notAttempted = Math.max(0, rule.totalWords - e.attempted);
  const base = { ruleId: rule.ruleId, totalWords: rule.totalWords, notAttempted, issues };
  if (issues.length) return { ...base, status: 'data-inconsistent', unaided: null, known: null, unknown: null, practiceSuggested: false };
  if (e.unaided === undefined || e.known === undefined) return { ...base, status: 'unavailable', unaided: null, known: null, unknown: null, practiceSuggested: false };
  // Consistent from here: known + unknown = attempted, attempted + notAttempted = totalWords.
  const unknown = e.attempted - e.known;
  const out = { ...base, unaided: e.unaided, known: e.known, unknown };
  if (e.known < rule.totalWords) return { ...out, status: 'not-enough-data', practiceSuggested: false };
  // Integer comparison (no floating point): unaided / total ≥ minPercent / 100.
  const band = rule.bands.find((b) => e.unaided! * 100 >= b.minPercent * rule.totalWords) ?? rule.bands[rule.bands.length - 1]!;
  return { ...out, status: band.status, practiceSuggested: e.unaided * 100 < rule.practicePercent * rule.totalWords };
}

/** Teacher-facing labels. Plain text; never colour alone. */
export const SUPPORT_LABEL: Record<SupportStatus, string> = {
  'highly-independent': 'Highly Independent',
  independent: 'Independent',
  developing: 'Developing',
  'needs-support': 'Needs Support',
  'needs-more-support': 'Needs More Support',
  'not-enough-data': 'Not Enough Data',
  unavailable: 'Unavailable',
  'data-inconsistent': 'Data inconsistent — review required',
};

/**
 * "6/10", or the known count with what is missing ("6/6 known · 4 not attempted", "8/8 known · 2 unknown"),
 * or "Unavailable". Unknown is never shown as zero.
 */
export function unaidedText(r: SupportResult): string {
  if (r.status === 'data-inconsistent') return 'Data inconsistent';
  if (r.unaided === null || r.known === null) return 'Unavailable';
  if (r.known === r.totalWords) return `${r.unaided}/${r.totalWords}`;
  const missing = [r.notAttempted ? `${r.notAttempted} not attempted` : '', r.unknown ? `${r.unknown} unknown` : ''].filter(Boolean).join(' · ');
  return `${r.unaided}/${r.known} known${missing ? ` · ${missing}` : ''}`;
}
