import type ExcelJS from 'exceljs';
import type { Area, Cat, Caps, Item, Lists } from './types';
import { DEFAULT_YEAR, defaultStatus, labelOfIndex, monthIndex, monthLabel, monthsWithNo, NO_MONTH, yearOfMonth } from './constants';
import { isoDate, norm, parseMoney, uid } from './format';

export type ParsedItem = Omit<Item, 'id' | 'createdAt' | 'updatedAt' | 'photoId'>;

export interface ParsedWorkbook {
  items: ParsedItem[];
  lists: Partial<Lists> | null;
  caps: Caps | null;
  /** abas reconhecidas, para exibir na pré-visualização */
  sheets: { name: string; rows: number }[];
  /** categorias cuja aba tem coluna "Link" (só então o link é sobrescrito) */
  urlCols: Cat[];
  /** ano detectado no arquivo (meses dos itens / aba de cronograma) */
  year: number | null;
  warnings: string[];
}

type Field = 'room' | 'area' | 'name' | 'platform' | 'subtype' | 'qty' | 'unit' | 'labor' | 'status' | 'priority' | 'month' | 'notes' | 'url' | 'paid' | 'paidAt' | 'installments' | 'installmentValue';

const COMMON: Partial<Record<Field, string[]>> = {
  room: ['comodo'],
  area: ['tipo de area'],
  qty: ['qtd', 'quantidade'],
  priority: ['prioridade'],
  month: ['mes previsto'],
  url: ['link'],
  paid: ['valor pago'],
  paidAt: ['data da compra'],
  installments: ['parcelas'],
  installmentValue: ['valor da parcela'],
};
const COLS: Record<Cat, Partial<Record<Field, string[]>>> = {
  automacao: { ...COMMON, name: ['dispositivo'], platform: ['plataforma'], unit: ['valor unit'], status: ['status'], notes: ['loja', 'observ'] },
  obras: { ...COMMON, subtype: ['tipo de servico'], name: ['descricao'], unit: ['material'], labor: ['mao de obra'], status: ['status'], notes: ['profissional', 'observ'] },
  itens: { ...COMMON, subtype: ['subcategoria'], name: ['item'], unit: ['valor unit'], status: ['status'], notes: ['loja', 'observ'] },
};
const SHEET_NAMES: Record<Cat, string[]> = {
  automacao: ['automacao'],
  obras: ['obras e pinturas', 'obras'],
  itens: ['itens para a casa', 'itens'],
};

/* ───────── leitura de células ───────── */
type CellVal = ExcelJS.CellValue | undefined;

function safeArith(expr: string): number | null {
  if (!/^[0-9+\-*/().,\s]+$/.test(expr)) return null;
  try {
    const v = Function(`"use strict"; return (${expr.replace(/,/g, '.')});`)() as unknown;
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export function cellValue(v: CellVal): string | number | Date | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' || typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    const o = v as unknown as Record<string, unknown>;
    if ('formula' in o || 'sharedFormula' in o) {
      const r = o.result as CellVal;
      if (r !== undefined && r !== null && !(typeof r === 'object' && 'error' in (r as object))) return cellValue(r);
      const f = typeof o.formula === 'string' ? o.formula : '';
      const n = f ? safeArith(f) : null; // fórmula só aritmética sem valor em cache (ex.: =7+2+1)
      return n;
    }
    if ('richText' in o) return (o.richText as { text: string }[]).map((t) => t.text).join('');
    if ('text' in o && typeof o.text === 'string') return o.text; // hyperlink
    if ('text' in o && o.text && typeof o.text === 'object') return cellValue(o.text as CellVal);
    if ('error' in o) return null;
  }
  return null;
}

const str = (v: string | number | Date | null): string => {
  if (v === null) return '';
  if (v instanceof Date) return v.toISOString();
  return String(v).trim();
};
const numOrNull = (v: string | number | Date | null): number | null => {
  if (v === null || v instanceof Date) return null;
  return parseMoney(v);
};

