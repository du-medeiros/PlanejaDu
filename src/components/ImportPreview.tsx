import { useMemo, useState } from 'react';
import { AlertTriangle, FilePlus2, Files, RefreshCw, Trash2 } from 'lucide-react';
import { Button, Sheet } from './ui';
import { planImport, type ImportMode, type ParsedWorkbook } from '../lib/xlsx-import';
import { useData } from '../lib/hooks';
import { brl } from '../lib/format';
import { itemTotal } from '../lib/calc';

export function ImportPreview({ fileName, parsed, onCancel, onApply }: { fileName: string; parsed: ParsedWorkbook; onCancel: () => void; onApply: (mode: ImportMode, plan: ReturnType<typeof planImport>) => Promise<void> }) {
  const { items, lists, caps, settings } = useData();
  const [mode, setMode] = useState<ImportMode>('merge');
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => planImport(parsed, { items, lists, caps }, mode), [parsed, items, lists, caps, mode]);
  const fileTotal = parsed.items.reduce((s, i) => s + itemTotal(i as never), 0);
  const nothing = !plan.add.length && !plan.update.length && !plan.remove.length && !plan.listAdds.length && !plan.capChanges;

  const stat = (icon: React.ReactNode, n: number, label: string, tone: string) => (
    <div className={`rounded-2xl p-3 ${tone}`}>
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">{icon}{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{n}</div>
    </div>
  );

  return (
    <Sheet
      title="Importar do Excel"
      onClose={onCancel}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
          <Button variant="primary" full disabled={busy || nothing} onClick={async () => { setBusy(true); try { await onApply(mode, plan); } finally { setBusy(false); } }}>
            {nothing ? 'Nada a importar' : mode === 'merge' ? 'Mesclar dados' : 'Substituir dados'}
          </Button>
        </div>
      }
    >
      <p className="text-sm text-muted">Arquivo <b className="text-ink">{fileName}</b> · {parsed.items.length} itens · {brl(fileTotal)}</p>
      <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted">{parsed.sheets.map((s) => <span key={s.name} className="rounded-full bg-card2 px-2 py-0.5 ring-1 ring-line">{s.name}: {s.rows}</span>)}</div>

      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modo de importação">
        {([['merge', 'Mesclar', 'Soma o que for novo e atualiza o que mudou. Nada é apagado.'], ['replace', 'Substituir', 'O app fica igual ao arquivo. O que não está nele é removido.']] as const).map(([v, t, d]) => (
          <button key={v} role="radio" aria-checked={mode === v} onClick={() => setMode(v)} className={`rounded-2xl border-2 p-3 text-left ${mode === v ? 'border-accent bg-accent-soft' : 'border-line bg-card'}`}>
            <div className="font-bold">{t}</div>
            <div className="mt-0.5 text-xs text-muted">{d}</div>
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {stat(<FilePlus2 size={14} />, plan.add.length, 'Novos', 'bg-ok-soft text-ok')}
        {stat(<RefreshCw size={14} />, plan.update.length, 'Atualizados', 'bg-warn-soft text-warn')}
        {stat(<Files size={14} />, plan.same, 'Iguais', 'bg-card2 text-muted ring-1 ring-line')}
        {stat(<Trash2 size={14} />, plan.remove.length, 'Removidos', plan.remove.length ? 'bg-bad-soft text-bad' : 'bg-card2 text-muted ring-1 ring-line')}
      </div>

      {mode === 'replace' && plan.remove.length > 0 && (
        <div className="mt-3 flex gap-2 rounded-2xl bg-bad-soft p-3 text-sm text-bad"><AlertTriangle size={18} className="mt-0.5 shrink-0" /><span>{plan.remove.length} {plan.remove.length === 1 ? 'item que está' : 'itens que estão'} no app e não no arquivo {plan.remove.length === 1 ? 'será removido' : 'serão removidos'}. Dá para desfazer em Ajustes → Dados.</span></div>
      )}
      {plan.year !== null && plan.year !== settings.year && (
        <p className="mt-3 rounded-2xl bg-accent-soft p-3 text-sm font-semibold text-accent">O arquivo é de {plan.year}: o ano do planejamento passa de {settings.year} para {plan.year}.</p>
      )}
      {(plan.listAdds.length > 0 || plan.capChanges > 0) && (
        <p className="mt-3 text-sm text-muted">
          {plan.listAdds.length > 0 && <>Listas: {plan.listAdds.length} {plan.listAdds.length === 1 ? 'entrada nova' : 'entradas novas'} ({plan.listAdds.slice(0, 4).join(', ')}{plan.listAdds.length > 4 ? '…' : ''}). </>}
          {plan.capChanges > 0 && <>Tetos mensais alterados: {plan.capChanges}.</>}
        </p>
      )}
      {plan.warnings.map((w) => <p key={w} className="mt-2 text-sm text-warn">⚠ {w}</p>)}

      {plan.update.length > 0 && (
        <details className="mt-4 rounded-2xl border border-line bg-card p-3">
          <summary className="cursor-pointer font-semibold">Ver {plan.update.length} {plan.update.length === 1 ? 'atualização' : 'atualizações'}</summary>
          <ul className="mt-2 space-y-2 text-sm">
            {plan.update.slice(0, 40).map((u) => <li key={u.before.id}><b>{u.after.name}</b><br /><span className="text-muted">mudou: {u.changes.join(', ')}</span></li>)}
            {plan.update.length > 40 && <li className="text-muted">… e mais {plan.update.length - 40}</li>}
          </ul>
        </details>
      )}
      {plan.add.length > 0 && (
        <details className="mt-2 rounded-2xl border border-line bg-card p-3">
          <summary className="cursor-pointer font-semibold">Ver {plan.add.length} {plan.add.length === 1 ? 'item novo' : 'itens novos'}</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {plan.add.slice(0, 40).map((i) => <li key={i.id}>{i.name} <span className="text-muted">· {i.room} · {brl(itemTotal(i))}</span></li>)}
            {plan.add.length > 40 && <li className="text-muted">… e mais {plan.add.length - 40}</li>}
          </ul>
        </details>
      )}
    </Sheet>
  );
}
