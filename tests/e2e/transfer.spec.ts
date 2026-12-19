import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { newLearner, waitForHeadingFocus } from './helpers';

type Ev = { eventName: string; stage: string; payload: Record<string, unknown> };
const KEY = 'sanor-word2world:state';
const rawEvents = (page: Page) => page.evaluate(() => localStorage.getItem('sanor-word2world:events') ?? '[]');
const named = async (page: Page, n: string) => (JSON.parse(await rawEvents(page)) as Ev[]).filter((e) => e.eventName === n);
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const EN: Record<string, string> = { W01: 'menu', W02: 'rice', W03: 'noodles', W04: 'water', W05: 'chicken', W06: 'spicy', W07: 'order', W08: 'price', W09: 'change', W10: 'enough' };
const WORDS = Object.keys(EN);

async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe on ${label}`).toEqual([]);
}

/**
 * Stages 1-6 are covered by their own specs. Here they are marked complete in
 * saved state, with the end-of-lesson review due today (as Interact leaves it).
 */
async function seed(page: Page, upTo: 'personalise' | 'transfer') {
  await newLearner(page);
  await page.evaluate(
    ({ k, upTo, words }) => {
      const s = JSON.parse(localStorage.getItem(k)!);
      const t = new Date().toISOString();
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const stages = upTo === 'transfer' ? ['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact'] : ['encounter', 'notice', 'retrieve', 'build'];
      for (const st of stages) s.cycle.completed[st] = t;
      s.cycle.current = upTo;
      s.review.words = Object.fromEntries(words.map((id) => [id, { wordId: id, step: 'lesson-end', dueOn: upTo === 'transfer' ? today : null, lastReviewedAt: t, reviews: [{ step: 'immediate', at: t, correct: true }] }]));
      localStorage.setItem(k, JSON.stringify(s));
    },
    { k: KEY, upTo, words: WORDS },
  );
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
}
async function reachTransfer(page: Page) {
  await seed(page, 'transfer');
  await page.locator('.stop[data-stage="transfer"]').click();
  await expect(page.getByTestId('transfer-screen')).toHaveAttribute('data-step', '0');
  await waitForHeadingFocus(page);
}
const pick = (page: Page, group: string, value: string) => page.locator('.opt', { has: page.locator(`input[name="${group}"][value="${value}"]`) }).click();
const pickRadio = (page: Page, value: string) => pick(page, 'partner', value);

async function plan(page: Page, partner = 'trusted-friend', details: Record<string, string> = { place: 'night-market', food: 'fried-rice' }) {
  await pickRadio(page, partner);
  await page.getByTestId('partner-next').click();
  for (const [k, v] of Object.entries(details)) await page.getByTestId(`pick-${k}`).selectOption(v);
  await page.getByTestId('save-plan').click();
  await expect(page.getByTestId('talk-card')).toBeVisible();
}
async function evidence(page: Page, fns = ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank']) {
  await page.getByTestId('we-talked').click();
  for (const fn of fns) await page.locator(`.check[data-fn="${fn}"]`).click();
  await page.getByTestId('partner-confirm').check();
  await page.getByTestId('save-evidence').click();
  await expect(page.getByTestId('transfer-screen')).toHaveAttribute('data-step', '4');
}
async function reflect(page: Page, level = 'can', comment = '') {
  for (const id of ['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5']) await pick(page, `cando-${id}`, level);
  if (comment) await page.getByTestId('reflect-comment').fill(comment);
  await page.getByTestId('submit-reflection').click();
}

test.describe('Stage 7 Transfer, reflection and spaced review', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
  });

  test('Transfer is locked until Interact is complete', async ({ page }) => {
    await seed(page, 'personalise');
    await expect(page.locator('.stop[data-stage="transfer"]')).toHaveAttribute('data-status', 'locked');
    await page.locator('.stop[data-stage="transfer"]').click();
    await expect(page.getByTestId('transfer-screen')).toHaveCount(0);
    await expect(page.getByTestId('review-banner')).toHaveCount(0); // the end-of-lesson review waits for the mission
  });

  test('partner, two changed details, talk card, evidence and Can-do reflection complete the map', async ({ page }) => {
    await reachTransfer(page);
    await expect(page.getByTestId('transfer-screen').locator('.opt')).toHaveCount(6);
    await expect(page.getByText('Trusted Friend/Partner')).toBeVisible();
    await axe(page, 'transfer partner');
    await pickRadio(page, 'trusted-friend');
    await page.getByTestId('partner-next').click();

    // One change only (the partner) is not enough.
    await expect(page.getByTestId('changes')).toHaveAttribute('data-count', '1');
    await page.getByTestId('save-plan').click();
    await expect(page.getByTestId('plan-errors')).toContainText('at least two');
    await expect(page.getByTestId('plan-errors')).toBeFocused();
    await axe(page, 'transfer details with error');
    await page.getByTestId('pick-food').selectOption('fried-rice');
    await expect(page.getByTestId('changes')).toHaveAttribute('data-count', '2');
    // Ordering the sold-out item is refused.
    await page.getByTestId('pick-soldOut').selectOption('fried-rice');
    await page.getByTestId('save-plan').click();
    await expect(page.getByTestId('plan-errors')).toContainText('sold out');
    await page.getByTestId('pick-soldOut').selectOption('sandwich');
    await page.getByTestId('save-plan').click();

    // Talk card: steps first; sentences only on request.
    const card = page.getByTestId('talk-card');
    await expect(card.locator('li')).toHaveCount(7);
    await expect(card).toContainText('Order fried rice.');
    await expect(card).not.toContainText('I’d like fried rice');
    await axe(page, 'talk card');
    await page.getByTestId('show-sentences').click();
    await expect(card).toContainText('You: “Do you have any sandwiches?”'); // STEP 02: grammar-aware question
    await expect(card).toContainText('I’d like fried rice, please.');
    expect((await named(page, 'hint_requested')).filter((e) => e.stage === 'transfer')).toHaveLength(1);

    // Evidence needs the partner's confirmation.
    await page.getByTestId('we-talked').click();
    for (const fn of ['greet', 'order-food', 'ask-price', 'pay-thank']) await page.locator(`.check[data-fn="${fn}"]`).click();
    await page.getByTestId('save-evidence').click();
    await expect(page.getByTestId('evidence-errors')).toContainText('partner needs to confirm');
    await axe(page, 'evidence with error');
    await page.getByTestId('partner-confirm').check();
    await page.getByTestId('save-evidence').click();
    await expect(page.getByTestId('transfer-screen')).toHaveAttribute('data-step', '4');

    // Reflection: all six statements; the comment is checked and stays out of events.
    await expect(page.getByTestId('submit-reflection')).toBeDisabled();
    await axe(page, 'reflection');
    await reflect(page, 'with-help', '<b>great</b>');
    await expect(page.locator('#reflect-comment-err')).toContainText('simple punctuation');
    await expect(page.getByTestId('reflect-comment')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('b', { hasText: 'great' })).toHaveCount(0);
    await page.getByTestId('reflect-comment').fill('I can order at the night market!');
    await page.getByTestId('submit-reflection').click();
    await expect(page.getByTestId('map-complete')).toBeVisible();
    await axe(page, 'map complete');
    await expect(page.locator('.stop[data-stage="transfer"]')).toHaveAttribute('data-status', 'completed');

    const s = await saved(page);
    expect(s.cycle.mapCompleted).toBe(true);
    expect(s.reflections[0]).toMatchObject({ transferPartnerType: 'trusted-friend', changedDetails: ['partner', 'food', 'available'], learnerComment: 'I can order at the night market!' });
    expect(s.rewards.badges).toContain('map01-reflection');
    const raw = await rawEvents(page);
    expect(raw).not.toContain('night market!');
    expect((await named(page, 'transfer_details_changed'))[0]!.payload).toMatchObject({ changedCount: 3, food: 'fried-rice', soldOut: 'sandwich' });
    expect((await named(page, 'transfer_evidence_added'))[0]!.payload).toMatchObject({ mode: 'partner', functions: 4, partnerConfirmed: true, talkCardUsed: true });
    expect(await named(page, 'map_completed')).toHaveLength(1);

    // Summary: seven separate dimensions, the Can-do answers and the review plan; reflection survives a reload.
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await expect(page.getByTestId('review-banner')).toHaveAttribute('data-due', '10'); // review comes first on the map sheet
    await page.locator('.stop[data-stage="transfer"]').click();
    await expect(page.getByTestId('map-complete')).toBeVisible();
    await page.getByTestId('go-summary').click();
    await expect(page.getByTestId('summary-screen')).toBeVisible();
    await expect(page.getByTestId('dimension-table').locator('thead th')).toHaveCount(8);
    await expect(page.getByTestId('dimension-table').locator('tbody tr')).toHaveCount(10);
    await expect(page.getByTestId('dimension-table').locator('tr[data-word="W02"] td[data-dim="usedInTransfer"]')).toHaveAttribute('data-on', 'true');
    await expect(page.getByTestId('summary-can-do')).toContainText('With some help');
    await expect(page.getByTestId('summary-screen')).not.toContainText(/mastered/i);
    await expect(page.getByTestId('review-queue')).toHaveAttribute('data-due', '10');
    await axe(page, 'summary');
  });

  test('the classroom activity is an equal route: same steps, same stars and XP', async ({ page }) => {
    await reachTransfer(page);
    const before = (await saved(page)).rewards;
    await plan(page, 'classroom', { place: 'cafe', drink: 'iced-tea' });
    await evidence(page, ['greet', 'ask-first', 'order-food', 'ask-price']);
    await reflect(page, 'not-yet');
    await expect(page.getByTestId('map-complete')).toContainText('classroom activity');
    const after = (await saved(page)).rewards;
    expect(after.stars).toBe(before.stars + 1);
    expect(after.xp - before.xp).toBe(50); // 30 Transfer evidence + 20 reflection, whatever the Can-do answers
    expect((await named(page, 'transfer_partner_selected'))[0]!.payload).toEqual({ partnerType: 'classroom', classroom: true });
  });

  test('"Later" keeps the plan; it resumes after a reload', async ({ page }) => {
    await reachTransfer(page);
    await plan(page);
    await page.getByTestId('talk-later').click();
    await expect(page.getByTestId('mission-sheet')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.locator('.stop[data-stage="transfer"]').click();
    await expect(page.getByTestId('transfer-screen')).toHaveAttribute('data-step', '2');
    await expect(page.getByTestId('talk-card')).toContainText('Order fried rice.');
  });

  test('§20.3 scenario 12: a returning learner sees the spaced-review queue the next day', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 15, 9) });
    await reachTransfer(page);
    await plan(page);
    await evidence(page);
    await reflect(page);
    await page.getByTestId('go-review').click();
    await expect(page.getByTestId('review-screen')).toHaveAttribute('data-mode', 'queue');
    await expect(page.getByTestId('review-queue')).toHaveAttribute('data-due', '10');
    await expect(page.getByTestId('review-due-line')).toContainText('10 words to review today.');
    await axe(page, 'review queue');
    await page.getByTestId('start-review').click();
    await expect(page.getByTestId('review-screen')).toHaveAttribute('data-mode', 'session');

    // End-of-lesson review: every word once; one wrong answer.
    let wrongDone = false;
    for (let i = 0; i < 10; i++) {
      const s = await saved(page);
      const it = s.review.session.items[s.review.session.index];
      await expect(page.getByTestId('item-count')).toContainText(`Review ${i + 1} of 10`);
      if (it.type === 'audio-to-word' && (await page.getByTestId('cant-listen').count())) await page.getByTestId('cant-listen').click();
      const answer = async (v: string) => {
        if (it.type === 'typed-recall') await page.getByTestId('typed-answer').fill(v);
        else await page.locator(`[data-choice="${v}"]`).click();
        await page.getByTestId('check').click();
      };
      if (!wrongDone) {
        await answer(it.type === 'typed-recall' ? 'zzz' : it.options.find((o: string) => o !== it.wordId));
        await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'clue');
        if (i === 0) await axe(page, 'review item feedback');
        await page.getByTestId('try-again').click();
        wrongDone = true;
      }
      await answer(it.type === 'typed-recall' ? EN[it.wordId]! : it.wordId);
      await page.getByTestId('next-item').click();
    }
    await expect(page.getByTestId('review-done')).toBeVisible();
    await page.getByTestId('review-close').click();
    await expect(page.getByTestId('review-due-line')).toContainText('Nothing to review today. Next review: Wed 16 Dec');
    const s1 = await saved(page);
    expect(Object.values(s1.review.words).filter((w) => (w as { step: string }).step === 'day-1')).toHaveLength(9);
    expect(Object.values(s1.review.words).filter((w) => (w as { step: string }).step === 'lesson-end')).toHaveLength(1);

    // The next morning.
    await page.clock.setFixedTime(new Date(2026, 11, 16, 8));
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await expect(page.getByTestId('review-banner')).toHaveAttribute('data-due', '10');
    await page.getByTestId('open-review').click();
    await expect(page.getByTestId('review-queue').locator('tr[data-due="true"]')).toHaveCount(10);
    await expect(page.getByTestId('review-queue')).toContainText('Next day · today');
    await expect(page.getByTestId('review-queue')).toContainText('15 Dec');
    await axe(page, 'review queue next day');
    const ev = await named(page, 'review_scheduled');
    expect(ev.filter((e) => e.payload.dueOn === '2026-12-16')).toHaveLength(10);
  });

  test('the review is also reachable from the menu, and says when nothing is due', async ({ page }) => {
    await seed(page, 'personalise');
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await page.getByTestId('menu-review').click();
    await expect(page.getByTestId('review-screen')).toHaveAttribute('data-mode', 'queue');
    await expect(page.getByTestId('review-due-line')).toContainText('after the Lunch Mission');
    await expect(page.getByTestId('start-review')).toHaveCount(0);
    await axe(page, 'review queue waiting');
  });
  test('keyboard only: choose a partner, change details and save the plan', async ({ page }) => {
    await reachTransfer(page);
    await page.locator('input[name="partner"][value="junior-buddy"]').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('input[name="partner"][value="junior-buddy"]')).toBeChecked();
    await page.getByTestId('partner-next').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('transfer-screen')).toHaveAttribute('data-step', '1');
    await page.getByTestId('pick-drink').focus();
    await page.keyboard.type('i'); // type-ahead: Iced tea (orange juice is already on the Map 01 menu)
    await page.getByTestId('save-plan').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('talk-card')).toBeVisible();
    await expect(page.getByTestId('talk-card')).toContainText('Order iced tea.');
  });

  test('offline: the saved plan and the review queue still open after a reload', async ({ page, context }) => {
    await reachTransfer(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await plan(page);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.locator('.stop[data-stage="transfer"]').click();
    await expect(page.getByTestId('talk-card')).toContainText('Order fried rice.');
    await page.getByTestId('talk-later').click();
    await page.getByTestId('open-review').click();
    await expect(page.getByTestId('review-queue')).toHaveAttribute('data-due', '10');
    await context.setOffline(false);
  });
});
