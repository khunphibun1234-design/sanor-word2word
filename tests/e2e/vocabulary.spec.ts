import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { closeClue, newLearner, pickFromList, waitForHeadingFocus } from './helpers';

/** A fake en-GB speech engine so the audio path runs in headless Chromium (which has no voices). */
const FAKE_TTS = () => {
  class U {
    lang = '';
    rate = 1;
    voice: unknown = null;
    onstart: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(public text: string) {}
  }
  (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = U;
  const spoken: string[] = [];
  (window as unknown as { __spoken: string[] }).__spoken = spoken;
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak(u: U) {
        spoken.push(`${u.lang}|${u.rate}|${u.text}`);
        setTimeout(() => u.onstart?.(), 5);
      },
      cancel() {},
      getVoices: () => [{ lang: 'en-GB', localService: true, name: 'Test GB voice' }],
    },
  });
};
const NO_TTS = () => {
  delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
};

type Ev = { eventName: string; payload: Record<string, unknown>; learnerId: string; sessionId: string; stage: string; contentVersion: string };
const events = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sanor-word2world:events') ?? '[]') as Ev[]);
const names = async (page: Page) => (await events(page)).map((e) => e.eventName);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sanor-word2world:state') ?? 'null'));

async function exploreClue(page: Page, objectId: string, prediction: string) {
  await pickFromList(page, objectId);
  await page.getByTestId('clue-dialog').locator(`[data-prediction="${prediction}"]`).click();
  await expect(page.getByTestId('prediction-saved')).toBeVisible();
  await page.getByTestId('clue-dialog').getByRole('button', { name: 'Keep exploring' }).click();
  await expect(page.getByTestId('clue-dialog')).toBeHidden();
}

async function finishEncounter(page: Page) {
  await exploreClue(page, 'menu-board', 'W01');
  await exploreClue(page, 'water-fridge', 'unsure');
  await exploreClue(page, 'budget-card', 'W03');
  await expect(page.getByTestId('encounter-progress')).toHaveAttribute('data-complete', 'true');
}

async function openNotice(page: Page) {
  await page.getByTestId('go-notice').click();
  await expect(page.getByTestId('notice-screen')).toBeVisible();
  await waitForHeadingFocus(page);
}

test.describe('Stage 1 Encounter', () => {
  test('words stay hidden until explored; three answered clues + the story complete Encounter', async ({ page }) => {
    await newLearner(page);
    // No word list before exploring; Notice is locked.
    await expect(page.getByTestId('notice-screen')).toHaveCount(0);
    await expect(page.locator('.stop[data-stage="notice"]')).toHaveAttribute('data-status', 'locked');
    expect((await saved(page)).vocabulary).toEqual({});
    expect(await names(page)).toEqual(['encounter_started']);

    // Opening a clue is not enough: the prediction must be answered.
    await pickFromList(page, 'menu-board');
    const clue = page.getByTestId('clue-dialog');
    await expect(clue).toContainText('Can I see the menu?');
    await expect(clue.locator('strong', { hasText: 'menu' }).first()).toBeVisible();
    await expect(clue.locator('[data-prediction]')).toHaveCount(4); // 3 meanings + not sure
    await closeClue(page);
    await expect(page.getByTestId('clue-count')).toHaveAttribute('data-count', '0');

    // The vendor is not a word clue.
    await pickFromList(page, 'vendor');
    await expect(page.getByTestId('clue-dialog').locator('[data-prediction]')).toHaveCount(0);
    await closeClue(page);

    await exploreClue(page, 'menu-board', 'W01');
    await expect(page.getByTestId('clue-count')).toHaveAttribute('data-count', '1');
    // A prediction cannot be changed afterwards.
    await pickFromList(page, 'menu-board');
    await expect(page.getByTestId('prediction-saved')).toBeVisible();
    await closeClue(page);

    await exploreClue(page, 'water-fridge', 'unsure');
    await expect(page.locator('.stop[data-stage="notice"]')).toHaveAttribute('data-status', 'locked');
    await exploreClue(page, 'budget-card', 'W03');
    await expect(page.locator('.stop[data-stage="encounter"]')).toHaveAttribute('data-status', 'completed');
    await expect(page.locator('.stop[data-stage="notice"]')).toHaveAttribute('data-status', 'available');

    const ev = await events(page);
    expect(ev.map((e) => e.eventName)).toEqual([
      'encounter_started',
      'scene_clue_viewed', // menu, opened and closed
      'scene_clue_viewed', // menu again
      'prior_word_prediction',
      'scene_clue_viewed', // menu, third look
      'scene_clue_viewed',
      'prior_word_prediction',
      'scene_clue_viewed',
      'prior_word_prediction',
      'encounter_completed',
    ]);
    expect(ev.find((e) => e.eventName === 'encounter_completed')!.payload).toEqual({ cluesExplored: 3 });
    expect(ev.filter((e) => e.eventName === 'prior_word_prediction').map((e) => e.payload.matches)).toEqual([true, null, false]);
    // Predictions never create vocabulary progress (no mastery for finding objects).
    expect((await saved(page)).vocabulary).toEqual({});
    // §14 envelope and no personal data.
    for (const e of ev) {
      expect(e.contentVersion).toBe('map01-c0.2');
      expect(JSON.stringify(e)).not.toContain('Ploy');
    }
  });

  test('the Notice screen cannot be opened before Encounter is complete', async ({ page }) => {
    await newLearner(page);
    await page.locator('.stop[data-stage="notice"]').click();
    await expect(page.getByRole('status').filter({ hasText: 'locked' })).toBeVisible();
    await expect(page.getByTestId('notice-screen')).toHaveCount(0);
  });
});

