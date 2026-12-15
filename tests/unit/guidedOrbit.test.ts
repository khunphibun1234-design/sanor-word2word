import { describe, expect, it } from 'vitest';
import { cameraPosition, clampOrbit, defaultOrbitFor, ORBIT_DEFAULT, ORBIT_LIMITS, ORBIT_TARGET, rotateBy, sameOrbit, zoomBy } from '../../src/game3d/camera/guidedOrbit';

const vp = { width: 400, height: 800 };

describe('guided orbit camera', () => {
  it('default view is inside the limits', () => {
    expect(sameOrbit(clampOrbit(ORBIT_DEFAULT), ORBIT_DEFAULT)).toBe(true);
  });
  it('a tall portrait stage steps the default camera back; wide stages keep the tuned view', () => {
    expect(defaultOrbitFor(16 / 9)).toEqual(ORBIT_DEFAULT);
    expect(defaultOrbitFor(1)).toEqual(ORBIT_DEFAULT);
    const tall = defaultOrbitFor(0.8);
    expect(tall.distance).toBeCloseTo(ORBIT_DEFAULT.distance / 0.8);
    expect(tall.azimuth).toBe(ORBIT_DEFAULT.azimuth);
    expect(defaultOrbitFor(0.3).distance).toBe(ORBIT_LIMITS.distance[1]);
    expect(defaultOrbitFor(0)).toEqual(ORBIT_DEFAULT);
    expect(defaultOrbitFor(Number.NaN)).toEqual(ORBIT_DEFAULT);
  });
  it('dragging right turns the view and stops at the limit', () => {
    const once = rotateBy(ORBIT_DEFAULT, 100, 0, vp);
    expect(once.azimuth).toBeLessThan(ORBIT_DEFAULT.azimuth);
    const far = rotateBy(ORBIT_DEFAULT, 100_000, 0, vp);
    expect(far.azimuth).toBeCloseTo(ORBIT_LIMITS.azimuth[0]);
    expect(rotateBy(ORBIT_DEFAULT, -100_000, 0, vp).azimuth).toBeCloseTo(ORBIT_LIMITS.azimuth[1]);
  });
  it('tilt is clamped so the camera never goes under the floor or straight overhead', () => {
    expect(rotateBy(ORBIT_DEFAULT, 0, 100_000, vp).polar).toBeCloseTo(ORBIT_LIMITS.polar[0]);
    expect(rotateBy(ORBIT_DEFAULT, 0, -100_000, vp).polar).toBeCloseTo(ORBIT_LIMITS.polar[1]);
  });
  it('zoom is clamped', () => {
    expect(zoomBy(ORBIT_DEFAULT, 100).distance).toBe(ORBIT_LIMITS.distance[1]);
    expect(zoomBy(ORBIT_DEFAULT, 0.01).distance).toBe(ORBIT_LIMITS.distance[0]);
  });
  it('ignores invalid zoom factors and repairs NaN', () => {
    expect(zoomBy(ORBIT_DEFAULT, 0)).toEqual(ORBIT_DEFAULT);
    expect(zoomBy(ORBIT_DEFAULT, Number.NaN)).toEqual(ORBIT_DEFAULT);
    expect(clampOrbit({ azimuth: Number.NaN, polar: Number.NaN, distance: Number.NaN })).toEqual(ORBIT_DEFAULT);
  });
  it('camera stays above the floor at every allowed angle', () => {
    for (const polar of ORBIT_LIMITS.polar)
      for (const distance of ORBIT_LIMITS.distance) {
        const [, y] = cameraPosition({ azimuth: 0, polar, distance });
        expect(y).toBeGreaterThan(ORBIT_TARGET[1]);
      }
  });
  it('azimuth 0 places the camera in front of the counter (+z)', () => {
    const [x, , z] = cameraPosition({ azimuth: 0, polar: Math.PI / 2 - 0.2, distance: 8 });
    expect(x).toBeCloseTo(ORBIT_TARGET[0]);
    expect(z).toBeGreaterThan(ORBIT_TARGET[2]);
  });
});
