/**
 * Practice content for Stage 3 Retrieve and Stage 4 Build (spec §3.4, §4.3).
 * Written for Phase 05 and listed in docs/CONTENT-AUDIT.md. Validated with
 * Zod at load time, like the content lock.
 *
 * Cloze sentences are new contexts (not the Notice examples) and each has
 * hand-picked options so that exactly one option fits.
 */
import { z } from 'zod';
import { MAP01_CONTENT, WORD_IDS, type WordId } from './content';

const wordId = z.enum(WORD_IDS);

const clozeSchema = z
  .object({
    wordId,
    /** Sentence with exactly one blank written as ___ */
    text: z.string().regex(/^[^_]*___[^_]*$/, 'exactly one ___ blank'),
    /** Four options including the answer (word ids). */
    options: z.array(wordId).length(4),
  })
  .refine((c) => c.options.includes(c.wordId) && new Set(c.options).size === 4, 'options must be 4 different words including the answer');
export type Cloze = z.infer<typeof clozeSchema>;

/** A tile in a word-ordering task. `text` is shown; punctuation is added by the model sentence, not by tiles. */
const tokenSchema = z.object({ id: z.string().regex(/^t\d+$/), text: z.string().min(1) });

const situation = { situation: z.string().min(1), situationTh: z.string().min(1) };
const common = {
  id: z.string().regex(/^B\d{2}$/),
  patternId: z.enum(['P01', 'P02', 'P03', 'P04', 'P05', 'P06']),
  /** Function being practised (spec §3.4 Stage 4). */
  goal: z.enum(['request', 'price-question', 'availability-question', 'total-question', 'detail-question']),
  /** The full model sentence (shown and spoken only after effort or a Level 3 hint). */
  model: z.string().min(1),
  /** Target words used in the sentence (sentenceUseCount). */
  wordIds: z.array(wordId),
  /** Hint Level 1 (keywords) for this task. */
  keywords: z.array(z.string().min(1)).min(1).max(4),
  ...situation,
};

const buildTaskSchema = z.discriminatedUnion('kind', [
  z.object({
    ...common,
    kind: z.literal('order'),
    tokens: z.array(tokenSchema).min(3),
    /** Accepted orders, as token-id sequences (all tiles except distractors). */
    accepted: z.array(z.array(z.string())).min(1),
  }),
  z.object({
    ...common,
    kind: z.literal('missing'),
    /** Sentence with one ___ */
    frame: z.string().regex(/^[^_]*___[^_]*$/),
    options: z.array(z.string().min(1)).length(4),
    answer: z.string().min(1),
  }),
  z.object({
    ...common,
    kind: z.literal('frame'),
    /** Pattern ids to choose from (the answer is `patternId`). */
    options: z.array(z.enum(['P01', 'P02', 'P03', 'P04', 'P05', 'P06'])).length(4),
  }),
]);
export type BuildTask = z.infer<typeof buildTaskSchema>;

