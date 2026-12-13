import { useMemo } from 'react';
import { ArrowDownUp, Layers, Plus, SlidersHorizontal, Search as SearchIcon, PackageOpen, X } from 'lucide-react';
import { useData } from '../lib/hooks';
import { activeFilterCount, applyFilters } from '../lib/filter';
import { DEFAULT_FILTERS, filterStore, useFilters, useModals, type Filters } from '../lib/ui-state';
import { ItemCard } from '../components/ItemCard';
import { ItemEditor } from '../components/ItemEditor';
import { Button, Empty, Field, Sheet, inputCls } from '../components/ui';
import { CATS, CAT_ORDER, PURCHASE_STATUSES, WORK_STATUSES } from '../lib/constants';
import { brl, brl0 } from '../lib/format';
import { agg, monthOptions } from '../lib/calc';
import { useMarkPurchase } from '../components/PurchaseSheet';
import type { Cat } from '../lib/types';

const SORTS: { value: Filters['sort']; label: string }[] = [
  { value: 'order', label: 'Ordem original' },
  { value: 'priority', label: 'Prioridade' },
  { value: 'room', label: 'Cômodo' },
  { value: 'value', label: 'Maior valor' },
  { value: 'month', label: 'Mês previsto' },
  { value: 'name', label: 'Nome (A–Z)' },
];

function FilterSheet({ onClose }: { onClose: () => void }) {
  const { lists, items, settings } = useData();
  const [f, set] = useFilters();
  const subs = f.cat === 'automacao' ? lists.platforms : f.cat === 'obras' ? lists.serviceTypes : f.cat === 'itens' ? lists.subcategories : [...new Set([...lists.platforms, ...lists.serviceTypes, ...lists.subcategories])];
  const n = applyFilters(items, f, lists).length;
  const sel = (label: string, key: keyof Filters, opts: { v: string; l: string }[]) => (
    <Field label={label}>
      <select className={inputCls} value={f[key] as string} onChange={(e) => set({ [key]: e.target.value } as Partial<Filters>)}>
        <option value="">Todos</option>
        {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </Field>
  );
  return (
    <Sheet
      title="Filtros"
      tall={false}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => filterStore.reset({ cat: f.cat, text: f.text })}>Limpar</Button>
          <Button variant="primary" full onClick={onClose}>Ver {n} {n === 1 ? 'item' : 'itens'}</Button>
        </div>
      }
    >
      {sel('Cômodo / área', 'room', lists.rooms.map((r) => ({ v: r.name, l: r.name })))}
      {sel('Tipo de área', 'area', [{ v: 'Interna', l: 'Interna' }, { v: 'Externa', l: 'Externa' }])}
      {sel('Situação', 'status', [
        { v: 'pending', l: 'Pendentes (falta comprar / concluir)' },
        { v: 'done', l: 'Já comprados / concluídos' },
        ...[...PURCHASE_STATUSES, ...WORK_STATUSES].map((s) => ({ v: s, l: s })),
      ])}
      {sel('Prioridade', 'priority', lists.priorities.map((p) => ({ v: p, l: p })))}
      {sel(f.cat === 'automacao' ? 'Plataforma' : f.cat === 'all' ? 'Plataforma / tipo' : 'Tipo / subcategoria', 'sub', subs.map((p) => ({ v: p, l: p })))}
      {sel('Mês previsto', 'month', monthOptions(items, settings.year).map((m) => ({ v: m, l: m })))}
    </Sheet>
  );
}

