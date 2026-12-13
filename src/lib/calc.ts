import type { Caps, Item, Lists } from './types';
import { DEFAULT_YEAR, DONE_PURCHASE, DONE_WORK, labelOfIndex, monthIndex, monthsWithNo, NO_MONTH, PAINT_TYPE, yearOfMonth } from './constants';

/** Valor previsto (planejado) do item — a conta da planilha. */
export const itemTotal = (i: Item): number =>
  i.cat === 'obras' ? (i.qty ?? 0) * (i.unit ?? 0) + (i.labor ?? 0) : (i.qty ?? 0) * (i.unit ?? 0);

export const isDone = (i: Item): boolean => (i.cat === 'obras' ? i.status === DONE_WORK : i.status === DONE_PURCHASE);

export const hasPaid = (i: Item): boolean => i.paid !== null && i.paid !== undefined && isDone(i);

export const installmentsOf = (i: Item): number => Math.min(240, Math.max(1, Math.round(i.installments ?? 1)));

/** Total financiado quando o valor da parcela foi informado (parcelamento com juros). */
export const installmentTotal = (i: Item): number | null => {
  const n = installmentsOf(i);
  return n > 1 && i.installmentValue ? Math.round(i.installmentValue * n * 100) / 100 : null;
};

/** Custo efetivo: total parcelado com juros, senão o valor pago, senão o previsto. */
export const itemCost = (i: Item, real = true): number => {
  if (!real) return itemTotal(i);
  const fin = installmentTotal(i);
  if (fin !== null) return fin;
  return hasPaid(i) ? i.paid! : itemTotal(i);
};

/** Juros embutidos no parcelamento (0 quando não há). */
export const itemInterest = (i: Item): number => {
  const fin = installmentTotal(i);
  if (fin === null) return 0;
  return fin - (hasPaid(i) ? i.paid! : itemTotal(i));
};

/** Diferença entre o que vai sair e o que estava previsto (negativo = economia). */
export const itemDiff = (i: Item): number => (isDone(i) || installmentTotal(i) !== null ? itemCost(i) - itemTotal(i) : 0);

export interface Agg {
  count: number;
  doneCount: number;
  /** pago (onde informado) + previsto do que falta */
  total: number;
  /** previsto puro, como na planilha */
  planned: number;
  /** efetivo do que já foi comprado/concluído */
  done: number;
  /** previsto do que já foi comprado/concluído */
  donePlanned: number;
  /** previsto do que falta */
  pending: number;
  pct: number;
  /** done − donePlanned (negativo = economia) */
  diff: number;
}

export function agg(items: Item[], real = true): Agg {
  let planned = 0;
  let done = 0;
  let donePlanned = 0;
  let pending = 0;
  let doneCount = 0;
  for (const i of items) {
    const p = itemTotal(i);
    planned += p;
    if (isDone(i)) {
      doneCount++;
      donePlanned += p;
      done += itemCost(i, real);
    } else pending += itemCost(i, real);
  }
  const total = done + pending;
  return { count: items.length, doneCount, total, planned, done, donePlanned, pending, pct: total > 0 ? done / total : 0, diff: done - donePlanned };
}

/* ───────── fluxo de caixa (parcelamento) ───────── */
export interface Charge {
  month: string;
  value: number;
  /** k-ésima parcela de n (1 de 1 quando à vista) */
  part: number;
  parts: number;
}

export interface FlowOpts {
  /** usar o valor pago onde existir (padrão: sim) */
  real?: boolean;
  /** distribuir parcelas pelos meses seguintes (padrão: sim) */
  spread?: boolean;
}

/** Lançamentos mensais de um item. Parcelado = valor dividido a partir do mês previsto. */
export function cashFlow(i: Item, opts: FlowOpts = {}): Charge[] {
  const value = itemCost(i, opts.real !== false);
  const n = installmentsOf(i);
  const start = monthIndex(i.month);
  if (opts.spread === false || n === 1 || start === null) return [{ month: i.month, value, part: 1, parts: n }];
  const fixed = opts.real !== false ? installmentTotal(i) : null;
  const cents = Math.round(value * 100);
  const base = fixed !== null ? Math.round(cents / n) : Math.floor(cents / n);
  const out: Charge[] = [];
  for (let k = 0; k < n; k++) {
    const c = fixed !== null ? base : k === n - 1 ? cents - base * (n - 1) : base;
    out.push({ month: labelOfIndex(start + k), value: c / 100, part: k + 1, parts: n });
  }
  return out;
}

export interface MonthCharge {
  item: Item;
  charge: Charge;
}

/** Tudo que cai num mês: compras daquele mês e parcelas vindas de outros. */
export function monthCharges(items: Item[], month: string, opts: FlowOpts = {}): MonthCharge[] {
  const out: MonthCharge[] = [];
  for (const i of items) for (const c of cashFlow(i, opts)) if (c.month === month) out.push({ item: i, charge: c });
  return out.sort((a, b) => b.charge.value - a.charge.value || a.item.name.localeCompare(b.item.name, 'pt-BR'));
}

/** Ano anterior mais próximo que já tem tetos definidos (para repetir no ano novo). */
export function previousCapYear(caps: Caps, year: number): number | null {
  let best: number | null = null;
  for (const [m, v] of Object.entries(caps)) {
    if (!v) continue;
    const y = yearOfMonth(m);
    if (y !== null && y < year && (best === null || y > best)) best = y;
  }
  return best;
}