function monthOf(v: string | number | Date | null): string {
  if (v === null) return NO_MONTH;
  if (v instanceof Date) return monthLabel(v.getUTCFullYear(), v.getUTCMonth()); // Excel converte "Jan/27" em data
  const s = String(v).trim();
  if (!s) return NO_MONTH;
  const i = monthIndex(s);
  return i === null ? s : labelOfIndex(i);
}

function findSheet(wb: ExcelJS.Workbook, names: string[]): ExcelJS.Worksheet | undefined {
  return wb.worksheets.find((w) => names.includes(norm(w.name)));
}
/** Aba cujo nome começa com o prefixo (aceita "Cronograma 2028", "Dashboard 2031"…). */
function findSheetStarting(wb: ExcelJS.Workbook, prefix: string): ExcelJS.Worksheet | undefined {
  return wb.worksheets.find((w) => norm(w.name).startsWith(prefix));
}
const yearInText = (s: string): number | null => {
  const m = /(20\d{2})/.exec(s);
  return m ? Number(m[1]) : null;
};

function findHeaderRow(ws: ExcelJS.Worksheet, test: (cells: string[]) => boolean): { row: number; cells: string[] } | null {
  for (let r = 1; r <= Math.min(15, ws.rowCount); r++) {
    const cells: string[] = [];
    ws.getRow(r).eachCell({ includeEmpty: true }, (c, col) => {
      cells[col] = norm(str(cellValue(c.value)));
    });
    if (test(cells)) return { row: r, cells };
  }
  return null;
}

/* ───────── abas de itens ───────── */
function parseItemSheet(ws: ExcelJS.Worksheet, cat: Cat, roomArea: Map<string, Area>, warnings: string[]): { items: ParsedItem[]; hasUrl: boolean } {
  const head = findHeaderRow(ws, (c) => c.includes('id') && c.some((x) => x?.includes('comodo')));
  if (!head) {
    warnings.push(`Aba "${ws.name}": cabeçalho não encontrado — aba ignorada.`);
    return { items: [], hasUrl: false };
  }
  const map: Partial<Record<Field, number>> = {};
  for (const [field, tokens] of Object.entries(COLS[cat]) as [Field, string[]][]) {
    const idx = head.cells.findIndex((h) => !!h && tokens.some((t) => h.includes(t)));
    if (idx > 0) map[field] = idx;
  }
  if (!map.name) {
    warnings.push(`Aba "${ws.name}": coluna do nome do item não encontrada — aba ignorada.`);
    return { items: [], hasUrl: false };
  }
  const items: ParsedItem[] = [];
  for (let r = head.row + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const get = (f: Field) => (map[f] ? cellValue(row.getCell(map[f]!).value) : null);
    if (norm(str(cellValue(row.getCell(1).value))) === 'total') break;
    const name = str(get('name'));
    if (!name) continue;
    const room = str(get('room'));
    const areaRaw = str(get('area'));
    const area: Area = areaRaw === 'Externa' || areaRaw === 'Interna' ? areaRaw : (roomArea.get(room) ?? 'Interna');
    const it: ParsedItem = {
      cat,
      order: items.length + 1,
      room,
      area,
      name,
      qty: numOrNull(get('qty')),
      unit: numOrNull(get('unit')),
      status: str(get('status')) || defaultStatus(cat),
      priority: str(get('priority')),
      month: monthOf(get('month')),
      notes: str(get('notes')),
    };
    if (cat === 'automacao') it.platform = str(get('platform'));
    if (cat !== 'automacao') it.subtype = str(get('subtype'));
    if (cat === 'obras') it.labor = numOrNull(get('labor'));
    const url = str(get('url'));
    if (url) it.url = url;
    // colunas do app: só mexem no item quando existem na planilha
    if (map.paid) it.paid = numOrNull(get('paid'));
    if (map.paidAt) {
      const raw = map.paidAt ? cellValue(row.getCell(map.paidAt).value) : null;
      it.paidAt = isoDate(raw instanceof Date ? raw : str(raw)) || undefined;
    }
    if (map.installments) {
      const n = numOrNull(get('installments'));
      it.installments = n && n > 1 ? Math.round(n) : null;
      if (map.installmentValue) it.installmentValue = it.installments ? numOrNull(get('installmentValue')) : null;
    }
    items.push(it);
  }
  return { items, hasUrl: !!map.url };
}

