import { describe, expect, it } from 'vitest';
import { isSceneObjectId, SCENE_OBJECT_IDS, SCENE_OBJECTS } from '../../src/game3d/assets/manifest';

describe('asset manifest', () => {
  it('has one referent object for each of the ten locked words, W01–W10, exactly once', () => {
    const words = SCENE_OBJECTS.filter((o) => o.kind === 'word-object').map((o) => o.wordId).sort();
    expect(words).toEqual(['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10']);
  });
  it('includes the vendor NPC', () => {
    expect(SCENE_OBJECTS.filter((o) => o.kind === 'character').map((o) => o.id)).toEqual(['vendor']);
  });
  it('marks a menu and price area (spec §6.4)', () => {
    expect(SCENE_OBJECTS.filter((o) => o.areas.includes('menu-price')).map((o) => o.id).sort()).toEqual(['menu-board', 'price-label']);
  });
  it('gives every object a stable unique id, a label and a description', () => {
    expect(new Set(SCENE_OBJECTS.map((o) => o.id)).size).toBe(SCENE_OBJECTS.length);
    expect(SCENE_OBJECTS.map((o) => o.id)).toEqual([...SCENE_OBJECT_IDS]);
    for (const o of SCENE_OBJECTS) {
      expect(o.label.trim().length).toBeGreaterThan(2);
      expect(o.description.trim().length).toBeGreaterThan(10);
      expect(o.anchor.every(Number.isFinite)).toBe(true);
    }
  });
  it('validates ids', () => {
    expect(isSceneObjectId('menu-board')).toBe(true);
    expect(isSceneObjectId('secret-room')).toBe(false);
  });
});
