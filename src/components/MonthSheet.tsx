import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, ListFilter } from 'lucide-react';
import { Button, Card, Empty, Pill, Progress, Sheet, statusTone } from './ui';
import { useData } from '../lib/hooks';
import { itemCost, monthCharges } from '../lib/calc';
import { brl, brl0, num } from '../lib/format';
import { NO_MONTH } from '../lib/constants';
import { filterStore, useModals } from '../lib/ui-state';
import { ItemEditor } from './ItemEditor';

/** Lançamentos de um mês: compras daquele mês + parcelas que caem nele. */
export function MonthSheet({ month, onClose }: { month: string; onClose: () => void }) {
  const { items, dash } = useData();
  const { open } = useModals();
  const nav = useNavigate();
  const row = dash.schedule.find((r) => r.month === month);
  const charges = useMemo(() => monthCharges(items, month), [items, month]);
  const isUndef = month === NO_MONTH;
  const ratio = row && row.cap > 0 ? row.total / row.cap : 0;

  const verItens = () => {
    filterStore.reset({ month });
    nav('/itens');
    onClose();
  };

  return (
    <Sheet
      title={isUndef ? 'Sem mês definido' : `Lançamentos de ${month}`}
      tall={charges.length > 4}
      onClose={onClose}
      footer={<Button variant="ghost" full onClick={verItens}><ListFilter size={17} /> Ver estes itens na aba Itens</Button>}
    >
      {row && (
        <Card className="mb-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-muted">Total do mês</span>
            <span className="text-xl font-extrabold">{brl(row.total)}</span>
          </div>
          {!isUndef && (
            <>
              <div className="mt-2"><Progress value={Math.min(1, ratio)} tone={row.balance < 0 ? 'bad' : ratio > 0.8 ? 'warn' : 'ok'} /></div>
              <p className={`mt-1 text-xs font-semibold ${row.balance < 0 ? 'text-bad' : 'text-muted'}`}>
                {row.cap > 0 ? (row.balance < 0 ? `Estourou ${brl(-row.balance)} do teto de ${brl0(row.cap)}` : `Sobram ${brl(row.balance)} do teto de ${brl0(row.cap)}`) : 'Sem teto definido'}
              </p>
            </>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill tone="ok">Pago {brl0(row.paid)}</Pill>
            <Pill tone="warn">Falta {brl0(row.remaining)}</Pill>
            {row.installmentCount > 0 && <Pill tone="accent"><CreditCard size={12} /> {row.installmentCount} {row.installmentCount === 1 ? 'parcela' : 'parcelas'}</Pill>}
          </div>
        </Card>
      )}

      {charges.length === 0 ? (
        <Empty icon={<CreditCard size={28} />} title="Nenhum lançamento neste mês" text="Defina o mês previsto dos itens para eles aparecerem aqui." />
      ) : (
        <Card className="divide-y divide-line !p-0">
          {charges.map(({ item, charge }) => (
            <button
              key={`${item.id}-${charge.part}`}
              onClick={() => open((close) => <ItemEditor itemId={item.id} onClose={close} />)}
              className="flex w-full items-start gap-3 px-3.5 py-3 text-left active:bg-card2"
            >
              <span className="min-w-0 flex-1">
                <span className="block [overflow-wrap:anywhere] text-[15px] font-semibold leading-snug">{item.name}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {item.room || 'Sem cômodo'}
                  {item.qty !== null && item.qty !== 1 && ` · ${num(item.qty)}× ${brl(item.unit)}`}
                  {charge.parts > 1 && ` · compra em ${item.month}`}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <Pill tone={statusTone(item.status)}>{item.status}</Pill>
                  {charge.parts > 1 && <Pill tone="accent"><CreditCard size={12} /> parcela {charge.part}/{charge.parts}</Pill>}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[15px] font-bold">{brl(charge.value)}</span>
                {charge.parts > 1 && <span className="block text-[11px] text-muted">de {brl(itemCost(item))}</span>}
              </span>
            </button>
          ))}
        </Card>
      )}
    </Sheet>
  );
}
