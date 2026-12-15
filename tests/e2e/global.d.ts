// Shape of the scene's read-only test diagnostics (see src/game3d/CanteenView.tsx).
export {};
declare global {
  interface Window {
    __w2wDebug?: {
      events: () => readonly { type: string; [k: string]: unknown }[];
      orbit: { azimuth: number; polar: number; distance: number };
      defaultOrbit: { azimuth: number; polar: number; distance: number };
      stats: { drawCalls: number; triangles: number; frames: number; geometries: number; textures: number } | null;
      markers: ({ kind: 'marker'; id: string; x: number; y: number; anchorX: number; anchorY: number; displaced: boolean } | { kind: 'cluster'; id: string; ids: string[]; x: number; y: number })[];
      anchors: { id: string; x: number; y: number; priority: number; visible: boolean }[];
    };
  }
}
