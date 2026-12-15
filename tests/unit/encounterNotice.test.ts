import { describe, expect, it } from 'vitest';
import { encounterReady, exploredCount, initialEncounter, predict, predictionOptions, REQUIRED_CLUES, viewClue } from '../../src/learning/encounter/encounter';
import { EXAMPLE_DWELL_MS, exposedCount, isExposed, noticeReady, openCard, recordAudio, recordExampleDwell, type VocabularyState } from '../../src/learning/vocabulary/exposure';
import { WORD_IDS } from '../../src/missions/map01-canteen/content';

const T = '2026-12-15T02:00:00.000Z';
const L = '6f1c2a54-3b0e-4f5e-9c8a-1d2e3f4a5b6c';

describe('Encounter rules', () => {
  it('a clue counts only after the prediction is answered; three are required, plus the story', () => {
    let s = initialEncounter();
    s = viewClue(s, 'W01', T);
    s = viewClue(s, 'W02', T);
    s = viewClue(s, 'W03', T);
    expect(exploredCount(s)).toBe(0); // opened only
    for (const id of ['W01', 'W02'] as const) s = (predict(s, id, id, T) as { ok: true; state: typeof s }).state;
    expect(encounterReady(s, true)).toBe(false);
    s = (predict(s, 'W03', 'unsure', T) as { ok: true; state: typeof s }).state; // "not sure" is a valid answer
    expect(exploredCount(s)).toBe(REQUIRED_CLUES);
    expect(encounterReady(s, false)).toBe(false); // story not acknowledged
    expect(encounterReady(s, true)).toBe(true);
  });
  it('the same object twice counts once', () => {
    let s = viewClue(initialEncounter(), 'W01', T);
    s = viewClue(s, 'W01', '2026-12-15T03:00:00.000Z');
    expect(s.clues.W01!.viewedAt).toBe(T);
  });
  it('predicting without opening the clue, or changing a prediction, is rejected', () => {
    expect(predict(initialEncounter(), 'W01', 'W01', T)).toMatchObject({ ok: false, error: { code: 'CLUE_NOT_VIEWED' } });
    let s = viewClue(initialEncounter(), 'W01', T);
    s = (predict(s, 'W01', 'W02', T) as { ok: true; state: typeof s }).state;
    expect(predict(s, 'W01', 'W01', T)).toMatchObject({ ok: false, error: { code: 'ALREADY_PREDICTED' } });
    expect(s.clues.W01!.prediction).toBe('W02');
  });
  it('prediction options: three different words, the answer exactly once, not always first, stable after reload', () => {
    const positions = new Set<number>();
    for (const id of WORD_IDS) {
      const o = predictionOptions(id);
      expect(new Set(o).size).toBe(3);
      expect(o.filter((x) => x === id)).toHaveLength(1);
      positions.add(o.indexOf(id));
      expect(predictionOptions(id)).toEqual(o);
    }
    expect(positions.size).toBe(3);
  });
});

describe('Notice exposure rules', () => {
  it('nothing exists before a card is opened (no word marked on page load)', () => {
    const v: VocabularyState = {};
    expect(exposedCount(v)).toBe(0);
    expect(recordAudio(v, 'W01', T)).toMatchObject({ ok: false, error: { code: 'CARD_NOT_OPENED' } });
    expect(recordExampleDwell(v, 'W01', 9999, T)).toMatchObject({ ok: false });
  });
  it('opening a card alone is not exposure', () => {
    const v = openCard({}, L, 'W01');
    expect(v.W01!.meaningViewed).toBe(true);
    expect(isExposed(v.W01)).toBe(false);
  });
  it('audio played = exposure; audio is counted separately from reading', () => {
    const r = recordAudio(openCard({}, L, 'W01'), 'W01', T);
    if (!r.ok) throw new Error();
    expect(r.state.W01).toMatchObject({ audioPlayedCount: 1, exampleViewed: false, exposedAt: T });
  });
  it('reading the example for 5 s = exposure; less is not', () => {
    const v = openCard({}, L, 'W02');
    const short = recordExampleDwell(v, 'W02', EXAMPLE_DWELL_MS - 1, T);
    if (!short.ok) throw new Error();
    expect(isExposed(short.state.W02)).toBe(false);
    const long = recordExampleDwell(v, 'W02', EXAMPLE_DWELL_MS, T);
    if (!long.ok) throw new Error();
    expect(long.state.W02).toMatchObject({ exampleViewed: true, audioPlayedCount: 0, exposedAt: T });
  });
  it('first exposure time is kept; mastery fields are untouched', () => {
    let v = openCard({}, L, 'W03');
    v = (recordAudio(v, 'W03', T) as { ok: true; state: VocabularyState }).state;
    v = (recordAudio(v, 'W03', '2026-12-15T05:00:00.000Z') as { ok: true; state: VocabularyState }).state;
    expect(v.W03).toMatchObject({ exposedAt: T, audioPlayedCount: 2, firstRetrievalCorrect: null, retrievalAttempts: 0, sentenceUseCount: 0, interactionUseObserved: false, transferUseObserved: false });
  });
  it('Notice is ready only when all ten words are exposed', () => {
    let v: VocabularyState = {};
    for (const id of WORD_IDS.slice(0, 9)) v = (recordAudio(openCard(v, L, id), id, T) as { ok: true; state: VocabularyState }).state;
    expect(noticeReady(v)).toBe(false);
    v = (recordExampleDwell(openCard(v, L, 'W10'), 'W10', 6000, T) as { ok: true; state: VocabularyState }).state;
    expect(noticeReady(v)).toBe(true);
  });
});
