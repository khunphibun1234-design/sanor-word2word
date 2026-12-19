/**
 * Map 01 Stage 7 Transfer content (spec §2.2, §3.2, §3.4 Stage 7).
 * Zod-validated at load. The partner list uses the neutral label
 * "Trusted Friend/Partner" (spec §17). No partner is ever named or contacted
 * by the app: the learner only chooses a type.
 */
import { z } from 'zod';
import type { WordId } from './content';

export const PARTNER_TYPES = ['classmate', 'parent-guardian', 'trusted-friend', 'junior-buddy', 'senior-buddy', 'classroom'] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

const partnerSchema = z.object({ id: z.enum(PARTNER_TYPES), label: z.string(), th: z.string(), idea: z.string(), ideaTh: z.string() });
export const PARTNERS = z.array(partnerSchema).length(6).parse([
  { id: 'classmate', label: 'Classmate', th: 'เพื่อนร่วมชั้น', idea: 'Order food together at a shop or the canteen.', ideaTh: 'สั่งอาหารด้วยกันที่ร้านหรือโรงอาหาร' },
  { id: 'parent-guardian', label: 'Parent/Guardian', th: 'ผู้ปกครอง', idea: 'Plan dinner or buy food together.', ideaTh: 'วางแผนมื้อเย็นหรือซื้ออาหารด้วยกัน' },
  { id: 'trusted-friend', label: 'Trusted Friend/Partner', th: 'เพื่อนหรือคนที่ไว้ใจ', idea: 'Agree on food for the weekend.', ideaTh: 'ตกลงกันว่าจะกินอะไรวันหยุด' },
  { id: 'junior-buddy', label: 'M.1 Junior Buddy', th: 'รุ่นน้อง ม.1', idea: 'Help a younger student order lunch in English.', ideaTh: 'ช่วยรุ่นน้องสั่งอาหารกลางวันเป็นภาษาอังกฤษ' },
  { id: 'senior-buddy', label: 'M.3–6 Senior Buddy', th: 'รุ่นพี่ ม.3–6', idea: 'Order with a senior student, then swap roles.', ideaTh: 'สั่งอาหารกับรุ่นพี่ แล้วสลับบทบาท' },
  { id: 'classroom', label: 'Classroom activity', th: 'กิจกรรมในห้องเรียน', idea: 'Role-play a shop in class with a classmate or your teacher. It counts the same.', ideaTh: 'แสดงบทบาทร้านค้าในห้องเรียนกับเพื่อนหรือครู ได้คะแนนเท่ากัน' },
]);
export const partner = (id: PartnerType) => PARTNERS.find((p) => p.id === id)!;

/**
 * STEP 02 grammar-aware phrases (talk card and personalised sentences):
 * - `phrase`: the item as named in a goal ("Order fried rice.") and after "I’d like".
 * - `requestPhrase`: optional quantity phrase for "Can I have ___, please?" with uncountable drinks
 *   ("a bottle of water", "some milk"), so the card never models "Can I have bottled water?".
 * - `askPhrase`: optional phrase for "Do you have ___?" ("any sandwiches").
 * - `soldOutLine`: optional full line; otherwise the line is "Sorry, the <phrase> is sold out." (definite, singular).
 *   A phrase with "a/an" must give both `askPhrase` and `soldOutLine`, so "a sandwich is sold out" can never appear.
 */
const optionSchema = z
  .object({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string(), phrase: z.string(), requestPhrase: z.string().optional(), askPhrase: z.string().optional(), soldOutLine: z.string().optional(), words: z.array(z.string()), spicy: z.boolean().default(false) });
/** Food and drink items (places use `optionSchema` only). */
const itemSchema = optionSchema.refine((o) => !/^an? /.test(o.phrase) || (!!o.askPhrase && !!o.soldOutLine), 'an item with "a/an" needs askPhrase and soldOutLine');
export type DetailOption = z.infer<typeof optionSchema>;

/** Places. `school-canteen` is the Map 01 place. */
export const PLACES = z.array(optionSchema).parse([
  { id: 'school-canteen', label: 'School canteen', phrase: 'the school canteen', words: [] },
  { id: 'night-market', label: 'Night market', phrase: 'the night market', words: [] },
  { id: 'cafe', label: 'Café', phrase: 'a café', words: [] },
  { id: 'food-court', label: 'Food court', phrase: 'a food court', words: [] },
  { id: 'home', label: 'Home kitchen', phrase: 'home', words: [] },
  { id: 'convenience-store', label: 'Convenience store', phrase: 'a convenience store', words: [] },
]);

/** Food. The first three are the Map 01 menu meals (not a change). */
export const FOODS = z.array(itemSchema).parse([
  { id: 'chicken-rice', label: 'Chicken and rice', phrase: 'chicken and rice', words: ['W05', 'W02'] },
  { id: 'noodle-soup', label: 'Noodle soup', phrase: 'noodle soup', words: ['W03'] },
  { id: 'curry-rice', label: 'Spicy curry with rice', phrase: 'spicy curry with rice', words: ['W06', 'W02'], spicy: true },
  { id: 'fried-rice', label: 'Fried rice', phrase: 'fried rice', words: ['W02'] },
  { id: 'fried-chicken', label: 'Fried chicken', phrase: 'fried chicken', words: ['W05'] },
  { id: 'papaya-salad', label: 'Papaya salad', phrase: 'papaya salad', words: [], spicy: true },
  { id: 'sandwich', label: 'Sandwich', phrase: 'a sandwich', askPhrase: 'any sandwiches', soldOutLine: 'Sorry, the sandwiches are sold out.', words: [] },
  { id: 'mango-sticky-rice', label: 'Mango sticky rice', phrase: 'mango sticky rice', words: ['W02'] },
]);

