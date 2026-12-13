import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

/* ───────────── pilha de modais (compatível com o botão "voltar" do Android) ───────────── */
interface Entry {
  id: number;
  render: (close: () => void) => ReactNode;
  onDismiss?: () => void;
}
interface ModalApi {
  open: (render: (close: () => void) => ReactNode, opts?: { onDismiss?: () => void }) => () => void;
  closeTop: () => boolean;
}
const ModalCtx = createContext<ModalApi | null>(null);
let seq = 0;

export function ModalProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const ref = useRef<Entry[]>([]);
  ref.current = stack;

  const open = useCallback<ModalApi['open']>((render, opts) => {
    const id = ++seq;
    setStack((s) => [...s, { id, render, onDismiss: opts?.onDismiss }]);
    return () => setStack((s) => s.filter((e) => e.id !== id));
  }, []);

  const closeTop = useCallback(() => {
    const top = ref.current[ref.current.length - 1];
    if (!top) return false;
    setStack((s) => s.filter((e) => e.id !== top.id));
    top.onDismiss?.();
    return true;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeTop]);

  const api = useMemo(() => ({ open, closeTop }), [open, closeTop]);
  return (
    <ModalCtx.Provider value={api}>
      {children}
      {stack.map((e) => (
        <div key={e.id} className="fixed inset-0 z-50">
          {e.render(() => setStack((s) => s.filter((x) => x.id !== e.id)))}
        </div>
      ))}
    </ModalCtx.Provider>
  );
}
export function useModals(): ModalApi {
  const c = useContext(ModalCtx);
  if (!c) throw new Error('ModalProvider ausente');
  return c;
}

