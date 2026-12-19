import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { newLearner, waitForHeadingFocus } from './helpers';

type Ev = { eventName: string; stage: string; payload: Record<string, unknown> };
const KEY = 'sanor-word2world:state';
const rawEvents = (page: Page) => page.evaluate(() => localStorage.getItem('sanor-word2world:events') ?? '[]');
const events = async (page: Page) => JSON.parse(await rawEvents(page)) as Ev[];
const named = async (page: Page, n: string) => (await events(page)).filter((e) => e.eventName === n);
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);

async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe on ${label}`).toEqual([]);
}

/**
 * Stages 1-4 are covered by their own specs; here they are marked complete in
 * saved state so each test starts at Stage 5 Personalise.
 */
async function reachPersonalise(page: Page) {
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
  await page.locator('.stop[data-stage="personalise"]').click();
  await expect(page.getByTestId('personalise-screen')).toBeVisible();
  await waitForHeadingFocus(page);
}

const pick = (page: Page, group: string, value: string) => page.locator('.opt', { has: page.locator(`input[name="${group}"][value="${value}"]`) }).click();

/** Personal card: chicken and rice as plan B, orange juice, no spicy food, 50 baht. */
async function makeCard(page: Page, { name = 'Nok', note = 'I like mango' } = {}) {
  await page.getByTestId('input-card-name').fill(name);
  await page.getByTestId('input-food-note').fill(note);
  await page.getByTestId('input-food-note').blur();
  await pick(page, 'drink', 'orange-juice');
  await page.getByTestId('make-card').click();
  await page.getByTestId('use-card').click();
  await page.getByTestId('go-interact').click();
  await expect(page.getByTestId('pair-intro')).toBeVisible();
}

async function pairUp(page: Page) {
  await page.getByTestId('create-room').click();
  const code = (await page.getByTestId('code-value').textContent())!.trim();
  await page.getByTestId('hide-code').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('join').click();
  await expect(page.getByTestId('briefing')).toBeVisible();
  return code;
}

async function brief(page: Page) {
  for (const role of ['customer', 'vendor']) {
    await expect(page.getByTestId('briefing')).toHaveAttribute('data-role', role);
    await page.getByTestId('reveal-card').click();
    await page.getByTestId('hide-card').click();
  }
  await expect(page.getByTestId('board')).toBeVisible();
}

const BASE: Record<string, string> = {
  T01: 'A greeting',
  T02: 'What would you like?', // STEP 02: corrected option text (was 'What would I like?')
  T03: 'noodle-soup',
  T04: 'sold-out',
  T05: 'chicken-rice',
  T06: 'Is it spicy?',
  T07: 'not-spicy',
  T08: 'bottled-water',
  T09: 'How much is it?',
  T10: '30',
  T11: '50',
  T12: '20',
  T13: 'Thank you. Goodbye!', // STEP 02: same punctuation as the T13 frame
};
/** Round 1 uses the personal card (orange juice): 25 + 10 = 35, paid 50, change 15. */
const ROUND1 = { ...BASE, T08: 'orange-juice', T10: '35', T12: '15' };

async function turn(page: Page, value: string) {
  await page.getByTestId('said-it').click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-step', 'listen');
  await page.locator(`[data-choice="${value}"]`).click();
  await page.getByTestId('confirm-heard').click();
}

async function playRound(page: Page, answers: Record<string, string>, stopAt?: string) {
  for (;;) {
    if ((await page.getByTestId('round-done').count()) || (await page.getByTestId('mission-complete').count())) return;
    const id = (await page.getByTestId('board').getAttribute('data-turn'))!;
    if (id === stopAt) return;
    await turn(page, answers[id]!);
  }
}

test.describe('Stage 5 Personalise and Stage 6 Interact (local pass-and-play)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
  });

  test('personalise: free text is checked, rendered as text and never put in events', async ({ page }) => {
    await reachPersonalise(page);
    await expect(page.getByTestId('first-choice')).toContainText('Noodle soup');
    await axe(page, 'personalise');

    await page.getByTestId('input-card-name').fill('<b>Nok</b>');
    await page.getByTestId('input-card-name').blur();
    await expect(page.getByTestId('personalise-screen').getByRole('alert').first()).toBeVisible();
    await expect(page.getByTestId('make-card')).toBeDisabled();
    await expect(page.locator('b', { hasText: 'Nok' })).toHaveCount(0);

    // A spicy plan B conflicts with "no spicy food".
    await page.getByTestId('input-card-name').fill('Nok');
    await page.getByTestId('input-card-name').blur();
    await pick(page, 'backup', 'curry-rice');
    await expect(page.getByTestId('choice-errors')).toBeVisible();
    await expect(page.getByTestId('make-card')).toBeDisabled();
    await pick(page, 'spice', 'spicy-ok');
    await expect(page.getByTestId('choice-errors')).toHaveCount(0);
    await pick(page, 'spice', 'no-spicy');
    await pick(page, 'backup', 'chicken-rice');

    await page.getByTestId('input-food-note').fill('I like mango');
    await page.getByTestId('input-food-note').blur();
    await pick(page, 'budget', '40');
    await page.getByTestId('make-card').click();
    const preview = page.getByTestId('card-preview');
    await expect(preview).toContainText('Nok');
    await expect(preview).toContainText('40 baht');
    await expect(preview).toContainText('I like mango');
    await axe(page, 'card preview');
    await page.getByTestId('use-card').click();
    await expect(page.locator('.stop[data-stage="personalise"]')).toHaveAttribute('data-status', 'completed');

    const raw = await rawEvents(page);
    expect(raw).not.toContain('Nok');
    expect(raw).not.toContain('mango');
    const changes = await named(page, 'profile_choice_changed');
    expect(changes.find((e) => e.payload.field === 'cardName')?.payload.provided).toBe(true);
    expect(await named(page, 'mission_card_generated')).toHaveLength(1);
    expect(await named(page, 'personalise_completed')).toHaveLength(1);
  });

  test('pair code: wrong code is refused; code and its hash never reach events', async ({ page }) => {
    await reachPersonalise(page);
    await makeCard(page);
    await axe(page, 'pair intro');
    await page.getByTestId('create-room').click();
    const code = (await page.getByTestId('code-value').textContent())!.trim();
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    await axe(page, 'pair code');
    await page.getByTestId('hide-code').click();
    await expect(page.getByTestId('code-value')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(code);

    const wrongCode = code.startsWith('A') ? 'BBBBBB' : 'AAAAAA';
    await page.getByTestId('code-input').fill(wrongCode);
    await page.getByTestId('join').click();
    await expect(page.getByTestId('join-error')).toBeVisible();
    await axe(page, 'join with error');

    await page.getByTestId('code-input').fill(code.toLowerCase());
    await page.getByTestId('join').click();
    await expect(page.getByTestId('briefing')).toBeVisible();

    const raw = await rawEvents(page);
    expect(raw).not.toContain(code);
    // Saved state keeps the visible code (to show the room) and only a hash of the secret token.
    const room = (await saved(page)).pair.room;
    expect(room.internalTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.keys(room)).not.toContain('token');
    expect(await named(page, 'pair_joined')).toHaveLength(1);
    expect((await named(page, 'role_assigned')).map((e) => `${e.payload.player}:${e.payload.role}`).sort()).toEqual(['p1:customer', 'p2:vendor']);
  });

  test('private cards: hidden by default, gone from the page after hiding, hidden when the app goes to the background', async ({ page }) => {
    await reachPersonalise(page);
    await makeCard(page);
    const historyBefore = await page.evaluate(() => history.length);
    await pairUp(page);

    const briefing = page.getByTestId('briefing');
    await expect(briefing).toHaveAttribute('data-revealed', 'false');
    await expect(page.getByTestId('customer-card')).toHaveCount(0);
    await expect(page.getByTestId('vendor-card')).toHaveCount(0);
    await axe(page, 'handoff (card hidden)');

    await page.getByTestId('reveal-card').click();
    await expect(page.getByTestId('customer-card')).toContainText('You have 50 baht');
    // The Customer card has no prices or stock; only the Vendor card does.
    await expect(page.getByTestId('customer-card')).not.toContainText(/\b(5|10|20|25) baht|Sold out|Available/);
    await axe(page, 'customer card revealed');

    // Going to the background hides the card.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByTestId('customer-card')).toHaveCount(0);
    await expect(briefing).toHaveAttribute('data-revealed', 'false');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    });

    await page.getByTestId('reveal-card').click();
    await page.getByTestId('hide-card').click();
    await expect(briefing).toHaveAttribute('data-role', 'vendor');
    await expect(briefing).toHaveAttribute('data-revealed', 'false');
    await expect(page.locator('body')).not.toContainText('You have 50 baht');
    await expect(page.locator('body')).not.toContainText('Nok');

    await page.getByTestId('reveal-card').click();
    await expect(page.getByTestId('vendor-card')).toContainText('Sold out');
    await axe(page, 'vendor card revealed');
    await page.getByTestId('hide-card').click();
    await expect(page.getByTestId('vendor-card')).toHaveCount(0);
    await expect(page.getByTestId('board')).toBeVisible();

    // On the board, the speaker can only open their own card, after a look-away check.
    await expect(page.getByTestId('peek-customer')).toBeVisible();
    await expect(page.getByTestId('peek-vendor')).toHaveCount(0);
    await page.getByTestId('peek-customer').click();
    await expect(page.getByTestId('peek-dialog')).toBeVisible();
    await expect(page.getByTestId('customer-card')).toHaveCount(0);
    await page.getByTestId('peek-reveal').click();
    await expect(page.getByTestId('customer-card')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('customer-card')).toHaveCount(0);

    // No screen pushed a history entry: Back cannot bring a card back.
    expect(await page.evaluate(() => history.length)).toBe(historyBefore);
  });

  test('§20.3 scenarios 4-6: sold out → chicken and rice, one role is not enough, swap, Vendor total 30 / change 20', async ({ page }) => {
    await reachPersonalise(page);
    await makeCard(page);
    await pairUp(page);
    await brief(page);
    await axe(page, 'board speak');

    // Scenario 4: the first choice is sold out; the Customer chooses the alternative.
    await playRound(page, ROUND1, 'T05');
    await expect(page.getByTestId('board')).toHaveAttribute('data-turn', 'T05');
    await playRound(page, ROUND1);
    await expect(page.getByTestId('round-done')).toBeVisible();
    await expect(page.getByTestId('round-summary')).toContainText('Chicken and rice + Orange juice = 35 baht. Paid 50 baht, change 15 baht.');

    // Scenario 5: one Customer role and one Vendor role do not finish Interact.
    await expect(page.locator('.stop[data-stage="interact"]')).not.toHaveAttribute('data-status', 'completed');
    await expect(page.getByTestId('roles-done')).toContainText('Player 1 (you): Customer ✓ · Vendor —');
    await expect(page.getByTestId('roles-done')).toContainText('Player 2 (partner): Customer — · Vendor ✓');
    await axe(page, 'round done');
    const stars = (await saved(page)).rewards.stars;

    await page.getByTestId('swap-roles').click();
    await expect(page.getByTestId('briefing')).toHaveAttribute('data-role', 'customer');
    await expect(page.getByTestId('handoff')).toContainText('Player 2');
    await brief(page);

    // Round 2: try the spicy curry first; the "no spicy" card sends the Customer back to choose again.
    await playRound(page, BASE, 'T05');
    await turn(page, 'curry-rice');
    await turn(page, BASE.T06!);
    await turn(page, 'spicy');
    await expect(page.getByTestId('board')).toHaveAttribute('data-turn', 'T05');

    // Scenario 6: the Vendor works out 25 + 5 = 30 and gives 20 change from 50.
    await playRound(page, BASE);
    await expect(page.getByTestId('mission-complete')).toBeVisible();
    await expect(page.getByTestId('mission-complete')).toContainText('Chicken and rice + Bottled water = 30 baht. Paid 50 baht, change 20 baht.');
    await expect(page.getByTestId('mission-complete')).toContainText('not a speaking score');
    await axe(page, 'mission complete');
    await expect(page.locator('.stop[data-stage="interact"]')).toHaveAttribute('data-status', 'completed');

    const s = await saved(page);
    expect(s.rewards.stars).toBe(stars + 1);
    const results = await named(page, 'mission_result_submitted');
    expect(results.map((e) => [e.payload.round, e.payload.ok, e.payload.total, e.payload.change])).toEqual([
      [1, true, 35, 15],
      [2, true, 30, 20],
    ]);
    expect(await named(page, 'roles_swapped')).toHaveLength(1);
    const turns = await named(page, 'speaking_turn_marked');
    expect(new Set(turns.map((e) => e.payload.speaker))).toEqual(new Set(['p1', 'p2']));
    expect(turns.every((e) => e.payload.listenerCorrect === true)).toBe(true);

    await page.getByTestId('interact-done').click();
    await expect(page.getByTestId('transfer-screen')).toBeVisible();

    // STEP 01.1: a deliberate replay keeps the finished attempt and starts a new one; nothing is taken away.
    await page.locator('.stop[data-stage="interact"]').click();
    await expect(page.getByTestId('mission-complete')).toBeVisible();
    await page.getByTestId('mission-replay').click();
    await expect(page.getByTestId('pair-intro')).toBeVisible();
    const after = await saved(page);
    expect(after.pair.history.map((h: { status: string; roundsPlayed: number; learnerPlayer: string }) => [h.status, h.roundsPlayed, h.learnerPlayer])).toEqual([['completed', 2, 'p1']]);
    expect(after.pair.mission).toBeNull();
    expect(after.cycle.completed.interact).toBeTruthy();
    expect(after.rewards.stars).toBe(s.rewards.stars);
    expect(await named(page, 'mission_attempt_archived')).toHaveLength(1);
  });

  test('four-level hints: goal, key words, frame, then a neutral audio model; three misses allow "show the answer"', async ({ page }) => {
    await reachPersonalise(page);
    await makeCard(page);
    await pairUp(page);
    await brief(page);
    await playRound(page, ROUND1, 'T03');

    // L0: the goal only.
    await expect(page.getByTestId('goal')).toContainText('Ask for your first-choice meal');
    await expect(page.getByTestId('mission-hint')).toHaveCount(0);
    await page.getByTestId('mission-hint-btn').click();
    await expect(page.getByTestId('mission-hint')).toHaveAttribute('data-level', '1');
    await expect(page.getByTestId('mission-hint')).not.toContainText('Sentence frame');
    await page.getByTestId('mission-hint-btn').click();
    await expect(page.getByTestId('mission-hint')).toHaveAttribute('data-level', '2');
    await expect(page.getByTestId('mission-hint')).toContainText('Do you have ___?');
    await expect(page.getByTestId('hint-audio')).toHaveCount(0);
    await page.getByTestId('mission-hint-btn').click();
    await expect(page.getByTestId('mission-hint')).toHaveAttribute('data-level', '3');
    await expect(page.getByTestId('mission-hint-btn')).toHaveCount(0);
    await axe(page, 'board with all hints');
    await page.getByTestId('hint-audio').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.length)).toBeGreaterThan(0);
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.at(-1)!);
    expect(spoken.startsWith('en-GB|')).toBe(true);
    // The model is a neutral example: it does not give away this card's first choice.
    expect(spoken.toLowerCase()).not.toContain('noodle');

    const levels = (await named(page, 'hint_requested')).map((e) => e.payload.level);
    expect(levels).toEqual([1, 2, 3]);

    // Three wrong confirmations: the turn goes back to the speaker each time, then can be revealed.
    for (let i = 1; i <= 3; i++) {
      await page.getByTestId('said-it').click();
      await axe(page, `listen ${i}`);
      await page.locator('[data-choice="curry-rice"]').click();
      await page.getByTestId('confirm-heard').click();
      await expect(page.getByTestId('board')).toHaveAttribute('data-step', 'speak');
      await expect(page.getByTestId('turn-feedback')).toHaveAttribute('data-wrong', String(i));
    }
    await page.getByTestId('reveal-answer').click();
    await expect(page.getByTestId('board')).toHaveAttribute('data-turn', 'T04');
    const marked = await named(page, 'speaking_turn_marked');
    const t03 = marked.filter((e) => e.payload.turnId === 'T03');
    // "Show the answer" is recorded as revealed, not as a correct confirmation.
    expect(t03.map((e) => e.payload.listenerCorrect)).toEqual([false, false, false, false]);
    expect(t03.at(-1)!.payload.revealed).toBe(true);
    expect(t03.at(-1)!.payload.hintLevel).toBe(3);
  });

  test('keyboard only: speak, listen and confirm a turn', async ({ page }) => {
    await reachPersonalise(page);
    await makeCard(page);
    await pairUp(page);
    await brief(page);
    await waitForHeadingFocus(page);
    await page.getByTestId('said-it').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('board')).toHaveAttribute('data-step', 'listen');
    await page.locator('input[value="A greeting"]').focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('board')).toHaveAttribute('data-turn', 'T02');
    await expect(page.getByTestId('board')).toHaveAttribute('data-step', 'speak');
    await waitForHeadingFocus(page);
  });

  test('scenario 7: offline reload resumes the same turn with cards hidden', async ({ page, context }) => {
    await reachPersonalise(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await makeCard(page);
    await pairUp(page);
    await brief(page);
    await playRound(page, ROUND1, 'T06');
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await page.locator('.stop[data-stage="interact"]').click();
    await expect(page.getByTestId('board')).toHaveAttribute('data-turn', 'T06');
    await expect(page.getByTestId('customer-card')).toHaveCount(0);
    await expect(page.getByTestId('vendor-card')).toHaveCount(0);
    await playRound(page, ROUND1);
    await expect(page.getByTestId('round-done')).toBeVisible();
    await context.setOffline(false);
  });
});
