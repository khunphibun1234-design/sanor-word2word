import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { waitForHeadingFocus } from './helpers';
import { axe, finishTransfer, named, openMenuItem, pick, rawEvents, saved, seedAfterMission, seedBeforeMission, STUB_PRINT } from './seed';

const audioKeys = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const req = indexedDB.open('sanor-word2world-audio', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('recordings');
        req.onsuccess = () => {
          const tx = req.result.transaction('recordings', 'readonly');
          const keys = tx.objectStore('recordings').getAllKeys();
          keys.onsuccess = () => {
            resolve(keys.result.map(String));
            req.result.close();
          };
        };
      }),
  );

async function openSpeaking(page: Page) {
  await openMenuItem(page, 'menu-speaking');
  await expect(page.getByTestId('speaking-screen')).toBeVisible();
  await waitForHeadingFocus(page);
}

// Chromium's fake microphone: permission granted by the browser, a generated tone as input.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

test.describe('Speaking evidence (spec §9.2)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
    await page.addInitScript(STUB_PRINT);
  });

  test('is closed until the Lunch Mission is complete; the report says speaking is not assessed', async ({ page }) => {
    await seedBeforeMission(page);
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await expect(page.getByTestId('menu-speaking')).toHaveCount(0);
    await page.getByTestId('menu-report').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await expect(page.getByTestId('speaking-not-assessed')).toContainText('Speaking not assessed');
    await expect(page.getByTestId('open-speaking')).toHaveCount(0);
  });

  test('§20.3 scenario 9: refusing to record still completes the whole journey', async ({ page }) => {
    await seedAfterMission(page);
    await openSpeaking(page);
    await axe(page, 'speaking screen');
    await pick(page, 'evidence-mode', 'optional_audio');
    await expect(page.getByTestId('consent-box')).toContainText('never uploaded');
    await axe(page, 'recording consent');
    await page.getByTestId('consent-no').click();
    await expect(page.getByTestId('consent-refused')).toBeVisible();
    await expect(page.getByTestId('rec-start')).toHaveCount(0);

    // Teacher observation: one tap.
    await pick(page, 'evidence-mode', 'teacher_observation');
    await page.getByTestId('save-teacher').click();
    await expect(page.getByTestId('evidence-saved')).toContainText('My teacher watches');

    // Partner checklist: needs 2 ticks and the learner's own confirmation.
    await pick(page, 'evidence-mode', 'peer_check');
    await page.locator('.check[data-check="pc1"]').click();
    await page.getByTestId('save-peer').click();
    await expect(page.getByTestId('peer-errors')).toContainText('at least 2');
    await expect(page.getByTestId('peer-errors')).toContainText('confirm');
    await expect(page.getByTestId('peer-errors')).toBeFocused();
    await axe(page, 'peer checklist with errors');
    await page.locator('.check[data-check="pc2"]').click();
    await page.getByTestId('self-confirm').check();
    await page.getByTestId('save-peer').click();
    await expect(page.getByTestId('evidence-list').getByTestId('evidence-row')).toHaveCount(2);
    await expect(page.getByTestId('speaking-unassessed')).toHaveText('not assessed in the app');

    await page.getByTestId('speaking-back').click();
    await finishTransfer(page);
    const s = await saved(page);
    expect(s.cycle.mapCompleted).toBe(true);
    expect(s.speaking.recordingConsent).toBe('refused');
    expect(s.speaking.evidence.map((e: { mode: string }) => e.mode)).toEqual(['teacher_observation', 'peer_check']);
    expect((await named(page, 'recording_consent_changed'))[0]!.payload).toEqual({ choice: 'refused', recordingsDeleted: 0 });
    expect(await audioKeys(page)).toEqual([]);

    await page.getByTestId('go-summary').click();
    await expect(page.getByTestId('summary-speaking')).toContainText('not assessed');
    await page.getByTestId('summary-report').click();
    await expect(page.getByTestId('report-speaking-evidence')).toContainText('My teacher watches · Partner checklist · partner ticked 2 of 4 · Recording: none');
    await expect(page.getByTestId('speaking-not-assessed')).toBeVisible();
    await expect(page.getByTestId('report-progress')).toContainText('Map 01 complete: ✓ Yes');
  });

  test('optional recording: explained first, timer, playback, save on this device, re-record, delete; no upload', async ({ page }) => {
    const outbound: string[] = [];
    page.on('request', (r) => {
      // blob: URLs are the local playback of the recording, not network traffic.
      if (r.url().startsWith('blob:')) return;
      if (r.method() !== 'GET' || !r.url().startsWith('http://localhost:4173')) outbound.push(`${r.method()} ${r.url()}`);
    });
    await seedAfterMission(page);
    await openSpeaking(page);
    await pick(page, 'evidence-mode', 'optional_audio');
    await page.getByTestId('consent-yes').click();
    await expect(page.getByTestId('recorder')).toHaveAttribute('data-state', 'explain');

    await page.getByTestId('rec-start').click();
    await expect(page.getByTestId('recorder')).toHaveAttribute('data-state', 'recording');
    await expect(page.getByTestId('rec-timer')).toContainText('/ 1:00');
    await axe(page, 'recording in progress');
    await page.waitForTimeout(1300);
    await page.getByTestId('rec-stop').click();
    await expect(page.getByTestId('recorder')).toHaveAttribute('data-state', 'recorded');
    await expect(page.getByTestId('rec-playback')).toBeVisible();
    await axe(page, 'recorded, before saving');
    await page.getByTestId('rec-save').click();
    await expect(page.getByTestId('recorder')).toHaveAttribute('data-state', 'saved');
    await expect(page.locator('[data-testid="evidence-row"][data-mode="optional_audio"]')).toHaveCount(1);
    await expect(page.getByTestId('saved-playback')).toBeVisible();
    const first = (await saved(page)).speaking.evidence[0];
    expect(first).toMatchObject({ mode: 'optional_audio', consentStatus: 'granted', deletedAt: null });
    expect(first.durationSeconds).toBeGreaterThanOrEqual(1);
    expect(await audioKeys(page)).toEqual([first.localOrRemoteReference]);

    // Re-record: the new recording replaces the old one on the device.
    await page.getByTestId('rec-start').click();
    await page.waitForTimeout(1100);
    await page.getByTestId('rec-stop').click();
    await page.getByTestId('rec-save').click();
    await expect(page.getByTestId('recorder')).toHaveAttribute('data-state', 'saved');
    const s2 = (await saved(page)).speaking.evidence;
    expect(s2).toHaveLength(2);
    expect(s2[0].deletedAt).not.toBeNull();
    expect(await audioKeys(page)).toEqual([s2[1].localOrRemoteReference]);

    // Delete: confirm, then the audio is gone from the device.
    await page.getByTestId('delete-evidence').click();
    await page.getByTestId('delete-yes').click();
    await expect(page.getByTestId('evidence-empty')).toBeVisible();
    expect(await audioKeys(page)).toEqual([]);
    expect(outbound).toEqual([]);
    const raw = await rawEvents(page);
    expect(raw).not.toContain('blob:');
    expect((await named(page, 'speaking_evidence_added')).map((e) => e.payload.stored)).toEqual(['device', 'device']);
  });

  test('Gate 08 option C: recording stays off until the teacher turns it on; then one Yes is enough', async ({ page }) => {
    await seedAfterMission(page, 'Ploy', { schoolApproved: false });
    await openSpeaking(page);
    await pick(page, 'evidence-mode', 'optional_audio');
    await expect(page.getByTestId('recording-off')).toContainText('Recording is off on this device');
    await expect(page.getByTestId('consent-yes')).toHaveCount(0);
    await expect(page.getByTestId('rec-start')).toHaveCount(0);
    await axe(page, 'recording off');

    // The teacher opens the dashboard on the same device and turns recording on.
    await page.goto('/#teacher');
    await expect(page.getByTestId('teacher-gate')).toBeVisible();
    await page.getByTestId('pin').fill('2468');
    await page.getByTestId('pin2').fill('2468');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('recording-approval-status')).toContainText('Recording is off');
    await page.getByTestId('recording-approval').check();
    await expect(page.getByTestId('recording-approval-status')).toContainText('Recording is on');
    await axe(page, 'teacher recording setting');
    await page.getByTestId('teacher-back').click();

    await openSpeaking(page);
    await pick(page, 'evidence-mode', 'optional_audio');
    await expect(page.getByTestId('consent-box')).toContainText('Your teacher has turned recording on');
    await page.getByTestId('consent-yes').click();
    await expect(page.getByTestId('rec-start')).toBeVisible();
  });

  test('withdrawing permission deletes the recording', async ({ page }) => {
    await seedAfterMission(page);
    await openSpeaking(page);
    await pick(page, 'evidence-mode', 'optional_audio');
    await page.getByTestId('consent-yes').click();
    await page.getByTestId('rec-start').click();
    await page.waitForTimeout(1100);
    await page.getByTestId('rec-stop').click();
    await page.getByTestId('rec-save').click();
    await expect.poll(() => audioKeys(page)).toHaveLength(1);
    await page.getByTestId('consent-withdraw').click();
    await expect(page.getByTestId('way-record')).toHaveAttribute('data-consent', 'refused');
    expect(await audioKeys(page)).toEqual([]);
    expect((await saved(page)).speaking.evidence[0].consentStatus).toBe('withdrawn');
  });

  test('a blocked microphone gives a clear message and the other ways still work', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    });
    await seedAfterMission(page);
    await openSpeaking(page);
    await pick(page, 'evidence-mode', 'optional_audio');
    await page.getByTestId('consent-yes').click();
    await page.getByTestId('rec-start').click();
    await expect(page.getByTestId('rec-denied')).toContainText('microphone is blocked');
    await pick(page, 'evidence-mode', 'teacher_observation');
    await page.getByTestId('save-teacher').click();
    await expect(page.getByTestId('evidence-row')).toHaveCount(1);
  });

  test('§20.3 scenario 11: the report prints on one page; the file for the teacher has no free text', async ({ page }, info) => {
    await seedAfterMission(page);
    await page.evaluate((k) => {
      // A card name and note exist on this device; they must not reach the report file.
      const s = JSON.parse(localStorage.getItem(k)!);
      s.personalise.choices = { cardName: 'Secret Name', backupMealId: 'chicken-rice', drinkId: 'bottled-water', spice: 'no-spicy', budget: 50, foodNote: 'Secret note' };
      localStorage.setItem(k, JSON.stringify(s));
    }, 'sanor-word2world:state');
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await finishTransfer(page);
    await openMenuItem(page, 'menu-report');
    await expect(page.getByTestId('report-view')).toBeVisible();
    await waitForHeadingFocus(page);
    await axe(page, 'learning report');
    await page.getByTestId('print-report').click();
    expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);

    // Print layout: controls hidden, report visible.
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('print-report')).toBeHidden();
    await expect(page.getByTestId('report-view')).toBeVisible();
    if (info.project.name === 'desktop-chromium') {
      const pdf = await page.pdf({ format: 'A4', printBackground: true });
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
      expect(pages, 'report pages on A4').toBe(1);
    }
    await page.emulateMedia({ media: 'screen' });

    // Export for the teacher (D4): no nickname unless ticked, no free text.
    const dl1 = page.waitForEvent('download');
    await page.getByTestId('export-report').click();
    const f1 = await readFile((await (await dl1).path())!, 'utf8');
    expect((await dl1).suggestedFilename()).toMatch(/^word2world-[0-9a-f]{8}-\d{4}-\d{2}-\d{2}\.json$/);
    const r1 = JSON.parse(f1);
    expect(r1).toMatchObject({ kind: 'sanor-word2world.learner-report', displayName: null, progress: { mapCompleted: true } });
    for (const secret of ['Ploy', 'Secret Name', 'Secret note']) expect(f1).not.toContain(secret);
    await expect(page.getByTestId('export-done')).toBeVisible();

    await page.getByTestId('share-name').check();
    const dl2 = page.waitForEvent('download');
    await page.getByTestId('export-report').click();
    expect(JSON.parse(await readFile((await (await dl2).path())!, 'utf8')).displayName).toBe('Ploy');
    expect((await named(page, 'learning_report_exported')).map((e) => e.payload.nameIncluded)).toEqual([false, true]);
  });
});
