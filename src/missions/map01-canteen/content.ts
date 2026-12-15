/**
 * Map 01 content lock (spec §4). Single source of truth for words, patterns,
 * menu and budget. Validated with Zod when this module loads, so a broken
 * content edit fails at boot and in unit tests, never silently in a lesson.
 *
 * Text rules (see docs/CONTENT-AUDIT.md):
 * - British English, A1–A2, typographic apostrophe (’) in display text.
 * - Examples W01–W10 are the locked examples from spec §4.2, unchanged.
 * - Thai example translations are support text, not assessed.
 */
import { z } from 'zod';
import { SCENE_OBJECT_IDS, type SceneObjectId } from '../../game3d/assets/manifest';

export const WORD_IDS = ['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10'] as const;
export type WordId = (typeof WORD_IDS)[number];

const wordSchema = z.object({
  id: z.enum(WORD_IDS),
  en: z.string().min(1),
  th: z.string().min(1),
  /** Part of speech as used in the example sentence. */
  pos: z.enum(['noun', 'verb', 'adjective', 'determiner']),
  /** Syllables for reading support, e.g. ['men', 'u']. */
  syllables: z.array(z.string().min(1)).min(1),
  /** Index into `syllables` of the stressed syllable. */
  stress: z.number().int().min(0),
  example: z.string().min(1),
  exampleTh: z.string().min(1),
  sceneObjectId: z.enum(SCENE_OBJECT_IDS),
  /** Key into the recorded-audio manifest (audio/map01/<key>.mp3 when recorded). */
  audioKey: z.string().regex(/^[a-z0-9-]+$/),
  /** One-line Encounter clue: what the new student notices at this object. */
  clue: z.string().min(1),
});
export type Word = z.infer<typeof wordSchema>;

const patternSchema = z.object({
  id: z.string().regex(/^P\d{2}$/),
  frame: z.string().min(1),
  /** Communicative function (spec §4.7). */
  function: z.string().min(1),
  /** P01–P06: the owner's six core patterns, always visible in learning content. */
  coreVisible: z.boolean(),
});
export type Pattern = z.infer<typeof patternSchema>;

const menuItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['meal', 'drink']),
  priceBaht: z.number().int().positive(),
  spicy: z.boolean(),
  soldOutDuringMission: z.boolean(),
});
export type MenuItem = z.infer<typeof menuItemSchema>;