export default function Items() {
  const { items, lists } = useData();
  const { open } = useModals();
  const mark = useMarkPurchase();
  const [f, set] = useFilters();
  const list = useMemo(() => applyFilters(items, f, lists), [items, f, lists]);
  const a = useMemo(() => agg(list), [list]);
  const nFilters = activeFilterCount(f);
  const counts = useMemo(() => Object.fromEntries(CAT_ORDER.map((c) => [c, items.filter((i) => i.cat === c).length])) as Record<Cat, number>, [items]);

  const openEditor = (id?: string) => open((close) => <ItemEditor itemId={id} newCat={f.cat === 'all' ? undefined : f.cat} presetRoom={f.room || undefined} onClose={close} />);
  const openFilters = () => open((close) => <FilterSheet onClose={close} />);

  const groups = useMemo(() => {
    if (!f.group) return [{ key: '', items: list }];
    const m = new Map<string, typeof list>();
    for (const i of list) (m.get(i.room || 'Sem cômodo') ?? m.set(i.room || 'Sem cômodo', []).get(i.room || 'Sem cômodo')!).push(i);
    return [...m.entries()].map(([key, its]) => ({ key, items: its }));
  }, [list, f.group]);

  const tabs: { v: Filters['cat']; l: string; n: number }[] = [{ v: 'all', l: 'Tudo', n: items.length }, ...CAT_ORDER.map((c) => ({ v: c as Filters['cat'], l: CATS[c].short, n: counts[c] }))];

  return (
    <div className="pb-28">
      <div className="sticky top-0 z-10 bg-bg px-3 pb-2 pt-3">
        <div className="flex gap-1 rounded-xl bg-card2 p-1 ring-1 ring-line" role="tablist">
          {tabs.map((t) => (
            <button key={t.v} role="tab" aria-selected={f.cat === t.v} onClick={() => set({ cat: t.v, sub: '' })} className={`flex-1 rounded-lg px-1 py-1.5 text-[13px] font-semibold leading-tight ${f.cat === t.v ? 'bg-accent text-accent-ink shadow-sm' : 'text-muted'}`}>
              {t.l}<span className="block text-[11px] font-medium opacity-75">{t.n}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <div className="relative flex-1">
            <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" value={f.text} onChange={(e) => set({ text: e.target.value })} placeholder="Filtrar esta lista…" className="min-h-11 w-full rounded-xl border border-line bg-card pl-10 pr-3 outline-none focus:border-accent" />
          </div>
          <button aria-label="Filtros" onClick={openFilters} className={`relative grid size-11 place-items-center rounded-xl border ${nFilters ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-muted'}`}>
            <SlidersHorizontal size={20} />
            {nFilters > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-ink">{nFilters}</span>}
          </button>
          <button aria-label="Agrupar por cômodo" aria-pressed={f.group} onClick={() => set({ group: !f.group })} className={`grid size-11 place-items-center rounded-xl border ${f.group ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-muted'}`}><Layers size={20} /></button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
          <span className="min-w-0 truncate"><b className="text-ink">{list.length}</b> {list.length === 1 ? 'item' : 'itens'} · <b className="text-ink">{brl0(a.total)}</b>{a.done > 0 && <> · falta <b className="text-ink">{brl0(a.pending)}</b></>}</span>
          <label className="flex items-center gap-1">
            <ArrowDownUp size={14} />
            <select aria-label="Ordenar" value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })} className="rounded-md bg-transparent py-1 font-semibold text-ink outline-none">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {nFilters > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(['room', 'area', 'status', 'priority', 'sub', 'month'] as const).filter((k) => f[k]).map((k) => (
              <button key={k} onClick={() => set({ [k]: DEFAULT_FILTERS[k] })} className="flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                {f[k] === 'pending' ? 'Pendentes' : f[k] === 'done' ? 'Concluídos' : f[k]} <X size={13} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 px-3 pt-1">
        {list.length === 0 ? (
          <Empty icon={<PackageOpen size={30} />} title={items.length ? 'Nenhum item com esses filtros' : 'Nenhum item ainda'} text={items.length ? 'Limpe os filtros para ver todos os itens.' : 'Adicione o primeiro item ou importe sua planilha em Ajustes.'} action={items.length ? <Button variant="soft" onClick={() => filterStore.reset({ cat: f.cat })}>Limpar filtros</Button> : <Button variant="primary" onClick={() => openEditor()}><Plus size={18} /> Novo item</Button>} />
        ) : (
          groups.map((g) => (
            <section key={g.key || 'all'}>
              {g.key && (
                <h3 className="mb-1.5 mt-3 flex items-baseline justify-between px-1 text-[13px] font-bold uppercase tracking-wide text-muted">
                  <span>{g.key} <span className="font-medium normal-case">· {g.items.length}</span></span>
                  <span className="normal-case">{brl(agg(g.items).total)}</span>
                </h3>
              )}
              <div className="space-y-2">
                {g.items.map((i) => <ItemCard key={i.id} item={i} lists={lists} showCat={f.cat === 'all'} onOpen={() => openEditor(i.id)} onToggle={() => mark(i)} />)}
              </div>
            </section>
          ))
        )}
      </div>

      <button aria-label="Novo item" onClick={() => openEditor()} className="fixed right-4 z-20 grid size-14 place-items-center rounded-2xl bg-accent text-accent-ink shadow-lg active:scale-95" style={{ bottom: 'calc(var(--sab) + 76px)' }}>
        <Plus size={28} />
      </button>
    </div>
  );
}
