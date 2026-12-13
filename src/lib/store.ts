import { db, DEFAULT_SETTINGS, getCaps, getLists, getMeta, getSettings, setMeta } from './db';
import type { Attachment, BackupFile, Caps, HistoryPoint, Item, Lists, RoomDef, Settings, Area } from './types';
import { IS_DEMO, seedCaps, seedItems, seedLists } from '../data/seed';
import { clampYear, DEFAULT_YEAR, DONE_PURCHASE, DONE_WORK, monthsOf, monthsWithNo, PENDING_PURCHASE } from './constants';
import { uid } from './format';

/* ───────────── notificação de mudanças locais (backup automático) ───────────── */
const listeners = new Set<() => void>();
export function onLocalChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export async function touchExternal(): Promise<void> {
  await touch();
}
async function touch(): Promise<void> {
  await setMeta('lastChange', Date.now());
  listeners.forEach((fn) => fn());
}

/* ───────────── inicialização ───────────── */
export async function initDb(): Promise<void> {
  if (!(await getMeta<boolean>('initialized'))) {
    await db.transaction('rw', db.items, db.meta, async () => {
      await db.items.bulkAdd(seedItems());
      await setMeta('lists', seedLists());
      await setMeta('caps', seedCaps());
      await setMeta('settings', DEFAULT_SETTINGS);
      if (IS_DEMO) await setMeta('history', demoHistory());
      await setMeta('initialized', true);
    });
  }
  await migrateAttachments();
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignora */
  }
}

/** Histórico fictício (só no build de demonstração) para ilustrar o gráfico de evolução. */
function demoHistory(): HistoryPoint[] {
  const hoje = new Date();
  const planned = 28631.1;
  return [0, 1, 2, 3, 4].map((k) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - (4 - k), 1);
    const spent = [420, 1170, 1749, 2818, 3397][k];
    return {
      ym: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      planned, spent, pending: Math.round((planned - spent) * 100) / 100, count: 24, at: d.getTime(),
    };
  });
}

/* ───────────── itens ───────────── */
export async function nextOrder(cat: Item['cat']): Promise<number> {
  const rows = await db.items.where('cat').equals(cat).toArray();
  return rows.reduce((m, r) => Math.max(m, r.order), 0) + 1;
}

export async function saveItem(item: Item): Promise<void> {
  const prev = await db.items.get(item.id);
  const next: Item = { ...item, updatedAt: Date.now() };
  if (!prev) next.order = await nextOrder(item.cat);
  await db.items.put(next);
  const keep = new Set((next.attachments ?? []).map((a) => a.id));
  const drop = (prev?.attachments ?? []).map((a) => a.id).filter((id) => !keep.has(id));
  if (prev?.photoId && prev.photoId !== next.photoId) drop.push(prev.photoId);
  if (drop.length) await db.photos.bulkDelete(drop);
  await touch();
}

export async function deleteItem(id: string): Promise<void> {
  const it = await db.items.get(id);
  await db.items.delete(id);
  const ids = [...(it?.attachments ?? []).map((a) => a.id), ...(it?.photoId ? [it.photoId] : [])];
  if (ids.length) await db.photos.bulkDelete(ids);
  await touch();
}

