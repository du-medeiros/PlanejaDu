import { ChevronLeft, ChevronRight, CopyPlus, CreditCard, Pencil, Wand2 } from 'lucide-react';
import { useData } from '../lib/hooks';
import { Button, Card, Pill, Progress, SectionTitle } from '../components/ui';
import { MonthSheet } from '../components/MonthSheet';
import { brl, brl0, parseMoney } from '../lib/format';
import { copyCaps, setAllCaps, setCap, updateSettings } from '../lib/store';
import { useModals, usePrompt, useToast } from '../lib/ui-state';
import { MAX_YEAR, MIN_YEAR, NO_MONTH } from '../lib/constants';
import { previousCapYear } from '../lib/calc';

export default function Schedule() {
  const { dash, settings, caps: allCapsMap } = useData();
  const prompt = usePrompt();
  const toast = useToast();
  const { open } = useModals();
  const year = settings.year;
  const rows = dash.schedule;
  const months = rows.filter((r) => r.month !== NO_MONTH);
  const planned = months.reduce((s, r) => s + r.total, 0);
  const caps = months.reduce((s, r) => s + r.cap, 0);
  const overCount = months.filter((r) => r.balance < 0).length;

  const goYear = (y: number) => {
    if (y < MIN_YEAR || y > MAX_YEAR) return;
    void updateSettings({ year: y }, { silent: true });
  };
  const editCap = async (month: string, cur: number) => {
    const v = await prompt({ title: `Teto de ${month}`, initial: cur ? String(cur).replace('.', ',') : '', placeholder: '0,00', inputMode: 'decimal', confirmLabel: 'Definir' });
    if (v === null) return;
    const n = parseMoney(v);
    if (n === null || n < 0) return toast('Valor inválido', 'error');
    await setCap(month, n);
  };
  const allCaps = async () => {
    const v = await prompt({ title: `Mesmo teto para os 12 meses de ${year}`, placeholder: '2.000,00', inputMode: 'decimal', confirmLabel: 'Aplicar' });
    if (v === null) return;
    const n = parseMoney(v);
    if (n === null || n < 0) return toast('Valor inválido', 'error');
    await setAllCaps(n, year);
    toast('Tetos atualizados', 'ok');
  };
  const goMonth = (m: string) => open((close) => <MonthSheet month={m} onClose={close} />);

  // ano novo começa sem tetos: oferece repetir os do ano anterior
  const emptyCaps = months.every((r) => r.cap === 0);
  const prevYear = emptyCaps ? previousCapYear(allCapsMap, year) : null;
  const repeatCaps = async () => {
    if (prevYear === null) return;
    await copyCaps(prevYear, year);
    toast(`Tetos de ${prevYear} repetidos em ${year}`, 'ok');
  };

  return (
    <div className="px-3 pb-6 pt-3">
      <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-card px-2 py-1.5">
        <button aria-label="Ano anterior" onClick={() => goYear(year - 1)} className="grid size-10 place-items-center rounded-xl text-muted active:bg-card2"><ChevronLeft size={22} /></button>
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Ano do planejamento</p>
          <p className="text-xl font-extrabold leading-tight">{year}</p>
        </div>
        <button aria-label="Próximo ano" onClick={() => goYear(year + 1)} className="grid size-10 place-items-center rounded-xl text-muted active:bg-card2"><ChevronRight size={22} /></button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="!p-3 text-center"><p className="text-[11px] font-bold uppercase text-muted">Previsto</p><p className="text-base font-extrabold">{brl0(planned)}</p></Card>
        <Card className="!p-3 text-center"><p className="text-[11px] font-bold uppercase text-muted">Tetos</p><p className="text-base font-extrabold">{brl0(caps)}</p></Card>
        <Card className={`!p-3 text-center ${overCount ? '!border-bad' : ''}`}><p className="text-[11px] font-bold uppercase text-muted">Estouros</p><p className={`text-base font-extrabold ${overCount ? 'text-bad' : 'text-ok'}`}>{overCount} {overCount === 1 ? 'mês' : 'meses'}</p></Card>
      </div>
      {prevYear !== null && (
        <Button variant="soft" full className="mt-3" onClick={() => void repeatCaps()}><CopyPlus size={17} /> Repetir os tetos de {prevYear} em {year}</Button>
      )}

      <SectionTitle
        right={
          <button onClick={() => void allCaps()} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-accent active:bg-accent-soft">
            <Wand2 size={14} /> Mesmo teto p/ 12 meses
          </button>
        }
      >
        Mês a mês
      </SectionTitle>
      <div className="space-y-2.5">
        {rows.map((r) => {
          const isUndef = r.month === NO_MONTH;
          const ratio = r.cap > 0 ? r.total / r.cap : r.total > 0 ? 2 : 0;
          const tone = isUndef ? 'accent' : ratio > 1 ? 'bad' : ratio > 0.8 ? 'warn' : 'ok';
          return (
            <Card key={r.month} className={`!p-3.5 ${!isUndef && ratio > 1 ? '!border-bad' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <button className="text-left" onClick={() => goMonth(r.month)}>
                  <p className="text-base font-bold">{isUndef ? 'Sem mês definido' : r.month} <span className="text-xs font-medium text-muted">· {r.count} {r.count === 1 ? 'lançamento' : 'lançamentos'}</span></p>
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
                  {r.installmentCount > 0 && <Pill tone="accent"><CreditCard size={12} /> {r.installmentCount} {r.installmentCount === 1 ? 'parcela' : 'parcelas'}</Pill>}
                  <Pill tone="ok">Pago {brl0(r.paid)}</Pill>
                  <Pill tone="warn">Falta {brl0(r.remaining)}</Pill>
                </div>
              )}
              {!isUndef && <p className="mt-2 text-xs text-muted">Acumulado até aqui: <b className="text-ink">{brl(r.accumulated)}</b></p>}
            </Card>
          );
        })}
      </div>

      {dash.other.total > 0 && (
        <>
          <SectionTitle>Fora de {year}</SectionTitle>
          <Card className="space-y-2">
            {dash.other.years.map((o) => (
              <button key={o.year} onClick={() => goYear(o.year)} className="flex w-full items-center justify-between gap-2 text-left">
                <span className="text-sm font-semibold">{o.year} <span className="font-normal text-muted">· ver cronograma</span></span>
                <span className="text-sm font-bold">{brl(o.total)}</span>
              </button>
            ))}
            {dash.other.undefinedTotal > 0 && (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">Meses não reconhecidos</span>
                <span className="font-bold">{brl(dash.other.undefinedTotal)}</span>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
