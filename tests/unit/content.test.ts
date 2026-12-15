import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION } from '../../src/data/brand';
import { SCENE_OBJECTS } from '../../src/game3d/assets/manifest';
import { contentSchema, MAP01_CONTENT, WORDS, wordForObject } from '../../src/missions/map01-canteen/content';

describe('Map 01 content lock', () => {
  it('has exactly the ten locked words, in order, with the locked Thai meanings and examples (spec §4.2)', () => {
    expect(WORDS.map((w) => [w.id, w.en, w.th, w.example])).toEqual([
      ['W01', 'menu', 'รายการอาหาร', 'Can I see the menu?'],
      ['W02', 'rice', 'ข้าว', 'I’d like rice, please.'],
      ['W03', 'noodles', 'ก๋วยเตี๋ยว/เส้น', 'Do you have noodles?'],
      ['W04', 'water', 'น้ำ', 'Can I have water?'],
      ['W05', 'chicken', 'ไก่', 'I’d like chicken and rice.'],
      ['W06', 'spicy', 'เผ็ด', 'Is it spicy?'],
      ['W07', 'order', 'สั่งอาหาร', 'Are you ready to order?'],
      ['W08', 'price', 'ราคา', 'What is the price?'],
      ['W09', 'change', 'เงินทอน', 'Here is your change.'],
      ['W10', 'enough', 'เพียงพอ', 'Is 50 baht enough?'],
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
