import type ExcelJS from 'exceljs';
import type { Caps, Cat, Item, Lists } from './types';
import { DONE_PURCHASE, DONE_WORK, monthsWithNo, PAINT_TYPE, PENDING_PURCHASE, PURCHASE_STATUSES, WORK_STATUSES } from './constants';
import { buildDashboard, installmentsOf, itemTotal } from './calc';
import { dateBR } from './format';

const NAVY = 'FF1B2A4A';
const TEAL = 'FF0D6E6E';
const SOFT = 'FFEAF1F4';
const LINE = 'FFD5DCE6';
const MONEY = '"R$" #,##0.00';
const MONEY_NEG = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const FONT = { name: 'Arial', size: 10 } as const;

export const sheetNames = (year: number) => ({
  dash: `Dashboard ${year}`,
  automacao: 'Automação',
  obras: 'Obras e Pinturas',
  itens: 'Itens para a Casa',
  cron: `Cronograma ${year}`,
  listas: 'Listas',
});

interface CatSpec {
  cat: Cat;
  sheet: string;
  title: string;
  desc: string;
  headers: string[];
  widths: number[];
  c: { id: string; room: string; area: string; sub?: string; name: string; plat?: string; qty: string; unit: string; labor?: string; total: string; status: string; prio: string; month: string; notes: string; url: string; paid: string; paidAt: string; inst: string; instValue: string };
  countSuffix: string;
}

/** Colunas extras do app (não existem na planilha original; são opcionais na importação). */
const EXTRA_HEADERS = ['Valor Pago (R$)', 'Data da Compra', 'Parcelas', 'Valor da Parcela (R$)'];
const EXTRA_WIDTHS = [16, 15, 10, 18];

export function specsFor(year: number): Record<Cat, CatSpec> {
  const S = sheetNames(year);
  return {
    automacao: {
      cat: 'automacao', sheet: S.automacao,
      title: `AUTOMAÇÃO & DISPOSITIVOS INTELIGENTES — ${year}`,
      desc: `Atualize o Status Compra (Comprado / Falta Comprar), Prioridade e Mês Previsto ${year}. Exportado pelo app PlanejaDu.`,
      headers: ['ID', 'Cômodo / Área', 'Tipo de Área', 'Dispositivo', 'Plataforma / Protocolo', 'Qtd', 'Valor Unit. (R$)', 'Valor Total (R$)', 'Status Compra', 'Prioridade', `Mês Previsto ${year}`, 'Loja / Observações', 'Link', ...EXTRA_HEADERS],
      widths: [6, 20, 12, 50, 24, 7, 16, 16, 16, 12, 16, 42, 36, ...EXTRA_WIDTHS],
      c: { id: 'A', room: 'B', area: 'C', name: 'D', plat: 'E', qty: 'F', unit: 'G', total: 'H', status: 'I', prio: 'J', month: 'K', notes: 'L', url: 'M', paid: 'N', paidAt: 'O', inst: 'P', instValue: 'Q' },
      countSuffix: ' dispositivos',
    },
    obras: {
      cat: 'obras', sheet: S.obras,
      title: `OBRAS, REFORMAS E PINTURAS — ${year}`,
      desc: `Obras, pinturas, elétrica/hidráulica e manutenções de ${year} (Material + Mão de Obra). Exportado pelo app PlanejaDu.`,
      headers: ['ID', 'Cômodo / Área', 'Tipo de Área', 'Tipo de Serviço', 'Descrição da Obra / Pintura', 'Qtd', 'Material (R$)', 'Mão de Obra (R$)', 'Valor Total (R$)', 'Status', 'Prioridade', `Mês Previsto ${year}`, 'Profissional / Observações', 'Link', ...EXTRA_HEADERS],
      widths: [6, 20, 12, 22, 50, 7, 14, 16, 16, 16, 12, 16, 42, 36, ...EXTRA_WIDTHS],
      c: { id: 'A', room: 'B', area: 'C', sub: 'D', name: 'E', qty: 'F', unit: 'G', labor: 'H', total: 'I', status: 'J', prio: 'K', month: 'L', notes: 'M', url: 'N', paid: 'O', paidAt: 'P', inst: 'Q', instValue: 'R' },
      countSuffix: ' serviços / etapas',
    },
    itens: {
      cat: 'itens', sheet: S.itens,
      title: `ITENS, MÓVEIS & ELETRODOMÉSTICOS PARA A CASA — ${year}`,
      desc: `Móveis, eletrodomésticos, iluminação, decoração e itens de área externa para ${year}. Exportado pelo app PlanejaDu.`,
      headers: ['ID', 'Cômodo / Área', 'Tipo de Área', 'Subcategoria', 'Item / Descrição', 'Qtd', 'Valor Unit. (R$)', 'Valor Total (R$)', 'Status Compra', 'Prioridade', `Mês Previsto ${year}`, 'Loja / Observações', 'Link', ...EXTRA_HEADERS],
      widths: [6, 20, 12, 20, 50, 7, 16, 16, 16, 12, 16, 42, 36, ...EXTRA_WIDTHS],
      c: { id: 'A', room: 'B', area: 'C', sub: 'D', name: 'E', qty: 'F', unit: 'G', total: 'H', status: 'I', prio: 'J', month: 'K', notes: 'L', url: 'M', paid: 'N', paidAt: 'O', inst: 'P', instValue: 'Q' },
      countSuffix: ' itens',
    },
  };
}

