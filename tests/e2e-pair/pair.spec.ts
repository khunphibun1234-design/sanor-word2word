/**
 * Two phones, two browser contexts (Phase 09). Each context is its own device
 * with its own storage and its own anonymous id. They meet only through the
 * local test server, which runs the deployed Edge Function's room rules.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { FAKE_TTS } from '../e2e/fakes';
import { newLearner, waitForHeadingFocus } from '../e2e/helpers';

const KEY = 'sanor-word2world:state';
const SERVER = 'http://localhost:4180';
type Ev = { eventName: string; payload: Record<string, unknown> };
const events = async (p: Page) => JSON.parse(await p.evaluate(() => localStorage.getItem('sanor-word2world:events') ?? '[]')) as Ev[];
const named = async (p: Page, n: string) => (await events(p)).filter((e) => e.eventName === n);
const storedText = (p: Page) => p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))));

async function axe(page: Page, label: string) {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe on ${label}`).toEqual([]);
}

interface Phone {
  ctx: BrowserContext;
  page: Page;
  errors: string[];
}

/** A phone at Stage 6 with its own personal card. Console errors fail the test (allowed: going offline on purpose). */
async function phone(browser: Browser, name: string, note: string): Promise<Phone> {
  const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(FAKE_TTS);
  await newLearner(page, name);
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
  await waitForHeadingFocus(page);
  await page.getByTestId('input-card-name').fill(name);
  await page.getByTestId('input-food-note').fill(note);
  await page.getByTestId('input-food-note').blur();
  await page.locator('.opt', { has: page.locator('input[name="drink"][value="orange-juice"]') }).click();
  await page.getByTestId('make-card').click();
  await page.getByTestId('use-card').click();
  await page.getByTestId('go-interact').click();
  await expect(page.getByTestId('two-phones')).toBeVisible();
  return { ctx, page, errors };
}

async function pairByCode(host: Phone, guest: Phone) {
  await host.page.getByTestId('create-remote').click();
  await expect(host.page.getByTestId('remote-waiting')).toBeVisible();
  await expect(host.page.getByTestId('join-qr')).toBeVisible();
  const code = (await host.page.getByTestId('remote-code-value').textContent())!.trim();
  await guest.page.getByTestId('open-join-remote').click();
  await guest.page.getByTestId('remote-code-input').fill(code.toLowerCase());
  await guest.page.getByTestId('join-remote').click();
  for (const p of [host, guest]) await expect(p.page.getByTestId('remote-briefing')).toBeVisible();
  return code;
}

const BASE: Record<string, string> = {
  T01: 'A greeting', T02: 'What would you like?', T03: 'noodle-soup', T04: 'sold-out', T05: 'chicken-rice', T06: 'Is it spicy?', T07: 'not-spicy',
  T08: 'bottled-water', T09: 'How much is it?', T10: '30', T11: '50', T12: '20', T13: 'Thank you. Goodbye!', // STEP 02: T02/T13 option text corrected (was 'What would I like?' / 'Thank you, goodbye.')
};
/** Round 1: the host's personal card (orange juice): 25 + 10 = 35, paid 50, change 15. Round 2: the default card. */
const ROUND1 = { ...BASE, T08: 'orange-juice', T10: '35', T12: '15' };

async function ready(host: Phone, guest: Phone) {
  await host.page.getByTestId('remote-ready').click();
  await expect(host.page.getByTestId('waiting-ready')).toBeVisible();
  await guest.page.getByTestId('remote-ready').click();
  for (const p of [host, guest]) await expect(p.page.getByTestId('board')).toBeVisible();
}

