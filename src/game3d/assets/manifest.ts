/**
 * Asset manifest (spec §7.3). Stable IDs link the 3D world to learning
 * content: learning logic refers to `SceneObjectId`s and word IDs, never to
 * meshes. Every entry renders procedurally today; setting `glb` later swaps in
 * an optimised model without touching learning logic, and the procedural
 * version stays as the fallback if the model fails to load.
 */

export type Vec3 = readonly [number, number, number];

export const SCENE_OBJECT_IDS = [
  'menu-board',
  'rice-tray',
  'noodle-bowl',
  'water-fridge',
  'chicken-tray',
  'chilli-sign',
  'order-ticket',
  'price-label',
  'change-tray',
  'budget-card',
  'vendor',
] as const;
export type SceneObjectId = (typeof SCENE_OBJECT_IDS)[number];

export type WordId = 'W01' | 'W02' | 'W03' | 'W04' | 'W05' | 'W06' | 'W07' | 'W08' | 'W09' | 'W10';

export interface SceneObject {
  id: SceneObjectId;
  /** Visible/accessible name of the object in the scene. */
  label: string;
  /** One-line description for the accessible object list. */
  description: string;
  kind: 'word-object' | 'character';
  /** Target word this object is the referent for (spec §4.2). */
  wordId?: WordId;
  /** Area tags let the UI point to "the menu and price area" etc. */
  areas: readonly ('counter' | 'menu-price' | 'drinks' | 'cashier' | 'seating')[];
  /** World position where the marker is anchored (metres). */
  anchor: Vec3;
  /** Higher priority wins a crowded spot; lower ones move or cluster. */
  priority: number;
  /** Icon shown in the marker (emoji is decorative; label carries meaning). */
  icon: string;
  /** Optional optimised model. Absent = procedural only. */
  glb?: string;
}

export const SCENE_OBJECTS: readonly SceneObject[] = [
  { id: 'menu-board', label: 'Menu board', description: 'A big green board above the food counter.', kind: 'word-object', wordId: 'W01', areas: ['menu-price'], anchor: [0, 2.6, -3.4], priority: 9, icon: '📋' },
  { id: 'rice-tray', label: 'Rice tray', description: 'A steel tray full of white rice on the counter.', kind: 'word-object', wordId: 'W02', areas: ['counter'], anchor: [-1.65, 1.1, -2.05], priority: 7, icon: '🍚' },
  { id: 'noodle-bowl', label: 'Noodle bowl', description: 'A bowl of noodle soup at the counter.', kind: 'word-object', wordId: 'W03', areas: ['counter'], anchor: [-0.55, 1.2, -2.05], priority: 7, icon: '🍜' },
  { id: 'water-fridge', label: 'Drinks fridge', description: 'A glass fridge with bottles of water on the right.', kind: 'word-object', wordId: 'W04', areas: ['drinks'], anchor: [3.9, 1.5, -2.6], priority: 8, icon: '💧' },
  { id: 'chicken-tray', label: 'Chicken tray', description: 'A tray of fried chicken on the counter.', kind: 'word-object', wordId: 'W05', areas: ['counter'], anchor: [0.55, 1.1, -2.05], priority: 7, icon: '🍗' },
  { id: 'chilli-sign', label: 'Chilli sign', description: 'A small red chilli sign next to the curry.', kind: 'word-object', wordId: 'W06', areas: ['counter'], anchor: [1.75, 1.45, -2.05], priority: 6, icon: '🌶️' },
  { id: 'order-ticket', label: 'Order ticket', description: 'Paper tickets on a spike at the left end of the counter.', kind: 'word-object', wordId: 'W07', areas: ['counter'], anchor: [-2.7, 1.15, -1.7], priority: 5, icon: '🧾' },
  { id: 'price-label', label: 'Price label', description: 'A yellow label on the front of the counter.', kind: 'word-object', wordId: 'W08', areas: ['menu-price', 'counter'], anchor: [0.55, 0.72, -1.45], priority: 6, icon: '🏷️' },
  { id: 'change-tray', label: 'Change tray', description: 'A small dish with coins next to the cash box.', kind: 'word-object', wordId: 'W09', areas: ['cashier'], anchor: [2.7, 1.08, -1.75], priority: 6, icon: '🪙' },
  { id: 'budget-card', label: 'Budget card', description: 'A card on the table that shows how much money you have.', kind: 'word-object', wordId: 'W10', areas: ['seating'], anchor: [-1.3, 0.95, 1.75], priority: 6, icon: '💳' },
  { id: 'vendor', label: 'Vendor', description: 'The food seller standing behind the counter.', kind: 'character', areas: ['counter'], anchor: [0, 2.0, -2.85], priority: 10, icon: '🧑‍🍳' },
];

export const sceneObject = (id: SceneObjectId): SceneObject => {
  const o = SCENE_OBJECTS.find((x) => x.id === id);
  if (!o) throw new Error(`Unknown scene object ${id}`);
  return o;
};

export const isSceneObjectId = (v: unknown): v is SceneObjectId => typeof v === 'string' && (SCENE_OBJECT_IDS as readonly string[]).includes(v);
