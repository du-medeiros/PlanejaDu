import type { Item } from './types';
import { CATS } from './constants';
import { itemTotal } from './calc';

const esc = (v: string | number | null | undefined): string => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (n: number | null | undefined): string => (n === null || n === undefined ? '' : String(n).replace('.', ','));

/** CSV no padrão do Excel em português (separador ";", decimal ","), com BOM para acentos. */
export function toCsv(items: Item[]): string {
  const head = ['Categoria', 'ID', 'Cômodo / Área', 'Tipo de Área', 'Tipo / Subcategoria', 'Item', 'Plataforma', 'Qtd', 'Valor Unit. / Material (R$)', 'Mão de Obra (R$)', 'Valor Total (R$)', 'Status', 'Prioridade', 'Mês Previsto 2027', 'Observações', 'Link'];
  const rows = [...items]
    .sort((a, b) => a.cat.localeCompare(b.cat) || a.order - b.order)
    .map((i) =>
      [CATS[i.cat].label, i.order, i.room, i.area, i.subtype ?? '', i.name, i.platform ?? '', dec(i.qty), dec(i.unit), dec(i.labor), dec(itemTotal(i)), i.status, i.priority, i.month, i.notes, i.url ?? ''].map(esc).join(';'),
    );
  return '﻿' + [head.map(esc).join(';'), ...rows].join('\r\n');
}
