import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseWorkbook, planImport } from '../src/lib/xlsx-import';
import { buildWorkbook } from '../src/lib/xlsx-export';
import { agg, buildDashboard, cashFlow, installmentTotal, itemCost, itemInterest, itemTotal, monthCharges, previousCapYear } from '../src/lib/calc';
import { seedCaps, seedItems, seedLists } from '../src/data/seed';
import { DEFAULT_YEAR, monthsWithNo } from '../src/lib/constants';
import type { Item } from '../src/lib/types';

const fixture = () => {
  const b = readFileSync(new URL('./fixture-planejamento_casa_2027_v2.xlsx', import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.005);

describe('planilha original → app', () => {
  it('lê todas as abas e itens sem perder nada', async () => {
    const p = await parseWorkbook(fixture());
    expect(p.items.filter((i) => i.cat === 'automacao')).toHaveLength(22);
    expect(p.items.filter((i) => i.cat === 'obras')).toHaveLength(8);
    expect(p.items.filter((i) => i.cat === 'itens')).toHaveLength(0);
    expect(p.lists?.rooms).toHaveLength(14);
    expect(p.lists?.platforms).toHaveLength(9);
    expect(p.lists?.serviceTypes).toHaveLength(5);
    expect(p.lists?.subcategories).toHaveLength(6);
    expect(p.caps?.['Jan/27']).toBe(2000);
    expect(p.caps?.['A Definir']).toBe(0);
    const sw = p.items.find((i) => i.name.startsWith('SmartSwitch'))!;
    expect(sw.qty).toBe(10); // célula original era a fórmula =7+2+1
    expect(p.items.find((i) => i.name.startsWith('Tinta Acrilica 18l Externa'))!.area).toBe('Externa'); // override manual preservado
  });

  it('reproduz os totais do Dashboard da planilha', async () => {
    const p = await parseWorkbook(fixture());
    const items: Item[] = p.items.map((i, n) => ({ ...i, id: String(n), createdAt: 0, updatedAt: 0 }));
    expect(p.year).toBe(2027);
    const d = buildDashboard(items, { ...seedLists(), ...p.lists } as never, p.caps!, { year: p.year! });
    near(d.total.total, 14232.69);
    near(d.total.pending, 14232.69);
    expect(d.total.count).toBe(30);
    near(d.fronts[0].total, 9431.69);
    near(d.fronts[1].total, 3171);
    near(d.fronts[2].total, 1630);
    expect(d.fronts[1].count).toBe(4);
    expect(d.fronts[2].count).toBe(4);
    near(d.areas[0].total, 8482.16);
    near(d.areas[1].total, 5750.53);
    const room = (n: string) => d.rooms.find((r) => r.room === n)!;
    near(room('SALA').total, 3356.3);
    near(room('QUARTO').total, 3158.3);
    near(room('QUINTAL / JARDIM').total, 3454.5);
    near(room('CASA TODA').total, 1630);
    near(room('TELHADO/ENERGIA').total, 734.47);
    const plat = (n: string) => d.platforms.find((x) => x.name === n)!.total;
    near(plat('Zigbee (Z2M / ZHA)'), 2049.93);
    near(plat('Sonoff / eWeLink'), 1781.76);
    near(plat('Wi-Fi (Local)'), 5600);
    const m = (n: string) => d.schedule.find((x) => x.month === n)!;
    near(m('Mar/27').total, 1630);
    near(m('Jun/27').total, 1086);
    near(m('Nov/27').total, 2085);
    near(m('Nov/27').balance, -85);
    near(m('A Definir').total, 9431.69);
  });
});

describe('app → Excel → app', () => {
  it('exporta e reimporta sem diferença (merge = tudo igual)', async () => {
    const items = seedItems();
    const lists = seedLists();
    const caps = seedCaps();
    caps['Mar/27'] = 3500;
    items[0].status = 'Comprado';
    items[0].url = 'https://exemplo.com/produto';
    const buf = await buildWorkbook({ items, lists, caps, year: DEFAULT_YEAR });
    const parsed = await parseWorkbook(buf);
    expect(parsed.items).toHaveLength(items.length);
    expect(parsed.caps?.['Mar/27']).toBe(3500);
    const plan = planImport(parsed, { items, lists, caps }, 'merge');
    expect(plan.add).toHaveLength(0);
    expect(plan.update).toHaveLength(0);
    expect(plan.remove).toHaveLength(0);
    expect(plan.same).toBe(items.length);
    const total = parsed.items.reduce((s, i) => s + itemTotal(i as Item), 0);
    near(total, 14232.69);
  });

  it('mesclar x substituir', async () => {
    const items = seedItems();
    const lists = seedLists();
    const caps = seedCaps();
    const file = structuredClone(items);
    file[2].qty = 3; // alterado no Excel
    file.push({ ...file[0], id: 'x', name: 'Item novo do Excel', order: 99 }); // novo
    const parsed = await parseWorkbook(await buildWorkbook({ items: file, lists, caps, year: DEFAULT_YEAR }));
    // o app tem um item extra que não está no arquivo
    const local = [...items, { ...items[0], id: 'local', name: 'Só no app', order: 50 }];

    const merge = planImport(parsed, { items: local, lists, caps }, 'merge');
    expect(merge.add.map((i) => i.name)).toEqual(['Item novo do Excel']);
    expect(merge.update).toHaveLength(1);
    expect(merge.update[0].changes).toContain('qtd');
    expect(merge.remove).toHaveLength(0);

    const replace = planImport(parsed, { items: local, lists, caps }, 'replace');
    expect(replace.remove.map((i) => i.name)).toEqual(['Só no app']);
    expect(replace.add).toHaveLength(1);
  });
});

describe('valor pago, parcelamento e ano', () => {
  const base = (): Item[] => {
    const items = seedItems();
    items.forEach((i) => { i.month = 'Mar/27'; });
    return items;
  };

  it('valor pago substitui o previsto no realizado e mostra a economia', () => {
    const items = base();
    const i0 = items[0];
    i0.status = 'Comprado';
    i0.paid = 50;
    const a = agg(items);
    const prev = itemTotal(i0);
    near(a.done, 50);
    near(a.donePlanned, prev);
    near(a.diff, 50 - prev);
    near(a.planned, 14232.69);
    near(a.total, 14232.69 - prev + 50);
    // sem considerar o pago, volta a ser a conta da planilha
    near(agg(items, false).total, 14232.69);
    // pendente não conta valor pago
    i0.status = 'Falta Comprar';
    near(agg(items).total, 14232.69);
  });

  it('parcela o item pelos meses seguintes, virando o ano', () => {
    const items = base();
    const it = { ...items[0], month: 'Nov/27', installments: 4, qty: 1, unit: 100 } as Item;
    const flow = cashFlow(it);
    expect(flow.map((c) => c.month)).toEqual(['Nov/27', 'Dez/27', 'Jan/28', 'Fev/28']);
    near(flow.reduce((s, c) => s + c.value, 0), 100);
    expect(flow.every((c) => Math.abs(c.value - 25) < 0.005)).toBe(true);
    // divisão com sobra de centavos fecha no total
    const odd = cashFlow({ ...it, unit: 100.01, installments: 3 } as Item);
    near(odd.reduce((s, c) => s + c.value, 0), 100.01);
  });

  it('cronograma distribui as parcelas e separa o que cai fora do ano', () => {
    const items = base();
    const lists = seedLists();
    const caps = seedCaps();
    const parcelado: Item = { ...items[0], id: 'p1', month: 'Dez/27', installments: 3, qty: 1, unit: 300, labor: null };
    const d = buildDashboard([parcelado], lists, caps, { year: 2027 });
    const m = (n: string) => d.schedule.find((x) => x.month === n)!;
    near(m('Dez/27').total, 100);
    expect(m('Dez/27').count).toBe(1);
    near(d.other.total, 200); // Jan/28 e Fev/28
    expect(d.other.years).toEqual([{ year: 2028, total: 200 }]);
    near(m('Dez/27').total + d.other.total, 300);
    // sem distribuir (visão da planilha), tudo cai no mês da compra
    const plan = buildDashboard([parcelado], lists, caps, { year: 2027, spread: false });
    near(plan.schedule.find((x) => x.month === 'Dez/27')!.total, 300);
    near(plan.other.total, 0);
  });

  it('exporta e reimporta em outro ano, com pago e parcelas', async () => {
    const items = seedItems().map((i, n) => ({ ...i, month: n === 0 ? 'Abr/31' : i.month }));
    items[0].status = 'Comprado';
    items[0].paid = 123.45;
    items[0].paidAt = '2031-04-09';
    items[0].installments = 6;
    const lists = seedLists();
    const caps: Record<string, number> = {};
    for (const m of monthsWithNo(2031)) caps[m] = m === 'A Definir' ? 0 : 1500;
    const parsed = await parseWorkbook(await buildWorkbook({ items, lists, caps, year: 2031 }));
    expect(parsed.year).toBe(2031);
    expect(parsed.caps?.['Abr/31']).toBe(1500);
    const back = parsed.items.find((i) => i.name === items[0].name)!;
    expect(back.month).toBe('Abr/31');
    expect(back.paid).toBe(123.45);
    expect(back.paidAt).toBe('2031-04-09');
    expect(back.installments).toBe(6);
    const plan = planImport(parsed, { items, lists, caps }, 'merge');
    expect(plan.update).toHaveLength(0);
    expect(plan.add).toHaveLength(0);
    expect(plan.year).toBe(2031);
  });
});

describe('lançamentos do mês e tetos herdados', () => {
  it('lista compras do mês e parcelas vindas de outros meses', () => {
    const items = seedItems().slice(0, 2);
    items[0] = { ...items[0], id: 'a', name: 'Compra à vista', month: 'Dez/27', qty: 1, unit: 200, labor: null, installments: null };
    items[1] = { ...items[1], id: 'b', name: 'Parcelado', month: 'Out/27', qty: 1, unit: 300, labor: null, installments: 3 };
    const dez = monthCharges(items, 'Dez/27');
    expect(dez.map((c) => c.item.name)).toEqual(['Compra à vista', 'Parcelado']);
    const parcela = dez.find((c) => c.item.name === 'Parcelado')!.charge;
    expect([parcela.part, parcela.parts]).toEqual([3, 3]);
    near(parcela.value, 100);
    // o mês da compra continua sendo o do item
    expect(monthCharges(items, 'Out/27').map((c) => c.charge.part)).toEqual([1]);
  });

  it('acha o ano anterior com tetos definidos', () => {
    const caps: Record<string, number> = { 'Jan/27': 2000, 'Fev/27': 2000, 'Jan/29': 0 };
    expect(previousCapYear(caps, 2028)).toBe(2027);
    expect(previousCapYear(caps, 2027)).toBe(null);
    expect(previousCapYear({}, 2030)).toBe(null);
  });
});

describe('parcelamento com juros', () => {
  const parcelado = (): Item => ({
    ...seedItems()[0], id: 'j1', name: 'TV parcelada', month: 'Jan/27', qty: 1, unit: 2000, labor: null,
    status: 'Falta Comprar', installments: 10, installmentValue: 229.90,
  });

  it('usa o valor da parcela e expõe os juros', () => {
    const it = parcelado();
    near(installmentTotal(it)!, 2299);
    near(itemCost(it), 2299);
    near(itemTotal(it), 2000);
    near(itemInterest(it), 299);
    const flow = cashFlow(it);
    expect(flow).toHaveLength(10);
    expect(flow.every((c) => Math.abs(c.value - 229.90) < 0.005)).toBe(true);
    near(flow.reduce((s, c) => s + c.value, 0), 2299);
    // a planilha continua vendo o valor à vista
    near(cashFlow(it, { real: false }).reduce((s, c) => s + c.value, 0), 2000);
  });

  it('entra no total do app, mas não muda o previsto', () => {
    const items = [parcelado()];
    const a = agg(items);
    near(a.total, 2299);
    near(a.planned, 2000);
    near(agg(items, false).total, 2000);
  });

  it('vai e volta pelo Excel', async () => {
    const items = [parcelado()];
    const lists = seedLists();
    const caps = seedCaps();
    const parsed = await parseWorkbook(await buildWorkbook({ items, lists, caps, year: 2027 }));
    const back = parsed.items[0];
    expect(back.installments).toBe(10);
    expect(back.installmentValue).toBe(229.90);
  });
});
