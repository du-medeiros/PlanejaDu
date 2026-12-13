import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronRight, PiggyBank, ShoppingCart, Wallet } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useChartColors, useData } from '../lib/hooks';
import { Card, Progress, SectionTitle } from '../components/ui';
import { brl, brl0, pct } from '../lib/format';
import { filterStore } from '../lib/ui-state';
import { NO_MONTH } from '../lib/constants';
import { isDone, itemTotal } from '../lib/calc';
import { useModals } from '../lib/ui-state';
import { ItemEditor } from '../components/ItemEditor';
import { IS_DEMO } from '../data/seed';

function Ring({ value, onDark = false, size = 76 }: { value: number; onDark?: boolean; size?: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const track = onDark ? 'rgba(255,255,255,.22)' : 'var(--line)';
  const arc = onDark ? '#2FB5AC' : 'var(--accent)';
  const ink = onDark ? '#ffffff' : 'var(--ink)';
  return (
    <svg viewBox="0 0 76 76" className="shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${pct(value)} concluído`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke={track} strokeWidth="8" />
      <circle cx="38" cy="38" r={r} fill="none" stroke={arc} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, value))} transform="rotate(-90 38 38)" style={{ transition: 'stroke-dashoffset .6s' }} />
      <text x="38" y="43" textAnchor="middle" fontSize="16" fontWeight="700" fill={ink}>{pct(value)}</text>
    </svg>
  );
}

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: string }) {
  return (
    <Card className="!p-3.5">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
        <span className={tone ?? 'text-accent'}>{icon}</span>
        {label}
      </div>
      <p className="mt-1.5 text-lg font-extrabold leading-tight tracking-tight sm:text-[22px]">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{sub}</p>
    </Card>
  );
}