test.describe('Stage 2 Notice', () => {
  test('a card is not done on open; listening (fake en-GB voice) finishes it; audio and reading are recorded separately', async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
    await newLearner(page);
    await finishEncounter(page);
    await openNotice(page);
    await expect(page.locator('.word-tile')).toHaveCount(10);
    await expect(page.locator('.word-tile[data-status="new"]')).toHaveCount(10); // nothing marked on page load

    await page.locator('.word-tile[data-word="W02"]').click();
    const card = page.getByTestId('word-card');
    await expect(card.getByTestId('thai-meaning')).toHaveText('ข้าว');
    await expect(card).toContainText('I’d like rice, please.');
    await expect(card.getByTestId('card-status')).toHaveAttribute('data-exposed', 'false');

    await card.getByTestId('listen-word').click();
    await expect(card.getByTestId('audio-caption')).toContainText('Playing: “rice” (British English)');
    await expect(card.getByTestId('card-status')).toHaveAttribute('data-exposed', 'true');
    // Slow replay of the example.
    await card.getByLabel('Slow').check();
    await card.getByTestId('listen-example').click();
    await expect(card.getByTestId('audio-caption')).toContainText('Playing: “I’d like rice, please.”');
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
    expect(spoken).toEqual(['en-GB|0.95|rice', 'en-GB|0.7|I’d like rice, please.']);

    const ev = (await events(page)).filter((e) => e.stage === 'notice');
    expect(ev.map((e) => e.eventName)).toEqual(['word_card_opened', 'word_audio_played', 'word_audio_played']);
    expect(ev[1]!.payload).toEqual({ wordId: 'W02', clip: 'word', mode: 'tts', voiceLang: 'en-GB', rate: 'normal' });
    expect(ev[2]!.payload).toMatchObject({ clip: 'example', rate: 'slow' });
    const v = (await saved(page)).vocabulary.W02;
    expect(v).toMatchObject({ meaningViewed: true, audioPlayedCount: 2, exampleViewed: false, firstRetrievalCorrect: null });

    // The guess from the canteen is checked on the card.
    await page.keyboard.press('Escape');
    await page.locator('.word-tile[data-word="W01"]').click();
    await expect(page.getByTestId('guess-check')).toContainText('Same meaning');
  });

  test('no speech on the device: honest message, transcript visible, and 5 s of reading still finishes the card', async ({ page }) => {
    await page.addInitScript(NO_TTS);
    await newLearner(page);
    await finishEncounter(page);
    await openNotice(page);
    await page.locator('.word-tile[data-word="W06"]').click();
    const card = page.getByTestId('word-card');
    await expect(card.getByTestId('audio-caption')).toContainText('Audio is not available on this device');
    await card.getByTestId('listen-word').click();
    await expect(card.getByTestId('audio-caption')).toHaveAttribute('data-state', 'unavailable');
    await expect(card.getByTestId('audio-caption')).toContainText('Transcript: “spicy”');
    await expect(card.getByTestId('card-status')).toHaveAttribute('data-exposed', 'false');
    // Reading: the example stays on screen for 5 s.
    await expect(card.getByTestId('card-status')).toHaveAttribute('data-exposed', 'true', { timeout: 8000 });
    const ev = (await events(page)).filter((e) => e.stage === 'notice');
    expect(ev.map((e) => e.eventName)).toEqual(['word_card_opened', 'word_example_viewed']); // no audio event: nothing played
    expect(Number(ev[1]!.payload.dwellMs)).toBeGreaterThanOrEqual(5000);
    expect((await saved(page)).vocabulary.W06).toMatchObject({ audioPlayedCount: 0, exampleViewed: true });
  });

  test('sound off: nothing plays, the transcript is shown, and no listening is recorded', async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
    await newLearner(page);
    await page.getByRole('button', { name: /Turn sound off/ }).click();
    await finishEncounter(page);
    await openNotice(page);
    await page.locator('.word-tile[data-word="W04"]').click();
    await page.getByTestId('word-card').getByTestId('listen-word').click();
    await expect(page.getByTestId('audio-caption')).toContainText('Sound is off. Transcript: “water”');
    expect(await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual([]);
    expect(await names(page)).not.toContain('word_audio_played');
  });

  test('all ten words complete Notice (keyboard only, "Next card"); progress survives a reload', async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
    await newLearner(page);
    await finishEncounter(page);
    await openNotice(page);

    // Keyboard: focus the first tile and open it with Enter.
    await page.locator('.word-tile[data-word="W01"]').focus();
    await page.keyboard.press('Enter');
    const card = page.getByTestId('word-card');
    for (let i = 0; i < 4; i++) {
      await card.getByTestId('listen-word').focus();
      await page.keyboard.press('Enter');
      await expect(card.getByTestId('card-status')).toHaveAttribute('data-exposed', 'true');
      await card.getByTestId('next-card').focus();
      await page.keyboard.press('Enter');
      // Focus moves into the new card, not to the page.
      await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains('word-card') ?? false)).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.word-tile[data-status="done"]')).toHaveCount(4);

    // Reload: same learner, same progress.
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await waitForHeadingFocus(page);
    await page.locator('.stop[data-stage="notice"]').click();
    await expect(page.getByTestId('notice-screen')).toBeVisible();
    await expect(page.locator('.word-tile[data-status="done"]')).toHaveCount(4);
    await expect(page.getByTestId('notice-progress')).toContainText('4 / 10 words');

    for (const id of ['W05', 'W06', 'W07', 'W08', 'W09', 'W10']) {
      await page.locator(`.word-tile[data-word="${id}"]`).click();
      await page.getByTestId('word-card').getByTestId('listen-example').click();
      await expect(page.getByTestId('word-card').getByTestId('card-status')).toHaveAttribute('data-exposed', 'true');
      await page.keyboard.press('Escape');
    }
    await expect(page.getByTestId('notice-progress')).toHaveAttribute('data-complete', 'true');
    await expect(page.locator('.stop[data-stage="notice"]')).toHaveAttribute('data-status', 'completed');
    await expect(page.locator('.stop[data-stage="retrieve"]')).toHaveAttribute('data-status', 'available');
    expect((await names(page)).filter((n) => n === 'notice_completed')).toHaveLength(1);
    // Retrieve is honestly labelled as not built yet.
    await page.locator('.stop[data-stage="retrieve"]').click();
    await expect(page.getByTestId('placeholder')).toContainText('Phase 05');
  });

  test('axe: clue card and word card have no WCAG A/AA violations', async ({ page }) => {
    test.skip(!['desktop-chromium', 'iphone-se-emu', 'small-320-emu'].includes(test.info().project.name), 'axe runs on three viewports');
    await page.addInitScript(FAKE_TTS);
    const axe = async (label: string) => {
      const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), label).toEqual([]);
    };
    await newLearner(page);
    await pickFromList(page, 'chilli-sign');
    await axe('clue card');
    await page.getByTestId('clue-dialog').locator('[data-prediction="unsure"]').click();
    await axe('clue card after prediction');
    await page.getByTestId('clue-dialog').getByRole('button', { name: 'Keep exploring' }).click();
    await exploreClue(page, 'rice-tray', 'W02');
    await exploreClue(page, 'order-ticket', 'W07');
    await axe('canteen with Encounter complete');
    await openNotice(page);
    await axe('word cards');
    await page.locator('.word-tile[data-word="W10"]').click();
    await page.getByTestId('word-card').getByTestId('listen-word').click();
    await expect(page.getByTestId('audio-caption')).toContainText('Playing');
    await axe('word card');
  });
});
