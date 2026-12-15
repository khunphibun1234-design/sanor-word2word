import { describe, expect, it } from 'vitest';
import { hasOverlap, layoutMarkers, type MarkerInput } from '../../src/game3d/interactions/markerLayout';

const box = { width: 400, height: 600 };
const m = (id: string, x: number, y: number, priority = 5, visible = true): MarkerInput => ({ id, x, y, priority, visible });

describe('marker layout', () => {
  it('keeps well-separated markers on their anchors', () => {
    const out = layoutMarkers([m('a', 50, 100), m('b', 300, 400)], box);
    expect(out).toEqual([
      { kind: 'marker', id: 'a', x: 50, y: 100, anchorX: 50, anchorY: 100, displaced: false },
      { kind: 'marker', id: 'b', x: 300, y: 400, anchorX: 300, anchorY: 400, displaced: false },
    ]);
  });

  it('gives the crowded spot to the higher-priority marker and moves the other vertically', () => {
    const out = layoutMarkers([m('low', 200, 300, 1), m('high', 205, 300, 9)], box);
    const high = out.find((o) => o.id === 'high');
    const low = out.find((o) => o.id === 'low');
    expect(high).toMatchObject({ kind: 'marker', x: 205, y: 300, displaced: false });
    expect(low).toMatchObject({ kind: 'marker', displaced: true });
    expect(low && low.y).not.toBe(300);
    expect(hasOverlap(out)).toBe(false);
  });

  it('tries sideways spots after the vertical ones, before clustering', () => {
    const pile = Array.from({ length: 6 }, (_, i) => m(`o${i}`, 200, 300, 10 - i));
    const out = layoutMarkers(pile, box);
    expect(out.every((o) => o.kind === 'marker')).toBe(true);
    const sixth = out.find((o) => o.kind === 'marker' && o.id === 'o5');
    expect(sixth).toMatchObject({ x: 148, y: 300, displaced: true });
    expect(hasOverlap(out)).toBe(false);
  });

  it('clusters markers when no offset is free', () => {
    const pile = Array.from({ length: 12 }, (_, i) => m(`o${i}`, 200, 300, i));
    const out = layoutMarkers(pile, box);
    expect(hasOverlap(out)).toBe(false);
    const clusters = out.filter((o) => o.kind === 'cluster');
    expect(clusters.length).toBeGreaterThan(0);
    const shown = out.flatMap((o) => (o.kind === 'cluster' ? o.ids : [o.id]));
    expect(shown.sort()).toEqual(pile.map((p) => p.id).sort()); // nobody is lost
  });

  it('never overlaps for random crowded inputs and never loses a visible marker', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let run = 0; run < 200; run++) {
      const items = Array.from({ length: 11 }, (_, i) => m(`id${i}`, 60 + rnd() * 280, 100 + rnd() * 300, Math.floor(rnd() * 10)));
      const out = layoutMarkers(items, box);
      expect(hasOverlap(out)).toBe(false);
      expect(out.flatMap((o) => (o.kind === 'cluster' ? o.ids : [o.id])).length).toBe(11);
    }
  });

  it('hides markers behind the camera or outside the view', () => {
    const out = layoutMarkers([m('behind', 100, 100, 5, false), m('left', -20, 100), m('ok', 100, 300)], box);
    expect(out.map((o) => o.id)).toEqual(['ok']);
  });

  it('keeps markers inside the stage area (touch targets never half off-screen)', () => {
    const out = layoutMarkers([m('edge', 2, 598)], box);
    expect(out[0]).toMatchObject({ x: 26, y: 574 });
  });

  it('keeps a reserved strip at the bottom free for tool buttons', () => {
    const out = layoutMarkers([m('low', 200, 590)], { ...box, insetBottom: 60 });
    expect(out[0]).toMatchObject({ kind: 'marker', y: 514, displaced: true });
  });

  it('enforces a minimum 44px marker even if asked for less', () => {
    const out = layoutMarkers([m('a', 100, 100), m('b', 130, 100)], { ...box, size: 20 });
    expect(hasOverlap(out, 44)).toBe(false);
  });
  it('a pinned (selected) object keeps its own marker even in a crowd', () => {
    const pile = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => m(id, 100, 100, id === 'f' ? 1 : 5));
    const unpinned = layoutMarkers(pile, { width: 200, height: 200 });
    expect(unpinned.some((o) => o.kind === 'marker' && o.id === 'f')).toBe(false); // low priority: grouped
    const out = layoutMarkers(pile, { width: 200, height: 200, pinned: 'f' });
    expect(hasOverlap(out, 44)).toBe(false);
    expect(out.flatMap((o) => (o.kind === 'cluster' ? o.ids : [o.id])).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    expect(out.some((o) => o.kind === 'marker' && o.id === 'f')).toBe(true);
    expect(out.some((o) => o.kind === 'cluster' && o.ids.includes('f'))).toBe(false);
  });
});
