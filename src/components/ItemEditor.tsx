import { useMemo, useRef, useState } from 'react';
import { Camera, Copy, ExternalLink, FileText, Paperclip, Trash2, X } from 'lucide-react';
import { Button, Field, Segmented, Sheet, inputCls } from './ui';
import { useData, usePhotoUrl } from '../lib/hooks';
import { openAttachment } from '../lib/files';
import { CATS, CAT_ORDER, defaultStatus, doneStatus, isDoneStatus, monthsOf, NO_MONTH, statusesFor } from '../lib/constants';
import type { Area, Attachment, Cat, Item } from '../lib/types';
import { brl, parseMoney, uid } from '../lib/format';
import { cashFlow, installmentTotal, itemInterest, itemTotal } from '../lib/calc';
import { db } from '../lib/db';
import { deleteItem, duplicateItem, saveAttachment, saveItem } from '../lib/store';
import { useConfirm, useToast } from '../lib/ui-state';

interface Draft {
  cat: Cat;
  room: string;
  area: Area;
  name: string;
  platform: string;
  subtype: string;
  qty: string;
  unit: string;
  labor: string;
  status: string;
  priority: string;
  month: string;
  paid: string;
  paidAt: string;
  installments: string;
  instValue: string;
  notes: string;
  url: string;
  attachments: Attachment[];
}

const s = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
const INSTALLMENT_OPTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 24, 36, 48];