/* ───────── Listas / Cronograma ───────── */
function parseLists(ws: ExcelJS.Worksheet): Partial<Lists> | null {
  const head = findHeaderRow(ws, (c) => c.some((x) => x?.includes('comodo')) && c.some((x) => x?.includes('plataforma')));
  if (!head) return null;
  const idx = (tok: string) => head.cells.findIndex((h) => !!h && h.includes(tok));
  const colVals = (c: number): string[] => {
    const out: string[] = [];
    if (c <= 0) return out;
    for (let r = head.row + 1; r <= ws.rowCount; r++) {
      const v = str(cellValue(ws.getRow(r).getCell(c).value));
      if (v && !out.includes(v)) out.push(v);
    }
    return out;
  };
  const roomsC = idx('comodo');
  const areaC = idx('tipo de area');
  const rooms: Lists['rooms'] = [];
  for (let r = head.row + 1; r <= ws.rowCount; r++) {
    const name = str(cellValue(ws.getRow(r).getCell(roomsC).value));
    if (!name || rooms.some((x) => x.name === name)) continue;
    const a = areaC > 0 ? str(cellValue(ws.getRow(r).getCell(areaC).value)) : '';
    rooms.push({ name, area: a === 'Externa' ? 'Externa' : 'Interna' });
  }
  return {
    rooms,
    platforms: colVals(idx('plataforma')),
    priorities: colVals(idx('prioridade')),
    serviceTypes: colVals(idx('tipo obra')),
    subcategories: colVals(idx('subcategoria')),
  };
}

/** Cabeçalho do cronograma: coluna "Mês …" e coluna "Teto …" em colunas diferentes. */
const isCronHeader = (c: string[]): boolean => {
  const mes = c.findIndex((h) => !!h && /^mes\b/.test(h));
  const teto = c.findIndex((h) => !!h && h.includes('teto'));
  return mes > 0 && teto > 0 && mes !== teto;
};

/** Ano do cronograma: primeiro rótulo de mês reconhecível na coluna A, senão o nome da aba. */
function yearOfSchedule(ws: ExcelJS.Worksheet): number | null {
  const head = findHeaderRow(ws, isCronHeader);
  if (head) {
    for (let r = head.row + 1; r <= Math.min(head.row + 16, ws.rowCount); r++) {
      const y = yearOfMonth(str(cellValue(ws.getRow(r).getCell(1).value)));
      if (y !== null) return y;
    }
  }
  return yearInText(ws.name);
}

function parseCaps(ws: ExcelJS.Worksheet, year: number): Caps | null {
  const head = findHeaderRow(ws, isCronHeader);
  if (!head) return null;
  const capCol = head.cells.findIndex((h) => !!h && h.includes('teto'));
  if (capCol <= 0) return null;
  const labels = monthsWithNo(year);
  const caps: Caps = {};
  let i = 0;
  for (let r = head.row + 1; r <= ws.rowCount && i < labels.length; r++) {
    const row = ws.getRow(r);
    const raw = str(cellValue(row.getCell(1).value));
    const label = norm(raw);
    if (label.startsWith('total') || label.startsWith('outros')) break;
    // a coluna A é fórmula (=Listas!G3): sem valor em cache, usa a posição da linha
    const month = labels.find((m) => norm(m) === label) ?? (monthIndex(raw) !== null ? labelOfIndex(monthIndex(raw)!) : labels[i]);
    caps[month] = numOrNull(cellValue(row.getCell(capCol).value)) ?? 0;
    i++;
  }
  return Object.keys(caps).length ? caps : null;
}