/** Anos com lançamentos (para navegar no cronograma). */
export function yearsWithData(items: Item[], opts: FlowOpts = {}): number[] {
  const set = new Set<number>();
  for (const i of items) for (const c of cashFlow(i, opts)) {
    const y = yearOfMonth(c.month);
    if (y !== null) set.add(y);
  }
  return [...set].sort((a, b) => a - b);
}

/* ───────── agregações do painel ───────── */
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
  /** quantos lançamentos do mês são parcelas de compras parceladas */
  installmentCount: number;
}

export interface OtherMonths {
  total: number;
  count: number;
  years: { year: number; total: number }[];
  /** itens com mês fora do calendário (texto livre) */
  undefinedTotal: number;
}

export interface DashboardData {
  year: number;
  total: Agg;
  fronts: FrontRow[];
  areas: AreaRow[];
  rooms: RoomRow[];
  platforms: PlatformRow[];
  schedule: MonthRow[];
  other: OtherMonths;
}

export interface DashOpts extends FlowOpts {
  year?: number;
}

export function buildDashboard(items: Item[], lists: Lists, caps: Caps, opts: DashOpts = {}): DashboardData {
  const year = opts.year ?? DEFAULT_YEAR;
  const real = opts.real !== false;
  const flow: FlowOpts = { real, spread: opts.spread !== false };
  const A = (its: Item[]) => agg(its, real);
  const total = A(items);
  const by = (f: (i: Item) => boolean) => items.filter(f);

  const fronts: FrontRow[] = [
    { key: 'automacao', label: 'Automação & Smart Home', ...A(by((i) => i.cat === 'automacao')) },
    { key: 'obras', label: 'Obras e Reformas', ...A(by((i) => i.cat === 'obras' && i.subtype !== PAINT_TYPE)) },
    { key: 'pinturas', label: 'Pinturas', ...A(by((i) => i.cat === 'obras' && i.subtype === PAINT_TYPE)) },
    { key: 'itens', label: 'Itens & Móveis da Casa', ...A(by((i) => i.cat === 'itens')) },
  ];

  const areas: AreaRow[] = (['Interna', 'Externa'] as const).map((area) => {
    const a = A(by((i) => i.area === area));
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
    const sum = (c: string) => A(its.filter((i) => i.cat === c)).total;
    return { room: r.name, area: r.area, automacao: sum('automacao'), obras: sum('obras'), itens: sum('itens'), ...A(its) };
  });

  const platNames = [...lists.platforms];
  for (const i of items) if (i.cat === 'automacao' && i.platform && !platNames.includes(i.platform)) platNames.push(i.platform);
  const platforms: PlatformRow[] = platNames.map((name) => ({
    name,
    total: A(by((i) => i.cat === 'automacao' && i.platform === name)).total,
  }));

  /* cronograma do ano ativo + o que cai fora dele */
  const labels = monthsWithNo(year);
  const at = new Map(labels.map((m, i) => [m, i] as const));
  const schedule: MonthRow[] = labels.map((month) => ({
    month, automacao: 0, obras: 0, itens: 0, total: 0, paid: 0, remaining: 0,
    cap: caps[month] ?? 0, balance: 0, accumulated: 0, count: 0, installmentCount: 0,
  }));
  const other: OtherMonths = { total: 0, count: 0, years: [], undefinedTotal: 0 };
  const otherByYear = new Map<number, number>();

  for (const it of items) {
    const done = isDone(it);
    for (const ch of cashFlow(it, flow)) {
      const idx = at.get(ch.month);
      if (idx === undefined) {
        other.total += ch.value;
        other.count++;
        const y = yearOfMonth(ch.month);
        if (y === null) other.undefinedTotal += ch.value;
        else otherByYear.set(y, (otherByYear.get(y) ?? 0) + ch.value);
        continue;
      }
      const row = schedule[idx];
      row[it.cat] += ch.value;
      row.total += ch.value;
      row.count++;
      if (ch.parts > 1) row.installmentCount++;
      if (done) row.paid += ch.value;
      else row.remaining += ch.value;
    }
  }
  other.years = [...otherByYear.entries()].map(([y, t]) => ({ year: y, total: t })).sort((a, b) => a.year - b.year);

  let acc = 0;
  for (const row of schedule) {
    if (row.month !== NO_MONTH) acc += row.total;
    row.accumulated = acc;
    row.balance = row.cap - row.total;
  }

  return { year, total, fronts, areas, rooms, platforms, schedule, other };
}

/** Meses para filtros: os 12 do ano ativo + os que os itens realmente usam, em ordem. */
export function monthOptions(items: Item[], year: number): string[] {
  const set = new Set<string>(monthsWithNo(year));
  for (const i of items) if (i.month) set.add(i.month);
  const all = [...set].filter((m) => m !== NO_MONTH);
  all.sort((a, b) => (monthIndex(a) ?? Number.MAX_SAFE_INTEGER) - (monthIndex(b) ?? Number.MAX_SAFE_INTEGER) || a.localeCompare(b, 'pt-BR'));
  return [...all, NO_MONTH];
}

/** Itens cujo mês veio como texto livre da planilha continuam válidos; vazio vira "A Definir". */
export function normalizeMonth(m: string | null | undefined): string {
  const v = (m ?? '').trim();
  return v || NO_MONTH;
}

export function priorityRank(p: string, priorities: string[]): number {
  const idx = priorities.indexOf(p);
  return idx === -1 ? priorities.length : idx;
}