function AttachmentRow({ att, onRemove }: { att: Attachment; onRemove: () => void }) {
  const url = usePhotoUrl(att.id);
  const img = att.type.startsWith('image/');
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-card p-2">
      <button type="button" onClick={() => void openAttachment(att)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        {img && url ? (
          <img src={url} alt={att.name} className="size-14 shrink-0 rounded-lg object-cover" />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><FileText size={22} /></span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{att.name}</span>
          <span className="text-xs text-muted">{img ? 'Imagem' : att.type.includes('pdf') ? 'PDF' : 'Arquivo'}{att.size ? ` · ${Math.max(1, Math.round(att.size / 1024))} KB` : ''}</span>
        </span>
      </button>
      <button type="button" aria-label={`Remover ${att.name}`} onClick={onRemove} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted active:bg-card2"><X size={18} /></button>
    </li>
  );
}

export function ItemEditor({ itemId, newCat, presetRoom, onClose }: { itemId?: string; newCat?: Cat; presetRoom?: string; onClose: () => void }) {
  const { items, lists, settings } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const existing = useMemo(() => items.find((i) => i.id === itemId), [items, itemId]);
  const fileRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const newPhotos = useRef<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const [d, setD] = useState<Draft>(() => {
    if (existing) {
      return {
        cat: existing.cat, room: existing.room, area: existing.area, name: existing.name, platform: existing.platform ?? '', subtype: existing.subtype ?? '',
        qty: s(existing.qty), unit: s(existing.unit), labor: s(existing.labor), status: existing.status, priority: existing.priority, month: existing.month,
        paid: s(existing.paid), paidAt: existing.paidAt ?? '', installments: existing.installments && existing.installments > 1 ? String(existing.installments) : '',
        instValue: s(existing.installmentValue),
        notes: existing.notes, url: existing.url ?? '', attachments: [...(existing.attachments ?? [])],
      };
    }
    const cat = newCat ?? 'itens';
    const room = presetRoom ?? '';
    return {
      cat, room, area: lists.rooms.find((r) => r.name === room)?.area ?? 'Interna', name: '', platform: '', subtype: '', qty: '1', unit: '', labor: '',
      status: defaultStatus(cat), priority: lists.priorities[1] ?? lists.priorities[0] ?? '', month: NO_MONTH,
      paid: '', paidAt: '', installments: '', instValue: '', notes: '', url: '', attachments: [],
    };
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const toItem = (): Item => {
    const now = Date.now();
    return {
      id: existing?.id ?? uid(),
      cat: d.cat,
      order: existing?.order ?? 0,
      room: d.room,
      area: d.area,
      name: d.name.trim(),
      platform: d.cat === 'automacao' ? d.platform : undefined,
      subtype: d.cat === 'automacao' ? undefined : d.subtype,
      qty: parseMoney(d.qty),
      unit: parseMoney(d.unit),
      labor: d.cat === 'obras' ? parseMoney(d.labor) : null,
      status: d.status,
      priority: d.priority,
      month: d.month,
      paid: parseMoney(d.paid),
      paidAt: d.paidAt || undefined,
      installments: Math.round(parseMoney(d.installments) ?? 1) > 1 ? Math.round(parseMoney(d.installments)!) : null,
      installmentValue: Math.round(parseMoney(d.installments) ?? 1) > 1 ? parseMoney(d.instValue) : null,
      notes: d.notes.trim(),
      url: d.url.trim() || undefined,
      photoId: null,
      attachments: d.attachments,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
  };
  const total = itemTotal(toItem());

  const cleanupNewPhotos = async (keep: string[]) => {
    const drop = newPhotos.current.filter((id) => !keep.includes(id));
    if (drop.length) await db.photos.bulkDelete(drop);
  };

  const close = async () => {
    await cleanupNewPhotos((existing?.attachments ?? []).map((a) => a.id));
    onClose();
  };

  const save = async () => {
    if (!d.name.trim()) return setErr('Informe o nome do item.');
    setBusy(true);
    try {
      await saveItem(toItem());
      await cleanupNewPhotos(d.attachments.map((a) => a.id));
      toast(existing ? 'Item atualizado' : 'Item adicionado', 'ok');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: 'Excluir item?', message: `“${existing.name}” será removido. Esta ação não pode ser desfeita.`, confirmLabel: 'Excluir', danger: true }))) return;
    await deleteItem(existing.id);
    toast('Item excluído', 'info');
    onClose();
  };

  const dup = async () => {
    if (!existing) return;
    await duplicateItem(existing.id);
    toast('Item duplicado', 'ok');
    onClose();
  };

  const addFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const a = await saveAttachment(f);
      newPhotos.current.push(a.id);
      setD((x) => ({ ...x, attachments: [...x.attachments, a] }));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const removeFile = (id: string) => setD((x) => ({ ...x, attachments: x.attachments.filter((a) => a.id !== id) }));

  const year = settings.year;
  const monthOpts = useMemo(() => [...monthsOf(year), ...monthsOf(year + 1), NO_MONTH], [year]);
  const parcels = useMemo(() => cashFlow(toItem()), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const paidNum = parseMoney(d.paid);
  const nParc = Math.round(parseMoney(d.installments) ?? 1);
  const semJuros = nParc > 1 ? brl(total / nParc).replace('R$ ', '') : '';
  const juros = itemInterest(toItem());
  const curInst = Math.round(parseMoney(d.installments) ?? 1);
  const instOpts = curInst > 1 && !INSTALLMENT_OPTS.includes(curInst) ? [curInst, ...INSTALLMENT_OPTS].sort((a, b) => a - b) : INSTALLMENT_OPTS;
  const statuses = statusesFor(d.cat);
  const statusOpts = statuses.includes(d.status) ? statuses : [d.status, ...statuses];
  const subList = d.cat === 'obras' ? lists.serviceTypes : lists.subcategories;
  const withCurrent = (arr: string[], cur: string) => (cur && !arr.includes(cur) ? [cur, ...arr] : arr);
  const roomNames = withCurrent(lists.rooms.map((r) => r.name), d.room);

  return (
    <Sheet
      title={existing ? 'Editar item' : 'Novo item'}
      onClose={() => void close()}
      footer={
        <div className="flex gap-2">
          {existing && (
            <>
              <Button variant="danger" aria-label="Excluir" onClick={() => void remove()}><Trash2 size={18} /></Button>
              <Button variant="ghost" aria-label="Duplicar" onClick={() => void dup()}><Copy size={18} /></Button>
            </>
          )}
          <Button variant="primary" full disabled={busy} onClick={() => void save()}>Salvar</Button>
        </div>
      }
    >
      {!existing && (
        <div className="mb-4">
          <Segmented
            value={d.cat}
            onChange={(c) => setD((x) => ({ ...x, cat: c, status: defaultStatus(c), subtype: '', platform: '' }))}
            options={CAT_ORDER.map((c) => ({ value: c, label: CATS[c].short }))}
          />
        </div>
      )}
      <Field label={CATS[d.cat].nameLabel + ' *'}>
        <input className={inputCls} value={d.name} onChange={(e) => { set('name', e.target.value); setErr(''); }} autoFocus={!existing} placeholder="Ex.: Sensor de presença" />
      </Field>
      {err && <p role="alert" className="-mt-2 mb-3 text-sm font-medium text-bad">{err}</p>}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Cômodo / Área">
          <select className={inputCls} value={d.room} onChange={(e) => setD((x) => ({ ...x, room: e.target.value, area: lists.rooms.find((r) => r.name === e.target.value)?.area ?? x.area }))}>
            <option value="">—</option>
            {roomNames.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Tipo de área">
          <select className={inputCls} value={d.area} onChange={(e) => set('area', e.target.value as Area)}>
            <option>Interna</option><option>Externa</option>
          </select>
        </Field>
      </div>

      {d.cat === 'automacao' ? (
        <Field label="Plataforma / protocolo">
          <select className={inputCls} value={d.platform} onChange={(e) => set('platform', e.target.value)}>
            <option value="">—</option>
            {withCurrent(lists.platforms, d.platform).map((p) => <option key={p}>{p}</option>)}
          </select>
        </Field>
      ) : (
        <Field label={CATS[d.cat].subLabel ?? ''}>
          <select className={inputCls} value={d.subtype} onChange={(e) => set('subtype', e.target.value)}>
            <option value="">—</option>
            {withCurrent(subList, d.subtype).map((p) => <option key={p}>{p}</option>)}
          </select>
        </Field>
      )}

      <div className={`grid gap-3 ${d.cat === 'obras' ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <Field label="Qtd"><input className={inputCls} inputMode="decimal" value={d.qty} onChange={(e) => set('qty', e.target.value)} /></Field>
        <Field label={d.cat === 'obras' ? 'Material (R$)' : 'Valor unit. (R$)'}><input className={inputCls} inputMode="decimal" value={d.unit} onChange={(e) => set('unit', e.target.value)} placeholder="0,00" /></Field>
        {d.cat === 'obras' && <Field label="Mão de obra (R$)"><input className={inputCls} inputMode="decimal" value={d.labor} onChange={(e) => set('labor', e.target.value)} placeholder="0,00" /></Field>}
      </div>
      <div className="mb-4 flex items-center justify-between rounded-xl bg-accent-soft px-4 py-3">
        <span className="text-sm font-semibold text-accent">Valor total</span>
        <span className="text-lg font-bold text-accent">{brl(total)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={d.cat === 'obras' ? 'Status' : 'Status da compra'}>
          <select className={inputCls} value={d.status} onChange={(e) => set('status', e.target.value)}>{statusOpts.map((x) => <option key={x}>{x}</option>)}</select>
        </Field>
        <Field label="Prioridade">
          <select className={inputCls} value={d.priority} onChange={(e) => set('priority', e.target.value)}>
            <option value="">—</option>
            {withCurrent(lists.priorities, d.priority).map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mês previsto">
          <select className={inputCls} value={d.month} onChange={(e) => set('month', e.target.value)}>
            {withCurrent(monthOpts, d.month).map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Parcelas">
          <select className={inputCls} value={d.installments || '1'} onChange={(e) => set('installments', e.target.value === '1' ? '' : e.target.value)}>
            <option value="1">À vista</option>
            {instOpts.map((n) => <option key={n} value={n}>{n}×</option>)}
          </select>
        </Field>
      </div>
      {parcels.length > 1 && (
        <p className="-mt-1 mb-3 text-xs text-muted">
          {parcels.length}× de <b className="text-ink">{brl(parcels[0].value)}</b> — de {parcels[0].month} a {parcels[parcels.length - 1].month}.
        </p>
      )}
      {parcels.length === 1 && d.installments && (
        <p className="-mt-1 mb-3 text-xs font-semibold text-warn">Escolha o mês previsto para o cronograma distribuir as parcelas.</p>
      )}
      {d.installments && (
        <Field label="Valor de cada parcela (R$)" hint="Preencha quando há juros. Vazio divide o valor sem juros.">
          <input className={inputCls} inputMode="decimal" value={d.instValue} onChange={(e) => set('instValue', e.target.value)} placeholder={semJuros} />
        </Field>
      )}
      {juros !== 0 && (
        <p className={`-mt-1 mb-3 text-xs font-semibold ${juros > 0 ? 'text-warn' : 'text-ok'}`}>
          Total parcelado {brl(installmentTotal(toItem()) ?? 0)} · {juros > 0 ? `juros de ${brl(juros)}` : `desconto de ${brl(-juros)}`}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor pago (R$)">
          <input
            className={inputCls}
            inputMode="decimal"
            value={d.paid}
            onChange={(e) => setD((x) => ({ ...x, paid: e.target.value, status: e.target.value.trim() && !isDoneStatus(x.cat, x.status) ? doneStatus(x.cat) : x.status }))}
            placeholder="o previsto"
          />
        </Field>
        <Field label="Data da compra">
          <input className={inputCls} type="date" value={d.paidAt} onChange={(e) => set('paidAt', e.target.value)} />
        </Field>
      </div>
      {paidNum !== null && total > 0 && (
        <p className={`-mt-1 mb-3 text-xs font-semibold ${paidNum - total > 0 ? 'text-bad' : paidNum - total < 0 ? 'text-ok' : 'text-muted'}`}>
          {paidNum - total > 0 ? `Passou ${brl(paidNum - total)} do previsto` : paidNum - total < 0 ? `Economia de ${brl(total - paidNum)} sobre o previsto` : 'Igual ao previsto'}
        </p>
      )}

      <Field label="Link da loja / produto">
        <div className="flex gap-2">
          <input className={inputCls} type="url" inputMode="url" value={d.url} onChange={(e) => set('url', e.target.value)} placeholder="https://…" />
          {/^https?:\/\//i.test(d.url) && (
            <a href={d.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir link" className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><ExternalLink size={20} /></a>
          )}
        </div>
      </Field>
      <Field label={d.cat === 'obras' ? 'Profissional / observações' : 'Loja / observações'}>
        <textarea className={`${inputCls} min-h-24`} value={d.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>

      <Field label="Anexos (fotos e orçamentos em PDF)">
        {d.attachments.length > 0 && (
          <ul className="mb-2 space-y-2">
            {d.attachments.map((a) => <AttachmentRow key={a.id} att={a} onRemove={() => removeFile(a.id)} />)}
          </ul>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void addFile(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={docRef} type="file" accept="application/pdf,image/*" hidden onChange={(e) => { void addFile(e.target.files?.[0]); e.target.value = ''; }} />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" onClick={() => fileRef.current?.click()}><Camera size={18} /> Foto</Button>
          <Button variant="ghost" onClick={() => docRef.current?.click()}><Paperclip size={18} /> Arquivo</Button>
        </div>
      </Field>
    </Sheet>
  );
}
