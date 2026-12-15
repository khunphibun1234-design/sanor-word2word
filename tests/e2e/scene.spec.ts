import { expect, test } from './fixtures';
import { debug, freeCanvasPoint, newLearner, waitForHeadingFocus, waitForScene } from './helpers';

const ALL_IDS = ['menu-board', 'rice-tray', 'noodle-bowl', 'water-fridge', 'chicken-tray', 'chilli-sign', 'order-ticket', 'price-label', 'change-tray', 'budget-card', 'vendor'];
const MAX_DISTANCE = 14;

test.describe('3D School Canteen', () => {
  test('loads lazily: the splash screen does not download the 3D code', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(urls.filter((u) => /CanteenView/.test(u))).toEqual([]);
  });

  test('scene draws (no blank screen) within the performance budget', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const { stats } = await debug(page);
    expect(stats!.drawCalls).toBeGreaterThan(20);
    expect(stats!.drawCalls).toBeLessThanOrEqual(100);
    expect(stats!.triangles).toBeLessThanOrEqual(50_000);
    expect(stats!.textures).toBeLessThanOrEqual(4);
  });

  test('every one of the 11 objects is reachable as a marker or inside a cluster', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const { markers } = await debug(page);
    const shown = markers.flatMap((m) => (m.kind === 'cluster' ? m.ids : [m.id])).sort();
    expect(shown).toEqual([...ALL_IDS].sort());
  });

  test('marker buttons are ≥44×44, inside the scene, and never overlap', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const host = (await page.locator('.canvas-host').boundingBox())!;
    const boxes = await page.locator('.marker').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes.length).toBeGreaterThan(3);
    for (const b of boxes) {
      expect(b.width).toBeGreaterThanOrEqual(43.9); // 44 CSS px; allow sub-pixel rounding
      expect(b.height).toBeGreaterThanOrEqual(43.9);
      expect(b.left).toBeGreaterThanOrEqual(host.x - 0.5);
      expect(b.right).toBeLessThanOrEqual(host.x + host.width + 0.5);
      expect(b.top).toBeGreaterThanOrEqual(host.y - 0.5);
      expect(b.bottom).toBeLessThanOrEqual(host.y + host.height + 0.5);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        expect(overlap, `markers ${i} and ${j} overlap`).toBe(false);
      }
    // No marker sits under the Reset view / Object list buttons.
    const tools = await page.locator('.scene-tools .tool-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    for (const t of tools)
      for (const b of boxes) expect(b.left < t.right && t.left < b.right && b.top < t.bottom && t.top < b.bottom, 'marker under a tool button').toBe(false);
  });

  test('tapping a marker selects the object and emits a typed event', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    await expect(page.locator('.marker').first()).toBeVisible();
    const single = page.locator('.marker[data-marker]');
    test.skip((await single.count()) === 0, 'every object is grouped at this stage size; cluster taps are tested separately');
    const id = (await single.first().getAttribute('data-marker'))!;
    const marker = page.locator(`[data-marker="${id}"]`);
    await marker.click();
    await expect(marker).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('selected-object')).toBeVisible();
    const { events } = await debug(page);
    expect(events.at(-1)).toMatchObject({ type: 'scene_object_selected', objectId: id, via: 'marker' });
  });

  test('selecting an object does not resize the stage, and the selected object keeps its own marker', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const before = (await page.locator('.canvas-host').boundingBox())!;
    for (const id of ['budget-card', 'water-fridge', 'vendor']) {
      await page.getByRole('button', { name: 'Object list' }).click();
      await page.getByTestId('object-list-dialog').locator(`[data-object="${id}"]`).click();
      await expect(page.getByTestId('selected-object')).toBeVisible();
      const after = (await page.locator('.canvas-host').boundingBox())!;
      expect(Math.abs(after.height - before.height), 'stage height changed on selection').toBeLessThan(1);
      const anchor = (await debug(page)).anchors.find((a) => a.id === id)!;
      const inView = anchor.visible && anchor.x >= 0 && anchor.x <= before.width && anchor.y >= 0 && anchor.y <= before.height;
      if (inView) await expect(page.locator(`[data-marker="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('the identified vendor and the menu/price area are selectable', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    await page.getByRole('button', { name: 'Object list' }).click();
    await page.getByTestId('object-list-dialog').locator('[data-object="vendor"]').click();
    await expect(page.getByTestId('selected-object')).toContainText('Vendor');
    await page.getByRole('button', { name: 'Object list' }).click();
    await page.getByTestId('object-list-dialog').locator('[data-object="price-label"]').click();
    await expect(page.getByTestId('selected-object')).toContainText('Price label');
  });

  test('generous hit area: tapping the canvas near an object (not on a marker) selects it', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const host = (await page.locator('.canvas-host').boundingBox())!;
    // Find an anchor whose own spot is free canvas (its marker was moved away or clustered).
    const target = await page.evaluate(({ hx, hy }) => {
      const d = window.__w2wDebug!;
      for (const a of d.anchors) {
        if (!a.visible) continue;
        for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20], [30, 20], [-30, 20]] as const) {
          const x = hx + a.x + dx;
          const y = hy + a.y + dy;
          const el = document.elementFromPoint(x, y);
          if (el?.tagName !== 'CANVAS') continue;
          // Expected pick = nearest visible anchor within 48px of the tap.
          let best: string | null = null;
          let bestD = 48 * 48;
          for (const b of d.anchors) {
            if (!b.visible) continue;
            const dd = (hx + b.x - x) ** 2 + (hy + b.y - y) ** 2;
            if (dd <= bestD) {
              bestD = dd;
              best = b.id;
            }
          }
          if (best) return { x, y, expected: best };
        }
      }
      return null;
    }, { hx: host.x, hy: host.y });
    test.skip(!target, 'every anchor is covered by its marker at this viewport; marker taps are tested separately');
    await page.mouse.click(target!.x, target!.y);
    const { events } = await debug(page);
    expect(events.at(-1)).toMatchObject({ type: 'scene_object_selected', objectId: target!.expected, via: 'canvas' });
  });

  test('drag rotates within limits; Reset view restores the guided view', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const p = await freeCanvasPoint(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 60, p.y, { steps: 6 });
    await page.mouse.up();
    const DEFAULT = (await page.evaluate(() => window.__w2wDebug!.defaultOrbit));
    await expect.poll(async () => (await debug(page)).orbit.azimuth).toBeLessThan(DEFAULT.azimuth);
    let { orbit, events } = await debug(page);
    expect(events.filter((e) => e.type === 'scene_object_selected')).toEqual([]); // a drag is not a tap
    // A huge drag stops at the clamp. Markers moved with the view, so find free canvas again.
    const q = await freeCanvasPoint(page);
    await page.mouse.move(q.x, q.y);
    await page.mouse.down();
    await page.mouse.move(q.x + 3000, q.y + 3000, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await debug(page)).orbit.polar).toBeCloseTo((48 * Math.PI) / 180, 5);
    ({ orbit } = await debug(page));
    expect(orbit.azimuth).toBeCloseTo((-55 * Math.PI) / 180, 5);
    expect(orbit.polar).toBeCloseTo((48 * Math.PI) / 180, 5);
    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect.poll(async () => (await debug(page)).orbit.distance).toBeCloseTo(DEFAULT.distance, 6);
    ({ orbit, events } = await debug(page));
    expect(orbit.azimuth).toBeCloseTo(DEFAULT.azimuth, 6);
    expect(orbit.distance).toBeCloseTo(DEFAULT.distance, 6);
    expect(events.at(-1)).toMatchObject({ type: 'scene_camera_reset' });
  });

  test('two-finger pinch zooms (touch pointers)', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const p = await freeCanvasPoint(page);
    const before = (await debug(page)).orbit.distance;
    await page.evaluate(({ x, y }) => {
      const host = document.querySelector('.canvas-host')!;
      const fire = (type: string, id: number, cx: number) =>
        host.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: cx, clientY: y, bubbles: true }));
      fire('pointerdown', 1, x - 20);
      fire('pointerdown', 2, x + 20);
      for (let i = 1; i <= 5; i++) {
        fire('pointermove', 1, x - 20 - i * 12);
        fire('pointermove', 2, x + 20 + i * 12);
      }
      fire('pointerup', 1, x - 80);
      fire('pointerup', 2, x + 80);
    }, p);
    await expect.poll(async () => (await debug(page)).orbit.distance).toBeLessThan(before); // fingers apart = closer
    const { events } = await debug(page);
    expect(events.filter((e) => e.type === 'scene_object_selected')).toEqual([]);
  });

  test('wheel zooms and is clamped', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const p = await freeCanvasPoint(page);
    await page.mouse.move(p.x, p.y);
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 300);
    await expect.poll(async () => (await debug(page)).orbit.distance).toBe(MAX_DISTANCE);
  });

  test('keyboard: arrows look around, 0 resets', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const DEFAULT = (await page.evaluate(() => window.__w2wDebug!.defaultOrbit));
    await page.locator('.canvas-host').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await debug(page)).orbit.azimuth).toBeLessThan(DEFAULT.azimuth);
    await page.keyboard.press('+');
    await expect.poll(async () => (await debug(page)).orbit.distance).toBeLessThan(DEFAULT.distance);
    await page.keyboard.press('0');
    await expect.poll(async () => (await debug(page)).orbit.azimuth).toBeCloseTo(DEFAULT.azimuth, 6);
  });

  test('markers are keyboard reachable buttons with names', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const names0 = page.locator('.marker');
    await expect(names0.first()).toBeVisible();
    const single = page.locator('.marker[data-marker]');
    if ((await single.count()) > 0) {
      const id = (await single.first().getAttribute('data-marker'))!;
      await page.locator(`[data-marker="${id}"]`).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator(`[data-marker="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    } else {
      // Small stages may group every object; a cluster opens the nearby-object list by keyboard.
      await page.locator('.marker.cluster').first().focus();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('object-list-dialog')).toBeVisible();
      await page.keyboard.press('Escape');
    }
    const names = await page.locator('.marker').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
    for (const n of names) expect(n.length).toBeGreaterThan(3);
  });

  test('a cluster marker opens the nearby-object list with just those objects', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    // Zoom out fully so objects crowd together.
    const p = await freeCanvasPoint(page);
    await page.mouse.move(p.x, p.y);
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 400);
    await expect.poll(async () => (await debug(page)).orbit.distance).toBe(MAX_DISTANCE);
    const cluster = page.locator('.marker.cluster').first();
    test.skip((await cluster.count()) === 0, 'no cluster forms at this viewport size');
    const ids = (await cluster.getAttribute('data-marker-cluster'))!.split(',');
    await cluster.click();
    const dialog = page.getByTestId('object-list-dialog');
    await expect(dialog.locator('.object-item')).toHaveCount(ids.length);
    await dialog.locator(`[data-object="${ids[0]}"]`).click();
    await expect(dialog).toBeHidden();
    const { events } = await debug(page);
    expect(events.at(-1)).toMatchObject({ type: 'scene_object_selected', objectId: ids[0], via: 'list' });
  });

  test('rendering stops while the page is hidden', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    const frames = async () => (await debug(page)).stats!.frames;
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hiddenStart = await frames();
    await page.locator('.canvas-host').focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    expect(await frames()).toBe(hiddenStart);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(frames).toBeGreaterThan(hiddenStart);
  });

  test('the scene is idle (no frames) when nothing moves', async ({ page }) => {
    await newLearner(page);
    await waitForScene(page);
    await page.waitForTimeout(300);
    const a = (await debug(page)).stats!.frames;
    await page.waitForTimeout(800);
    expect((await debug(page)).stats!.frames).toBe(a);
  });
});

