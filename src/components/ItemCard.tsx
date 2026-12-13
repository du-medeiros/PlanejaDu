import { Link2, MessageSquare, Paperclip } from 'lucide-react';
import type { Item, Lists } from '../lib/types';
import { installmentsOf, itemCost, itemDiff, isDone } from '../lib/calc';
import { brl, num } from '../lib/format';
import { CheckCircle, Pill, priorityTone, statusTone } from './ui';
import { CATS } from '../lib/constants';

export function ItemCard({ item, lists, onOpen, onToggle, showCat }: { item: Item; lists: Lists; onOpen: () => void; onToggle: () => void; showCat?: boolean }) {
  const done = isDone(item);
  const sub = item.cat === 'automacao' ? item.platform : item.subtype;
  const parcelas = installmentsOf(item);
  const dif = itemDiff(item);
  const anexos = item.attachments?.length ?? (item.photoId ? 1 : 0);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
      className={`relative flex gap-3 overflow-hidden rounded-2xl border border-line bg-card py-3 pl-4 pr-3 text-left transition active:bg-card2 ${done ? 'opacity-70' : ''}`}
    >
      {/* barra de prioridade */}
      <span
        aria-label={item.priority ? `Prioridade ${item.priority}` : undefined}
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ background: priorityTone(item.priority, lists.priorities) }}
      />
      <div className="pt-0.5">
        <CheckCircle checked={done} onToggle={onToggle} label={done ? 'Marcar como pendente' : item.cat === 'obras' ? 'Marcar como concluído' : 'Marcar como comprado'} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={`line-clamp-2 min-w-0 [overflow-wrap:anywhere] text-[15px] font-semibold leading-snug ${done ? 'text-muted line-through decoration-1' : ''}`}>{item.name}</p>
          <div className="shrink-0 text-right">
            <p className="text-[15px] font-bold">{brl(itemCost(item))}</p>
            {dif !== 0 && (
              <p className={`text-[11px] font-semibold ${dif < 0 ? 'text-ok' : 'text-bad'}`}>
                {dif < 0 ? '−' : '+'}{brl(Math.abs(dif))}
              </p>
            )}
          </div>
        </div>

        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          {showCat && <span className="font-semibold uppercase tracking-wide text-accent">{CATS[item.cat].short} ·</span>}
          <span className="font-medium">{item.room || 'Sem cômodo'}</span>
          <span>· {item.area}</span>
          {sub && <span>· {sub}</span>}
          {item.qty !== null && item.qty !== 1 && <span>· {num(item.qty)}× {brl(item.unit)}</span>}
          {parcelas > 1 && <span>· {parcelas}× {brl(itemCost(item) / parcelas)}</span>}
        </p>

        <div className="mt-2 flex items-center gap-1.5">
          <Pill tone={statusTone(item.status)}>{item.status}</Pill>
          <Pill>{item.month}</Pill>
          <span className="ml-auto flex shrink-0 items-center gap-2 text-muted">
            {item.url && <Link2 size={15} aria-label="Tem link" />}
            {anexos > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] font-semibold" aria-label={`${anexos} ${anexos === 1 ? 'anexo' : 'anexos'}`}>
                <Paperclip size={15} />{anexos > 1 ? anexos : ''}
              </span>
            )}
            {item.notes && <MessageSquare size={15} aria-label="Tem observações" />}
          </span>
        </div>
      </div>
    </div>
  );
}
