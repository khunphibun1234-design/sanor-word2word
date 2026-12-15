import { describe, expect, it } from 'vitest';
import { createSceneEventBus } from '../../src/game3d/interactions/sceneEvents';

describe('scene event bus', () => {
  it('delivers events to subscribers and keeps bounded history', () => {
    const bus = createSceneEventBus(2);
    const got: string[] = [];
    const off = bus.subscribe((e) => got.push(e.type));
    bus.emit({ type: 'scene_camera_reset', at: 't1' });
    bus.emit({ type: 'scene_object_selected', objectId: 'menu-board', via: 'list', at: 't2' });
    off();
    bus.emit({ type: 'scene_camera_reset', at: 't3' });
    expect(got).toEqual(['scene_camera_reset', 'scene_object_selected']);
    expect(bus.history().map((e) => e.at)).toEqual(['t2', 't3']);
  });
});
