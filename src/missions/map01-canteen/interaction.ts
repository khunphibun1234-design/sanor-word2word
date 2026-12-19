/**
 * Lunch Mission turn protocol (spec §4.7, decision D3 "Speak, then the
 * listener confirms"). Each turn is one communicative function spoken by one
 * role; the other role confirms what they heard on the shared board.
 *
 * Hints never contain private facts: keywords and frames are generic, and the
 * L3 audio model uses a neutral example (rice, fish, milk, 15 baht) so the speaker
 * still has to use their own card. No complete script is shown. The UI labels
 * these as "Example only". STEP 02: the neutral money examples are now
 * internally consistent (total 15, pay 100, change 85) and none of them is a
 * real total (25/30/35), budget (40/50/60) or change of this mission.
 */
import { z } from 'zod';

export const ROLES = ['customer', 'vendor'] as const;
export type Role = (typeof ROLES)[number];

export const CONFIRM_KINDS = ['function', 'first-choice', 'availability', 'alternative', 'spicy-answer', 'drink', 'total', 'payment', 'change'] as const;
export type ConfirmKind = (typeof CONFIRM_KINDS)[number];

const turnSchema = z.object({
  id: z.string().regex(/^T\d{2}$/),
  /** Spec §4.7 function number 1–10. */
  fn: z.number().int().min(1).max(10),
  speaker: z.enum(ROLES),
  /** Hint level 0: the communication goal only. */
  goal: z.string().min(1),
  goalTh: z.string().min(1),
  /** Hint level 1. */
  keywords: z.array(z.string().min(1)).min(1).max(4),
  /** Hint level 2. */
  frame: z.string().min(1),
  /** Hint level 3: audio model with a neutral example, not the speaker's private facts. */
  example: z.string().min(1),
  /** What the listener confirms. */
  confirm: z.enum(CONFIRM_KINDS),
  /** For `function` turns: what the listener heard, as three plain options (first is correct). */
  heardOptions: z.array(z.string()).length(3).optional(),
  /** Question shown to the listener. */
  listenerPrompt: z.string().min(1),
});
export type Turn = z.infer<typeof turnSchema>;