const practiceSchema = z
  .object({ clozes: z.array(clozeSchema).length(10), buildTasks: z.array(buildTaskSchema).length(6) })
  .superRefine((p, ctx) => {
    if (new Set(p.clozes.map((c) => c.wordId)).size !== 10) ctx.addIssue({ code: 'custom', message: 'one cloze per word' });
    const patterns = p.buildTasks.map((t) => t.patternId);
    if (new Set(patterns).size !== 6) ctx.addIssue({ code: 'custom', message: 'one build task per core pattern P01–P06' });
    for (const t of p.buildTasks) {
      if (t.kind === 'order') {
        const ids = new Set(t.tokens.map((x) => x.id));
        for (const seq of t.accepted) {
          if (!seq.every((id) => ids.has(id))) ctx.addIssue({ code: 'custom', message: `${t.id}: accepted order uses unknown token` });
          const words = seq.map((id) => t.tokens.find((x) => x.id === id)!.text.toLowerCase()).join(' ');
          const model = t.model.toLowerCase().replace(/[.,?!]/g, '');
          if (seq === t.accepted[0] && words !== model) ctx.addIssue({ code: 'custom', message: `${t.id}: first accepted order must spell the model` });
        }
      }
      if (t.kind === 'missing') {
        if (!t.options.includes(t.answer)) ctx.addIssue({ code: 'custom', message: `${t.id}: answer not in options` });
        if (t.frame.replace('___', t.answer) !== t.model) ctx.addIssue({ code: 'custom', message: `${t.id}: frame + answer must equal the model` });
      }
      if (t.kind === 'frame' && !t.options.includes(t.patternId)) ctx.addIssue({ code: 'custom', message: `${t.id}: pattern not in options` });
      if (/'/.test(t.model)) ctx.addIssue({ code: 'custom', message: `${t.id}: use ’ not '` });
    }
  });

const tk = (...words: string[]) => words.map((text, i) => ({ id: `t${i + 1}`, text }));

const RAW = {
  clozes: [
    { wordId: 'W01', text: 'Look at the ___. It shows all the food and the prices.', options: ['W01', 'W09', 'W06', 'W10'] },
    { wordId: 'W02', text: 'Chicken and ___ is 25 baht.', options: ['W02', 'W06', 'W10', 'W07'] },
    { wordId: 'W03', text: 'I want noodle soup. Do you have ___?', options: ['W03', 'W09', 'W08', 'W06'] },
    { wordId: 'W04', text: 'I’m thirsty. Can I have some ___?', options: ['W04', 'W09', 'W01', 'W08'] },
    { wordId: 'W05', text: 'I don’t eat meat, so no ___ for me, please.', options: ['W05', 'W04', 'W10', 'W08'] },
    { wordId: 'W06', text: 'This curry is very ___. I need some water!', options: ['W06', 'W10', 'W08', 'W01'] },
    { wordId: 'W07', text: 'Are you ready to ___? What would you like?', options: ['W07', 'W09', 'W01', 'W08'] },
    { wordId: 'W08', text: 'The ___ of the noodle soup is 20 baht.', options: ['W08', 'W06', 'W01', 'W07'] },
    { wordId: 'W09', text: 'You paid 50 baht. Here is your ___: 20 baht.', options: ['W09', 'W08', 'W01', 'W06'] },
    { wordId: 'W10', text: 'I only have 10 baht. Is that ___ for lunch?', options: ['W10', 'W06', 'W09', 'W08'] },
  ],
  buildTasks: [
    {
      id: 'B01', kind: 'order', patternId: 'P01', goal: 'request',
      situation: 'Order chicken and rice politely.', situationTh: 'สั่งข้าวไก่อย่างสุภาพ',
      model: 'I’d like chicken and rice, please.', wordIds: ['W05', 'W02'], keywords: ['I’d like', 'please'],
      tokens: tk('I’d', 'like', 'chicken', 'and', 'rice', 'please'),
      accepted: [['t1', 't2', 't3', 't4', 't5', 't6'], ['t1', 't2', 't5', 't4', 't3', 't6']],
    },
    {
      id: 'B02', kind: 'missing', patternId: 'P02', goal: 'request',
      situation: 'Ask for water.', situationTh: 'ขอน้ำ',
      model: 'Can I have water?', wordIds: ['W04'], keywords: ['Can', 'I', 'water'],
      frame: 'Can I ___ water?', options: ['have', 'has', 'having', 'to have'], answer: 'have',
    },
    {
      id: 'B03', kind: 'order', patternId: 'P03', goal: 'price-question',
      situation: 'Ask the price of the noodle soup.', situationTh: 'ถามราคาก๋วยเตี๋ยวน้ำ',
      model: 'How much is the noodle soup?', wordIds: [], keywords: ['How much', 'noodle soup'],
      tokens: tk('How', 'much', 'is', 'the', 'noodle soup', 'are'),
      accepted: [['t1', 't2', 't3', 't4', 't5']],
    },
    {
      id: 'B04', kind: 'missing', patternId: 'P04', goal: 'total-question',
      situation: 'You have your food and drink. Ask for the total price.', situationTh: 'ได้อาหารและเครื่องดื่มแล้ว ถามราคารวม',
      model: 'How much is it?', wordIds: [], keywords: ['How', 'is it'],
      frame: 'How ___ is it?', options: ['much', 'many', 'price', 'old'], answer: 'much',
    },
    {
      id: 'B05', kind: 'order', patternId: 'P05', goal: 'availability-question',
      situation: 'Your first choice is noodles. Ask if the vendor has them.', situationTh: 'อยากได้ก๋วยเตี๋ยว ถามว่ามีไหม',
      model: 'Do you have noodles?', wordIds: ['W03'], keywords: ['Do', 'have', 'noodles'],
      tokens: tk('Do', 'you', 'have', 'noodles', 'does'),
      accepted: [['t1', 't2', 't3', 't4']],
    },
    {
      id: 'B06', kind: 'frame', patternId: 'P06', goal: 'detail-question',
      situation: 'You cannot eat spicy food. Check the curry before you buy it.', situationTh: 'ไม่อยากกินเผ็ด ถามเรื่องแกงก่อนซื้อ',
      model: 'Is it spicy?', wordIds: ['W06'], keywords: ['Is', 'spicy'],
      options: ['P05', 'P06', 'P01', 'P04'],
    },
  ],
} satisfies z.input<typeof practiceSchema>;

export const PRACTICE = practiceSchema.parse(RAW);
export const CLOZES: readonly Cloze[] = PRACTICE.clozes;
export const BUILD_TASKS: readonly BuildTask[] = PRACTICE.buildTasks;

export const clozeFor = (id: WordId): Cloze => CLOZES.find((c) => c.wordId === id)!;
export const buildTask = (id: string): BuildTask => {
  const t = BUILD_TASKS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown build task ${id}`);
  return t;
};
export const patternFrame = (id: string) => MAP01_CONTENT.patterns.find((p) => p.id === id)!.frame;