test.describe('asset fallback', () => {
  test.use({ allowConsole: 'Forced asset failure|The above error occurred' });
  test('a failing asset is replaced by fallback geometry and the scene keeps working', async ({ page }) => {
    await newLearner(page, 'Ploy', { path: '/?assetFail=menu-board' });
    await waitForScene(page);
    const { events, markers } = await debug(page);
    expect(events.some((e) => e.type === 'scene_asset_fallback' && e.assetId === 'menu-board')).toBe(true);
    expect(markers.flatMap((m) => (m.kind === 'cluster' ? m.ids : [m.id]))).toContain('menu-board');
  });
});

test.describe('first-run tutorial', () => {
  test('shows five steps once, can be skipped, and can be replayed from the menu', async ({ page }) => {
    await newLearner(page, 'Ploy', { keepTutorial: true });
    const t = page.getByTestId('tutorial');
    await expect(t).toBeVisible();
    for (let i = 1; i < 5; i++) {
      await expect(t).toContainText(`Step ${i} of 5`);
      await t.getByRole('button', { name: 'Next' }).click();
    }
    await expect(t).toContainText('Step 5 of 5');
    await t.getByRole('button', { name: 'Start exploring' }).click();
    await expect(t).toBeHidden();
    await page.reload();
    await page.getByRole('button', { name: /Continue/ }).click();
    await waitForHeadingFocus(page);
    await expect(page.getByTestId('tutorial')).toBeHidden();
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(page.getByTestId('tutorial')).toContainText('Step 1 of 5');
    await page.getByTestId('tutorial').getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByTestId('tutorial')).toBeHidden();
  });
});
