import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { DONE_PURCHASE, DONE_WORK, PENDING_PURCHASE } from '../lib/constants';
import { pct as fmtPct } from '../lib/format';

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,.04)] ${className}`}>{children}</div>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between px-1 first:mt-0">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted">{children}</h2>
      {right}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft'; full?: boolean };
export function Button({ variant = 'soft', full, className = '', ...p }: BtnProps) {
  const v = {
    primary: 'bg-accent text-accent-ink font-semibold',
    soft: 'bg-accent-soft text-accent font-semibold',
    ghost: 'border border-line text-ink font-medium',
    danger: 'bg-bad-soft text-bad font-semibold',
  }[variant];
  return <button {...p} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[15px] transition active:scale-[.98] disabled:opacity-50 ${v} ${full ? 'w-full' : ''} ${className}`} />;
}

export function Progress({ value, tone = 'accent', height = 8 }: { value: number; tone?: 'accent' | 'ok' | 'warn' | 'bad'; height?: number }) {
  const bg = { accent: 'bg-accent', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone];
  return (
    <div className="overflow-hidden rounded-full bg-line/70" style={{ height }} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${bg} transition-[width] duration-500`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </div>
  );
}

export function Pill({ children, tone = 'muted' }: { children: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'accent' | 'muted' }) {
  const c = {
    ok: 'bg-ok-soft text-ok',
    warn: 'bg-warn-soft text-warn',
    bad: 'bg-bad-soft text-bad',
    accent: 'bg-accent-soft text-accent',
    muted: 'bg-card2 text-muted border border-line',
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${c}`}>{children}</span>;
}

export function statusTone(status: string): 'ok' | 'warn' | 'accent' | 'muted' {
  if (status === DONE_PURCHASE || status === DONE_WORK) return 'ok';
  if (status === PENDING_PURCHASE || status === 'Orçando') return 'warn';
  if (status === 'Em Andamento') return 'accent';
  return 'muted';
}

export function priorityTone(p: string, priorities: string[]): string {
  const i = priorities.indexOf(p);
  return ['var(--bad)', 'var(--warn)', 'var(--ok)'][i] ?? 'var(--muted)';
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md' }) {
  return (
    <div role="tablist" className="flex gap-1 rounded-xl bg-card2 p-1 ring-1 ring-line">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={`flex-1 rounded-lg px-3 ${size === 'sm' ? 'py-1.5 text-[13px]' : 'py-2 text-sm'} font-semibold transition ${value === o.value ? 'bg-accent text-accent-ink shadow-sm' : 'text-muted'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CheckCircle({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`grid size-8 shrink-0 place-items-center rounded-full border-2 transition active:scale-90 ${checked ? 'border-ok bg-ok text-white dark:text-black' : 'border-line bg-card2 text-transparent'}`}
    >
      <Check size={18} strokeWidth={3} />
    </button>
  );
}

export function Sheet({ title, onClose, children, footer, tall = true }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  return (
    <div className="anim-fade flex h-full flex-col justify-end bg-black/50 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`anim-sheet flex flex-col overflow-hidden rounded-t-3xl bg-bg shadow-2xl ${tall ? 'h-[94%]' : 'max-h-[88%]'}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-center bg-card pb-1 pt-2.5" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        <div className="flex items-center justify-between border-b border-line bg-card px-4 pb-3 pt-1">
          <h2 className="text-lg font-bold">{title}</h2>
          <button aria-label="Fechar" onClick={onClose} className="grid size-10 place-items-center rounded-full text-muted active:bg-card2"><X size={22} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="border-t border-line bg-card px-4 pt-3" style={{ paddingBottom: 'calc(var(--sab) + 12px)' }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[13px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
export const inputCls = 'w-full rounded-xl border border-line bg-card px-3 py-3 outline-none focus:border-accent min-h-12';

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-14 text-center">
      <div className="mb-3 grid size-16 place-items-center rounded-full bg-accent-soft text-accent">{icon}</div>
      <p className="text-base font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Money = ({ children }: { children: ReactNode }) => <span className="font-semibold tabular-nums">{children}</span>;
export const PctText = ({ v }: { v: number }) => <span className="tabular-nums">{fmtPct(v)}</span>;
