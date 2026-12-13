import { useNavigate } from 'react-router-dom';
import { Pencil, Wand2 } from 'lucide-react';
import { useData } from '../lib/hooks';
import { Button, Card, Pill, Progress, SectionTitle } from '../components/ui';
import { brl, brl0, parseMoney } from '../lib/format';
import { setAllCaps, setCap } from '../lib/store';
import { filterStore, usePrompt, useToast } from '../lib/ui-state';
import { NO_MONTH } from '../lib/constants';

export default function Schedule() {
  const { dash } = useData();
  const nav = useNavigate();
  const prompt = usePrompt();
  const toast = useToast();
  const rows = dash.schedule;
  const months = rows.filter((r) => r.month !== NO_MONTH);
  const planned = months.reduce((s, r) => s + r.total, 0);
  const caps = months.reduce((s, r) => s + r.cap, 0);
  const overCount = months.filter((r) => r.balance < 0).length;

  const editCap = async (month: string, cur: number) => {
    const v = await prompt({ title: `Teto de ${month}`, initial: cur ? String(cur).replace('.', ',') : '', placeholder: '0,00', inputMode: 'decimal', confirmLabel: 'Definir' });
    if (v === null) return;
    const n = parseMoney(v);
    if (n === null || n < 0) return toast('Valor inválido', 'error');
    await setCap(month, n);
  };
  const allCaps = async () => {
    const v = await prompt({ title: 'Mesmo teto para os 12 meses', placeholder: '2.000,00', inputMode: 'decimal', confirmLabel: 'Aplicar' });
    if (v === null) return;
    const n = parseMoney(v);
    if (n === null || n < 0) return toast('Valor inválido', 'error');
    await setAllCaps(n);
    toast('Tetos atualizados', 'ok');
  };
  const goMonth = (m: string) => {
    filterStore.reset({ month: m });
    nav('/itens');
  };

  return (
    <div className="px-3 pb-6 pt-3">
      <div className="grid grid-cols-3 gap-2">
        <Card className="!p-3 text-center"><p className="text-[11px] font-bold uppercase text-muted">Planejado</p><p className="text-base font-extrabold">{brl0(planned)}</p></Card>
        <Card className="!p-3 text-center"><p className="text-[11px] font-bold uppercase text-muted">Tetos</p><p className="text-base font-extrabold">{brl0(caps)}</p></Card>
        <Card className={`!p-3 text-center ${overCount ? '!border-bad' : ''}`}><p className="text-[11px] font-bold uppercase text-muted">Estouros</p><p className={`text-base font-extrabold ${overCount ? 'text-bad' : 'text-ok'}`}>{overCount} {overCount === 1 ? 'mês' : 'meses'}</p></Card>
      </div>
      <Button variant="ghost" full className="mt-3" onClick={() => void allCaps()}><Wand2 size={17} /> Definir o mesmo teto para todos os meses</Button>

      <SectionTitle>Mês a mês</SectionTitle>
      <div className="space-y-2.5">
        {rows.map((r) => {
          const isUndef = r.month === NO_MONTH;
          const ratio = r.cap > 0 ? r.total / r.cap : r.total > 0 ? 2 : 0;
          const tone = isUndef ? 'accent' : ratio > 1 ? 'bad' : ratio > 0.8 ? 'warn' : 'ok';
          return (
            <Card key={r.month} className={`!p-3.5 ${!isUndef && ratio > 1 ? '!border-bad' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <button className="text-left" onClick={() => goMonth(r.month)}>
                  <p className="text-base font-bold">{isUndef ? 'Sem mês definido' : r.month} <span className="text-xs font-medium text-muted">· {r.count} {r.count === 1 ? 'item' : 'itens'}</span></p>
                  <p className="text-xl font-extrabold">{brl(r.total)}</p>
                </button>
                {!isUndef && (
                  <button onClick={() => void editCap(r.month, r.cap)} className="flex items-center gap-1.5 rounded-xl border border-line bg-card2 px-3 py-2 text-xs" aria-label={`Editar teto de ${r.month}`}>
                    <span className="text-left"><span className="block text-[10px] font-bold uppercase text-muted">Teto</span><span className="font-bold">{brl0(r.cap)}</span></span>
                    <Pencil size={14} className="text-muted" />
                  </button>
                )}
              </div>
              {!isUndef && (
                <div className="mt-2">
                  <Progress value={Math.min(1, ratio)} tone={tone} />
                  <p className={`mt-1 text-xs font-semibold ${ratio > 1 ? 'text-bad' : 'text-muted'}`}>{r.balance < 0 ? `Estourou ${brl(-r.balance)}` : r.cap > 0 ? `Sobram ${brl(r.balance)}` : r.total > 0 ? 'Defina um teto' : 'Mês livre'}</p>
                </div>
              )}
              {r.total > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  {r.automacao > 0 && <Pill>Automação {brl0(r.automacao)}</Pill>}
                  {r.obras > 0 && <Pill>Obras {brl0(r.obras)}</Pill>}
                  {r.itens > 0 && <Pill>Itens {brl0(r.itens)}</Pill>}
                  <Pill tone="ok">Pago {brl0(r.paid)}</Pill>
                  <Pill tone="warn">Falta {brl0(r.remaining)}</Pill>
                </div>
              )}
              {!isUndef && <p className="mt-2 text-xs text-muted">Acumulado até aqui: <b className="text-ink">{brl(r.accumulated)}</b></p>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
