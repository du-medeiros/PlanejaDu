import { LocalNotifications } from '@capacitor/local-notifications';
import type { Caps, Item } from './types';
import { cashFlow } from './calc';
import { monthLabel } from './constants';
import { brl0 } from './format';
import { isNative } from './files';

const BASE_ID = 7100;
const COUNT = 12;

export async function notificationsAllowed(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const s = await LocalNotifications.checkPermissions();
    if (s.display === 'granted') return true;
    const r = await LocalNotifications.requestPermissions();
    return r.display === 'granted';
  } catch {
    return false;
  }
}

export async function cancelMonthly(): Promise<void> {
  if (!isNative()) return;
  try {
    const pend = await LocalNotifications.getPending();
    const ids = pend.notifications.filter((n) => n.id >= BASE_ID && n.id < BASE_ID + COUNT).map((n) => ({ id: n.id }));
    if (ids.length) await LocalNotifications.cancel({ notifications: ids });
  } catch {
    /* ignora */
  }
}

/** Quanto está previsto em cada um dos próximos meses (independente do ano em foco). */
export function monthlyAgenda(items: Item[], caps: Caps, from = new Date(), n = COUNT) {
  const soma = new Map<string, { total: number; count: number }>();
  for (const i of items) for (const c of cashFlow(i)) {
    const cur = soma.get(c.month) ?? { total: 0, count: 0 };
    cur.total += c.value;
    cur.count++;
    soma.set(c.month, cur);
  }
  const out: { when: Date; month: string; total: number; count: number; cap: number }[] = [];
  for (let k = 0; k < n; k++) {
    const d = new Date(from.getFullYear(), from.getMonth() + k, 1, 9, 0, 0, 0);
    const month = monthLabel(d.getFullYear(), d.getMonth());
    const s = soma.get(month);
    if (!s || s.total <= 0) continue;
    out.push({ when: d, month, total: s.total, count: s.count, cap: caps[month] ?? 0 });
  }
  return out;
}

/** Agenda um lembrete no dia 1 de cada mês com o que está previsto. */
export async function scheduleMonthly(items: Item[], caps: Caps): Promise<number> {
  if (!isNative()) return 0;
  await cancelMonthly();
  const agora = new Date();
  const agenda = monthlyAgenda(items, caps, agora).filter((a) => a.when > agora);
  if (!agenda.length) return 0;
  await LocalNotifications.schedule({
    notifications: agenda.map((a, k) => ({
      id: BASE_ID + k,
      title: `PlanejaDu · ${a.month}`,
      body:
        `${brl0(a.total)} previsto este mês em ${a.count} ${a.count === 1 ? 'lançamento' : 'lançamentos'}` +
        (a.cap > 0 && a.total > a.cap ? ` — acima do teto de ${brl0(a.cap)}.` : '.'),
      schedule: { at: a.when },
      smallIcon: 'ic_launcher_monochrome',
    })),
  });
  return agenda.length;
}
