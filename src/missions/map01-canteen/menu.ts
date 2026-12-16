/**
 * Map 01 canteen menu (spec §4.3): the locked prices and stock. Kept in its
 * own module so the pairing server (Phase 09) can check totals and change
 * without loading the rest of the lesson content. `content.ts` includes it.
 */
import { z } from 'zod';

export const menuItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['meal', 'drink']),
  priceBaht: z.number().int().positive(),
  spicy: z.boolean(),
  soldOutDuringMission: z.boolean(),
});
export type MenuItem = z.infer<typeof menuItemSchema>;

export const MENU_DATA: readonly MenuItem[] = z.array(menuItemSchema).length(5).parse([
  { id: 'chicken-rice', name: 'Chicken and rice', kind: 'meal', priceBaht: 25, spicy: false, soldOutDuringMission: false },
  { id: 'curry-rice', name: 'Spicy curry with rice', kind: 'meal', priceBaht: 20, spicy: true, soldOutDuringMission: false },
  { id: 'noodle-soup', name: 'Noodle soup', kind: 'meal', priceBaht: 20, spicy: false, soldOutDuringMission: true },
  { id: 'bottled-water', name: 'Bottled water', kind: 'drink', priceBaht: 5, spicy: false, soldOutDuringMission: false },
  { id: 'orange-juice', name: 'Orange juice', kind: 'drink', priceBaht: 10, spicy: false, soldOutDuringMission: false },
]);
