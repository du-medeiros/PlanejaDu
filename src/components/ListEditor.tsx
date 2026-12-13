import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { useData } from '../lib/hooks';
import { Card } from './ui';
import { addEntry, moveEntry, removeEntry, renameEntry, setRoomArea, type ListKind } from '../lib/store';
import { useConfirm, usePrompt, useToast } from '../lib/ui-state';
import type { Area } from '../lib/types';

const META: { kind: ListKind; title: string; singular: string }[] = [
  { kind: 'rooms', title: 'Cômodos e áreas', singular: 'cômodo' },
  { kind: 'platforms', title: 'Plataformas de automação', singular: 'plataforma' },
  { kind: 'serviceTypes', title: 'Tipos de obra / serviço', singular: 'tipo de serviço' },
  { kind: 'subcategories', title: 'Subcategorias de itens', singular: 'subcategoria' },
  { kind: 'priorities', title: 'Prioridades', singular: 'prioridade' },
];

function One({ kind, title, singular }: (typeof META)[number]) {
  const { lists } = useData();
  const [open, setOpen] = useState(false);
  const prompt = usePrompt();
  const confirm = useConfirm();
  const toast = useToast();
  const names = kind === 'rooms' ? lists.rooms.map((r) => r.name) : lists[kind];

  const fail = (e: string | null) => e && toast(e, 'error');
  const add = async () => {
    const n = await prompt({ title: `Novo ${singular}`, placeholder: 'Nome', confirmLabel: 'Adicionar' });
    if (n !== null) fail(await addEntry(kind, n));
  };
  const rename = async (name: string) => {
    const n = await prompt({ title: `Renomear ${singular}`, initial: name });
    if (n !== null) fail(await renameEntry(kind, name, n));
  };
  const remove = async (name: string) => {
    if (!(await confirm({ title: `Excluir “${name}”?`, message: 'Só é possível excluir entradas que nenhum item usa.', confirmLabel: 'Excluir', danger: true }))) return;
    fail(await removeEntry(kind, name));
  };

  return (
    <Card className="!p-0">
      <button className="flex w-full items-center justify-between px-4 py-3.5 text-left" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="font-semibold">{title} <span className="font-normal text-muted">· {names.length}</span></span>
        <ChevronDown size={20} className={`text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-line">
          {kind === 'priorities' && <p className="px-4 pt-2 text-xs text-muted">A ordem importa: a primeira é a prioridade mais alta (aparece em vermelho).</p>}
          {names.map((n, i) => (
            <div key={n} className="flex items-center gap-1 border-b border-line/60 px-3 py-1.5 last:border-b-0">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{n}</span>
              {kind === 'rooms' && (
                <select aria-label={`Área de ${n}`} value={lists.rooms[i].area} onChange={(e) => void setRoomArea(n, e.target.value as Area)} className="rounded-lg border border-line bg-card2 px-2 py-1.5 text-xs font-semibold">
                  <option>Interna</option><option>Externa</option>
                </select>
              )}
              <button aria-label="Subir" disabled={i === 0} onClick={() => void moveEntry(kind, n, -1)} className="grid size-9 place-items-center rounded-lg text-muted disabled:opacity-30"><ArrowUp size={16} /></button>
              <button aria-label="Descer" disabled={i === names.length - 1} onClick={() => void moveEntry(kind, n, 1)} className="grid size-9 place-items-center rounded-lg text-muted disabled:opacity-30"><ArrowDown size={16} /></button>
              <button aria-label={`Renomear ${n}`} onClick={() => void rename(n)} className="grid size-9 place-items-center rounded-lg text-muted"><Pencil size={16} /></button>
              <button aria-label={`Excluir ${n}`} onClick={() => void remove(n)} className="grid size-9 place-items-center rounded-lg text-bad"><Trash2 size={16} /></button>
            </div>
          ))}
          <button onClick={() => void add()} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-accent"><Plus size={18} /> Adicionar {singular}</button>
        </div>
      )}
    </Card>
  );
}

export function ListEditors() {
  return <div className="space-y-2">{META.map((m) => <One key={m.kind} {...m} />)}</div>;
}