export async function duplicateItem(id: string): Promise<string | null> {
  const it = await db.items.get(id);
  if (!it) return null;
  const copy: Item = {
    ...it,
    id: uid(),
    name: `${it.name} (cópia)`,
    photoId: null,
    attachments: [],
    order: await nextOrder(it.cat),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await db.items.add(copy);
  await touch();
  return copy.id;
}

export function toggledStatus(it: Item): string {
  if (it.cat === 'obras') return it.status === DONE_WORK ? 'Em Andamento' : DONE_WORK;
  return it.status === DONE_PURCHASE ? PENDING_PURCHASE : DONE_PURCHASE;
}
/** Marca como comprado/concluído registrando quanto saiu de fato. */
export async function markDone(id: string, paid: number | null, paidAt: string, installments: number | null, installmentValue: number | null = null): Promise<void> {
  const it = await db.items.get(id);
  if (!it) return;
  await db.items.update(id, {
    status: it.cat === 'obras' ? DONE_WORK : DONE_PURCHASE,
    paid,
    paidAt: paidAt || undefined,
    installments: installments && installments > 1 ? Math.round(installments) : null,
    installmentValue: installments && installments > 1 ? installmentValue : null,
    updatedAt: Date.now(),
  });
  await touch();
}

export async function toggleDone(id: string): Promise<void> {
  const it = await db.items.get(id);
  if (!it) return;
  await db.items.update(id, { status: toggledStatus(it), updatedAt: Date.now() });
  await touch();
}

/** Muda só o mês previsto (usado pelas sugestões do cronograma). */
export async function setItemMonth(id: string, month: string): Promise<void> {
  await db.items.update(id, { month, updatedAt: Date.now() });
  await touch();
}

/* ───────────── anexos (fotos e PDFs) ───────────── */
export const MAX_ATTACHMENT = 10 * 1024 * 1024;

export async function savePhoto(blob: Blob): Promise<string> {
  const id = uid();
  await db.photos.put({ id, blob });
  return id;
}

/** Guarda um anexo (imagem já redimensionada ou arquivo como veio) e devolve os metadados. */
export async function saveAttachment(file: File): Promise<Attachment> {
  const isImg = file.type.startsWith('image/');
  const blob = isImg ? await resizeImage(file) : file;
  if (blob.size > MAX_ATTACHMENT) throw new Error('Arquivo grande demais (limite de 10 MB).');
  const id = await savePhoto(blob);
  return { id, name: file.name || (isImg ? 'Foto' : 'Arquivo'), type: isImg ? 'image/jpeg' : file.type || 'application/octet-stream', size: blob.size };
}

export const attachmentsOf = (i: Item): Attachment[] => i.attachments ?? [];

/** Converte o campo antigo photoId em anexo (roda uma vez). */
async function migrateAttachments(): Promise<void> {
  const olds = (await db.items.toArray()).filter((i) => i.photoId && !i.attachments?.length);
  if (!olds.length) return;
  await db.items.bulkPut(olds.map((i) => ({ ...i, attachments: [{ id: i.photoId!, name: 'Foto', type: 'image/jpeg' }], photoId: null })));
}

export async function resizeImage(file: Blob, max = 1280, quality = 0.8): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao processar a imagem'))), 'image/jpeg', quality));
}

/* ───────────── listas (com propagação para os itens) ───────────── */
export type ListKind = 'rooms' | 'platforms' | 'priorities' | 'serviceTypes' | 'subcategories';

function matchesKind(kind: ListKind, it: Item, name: string): boolean {
  switch (kind) {
    case 'rooms': return it.room === name;
    case 'platforms': return it.cat === 'automacao' && it.platform === name;
    case 'priorities': return it.priority === name;
    case 'serviceTypes': return it.cat === 'obras' && it.subtype === name;
    case 'subcategories': return it.cat === 'itens' && it.subtype === name;
  }
}
function applyRename(kind: ListKind, it: Item, name: string): Item {
  switch (kind) {
    case 'rooms': return { ...it, room: name };
    case 'platforms': return { ...it, platform: name };
    case 'priorities': return { ...it, priority: name };
    default: return { ...it, subtype: name };
  }
}

export async function usageCount(kind: ListKind, name: string): Promise<number> {
  return (await db.items.toArray()).filter((i) => matchesKind(kind, i, name)).length;
}

async function mutateLists(fn: (l: Lists) => Lists): Promise<void> {
  const cur = (await getLists())!;
  await setMeta('lists', fn(structuredClone(cur)));
}

export async function addEntry(kind: ListKind, name: string, area: Area = 'Interna'): Promise<string | null> {
  const n = name.trim();
  if (!n) return 'Informe um nome.';
  const cur = (await getLists())!;
  const names = kind === 'rooms' ? cur.rooms.map((r) => r.name) : cur[kind];
  if (names.some((x) => x.toLowerCase() === n.toLowerCase())) return 'Esse nome já existe.';
  await mutateLists((l) => {
    if (kind === 'rooms') l.rooms.push({ name: n, area });
    else l[kind].push(n);
    return l;
  });
  await touch();
  return null;
}

