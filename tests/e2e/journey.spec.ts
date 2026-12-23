import type { Page } from '@playwright/test';
import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { newLearner, pickFromList, waitForHeadingFocus, watchErrors } from './helpers';
import { named, pick, saved } from './seed';

/**
 * §20.3 scenario 1 — the whole happy path through the UI, with no seeded state:
 * a new learner goes Encounter → Notice → Retrieve → Build → Personalise →
 * Interact (both rounds, roles swapped) → Transfer → Learning Summary → Report.
 * Other specs check each stage in depth; this one proves the stages join up.
 */
const EN: Record<string, string> = { W01: 'menu', W02: 'rice', W03: 'noodles', W04: 'water', W05: 'chicken', W06: 'spicy', W07: 'order', W08: 'price', W09: 'change', W10: 'enough' };
type Item = { id: string; wordId: string; type: string; options: string[] };
const BUILD_RIGHT: Record<string, string[]> = { B01: ['t1', 't2', 't3', 't4', 't5', 't6'], B02: ['have'], B03: ['t1', 't2', 't3', 't4', 't5'], B04: ['much'], B05: ['t1', 't2', 't3', 't4'], B06: ['P06'] };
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
const ROUND1 = { ...BASE, T08: 'orange-juice', T10: '35', T12: '15' };


/**
 * Every visible control on the current screen is at least 44×44 CSS px (spec
 * §12 / WCAG 2.5.5; 0.5 px allowed for sub-pixel layout) and inside the viewport
 * width. Radio and checkbox inputs
 * are measured by their visible option label, which is the tap area.
 */
