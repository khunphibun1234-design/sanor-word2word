import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from './fixtures';
import { newLearner } from './helpers';

export const KEY = 'sanor-word2world:state';
export type Ev = { eventName: string; stage: string; payload: Record<string, unknown> };
export const rawEvents = (page: Page) => page.evaluate(() => localStorage.getItem('sanor-word2world:events') ?? '[]');
export const named = async (page: Page, n: string) => (JSON.parse(await rawEvents(page)) as Ev[]).filter((e) => e.eventName === n);
export const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const WORDS = ['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10'];

export async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe on ${label}`).toEqual([]);
}

/**
 * Stages 1–6 are covered by their own specs; here they are marked complete
 * (with both roles done) so a test starts right after the Lunch Mission.
 */
/** Recording needs the teacher's school approval on the device (Gate 08, option C). Seeded on by default. */
export const APPROVAL_KEY = 'sanor-word2world:recording-approval';

export async function seedAfterMission(page: Page, name = 'Ploy', { schoolApproved = true } = {}) {
  await newLearner(page, name);
  await page.evaluate(
    ({ k, words, approved, ak }) => {
      if (approved) localStorage.setItem(ak, JSON.stringify({ approvedAt: new Date().toISOString(), assessorId: 'T-ABC123' }));
      const s = JSON.parse(localStorage.getItem(k)!);
      const t = new Date().toISOString();
      for (const st of ['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact']) s.cycle.completed[st] = t;
      s.cycle.current = 'transfer';
      s.review.words = Object.fromEntries(words.map((id) => [id, { wordId: id, step: 'lesson-end', dueOn: null, lastReviewedAt: t, reviews: [{ step: 'immediate', at: t, correct: true }] }]));
      localStorage.setItem(k, JSON.stringify(s));
    },
    { k: KEY, words: WORDS, approved: schoolApproved, ak: APPROVAL_KEY },
  );
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
}

export async function seedBeforeMission(page: Page) {
  await newLearner(page);
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    const t = new Date().toISOString();
    for (const st of ['encounter', 'notice', 'retrieve', 'build']) s.cycle.completed[st] = t;
    s.cycle.current = 'personalise';
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
}

export const pick = (page: Page, group: string, value: string) => page.locator('.opt', { has: page.locator(`input[name="${group}"][value="${value}"]`) }).click();

/** Stage 7 through the UI: classroom route, two changes, evidence, reflection. */
export async function finishTransfer(page: Page) {
  await page.locator('.stop[data-stage="transfer"]').click();
  await pick(page, 'partner', 'classroom');
  await page.getByTestId('partner-next').click();
  await page.getByTestId('pick-place').selectOption('cafe');
  await page.getByTestId('pick-drink').selectOption('iced-tea');
  await page.getByTestId('save-plan').click();
  await page.getByTestId('we-talked').click();
  for (const fn of ['greet', 'order-food', 'ask-detail', 'ask-price']) await page.locator(`.check[data-fn="${fn}"]`).click();
  await page.getByTestId('partner-confirm').check();
  await page.getByTestId('save-evidence').click();
  for (const id of ['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5']) await pick(page, `cando-${id}`, 'with-help');
  await page.getByTestId('submit-reflection').click();
  await expect(page.getByTestId('map-complete')).toBeVisible();
}

export async function openMenuItem(page: Page, testId: string) {
  await page.getByRole('button', { name: 'Pause and menu' }).click();
  await page.getByTestId(testId).click();
}

/** window.print() would block a headless run: count calls instead. */
export const STUB_PRINT = () => {
  (window as unknown as { __printed: number }).__printed = 0;
  window.print = () => {
    (window as unknown as { __printed: number }).__printed++;
  };
};
