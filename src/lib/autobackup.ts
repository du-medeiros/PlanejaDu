import { App } from '@capacitor/app';
import { getMeta, getSettings } from './db';
import { onLocalChange } from './store';
import { backupNow } from './drive';
import { isNative } from './files';

const DEBOUNCE_MS = 25_000;
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
export type BackupState = 'idle' | 'pending' | 'running' | 'error';
const subs = new Set<(s: BackupState) => void>();
let state: BackupState = 'idle';
const set = (s: BackupState) => {
  state = s;
  subs.forEach((f) => f(s));
};
export const backupState = () => state;
export function onBackupState(fn: (s: BackupState) => void): () => void {
  subs.add(fn);
  return () => subs.delete(fn);
}

async function enabled(): Promise<boolean> {
  const s = await getSettings();
  return isNative() && s.driveConnected && s.autoBackup;
}

async function run(): Promise<void> {
  if (running || !(await enabled())) return set('idle');
  const s = await getSettings();
  const lastChange = (await getMeta<number>('lastChange')) ?? 0;
  if (s.lastBackupAt && lastChange <= s.lastBackupAt) return set('idle');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return set('pending'); // tenta de novo quando voltar online
  running = true;
  set('running');
  try {
    await backupNow();
    set('idle');
  } catch {
    set('error');
  } finally {
    running = false;
  }
}

function schedule(ms = DEBOUNCE_MS): void {
  clearTimeout(timer);
  set('pending');
  timer = setTimeout(() => void run(), ms);
}

/** Liga o backup automático: depois de cada alteração (com pausa de ~25 s), ao voltar online e ao sair do app. */
export function startAutoBackup(): void {
  onLocalChange(() => {
    void enabled().then((on) => on && schedule());
  });
  window.addEventListener('online', () => void run());
  void enabled().then((on) => {
    if (on) schedule(4000); // ao abrir o app, sincroniza se houver algo pendente
  });
  if (isNative()) {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        clearTimeout(timer);
        void run();
      }
    });
  }
}

export async function backupAndTrack(): Promise<void> {
  set('running');
  try {
    await backupNow();
    set('idle');
  } catch (e) {
    set('error');
    throw e;
  }
}
