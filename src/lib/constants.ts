import type { Cat, Lists } from './types';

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
export const NO_MONTH = 'A Definir';
export const MONTHS = [
  'Jan/27', 'Fev/27', 'Mar/27', 'Abr/27', 'Mai/27', 'Jun/27',
  'Jul/27', 'Ago/27', 'Set/27', 'Out/27', 'Nov/27', 'Dez/27', NO_MONTH,
];
export const PAINT_TYPE = 'Pintura';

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
