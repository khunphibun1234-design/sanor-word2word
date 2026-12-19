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
 */
export const SUPPORT_STATUSES = ['highly-independent', 'independent', 'developing', 'needs-support', 'needs-more-support', 'not-enough-data', 'unavailable'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export type BandStatus = Exclude<SupportStatus, 'not-enough-data' | 'unavailable'>;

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
}

export function classifySupport(e: UnaidedEvidence, rule: SupportRule): SupportResult {
  const notAttempted = Math.max(0, rule.totalWords - e.attempted);
  const base = { ruleId: rule.ruleId, totalWords: rule.totalWords, notAttempted };
  if (e.unaided === undefined || e.known === undefined) return { ...base, status: 'unavailable', unaided: null, known: null, unknown: null, practiceSuggested: false };
  const unknown = Math.max(0, e.attempted - e.known);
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
};

/**
 * "6/10", or the known count with what is missing ("6/6 known · 4 not attempted", "8/8 known · 2 unknown"),
 * or "Unavailable". Unknown is never shown as zero.
 */
export function unaidedText(r: SupportResult): string {
  if (r.unaided === null || r.known === null) return 'Unavailable';
  if (r.known === r.totalWords) return `${r.unaided}/${r.totalWords}`;
  const missing = [r.notAttempted ? `${r.notAttempted} not attempted` : '', r.unknown ? `${r.unknown} unknown` : ''].filter(Boolean).join(' · ');
  return `${r.unaided}/${r.known} known${missing ? ` · ${missing}` : ''}`;
}
