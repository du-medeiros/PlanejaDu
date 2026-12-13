import { useMemo, useState } from 'react';
import { ExternalLink, Share2, ShoppingBag } from 'lucide-react';
import { useData } from '../lib/hooks';
import { Card, CheckCircle, Empty, Pill, Segmented, priorityTone, inputCls } from '../components/ui';
import { agg, isDone, itemTotal, monthOptions, priorityRank } from '../lib/calc';
import { brl, brl0, num } from '../lib/format';
import { useMarkPurchase } from '../components/PurchaseSheet';
import { useModals, useToast } from '../lib/ui-state';
import { ItemEditor } from '../components/ItemEditor';
import { APP_NAME, CATS, monthIndex } from '../lib/constants';
import { shareText } from '../lib/files';
import type { Item } from '../lib/types';

type Scope = 'compras' | 'obras' | 'tudo';
type Group = 'room' | 'month' | 'cat';

function usePersisted<T extends string>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try { return (sessionStorage.getItem(key) as T) || init; } catch { return init; }
  });
  return [v, (n) => { setV(n); try { sessionStorage.setItem(key, n); } catch { /* ignora */ } }];
}

export default function Checklist() {
  const { items, lists, settings } = useData();
  const { open } = useModals();
  const toast = useToast();
  const mark = useMarkPurchase();
  const [scope, setScope] = usePersisted<Scope>('pd-ck-scope', 'compras');
  const [group, setGroup] = usePersisted<Group>('pd-ck-group', 'room');
  const [room, setRoom] = usePersisted<string>('pd-ck-room', '');
  const [month, setMonth] = usePersisted<string>('pd-ck-month', '');
  const [showDone, setShowDone] = useState(false);

  const base = useMemo(
    () => items.filter((i) => (scope === 'tudo' ? true : scope === 'obras' ? i.cat === 'obras' : i.cat !== 'obras') && (!room || i.room === room) && (!month || i.month === month)),
    [items, scope, room, month],
  );
  const pending = useMemo(() => base.filter((i) => !isDone(i)).sort((a, b) => priorityRank(a.priority, lists.priorities) - priorityRank(b.priority, lists.priorities) || a.name.localeCompare(b.name, 'pt-BR')), [base, lists.priorities]);
  const done = useMemo(() => base.filter(isDone), [base]);
  const ap = agg(pending);
  const ad = agg(done);

  const groups = useMemo(() => {
    const keyOf = (i: Item) => (group === 'room' ? i.room || 'Sem cômodo' : group === 'month' ? i.month : CATS[i.cat].label);
    const m = new Map<string, Item[]>();
    for (const i of pending) (m.get(keyOf(i)) ?? m.set(keyOf(i), []).get(keyOf(i))!).push(i);
    const entries = [...m.entries()];
    if (group === 'month') entries.sort((a, b) => (monthIndex(a[0]) ?? Number.MAX_SAFE_INTEGER) - (monthIndex(b[0]) ?? Number.MAX_SAFE_INTEGER));
    else entries.sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
    return entries;
  }, [pending, group]);

  const verb = scope === 'obras' ? 'concluir' : 'comprar';

  const share = async () => {
    const titulo = scope === 'obras' ? 'Obras e pinturas' : 'Lista de compras';
    const escopo = [room || null, month || null].filter(Boolean).join(' · ');
    const linhas = [`🏠 ${APP_NAME} — ${titulo}`, escopo && `(${escopo})`, ''].filter(Boolean) as string[];
    for (const [key, its] of groups) {
      linhas.push(key.toUpperCase());
      for (const i of its) {
        const q = i.qty !== null && i.qty !== 1 ? `${num(i.qty)}× ` : '';
        linhas.push(`• ${q}${i.name} — ${brl(itemTotal(i))}`);
        if (i.url) linhas.push(`  ${i.url}`);
      }
      linhas.push(`Subtotal: ${brl(agg(its).total)}`, '');
    }
    linhas.push(`TOTAL: ${brl(ap.total)} — ${pending.length} ${pending.length === 1 ? 'item' : 'itens'}`);
    try {
      const r = await shareText(`${APP_NAME} — ${titulo}`, linhas.join('\n'));
      if (r === 'copied') toast('Lista copiada', 'ok');
    } catch (e) {
      toast((e as Error).message || 'Não foi possível compartilhar', 'error');
    }
  };

  const row = (i: Item, isDoneRow = false) => (
    <div key={i.id} className="flex items-center gap-3 px-3 py-3">
      <CheckCircle checked={isDone(i)} onToggle={() => mark(i)} label={isDone(i) ? 'Desfazer' : i.cat === 'obras' ? 'Marcar como concluído' : 'Marcar como comprado'} />
      <button className="min-w-0 flex-1 text-left" onClick={() => open((close) => <ItemEditor itemId={i.id} onClose={close} />)}>
        <span className={`block [overflow-wrap:anywhere] text-[15px] font-semibold leading-snug ${isDoneRow ? 'text-muted line-through' : ''}`}>{i.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <i className="inline-block size-2 rounded-full" style={{ background: priorityTone(i.priority, lists.priorities) }} />
          {group !== 'room' && <span>{i.room || 'Sem cômodo'} ·</span>}
          {group !== 'month' && <span>{i.month} ·</span>}
          <span>{i.qty !== null && i.qty !== 1 ? `${num(i.qty)}× ${brl(i.unit)}` : brl(itemTotal(i))}</span>
        </span>
      </button>
      <div className="text-right">
        <div className="text-sm font-bold">{brl(itemTotal(i))}</div>
        {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir loja" className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-accent" onClick={(e) => e.stopPropagation()}>loja <ExternalLink size={12} /></a>}
      </div>
    </div>
  );

  return (
    <div className="px-3 pb-6 pt-3">
      <Segmented<Scope> value={scope} onChange={setScope} options={[{ value: 'compras', label: 'Compras' }, { value: 'obras', label: 'Obras' }, { value: 'tudo', label: 'Tudo' }]} />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <select aria-label="Cômodo" className={`${inputCls} !min-h-11 !py-2`} value={room} onChange={(e) => setRoom(e.target.value)}>
          <option value="">Todos os cômodos</option>
          {lists.rooms.map((r) => <option key={r.name}>{r.name}</option>)}
        </select>
        <select aria-label="Mês" className={`${inputCls} !min-h-11 !py-2`} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Todos os meses</option>
          {monthOptions(items, settings.year).map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      <div className="mt-2"><Segmented<Group> size="sm" value={group} onChange={setGroup} options={[{ value: 'room', label: 'Por cômodo' }, { value: 'month', label: 'Por mês' }, { value: 'cat', label: 'Por categoria' }]} /></div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-navy p-4 text-white">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Falta {verb}</p>
          <p className="truncate text-[22px] font-extrabold leading-tight">{brl(ap.total)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="text-right text-xs">
            <p className="text-sm font-bold">{pending.length} {pending.length === 1 ? 'item' : 'itens'}</p>
            <p className="whitespace-nowrap opacity-70">{scope === 'obras' ? 'Concluído' : 'Comprado'} {brl0(ad.total)}</p>
          </div>
          {pending.length > 0 && (
            <button onClick={() => void share()} aria-label="Compartilhar lista" className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 text-white active:scale-95">
              <Share2 size={20} />
            </button>
          )}
        </div>
      </div>

      {pending.length === 0 ? (
        <Empty icon={<ShoppingBag size={30} />} title={base.length ? 'Tudo certo por aqui!' : 'Nada para esta seleção'} text={base.length ? `Não há nada pendente para ${verb}.` : 'Ajuste os filtros ou adicione itens na aba Itens.'} />
      ) : (
        groups.map(([key, its]) => (
          <section key={key} className="mt-4">
            <h3 className="mb-1.5 flex items-baseline justify-between px-1 text-[13px] font-bold uppercase tracking-wide text-muted">
              <span>{key} <span className="font-medium normal-case">· {its.length}</span></span>
              <span className="normal-case">{brl(agg(its).total)}</span>
            </h3>
            <Card className="divide-y divide-line !p-0">{its.map((i) => row(i))}</Card>
          </section>
        ))
      )}

      {done.length > 0 && (
        <div className="mt-5">
          <button onClick={() => setShowDone((v) => !v)} className="flex w-full items-center justify-between px-1 text-sm font-semibold text-muted" aria-expanded={showDone}>
            <span>{scope === 'obras' ? 'Já concluídos' : 'Já comprados'} ({done.length})</span>
            <Pill tone="ok">{brl(ad.total)}</Pill>
          </button>
          {showDone && <Card className="mt-2 divide-y divide-line !p-0">{done.map((i) => row(i, true))}</Card>}
        </div>
      )}
    </div>
  );
}
