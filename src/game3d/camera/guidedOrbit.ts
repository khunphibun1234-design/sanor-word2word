/**
 * Guided orbit camera maths (spec §7.4). Pure functions, no Three.js, so the
 * clamping rules are unit-tested. The camera always looks at the counter and
 * can only move within ranges that keep the learning objects readable and
 * limit motion sickness.
 */
import type { Vec3 } from '../assets/manifest';

export interface OrbitState {
  /** Horizontal angle around the target, radians. 0 = facing the counter. */
  azimuth: number;
  /** Angle down from straight up, radians. */
  polar: number;
  /** Distance from target, metres. */
  distance: number;
}

const deg = (d: number) => (d * Math.PI) / 180;

export const ORBIT_TARGET: Vec3 = [0.3, 1.1, -1.4];
export const ORBIT_LIMITS = {
  azimuth: [deg(-55), deg(55)] as const,
  // 48° keeps the menu board visible under the counter awning at the highest view.
  polar: [deg(48), deg(80)] as const,
  distance: [4.5, 14] as const,
};
export const ORBIT_DEFAULT: OrbitState = { azimuth: deg(-8), polar: deg(66), distance: 8.6 };

/**
 * The guided view for a stage of this shape. The default framing is tuned for
 * a square-or-wider stage; on a tall portrait stage the horizontal field of
 * view is narrower, so the camera steps back until the whole counter (drinks
 * fridge to order tickets) fits across the width.
 */
export const FIT_ASPECT = 1;
export function defaultOrbitFor(aspect: number): OrbitState {
  if (!Number.isFinite(aspect) || aspect <= 0) return ORBIT_DEFAULT;
  return clampOrbit({ ...ORBIT_DEFAULT, distance: ORBIT_DEFAULT.distance * Math.max(1, FIT_ASPECT / aspect) });
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export function clampOrbit(s: OrbitState): OrbitState {
  return {
    azimuth: clamp(Number.isFinite(s.azimuth) ? s.azimuth : ORBIT_DEFAULT.azimuth, ORBIT_LIMITS.azimuth),
    polar: clamp(Number.isFinite(s.polar) ? s.polar : ORBIT_DEFAULT.polar, ORBIT_LIMITS.polar),
    distance: clamp(Number.isFinite(s.distance) ? s.distance : ORBIT_DEFAULT.distance, ORBIT_LIMITS.distance),
  };
}

/** A full-width drag turns the view by about 120°; a full-height drag tilts by about 60°. */
export function rotateBy(s: OrbitState, dxPx: number, dyPx: number, viewport: { width: number; height: number }): OrbitState {
  const w = Math.max(1, viewport.width);
  const h = Math.max(1, viewport.height);
  return clampOrbit({ ...s, azimuth: s.azimuth - (dxPx / w) * deg(120), polar: s.polar - (dyPx / h) * deg(60) });
}

/** factor > 1 moves away (zoom out), < 1 moves closer. */
export function zoomBy(s: OrbitState, factor: number): OrbitState {
  if (!Number.isFinite(factor) || factor <= 0) return s;
  return clampOrbit({ ...s, distance: s.distance * factor });
}

export function cameraPosition(s: OrbitState, target: Vec3 = ORBIT_TARGET): Vec3 {
  const sinP = Math.sin(s.polar);
  return [target[0] + s.distance * sinP * Math.sin(s.azimuth), target[1] + s.distance * Math.cos(s.polar), target[2] + s.distance * sinP * Math.cos(s.azimuth)];
}

export const sameOrbit = (a: OrbitState, b: OrbitState, eps = 1e-6) =>
  Math.abs(a.azimuth - b.azimuth) < eps && Math.abs(a.polar - b.polar) < eps && Math.abs(a.distance - b.distance) < eps;
