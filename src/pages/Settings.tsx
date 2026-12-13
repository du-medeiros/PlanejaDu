import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BellRing, CloudUpload, ExternalLink, FileJson, FileSpreadsheet, FileText, History, LineChart, Loader2, LogOut, Minus, Plus, RotateCcw, Trash2, Undo2, Upload } from 'lucide-react';
import { useData } from '../lib/hooks';
import { Button, Card, Field, Pill, SectionTitle, Segmented, Sheet, inputCls } from '../components/ui';
import { Logo } from '../components/Logo';
import { IS_DEMO } from '../data/seed';
import { APP_NAME, APP_VERSION, BRAND, DEFAULT_YEAR } from '../lib/constants';
import { ListEditors } from '../components/ListEditor';
import { ImportPreview } from '../components/ImportPreview';
import { useConfirm, useModals, useToast } from '../lib/ui-state';
import { clearAllItems, clearHistory, dumpAll, getUndo, resetToSeed, restoreAll, snapshotForUndo, undoLast, updateSettings, validateBackup } from '../lib/store';
import { notificationsAllowed } from '../lib/notify';
import { applyImportPlan } from '../lib/import-apply';
import { parseWorkbook } from '../lib/xlsx-import';
import { buildWorkbook } from '../lib/xlsx-export';
import { toCsv } from '../lib/csv';
import { isNative, saveFile } from '../lib/files';
import { dateTimeBR, stamp } from '../lib/format';
import { backupAndTrack, onBackupState, type BackupState, backupState } from '../lib/autobackup';
import { connectDrive, disconnectDrive, listBackups, restoreFromDrive, type DriveFile } from '../lib/drive';
import type { ThemeMode } from '../lib/types';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function useBackupState(): BackupState {
  const [s, setS] = useState<BackupState>(backupState());
  useEffect(() => onBackupState(setS), []);
  return s;
}

function Row({ icon, title, desc, onClick, busy, danger }: { icon: React.ReactNode; title: string; desc: string; onClick: () => void; busy?: boolean; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={busy} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-card2 disabled:opacity-60">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${danger ? 'bg-bad-soft text-bad' : 'bg-accent-soft text-accent'}`}>{busy ? <Loader2 size={20} className="animate-spin" /> : icon}</span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span><span className="block text-xs text-muted">{desc}</span></span>
    </button>
  );
}

