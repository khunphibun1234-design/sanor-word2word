import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION } from '../../src/data/brand';
import { SCENE_OBJECTS } from '../../src/game3d/assets/manifest';
import { contentSchema, MAP01_CONTENT, WORDS, wordForObject } from '../../src/missions/map01-canteen/content';

describe('Map 01 content lock', () => {
  // STEP 02 (map01-c0.4): examples and Thai are the owner-approved SWW-DEV-002 §9 values (spec §4.2 originals are in
  // docs/SWW-STEP02-CONTENT-CHANGELOG.md). Word IDs and words are still locked; the check is still exact.
  it('has exactly the ten locked words, in order, with the STEP 02 Thai meanings and examples', () => {
    expect(WORDS.map((w) => [w.id, w.en, w.th, w.example, w.exampleTh])).toEqual([
      ['W01', 'menu', 'รายการอาหาร', 'Can I see the menu, please?', 'ขอดูเมนูหน่อยได้ไหมครับ/คะ'],
      ['W02', 'rice', 'ข้าว', 'I’d like some rice, please.', 'ขอข้าวหน่อยครับ/ค่ะ'],
      ['W03', 'noodles', 'เส้นก๋วยเตี๋ยวหรืออาหารประเภทเส้น', 'Do you have any noodles?', 'มีก๋วยเตี๋ยวไหมครับ/คะ'],
      ['W04', 'water', 'น้ำดื่ม', 'Can I have a bottle of water, please?', 'ขอน้ำดื่มหนึ่งขวดได้ไหมครับ/คะ'],
      ['W05', 'chicken', 'เนื้อไก่', 'I’d like chicken and rice, please.', 'ขอไก่กับข้าวครับ/ค่ะ'],
      ['W06', 'spicy', 'เผ็ด', 'Is it spicy?', 'เผ็ดไหมครับ/คะ'],
      ['W07', 'order', 'สั่งอาหาร', 'Are you ready to order?', 'พร้อมสั่งอาหารหรือยังครับ/คะ'],
      ['W08', 'price', 'ราคา', 'What’s the price of the noodle soup?', 'ก๋วยเตี๋ยวน้ำราคาเท่าไรครับ/คะ'],
      ['W09', 'change', 'เงินทอน', 'Here’s your change.', 'นี่เงินทอนครับ/ค่ะ'],
      ['W10', 'enough', 'พอ, เพียงพอ', 'Do I have enough money?', 'ฉันมีเงินพอไหม'],
    ]);
  });
  it('locks the menu, prices and budget (spec §4.4)', () => {
    expect(MAP01_CONTENT.budgetBaht).toBe(50);
    expect(MAP01_CONTENT.menu.map((m) => [m.name, m.priceBaht, m.spicy, m.soldOutDuringMission])).toEqual([
      ['Chicken and rice', 25, false, false],
      ['Spicy curry with rice', 20, true, false],
      ['Noodle soup', 20, false, true],
      ['Bottled water', 5, false, false],
      ['Orange juice', 10, false, false],
    ]);
  });
  it('keeps the six core patterns visible and twelve patterns in total (spec §4.3)', () => {
    expect(MAP01_CONTENT.patterns.filter((p) => p.coreVisible).map((p) => p.frame)).toEqual([
      'I’d like ___, please.', 'Can I have ___?', 'How much is ___?', 'How much is it?', 'Do you have ___?', 'Is it spicy?',
    ]);
  });
  it('every word points at its own scene object and the scene agrees', () => {
    for (const w of WORDS) {
      const obj = SCENE_OBJECTS.find((o) => o.id === w.sceneObjectId)!;
      expect(obj.wordId).toBe(w.id);
      expect(wordForObject(w.sceneObjectId)?.id).toBe(w.id);
    }
    expect(wordForObject('vendor')).toBeNull();
  });
  it('content version matches the app’s stored content version', () => {
    expect(MAP01_CONTENT.contentVersion).toBe(CONTENT_VERSION);
  });
  it('rejects broken content: wrong count, bad stress, straight apostrophe, example without the word', () => {
    const base = structuredClone(MAP01_CONTENT);
    expect(contentSchema.safeParse({ ...base, words: base.words.slice(0, 9) }).success).toBe(false);
    const bad = (patch: object) => contentSchema.safeParse({ ...base, words: [{ ...base.words[0]!, ...patch }, ...base.words.slice(1)] }).success;
    expect(bad({ stress: 5 })).toBe(false);
    expect(bad({ example: "I'd see the menu." })).toBe(false);
    expect(bad({ example: 'Can I see it?' })).toBe(false);
    expect(bad({ syllables: ['me', 'nu', 'x'] })).toBe(false);
  });
});