/** Botão voltar do Android: fecha o modal do topo; senão volta ao Painel; senão sai do app. */
export function useAndroidBack(goHome: () => void, isHome: () => boolean): void {
  const { closeTop } = useModals();
  const goHomeRef = useRef(goHome);
  const isHomeRef = useRef(isHome);
  goHomeRef.current = goHome;
  isHomeRef.current = isHome;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapApp.addListener('backButton', () => {
      if (closeTop()) return;
      if (!isHomeRef.current()) goHomeRef.current();
      else void CapApp.exitApp();
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, [closeTop]);
}

/* ───────────── confirmação ───────────── */
export interface ConfirmOpts {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}
export function useConfirm(): (o: ConfirmOpts) => Promise<boolean> {
  const { open } = useModals();
  return useCallback(
    (o) =>
      new Promise<boolean>((resolve) => {
        open(
          (close) => (
            <ConfirmView
              {...o}
              onAnswer={(v) => {
                close();
                resolve(v);
              }}
            />
          ),
          { onDismiss: () => resolve(false) },
        );
      }),
    [open],
  );
}
function ConfirmView({ title, message, confirmLabel = 'Confirmar', danger, onAnswer }: ConfirmOpts & { onAnswer: (v: boolean) => void }) {
  return (
    <div className="anim-fade flex h-full items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => onAnswer(false)}>
      <div role="alertdialog" aria-modal="true" className="anim-sheet w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl" style={{ marginBottom: 'var(--sab)' }} onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">{title}</h2>
        {message && <div className="mt-2 text-sm text-muted">{message}</div>}
        <div className="mt-5 flex justify-end gap-2">
          <button className="rounded-xl px-4 py-2.5 font-medium text-muted" onClick={() => onAnswer(false)}>Cancelar</button>
          <button className={`rounded-xl px-4 py-2.5 font-semibold ${danger ? 'bg-bad text-white' : 'bg-accent text-accent-ink'}`} onClick={() => onAnswer(true)}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Pede um texto (renomear, novo nome…). Devolve null se cancelar. */
export function usePrompt(): (o: { title: string; initial?: string; placeholder?: string; confirmLabel?: string; inputMode?: 'text' | 'decimal' }) => Promise<string | null> {
  const { open } = useModals();
  return useCallback(
    (o) =>
      new Promise<string | null>((resolve) => {
        open(
          (close) => (
            <PromptView
              {...o}
              onAnswer={(v) => {
                close();
                resolve(v);
              }}
            />
          ),
          { onDismiss: () => resolve(null) },
        );
      }),
    [open],
  );
}
function PromptView({ title, initial = '', placeholder, confirmLabel = 'Salvar', inputMode = 'text', onAnswer }: { title: string; initial?: string; placeholder?: string; confirmLabel?: string; inputMode?: 'text' | 'decimal'; onAnswer: (v: string | null) => void }) {
  const [v, setV] = useState(initial);
  return (
    <div className="anim-fade flex h-full items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => onAnswer(null)}>
      <form className="anim-sheet w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl" style={{ marginBottom: 'var(--sab)' }} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onAnswer(v); }}>
        <h2 className="text-lg font-semibold">{title}</h2>
        <input autoFocus value={v} inputMode={inputMode} placeholder={placeholder} onChange={(e) => setV(e.target.value)} className="mt-3 w-full rounded-xl border border-line bg-card2 px-3 py-3 outline-none focus:border-accent" />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="rounded-xl px-4 py-2.5 font-medium text-muted" onClick={() => onAnswer(null)}>Cancelar</button>
          <button type="submit" className="rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-ink">{confirmLabel}</button>
        </div>
      </form>
    </div>
  );
}

/* ───────────── toasts ───────────── */
type ToastKind = 'ok' | 'error' | 'info';
interface Toast { id: number; msg: string; kind: ToastKind }
const ToastCtx = createContext<((msg: string, kind?: ToastKind) => void) | null>(null);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((msg: string, kind: ToastKind = 'info') => {
    const id = ++seq;
    setList((l) => [...l, { id, msg, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4" style={{ bottom: 'calc(var(--sab) + 84px)' }} aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`anim-fade pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.kind === 'error' ? 'bg-bad text-white' : t.kind === 'ok' ? 'bg-ok text-white dark:text-black' : 'bg-navy text-white'}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('ToastProvider ausente');
  return c;
}

/* ───────────── filtros compartilhados (Painel → Itens/Compras) ───────────── */
export interface Filters {
  cat: 'all' | 'automacao' | 'obras' | 'itens';
  room: string;
  area: '' | 'Interna' | 'Externa';
  status: '' | 'pending' | 'done' | string;
  priority: string;
  sub: string; // plataforma (automação) ou tipo/subcategoria
  month: string;
  text: string;
  sort: 'order' | 'priority' | 'room' | 'value' | 'month' | 'name';
  group: boolean;
}
export const DEFAULT_FILTERS: Filters = { cat: 'all', room: '', area: '', status: '', priority: '', sub: '', month: '', text: '', sort: 'order', group: false };
let filters: Filters = (() => {
  try {
    return { ...DEFAULT_FILTERS, ...(JSON.parse(sessionStorage.getItem('pd-filters') ?? '{}') as Partial<Filters>) };
  } catch {
    return DEFAULT_FILTERS;
  }
})();
const fl = new Set<() => void>();
export const filterStore = {
  get: () => filters,
  set(p: Partial<Filters>) {
    filters = { ...filters, ...p };
    try { sessionStorage.setItem('pd-filters', JSON.stringify(filters)); } catch { /* ignora */ }
    fl.forEach((f) => f());
  },
  reset(keep: Partial<Filters> = {}) {
    this.set({ ...DEFAULT_FILTERS, sort: filters.sort, group: filters.group, ...keep });
  },
  sub(f: () => void) {
    fl.add(f);
    return () => fl.delete(f);
  },
};
export function useFilters(): [Filters, (p: Partial<Filters>) => void] {
  const f = useSyncExternalStore(filterStore.sub, filterStore.get);
  return [f, filterStore.set.bind(filterStore)];
}