export default function Dashboard({ dark }: { dark: boolean }) {
  const { dash, items, settings, history } = useData();
  const nav = useNavigate();
  const { open } = useModals();
  const colors = useChartColors(dark);
  const [allRooms, setAllRooms] = useState(false);
  const t = dash.total;

  const go = (f: Parameters<typeof filterStore.reset>[0], path = '/itens') => {
    filterStore.reset(f);
    nav(path);
  };

  const rooms = useMemo(() => [...dash.rooms].filter((r) => allRooms || r.total > 0).sort((a, b) => b.total - a.total), [dash.rooms, allRooms]);
  const maxRoom = Math.max(1, ...rooms.map((r) => r.total));
  const platforms = dash.platforms.filter((p) => p.total > 0).sort((a, b) => b.total - a.total);
  const over = dash.schedule.filter((m) => m.month !== NO_MONTH && m.balance < 0);
  const undef = dash.schedule.find((m) => m.month === NO_MONTH);
  const biggest = useMemo(() => items.filter((i) => !isDone(i)).sort((a, b) => itemTotal(b) - itemTotal(a)).slice(0, 5), [items]);
  const months = dash.schedule.filter((m) => m.month !== NO_MONTH).map((m) => ({ ...m, label: m.month.split('/')[0] }));
  const MES_ABBR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const evolucao = useMemo(
    () => history.map((h) => ({ ...h, label: `${MES_ABBR[Number(h.ym.slice(5, 7)) - 1]}/${h.ym.slice(2, 4)}` })),
    [history], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const tooltipStyle = { background: colors.card, border: `1px solid ${colors.line}`, borderRadius: 12, color: colors.ink, fontSize: 13 };

  if (items.length === 0) {
    return (
      <div className="grid place-items-center px-6 py-16 text-center">
        <div className="mb-3 grid size-16 place-items-center rounded-full bg-accent-soft text-accent"><PiggyBank size={30} /></div>
        <p className="text-lg font-bold">Nada planejado ainda</p>
        <p className="mt-1 max-w-xs text-sm text-muted">Toque no “+” na aba Itens para adicionar o primeiro item ou importe sua planilha em Ajustes.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-3 pb-6 pt-3">
      {IS_DEMO && (
        <p className="rounded-2xl bg-warn-soft px-4 py-2.5 text-center text-xs font-semibold text-warn">
          Versão de demonstração · dados fictícios, pode mexer à vontade
        </p>
      )}
      <section
        className="rounded-2xl p-4 text-white shadow-[0_6px_18px_-8px_rgba(16,24,40,.45)]"
        style={{ background: 'linear-gradient(135deg, #1B2A4A 0%, #233863 100%)' }}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-white/60">
              <Wallet size={14} /> Orçamento {settings.year}
            </p>
            <p className="mt-1 truncate text-2xl font-extrabold leading-tight tracking-tight sm:text-[28px]">{brl(t.total)}</p>
            <p className="mt-0.5 text-xs text-white/70">{t.count} itens / serviços</p>
          </div>
          <Ring value={t.pct} onDark size={72} />
        </div>
        <div className="mt-3.5">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={Math.round(t.pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Realizado do orçamento">
            <div className="rounded-full bg-[#2FB5AC] transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, t.pct * 100))}%` }} />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
            <span className="text-white/70">Realizado <b className="text-sm font-bold text-white">{brl(t.done)}</b></span>
            <span className="text-white/70">Falta <b className="text-sm font-bold text-white">{brl(t.pending)}</b></span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Kpi
          icon={<CheckCircle2 size={15} />}
          label="Já realizado"
          value={brl(t.done)}
          sub={t.diff < 0 ? `${brl(-t.diff)} abaixo do previsto` : t.diff > 0 ? `${brl(t.diff)} acima do previsto` : 'Comprado / concluído'}
          tone="text-ok"
        />
        <Kpi icon={<ShoppingCart size={15} />} label="Falta investir" value={brl(t.pending)} sub="Saldo pendente" tone="text-warn" />
      </div>

      {(over.length > 0 || (undef && undef.total > 0) || dash.other.total > 0) && (
        <div className="space-y-2">
          {over.slice(0, 3).map((m) => (
            <button key={m.month} onClick={() => nav('/cronograma')} className="flex w-full items-center gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-left text-bad">
              <AlertTriangle size={20} className="shrink-0" />
              <span className="flex-1 text-sm font-semibold">{m.month} passou do teto em {brl(-m.balance)}</span>
              <ChevronRight size={18} />
            </button>
          ))}
          {over.length > 3 && (
            <button onClick={() => nav('/cronograma')} className="flex w-full items-center gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-left text-bad">
              <AlertTriangle size={20} className="shrink-0" />
              <span className="flex-1 text-sm font-semibold">mais {over.length - 3} {over.length - 3 === 1 ? 'mês acima do teto' : 'meses acima do teto'}</span>
              <ChevronRight size={18} />
            </button>
          )}
          {undef && undef.total > 0 && (
            <button onClick={() => go({ month: NO_MONTH, status: 'pending' })} className="flex w-full items-center gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-left text-warn">
              <CalendarClock size={20} className="shrink-0" />
              <span className="flex-1 text-sm font-semibold">{brl(undef.total)} ({undef.count} itens) ainda sem mês definido</span>
              <ChevronRight size={18} />
            </button>
          )}
          {dash.other.total > 0 && (
            <button onClick={() => nav('/cronograma')} className="flex w-full items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-left text-accent">
              <CalendarClock size={20} className="shrink-0" />
              <span className="flex-1 text-sm font-semibold">{brl(dash.other.total)} em meses fora de {settings.year}</span>
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      )}

      <SectionTitle>Resumo por frente</SectionTitle>
      <Card className="space-y-4">
        {dash.fronts.map((f) => (
          <button key={f.key} className="block w-full text-left" onClick={() => go(f.key === 'pinturas' ? { cat: 'obras', sub: 'Pintura' } : { cat: f.key as 'automacao' | 'obras' | 'itens' })}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{f.label} <span className="font-normal text-muted">· {f.count}</span></span>
              <span className="text-sm font-bold">{brl(f.total)}</span>
            </div>
            <Progress value={f.pct} tone={f.pct >= 1 ? 'ok' : 'accent'} />
            <div className="mt-1 flex justify-between text-xs text-muted">
              <span>Realizado {brl(f.done)}</span>
              <span>Falta {brl(f.pending)} · {pct(f.pct)}</span>
            </div>
          </button>
        ))}
      </Card>

      <SectionTitle>Interna vs. área externa</SectionTitle>
      <Card className="flex items-center gap-3">
        <div className="h-36 w-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={dash.areas} dataKey="total" nameKey="area" innerRadius={38} outerRadius={64} paddingAngle={2} stroke="none" onClick={(d) => go({ area: (d as unknown as { area: 'Interna' | 'Externa' }).area })}>
                {dash.areas.map((a, i) => <Cell key={a.area} fill={i === 0 ? colors.c1 : colors.c3} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => brl(Number(v))} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          {dash.areas.map((a, i) => (
            <button key={a.area} className="block w-full text-left" onClick={() => go({ area: a.area })}>
              <div className="flex items-center gap-2 text-sm font-semibold"><span className="size-3 rounded-sm" style={{ background: i === 0 ? colors.c1 : colors.c3 }} />{a.area} <span className="font-normal text-muted">{pct(a.share)}</span></div>
              <div className="text-base font-bold">{brl(a.total)}</div>
              <div className="text-xs text-muted">Falta {brl(a.pending)}</div>
            </button>
          ))}
        </div>
      </Card>

      <SectionTitle right={<button className="text-xs font-semibold text-accent" onClick={() => setAllRooms((v) => !v)}>{allRooms ? 'Só com itens' : 'Mostrar todos'}</button>}>Investimento por cômodo</SectionTitle>
      <Card className="space-y-3.5">
        <div className="flex flex-wrap gap-3 text-xs text-muted">
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: colors.c1 }} />Automação</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: colors.c2 }} />Obras/Pintura</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: colors.c3 }} />Itens</span>
        </div>
        {rooms.map((r) => (
          <button key={r.room} className="block w-full text-left" onClick={() => go({ room: r.room })}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-semibold">{r.room} <span className="text-xs font-normal text-muted">{r.area}</span></span>
              <span className="text-sm font-bold">{brl0(r.total)}</span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-line/60" style={{ width: `${Math.max(4, (r.total / maxRoom) * 100)}%` }}>
              {[[r.automacao, colors.c1], [r.obras, colors.c2], [r.itens, colors.c3]].map(([v, c], i) => <div key={i} style={{ width: `${r.total ? ((v as number) / r.total) * 100 : 0}%`, background: c as string }} />)}
            </div>
            <div className="mt-0.5 text-xs text-muted">Realizado {brl0(r.done)} · Falta {brl0(r.pending)} · {pct(r.pct)}</div>
          </button>
        ))}
      </Card>

      {platforms.length > 0 && (
        <>
          <SectionTitle>Automação por plataforma</SectionTitle>
          <Card className="!px-2">
            <div style={{ height: 34 * platforms.length + 24 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platforms} layout="vertical" margin={{ left: 4, right: 16, top: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={118} tick={{ fill: colors.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => brl(Number(v))} cursor={{ fill: 'transparent' }} />
                  <Bar dataKey="total" radius={6} fill={colors.c1} label={{ position: 'right', fill: colors.ink, fontSize: 11, formatter: (v: unknown) => brl0(Number(v)) }} onClick={(d) => go({ cat: 'automacao', sub: (d as unknown as { name: string }).name })} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      <SectionTitle right={<button className="text-xs font-semibold text-accent" onClick={() => nav('/cronograma')}>Ver cronograma</button>}>Cronograma 2027 vs. teto</SectionTitle>
      <Card className="!px-1 !pt-3">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={months} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={colors.line} />
              <XAxis dataKey="label" interval={0} tick={{ fill: colors.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis width={42} tick={{ fill: colors.muted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => brl(Number(v))} cursor={{ fill: colors.line, opacity: 0.3 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="automacao" name="Automação" stackId="a" fill={colors.c1} />
              <Bar dataKey="obras" name="Obras" stackId="a" fill={colors.c2} />
              <Bar dataKey="itens" name="Itens" stackId="a" fill={colors.c3} radius={[4, 4, 0, 0]} />
              <Line dataKey="cap" name="Teto" type="stepAfter" stroke={colors.bad} strokeWidth={2} strokeDasharray="5 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {evolucao.length > 1 && (
        <>
          <SectionTitle>Evolução do gasto</SectionTitle>
          <Card className="!px-1 !pt-3">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolucao} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={colors.line} />
                  <XAxis dataKey="label" tick={{ fill: colors.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis width={42} tick={{ fill: colors.muted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [brl(Number(v)), n === 'spent' ? 'Realizado' : 'Falta']} />
                  <Area type="monotone" dataKey="spent" name="spent" stroke={colors.ok} fill={colors.ok} fillOpacity={0.25} strokeWidth={2} />
                  <Area type="monotone" dataKey="pending" name="pending" stroke={colors.warn} fill={colors.warn} fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-1 pt-2 text-xs text-muted">
              <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: colors.ok }} />Realizado</span>
              <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: colors.warn }} />Falta</span>
              <span>· um ponto por mês de uso</span>
            </p>
          </Card>
        </>
      )}

      {biggest.length > 0 && (
        <>
          <SectionTitle>Maiores pendências</SectionTitle>
          <Card className="divide-y divide-line !p-0">
            {biggest.map((i) => (
              <button key={i.id} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left" onClick={() => open((close) => <ItemEditor itemId={i.id} onClose={close} />)}>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold">{i.name}</span><span className="text-xs text-muted">{i.room || 'Sem cômodo'} · {i.month}</span></span>
                <span className="shrink-0 text-sm font-bold">{brl(itemTotal(i))}</span>
              </button>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}
