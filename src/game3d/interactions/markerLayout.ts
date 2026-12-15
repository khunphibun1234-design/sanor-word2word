/**
 * Screen-space marker layout (spec §6.4: "If projected 3D markers overlap,
 * apply marker clustering, priority, vertical offsets or a nearby-object list").
 *
 * All three are used, in this order:
 *   1. priority: important objects claim their spot first;
 *   2. offsets: a crowded marker moves up or down, then sideways (a leader
 *      line shows its true anchor);
 *   3. clustering: if no offset is free, it joins the nearest marker as a
 *      numbered cluster, which opens the nearby-object list.
 * Pure function: unit-tested without a browser.
 */

export interface MarkerInput {
  id: string;
  /** Projected anchor in CSS pixels relative to the stage area. */
  x: number;
  y: number;
  priority: number;
  /** False when behind the camera or outside the view. */
  visible: boolean;
}

export interface LayoutOptions {
  width: number;
  height: number;
  /** Marker diameter (≥ 44 for touch). */
  size?: number;
  /** Minimum empty space between markers. */
  gap?: number;
  /** Vertical offsets tried in order. */
  offsets?: readonly number[];
  /** Sideways offsets tried (at the anchor's height) after every vertical one is taken. */
  sideOffsets?: readonly number[];
  /** Keep markers away from the stage edges. */
  inset?: number;
  /** Extra space kept free at the bottom (for on-screen tool buttons). */
  insetBottom?: number;
  /**
   * An object that must keep its own marker (the selected one): it is placed
   * first and never folded into a cluster while another marker can take the
   * crowded object instead.
   */
  pinned?: string | null;
}

export interface PlacedMarker {
  kind: 'marker';
  id: string;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  /** True when moved away from its anchor (draw a leader line). */
  displaced: boolean;
}

export interface ClusterMarker {
  kind: 'cluster';
  /** Stable id built from members. */
  id: string;
  ids: string[];
  x: number;
  y: number;
}

export type LaidOut = PlacedMarker | ClusterMarker;

const DEFAULTS = { size: 44, gap: 6, offsets: [0, -52, 52, -104, 104], sideOffsets: [-52, 52, -104, 104], inset: 4 } as const;

export function layoutMarkers(inputs: readonly MarkerInput[], opts: LayoutOptions): LaidOut[] {
  const size = Math.max(44, opts.size ?? DEFAULTS.size);
  const gap = opts.gap ?? DEFAULTS.gap;
  const offsets = opts.offsets ?? DEFAULTS.offsets;
  const sideOffsets = opts.sideOffsets ?? DEFAULTS.sideOffsets;
  const inset = opts.inset ?? DEFAULTS.inset;
  const half = size / 2;
  const minX = inset + half;
  const maxX = opts.width - inset - half;
  const minY = inset + half;
  const maxY = opts.height - inset - (opts.insetBottom ?? 0) - half;

  const inView = (m: MarkerInput) => m.visible && Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.x <= opts.width && m.y >= 0 && m.y <= opts.height;

  const pinned = opts.pinned ?? null;
  const rank = (m: MarkerInput) => (m.id === pinned ? 1 : 0);
  const ordered = inputs.filter(inView).sort((a, b) => rank(b) - rank(a) || b.priority - a.priority || a.id.localeCompare(b.id));
  const out: LaidOut[] = [];
  const minDist = size + gap;
  const collides = (x: number, y: number) => out.some((p) => Math.abs(p.x - x) < minDist && Math.abs(p.y - y) < minDist);

  for (const m of ordered) {
    const x = Math.min(maxX, Math.max(minX, m.x));
    const baseY = Math.min(maxY, Math.max(minY, m.y));
    let placed = false;
    const spots = [...offsets.map((dy) => [x, baseY + dy] as const), ...sideOffsets.map((dx) => [x + dx, baseY] as const)];
    for (const [sx, sy] of spots) {
      if (sy < minY || sy > maxY || sx < minX || sx > maxX) continue;
      if (!collides(sx, sy)) {
        out.push({ kind: 'marker', id: m.id, x: sx, y: sy, anchorX: m.x, anchorY: m.y, displaced: sy !== m.y || sx !== m.x });
        placed = true;
        break;
      }
    }
    if (placed) continue;

    // Cluster with the nearest existing marker/cluster (not the pinned one if there is any alternative).
    const canJoin = (p: LaidOut) => !(p.kind === 'marker' && p.id === pinned) || out.length === 1;
    let best = -1;
    let bestD = Infinity;
    out.forEach((p, i) => {
      const d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2;
      if (canJoin(p) && d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const target = out[best];
    if (!target) {
      // Nothing placed yet and every offset was out of bounds: clamp into view.
      out.push({ kind: 'marker', id: m.id, x, y: baseY, anchorX: m.x, anchorY: m.y, displaced: true });
      continue;
    }
    const ids = target.kind === 'cluster' ? [...target.ids, m.id] : [target.id, m.id];
    ids.sort();
    out[best] = { kind: 'cluster', id: `cluster:${ids.join('+')}`, ids, x: target.x, y: target.y };
  }
  return out;
}

/** True if any two laid-out markers overlap (used by tests and debug checks). */
export function hasOverlap(items: readonly LaidOut[], size = 44): boolean {
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!;
      const b = items[j]!;
      if (Math.abs(a.x - b.x) < size && Math.abs(a.y - b.y) < size) return true;
    }
  return false;
}
