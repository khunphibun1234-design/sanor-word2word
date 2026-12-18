/**
 * Landscape-only play (project owner's decision, 2026-12-17).
 *
 * A web page cannot turn a phone on iPhone Safari, so the game asks the
 * learner to turn the device: on a touch screen held upright, the learner
 * screens are covered by a "Turn your phone sideways" notice and made inert.
 * The installed app (manifest `orientation: landscape`) opens sideways by itself.
 *
 * There is no portrait escape: the owner chose landscape-only for every
 * learner (WCAG 2.1 SC 1.3.4 Orientation is not met; see docs/DECISIONS.md).
 * The teacher screen still works upright.
 */
import { useSyncExternalStore } from 'react';

/** A touch screen held upright. Desktop browsers (fine pointer) are never blocked, whatever the window shape. */
export const PORTRAIT_TOUCH_QUERY = '(orientation: portrait) and (pointer: coarse)';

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