/** Each turn: the speaker's phone taps "I said it", then the listener's phone taps what it heard. */
async function playRound(a: Phone, b: Phone, answers: Record<string, string>, checkPrivacy?: () => Promise<void>) {
  for (let guard = 0; guard < 30; guard++) {
    if (await a.page.getByTestId('round-done').or(a.page.getByTestId('mission-complete')).isVisible()) return;
    await expect(a.page.getByTestId('board')).toHaveAttribute('data-step', 'speak');
    const id = (await a.page.getByTestId('board').getAttribute('data-turn'))!;
    const [sp, li] = (await a.page.getByTestId('said-it').isVisible()) ? [a, b] : [b, a];
    await expect(li.page.getByTestId('partner-turn')).toBeVisible();
    await sp.page.getByTestId('said-it').click();
    await expect(li.page.getByTestId('board')).toHaveAttribute('data-step', 'listen');
    await expect(sp.page.getByTestId('partner-turn')).toBeVisible();
    await li.page.locator(`[data-choice="${answers[id]}"]`).click();
    await li.page.getByTestId('confirm-heard').click();
    await expect(a.page.getByTestId('board').or(a.page.getByTestId('round-done')).or(a.page.getByTestId('mission-complete'))).not.toHaveAttribute('data-turn', id);
    if (checkPrivacy) await checkPrivacy();
  }
}

