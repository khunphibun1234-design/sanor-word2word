/**
 * Landscape-only play (project owner's decision, 2026-12-17).
 *
 * A web page cannot turn a phone on iPhone Safari, so the game asks the
 * learner to turn the device: on a touch screen held upright, the learner
 * screens are covered by a "Turn your phone sideways" notice and made inert.
 * The installed app (manifest `orientation: landscape`) opens sideways by itself.
 *
 * Accessibility exception (WCAG 2.1 SC 1.3.4 Orientation): a learner whose
 * device is mounted or cannot be turned can choose "I can’t turn my device".
 * That choice is a device preference, kept outside the learner's saved state.
 */
import { useSyncExternalStore } from 'react';
import { STORAGE_PREFIX } from '../data/brand';

export const ALLOW_PORTRAIT_KEY = `${STORAGE_PREFIX}:allow-portrait`;
/** A touch screen held upright. Desktop browsers (fine pointer) are never blocked, whatever the window shape. */
export const PORTRAIT_TOUCH_QUERY = '(orientation: portrait) and (pointer: coarse)';

const CHANGE = 'sanor:allow-portrait';

function subscribeQuery(cb: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const mq = window.matchMedia(PORTRAIT_TOUCH_QUERY);
  mq.addEventListener('change', cb);
  window.addEventListener('resize', cb);
  return () => {
    mq.removeEventListener('change', cb);
    window.removeEventListener('resize', cb);
  };
}
const queryNow = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(PORTRAIT_TOUCH_QUERY).matches;

/** True while a touch device is held upright. */
export const usePortraitTouch = () => useSyncExternalStore(subscribeQuery, queryNow, () => false);

function subscribeAllow(cb: () => void) {
  window.addEventListener(CHANGE, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener('storage', cb);
  };
}
export function readAllowPortrait(): boolean {
  try {
    return window.localStorage.getItem(ALLOW_PORTRAIT_KEY) === 'yes';
  } catch {
    return false;
  }
}
export function setAllowPortrait(on: boolean) {
  try {
    if (on) window.localStorage.setItem(ALLOW_PORTRAIT_KEY, 'yes');
    else window.localStorage.removeItem(ALLOW_PORTRAIT_KEY);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE));
}

/** The device preference "I can’t turn my device". */
export const useAllowPortrait = () => useSyncExternalStore(subscribeAllow, readAllowPortrait, () => false);
