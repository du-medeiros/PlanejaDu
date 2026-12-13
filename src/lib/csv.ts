import type { Item } from './types';
import { CATS } from './constants';
import { installmentsOf, itemTotal } from './calc';
import { dateBR } from './format';

const esc = (v: string | number | null | undefined): string => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (n: number | null | undefined): string => (n === null || n === undefined ? '' : String(n).replace('.', ','));

/** CSV no padrão do Excel em português (separador ";", decimal ","), com BOM para acentos. */
export function toCsv(items: Item[], year: number): string {
  const head = ['Categoria', 'ID', 'Cômodo / Área', 'Tipo de Área', 'Tipo / Subcategoria', 'Item', 'Plataforma', 'Qtd', 'Valor Unit. / Material (R$)', 'Mão de Obra (R$)', 'Valor Total (R$)', 'Status', 'Prioridade', `Mês Previsto ${year}`, 'Observações', 'Link', 'Valor Pago (R$)', 'Data da Compra', 'Parcelas', 'Valor da Parcela (R$)'];
  const rows = [...items]
    .sort((a, b) => a.cat.localeCompare(b.cat) || a.order - b.order)
    .map((i) =>
      [CATS[i.cat].label, i.order, i.room, i.area, i.subtype ?? '', i.name, i.platform ?? '', dec(i.qty), dec(i.unit), dec(i.labor), dec(itemTotal(i)), i.status, i.priority, i.month, i.notes, i.url ?? '', dec(i.paid), dateBR(i.paidAt), installmentsOf(i) > 1 ? installmentsOf(i) : '', installmentsOf(i) > 1 ? dec(i.installmentValue) : ''].map(esc).join(';'),
    );
  return '﻿' + [head.map(esc).join(';'), ...rows].join('\r\n');
}