const tapIssues: string[] = [];
let shotNo = 0;
async function checkTargets(page: Page, label: string) {
  // SHOTS_DIR=<folder> saves a screenshot of every checked screen (for visual review; not part of the assertions).
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/${test.info().project.name}/${String(++shotNo).padStart(2, '0')}-${label.replace(/\W+/g, '-')}.png` });
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    const vw = document.documentElement.clientWidth;
    const els = document.querySelectorAll<HTMLElement>('button, a[href], select, input:not([type=radio]):not([type=checkbox]):not([type=hidden]), textarea, label:has(> input[type=radio]), label:has(> input[type=checkbox]), .opt, .check');
    for (const el of Array.from(els)) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || el.closest('[hidden], [aria-hidden="true"], .sr-only')) continue;
      if (el.closest('canvas, .canvas-host') && !el.matches('button')) continue;
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('data-testid') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      if (r.height < 43.5 || r.width < 43.5) out.push(`${name} ${r.width.toFixed(2)}×${r.height.toFixed(2)} ${el.className}`);
      if (r.left < -1 || r.right > vw + 1) out.push(`${name} outside viewport`);
    }
    return out;
  });
  for (const b of bad) tapIssues.push(`${label}: ${b}`);
}

/** App root. `/` locally; `E2E_ROOT=./` when `baseURL` points at a sub-path such as the GitHub Pages site. */
const ROOT = process.env.E2E_ROOT ?? '/';

const stageStatus = (page: Page, stage: string) => page.locator(`.stop[data-stage="${stage}"]`).getAttribute('data-status');

async function brief(page: Page) {
  for (const role of ['customer', 'vendor']) {
    await expect(page.getByTestId('briefing')).toHaveAttribute('data-role', role);
    await page.getByTestId('reveal-card').click();
    await page.getByTestId('hide-card').click();
  }
  await expect(page.getByTestId('board')).toBeVisible();
}

async function playRound(page: Page, answers: Record<string, string>) {
  for (;;) {
    if ((await page.getByTestId('round-done').count()) || (await page.getByTestId('mission-complete').count())) return;
    const id = (await page.getByTestId('board').getAttribute('data-turn'))!;
    await page.getByTestId('said-it').click();
    await expect(page.getByTestId('board')).toHaveAttribute('data-step', 'listen');
    await page.locator(`[data-choice="${answers[id]!}"]`).click();
    await page.getByTestId('confirm-heard').click();
  }
}

test.describe('§20.3 scenario 1: full happy path through the UI', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
  });

  test('a new learner completes Map 01 and reaches the report; nothing is seeded', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    // Any request to another origin than the app's own (blob:/data: are local playback, not network).
    const appOrigin = new URL(test.info().project.use.baseURL ?? 'http://localhost:4173').origin;
    const outbound: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol.startsWith('http') && u.origin !== appOrigin) outbound.push(r.url());
    });

    // Stage 1 Encounter: three clues, predictions made before any meaning is shown.
    await newLearner(page, 'Ploy', { path: ROOT });
    await checkTargets(page, 'canteen');
    for (const id of ['menu-board', 'water-fridge', 'budget-card']) {
      await pickFromList(page, id);
      if (id === 'menu-board') await checkTargets(page, 'clue dialog');
      await page.getByTestId('clue-dialog').locator('[data-prediction="unsure"]').click();
      await page.getByTestId('clue-dialog').getByRole('button', { name: 'Keep exploring' }).click();
    }

    // Stage 2 Notice: all ten word cards.
    await page.getByTestId('go-notice').click();
    await checkTargets(page, 'notice');
    await page.locator('.word-tile[data-word="W01"]').click();
    await checkTargets(page, 'word card');
    for (let i = 0; i < 10; i++) {
      await page.getByTestId('listen-word').click();
      await expect(page.getByTestId('card-status')).toHaveAttribute('data-exposed', 'true', { timeout: 8000 });
      if (i < 9) await page.getByTestId('next-card').click();
    }
    await page.keyboard.press('Escape');

    // Stage 3 Retrieve: fifteen items.
    await page.getByTestId('go-retrieve').click();
    await expect(page.getByTestId('retrieval-item')).toBeVisible();
    await waitForHeadingFocus(page);
    await checkTargets(page, 'retrieve');
    for (;;) {
      const s = await saved(page);
      if (s.retrieve.index >= s.retrieve.items.length) break;
      const item = s.retrieve.items[s.retrieve.index] as Item;
      if (item.type === 'audio-to-word' && (await page.getByTestId('cant-listen').count())) await page.getByTestId('cant-listen').click();
      if (item.type === 'typed-recall') await page.getByTestId('typed-answer').fill(EN[item.wordId]!);
      else await page.locator(`[data-choice="${item.wordId}"]`).click();
      await page.getByTestId('check').click();
      await page.getByTestId('next-item').click();
    }
    await expect(page.getByTestId('retrieve-summary')).toContainText('15 of 15');

    // Stage 4 Build: six sentence tasks.
    await checkTargets(page, 'retrieve summary');
    await page.getByTestId('go-build').click();
    await checkTargets(page, 'build');
    for (let i = 0; i < 6; i++) {
      const id = (await page.getByTestId('build-task').getAttribute('data-task'))!;
      const kind = await page.getByTestId('build-task').getAttribute('data-kind');
      if (kind === 'order') for (const t of BUILD_RIGHT[id]!) await page.getByTestId('word-bank').locator(`[data-token="${t}"]`).click();
      else await page.locator(`[data-choice="${BUILD_RIGHT[id]![0]}"]`).click();
      await page.getByTestId('check').click();
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-kind', 'correct');
      await page.getByTestId('next-task').click();
    }
    await expect(page.getByTestId('build-summary')).toBeVisible();
    await checkTargets(page, 'build summary');
    await page.getByTestId('go-next-stage').click();

    // Stage 5 Personalise: the learner's own card.
    await expect(page.getByTestId('personalise-screen')).toBeVisible();
    await checkTargets(page, 'personalise');
    await page.getByTestId('input-card-name').fill('Nok');
    await page.getByTestId('input-food-note').fill('I like mango');
    await page.getByTestId('input-food-note').blur();
    await pick(page, 'drink', 'orange-juice');
    await page.getByTestId('make-card').click();
    await page.getByTestId('use-card').click();
    await page.getByTestId('go-interact').click();

    // Stage 6 Interact: local pass-and-play with a private code, both roles each.
    await expect(page.getByTestId('pair-intro')).toBeVisible();
    await checkTargets(page, 'pair intro');
    await page.getByTestId('create-room').click();
    await checkTargets(page, 'pair code');
    const code = (await page.getByTestId('code-value').textContent())!.trim();
    await page.getByTestId('hide-code').click();
    await page.getByTestId('code-input').fill(code);
    await page.getByTestId('join').click();
    await brief(page);
    await checkTargets(page, 'board');
    await playRound(page, ROUND1);
    await checkTargets(page, 'round done');
    await expect(page.getByTestId('round-summary')).toContainText('Chicken and rice + Orange juice = 35 baht. Paid 50 baht, change 15 baht.');
    await page.getByTestId('swap-roles').click();
    await brief(page);
    await playRound(page, BASE);
    await expect(page.getByTestId('mission-complete')).toContainText('Chicken and rice + Bottled water = 30 baht. Paid 50 baht, change 20 baht.');
    await expect(page.getByTestId('mission-complete')).toContainText('not a speaking score');
    await checkTargets(page, 'mission complete');
    await page.getByTestId('interact-done').click();

    // Stage 7 Transfer: classroom route, two changed details, evidence, reflection.
    await expect(page.getByTestId('transfer-screen')).toBeVisible();
    await checkTargets(page, 'transfer partner');
    await pick(page, 'partner', 'classroom');
    await page.getByTestId('partner-next').click();
    await page.getByTestId('pick-place').selectOption('cafe');
    await page.getByTestId('pick-drink').selectOption('iced-tea');
    await checkTargets(page, 'transfer plan');
    await page.getByTestId('save-plan').click();
    await checkTargets(page, 'talk card');
    await page.getByTestId('we-talked').click();
    for (const fn of ['greet', 'order-food', 'ask-detail', 'ask-price']) await page.locator(`.check[data-fn="${fn}"]`).click();
    await page.getByTestId('partner-confirm').check();
    await page.getByTestId('save-evidence').click();
    for (const id of ['cd0', 'cd1', 'cd2', 'cd3', 'cd4', 'cd5']) await pick(page, `cando-${id}`, 'with-help');
    await checkTargets(page, 'reflection');
    await page.getByTestId('submit-reflection').click();
    await expect(page.getByTestId('map-complete')).toBeVisible();

    // Every stage is complete and each completion event fired exactly once.
    for (const st of ['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact', 'transfer']) expect(await stageStatus(page, st), st).toBe('completed');
    const s = await saved(page);
    expect(s.cycle.mapCompleted).toBe(true);
    for (const n of ['retrieve_completed', 'build_completed', 'map_completed']) expect(await named(page, n), n).toHaveLength(1);
    expect((await named(page, 'mission_result_submitted')).map((e) => [e.payload.round, e.payload.ok])).toEqual([
      [1, true],
      [2, true],
    ]);

    // Learning Summary and report: speaking stays "not assessed" — taps are not a speaking score.
    await page.getByTestId('go-summary').click();
    await expect(page.getByTestId('summary-screen')).toBeVisible();
    await expect(page.getByTestId('summary-speaking')).toContainText('not assessed');
    await expect(page.getByTestId('summary-screen')).not.toContainText(/mastered/i);
    await checkTargets(page, 'summary');
    await page.getByTestId('summary-report').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await expect(page.getByTestId('speaking-not-assessed')).toBeVisible();
    await checkTargets(page, 'report');
    await expect(page.getByTestId('report-progress')).toContainText('Map 01 complete: ✓ Yes');

    // Progress survives a reload.
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await expect(page.locator('.stop[data-stage="transfer"]')).toHaveAttribute('data-status', 'completed');

    // One-device play makes no network request beyond the app's own origin, and the free text never reaches events.
    expect(outbound).toEqual([]);
    const raw = await page.evaluate(() => localStorage.getItem('sanor-word2world:events') ?? '');
    expect(raw).not.toContain('I like mango');
    expect(raw).not.toContain('Nok');
    expect(raw).not.toContain(code);
    expect(errors).toEqual([]);

    // The two screens outside the main path get the same tap-target check.
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await page.getByTestId('menu-speaking').click();
    await expect(page.getByTestId('speaking-screen')).toBeVisible();
    await checkTargets(page, 'speaking evidence');
    await page.goto(`${ROOT}#teacher`);
    await page.getByTestId('pin').fill('2468');
    await page.getByTestId('pin2').fill('2468');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('teacher-dashboard')).toBeVisible();
    await checkTargets(page, 'teacher dashboard');
    expect([...new Set(tapIssues)]).toEqual([]);
  });
});