type Wb = ExcelJS.Workbook;
type Ws = ExcelJS.Worksheet;

const thin = { style: 'thin' as const, color: { argb: LINE } };
const border = { top: thin, left: thin, bottom: thin, right: thin };

function head(ws: Ws, addr: string, text: string) {
  const c = ws.getCell(addr);
  c.value = text;
  c.font = { ...FONT, bold: true, color: { argb: 'FFFFFFFF' } };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  c.border = border;
}
function titleRow(ws: Ws, range: string, text: string, size = 14) {
  const c = ws.getCell(range.split(':')[0]);
  if (!c.isMerged) ws.mergeCells(range);
  c.value = text;
  c.font = { ...FONT, size, bold: true, color: { argb: 'FFFFFFFF' } };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEAL } };
  c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
}
function setF(ws: Ws, addr: string, formula: string, result: string | number, fmt?: string) {
  const c = ws.getCell(addr);
  c.value = { formula, result } as ExcelJS.CellFormulaValue;
  if (fmt) c.numFmt = fmt;
}
function plain(ws: Ws, addr: string, v: string | number | null, fmt?: string) {
  const c = ws.getCell(addr);
  c.value = v === '' ? null : v;
  if (fmt) c.numFmt = fmt;
}
function styleRange(ws: Ws, r1: number, r2: number, cols: number, bold = false, startCol = 1) {
  for (let r = r1; r <= r2; r++)
    for (let c = startCol; c <= cols; c++) {
      const cell = ws.getCell(r, c);
      cell.font = { ...FONT, bold };
      cell.border = border;
    }
}
function totalRowStyle(ws: Ws, r: number, cols: number, startCol = 1) {
  for (let c = startCol; c <= cols; c++) {
    const cell = ws.getCell(r, c);
    cell.font = { ...FONT, bold: true, color: { argb: NAVY } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    cell.border = border;
  }
}

/** Listas completas (inclui valores usados pelos itens que faltam nas listas) */
export function completeLists(items: Item[], lists: Lists): Lists {
  const l: Lists = structuredClone(lists);
  for (const i of items) {
    if (i.room && !l.rooms.some((r) => r.name === i.room)) l.rooms.push({ name: i.room, area: i.area });
    if (i.cat === 'automacao' && i.platform && !l.platforms.includes(i.platform)) l.platforms.push(i.platform);
    if (i.cat === 'obras' && i.subtype && !l.serviceTypes.includes(i.subtype)) l.serviceTypes.push(i.subtype);
    if (i.cat === 'itens' && i.subtype && !l.subcategories.includes(i.subtype)) l.subcategories.push(i.subtype);
    if (i.priority && !l.priorities.includes(i.priority)) l.priorities.push(i.priority);
  }
  return l;
}

export async function buildWorkbook(input: { items: Item[]; lists: Lists; caps: Caps; year: number }): Promise<ArrayBuffer> {
  const ExcelJSMod = (await import('exceljs')).default;
  const wb: Wb = new ExcelJSMod.Workbook();
  wb.creator = 'PlanejaDu — MedeirosDev';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const year = input.year;
  const SHEET = sheetNames(year);
  const SPECS = specsFor(year);
  const MONTHS = monthsWithNo(year);
  const lists = completeLists(input.items, input.lists);
  const caps = input.caps;
  // a planilha mantém a lógica original: valor previsto lançado no mês da compra (sem distribuir parcelas)
  const dash = buildDashboard(input.items, lists, caps, { year, real: false, spread: false });
  const byCat = (cat: Cat) => input.items.filter((i) => i.cat === cat).sort((a, b) => a.order - b.order);
  const last: Record<Cat, number> = {
    automacao: Math.max(104, 4 + byCat('automacao').length),
    obras: Math.max(104, 4 + byCat('obras').length),
    itens: Math.max(104, 4 + byCat('itens').length),
  };
  const roomEnd = Math.max(25, 2 + lists.rooms.length);
  const ends = {
    plat: Math.max(20, 2 + lists.platforms.length),
    prio: Math.max(5, 2 + lists.priorities.length),
    type: Math.max(20, 2 + lists.serviceTypes.length),
    sub: Math.max(20, 2 + lists.subcategories.length),
  };

  // ordem das abas igual à da planilha original
  const wsDash = wb.addWorksheet(SHEET.dash, { views: [{ showGridLines: false }] });
  const wsCat: Record<Cat, Ws> = {
    automacao: wb.addWorksheet(SHEET.automacao),
    obras: wb.addWorksheet(SHEET.obras),
    itens: wb.addWorksheet(SHEET.itens),
  };
  const wsCron = wb.addWorksheet(SHEET.cron, { views: [{ showGridLines: false }] });
  const wsList = wb.addWorksheet(SHEET.listas);

  /* ───────── abas de itens ───────── */
  for (const cat of ['automacao', 'obras', 'itens'] as Cat[]) {
    const spec = SPECS[cat];
    const ws = wsCat[cat];
    const { c } = spec;
    const lastRow = last[cat];
    const items = byCat(cat);
    const ncols = spec.headers.length;
    ws.views = [{ state: 'frozen', ySplit: 4 }];
    spec.widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    titleRow(ws, `A1:${String.fromCharCode(64 + ncols)}1`, spec.title);
    ws.mergeCells(`A2:${String.fromCharCode(64 + ncols)}2`);
    ws.getCell('A2').value = spec.desc;
    ws.getCell('A2').font = { ...FONT, italic: true, color: { argb: 'FF5B6B82' } };
    spec.headers.forEach((h, i) => head(ws, `${String.fromCharCode(65 + i)}4`, h));
    ws.getRow(4).height = 30;
    styleRange(ws, 5, lastRow, ncols);

    for (let r = 5; r <= lastRow; r++) {
      const it: Item | undefined = items[r - 5];
      const nameCell = `${c.name}${r}`;
      setF(ws, `${c.id}${r}`, `IF(${nameCell}="","",ROW()-4)`, it ? r - 4 : '');
      plain(ws, `${c.room}${r}`, it?.room ?? null);
      // Tipo de área: fórmula (VLOOKUP na aba Listas) quando segue o cômodo; valor fixo quando foi alterado manualmente
      const def = lists.rooms.find((x) => x.name === it?.room)?.area ?? 'Interna';
      if (!it || it.area === def) {
        setF(ws, `${c.area}${r}`, `IF(${c.room}${r}="","",IFERROR(VLOOKUP(${c.room}${r},Listas!$A$3:$B$${roomEnd},2,FALSE),"Interna"))`, it ? it.area : '');
      } else plain(ws, `${c.area}${r}`, it.area);
      if (c.sub) plain(ws, `${c.sub}${r}`, it?.subtype ?? null);
      plain(ws, nameCell, it?.name ?? null);
      if (c.plat) plain(ws, `${c.plat}${r}`, it?.platform ?? null);
      plain(ws, `${c.qty}${r}`, it?.qty ?? null);
      plain(ws, `${c.unit}${r}`, it?.unit ?? null, MONEY);
      if (cat === 'obras') {
        plain(ws, `${c.labor}${r}`, it?.labor ?? null, MONEY);
        const has = !!it && (it.unit !== null || (it.labor ?? null) !== null);
        setF(ws, `${c.total}${r}`, `IF(AND(${c.unit}${r}="",${c.labor}${r}=""),"",N(${c.unit}${r}*${c.qty}${r})+N(${c.labor}${r}))`, has ? itemTotal(it!) : '', MONEY);
      } else {
        const has = !!it && it.qty !== null && it.unit !== null;
        setF(ws, `${c.total}${r}`, `IF(OR(${c.qty}${r}="",${c.unit}${r}=""),"",${c.qty}${r}*${c.unit}${r})`, has ? itemTotal(it!) : '', MONEY);
      }
      plain(ws, `${c.status}${r}`, it?.status ?? null);
      plain(ws, `${c.prio}${r}`, it?.priority ?? null);
      plain(ws, `${c.month}${r}`, it?.month ?? null);
      plain(ws, `${c.notes}${r}`, it?.notes ?? null);
      plain(ws, `${c.url}${r}`, it?.url ?? null);
      plain(ws, `${c.paid}${r}`, it?.paid ?? null, MONEY);
      plain(ws, `${c.paidAt}${r}`, it?.paidAt ? dateBR(it.paidAt) : null);
      plain(ws, `${c.inst}${r}`, it && installmentsOf(it) > 1 ? installmentsOf(it) : null);
      plain(ws, `${c.instValue}${r}`, it && installmentsOf(it) > 1 ? it.installmentValue ?? null : null, MONEY);
      ws.getCell(`${c.notes}${r}`).alignment = { wrapText: true, vertical: 'top' };
    }
    const dv = (col: string, formula: string) => {
      for (let r = 5; r <= lastRow; r++) ws.getCell(`${col}${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [formula] };
    };
    dv(c.room, `Listas!$A$3:$A$${roomEnd}`);
    if (c.plat) dv(c.plat, `Listas!$C$3:$C$${ends.plat}`);
    if (cat === 'obras') dv(c.sub!, `Listas!$H$3:$H$${ends.type}`);
    if (cat === 'itens') dv(c.sub!, `Listas!$I$3:$I$${ends.sub}`);
    dv(c.status, cat === 'obras' ? 'Listas!$E$3:$E$6' : 'Listas!$D$3:$D$4');
    dv(c.prio, `Listas!$F$3:$F$${ends.prio}`);
    dv(c.month, 'Listas!$G$3:$G$15');

    // linha de total
    const tr = lastRow + 1;
    const total = items.reduce((s, i) => s + itemTotal(i), 0);
    plain(ws, `A${tr}`, 'TOTAL');
    setF(ws, `${c.name}${tr}`, `COUNTA(${c.name}5:${c.name}${lastRow})&"${spec.countSuffix}"`, `${items.length}${spec.countSuffix}`);
    setF(ws, `${c.qty}${tr}`, `SUM(${c.qty}5:${c.qty}${lastRow})`, items.reduce((s, i) => s + (i.qty ?? 0), 0));
    if (cat === 'obras') {
      setF(ws, `${c.unit}${tr}`, `SUM(${c.unit}5:${c.unit}${lastRow})`, items.reduce((s, i) => s + (i.unit ?? 0), 0), MONEY);
      setF(ws, `${c.labor}${tr}`, `SUM(${c.labor}5:${c.labor}${lastRow})`, items.reduce((s, i) => s + (i.labor ?? 0), 0), MONEY);
    }
    setF(ws, `${c.total}${tr}`, `SUM(${c.total}5:${c.total}${lastRow})`, total, MONEY);
    setF(ws, `${c.paid}${tr}`, `SUM(${c.paid}5:${c.paid}${lastRow})`, items.reduce((s, i) => s + (i.paid ?? 0), 0), MONEY);
    totalRowStyle(ws, tr, ncols);
    ws.getCell(`${c.total}${tr}`).numFmt = MONEY;
    ws.getCell(`${c.paid}${tr}`).numFmt = MONEY;
  }

  /* ───────── Listas ───────── */
  wsList.mergeCells('A1:I1');
  titleRow(wsList, 'A1:I1', `CONFIGURAÇÕES E LISTAS SUSPENSAS — PLANEJAMENTO CASA ${year}`, 12);
  ['Cômodo / Área', 'Tipo de Área', 'Plataforma Smart', 'Status Compra', 'Status Obra', 'Prioridade', `Mês ${year}`, 'Tipo Obra / Serviço', 'Subcategoria Itens'].forEach((h, i) => head(wsList, `${String.fromCharCode(65 + i)}2`, h));
  [24, 14, 26, 16, 16, 14, 14, 26, 24].forEach((w, i) => (wsList.getColumn(i + 1).width = w));
  lists.rooms.forEach((r, i) => { plain(wsList, `A${3 + i}`, r.name); plain(wsList, `B${3 + i}`, r.area); });
  const col = (letter: string, arr: string[]) => arr.forEach((v, i) => plain(wsList, `${letter}${3 + i}`, v));
  col('C', lists.platforms);
  col('D', PURCHASE_STATUSES);
  col('E', WORK_STATUSES);
  col('F', lists.priorities);
  col('G', MONTHS);
  col('H', lists.serviceTypes);
  col('I', lists.subcategories);
  styleRange(wsList, 3, Math.max(25, 2 + lists.rooms.length), 9);

  /* ───────── Cronograma ───────── */
  const R = (cat: Cat, colL: string) => `'${SPECS[cat].sheet}'!$${colL}$5:$${colL}$${last[cat]}`;
  const parceled = input.items.some((i) => installmentsOf(i) > 1);
  wsCron.mergeCells('A1:J1');
  titleRow(wsCron, 'A1:J1', `CRONOGRAMA FINANCEIRO ${year} — FLUXO MENSAL`);
  wsCron.mergeCells('A2:J2');
  wsCron.getCell('A2').value =
    `Consolidado automaticamente das 3 abas. Defina o 'Mês Previsto ${year}' nos seus itens e ajuste o 'Teto Mensal (R$)' abaixo.` +
    (parceled ? ' Itens parcelados entram pelo valor cheio no mês da compra; o app distribui as parcelas.' : '');
  wsCron.getCell('A2').font = { ...FONT, italic: true, color: { argb: 'FF5B6B82' } };
  [`Mês ${year}`, 'Automação (R$)', 'Obras e Pinturas (R$)', 'Itens da Casa (R$)', 'Total do Mês (R$)', 'Já Comprado / Concluído (R$)', 'Falta Pagar (R$)', 'Teto Mensal (R$)', 'Saldo vs. Teto (R$)', `Acumulado ${year} (R$)`].forEach((h, i) => head(wsCron, `${String.fromCharCode(65 + i)}4`, h));
  wsCron.getRow(4).height = 30;
  wsCron.getColumn(1).width = 14;
  for (let i = 2; i <= 10; i++) wsCron.getColumn(i).width = 20;
  const cronLast = 4 + dash.schedule.length + (dash.other.total > 0 ? 1 : 0);
  styleRange(wsCron, 5, cronLast, 10);
  dash.schedule.forEach((m, i) => {
    const r = 5 + i;
    setF(wsCron, `A${r}`, `Listas!G${3 + i}`, m.month);
    setF(wsCron, `B${r}`, `SUMIFS(${R('automacao', 'H')},${R('automacao', 'K')},A${r})`, m.automacao, MONEY);
    setF(wsCron, `C${r}`, `SUMIFS(${R('obras', 'I')},${R('obras', 'L')},A${r})`, m.obras, MONEY);
    setF(wsCron, `D${r}`, `SUMIFS(${R('itens', 'H')},${R('itens', 'K')},A${r})`, m.itens, MONEY);
    setF(wsCron, `E${r}`, `SUM(B${r}:D${r})`, m.total, MONEY);
    setF(
      wsCron, `F${r}`,
      `SUMIFS(${R('automacao', 'H')},${R('automacao', 'K')},A${r},${R('automacao', 'I')},"${DONE_PURCHASE}")+SUMIFS(${R('obras', 'I')},${R('obras', 'L')},A${r},${R('obras', 'J')},"${DONE_WORK}")+SUMIFS(${R('itens', 'H')},${R('itens', 'K')},A${r},${R('itens', 'I')},"${DONE_PURCHASE}")`,
      m.paid, MONEY,
    );
    setF(wsCron, `G${r}`, `E${r}-F${r}`, m.remaining, MONEY);
    plain(wsCron, `H${r}`, m.cap, MONEY);
    wsCron.getCell(`H${r}`).font = { ...FONT, color: { argb: 'FF0000FF' } }; // entrada
    setF(wsCron, `I${r}`, `H${r}-E${r}`, m.balance, MONEY_NEG);
    setF(wsCron, `J${r}`, `SUM($E$5:E${r})`, m.accumulated, MONEY);
  });
  const S = dash.schedule;
  const sumAll = (L: string) => `SUM(${L}5:${L}${cronLast})`;
  // itens com mês de outro ano (ou texto livre) entram numa linha própria, para o total fechar
  if (dash.other.total > 0) {
    const r = 4 + S.length + 1;
    const COL: Record<Cat, { letter: string; sheetCol: string }> = {
      automacao: { letter: 'B', sheetCol: 'H' },
      obras: { letter: 'C', sheetCol: 'I' },
      itens: { letter: 'D', sheetCol: 'H' },
    };
    const paidAll = `SUMIFS(${R('automacao', 'H')},${R('automacao', 'I')},"${DONE_PURCHASE}")+SUMIFS(${R('obras', 'I')},${R('obras', 'J')},"${DONE_WORK}")+SUMIFS(${R('itens', 'H')},${R('itens', 'I')},"${DONE_PURCHASE}")`;
    plain(wsCron, `A${r}`, 'Outros meses');
    wsCron.getCell(`A${r}`).note = 'Itens cujo mês previsto está fora deste ano (ou sem mês válido).';
    for (const cat of ['automacao', 'obras', 'itens'] as Cat[]) {
      const { letter, sheetCol } = COL[cat];
      const rest = input.items.filter((i) => i.cat === cat).reduce((s, i) => s + itemTotal(i), 0) - S.reduce((s, m) => s + m[cat], 0);
      setF(wsCron, `${letter}${r}`, `SUM(${R(cat, sheetCol)})-SUM(${letter}5:${letter}${r - 1})`, rest, MONEY);
    }
    setF(wsCron, `E${r}`, `SUM(B${r}:D${r})`, dash.other.total, MONEY);
    setF(wsCron, `F${r}`, `${paidAll}-SUM(F5:F${r - 1})`, dash.total.done - S.reduce((s, m) => s + m.paid, 0), MONEY);
    setF(wsCron, `G${r}`, `E${r}-F${r}`, dash.other.total - (dash.total.done - S.reduce((s, m) => s + m.paid, 0)), MONEY);
    plain(wsCron, `H${r}`, 0, MONEY);
    setF(wsCron, `I${r}`, `H${r}-E${r}`, -dash.other.total, MONEY);
    setF(wsCron, `J${r}`, `SUM($E$5:E${r})`, S.reduce((s, m) => s + m.total, 0) + dash.other.total, MONEY);
  }
  const tot = cronLast + 1;
  plain(wsCron, `A${tot}`, `TOTAL ${year}`);
  const sumCol = (L: string, v: number) => setF(wsCron, `${L}${tot}`, sumAll(L), v, MONEY);
  const extra = dash.other.total;
  sumCol('B', S.reduce((s, m) => s + m.automacao, 0));
  sumCol('C', S.reduce((s, m) => s + m.obras, 0));
  sumCol('D', S.reduce((s, m) => s + m.itens, 0));
  sumCol('E', S.reduce((s, m) => s + m.total, 0) + extra);
  sumCol('F', dash.total.done);
  sumCol('G', S.reduce((s, m) => s + m.total, 0) + extra - dash.total.done);
  sumCol('H', S.reduce((s, m) => s + m.cap, 0));
  sumCol('I', S.reduce((s, m) => s + m.balance, 0) - extra);
  setF(wsCron, `J${tot}`, `E${tot}`, S.reduce((s, m) => s + m.total, 0) + extra, MONEY);
  totalRowStyle(wsCron, tot, 10);
  for (const L of 'BCDEFGHIJ') wsCron.getCell(`${L}${tot}`).numFmt = MONEY;

  /* ───────── Dashboard ───────── */
  const ws = wsDash;
  ws.getColumn(1).width = 2;
  [26, 11, 16, 16, 16, 12, 3, 14, 16, 16, 16, 22, 16].forEach((w, i) => (ws.getColumn(i + 2).width = w));
  titleRow(ws, 'B2:M2', `DASHBOARD DE PLANEJAMENTO DA CASA — ${year}`, 16);
  ws.mergeCells('B3:M3');
  ws.getCell('B3').value = `Visão consolidada de Automação, Obras & Pinturas e Itens para a Casa por categoria, cômodo, área externa e mês de ${year}.`;
  ws.getCell('B3').font = { ...FONT, italic: true, color: { argb: 'FF5B6B82' } };
  const t = dash.total;
  const kpi = (range: string, label: string, valAddr: string, formula: string, value: number, fmt: string, subRange: string, subF: string, subV: string) => {
    ws.mergeCells(range);
    head(ws, range.split(':')[0], label);
    const [a, b] = valAddr.split(':');
    ws.mergeCells(`${a}:${b}`);
    setF(ws, a, formula, value, fmt);
    ws.getCell(a).font = { name: 'Arial', size: 18, bold: true, color: { argb: NAVY } };
    ws.getCell(a).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(a).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    ws.mergeCells(subRange);
    setF(ws, subRange.split(':')[0], subF, subV);
    ws.getCell(subRange.split(':')[0]).font = { ...FONT, italic: true, color: { argb: 'FF5B6B82' } };
    ws.getCell(subRange.split(':')[0]).alignment = { horizontal: 'center' };
  };
  kpi('B5:D5', `ORÇAMENTO TOTAL ${year}`, 'B6:D6', 'F15', t.total, MONEY, 'B7:D7', 'C15&" itens / serviços no plano"', `${t.count} itens / serviços no plano`);
  kpi('E5:G5', 'JÁ REALIZADO / COMPRADO', 'E6:G6', 'D15', t.done, MONEY, 'E7:G7', '"Já investido até agora"', 'Já investido até agora');
  kpi('H5:J5', 'FALTA INVESTIR', 'H6:J6', 'E15', t.pending, MONEY, 'H7:J7', `"Saldo pendente para ${year}"`, `Saldo pendente para ${year}`);
  kpi('K5:M5', '% CONCLUÍDO DO PLANO', 'K6:M6', 'G15', t.pct, '0%', 'K7:M7', '"Progresso financeiro geral"', 'Progresso financeiro geral');
  ws.getRow(6).height = 32;

  ws.mergeCells('B9:G9'); titleRow(ws, 'B9:G9', `RESUMO POR FRENTE DO PROJETO (${year})`, 11);
  ws.mergeCells('I9:M9'); titleRow(ws, 'I9:M9', 'INTERNA VS. ÁREA EXTERNA (TODAS AS FRENTES)', 11);
  ['Frente / Categoria', 'Qtd Itens', 'Realizado (R$)', 'Falta (R$)', 'Total (R$)', '% Concluído'].forEach((h, i) => head(ws, `${String.fromCharCode(66 + i)}10`, h));
  ['Área', 'Realizado (R$)', 'Falta (R$)', 'Total (R$)', '% do Plano'].forEach((h, i) => head(ws, `${String.fromCharCode(73 + i)}10`, h));
  styleRange(ws, 11, 15, 7, false, 2);
  const [fa, fo, fp, fi] = dash.fronts;
  const A = (colL: string) => R('automacao', colL);
  const O = (colL: string) => R('obras', colL);
  const I = (colL: string) => R('itens', colL);
  const frontRows: [string, string, string, string, typeof fa][] = [
    ['B11', `COUNTA('Automação'!D5:D${last.automacao})`, `SUMIFS(${A('H')},${A('I')},"${DONE_PURCHASE}")`, `SUMIFS(${A('H')},${A('I')},"${PENDING_PURCHASE}")`, fa],
    ['B12', `COUNTIFS(${O('D')},"<>${PAINT_TYPE}",${O('E')},"<>")`, `SUMIFS(${O('I')},${O('D')},"<>${PAINT_TYPE}",${O('J')},"${DONE_WORK}")`, `SUMIFS(${O('I')},${O('D')},"<>${PAINT_TYPE}",${O('J')},"<>${DONE_WORK}")`, fo],
    ['B13', `COUNTIFS(${O('D')},"${PAINT_TYPE}")`, `SUMIFS(${O('I')},${O('D')},"${PAINT_TYPE}",${O('J')},"${DONE_WORK}")`, `SUMIFS(${O('I')},${O('D')},"${PAINT_TYPE}",${O('J')},"<>${DONE_WORK}")`, fp],
    ['B14', `COUNTA('Itens para a Casa'!E5:E${last.itens})`, `SUMIFS(${I('H')},${I('I')},"${DONE_PURCHASE}")`, `SUMIFS(${I('H')},${I('I')},"${PENDING_PURCHASE}")`, fi],
  ];
  frontRows.forEach(([, fC, fD, fE, row], k) => {
    const r = 11 + k;
    plain(ws, `B${r}`, row.label);
    setF(ws, `C${r}`, fC, row.count);
    setF(ws, `D${r}`, fD, row.done, MONEY);
    setF(ws, `E${r}`, fE, row.pending, MONEY);
    setF(ws, `F${r}`, `D${r}+E${r}`, row.total, MONEY);
    setF(ws, `G${r}`, `IFERROR(D${r}/F${r},0)`, row.pct, '0%');
  });
  plain(ws, 'B15', `TOTAL GERAL ${year}`);
  setF(ws, 'C15', 'SUM(C11:C14)', t.count);
  setF(ws, 'D15', 'SUM(D11:D14)', t.done, MONEY);
  setF(ws, 'E15', 'SUM(E11:E14)', t.pending, MONEY);
  setF(ws, 'F15', 'SUM(F11:F14)', t.total, MONEY);
  setF(ws, 'G15', 'IFERROR(D15/F15,0)', t.pct, '0%');
  totalRowStyle(ws, 15, 7, 2);
  for (const L of 'DEF') ws.getCell(`${L}15`).numFmt = MONEY;
  ws.getCell('G15').numFmt = '0%';

  const roomRealized = (r: number) =>
    `SUMIFS(${A('H')},${A('B')},B${r},${A('I')},"${DONE_PURCHASE}")+SUMIFS(${O('I')},${O('B')},B${r},${O('J')},"${DONE_WORK}")+SUMIFS(${I('H')},${I('B')},B${r},${I('I')},"${DONE_PURCHASE}")`;
  const areaRealized = (r: number) =>
    `SUMIFS(${A('H')},${A('C')},I${r},${A('I')},"${DONE_PURCHASE}")+SUMIFS(${O('I')},${O('C')},I${r},${O('J')},"${DONE_WORK}")+SUMIFS(${I('H')},${I('C')},I${r},${I('I')},"${DONE_PURCHASE}")`;
  const areaPending = (r: number) =>
    `SUMIFS(${A('H')},${A('C')},I${r},${A('I')},"${PENDING_PURCHASE}")+SUMIFS(${O('I')},${O('C')},I${r},${O('J')},"<>${DONE_WORK}")+SUMIFS(${I('H')},${I('C')},I${r},${I('I')},"${PENDING_PURCHASE}")`;
  styleRange(ws, 11, 13, 13, false, 9);
  dash.areas.forEach((a, k) => {
    const r = 11 + k;
    plain(ws, `I${r}`, a.area);
    setF(ws, `J${r}`, areaRealized(r), a.done, MONEY);
    setF(ws, `K${r}`, areaPending(r), a.pending, MONEY);
    setF(ws, `L${r}`, `J${r}+K${r}`, a.total, MONEY);
    setF(ws, `M${r}`, `IFERROR(L${r}/$F$15,0)`, a.share, '0%');
  });
  plain(ws, 'I13', 'TOTAL');
  setF(ws, 'J13', 'SUM(J11:J12)', dash.areas[0].done + dash.areas[1].done, MONEY);
  setF(ws, 'K13', 'SUM(K11:K12)', dash.areas[0].pending + dash.areas[1].pending, MONEY);
  setF(ws, 'L13', 'SUM(L11:L12)', dash.areas[0].total + dash.areas[1].total, MONEY);
  setF(ws, 'M13', 'SUM(M11:M12)', dash.areas[0].share + dash.areas[1].share, '0%');
  for (let c = 9; c <= 13; c++) {
    const cell = ws.getCell(13, c);
    cell.font = { ...FONT, bold: true, color: { argb: NAVY } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
  }

  ws.mergeCells('B17:J17'); titleRow(ws, 'B17:J17', 'INVESTIMENTO CONSOLIDADO POR CÔMODO E ÁREA EXTERNA', 11);
  ws.mergeCells('L17:M17'); titleRow(ws, 'L17:M17', 'AUTOMAÇÃO POR PLATAFORMA', 11);
  ['Cômodo / Área', 'Área', 'Automação', 'Obras/Pintura', 'Itens Casa', 'Total Cômodo', 'Realizado', 'Falta', '% Concl.'].forEach((h, i) => head(ws, `${String.fromCharCode(66 + i)}18`, h));
  head(ws, 'L18', 'Plataforma'); head(ws, 'M18', 'Total (R$)');
  const nRooms = lists.rooms.length;
  const rows = dash.rooms.filter((r) => lists.rooms.some((x) => x.name === r.room));
  styleRange(ws, 19, 19 + nRooms, 10, false, 2);
  rows.forEach((rm, k) => {
    const r = 19 + k;
    setF(ws, `B${r}`, `Listas!A${3 + k}`, rm.room);
    setF(ws, `C${r}`, `Listas!B${3 + k}`, rm.area);
    setF(ws, `D${r}`, `SUMIFS(${A('H')},${A('B')},B${r})`, rm.automacao, MONEY);
    setF(ws, `E${r}`, `SUMIFS(${O('I')},${O('B')},B${r})`, rm.obras, MONEY);
    setF(ws, `F${r}`, `SUMIFS(${I('H')},${I('B')},B${r})`, rm.itens, MONEY);
    setF(ws, `G${r}`, `SUM(D${r}:F${r})`, rm.total, MONEY);
    setF(ws, `H${r}`, roomRealized(r), rm.done, MONEY);
    setF(ws, `I${r}`, `G${r}-H${r}`, rm.pending, MONEY);
    setF(ws, `J${r}`, `IFERROR(H${r}/G${r},0)`, rm.pct, '0%');
  });
  const tr = 19 + nRooms;
  plain(ws, `B${tr}`, 'TOTAL POR CÔMODO');
  plain(ws, `C${tr}`, '-');
  const roomSum = (L: string, f: (x: (typeof rows)[number]) => number) => setF(ws, `${L}${tr}`, `SUM(${L}19:${L}${tr - 1})`, rows.reduce((s, x) => s + f(x), 0), MONEY);
  roomSum('D', (x) => x.automacao); roomSum('E', (x) => x.obras); roomSum('F', (x) => x.itens);
  roomSum('G', (x) => x.total); roomSum('H', (x) => x.done); roomSum('I', (x) => x.pending);
  const gTot = rows.reduce((s, x) => s + x.total, 0);
  setF(ws, `J${tr}`, `IFERROR(H${tr}/G${tr},0)`, gTot > 0 ? rows.reduce((s, x) => s + x.done, 0) / gTot : 0, '0%');
  totalRowStyle(ws, tr, 10, 2);
  for (const L of 'DEFGHI') ws.getCell(`${L}${tr}`).numFmt = MONEY;
  ws.getCell(`J${tr}`).numFmt = '0%';

  const nPlat = lists.platforms.length;
  const platStart = 19;
  dash.platforms.slice(0, nPlat).forEach((p, k) => {
    const r = platStart + k;
    setF(ws, `L${r}`, `Listas!C${3 + k}`, p.name);
    setF(ws, `M${r}`, `SUMIFS(${A('H')},${A('E')},L${r})`, p.total, MONEY);
    ws.getCell(`L${r}`).border = border; ws.getCell(`M${r}`).border = border;
    ws.getCell(`L${r}`).font = FONT; ws.getCell(`M${r}`).font = FONT;
  });
  const pr = platStart + nPlat;
  plain(ws, `L${pr}`, 'TOTAL');
  setF(ws, `M${pr}`, `SUM(M${platStart}:M${pr - 1})`, dash.platforms.slice(0, nPlat).reduce((s, p) => s + p.total, 0), MONEY);
  for (const L of 'LM') {
    const cell = ws.getCell(`${L}${pr}`);
    cell.font = { ...FONT, bold: true, color: { argb: NAVY } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
    cell.border = border;
  }

  const buf = await wb.xlsx.writeBuffer();
  return buf as ArrayBuffer;
}