/* ───────── API ───────── */
export async function parseWorkbook(data: ArrayBuffer | Uint8Array): Promise<ParsedWorkbook> {
  const ExcelJSMod = (await import('exceljs')).default;
  const wb = new ExcelJSMod.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);

  const warnings: string[] = [];
  const sheets: ParsedWorkbook['sheets'] = [];
  const lws = findSheet(wb, ['listas']);
  const lists = lws ? parseLists(lws) : null;
  if (lws) sheets.push({ name: lws.name, rows: lists?.rooms?.length ?? 0 });
  const roomArea = new Map((lists?.rooms ?? []).map((r) => [r.name, r.area] as const));

  const items: ParsedItem[] = [];
  const urlCols: Cat[] = [];
  for (const cat of ['automacao', 'obras', 'itens'] as Cat[]) {
    const ws = findSheet(wb, SHEET_NAMES[cat]);
    if (!ws) continue;
    const r = parseItemSheet(ws, cat, roomArea, warnings);
    sheets.push({ name: ws.name, rows: r.items.length });
    items.push(...r.items);
    if (r.hasUrl) urlCols.push(cat);
  }
  const cws = findSheetStarting(wb, 'cronograma');

  // ano do arquivo: o nome das abas manda (é explícito), depois o cronograma, depois os meses dos itens
  let year: number | null = yearInText(cws?.name ?? '') ?? yearInText(findSheetStarting(wb, 'dashboard')?.name ?? '');
  if (year === null && cws) year = yearOfSchedule(cws);
  if (year === null) {
    const count = new Map<number, number>();
    for (const it of items) {
      const y = yearOfMonth(it.month);
      if (y !== null) count.set(y, (count.get(y) ?? 0) + 1);
    }
    if (count.size) year = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  }

  const caps = cws ? parseCaps(cws, year ?? DEFAULT_YEAR) : null;
  if (cws) sheets.push({ name: cws.name, rows: caps ? Object.keys(caps).length : 0 });

  if (!items.length && !lists && !caps) {
    throw new Error('Não encontrei as abas do PlanejaDu/Planejamento Casa (Automação, Obras e Pinturas, Itens para a Casa, Listas, Cronograma).');
  }
  return { items, lists, caps, sheets, urlCols, year, warnings };
}

/* ───────── plano de importação (mesclar / substituir) ───────── */
export type ImportMode = 'merge' | 'replace';

export interface ImportPlan {
  mode: ImportMode;
  add: Item[];
  update: { before: Item; after: Item; changes: string[] }[];
  same: number;
  remove: Item[];
  lists: Lists;
  caps: Caps;
  listAdds: string[];
  capChanges: number;
  /** ano do arquivo, quando diferente do ano ativo do app */
  year: number | null;
  warnings: string[];
  sheets: ParsedWorkbook['sheets'];
}

const FIELD_LABEL: Record<string, string> = {
  room: 'cômodo', area: 'área', name: 'nome', platform: 'plataforma', subtype: 'tipo', qty: 'qtd', unit: 'valor',
  labor: 'mão de obra', status: 'status', priority: 'prioridade', month: 'mês', notes: 'observações', url: 'link',
  paid: 'valor pago', paidAt: 'data da compra', installments: 'parcelas', installmentValue: 'valor da parcela',
};
const keyOf = (i: { cat: string; room: string; name: string }) => `${i.cat}|${norm(i.room)}|${norm(i.name)}`;