test.describe('Two phones (realtime pairing)', () => {
  let host: Phone;
  let guest: Phone;
  test.beforeEach(async ({ browser }) => {
    host = await phone(browser, 'Nok', 'I like mango');
    guest = await phone(browser, 'Ton', 'No peanuts');
  });
  test.afterEach(async () => {
    expect(host.errors, 'host console errors').toEqual([]);
    expect(guest.errors, 'guest console errors').toEqual([]);
    await host.ctx.close();
    await guest.ctx.close();
  });

  test('pair by code, play both rounds on two phones; each phone sees only its own role', async () => {
    await host.page.getByTestId('create-remote').click();
    await expect(host.page.getByTestId('join-qr')).toBeVisible();
    await axe(host.page, 'host waiting with code and QR');
    const code = (await host.page.getByTestId('remote-code-value').textContent())!.trim();
    await guest.page.getByTestId('open-join-remote').click();
    await guest.page.getByTestId('remote-code-input').fill(code);
    await guest.page.getByTestId('join-remote').click();
    for (const p of [host, guest]) await expect(p.page.getByTestId('remote-briefing')).toBeVisible();
    await expect(host.page.getByTestId('remote-briefing')).toHaveAttribute('data-role', 'customer');
    await expect(guest.page.getByTestId('remote-briefing')).toHaveAttribute('data-role', 'vendor');
    await axe(guest.page, 'guest briefing');
    // The guest can open only the Vendor card; the Customer card never exists on its page.
    await guest.page.getByTestId('remote-toggle-card').click();
    await expect(guest.page.getByTestId('vendor-card')).toBeVisible();
    await expect(guest.page.getByTestId('customer-card')).toHaveCount(0);
    await guest.page.getByTestId('remote-toggle-card').click();
    await host.page.getByTestId('remote-toggle-card').click();
    await expect(host.page.getByTestId('customer-card')).toContainText('Nok');
    await host.page.getByTestId('remote-toggle-card').click();

    await ready(host, guest);
    await axe(host.page, 'speaker board');
    await axe(guest.page, 'listener waiting board');
    const noHostSecrets = async () => {
      const html = await guest.page.content();
      expect(html).not.toContain('Nok');
      expect(html).not.toContain('I like mango');
    };
    await playRound(host, guest, ROUND1, noHostSecrets);
    for (const p of [host, guest]) await expect(p.page.getByTestId('round-summary')).toContainText('35 baht');
    await guest.page.getByTestId('swap-roles').click();
    await expect(guest.page.getByTestId('remote-briefing')).toHaveAttribute('data-role', 'customer');
    await expect(host.page.getByTestId('remote-briefing')).toHaveAttribute('data-role', 'vendor');
    await ready(guest, host);
    await playRound(host, guest, BASE);
    for (const p of [host, guest]) {
      await expect(p.page.getByTestId('mission-complete')).toBeVisible();
      expect(await named(p.page, 'interact_completed')).toHaveLength(1);
      expect((await named(p.page, 'pair_room_closed')).map((e) => e.payload)).toEqual([{ mode: 'realtime', reason: 'completed' }]);
    }
    await axe(guest.page, 'mission complete');
    // Neither phone stores the code; the guest never stores the host's card name or note.
    expect(await storedText(host.page)).not.toContain(code);
    expect(await storedText(guest.page)).not.toContain(code);
    expect(await storedText(guest.page)).not.toMatch(/Nok|mango/);
    expect(JSON.stringify(await events(host.page))).not.toMatch(/Nok|mango/);
  });

  test('invalid joins are refused with a clear message; a QR link joins and leaves the address bar clean', async () => {
    await host.page.getByTestId('create-remote').click();
    const code = (await host.page.getByTestId('remote-code-value').textContent())!.trim();
    await guest.page.getByTestId('open-join-remote').click();
    await guest.page.getByTestId('remote-code-input').fill(code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ');
    await guest.page.getByTestId('join-remote').click();
    await expect(guest.page.getByTestId('remote-error')).toContainText('not right');
    await guest.page.getByTestId('remote-code-input').fill('???');
    await guest.page.getByTestId('join-remote').click();
    await expect(guest.page.getByTestId('remote-error')).toContainText('not right');
    // The QR code holds the join link. The test build exposes it on the QR element (a camera would read it from the picture).
    const joinUrl = await host.page.getByTestId('join-qr').getAttribute('data-join-link');
    expect(joinUrl).toMatch(/#join=[0-9a-f-]{36}\.[0-9a-f]{32}$/);
    // Scanning opens the link in a new tab on the guest phone.
    const scanned = await guest.ctx.newPage();
    await scanned.addInitScript(FAKE_TTS);
    scanned.on('pageerror', (e) => guest.errors.push(e.message));
    await guest.page.close();
    guest.page = scanned;
    await scanned.goto(joinUrl!);
    // The link opens Stage 6 directly; the token is kept in memory only.
    await expect(guest.page.getByTestId('join-from-link')).toBeVisible();
    expect(guest.page.url()).not.toContain('#join=');
    await guest.page.getByTestId('join-from-link').click();
    for (const p of [host, guest]) await expect(p.page.getByTestId('remote-briefing')).toBeVisible();
  });

  test('connection loss shows a banner, keeps progress, and catches up after reconnecting; reload resumes the room', async () => {
    await pairByCode(host, guest);
    await guest.ctx.setOffline(true);
    await guest.page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(guest.page.getByTestId('link-lost')).toBeVisible();
    await host.page.getByTestId('remote-ready').click(); // happens while the guest is offline
    await expect(host.page.getByTestId('waiting-ready')).toBeVisible();
    await guest.ctx.setOffline(false);
    await guest.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(guest.page.getByTestId('link-lost')).toBeHidden({ timeout: 15_000 });
    await guest.page.getByTestId('remote-ready').click();
    for (const p of [host, guest]) await expect(p.page.getByTestId('board')).toBeVisible();
    // Reload the guest mid-mission: same room, same role.
    await guest.page.reload();
    await guest.page.getByRole('button', { name: /Continue/ }).click();
    await guest.page.locator('.stop[data-stage="interact"]').click();
    await expect(guest.page.getByTestId('remote-interact')).toHaveAttribute('data-me', 'p2');
    await expect(guest.page.getByTestId('partner-turn')).toBeVisible();
    await host.page.getByTestId('said-it').click();
    await expect(guest.page.getByTestId('board')).toHaveAttribute('data-step', 'listen');
  });

  test('an expired room closes on both phones and offers one-phone play', async ({ request }) => {
    await pairByCode(host, guest);
    await request.post(`${SERVER}/__expire`);
    await host.page.getByTestId('remote-ready').click();
    for (const p of [host, guest]) await expect(p.page.getByTestId('remote-closed')).toHaveAttribute('data-reason', 'expired');
    await axe(guest.page, 'room closed');
    await guest.page.getByTestId('play-one-device').click();
    await expect(guest.page.getByTestId('pair-intro')).toBeVisible();
    await guest.page.getByTestId('create-room').click();
    await expect(guest.page.getByTestId('pair-code')).toBeVisible();
  });
});
