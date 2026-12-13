import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useData } from '../lib/hooks';
import { matchesText } from '../lib/filter';
import { ItemCard } from './ItemCard';
import { useMarkPurchase } from './PurchaseSheet';
import { brl } from '../lib/format';
import { itemTotal } from '../lib/calc';
import { Empty } from './ui';

export function SearchOverlay({ onClose, onOpenItem }: { onClose: () => void; onOpenItem: (id: string) => void }) {
  const { items, lists } = useData();
  const [q, setQ] = useState('');
  const mark = useMarkPurchase();
  const hits = useMemo(() => (q.trim() ? items.filter((i) => matchesText(i, q)) : []), [items, q]);
  return (
    <div className="anim-fade flex h-full flex-col bg-bg">
      <div className="flex items-center gap-2 bg-navy px-2 pb-3 text-white" style={{ paddingTop: 'calc(var(--sat) + 10px)' }}>
        <button aria-label="Voltar" onClick={onClose} className="grid size-11 place-items-center rounded-full active:bg-white/10"><ArrowLeft size={22} /></button>
        <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar item, cômodo, loja, observação…" className="min-h-11 flex-1 rounded-xl bg-white/15 px-3 text-white outline-none placeholder:text-white/60" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {!q.trim() ? (
          <Empty icon={<Search size={28} />} title="Busca global" text="Procura em todos os itens de Automação, Obras e Pinturas e Itens da Casa." />
        ) : hits.length === 0 ? (
          <Empty icon={<Search size={28} />} title="Nada encontrado" text={`Nenhum item com “${q}”.`} />
        ) : (
          <>
            <p className="mb-2 px-1 text-sm text-muted">{hits.length} {hits.length === 1 ? 'resultado' : 'resultados'} · {brl(hits.reduce((s, i) => s + itemTotal(i), 0))}</p>
            <div className="space-y-2">
              {hits.map((i) => <ItemCard key={i.id} item={i} lists={lists} showCat onOpen={() => onOpenItem(i.id)} onToggle={() => mark(i)} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
