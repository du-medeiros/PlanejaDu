import { useState } from 'react';
import { CreditCard, Wallet } from 'lucide-react';
import { Button, Field, Sheet, inputCls } from './ui';
import type { Item } from '../lib/types';
import { isDone, itemTotal } from '../lib/calc';
import { brl, parseMoney, stamp } from '../lib/format';
import { markDone, toggleDone } from '../lib/store';
import { useModals, useToast } from '../lib/ui-state';

const INSTALLMENT_OPTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 24, 36, 48];

/** Confirmação rápida ao marcar: foi o preço previsto ou outro? */
export function PurchaseSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const toast = useToast();
  const obra = item.cat === 'obras';
  const prev = itemTotal(item);
  const [valor, setValor] = useState('');
  const [data, setData] = useState(stamp());
  const [inst, setInst] = useState(item.installments && item.installments > 1 ? String(item.installments) : '');
  const [instValue, setInstValue] = useState(item.installmentValue ? String(item.installmentValue).replace('.', ',') : '');
  const [busy, setBusy] = useState(false);

  const digitado = parseMoney(valor);
  const pago = digitado ?? prev;
  const dif = pago - prev;
  const parcelas = Math.round(parseMoney(inst) ?? 1);
  const parcelaManual = parcelas > 1 ? parseMoney(instValue) : null;
  const parcelaValor = parcelaManual ?? pago / parcelas;
  const juros = parcelaManual ? Math.round((parcelaManual * parcelas - pago) * 100) / 100 : 0;

  const confirmar = async () => {
    setBusy(true);
    try {
      await markDone(item.id, pago, data, parcelas, parcelas > 1 ? parseMoney(instValue) : null);
      toast(obra ? 'Marcado como concluído' : `Comprado por ${brl(pago)}`, 'ok');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={obra ? 'Marcar como concluído' : 'Marcar como comprado'}
      tall={false}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" full disabled={busy} onClick={() => void confirmar()}>
            {digitado === null ? `Foi o previsto · ${brl(prev)}` : `Confirmar · ${brl(pago)}`}
          </Button>
        </div>
      }
    >
      <p className="[overflow-wrap:anywhere] text-[15px] font-semibold">{item.name}</p>
      <div className="mb-4 mt-2 flex items-center justify-between rounded-xl bg-accent-soft px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-accent"><Wallet size={16} /> {obra ? 'Orçado' : 'Previsto'}</span>
        <span className="text-lg font-bold text-accent">{brl(prev)}</span>
      </div>

      <Field label={obra ? 'Custou outro valor (R$)' : 'Paguei outro valor (R$)'} hint="Deixe vazio se saiu pelo valor previsto.">
        <input className={inputCls} inputMode="decimal" autoFocus value={valor} onChange={(e) => setValor(e.target.value)} placeholder={brl(prev).replace('R$ ', '')} />
      </Field>
      {digitado !== null && dif !== 0 && (
        <p className={`-mt-1 mb-3 text-xs font-semibold ${dif > 0 ? 'text-bad' : 'text-ok'}`}>
          {dif > 0 ? `Passou ${brl(dif)} do previsto` : `Economia de ${brl(-dif)}`}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={obra ? 'Data da conclusão' : 'Data da compra'}>
          <input className={inputCls} type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
        <Field label="Parcelas">
          <select className={inputCls} value={inst || '1'} onChange={(e) => setInst(e.target.value === '1' ? '' : e.target.value)}>
            <option value="1">À vista</option>
            {INSTALLMENT_OPTS.map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </Field>
      </div>
      {parcelas > 1 && (
        <>
          <Field label="Valor de cada parcela (R$)" hint="Preencha quando há juros. Vazio divide o valor sem juros.">
            <input className={inputCls} inputMode="decimal" value={instValue} onChange={(e) => setInstValue(e.target.value)} placeholder={brl(pago / parcelas).replace('R$ ', '')} />
          </Field>
          <p className="-mt-1 flex items-center gap-1.5 text-xs text-muted">
            <CreditCard size={13} /> {parcelas}× de <b className="text-ink">{brl(parcelaValor)}</b> a partir de {item.month}
            {juros > 0 && <span className="font-semibold text-warn">· juros de {brl(juros)}</span>}
          </p>
        </>
      )}
    </Sheet>
  );
}

/** Marca/desmarca: desmarcar é direto, marcar passa pela confirmação de preço. */
export function useMarkPurchase(): (item: Item) => void {
  const { open } = useModals();
  return (item: Item) => {
    if (isDone(item)) {
      void toggleDone(item.id);
      return;
    }
    open((close) => <PurchaseSheet item={item} onClose={close} />);
  };
}
