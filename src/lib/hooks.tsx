import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { db, DEFAULT_SETTINGS, getCaps, getLists, getSettings } from './db';
import { buildDashboard, type DashboardData } from './calc';
import { getHistory, recordHistory } from './store';
import { cancelMonthly, scheduleMonthly } from './notify';
import type { Caps, HistoryPoint, Item, Lists, Settings, ThemeMode } from './types';

export interface AppData {
  items: Item[];
  lists: Lists;
  caps: Caps;
  settings: Settings;
  dash: DashboardData;
  history: HistoryPoint[];
}
const Ctx = createContext<AppData | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const items = useLiveQuery(() => db.items.orderBy('order').toArray(), []);
  const lists = useLiveQuery(() => getLists(), []);
  const caps = useLiveQuery(() => getCaps(), []);
  const settings = useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
  const history = useLiveQuery(() => getHistory(), [], []);
  const value = useMemo(() => {
    if (!items || !lists || !caps) return null;
    return { items, lists, caps, settings, history: history ?? [], dash: buildDashboard(items, lists, caps, { year: settings.year }) };
  }, [items, lists, caps, settings, history]);

  // retrato mensal para o gráfico de evolução (atualiza o mês corrente)
  const total = value?.dash.total;
  useEffect(() => {
    if (!total) return;
    const t = setTimeout(() => {
      const d = new Date();
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const r2 = (n: number) => Math.round(n * 100) / 100;
      void recordHistory({ ym, planned: r2(total.planned), spent: r2(total.done), pending: r2(total.pending), count: total.count });
    }, 2500);
    return () => clearTimeout(t);
  }, [total?.planned, total?.done, total?.pending, total?.count]); // eslint-disable-line react-hooks/exhaustive-deps

  // lembrete mensal (Android): reagenda quando itens, tetos ou a preferência mudam
  const notify = settings.notifyMonthly;
  useEffect(() => {
    if (!items || !caps) return;
    const t = setTimeout(() => {
      if (notify) void scheduleMonthly(items, caps).catch(() => undefined);
      else void cancelMonthly();
    }, 3000);
    return () => clearTimeout(t);
  }, [notify, items, caps]);
  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('DataProvider ausente');
  return v;
}

/* ───────────── tema ───────────── */
export function applyTheme(mode: ThemeMode): boolean {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  try { localStorage.setItem('pd-theme', mode); } catch { /* ignora */ }
  if (Capacitor.isNativePlatform()) {
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  }
  return dark;
}

export function useThemeEffect(mode: ThemeMode): boolean {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    setDark(applyTheme(mode));
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setDark(applyTheme('system'));
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [mode]);
  return dark;
}

/** Cores do tema para gráficos (SVG não resolve var() de forma confiável) */
export function useChartColors(dark: boolean) {
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    const g = (n: string) => cs.getPropertyValue(n).trim();
    return { c1: g('--c1'), c2: g('--c2'), c3: g('--c3'), ink: g('--ink'), muted: g('--muted'), line: g('--line'), ok: g('--ok'), warn: g('--warn'), bad: g('--bad'), card: g('--card'), accent: g('--accent') };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark]);
}

export function usePhotoUrl(photoId: string | null | undefined): string | null {
  const rec = useLiveQuery(() => (photoId ? db.photos.get(photoId) : undefined), [photoId]);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!rec?.blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(rec.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [rec]);
  return url;
}
