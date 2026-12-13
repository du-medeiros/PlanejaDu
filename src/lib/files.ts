import { Capacitor } from '@capacitor/core';
import { db } from './db';
import type { Attachment } from './types';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = () => Capacitor.isNativePlatform();

function toBase64(data: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res((r.result as string).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(data);
  });
}

/** Compartilha um texto (WhatsApp, e-mail…). Na web cai para a área de transferência. */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied'> {
  if (isNative()) {
    await Share.share({ title, text, dialogTitle: title });
    return 'shared';
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

/** Android: grava em cache e abre a folha de compartilhamento (Salvar em Arquivos, Drive, WhatsApp, e-mail…). Web: baixa o arquivo. */
export async function saveFile(filename: string, data: BlobPart, mime: string): Promise<'shared' | 'downloaded'> {
  const blob = new Blob([data], { type: mime });
  if (isNative()) {
    const written = await Filesystem.writeFile({
      path: `export/${filename}`,
      data: await toBase64(blob),
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({ title: filename, dialogTitle: 'Salvar ou compartilhar', files: [written.uri] });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** Abre um anexo: no Android pela folha de compartilhamento, na web em outra aba. */
export async function openAttachment(att: Attachment): Promise<void> {
  const rec = await db.photos.get(att.id);
  if (!rec) throw new Error('Anexo não encontrado.');
  if (isNative()) {
    await saveFile(att.name || 'anexo', rec.blob, att.type || 'application/octet-stream');
    return;
  }
  const url = URL.createObjectURL(rec.blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