const RAW: z.input<typeof turnSchema>[] = [
  { id: 'T01', fn: 1, speaker: 'customer', goal: 'Greet the vendor.', goalTh: 'ทักทายแม่ค้า/พ่อค้า', keywords: ['Hello', 'Good afternoon'], frame: 'Hello!', example: 'Hello! Good afternoon.', confirm: 'function', heardOptions: ['A greeting', 'A price', 'Goodbye'], listenerPrompt: 'Vendor: what did the customer say?' },
  { id: 'T02', fn: 2, speaker: 'vendor', goal: 'Greet the customer and ask what they want.', goalTh: 'ทักทายและถามว่าลูกค้าต้องการอะไร', keywords: ['What', 'would', 'like'], frame: 'What would you like?', example: 'Hello! What would you like?', confirm: 'function', heardOptions: ['What would you like?', 'Is it spicy?', 'Here is your change.'], listenerPrompt: 'Customer: what did the vendor ask?' },
  { id: 'T03', fn: 3, speaker: 'customer', goal: 'Ask for your first-choice meal.', goalTh: 'ขออาหารที่อยากกินเป็นอันดับแรก', keywords: ['Do', 'you', 'have'], frame: 'Do you have ___?', example: 'Do you have rice?', confirm: 'first-choice', listenerPrompt: 'Vendor: which meal did the customer ask for?' },
  { id: 'T04', fn: 4, speaker: 'vendor', goal: 'Check your card. Tell the customer if you have it.', goalTh: 'ดูการ์ด แล้วบอกลูกค้าว่ามีหรือไม่มี', keywords: ['Sorry', 'sold out'], frame: 'Sorry, ___ is sold out.', example: 'Sorry, the rice is sold out.', confirm: 'availability', listenerPrompt: 'Customer: what did the vendor say about your meal?' },
  { id: 'T05', fn: 5, speaker: 'vendor', goal: 'Suggest a meal you have today.', goalTh: 'แนะนำอาหารที่มีวันนี้', keywords: ['Would', 'like', 'instead'], frame: 'Would you like ___ instead?', example: 'Would you like fish instead?', confirm: 'alternative', listenerPrompt: 'Customer: which meal do you choose from what you heard?' },
  { id: 'T06', fn: 6, speaker: 'customer', goal: 'Check if this meal is spicy.', goalTh: 'ถามว่าอาหารนี้เผ็ดไหม', keywords: ['Is', 'spicy'], frame: 'Is it spicy?', example: 'Is it spicy?', confirm: 'function', heardOptions: ['Is it spicy?', 'How much is it?', 'Do you have water?'], listenerPrompt: 'Vendor: what did the customer ask?' },
  { id: 'T07', fn: 6, speaker: 'vendor', goal: 'Check your card. Answer the spice question.', goalTh: 'ดูการ์ด แล้วตอบว่าเผ็ดหรือไม่', keywords: ['Yes', 'No', 'spicy'], frame: 'Yes, it is. / No, it isn’t.', example: 'No, it isn’t spicy.', confirm: 'spicy-answer', listenerPrompt: 'Customer: is the meal spicy?' },
  { id: 'T08', fn: 7, speaker: 'customer', goal: 'Order your drink.', goalTh: 'สั่งเครื่องดื่ม', keywords: ['Can', 'I', 'have'], frame: 'Can I have ___?', example: 'Can I have some milk, please?', confirm: 'drink', listenerPrompt: 'Vendor: which drink did the customer order?' },
  { id: 'T09', fn: 8, speaker: 'customer', goal: 'Ask the total price.', goalTh: 'ถามราคารวม', keywords: ['How', 'much', 'is it'], frame: 'How much is it?', example: 'How much is it?', confirm: 'function', heardOptions: ['How much is it?', 'Is it spicy?', 'Thank you.'], listenerPrompt: 'Vendor: what did the customer ask?' },
  { id: 'T10', fn: 8, speaker: 'vendor', goal: 'Add the prices on your card. Tell the total.', goalTh: 'บวกราคาจากการ์ด แล้วบอกราคารวม', keywords: ['It’s', 'baht'], frame: 'It’s ___ baht.', example: 'It’s 15 baht.', confirm: 'total', listenerPrompt: 'Customer: how much is it?' },
  { id: 'T11', fn: 9, speaker: 'customer', goal: 'Pay with the money on your card.', goalTh: 'จ่ายเงินตามที่มีในการ์ด', keywords: ['Here', 'you', 'are'], frame: 'Here you are. ___ baht.', example: 'Here you are. 100 baht.', confirm: 'payment', listenerPrompt: 'Vendor: how much did the customer give you?' },
  { id: 'T12', fn: 9, speaker: 'vendor', goal: 'Work out the change. Give it to the customer.', goalTh: 'คิดเงินทอน แล้วทอนให้ลูกค้า', keywords: ['Here', 'change', 'baht'], frame: 'Here is your change. ___ baht.', example: 'Here is your change. 85 baht.', confirm: 'change', listenerPrompt: 'Customer: how much change did you get?' },
  { id: 'T13', fn: 10, speaker: 'customer', goal: 'Thank the vendor and say goodbye.', goalTh: 'ขอบคุณและบอกลา', keywords: ['Thank', 'Goodbye'], frame: 'Thank you. Goodbye!', example: 'Thank you. Goodbye!', confirm: 'function', heardOptions: ['Thank you. Goodbye!', 'Do you have noodles?', 'How much is it?'], listenerPrompt: 'Vendor: what did the customer say?' },
];

export const TURNS: readonly Turn[] = z
  .array(turnSchema)
  .superRefine((ts, ctx) => {
    const fns = new Set(ts.map((t) => t.fn));
    for (let f = 1; f <= 10; f++) if (!fns.has(f)) ctx.addIssue({ code: 'custom', message: `function ${f} has no turn` });
    for (const t of ts) {
      if (t.confirm === 'function' && !t.heardOptions) ctx.addIssue({ code: 'custom', message: `${t.id}: function turn needs heardOptions` });
      if (JSON.stringify(t).includes("'")) ctx.addIssue({ code: 'custom', message: `${t.id}: straight apostrophe` });
    }
  })
  .parse(RAW);

export const turn = (id: string): Turn => {
  const t = TURNS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown turn ${id}`);
  return t;
};
export const TURN_ORDER = TURNS.map((t) => t.id);
