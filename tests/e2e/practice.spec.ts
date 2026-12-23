import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { FAKE_TTS, NO_TTS } from './fakes';
import { expect, test } from './fixtures';
import { newLearner, pickFromList, waitForHeadingFocus } from './helpers';

type Ev = { eventName: string; stage: string; payload: Record<string, unknown> };
const events = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sanor-word2world:events') ?? '[]') as Ev[]);
const named = async (page: Page, n: string) => (await events(page)).filter((e) => e.eventName === n);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sanor-word2world:state') ?? 'null'));
const EN: Record<string, string> = { W01: 'menu', W02: 'rice', W03: 'noodles', W04: 'water', W05: 'chicken', W06: 'spicy', W07: 'order', W08: 'price', W09: 'change', W10: 'enough' };
type Item = { id: string; wordId: string; type: string; options: string[] };

async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe on ${label}`).toEqual([]);
}

/** Finish Encounter and Notice through the UI, then open Retrieve. */
async function reachRetrieve(page: Page) {
  await newLearner(page);
  for (const id of ['menu-board', 'water-fridge', 'budget-card']) {
    await pickFromList(page, id);
    await page.getByTestId('clue-dialog').locator('[data-prediction="unsure"]').click();
    await page.getByTestId('clue-dialog').getByRole('button', { name: 'Keep exploring' }).click();
  }
  await page.getByTestId('go-notice').click();
  await page.locator('.word-tile[data-word="W01"]').click();
  for (let i = 0; i < 10; i++) {
    // Read the example for 5 s is slow; listening (fake or real) or a long read both work. Use listening when audio exists.
    await page.getByTestId('listen-word').click();
    await expect(page.getByTestId('card-status')).toHaveAttribute('data-exposed', 'true', { timeout: 8000 });
    if (i < 9) await page.getByTestId('next-card').click();
  }
  await page.keyboard.press('Escape');
  await page.getByTestId('go-retrieve').click();
  await expect(page.getByTestId('retrieval-item')).toBeVisible();
  await waitForHeadingFocus(page);
}

async function currentItem(page: Page): Promise<Item> {
  const s = await saved(page);
  return s.retrieve.items[s.retrieve.index] as Item;
}
async function answerItem(page: Page, item: Item, value: string) {
  if (item.type === 'typed-recall') await page.getByTestId('typed-answer').fill(value);
  else await page.locator(`[data-choice="${value}"]`).click();
  await page.getByTestId('check').click();
}
const right = (item: Item) => (item.type === 'typed-recall' ? EN[item.wordId]! : item.wordId);
const wrong = (item: Item) => (item.type === 'typed-recall' ? 'zzz' : item.options.find((o) => o !== item.wordId)!);

async function finishRetrieve(page: Page) {
  for (;;) {
    const s = await saved(page);
    if (s.retrieve.index >= s.retrieve.items.length) break;
    const item = s.retrieve.items[s.retrieve.index] as Item;
    if (item.type === 'audio-to-word' && (await page.getByTestId('cant-listen').count())) await page.getByTestId('cant-listen').click();
    await answerItem(page, item, right(item));
    await page.getByTestId('next-item').click();
  }
  await expect(page.getByTestId('retrieve-summary')).toBeVisible();
}

const BUILD_RIGHT: Record<string, string[]> = { B01: ['t1', 't2', 't3', 't4', 't5', 't6'], B02: ['have'], B03: ['t1', 't2', 't3', 't4', 't5'], B04: ['much'], B05: ['t1', 't2', 't3', 't4'], B06: ['P06'] };
async function buildCurrent(page: Page, tokens: string[]) {
  const kind = await page.getByTestId('build-task').getAttribute('data-kind');
  if (kind === 'order') for (const t of tokens) await page.getByTestId('word-bank').locator(`[data-token="${t}"]`).click();
  else await page.locator(`[data-choice="${tokens[0]}"]`).click();
  await page.getByTestId('check').click();
}

test.describe('Stage 3 Retrieve and Stage 4 Build', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
  });

  test('answers stay hidden until commitment; feedback ladder; first attempt kept; Retrieve unlocks Build', async ({ page }) => {
    await reachRetrieve(page);
    await expect(page.locator('.stop[data-stage="build"]')).toHaveAttribute('data-status', 'locked');
    await expect(page.getByTestId('item-count')).toContainText('Item 1 of 15');
    await expect(page.getByTestId('feedback')).toHaveCount(0);
    await expect(page.getByTestId('check')).toBeDisabled();
    // Nothing in the page marks the right option before the learner commits.
    const item = await currentItem(page);
    expect(await page.locator('[data-correct], [data-answer], [data-result]').count()).toBe(0);
    if (item.type !== 'typed-recall') await expect(page.locator('[data-choice]')).toHaveCount(4);

    // 1st wrong: focused clue and another try.
    await answerItem(page, item, wrong(item));
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'clue');
    await expect(page.getByTestId('feedback')).toHaveAttribute('role', 'status');
    await expect(page.getByTestId('feedback')).toBeFocused();
    await page.getByTestId('try-again').click();
    // 2nd wrong: the model is shown, then the learner answers it themselves.
    await answerItem(page, item, wrong(item));
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'model');
    await page.getByTestId('try-again').click();
    await answerItem(page, item, right(item));
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
    // Owner request (2026-12-23): the right answer stands out in bold green, only after it is right.
    if (item.type === 'typed-recall') await expect(page.getByTestId('typed-answer')).toHaveClass(/is-correct/);
    else await expect(page.locator('[data-result="correct"]')).toHaveAttribute('data-choice', item.wordId);
    await expect(page.locator('[data-result="correct"], .is-correct')).toHaveCount(1);
    await expect(page.getByTestId('answer-word')).toHaveCSS('font-weight', '800');

    const s = await saved(page);
    const rec = s.retrieve.records[item.id];
    expect(rec.attempts.map((a: { correct: boolean }) => a.correct)).toEqual([false, false, true]);
    expect(rec.attempts[2].afterModel).toBe(true);
    expect(s.vocabulary[item.wordId]).toMatchObject({ firstRetrievalCorrect: false, latestRetrievalCorrect: true });
    expect((await named(page, 'retrieval_answered')).map((e) => e.payload.correct)).toEqual([false, false, true]);
    expect(await named(page, 'retrieval_retried')).toHaveLength(2);

    await page.getByTestId('next-item').click();
    await finishRetrieve(page);
    await expect(page.getByTestId('retrieve-summary')).toContainText('14 of 15');
    await expect(page.getByTestId('retrieve-summary')).not.toContainText(/master/i);
    await expect(page.getByTestId('review-words')).toContainText(EN[item.wordId]!);
    expect(await named(page, 'retrieve_completed')).toHaveLength(1);
    await expect(page.locator('.stop[data-stage="build"]')).not.toHaveAttribute('data-status', 'locked');

    // Build: hint ladder, specific problem, rebuild, completion after ≥3 built.
    await page.getByTestId('go-build').click();
    await expect(page.getByTestId('build-task')).toHaveAttribute('data-task', 'B01');
    await page.getByTestId('hint').click();
    await expect(page.getByTestId('hint-text')).toContainText('I’d like · please');
    await page.getByTestId('hint').click();
    await expect(page.getByTestId('hint-text')).toContainText('I’d like ___, please.');
    await buildCurrent(page, ['t2', 't1', 't3', 't4', 't5', 't6']);
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'problem');
    await expect(page.getByTestId('feedback')).toContainText('You have all the words you need. Check the word order.');
    await page.getByTestId('try-again').click();
    await page.getByTestId('clear').click();
    await expect(page.getByTestId('answer-row').locator('[data-token]')).toHaveCount(0);
    for (let i = 0; i < 6; i++) {
      const id = (await page.getByTestId('build-task').getAttribute('data-task'))!;
      await buildCurrent(page, BUILD_RIGHT[id]!);
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
      await page.getByTestId('next-task').click();
    }
    await expect(page.getByTestId('build-summary')).toBeVisible();
    await expect(page.getByTestId('built-count')).toContainText('6');
    expect(await named(page, 'build_completed')).toHaveLength(1);
    expect((await named(page, 'sentence_submitted'))[0]!.payload).toMatchObject({ taskId: 'B01', correct: false, problem: 'wrong-order', hintLevel: 2 });
    expect((await named(page, 'token_selected')).length).toBeGreaterThan(10);
    const d = await saved(page);
    expect(d.cycle.current).toBe('personalise');
    // Evidence holds ids and codes only, never the learner's name.
    expect(JSON.stringify(await events(page))).not.toContain('Ploy');
  });

  test('STEP 02.1 (CNT-077): the short B05 answer in a wrong order shows the word-order message, not missing words', async ({ page }) => {
    await reachRetrieve(page);
    await finishRetrieve(page);
    await page.getByTestId('go-build').click();
    for (;;) {
      const id = (await page.getByTestId('build-task').getAttribute('data-task'))!;
      if (id === 'B05') break;
      await buildCurrent(page, BUILD_RIGHT[id]!);
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
      await page.getByTestId('next-task').click();
    }
    // "Do have you noodles?": all the tiles of the accepted short answer, wrong order.
    await buildCurrent(page, ['t1', 't3', 't2', 't4']);
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'problem');
    await expect(page.getByTestId('feedback')).toContainText('You have all the words you need. Check the word order.');
    await expect(page.getByTestId('feedback')).not.toContainText(/missing/i);
    await page.getByTestId('try-again').click();
    await page.getByTestId('clear').click();
    // The second wrong attempt shows the model (feedback ladder); the problem code is still recorded.
    await buildCurrent(page, ['t1', 't2', 't3']);
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'model');
    await page.getByTestId('try-again').click();
    await expect(page.getByTestId('answer-row').locator('[data-token]')).toHaveCount(0);
    await buildCurrent(page, BUILD_RIGHT.B05!);
    await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
    const b05 = (await named(page, 'sentence_submitted')).filter((e) => e.payload.taskId === 'B05').map((e) => [e.payload.correct, e.payload.problem]);
    expect(b05).toEqual([[false, 'wrong-order'], [false, 'missing-words'], [true, null]]);
  });

  test('reload resumes the same item; replay gives a new order', async ({ page }) => {
    await reachRetrieve(page);
    const first = await currentItem(page);
    await answerItem(page, first, right(first));
    await page.getByTestId('next-item').click();
    const second = await currentItem(page);
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.locator('.stop[data-stage="retrieve"]').click();
    await expect(page.getByTestId('retrieval-item')).toHaveAttribute('data-item', second.id);
    await expect(page.getByTestId('item-count')).toContainText('Item 2 of 15');
    const order1 = (await saved(page)).retrieve.items.map((i: Item) => i.wordId).join();
    await finishRetrieve(page);
    await page.getByTestId('replay').click();
    await expect(page.getByTestId('item-count')).toContainText('Item 1 of 15');
    const s = await saved(page);
    expect(s.retrieve.round).toBe(2);
    expect(s.retrieve.items.map((i: Item) => i.wordId).join()).not.toBe(order1);
    expect(await named(page, 'retrieve_completed')).toHaveLength(1);
  });

  test('keyboard only: choose with arrow keys, submit with Enter, type a word', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop-chromium', 'keyboard path on desktop');
    await reachRetrieve(page);
    for (let n = 0; n < 4; n++) {
      const item = await currentItem(page);
      if (item.type === 'typed-recall') {
        await page.getByTestId('typed-answer').focus();
        await page.keyboard.type(EN[item.wordId]!.toUpperCase() + ' ');
        await page.keyboard.press('Enter');
      } else {
        if (item.type === 'audio-to-word') {
          await page.getByTestId('play-prompt').focus();
          await page.keyboard.press('Enter');
        }
        // Focus the first option, select it with Space, then move with arrow keys to the target.
        await page.locator('[data-choice] input').first().focus();
        await page.keyboard.press('Space');
        const target = item.options.indexOf(item.wordId);
        for (let k = 0; k < target; k++) await page.keyboard.press('ArrowRight');
        await expect(page.locator(`[data-choice="${item.wordId}"] input`)).toBeChecked();
        await page.keyboard.press('Enter');
      }
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
      await expect(page.getByTestId('feedback')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByTestId('next-item')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('item-count')).toContainText(`Item ${n + 2} of 15`);
      await waitForHeadingFocus(page);
    }
    expect((await saved(page)).retrieve.index).toBe(4);
  });
  test('typed recall accepts case and spaces, and stores only a normalised word', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop-chromium', 'once is enough');
    await reachRetrieve(page);
    for (;;) {
      const item = await currentItem(page);
      if (item.type === 'typed-recall') {
        await page.getByTestId('typed-answer').fill('I am Ploy 123');
        await page.getByTestId('check').click();
        await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'clue');
        await page.getByTestId('try-again').click();
        await expect(page.getByTestId('typed-answer')).toBeFocused();
        await page.getByTestId('typed-answer').fill(`  ${EN[item.wordId]!.toUpperCase()}. `);
        await page.getByTestId('check').click();
        await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
        const s = await saved(page);
        expect(s.retrieve.records[item.id].attempts.map((a: { value: string }) => a.value)).toEqual(['other', EN[item.wordId]]);
        expect(JSON.stringify(s)).not.toContain('Ploy 123');
        expect(JSON.stringify(await events(page))).not.toContain('Ploy');
        break;
      }
      if (item.type === 'audio-to-word') await page.getByTestId('cant-listen').click();
      await answerItem(page, item, right(item));
      await page.getByTestId('next-item').click();
    }
  });

  test('axe: retrieval item, feedback, summary, build task with hints, patterns', async ({ page }) => {
    test.skip(!['desktop-chromium', 'iphone-se-land', 'small-land'].includes(test.info().project.name), 'axe runs on three viewports');
    await reachRetrieve(page);
    await axe(page, 'retrieval item');
    const item = await currentItem(page);
    await page.getByTestId('hint').click();
    await axe(page, 'retrieval hint');
    await answerItem(page, item, wrong(item));
    await axe(page, 'retrieval feedback');
    await page.getByTestId('try-again').click();
    await answerItem(page, item, right(item));
    await page.getByTestId('next-item').click();
    await finishRetrieve(page);
    await axe(page, 'retrieve summary');
    await page.getByTestId('go-build').click();
    await waitForHeadingFocus(page);
    await page.getByTestId('word-bank').locator('[data-token="t1"]').click();
    for (let k = 0; k < 3; k++) await page.getByTestId('hint').click();
    await axe(page, 'build task with hints');
    await page.locator('.patterns summary').click();
    await axe(page, 'pattern study');
  });
});

test.describe('Retrieve without audio', () => {
  test('audio item falls back to the written meaning and records text-fallback', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop-chromium', 'fallback once on desktop');
    // Notice needs exposure: with no TTS the learner reads each example for 5 s. Seed TTS for Notice, then remove it before Retrieve.
    await page.addInitScript(FAKE_TTS);
    await reachRetrieve(page);
    await page.addInitScript(NO_TTS);
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.locator('.stop[data-stage="retrieve"]').click();
    await expect(page.getByTestId('retrieval-item')).toBeVisible();
    for (;;) {
      const item = await currentItem(page);
      if (item.type === 'audio-to-word') {
        await expect(page.getByTestId('play-prompt')).toHaveCount(0);
        await expect(page.getByTestId('prompt-audio-status')).toHaveAttribute('data-state', 'fallback');
        await answerItem(page, item, right(item));
        const ans = (await named(page, 'retrieval_answered')).at(-1)!;
        expect(ans.payload).toMatchObject({ itemType: 'audio-to-word', modality: 'text-fallback', correct: true });
        break;
      }
      await answerItem(page, item, right(item));
      await page.getByTestId('next-item').click();
    }
  });
});
