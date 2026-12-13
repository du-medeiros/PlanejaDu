import { SocialLogin } from '@capgo/capacitor-social-login';
import { getSettings } from './db';
import { dumpAll, restoreAll, updateSettings, validateBackup } from './store';
import { isNative } from './files';
import { stamp } from './format';
import type { BackupFile } from './types';

/** Escopo mínimo: pasta privada do app no Drive (não aparece nem mistura com seus arquivos). */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const LATEST = 'planejadu-latest.json';
const KEEP_SNAPSHOTS = 7;

let initializedFor = '';

async function ensureInit(clientId: string): Promise<void> {
  if (!clientId) throw new Error('Informe o "ID do cliente Web" do Google (veja o README).');
  if (initializedFor === clientId) return;
  await SocialLogin.initialize({ google: { webClientId: clientId } });
  initializedFor = clientId;
}

async function token(interactive: boolean, force = false): Promise<{ token: string; email?: string }> {
  const s = await getSettings();
  await ensureInit(s.driveClientId);
  const res = await SocialLogin.login({
    provider: 'google',
    options: {
      scopes: [DRIVE_SCOPE],
      forceRefreshToken: force,
      ...(interactive ? {} : { filterByAuthorizedAccounts: true, autoSelectEnabled: true }),
    },
  });
  const r = res.result as { accessToken?: { token: string } | null; profile?: { email?: string | null } };
  const t = r.accessToken?.token;
  if (!t) throw new Error('O Google não devolveu permissão para o Drive. Toque em "Conectar" novamente e aceite o acesso.');
  return { token: t, email: r.profile?.email ?? undefined };
}

export async function connectDrive(): Promise<string | undefined> {
  if (!isNative()) throw new Error('O backup no Google Drive funciona no app Android.');
  const { email } = await token(true);
  await updateSettings({ driveConnected: true, driveEmail: email, lastBackupError: undefined }, { silent: true });
  return email;
}

export async function disconnectDrive(): Promise<void> {
  try {
    await SocialLogin.logout({ provider: 'google' });
  } catch {
    /* já estava desconectado */
  }
  await updateSettings({ driveConnected: false, driveEmail: undefined }, { silent: true });
}

async function api(path: string, init: RequestInit & { retry?: boolean } = {}, interactive = false): Promise<Response> {
  let { token: tk } = await token(interactive);
  const call = (t: string) => fetch(path, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${t}` } });
  let res = await call(tk);
  if (res.status === 401) {
    tk = (await token(interactive, true)).token;
    res = await call(tk);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Google Drive respondeu ${res.status}${body ? `: ${body.slice(0, 160)}` : ''}`);
  }
  return res;
}

export interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export async function listBackups(): Promise<DriveFile[]> {
  const q = new URLSearchParams({
    spaces: 'appDataFolder',
    fields: 'files(id,name,modifiedTime,size)',
    orderBy: 'modifiedTime desc',
    pageSize: '50',
  });
  const res = await api(`${API}/files?${q}`);
  return ((await res.json()) as { files: DriveFile[] }).files ?? [];
}

function multipart(meta: object, json: string): { body: string; type: string } {
  const b = 'planejadu' + Math.random().toString(36).slice(2);
  const body =
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${json}\r\n--${b}--`;
  return { body, type: `multipart/related; boundary=${b}` };
}

async function upsert(name: string, json: string, existing: DriveFile[]): Promise<void> {
  const found = existing.find((f) => f.name === name);
  if (found) {
    await api(`${UPLOAD}/files/${found.id}?uploadType=media`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: json,
    });
  } else {
    const { body, type } = multipart({ name, parents: ['appDataFolder'], mimeType: 'application/json' }, json);
    await api(`${UPLOAD}/files?uploadType=multipart`, { method: 'POST', headers: { 'Content-Type': type }, body });
  }
}

/** Envia o backup completo (dados + fotos). Mantém `planejadu-latest.json` e um instantâneo por dia (7 últimos). */
export async function backupNow(): Promise<number> {
  if (!isNative()) throw new Error('O backup no Google Drive funciona no app Android.');
  try {
    const json = JSON.stringify(await dumpAll(true));
    const files = await listBackups();
    await upsert(LATEST, json, files);
    const dayName = `planejadu-${stamp()}.json`;
    await upsert(dayName, json, files);
    const snaps = files.filter((f) => /^planejadu-\d{4}-\d{2}-\d{2}\.json$/.test(f.name) && f.name !== dayName).sort((a, b) => b.name.localeCompare(a.name));
    for (const old of snaps.slice(KEEP_SNAPSHOTS - 1)) {
      await api(`${API}/files/${old.id}`, { method: 'DELETE' }).catch(() => undefined);
    }
    const at = Date.now();
    await updateSettings({ lastBackupAt: at, lastBackupError: undefined }, { silent: true });
    return at;
  } catch (e) {
    await updateSettings({ lastBackupError: (e as Error).message }, { silent: true });
    throw e;
  }
}

export async function downloadBackup(fileId: string): Promise<BackupFile> {
  const res = await api(`${API}/files/${fileId}?alt=media`);
  return validateBackup(await res.json());
}

export async function restoreFromDrive(fileId: string): Promise<void> {
  const b = await downloadBackup(fileId);
  await restoreAll(b);
}
