import type { Cat, Lists } from './types';

export const APP_NAME = 'PlanejaDu';
export const BRAND = {
  company: 'MedeirosDev',
  url: 'https://www.medeiros.dev.br',
  system: 'Sistema DU',
  siblings: ['EmagreceDu', 'FinancesDu', 'SolarDu'],
};
export const APP_VERSION = __APP_VERSION__;

export const CATS: Record<Cat, { label: string; short: string; nameLabel: string; subLabel: string | null }> = {
  automacao: { label: 'Automação & Smart Home', short: 'Automação', nameLabel: 'Dispositivo', subLabel: null },
  obras: { label: 'Obras e Pinturas', short: 'Obras', nameLabel: 'Descrição da obra / pintura', subLabel: 'Tipo de serviço' },
  itens: { label: 'Itens para a Casa', short: 'Itens', nameLabel: 'Item / descrição', subLabel: 'Subcategoria' },
};
export const CAT_ORDER: Cat[] = ['automacao', 'obras', 'itens'];

export const DONE_PURCHASE = 'Comprado';
export const PENDING_PURCHASE = 'Falta Comprar';
export const DONE_WORK = 'Concluído';
export const PURCHASE_STATUSES = [DONE_PURCHASE, PENDING_PURCHASE];
export const WORK_STATUSES = [DONE_WORK, 'Em Andamento', 'Orçando', 'Planejado'];
export const PAINT_TYPE = 'Pintura';

/* ───────── meses e ano do planejamento ───────── */
export const NO_MONTH = 'A Definir';
export const MONTH_ABBR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
/** Ano do seed (a planilha original). O ano ativo fica em Ajustes e pode ser qualquer um. */
export const DEFAULT_YEAR = 2027;
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2099;

export const yy = (year: number): string => String(((year % 100) + 100) % 100).padStart(2, '0');
/** Rótulo do mês: (2027, 0) → "Jan/27". Índices fora de 0–11 avançam o ano. */
export const monthLabel = (year: number, m: number): string => `${MONTH_ABBR[((m % 12) + 12) % 12]}/${yy(year + Math.floor(m / 12))}`;
export const monthsOf = (year: number): string[] => MONTH_ABBR.map((_, m) => monthLabel(year, m));
export const monthsWithNo = (year: number): string[] => [...monthsOf(year), NO_MONTH];

/** "Jan/27" ou "Jan/2027" → índice absoluto (ano × 12 + mês). null quando não é um mês. */
export function monthIndex(label: string | null | undefined): number | null {
  const mt = /^\s*([A-Za-z]{3})[A-Za-zç]*\.?\s*[/-]\s*(\d{2}|\d{4})\s*$/.exec(label ?? '');
  if (!mt) return null;
  const mi = MONTH_ABBR.findIndex((a) => a.toLowerCase() === mt[1].toLowerCase());
  if (mi < 0) return null;
  const n = Number(mt[2]);
  const year = n < 100 ? 2000 + n : n;
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return year * 12 + mi;
}
export const labelOfIndex = (idx: number): string => monthLabel(Math.floor(idx / 12), idx % 12);
export const yearOfMonth = (label: string | null | undefined): number | null => {
  const i = monthIndex(label);
  return i === null ? null : Math.floor(i / 12);
};
/** Avança k meses mantendo o formato ("Nov/27" + 2 → "Jan/28"). */
export const addMonths = (label: string, k: number): string => {
  const i = monthIndex(label);
  return i === null ? label : labelOfIndex(i + k);
};
export const clampYear = (y: number): number => Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(y)));

export const DEFAULT_LISTS: Lists = {
  rooms: [],
  platforms: [],
  priorities: ['Alta', 'Média', 'Baixa'],
  serviceTypes: [],
  subcategories: [],
};

export function statusesFor(cat: Cat): string[] {
  return cat === 'obras' ? WORK_STATUSES : PURCHASE_STATUSES;
}
export function defaultStatus(cat: Cat): string {
  return cat === 'obras' ? 'Planejado' : PENDING_PURCHASE;
}
export const isDoneStatus = (cat: Cat, status: string): boolean => (cat === 'obras' ? status === DONE_WORK : status === DONE_PURCHASE);
export const doneStatus = (cat: Cat): string => (cat === 'obras' ? DONE_WORK : DONE_PURCHASE);
