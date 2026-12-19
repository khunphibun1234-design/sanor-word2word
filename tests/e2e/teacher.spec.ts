import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { waitForHeadingFocus } from './helpers';
import { axe, openMenuItem, pick, seedAfterMission, STUB_PRINT } from './seed';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T0 = '2026-12-15T03:00:00.000Z';

/** A learner export file as the learner app writes it. */
function learnerFile(n: number, patch: Record<string, unknown> = {}) {
  return JSON.stringify({
    kind: 'sanor-word2world.learner-report',
    reportVersion: 1,
    generatedAt: T0,
    appVersion: '0.8.0',
    contentVersion: 'map01-c0.2',
    learnerId: uuid(n),
    sessionId: uuid(100 + n),
    displayName: null,
    languageLevel: 'A2',
    progress: { currentStage: 'transfer', stagesCompleted: ['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact', 'transfer'], mapCompleted: true },
    words: { viewed: 10, dimensions: {} },
    retrieval: { words: 10, attempted: 10, firstCorrect: 8, latestCorrect: 10 },
    build: { tasks: 6, attempted: 6, firstCorrect: 5, latestCorrect: 6 },
    hints: { retrieve: 1, build: 2, interact: 3, transfer: 1, total: 7 },
    roles: { customer: true, vendor: true },
    transfer: { completed: true, partnerType: 'classroom', changedCount: 2, functions: 4 },
    reflection: { cd0: 'can', cd1: 'can', cd2: 'can', cd3: 'with-help', cd4: 'can', cd5: 'can' },
    review: { dueToday: 0, nextDue: '2026-12-16', retainedWords: 0 },
    speaking: { evidenceModes: ['peer_check'], recording: 'none', peerChecks: 3, selfConfirmed: true, lastEvidenceAt: T0 },
    motivation: { xp: 400, stars: 3, badges: 1 },
    ...patch,
  });
}
const FILES = [
  { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(learnerFile(1, { displayName: 'Mali' })) },
  {
    name: 'b.json',
    mimeType: 'application/json',
    buffer: Buffer.from(learnerFile(2, { progress: { currentStage: 'build', stagesCompleted: ['encounter', 'notice', 'retrieve'], mapCompleted: false }, retrieval: { words: 10, attempted: 10, firstCorrect: 3, latestCorrect: 7, firstUnaided: 2, firstUnaidedKnown: 10 }, speaking: { evidenceModes: [], recording: 'none', peerChecks: 0, selfConfirmed: false, lastEvidenceAt: null } })),
  },
  { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(learnerFile(3, { speaking: { evidenceModes: ['optional_audio'], recording: 'on-device', peerChecks: 0, selfConfirmed: false, lastEvidenceAt: T0 } })) },
  { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from(learnerFile(4).replace('"A2"', '"<script>"')) },
  { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') },
];

/** Reload straight into #teacher. A hash-only goto after a reload can race the app's hashchange listener. */
async function reloadToTeacher(page: Page) {
  await page.evaluate(() => history.replaceState(null, '', '/#teacher'));
  await page.reload();
}

async function openTeacher(page: Page, pin = '2468', go = true) {
  if (go) await page.goto('/#teacher');
  await expect(page.getByTestId('teacher-gate')).toBeVisible();
  await waitForHeadingFocus(page);
  if ((await page.getByTestId('teacher-gate').getAttribute('data-mode')) === 'setup') {
    await page.getByTestId('pin').fill(pin);
    await page.getByTestId('pin2').fill(pin);
  } else await page.getByTestId('pin').fill(pin);
  await page.getByTestId('pin-submit').click();
  await expect(page.getByTestId('teacher-dashboard')).toBeVisible();
}
const row = (page: Page, n: number) => page.locator(`tr[data-learner="${uuid(n)}"]`);

async function rubric(page: Page, levels: [number, number, number, number]) {
  const dims = ['pronunciation', 'vocabulary', 'interaction', 'taskAchievement'];
  for (let i = 0; i < 4; i++) await pick(page, `rubric-${dims[i]}`, String(levels[i]));
}

test.describe('Teacher Dashboard (spec §12, D4)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_TTS);
    await page.addInitScript(STUB_PRINT);
  });

  test('a local PIN guards the dashboard; wrong PIN refused; locking hides the data', async ({ page }) => {
    await page.goto('/#teacher');
    await expect(page.getByTestId('teacher-gate')).toHaveAttribute('data-mode', 'setup');
    await axe(page, 'teacher PIN setup');
    await page.getByTestId('pin').fill('12');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('pin-error')).toContainText('4 to 8 digits');
    await page.getByTestId('pin').fill('2468');
    await page.getByTestId('pin2').fill('2469');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('pin-error')).toContainText('different');
    await page.getByTestId('pin2').fill('2468');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('teacher-empty')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sanor-word2world:teacher'))).not.toContain('2468');
    await page.getByTestId('teacher-lock').click();
    await expect(page.getByTestId('teacher-gate')).toHaveAttribute('data-mode', 'unlock');
    await page.getByTestId('pin').fill('1111');
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('pin-error')).toHaveText('Wrong PIN.');
    await reloadToTeacher(page); // the app removes the hash from the address bar
    await expect(page.getByTestId('teacher-gate')).toHaveAttribute('data-mode', 'unlock'); // unlocking is never stored
  });

  test('import learner files, filter, score the rubric (first and latest), note, CSV and print', async ({ page }) => {
    await openTeacher(page);
    await page.getByTestId('import-files').setInputFiles(FILES);
    const result = page.getByTestId('import-result');
    await expect(result.locator('li')).toHaveCount(5);
    await expect(result.locator('li[data-result="added"]')).toHaveCount(3);
    await expect(result).toContainText('broken.json: refused: the file is damaged or changed');
    await expect(result).toContainText('notes.txt: refused: not a learner file');
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(3);
    // Unassessed speaking is labelled, even for learners who finished the mission.
    await expect(row(page, 1).getByTestId('speaking-cell')).toHaveText('Speaking not assessed');
    await expect(row(page, 2).getByTestId('speaking-cell')).toHaveText('No speaking evidence · not assessed');
    await expect(row(page, 3)).toContainText('On learner device');
    // STEP 01.1: First Attempt, Unaided, Latest and Support Status are separate columns with their denominators.
    await expect(row(page, 2).getByTestId('first-cell')).toHaveText('3/10');
    await expect(row(page, 2).getByTestId('unaided-cell')).toHaveText('2/10');
    await expect(row(page, 2).getByTestId('latest-cell')).toHaveText('7/10');
    await expect(row(page, 2).getByTestId('support-status-cell')).toHaveText('Needs More Support');
    // A file from an older build has no unaided record: "Unavailable", never 0.
    await expect(row(page, 1).getByTestId('unaided-cell')).toHaveText('Unavailable');
    await expect(row(page, 1).getByTestId('support-status-cell')).toHaveText('Unavailable');
    await expect(page.getByTestId('word-columns-help')).toContainText('not a grade');
    await expect(page.getByTestId('teacher-counts')).toContainText('3 speaking not assessed');
    // Names only when the learner allowed it AND the teacher shows them.
    await expect(page.getByTestId('teacher-table')).not.toContainText('Mali');
    await page.getByTestId('show-names').check();
    await expect(row(page, 1)).toContainText('Mali');
    await axe(page, 'dashboard with learners');

    // Filters.
    await page.getByTestId('f-completion').selectOption('in-progress');
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(1);
    await page.getByTestId('f-completion').selectOption('all');
    await page.getByTestId('f-support').selectOption('yes');
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(1);
    await expect(row(page, 2)).toHaveAttribute('data-support', 'true');
    await page.getByTestId('f-support').selectOption('all');
    await page.getByTestId('f-stage').selectOption('build');
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(1);
    await page.getByTestId('f-stage').selectOption('all');

    // Learner 1: class, rubric first attempt (incomplete refused), then latest.
    await row(page, 1).getByTestId('open-learner').click();
    const panel = page.getByTestId('learner-panel');
    await expect(panel).toBeVisible();
    await page.getByTestId('learner-class').fill('M.2/1');
    await page.getByTestId('save-class').click();
    await expect(row(page, 1)).toContainText('M.2/1');
    await pick(page, 'rubric-pronunciation', '3');
    await page.getByTestId('save-rubric').click();
    await expect(page.getByTestId('rubric-errors')).toContainText('all four parts');
    await expect(page.getByTestId('rubric-errors')).toBeFocused();
    await axe(page, 'rubric with error');
    await rubric(page, [3, 3, 2, 2]);
    await expect(page.getByTestId('rubric-total')).toContainText('10/16 · below the lesson criterion');
    await page.getByTestId('rubric-note').fill('Shy at first, good prices');
    await page.getByTestId('save-rubric').click();
    await expect(page.getByTestId('rubric-saved')).toBeVisible();
    await expect(page.getByTestId('rubric-status')).toContainText('First: 10/16 · Latest: not assessed');
    await expect(row(page, 1).getByTestId('speaking-cell')).toHaveText('10/16 (first)');
    await expect(row(page, 1)).toHaveAttribute('data-support', 'true'); // below the criterion
    await rubric(page, [3, 3, 3, 3]);
    await page.getByTestId('save-rubric').click();
    await expect(page.getByTestId('rubric-status')).toContainText('First: 10/16 · Latest: 12/16');
    await expect(row(page, 1).getByTestId('speaking-cell')).toHaveText('12/16 (latest)');
    await expect(row(page, 1)).toHaveAttribute('data-support', 'false');
    await page.getByTestId('teacher-note').fill('Practise asking the price');
    await page.getByTestId('save-note').click();
    await expect(page.getByTestId('note-status')).toHaveText('Note saved.');
    await axe(page, 'learner panel');

    // Missing-evidence filter leaves only the two unassessed learners.
    await page.getByTestId('f-missing').check();
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(2);
    await page.getByTestId('f-missing').uncheck();

    // CSV: no names by default; game, evidence and rubric in separate columns.
    const dl = page.waitForEvent('download');
    await page.getByTestId('export-csv').click();
    const csv = await readFile((await (await dl).path())!, 'utf8');
    const lines = csv.replace(/^﻿/, '').trim().split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('speaking_status,first_P,first_V,first_I,first_T,first_total,latest_P');
    expect(csv).not.toContain('Mali');
    const l1 = lines.find((l) => l.startsWith(uuid(1)))!;
    expect(l1).toContain(',M.2/1,');
    expect(l1).toContain(',Assessed,3,3,2,2,10,3,3,3,3,12,yes,no,Practise asking the price,');
    expect(lines.find((l) => l.startsWith(uuid(2)))).toContain('No speaking evidence · not assessed');

    // Print one learner's report: the print view shows the rubric and the note.
    await page.getByTestId('print-learner').click();
    await expect(page.getByTestId('print-area')).toHaveAttribute('data-printing', uuid(1));
    await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('teacher-dashboard')).toBeHidden();
    const pr = page.getByTestId('print-area');
    await expect(pr.getByTestId('report-speaking')).toHaveAttribute('data-assessed', 'true');
    await expect(pr.locator('tr[data-attempt="latest"]')).toContainText('12/16');
    await expect(pr.getByTestId('report-note')).toContainText('Practise asking the price');
    await page.emulateMedia({ media: 'screen' });

    // Data survives a reload (after unlocking again); remove deletes a learner with its scores.
    await reloadToTeacher(page);
    await openTeacher(page, '2468', false);
    await expect(row(page, 1).getByTestId('speaking-cell')).toHaveText('12/16 (latest)');
    await row(page, 2).getByTestId('open-learner').click();
    await page.getByTestId('remove-learner').click();
    await page.getByTestId('remove-yes').click();
    await expect(page.getByTestId('teacher-table').locator('tbody tr')).toHaveCount(2);
  });

  test('the learner on this device joins the roster; a finished mission is not reported as speaking', async ({ page }) => {
    await seedAfterMission(page, 'Nok');
    await openMenuItem(page, 'menu-teacher');
    await page.getByTestId('pin').fill('2468');
    await page.getByTestId('pin2').fill('2468');
    await page.getByTestId('pin-submit').click();
    const r = page.getByTestId('teacher-table').locator('tbody tr');
    await expect(r).toHaveCount(1);
    await expect(r).toContainText('this device');
    await expect(r).toContainText('7. Transfer'); // Interact done (stages seeded)
    await expect(r.getByTestId('speaking-cell')).toHaveText('No speaking evidence · not assessed');
    // The learner did not allow their nickname: it stays hidden even with "show names".
    await page.getByTestId('show-names').check();
    await expect(r).not.toContainText('Nok');
    await page.getByTestId('teacher-back').click();
    await expect(page.getByTestId('mission-sheet')).toBeVisible();
  });

  test('keyboard only: open a learner and save a rubric entry', async ({ page }) => {
    await openTeacher(page);
    await page.getByTestId('import-files').setInputFiles(FILES.slice(0, 1));
    await row(page, 1).getByTestId('open-learner').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#learner-panel-h')).toBeFocused();
    for (const [dim, v] of [['pronunciation', 4], ['vocabulary', 3], ['interaction', 3], ['taskAchievement', 3]] as const) {
      await page.locator(`input[name="rubric-${dim}"][value="1"]`).focus();
      for (let i = 1; i < v; i++) await page.keyboard.press('ArrowDown');
      await expect(page.locator(`input[name="rubric-${dim}"][value="${v}"]`)).toBeChecked();
    }
    await page.getByTestId('save-rubric').focus();
    await page.keyboard.press('Enter');
    await expect(row(page, 1).getByTestId('speaking-cell')).toHaveText('13/16 (first)');
  });

  test('erase all teacher data', async ({ page }) => {
    await openTeacher(page);
    await page.getByTestId('import-files').setInputFiles(FILES.slice(0, 2));
    await page.getByTestId('teacher-erase').click();
    await page.getByTestId('teacher-erase-yes').click();
    await expect(page.getByTestId('teacher-gate')).toHaveAttribute('data-mode', 'setup');
    expect(await page.evaluate(() => localStorage.getItem('sanor-word2world:teacher'))).toBeNull();
  });
});
