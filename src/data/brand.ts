/**
 * Brand and naming lock (spec §1, §1.7). Every visible name comes from here so
 * titles, storage keys and reports stay consistent.
 */
export const BRAND = {
  name: 'SANOR WORD2WORD',
  subtitle: 'Pair & Speak Adventure',
  tagline: 'From Words to the Real World',
  slogan: 'Learn the Word • Build the Sentence • Complete the Mission • Speak for Real',
  promiseEn: 'Learn the word → Build the sentence → Complete the mission → Speak in real life',
  promiseTh: 'เรียนรู้คำศัพท์ → สร้างประโยค → ทำภารกิจ → นำไปพูดในชีวิตจริง',
  cycleName: 'WORD–LINK–LIFE',
} as const;

export const MAP01 = {
  id: 'map01-canteen',
  label: 'MAP 01',
  title: 'School Canteen',
  mission: 'Lunch Mission',
  // STEP 02: owner-proposed target wording (SWW-DEV-002 §20); same as CAN_DO cd0.
  canDo: 'I can order food and drinks, ask and answer questions about prices, and respond to my partner in a familiar situation.',
  story:
    'It is lunchtime. A new student does not know how to buy lunch in the canteen. Explore the canteen and find the words you need.',
} as const;

export const APP_VERSION = '0.13.0';
/** Content version is bumped whenever scored learning content changes (spec §18). */
// STEP 02: c0.3 → c0.4 (card examples, cloze stems/options, build models changed; word IDs and answer keys unchanged).
export const CONTENT_VERSION = 'map01-c0.4';
export const STORAGE_PREFIX = 'sanor-word2world';
