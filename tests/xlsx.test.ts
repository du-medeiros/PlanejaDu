import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseWorkbook, planImport } from '../src/lib/xlsx-import';
import { buildWorkbook } from '../src/lib/xlsx-export';
import { buildDashboard, itemTotal } from '../src/lib/calc';
import { seedCaps, seedItems, seedLists } from '../src/data/seed';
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
    const d = buildDashboard(items, { ...seedLists(), ...p.lists } as never, p.caps!);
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
    const buf = await buildWorkbook({ items, lists, caps });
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
    const parsed = await parseWorkbook(await buildWorkbook({ items: file, lists, caps }));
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
