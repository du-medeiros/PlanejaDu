import type { Caps, Item, Lists } from './types';
import { DONE_PURCHASE, DONE_WORK, MONTHS, PAINT_TYPE } from './constants';

export const itemTotal = (i: Item): number =>
  i.cat === 'obras' ? (i.qty ?? 0) * (i.unit ?? 0) + (i.labor ?? 0) : (i.qty ?? 0) * (i.unit ?? 0);

export const isDone = (i: Item): boolean => (i.cat === 'obras' ? i.status === DONE_WORK : i.status === DONE_PURCHASE);

export interface Agg {
  count: number;
  total: number;
  done: number;
  pending: number;
  pct: number;
}

export function agg(items: Item[]): Agg {
  let total = 0;
  let done = 0;
  for (const i of items) {
    const t = itemTotal(i);
    total += t;
    if (isDone(i)) done += t;
  }
  return { count: items.length, total, done, pending: total - done, pct: total > 0 ? done / total : 0 };
}

export interface FrontRow extends Agg {
  key: string;
  label: string;
}
export interface AreaRow extends Agg {
  area: 'Interna' | 'Externa';
  share: number;
}
export interface RoomRow extends Agg {
  room: string;
  area: string;
  automacao: number;
  obras: number;
  itens: number;
}
export interface PlatformRow {
  name: string;
  total: number;
}
export interface MonthRow {
  month: string;
  automacao: number;
  obras: number;
  itens: number;
  total: number;
  paid: number;
  remaining: number;
  cap: number;
  /** teto − total do mês (negativo = estourou) */
  balance: number;
  accumulated: number;
  count: number;
}

export interface DashboardData {
  total: Agg;
  fronts: FrontRow[];
  areas: AreaRow[];
  rooms: RoomRow[];
  platforms: PlatformRow[];
  schedule: MonthRow[];
}

export function buildDashboard(items: Item[], lists: Lists, caps: Caps): DashboardData {
  const total = agg(items);
  const by = (f: (i: Item) => boolean) => items.filter(f);

  const fronts: FrontRow[] = [
    { key: 'automacao', label: 'Automação & Smart Home', ...agg(by((i) => i.cat === 'automacao')) },
    { key: 'obras', label: 'Obras e Reformas', ...agg(by((i) => i.cat === 'obras' && i.subtype !== PAINT_TYPE)) },
    { key: 'pinturas', label: 'Pinturas', ...agg(by((i) => i.cat === 'obras' && i.subtype === PAINT_TYPE)) },
    { key: 'itens', label: 'Itens & Móveis da Casa', ...agg(by((i) => i.cat === 'itens')) },
  ];

  const areas: AreaRow[] = (['Interna', 'Externa'] as const).map((area) => {
    const a = agg(by((i) => i.area === area));
    return { area, ...a, share: total.total > 0 ? a.total / total.total : 0 };
  });

  const roomNames = lists.rooms.map((r) => r.name);
  const known = new Set(roomNames);
  const extra = [...new Set(items.map((i) => i.room).filter((r) => r && !known.has(r)))];
  const rooms: RoomRow[] = [
    ...lists.rooms,
    ...extra.map((name) => ({ name, area: 'Interna' as const })),
  ].map((r) => {
    const its = by((i) => i.room === r.name);
    const sum = (c: string) => agg(its.filter((i) => i.cat === c)).total;
    return { room: r.name, area: r.area, automacao: sum('automacao'), obras: sum('obras'), itens: sum('itens'), ...agg(its) };
  });

  const platNames = [...lists.platforms];
  for (const i of items) if (i.cat === 'automacao' && i.platform && !platNames.includes(i.platform)) platNames.push(i.platform);
  const platforms: PlatformRow[] = platNames.map((name) => ({
    name,
    total: agg(by((i) => i.cat === 'automacao' && i.platform === name)).total,
  }));

  let acc = 0;
  const schedule: MonthRow[] = MONTHS.map((month) => {
    const its = by((i) => i.month === month);
    const sum = (c: string) => agg(its.filter((i) => i.cat === c)).total;
    const a = agg(its);
    acc += a.total;
    const cap = caps[month] ?? 0;
    return {
      month,
      automacao: sum('automacao'),
      obras: sum('obras'),
      itens: sum('itens'),
      total: a.total,
      paid: a.done,
      remaining: a.pending,
      cap,
      balance: cap - a.total,
      accumulated: acc,
      count: its.length,
    };
  });

  return { total, fronts, areas, rooms, platforms, schedule };
}

/** Itens cujo mês não está em MONTHS (ex.: texto livre vindo de planilha) ficariam invisíveis no cronograma. */
export function normalizeMonth(m: string | null | undefined): string {
  const v = (m ?? '').trim();
  return MONTHS.includes(v) ? v : v ? v : 'A Definir';
}

export function priorityRank(p: string, priorities: string[]): number {
  const idx = priorities.indexOf(p);
  return idx === -1 ? priorities.length : idx;
}