export const contentSchema = z
  .object({
    contentVersion: z.string(),
    words: z.array(wordSchema).length(10),
    patterns: z.array(patternSchema).length(12),
    menu: z.array(menuItemSchema).length(5),
    budgetBaht: z.number().int().positive(),
  })
  .superRefine((c, ctx) => {
    const ids = c.words.map((w) => w.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'duplicate word id' });
    const objs = c.words.map((w) => w.sceneObjectId);
    if (new Set(objs).size !== objs.length) ctx.addIssue({ code: 'custom', message: 'two words share a scene object' });
    for (const w of c.words) {
      if (w.stress >= w.syllables.length) ctx.addIssue({ code: 'custom', message: `${w.id}: stress index out of range` });
      if (w.syllables.join('').toLowerCase() !== w.en.toLowerCase()) ctx.addIssue({ code: 'custom', message: `${w.id}: syllables do not spell the word` });
      if (!w.example.toLowerCase().includes(w.en.toLowerCase())) ctx.addIssue({ code: 'custom', message: `${w.id}: example does not use the word` });
      if (/'/.test(w.example)) ctx.addIssue({ code: 'custom', message: `${w.id}: use ’ not ' in display text` });
    }
    if (c.patterns.filter((p) => p.coreVisible).length !== 6) ctx.addIssue({ code: 'custom', message: 'exactly six core patterns must be visible' });
  });
export type Map01Content = z.infer<typeof contentSchema>;

const RAW = {
  contentVersion: 'map01-c0.2',
  budgetBaht: 50,
  words: [
    { id: 'W01', en: 'menu', th: 'รายการอาหาร', pos: 'noun', syllables: ['men', 'u'], stress: 0, example: 'Can I see the menu?', exampleTh: 'ขอดูรายการอาหารได้ไหม', sceneObjectId: 'menu-board', audioKey: 'w01-menu', clue: 'A big board shows all the food you can buy today.' },
    { id: 'W02', en: 'rice', th: 'ข้าว', pos: 'noun', syllables: ['rice'], stress: 0, example: 'I’d like rice, please.', exampleTh: 'ขอข้าวด้วยครับ/ค่ะ', sceneObjectId: 'rice-tray', audioKey: 'w02-rice', clue: 'A tray of hot white rice. Most meals come with it.' },
    { id: 'W03', en: 'noodles', th: 'ก๋วยเตี๋ยว/เส้น', pos: 'noun', syllables: ['noo', 'dles'], stress: 0, example: 'Do you have noodles?', exampleTh: 'มีก๋วยเตี๋ยวไหม', sceneObjectId: 'noodle-bowl', audioKey: 'w03-noodles', clue: 'A bowl of hot soup with long, thin pieces in it.' },
    { id: 'W04', en: 'water', th: 'น้ำ', pos: 'noun', syllables: ['wa', 'ter'], stress: 0, example: 'Can I have water?', exampleTh: 'ขอน้ำได้ไหม', sceneObjectId: 'water-fridge', audioKey: 'w04-water', clue: 'Cold bottles in the fridge. You drink it every day.' },
    { id: 'W05', en: 'chicken', th: 'ไก่', pos: 'noun', syllables: ['chick', 'en'], stress: 0, example: 'I’d like chicken and rice.', exampleTh: 'ขอไก่กับข้าวครับ/ค่ะ', sceneObjectId: 'chicken-tray', audioKey: 'w05-chicken', clue: 'Fried pieces of meat from a bird that says “cluck”.' },
    { id: 'W06', en: 'spicy', th: 'เผ็ด', pos: 'adjective', syllables: ['spi', 'cy'], stress: 0, example: 'Is it spicy?', exampleTh: 'เผ็ดไหม', sceneObjectId: 'chilli-sign', audioKey: 'w06-spicy', clue: 'A red chilli sign. This food may burn your mouth!' },
    { id: 'W07', en: 'order', th: 'สั่งอาหาร', pos: 'verb', syllables: ['or', 'der'], stress: 0, example: 'Are you ready to order?', exampleTh: 'พร้อมสั่งอาหารหรือยัง', sceneObjectId: 'order-ticket', audioKey: 'w07-order', clue: 'The vendor writes what each student asks for on a ticket.' },
    { id: 'W08', en: 'price', th: 'ราคา', pos: 'noun', syllables: ['price'], stress: 0, example: 'What is the price?', exampleTh: 'ราคาเท่าไร', sceneObjectId: 'price-label', audioKey: 'w08-price', clue: 'A label with a number and the word “baht”.' },
    { id: 'W09', en: 'change', th: 'เงินทอน', pos: 'noun', syllables: ['change'], stress: 0, example: 'Here is your change.', exampleTh: 'นี่เงินทอนของคุณ', sceneObjectId: 'change-tray', audioKey: 'w09-change', clue: 'Coins the vendor gives back when you pay too much.' },
    { id: 'W10', en: 'enough', th: 'เพียงพอ', pos: 'determiner', syllables: ['e', 'nough'], stress: 1, example: 'Is 50 baht enough?', exampleTh: '50 บาทพอไหม', sceneObjectId: 'budget-card', audioKey: 'w10-enough', clue: 'Your card says 50 baht. Can you buy lunch with it?' },
  ],
  patterns: [
    { id: 'P01', frame: 'I’d like ___, please.', function: 'order food or drink', coreVisible: true },
    { id: 'P02', frame: 'Can I have ___?', function: 'request an item', coreVisible: true },
    { id: 'P03', frame: 'How much is ___?', function: 'ask the price of an item', coreVisible: true },
    { id: 'P04', frame: 'How much is it?', function: 'ask the total price', coreVisible: true },
    { id: 'P05', frame: 'Do you have ___?', function: 'ask if an item is available', coreVisible: true },
    { id: 'P06', frame: 'Is it spicy?', function: 'check a food detail', coreVisible: true },
    { id: 'P07', frame: 'Here you are.', function: 'give money or an item', coreVisible: false },
    { id: 'P08', frame: 'Here is your change.', function: 'give change', coreVisible: false },
    { id: 'P09', frame: 'Sorry, ___ is sold out.', function: 'report that an item is unavailable', coreVisible: false },
    { id: 'P10', frame: 'Would you like ___ instead?', function: 'suggest an alternative', coreVisible: false },
    { id: 'P11', frame: 'Yes, please. / No, thank you.', function: 'accept or decline', coreVisible: false },
    { id: 'P12', frame: 'Thank you.', function: 'close politely', coreVisible: false },
  ],
  menu: [
    { id: 'chicken-rice', name: 'Chicken and rice', kind: 'meal', priceBaht: 25, spicy: false, soldOutDuringMission: false },
    { id: 'curry-rice', name: 'Spicy curry with rice', kind: 'meal', priceBaht: 20, spicy: true, soldOutDuringMission: false },
    { id: 'noodle-soup', name: 'Noodle soup', kind: 'meal', priceBaht: 20, spicy: false, soldOutDuringMission: true },
    { id: 'bottled-water', name: 'Bottled water', kind: 'drink', priceBaht: 5, spicy: false, soldOutDuringMission: false },
    { id: 'orange-juice', name: 'Orange juice', kind: 'drink', priceBaht: 10, spicy: false, soldOutDuringMission: false },
  ],
} satisfies z.input<typeof contentSchema>;

/** Throws at module load if the content lock is broken (caught by the app error boundary and by unit tests). */
export const MAP01_CONTENT: Map01Content = contentSchema.parse(RAW);

export const WORDS: readonly Word[] = MAP01_CONTENT.words;

export function word(id: WordId): Word {
  const w = WORDS.find((x) => x.id === id);
  if (!w) throw new Error(`Unknown word ${id}`);
  return w;
}

export function wordForObject(objectId: SceneObjectId): Word | null {
  return WORDS.find((w) => w.sceneObjectId === objectId) ?? null;
}

export const isWordId = (v: unknown): v is WordId => typeof v === 'string' && (WORD_IDS as readonly string[]).includes(v);