export function planImport(
  parsed: ParsedWorkbook,
  current: { items: Item[]; lists: Lists; caps: Caps },
  mode: ImportMode,
): ImportPlan {
  const now = Date.now();
  const queues = new Map<string, Item[]>();
  for (const it of [...current.items].sort((a, b) => a.order - b.order)) {
    const k = keyOf(it);
    (queues.get(k) ?? queues.set(k, []).get(k)!).push(it);
  }
  const maxOrder: Record<string, number> = {};
  for (const it of current.items) maxOrder[it.cat] = Math.max(maxOrder[it.cat] ?? 0, it.order);

  const add: Item[] = [];
  const update: ImportPlan['update'] = [];
  const matched = new Set<string>();
  let same = 0;

  for (const p of parsed.items) {
    const hit = queues.get(keyOf(p))?.shift();
    if (!hit) {
      maxOrder[p.cat] = (maxOrder[p.cat] ?? 0) + 1;
      add.push({ ...p, order: mode === 'replace' ? p.order : maxOrder[p.cat], id: uid(), photoId: null, createdAt: now, updatedAt: now });
      continue;
    }
    matched.add(hit.id);
    const after: Item = { ...hit, ...p, id: hit.id, photoId: hit.photoId, createdAt: hit.createdAt, updatedAt: now };
    after.order = mode === 'replace' ? p.order : hit.order;
    if (!parsed.urlCols.includes(p.cat) || !p.url) after.url = hit.url;
    if (p.cat !== 'obras') after.labor = hit.labor;
    const changes: string[] = [];
    for (const f of ['room', 'area', 'name', 'platform', 'subtype', 'qty', 'unit', 'labor', 'status', 'priority', 'month', 'notes', 'url', 'paid', 'paidAt', 'installments', 'installmentValue'] as const) {
      const a = (hit[f] ?? '') as unknown;
      const b = (after[f] ?? '') as unknown;
      if (a !== b) changes.push(FIELD_LABEL[f]);
    }
    if (after.order !== hit.order && mode === 'replace') changes.push('ordem');
    if (changes.length) update.push({ before: hit, after, changes });
    else same++;
  }

  const remove = mode === 'replace' ? current.items.filter((i) => !matched.has(i.id)) : [];

  // listas
  const lists: Lists = structuredClone(current.lists);
  const listAdds: string[] = [];
  const fl = parsed.lists;
  const addTo = (kind: keyof Lists, names: string[]) => {
    if (kind === 'rooms') return;
    for (const n of names) if (n && !lists[kind].includes(n)) { lists[kind].push(n); listAdds.push(n); }
  };
  if (fl) {
    if (mode === 'replace') {
      if (fl.rooms?.length) lists.rooms = fl.rooms;
      for (const k of ['platforms', 'priorities', 'serviceTypes', 'subcategories'] as const) if (fl[k]?.length) lists[k] = [...fl[k]!];
    } else {
      for (const r of fl.rooms ?? []) if (!lists.rooms.some((x) => x.name === r.name)) { lists.rooms.push(r); listAdds.push(r.name); }
      for (const k of ['platforms', 'priorities', 'serviceTypes', 'subcategories'] as const) addTo(k, fl[k] ?? []);
    }
  }
  // valores usados pelos itens que ainda não existem nas listas
  const finalItems = [...current.items.filter((i) => !remove.some((r) => r.id === i.id)).map((i) => update.find((u) => u.before.id === i.id)?.after ?? i), ...add];
  for (const it of finalItems) {
    if (it.room && !lists.rooms.some((r) => r.name === it.room)) { lists.rooms.push({ name: it.room, area: it.area }); listAdds.push(it.room); }
    if (it.cat === 'automacao' && it.platform && !lists.platforms.includes(it.platform)) { lists.platforms.push(it.platform); listAdds.push(it.platform); }
    if (it.cat === 'obras' && it.subtype && !lists.serviceTypes.includes(it.subtype)) { lists.serviceTypes.push(it.subtype); listAdds.push(it.subtype); }
    if (it.cat === 'itens' && it.subtype && !lists.subcategories.includes(it.subtype)) { lists.subcategories.push(it.subtype); listAdds.push(it.subtype); }
    if (it.priority && !lists.priorities.includes(it.priority)) { lists.priorities.push(it.priority); listAdds.push(it.priority); }
  }

  // tetos
  const caps: Caps = { ...current.caps };
  let capChanges = 0;
  for (const [m, v] of Object.entries(parsed.caps ?? {})) {
    if ((caps[m] ?? 0) !== v) capChanges++;
    caps[m] = v;
  }

  return { mode, add, update, same, remove, lists, caps, listAdds: [...new Set(listAdds)], capChanges, year: parsed.year, warnings: parsed.warnings, sheets: parsed.sheets };
}
