/**
 * Speaking rubric (spec §9.4). Pure TypeScript.
 *
 * Four dimensions, each 1–4, total 16. The lesson-plan success criterion
 * (≥ 11/16 with Interaction and Task Achievement each ≥ 2) is a PROJECT
 * SPECIFICATION pending instrument validation, not a validated cut score.
 *
 * Rubric scores are entered by a teacher only. They are never derived from
 * XP, mission completion, game taps or speech recognition (spec §9.3, §11, §12).
 */
export const RUBRIC_DIMENSIONS = ['pronunciation', 'vocabulary', 'interaction', 'taskAchievement'] as const;
export type RubricDimension = (typeof RUBRIC_DIMENSIONS)[number];
export const RUBRIC_LEVELS = [1, 2, 3, 4] as const;
export type RubricLevel = (typeof RUBRIC_LEVELS)[number];
export const RUBRIC_MAX = 16;

export interface RubricDescriptor {
  id: RubricDimension;
  label: string;
  th: string;
  /** Observable behaviour for levels 1–4 (index 0 = level 1). */
  levels: readonly [string, string, string, string];
}

/** Observable descriptors written for the Map 01 Lunch Mission (A1–A2). Developer draft: needs expert review. */
export const RUBRIC: readonly RubricDescriptor[] = [
  {
    id: 'pronunciation',
    label: 'Pronunciation and intelligibility',
    th: 'การออกเสียงและความชัดเจน',
    levels: [
      'Hard to understand, even after repeating.',
      'The partner often asks to repeat; some key words (food, prices) are unclear.',
      'Mostly understood; a few words need repeating.',
      'Easy to understand throughout; food words and prices are clear.',
    ],
  },
  {
    id: 'vocabulary',
    label: 'Vocabulary and expressions',
    th: 'คำศัพท์และสำนวน',
    levels: [
      'Very few target words; mostly Thai or gestures.',
      'Some target words, often single words, or only with hints.',
      'Most target words and polite expressions (I’d like …, please), with small errors.',
      'Target words and polite expressions used correctly without help.',
    ],
  },
  {
    id: 'interaction',
    label: 'Interaction and turn-taking',
    th: 'การโต้ตอบและการผลัดกันพูด',
    levels: [
      'Cannot keep the exchange going, even with a lot of help.',
      'Answers but seldom asks; needs prompting to take a turn.',
      'Asks and answers with short pauses; deals with the sold-out problem with a little help.',
      'Asks and answers naturally, responds to the sold-out problem and checks understanding.',
    ],
  },
  {
    id: 'taskAchievement',
    label: 'Task achievement',
    th: 'การทำภารกิจสำเร็จ',
    levels: [
      'The order is not completed.',
      'Partly completed (for example an order, but the total or change is not checked).',
      'Completed within budget with one small error or some help.',
      'Completed within budget: alternative, drink, total and change all correct.',
    ],
  },
];

export type RubricScores = Record<RubricDimension, RubricLevel>;

export const CRITERION = { minTotal: 11, minInteraction: 2, minTaskAchievement: 2 } as const;

export const isRubricLevel = (v: unknown): v is RubricLevel => typeof v === 'number' && (RUBRIC_LEVELS as readonly number[]).includes(v);

export type RubricError = 'INCOMPLETE' | 'OUT_OF_RANGE';
export function checkScores(s: Partial<Record<RubricDimension, unknown>>): RubricError[] {
  if (RUBRIC_DIMENSIONS.some((d) => s[d] === undefined || s[d] === null)) return ['INCOMPLETE'];
  if (RUBRIC_DIMENSIONS.some((d) => !isRubricLevel(s[d]))) return ['OUT_OF_RANGE'];
  return [];
}

export const totalOf = (s: RubricScores): number => RUBRIC_DIMENSIONS.reduce((n, d) => n + s[d], 0);

/** The lesson-plan criterion (spec §9.4). A specification, not a validated pass mark. */
export function meetsCriterion(s: RubricScores): boolean {
  return totalOf(s) >= CRITERION.minTotal && s.interaction >= CRITERION.minInteraction && s.taskAchievement >= CRITERION.minTaskAchievement;
}
