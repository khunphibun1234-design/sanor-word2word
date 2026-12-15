import { describe, expect, it } from 'vitest';
import { displayNameSchema, learnerProfileSchema } from '../../src/data/schemas';

describe('learner profile schema', () => {
  it('strips control characters and trims nicknames', () => {
    expect(displayNameSchema.parse('  Ploy\u0000\u0007 ')).toBe('Ploy');
  });
  it('rejects nicknames longer than 30 characters', () => {
    expect(displayNameSchema.safeParse('x'.repeat(31)).success).toBe(false);
  });
  it('requires a UUID learner id and a known level', () => {
    const base = { learnerId: crypto.randomUUID(), languageLevel: 'A1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    expect(learnerProfileSchema.safeParse(base).success).toBe(true);
    expect(learnerProfileSchema.safeParse({ ...base, learnerId: 'student-12' }).success).toBe(false);
    expect(learnerProfileSchema.safeParse({ ...base, languageLevel: 'B2' }).success).toBe(false);
  });
});
