import { describe, expect, it } from 'vitest';
import { MAP01_CONTENT, WORD_IDS } from '../../src/missions/map01-canteen/content';
import { BUILD_TASKS, CLOZES, PRACTICE, patternFrame } from '../../src/missions/map01-canteen/practice';

describe('Practice content lock (Phase 05)', () => {
  it('has one cloze per word with exactly one blank and four different options', () => {
    expect(CLOZES.map((c) => c.wordId).sort()).toEqual([...WORD_IDS]);
    for (const c of CLOZES) {
      expect(c.text.split('___')).toHaveLength(2);
      expect(new Set(c.options).size).toBe(4);
      expect(c.options).toContain(c.wordId);
    }
  });

  it('has one build task per core pattern P01–P06, using the locked frames', () => {
    const core = MAP01_CONTENT.patterns.filter((p) => p.coreVisible).map((p) => p.id);
    expect(BUILD_TASKS.map((t) => t.patternId).sort()).toEqual(core.sort());
    expect(new Set(BUILD_TASKS.map((t) => t.kind))).toEqual(new Set(['order', 'missing', 'frame']));
    for (const t of BUILD_TASKS) expect(patternFrame(t.patternId)).toBeTruthy();
  });

  it('includes a request, a price question and an availability question (spec Stage 4)', () => {
    const goals = BUILD_TASKS.map((t) => t.goal);
    expect(goals).toEqual(expect.arrayContaining(['request', 'price-question', 'availability-question']));
  });

  it('uses curly apostrophes only and has Thai situation text for every task', () => {
    const text = JSON.stringify(PRACTICE);
    expect(text).not.toContain("'");
    for (const t of BUILD_TASKS) expect(t.situationTh).toMatch(/[฀-๿]/);
  });

  it('order tasks: the first accepted order spells the model sentence', () => {
    for (const t of BUILD_TASKS) {
      if (t.kind !== 'order') continue;
      const spelled = t.accepted[0]!.map((id) => t.tokens.find((x) => x.id === id)!.text).join(' ');
      expect(spelled.toLowerCase()).toBe(t.model.replace(/[.,?!]/g, '').toLowerCase());
    }
  });
});
