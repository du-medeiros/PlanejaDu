import type { Filters } from './ui-state';
import type { Item, Lists } from './types';
import { isDone, itemTotal, priorityRank } from './calc';
import { norm } from './format';

export function matchesText(i: Item, text: string): boolean {
  const q = norm(text);
  if (!q) return true;
  const hay = norm([i.name, i.room, i.platform, i.subtype, i.notes, i.status, i.month, i.priority].filter(Boolean).join(' | '));
  return q.split(' ').every((w) => hay.includes(w));
}

export function applyFilters(items: Item[], f: Filters, lists: Lists): Item[] {
  const out = items.filter((i) => {
    if (f.cat !== 'all' && i.cat !== f.cat) return false;
    if (f.room && i.room !== f.room) return false;
    if (f.area && i.area !== f.area) return false;
    if (f.priority && i.priority !== f.priority) return false;
    if (f.month && i.month !== f.month) return false;
    if (f.sub && (i.cat === 'automacao' ? i.platform : i.subtype) !== f.sub) return false;
    if (f.status === 'pending' && isDone(i)) return false;
    if (f.status === 'done' && !isDone(i)) return false;
    if (f.status && f.status !== 'pending' && f.status !== 'done' && i.status !== f.status) return false;
    return matchesText(i, f.text);
  });
  const rank = (i: Item) => priorityRank(i.priority, lists.priorities);
  const by: Record<Filters['sort'], (a: Item, b: Item) => number> = {
    order: (a, b) => a.cat.localeCompare(b.cat) || a.order - b.order,
    priority: (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'pt-BR'),
    room: (a, b) => a.room.localeCompare(b.room, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR'),
    value: (a, b) => itemTotal(b) - itemTotal(a),
    month: (a, b) => monthIdx(a.month) - monthIdx(b.month) || a.name.localeCompare(b.name, 'pt-BR'),
    name: (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
  };
  return out.sort(by[f.sort]);
}

import { monthIndex } from './constants';
/** "A Definir" e textos livres vão para o fim da ordenação. */
const monthIdx = (m: string) => monthIndex(m) ?? Number.MAX_SAFE_INTEGER;

export function activeFilterCount(f: Filters): number {
  return [f.room, f.area, f.status, f.priority, f.sub, f.month].filter(Boolean).length;
}