export async function renameEntry(kind: ListKind, oldName: string, newName: string): Promise<string | null> {
  const n = newName.trim();
  if (!n) return 'Informe um nome.';
  if (n === oldName) return null;
  const cur = (await getLists())!;
  const names = kind === 'rooms' ? cur.rooms.map((r) => r.name) : cur[kind];
  if (names.some((x) => x !== oldName && x.toLowerCase() === n.toLowerCase())) return 'Esse nome já existe.';
  await db.transaction('rw', db.items, db.meta, async () => {
    await mutateLists((l) => {
      if (kind === 'rooms') l.rooms = l.rooms.map((r) => (r.name === oldName ? { ...r, name: n } : r));
      else l[kind] = l[kind].map((x) => (x === oldName ? n : x));
      return l;
    });
    const hit = (await db.items.toArray()).filter((i) => matchesKind(kind, i, oldName));
    await db.items.bulkPut(hit.map((i) => applyRename(kind, i, n)));
  });
  await touch();
  return null;
}

export async function removeEntry(kind: ListKind, name: string): Promise<string | null> {
  const used = await usageCount(kind, name);
  if (used > 0) return `Em uso por ${used} ${used === 1 ? 'item' : 'itens'}. Mude esses itens antes de excluir.`;
  await mutateLists((l) => {
    if (kind === 'rooms') l.rooms = l.rooms.filter((r) => r.name !== name);
    else l[kind] = l[kind].filter((x) => x !== name);
    return l;
  });
  await touch();
  return null;
}

export async function moveEntry(kind: ListKind, name: string, dir: -1 | 1): Promise<void> {
  await mutateLists((l) => {
    const arr = (kind === 'rooms' ? l.rooms : l[kind]) as (RoomDef | string)[];
    const idx = arr.findIndex((x) => (typeof x === 'string' ? x : x.name) === name);
    const to = idx + dir;
    if (idx < 0 || to < 0 || to >= arr.length) return l;
    [arr[idx], arr[to]] = [arr[to], arr[idx]];
    return l;
  });
  await touch();
}

export async function setRoomArea(name: string, area: Area): Promise<void> {
  await db.transaction('rw', db.items, db.meta, async () => {
    await mutateLists((l) => {
      l.rooms = l.rooms.map((r) => (r.name === name ? { ...r, area } : r));
      return l;
    });
    const hit = await db.items.where('room').equals(name).toArray();
    await db.items.bulkPut(hit.map((i) => ({ ...i, area })));
  });
  await touch();
}

/* ───────────── tetos mensais ───────────── */
export async function setCap(month: string, value: number): Promise<void> {
  const caps = { ...(await getCaps()), [month]: Math.max(0, value) };
  await setMeta('caps', caps);
  await touch();
}
/** Mesmo teto para os 12 meses do ano informado. */
export async function setAllCaps(value: number, year: number): Promise<void> {
  const caps = { ...(await getCaps()) } as Caps;
  for (const m of monthsOf(year)) caps[m] = Math.max(0, value);
  await setMeta('caps', caps);
  await touch();
}

/** Repete os tetos de um ano no outro (mês a mês). */
export async function copyCaps(fromYear: number, toYear: number): Promise<void> {
  const caps = { ...(await getCaps()) } as Caps;
  const from = monthsOf(fromYear);
  monthsOf(toYear).forEach((m, i) => { caps[m] = caps[from[i]] ?? 0; });
  await setMeta('caps', caps);
  await touch();
}

/* ───────────── configurações ───────────── */
export async function updateSettings(patch: Partial<Settings>, opts: { silent?: boolean } = {}): Promise<void> {
  const cur = await getSettings();
  const next = { ...cur, ...patch };
  if (patch.year !== undefined) next.year = clampYear(patch.year);
  await setMeta('settings', next);
  if (!opts.silent) await touch();
}

/* ───────────── histórico mensal ───────────── */
export const getHistory = () => getMeta<HistoryPoint[]>('history');

/** Guarda (ou atualiza) o retrato do mês corrente. Não dispara backup sozinho. */
export async function recordHistory(p: Omit<HistoryPoint, 'at'>): Promise<void> {
  const list = [...((await getHistory()) ?? [])];
  const i = list.findIndex((h) => h.ym === p.ym);
  const igual = i >= 0 && list[i].planned === p.planned && list[i].spent === p.spent && list[i].pending === p.pending && list[i].count === p.count;
  if (igual) return;
  const rec: HistoryPoint = { ...p, at: Date.now() };
  if (i >= 0) list[i] = rec;
  else list.push(rec);
  list.sort((a, b) => a.ym.localeCompare(b.ym));
  await setMeta('history', list.slice(-36));
}

export async function clearHistory(): Promise<void> {
  await setMeta('history', []);
}

/* ───────────── dump / restore (JSON) ───────────── */
function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

