import Dexie, { type Table } from 'dexie';
import type { Caps, Item, Lists, PhotoRec, Settings } from './types';
import { DEFAULT_YEAR } from './constants';

interface MetaRec {
  key: string;
  value: unknown;
}

class PlanejaDB extends Dexie {
  items!: Table<Item, string>;
  photos!: Table<PhotoRec, string>;
  meta!: Table<MetaRec, string>;

  constructor() {
    super('planejadu');
    this.version(1).stores({
      items: 'id, cat, order, room, status, month, priority',
      photos: 'id',
      meta: 'key',
    });
  }
}

export const db = new PlanejaDB();

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  year: DEFAULT_YEAR,
  driveClientId: (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined) ?? '',
  driveConnected: false,
  autoBackup: true,
  notifyMonthly: false,
};

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export const getLists = () => getMeta<Lists>('lists');
export const getCaps = () => getMeta<Caps>('caps');
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await getMeta<Settings>('settings')) ?? {}) };
}
