import { describe, expect, it } from 'vitest';
import { checkChoices, cleanText, cardFromChoices, DEFAULT_CHOICES, personalSentences } from '../../src/learning/personalise/personalise';
import { customerPayload } from '../../src/learning/mission/payloads';

describe('Personalise (spec Stage 5)', () => {
  it('cleans names and notes; rejects markup and over-long text', () => {
    expect(cleanText('  Ploy  ', 'name')).toEqual({ ok: true, value: 'Ploy' });
    expect(cleanText('พลอย', 'name')).toEqual({ ok: true, value: 'พลอย' });
    expect(cleanText('', 'name')).toEqual({ ok: true, value: null });
    expect(cleanText('<script>alert(1)</script>', 'name').ok).toBe(false);
    expect(cleanText('<b>Ploy</b>', 'name')).toEqual({ ok: false, error: 'BAD_CHARACTERS' });
    expect(cleanText('<img src=x onerror=alert(1)>', 'note')).toEqual({ ok: false, error: 'BAD_CHARACTERS' });
    expect(cleanText('a'.repeat(21), 'name')).toEqual({ ok: false, error: 'TOO_LONG' });
    expect(cleanText('No pork, please', 'note')).toEqual({ ok: true, value: 'No pork, please' });
  });

  it('a plan must be possible: no spicy plan B for a no-spicy card; meal + drink within budget', () => {
    expect(checkChoices(DEFAULT_CHOICES)).toEqual([]);
    expect(checkChoices({ ...DEFAULT_CHOICES, backupMealId: 'curry-rice' })).toEqual(['BACKUP_IS_SPICY']);
    expect(checkChoices({ ...DEFAULT_CHOICES, backupMealId: 'curry-rice', spice: 'spicy-ok' })).toEqual([]);
  });

  it('the card changes with the choices, keeps the locked first choice, and builds sentences from the patterns', () => {
    const c = { ...DEFAULT_CHOICES, cardName: 'Ploy', drinkId: 'orange-juice' as const, budget: 60 as const };
    const p = customerPayload(cardFromChoices(c));
    expect(p).toMatchObject({ cardName: 'Ploy', budget: 60, firstChoice: 'Noodle soup', planB: 'Chicken and rice', drink: 'Orange juice' });
    // STEP 02: polite drink request with a quantity phrase (was 'Can I have orange juice?').
    expect(personalSentences(c)).toEqual(['I’d like chicken and rice, please.', 'Can I have some orange juice, please?']);
  });
});