function DriveRestore({ onClose, onPick }: { onClose: () => void; onPick: (f: DriveFile) => void }) {
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    listBackups().then(setFiles).catch((e: Error) => setErr(e.message));
  }, []);
  return (
    <Sheet title="Restaurar do Google Drive" tall={false} onClose={onClose}>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      {!files && !err && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="animate-spin" size={16} /> Buscando backups…</p>}
      {files && files.length === 0 && <p className="text-sm text-muted">Nenhum backup encontrado nesta conta.</p>}
      <div className="space-y-2">
        {files?.map((f) => (
          <button key={f.id} onClick={() => onPick(f)} className="flex w-full items-center justify-between rounded-2xl border border-line bg-card p-3 text-left active:bg-card2">
            <span><span className="block font-semibold">{f.name === 'planejadu-latest.json' ? 'Último backup' : f.name.replace('planejadu-', '').replace('.json', '')}</span><span className="text-xs text-muted">{dateTimeBR(f.modifiedTime)}{f.size ? ` · ${Math.round(Number(f.size) / 1024)} KB` : ''}</span></span>
            <Pill tone="accent">Restaurar</Pill>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function DriveCard() {
  const { settings } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const { open } = useModals();
  const state = useBackupState();
  const [busy, setBusy] = useState(false);
  const native = isNative();

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok, 'ok');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const restore = async (f: DriveFile, close: () => void) => {
    if (!(await confirm({ title: 'Restaurar este backup?', message: `Substitui tudo que está no app pelo backup de ${dateTimeBR(f.modifiedTime)}. Dá para desfazer em Ajustes → Dados.`, confirmLabel: 'Restaurar', danger: true }))) return;
    close();
    await run(async () => {
      await snapshotForUndo('Restaurar do Google Drive');
      await restoreFromDrive(f.id);
    }, 'Backup restaurado');
  };

  return (
    <Card className="space-y-3">
      {!native && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">O backup no Google Drive funciona no app Android instalado. No navegador, use o backup em arquivo (.json).</p>}
      <Field label="ID do cliente Web do Google (OAuth)" hint="Crie uma vez no Google Cloud Console — passo a passo no README. Sem isso o app funciona normalmente, só não envia ao Drive.">
        <input className={inputCls} value={settings.driveClientId} onChange={(e) => void updateSettings({ driveClientId: e.target.value.trim() }, { silent: true })} placeholder="1234567890-abc….apps.googleusercontent.com" inputMode="url" autoCapitalize="none" />
      </Field>
      {!settings.driveConnected ? (
        <Button variant="primary" full disabled={busy || !native || !settings.driveClientId} onClick={() => void run(async () => { await connectDrive(); }, 'Conectado ao Google Drive')}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : <CloudUpload size={18} />} Conectar ao Google Drive
        </Button>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-xl bg-ok-soft px-3 py-2.5 text-sm text-ok">
            <span className="font-semibold">Conectado{settings.driveEmail ? ` · ${settings.driveEmail}` : ''}</span>
            <button aria-label="Desconectar" onClick={() => void run(async () => { await disconnectDrive(); }, 'Desconectado')} className="grid size-9 place-items-center rounded-lg"><LogOut size={18} /></button>
          </div>
          <label className="flex items-center justify-between gap-3 py-1">
            <span><span className="block font-semibold">Backup automático</span><span className="block text-xs text-muted">Envia ~25 s depois de cada alteração, ao voltar online e ao sair do app.</span></span>
            <input type="checkbox" className="size-6 accent-[var(--accent)]" checked={settings.autoBackup} onChange={(e) => void updateSettings({ autoBackup: e.target.checked }, { silent: true })} />
          </label>
          <div className="text-sm">
            <p className="text-muted">Último backup: <b className="text-ink">{settings.lastBackupAt ? dateTimeBR(settings.lastBackupAt) : 'nunca'}</b> {state === 'pending' && <Pill tone="warn">aguardando</Pill>} {state === 'running' && <Pill tone="accent">enviando…</Pill>}</p>
            {settings.lastBackupError && <p role="alert" className="mt-1 text-bad">Falha: {settings.lastBackupError}</p>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" disabled={busy} onClick={() => void run(async () => { await backupAndTrack(); }, 'Backup enviado ao Drive')}><CloudUpload size={17} /> Fazer backup</Button>
            <Button variant="ghost" disabled={busy} onClick={() => open((close) => <DriveRestore onClose={close} onPick={(f) => void restore(f, close)} />)}><History size={17} /> Restaurar</Button>
          </div>
        </>
      )}
    </Card>
  );
}

export default function Settings() {
  const { settings, items, lists, caps, history } = useData();
  const native = isNative();
  const toast = useToast();
  const confirm = useConfirm();
  const { open } = useModals();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const undo = useLiveQuery(() => getUndo(), []);

  const wrap = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message || 'Algo deu errado', 'error');
    } finally {
      setBusy('');
    }
  };

  const onFile = (f: File | undefined) =>
    f &&
    wrap('import', async () => {
      const name = f.name.toLowerCase();
      if (name.endsWith('.json')) {
        const b = validateBackup(JSON.parse(await f.text()));
        if (!(await confirm({ title: 'Restaurar backup?', message: `${b.items.length} itens (${new Date(b.exportedAt).toLocaleString('pt-BR')}). Substitui tudo que está no app. Dá para desfazer em Ajustes → Dados.`, confirmLabel: 'Restaurar', danger: true }))) return;
        await snapshotForUndo('Restaurar backup (.json)');
        await restoreAll(b);
        toast('Backup restaurado', 'ok');
        return;
      }
      if (!/\.(xlsx|xlsm)$/.test(name)) throw new Error('Escolha um arquivo .xlsx (Excel) ou .json (backup).');
      const parsed = await parseWorkbook(await f.arrayBuffer());
      open((close) => (
        <ImportPreview
          fileName={f.name}
          parsed={parsed}
          onCancel={close}
          onApply={async (mode, plan) => {
            await applyImportPlan(plan);
            close();
            toast(mode === 'merge' ? `Mesclado: ${plan.add.length} novos, ${plan.update.length} atualizados` : `Substituído: ${plan.add.length} novos, ${plan.update.length} atualizados, ${plan.remove.length} removidos`, 'ok');
          }}
        />
      ));
    });

  const exportXlsx = () => wrap('xlsx', async () => {
    const buf = await buildWorkbook({ items, lists, caps, year: settings.year });
    await saveFile(`PlanejaDu-${stamp()}.xlsx`, buf, XLSX_MIME);
  });
  const exportJson = () => wrap('json', async () => {
    await saveFile(`PlanejaDu-backup-${stamp()}.json`, JSON.stringify(await dumpAll(true)), 'application/json');
  });
  const exportCsv = () => wrap('csv', async () => {
    await saveFile(`PlanejaDu-${stamp()}.csv`, toCsv(items, settings.year), 'text/csv;charset=utf-8');
  });

  const doReset = async () => {
    if (!(await confirm({ title: 'Restaurar dados iniciais?', message: `Volta ao conteúdo original da planilha “Planejamento Casa ${DEFAULT_YEAR}”. Tudo que você alterou ou adicionou será substituído (dá para desfazer).`, confirmLabel: 'Restaurar', danger: true }))) return;
    await resetToSeed();
    toast('Dados iniciais restaurados', 'ok');
  };
  const doClear = async () => {
    if (!(await confirm({ title: 'Zerar o app?', message: 'Remove todos os itens e fotos e os tetos mensais; as listas (cômodos etc.) voltam a ficar vazias. Dá para desfazer logo em seguida.', confirmLabel: 'Zerar tudo', danger: true }))) return;
    await clearAllItems(true);
    toast('App zerado', 'info');
  };
  const doClearHistory = async () => {
    if (!(await confirm({ title: 'Limpar histórico?', message: 'Apaga os retratos mensais usados no gráfico de evolução. Os itens não são afetados.', confirmLabel: 'Limpar', danger: true }))) return;
    await clearHistory();
    toast('Histórico limpo', 'info');
  };
  const doUndo = async () => {
    if (!undo) return;
    if (!(await confirm({ title: 'Desfazer última operação?', message: `Volta ao estado de antes de “${undo.label}” (${dateTimeBR(undo.at)}).`, confirmLabel: 'Desfazer' }))) return;
    await undoLast();
    toast('Operação desfeita', 'ok');
  };

  return (
    <div className="px-3 pb-8 pt-3">
      <SectionTitle>Aparência</SectionTitle>
      <Segmented<ThemeMode> value={settings.theme} onChange={(v) => void updateSettings({ theme: v }, { silent: true })} options={[{ value: 'system', label: 'Sistema' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />

      <SectionTitle>Planejamento</SectionTitle>
      <Card className="flex items-center justify-between gap-3 !py-3">
        <div className="min-w-0">
          <p className="font-semibold">Ano do planejamento</p>
          <p className="text-xs text-muted">Define os meses do cronograma, dos filtros e da planilha exportada.</p>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-xl border border-line bg-card2 p-1">
          <button aria-label="Ano anterior" className="grid size-9 place-items-center rounded-lg text-muted active:bg-card" onClick={() => void updateSettings({ year: settings.year - 1 }, { silent: true })}><Minus size={18} /></button>
          <span className="w-12 text-center text-base font-extrabold tabular-nums">{settings.year}</span>
          <button aria-label="Próximo ano" className="grid size-9 place-items-center rounded-lg text-muted active:bg-card" onClick={() => void updateSettings({ year: settings.year + 1 }, { silent: true })}><Plus size={18} /></button>
        </div>
      </Card>

      <Card className="mt-3 flex items-center justify-between gap-3 !py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold"><BellRing size={16} className="text-accent" /> Lembrete mensal</p>
          <p className="text-xs text-muted">{native ? 'No dia 1º de cada mês, avisa o que está previsto e se passou do teto.' : 'Só no app Android instalado.'}</p>
        </div>
        <input
          type="checkbox"
          aria-label="Lembrete mensal"
          className="size-6 shrink-0 accent-[var(--accent)]"
          disabled={!native}
          checked={settings.notifyMonthly}
          onChange={(e) => void (async () => {
            if (!e.target.checked) return updateSettings({ notifyMonthly: false }, { silent: true });
            if (!(await notificationsAllowed())) return toast('Permita as notificações do PlanejaDu nas configurações do Android.', 'error');
            await updateSettings({ notifyMonthly: true }, { silent: true });
            toast('Lembrete mensal ligado', 'ok');
          })()}
        />
      </Card>

      <SectionTitle>Excel, backup e exportação</SectionTitle>
      <input ref={fileRef} type="file" hidden accept=".xlsx,.xlsm,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <Card className="divide-y divide-line !p-0">
        <Row icon={<Upload size={20} />} title="Importar do Excel / backup" desc="Planilha .xlsx (mesclar ou substituir, com pré-visualização) ou backup .json" busy={busy === 'import'} onClick={() => fileRef.current?.click()} />
        <Row icon={<FileSpreadsheet size={20} />} title="Exportar para Excel (.xlsx)" desc="Mesmas abas, fórmulas e totais da planilha original" busy={busy === 'xlsx'} onClick={() => void exportXlsx()} />
        <Row icon={<FileJson size={20} />} title="Backup completo (.json)" desc="Itens, fotos, listas, tetos e tema — para restaurar depois" busy={busy === 'json'} onClick={() => void exportJson()} />
        <Row icon={<FileText size={20} />} title="Exportar CSV" desc="Tabela simples, abre direto no Excel em português" busy={busy === 'csv'} onClick={() => void exportCsv()} />
      </Card>

      <SectionTitle>Backup automático no Google Drive</SectionTitle>
      <DriveCard />

      <SectionTitle>Listas</SectionTitle>
      <ListEditors />

      <SectionTitle>Dados</SectionTitle>
      <Card className="divide-y divide-line !p-0">
        {undo && <Row icon={<Undo2 size={20} />} title="Desfazer última operação em lote" desc={`${undo.label} · ${dateTimeBR(undo.at)}`} onClick={() => void doUndo()} />}
        <Row icon={<RotateCcw size={20} />} title="Restaurar dados iniciais" desc="Volta ao conteúdo da planilha original (30 itens, listas e tetos)" onClick={() => void doReset()} />
        {history.length > 0 && <Row icon={<LineChart size={20} />} title="Limpar histórico de evolução" desc={`${history.length} ${history.length === 1 ? 'mês guardado' : 'meses guardados'}`} onClick={() => void doClearHistory()} />}
        <Row danger icon={<Trash2 size={20} />} title="Zerar o app" desc="Apaga todos os itens, fotos e tetos" onClick={() => void doClear()} />
      </Card>

      <SectionTitle>Sobre</SectionTitle>
      <Card className="space-y-2 text-center">
        <div className="flex justify-center"><Logo size={48} /></div>
        <p className="font-bold">{APP_NAME}{IS_DEMO ? ' Demo' : ''} <span className="font-normal text-muted">v{APP_VERSION}</span></p>
        {IS_DEMO && <p className="text-xs font-semibold text-warn">Dados fictícios, só para demonstração.</p>}
        <p className="text-xs text-muted">{items.length} {items.length === 1 ? 'item' : 'itens'} · dados guardados só neste aparelho{settings.driveConnected ? ' e no seu Google Drive' : ''}.</p>
        <a href={BRAND.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
          Feito por {BRAND.company} — medeiros.dev.br <ExternalLink size={14} />
        </a>
      </Card>
    </div>
  );
}