export async function dumpAll(withPhotos = true): Promise<BackupFile> {
  const [items, lists, caps, settings, history] = await Promise.all([
    db.items.orderBy('order').toArray(),
    getLists(),
    getCaps(),
    getSettings(),
    getHistory(),
  ]);
  const photos: BackupFile['photos'] = [];
  if (withPhotos) {
    const ids = new Set<string>();
    for (const i of items) {
      if (i.photoId) ids.add(i.photoId);
      for (const a of i.attachments ?? []) ids.add(a.id);
    }
    for (const p of await db.photos.toArray()) {
      if (ids.has(p.id)) photos.push({ id: p.id, dataUrl: await blobToDataUrl(p.blob) });
    }
  }
  return {
    app: 'PlanejaDu',
    schema: 1,
    exportedAt: new Date().toISOString(),
    items,
    lists: lists!,
    caps: caps!,
    settings: { theme: settings.theme, autoBackup: settings.autoBackup, year: settings.year, notifyMonthly: settings.notifyMonthly },
    photos,
    history: history ?? [],
  };
}

export function validateBackup(x: unknown): BackupFile {
  const b = x as Partial<BackupFile> | null;
  if (!b || b.app !== 'PlanejaDu' || !Array.isArray(b.items) || !b.lists || !b.caps) {
    throw new Error('Arquivo de backup inválido (não é um backup do PlanejaDu).');
  }
  return b as BackupFile;
}

export async function restoreAll(raw: unknown): Promise<void> {
  const b = validateBackup(raw);
  const photoBlobs = await Promise.all(
    (b.photos ?? []).map(async (p) => ({ id: p.id, blob: await (await fetch(p.dataUrl)).blob() })),
  );
  await db.transaction('rw', db.items, db.photos, db.meta, async () => {
    await db.items.clear();
    await db.photos.clear();
    await db.items.bulkAdd(b.items);
    if (photoBlobs.length) await db.photos.bulkAdd(photoBlobs);
    await setMeta('lists', b.lists);
    await setMeta('caps', { ...seedCaps(), ...b.caps });
    const cur = await getSettings();
    await setMeta('settings', {
      ...cur,
      ...(b.settings?.theme ? { theme: b.settings.theme } : {}),
      ...(typeof b.settings?.autoBackup === 'boolean' ? { autoBackup: b.settings.autoBackup } : {}),
      ...(typeof b.settings?.year === 'number' ? { year: clampYear(b.settings.year) } : {}),
    });
    if (Array.isArray(b.history)) await setMeta('history', b.history);
    await setMeta('initialized', true);
  });
  await touch();
}

/* ───────────── desfazer operações em lote ───────────── */
export interface UndoRec {
  at: number;
  label: string;
  json: string;
}
export async function snapshotForUndo(label: string): Promise<void> {
  const rec: UndoRec = { at: Date.now(), label, json: JSON.stringify(await dumpAll(true)) };
  await setMeta('undo', rec);
}
export const getUndo = () => getMeta<UndoRec>('undo');
export async function undoLast(): Promise<boolean> {
  const rec = await getUndo();
  if (!rec) return false;
  await restoreAll(JSON.parse(rec.json));
  await db.meta.delete('undo');
  return true;
}

/* ───────────── restaurar iniciais / zerar ───────────── */
export async function resetToSeed(): Promise<void> {
  await snapshotForUndo('Restaurar dados iniciais');
  await db.transaction('rw', db.items, db.photos, db.meta, async () => {
    await db.items.clear();
    await db.photos.clear();
    await db.items.bulkAdd(seedItems());
    await setMeta('lists', seedLists());
    await setMeta('caps', seedCaps());
    await setMeta('settings', { ...(await getSettings()), year: DEFAULT_YEAR });
  });
  await touch();
}

export async function clearAllItems(resetLists: boolean): Promise<void> {
  await snapshotForUndo('Zerar o app');
  await db.transaction('rw', db.items, db.photos, db.meta, async () => {
    await db.items.clear();
    await db.photos.clear();
    if (resetLists) {
      await setMeta('lists', { rooms: [], platforms: [], priorities: ['Alta', 'Média', 'Baixa'], serviceTypes: [], subcategories: [] } satisfies Lists);
      const year = (await getSettings()).year ?? DEFAULT_YEAR;
      await setMeta('caps', Object.fromEntries(monthsWithNo(year).map((m) => [m, 0])));
    }
  });
  await touch();
}
