import { db, getSettings, setMeta } from './db';
import { snapshotForUndo, touchExternal } from './store';
import { clampYear } from './constants';
import type { ImportPlan } from './xlsx-import';

/** Aplica o plano calculado por planImport. Guarda um instantâneo para "Desfazer". */
export async function applyImportPlan(plan: ImportPlan): Promise<void> {
  await snapshotForUndo(`Importação do Excel (${plan.mode === 'merge' ? 'mesclar' : 'substituir'})`);
  await db.transaction('rw', db.items, db.photos, db.meta, async () => {
    if (plan.remove.length) {
      await db.items.bulkDelete(plan.remove.map((i) => i.id));
      const photoIds = plan.remove.map((i) => i.photoId).filter(Boolean) as string[];
      if (photoIds.length) await db.photos.bulkDelete(photoIds);
    }
    if (plan.update.length) await db.items.bulkPut(plan.update.map((u) => u.after));
    if (plan.add.length) await db.items.bulkAdd(plan.add);
    await setMeta('lists', plan.lists);
    await setMeta('caps', plan.caps);
    // o arquivo manda no ano do planejamento
    const cur = await getSettings();
    if (plan.year && plan.year !== cur.year) await setMeta('settings', { ...cur, year: clampYear(plan.year) });
  });
  await touchExternal();
}
