import { CreditCard, Link2, MessageSquare, Paperclip } from 'lucide-react';
import type { Item, Lists } from '../lib/types';
import { installmentsOf, itemCost, itemDiff, isDone } from '../lib/calc';
import { brl, num } from '../lib/format';
import { CheckCircle, Pill, priorityTone, statusTone } from './ui';
import { CATS } from '../lib/constants';

export function ItemCard({ item, lists, onOpen, onToggle, showCat }: { item: Item; lists: Lists; onOpen: () => void; onToggle: () => void; showCat?: boolean }) {
  const done = isDone(item);
  const sub = item.cat === 'automacao' ? item.platform : item.subtype;
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()} className="flex gap-3 rounded-2xl border border-line bg-card p-3 text-left active:bg-card2">
      <div className="pt-0.5">
        <CheckCircle checked={done} onToggle={onToggle} label={done ? 'Marcar como pendente' : item.cat === 'obras' ? 'Marcar como concluído' : 'Marcar como comprado'} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={`line-clamp-2 min-w-0 [overflow-wrap:anywhere] text-[15px] font-semibold leading-snug ${done ? 'text-muted line-through decoration-1' : ''}`}>{item.name}</p>
          <div className="shrink-0 text-right">
            <p className="text-[15px] font-bold">{brl(itemCost(item))}</p>
            {itemDiff(item) !== 0 && (
              <p className={`text-[11px] font-semibold ${itemDiff(item) < 0 ? 'text-ok' : 'text-bad'}`}>
                {itemDiff(item) < 0 ? '−' : '+'}{brl(Math.abs(itemDiff(item)))}
              </p>
            )}
          </div>
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <span className="inline-block size-2 rounded-full" style={{ background: priorityTone(item.priority, lists.priorities) }} aria-label={`Prioridade ${item.priority}`} />
          <span className="font-medium">{item.room || 'Sem cômodo'}</span>
          <span>· {item.area}</span>
          {sub && <span>· {sub}</span>}
          {item.qty !== null && item.qty !== 1 && <span>· {num(item.qty)}× {brl(item.unit)}</span>}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Pill tone={statusTone(item.status)}>{item.status}</Pill>
          <Pill>{item.month}</Pill>
          {showCat && <Pill tone="accent">{CATS[item.cat].short}</Pill>}
          {installmentsOf(item) > 1 && <Pill tone="accent"><CreditCard size={12} /> {installmentsOf(item)}× {brl(itemCost(item) / installmentsOf(item))}</Pill>}
          {item.url && <Link2 size={15} className="text-muted" aria-label="Tem link" />}
          {(item.attachments?.length || item.photoId) && (
            <span className="flex items-center gap-0.5 text-xs text-muted" aria-label="Tem anexos"><Paperclip size={15} />{(item.attachments?.length ?? 1) > 1 ? item.attachments!.length : ''}</span>
          )}
          {item.notes && <MessageSquare size={15} className="text-muted" aria-label="Tem observações" />}
        </div>
      </div>
    </div>
  );
}