/** Drinks. The first two are the Map 01 menu drinks (not a change). */
export const DRINKS = z.array(itemSchema).parse([
  { id: 'bottled-water', label: 'Bottled water', phrase: 'bottled water', requestPhrase: 'a bottle of water', words: ['W04'] },
  { id: 'orange-juice', label: 'Orange juice', phrase: 'orange juice', requestPhrase: 'some orange juice', words: [] },
  { id: 'milk', label: 'Milk', phrase: 'milk', requestPhrase: 'some milk', words: [] },
  { id: 'iced-tea', label: 'Iced tea', phrase: 'iced tea', requestPhrase: 'some iced tea', words: [] },
  { id: 'thai-tea', label: 'Thai tea', phrase: 'Thai tea', requestPhrase: 'some Thai tea', words: [] },
  { id: 'soy-milk', label: 'Soy milk', phrase: 'soy milk', requestPhrase: 'some soy milk', words: [] },
]);

export const TRANSFER_BUDGETS = [20, 30, 40, 50, 60, 80, 100] as const;
export type TransferBudget = (typeof TRANSFER_BUDGETS)[number];
/** "Sold out" can be any food or drink, or nothing. Map 01: noodle soup. */
export const NOTHING_SOLD_OUT = 'nothing';

export const MAP01_PLACE = 'school-canteen';
export const MAP01_FOODS = ['chicken-rice', 'noodle-soup', 'curry-rice'];
export const MAP01_DRINKS = ['bottled-water', 'orange-juice'];
export const MAP01_SOLD_OUT = 'noodle-soup';
export const MAP01_PARTNER_TYPES: PartnerType[] = ['classmate', 'classroom'];

export const itemOption = (id: string): DetailOption | undefined => [...FOODS, ...DRINKS].find((o) => o.id === id);
export const placeOption = (id: string) => PLACES.find((o) => o.id === id);
export const optionWords = (o: DetailOption | undefined) => (o?.words ?? []) as WordId[];

/** STEP 02: grammar-aware phrases (see `optionSchema`). */
export const requestPhrase = (o: DetailOption) => o.requestPhrase ?? o.phrase;
export const askPhrase = (o: DetailOption) => o.askPhrase ?? o.phrase;
export const soldOutLine = (o: DetailOption) => o.soldOutLine ?? `Sorry, the ${o.phrase} is sold out.`;

/** Spec §3.2: the target Can-do statement (cd0) and the five supporting statements. */
export const CAN_DO = z.array(z.object({ id: z.string().regex(/^cd[0-5]$/), en: z.string(), th: z.string() })).length(6).parse([
  // STEP 02 (§20): owner-proposed wording. "order" matches W07 and the mission; "my partner" matches the pair task.
  { id: 'cd0', en: 'I can order food and drinks, ask and answer questions about prices, and respond to my partner in a familiar situation.', th: 'ฉันสั่งอาหารและเครื่องดื่ม ถามและตอบคำถามเรื่องราคา และโต้ตอบกับคู่ของฉันในสถานการณ์ที่คุ้นเคยได้' },
  { id: 'cd1', en: 'I can recognise and use ten words related to a school canteen.', th: 'ฉันรู้จักและใช้คำศัพท์เกี่ยวกับโรงอาหารได้ 10 คำ' },
  { id: 'cd2', en: 'I can build short requests and questions using familiar sentence patterns.', th: 'ฉันสร้างคำขอและคำถามสั้น ๆ จากรูปประโยคที่คุ้นเคยได้' },
  { id: 'cd3', en: 'I can ask for clarification or an alternative when an item is unavailable.', th: 'ฉันขอให้อีกฝ่ายพูดซ้ำหรืออธิบายให้ชัดขึ้น หรือขอสิ่งอื่นแทนได้ เมื่อของที่ต้องการไม่มี' },
  { id: 'cd4', en: 'I can check a price, total and change using simple English.', th: 'ฉันตรวจราคา ราคารวม และเงินทอนเป็นภาษาอังกฤษง่าย ๆ ได้' },
  { id: 'cd5', en: 'I can adapt the language to a different food or real-life situation.', th: 'ฉันปรับภาษาไปใช้กับอาหารอื่นหรือสถานการณ์จริงอื่นได้' },
]);
export type CanDoId = 'cd0' | 'cd1' | 'cd2' | 'cd3' | 'cd4' | 'cd5';
export const CAN_DO_IDS: CanDoId[] = ['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5'];
export const CAN_DO_LEVELS = ['can', 'with-help', 'not-yet'] as const;
export type CanDoLevel = (typeof CAN_DO_LEVELS)[number];
export const CAN_DO_LEVEL_TEXT: Record<CanDoLevel, { en: string; th: string }> = {
  can: { en: 'Yes, I can', th: 'ทำได้' },
  'with-help': { en: 'With some help', th: 'ทำได้ถ้ามีคนช่วย' },
  'not-yet': { en: 'Not yet', th: 'ยังทำไม่ได้' },
};
