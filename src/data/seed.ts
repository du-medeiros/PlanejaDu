import real from './seed.json';
import demo from './demo.json';
import type { Caps, Item, Lists } from '../lib/types';
import { uid } from '../lib/format';
import { DEFAULT_YEAR, monthsWithNo } from '../lib/constants';

/** Build de demonstração (VITE_DEMO=1): dados fictícios no lugar dos reais. */
export const IS_DEMO = import.meta.env.VITE_DEMO === '1';
const seed = (IS_DEMO ? demo : real) as typeof real;

interface SeedItem {
  cat: Item['cat'];
  room: string;
  area: string;
  name: string;
  platform?: string;
  subtype?: string;
  qty: number | null;
  unit: number | null;
  labor?: number | null;
  status: string;
  priority: string;
  month: string;
  notes: string;
  paid?: number | null;
  paidAt?: string;
  installments?: number | null;
}

export function seedLists(): Lists {
  const l = seed.lists;
  return {
    rooms: l.rooms.map((r) => ({ name: r.name, area: r.area === 'Externa' ? 'Externa' : 'Interna' })),
    platforms: [...l.platforms],
    priorities: [...l.priorities],
    serviceTypes: [...l.serviceTypes],
    subcategories: [...l.subcategories],
  };
}

export function seedCaps(): Caps {
  const caps: Caps = {};
  for (const m of monthsWithNo(DEFAULT_YEAR)) caps[m] = (seed.caps as Record<string, number>)[m] ?? 0;
  return caps;
}

export function seedItems(): Item[] {
  const now = Date.now();
  const orders: Record<string, number> = {};
  return (seed.items as SeedItem[]).map((s) => {
    orders[s.cat] = (orders[s.cat] ?? 0) + 1;
    return {
      id: uid(),
      cat: s.cat,
      order: orders[s.cat],
      room: s.room,
      area: s.area === 'Externa' ? 'Externa' : 'Interna',
      name: s.name,
      platform: s.platform,
      subtype: s.subtype,
      qty: s.qty,
      unit: s.unit,
      labor: s.labor ?? null,
      status: s.status,
      priority: s.priority,
      month: s.month,
      paid: s.paid ?? null,
      paidAt: s.paidAt,
      installments: s.installments ?? null,
      notes: s.notes,
      createdAt: now,
      updatedAt: now,
    };
  });
}
