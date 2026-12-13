"""Gera src/data/seed.json a partir da planilha original (fonte da verdade).
Uso: python3 -I tools/build_seed.py [caminho.xlsx]
"""
import json, sys, warnings
import openpyxl
warnings.filterwarnings("ignore")

src = sys.argv[1] if len(sys.argv) > 1 else "tests/fixture-planejamento_casa_2027_v2.xlsx"
wb = openpyxl.load_workbook(src)  # fórmulas; só lemos colunas de entrada
wv = openpyxl.load_workbook(src, data_only=True)

def s(v):
    if v is None: return ""
    return str(v).strip()

def num(v):
    if v is None or v == "": return None
    return float(v)

def val(ws, wsv, r, c):
    """Valor de uma célula de ENTRADA; se for fórmula (ex.: =7+2+1), usa o resultado em cache."""
    v = ws.cell(r, c).value
    if isinstance(v, str) and v.startswith("="):
        return wsv.cell(r, c).value
    return v

L = wb["Listas"]
rooms = [{"name": s(L.cell(r,1).value), "area": s(L.cell(r,2).value) or "Interna"} for r in range(3, 26) if s(L.cell(r,1).value)]
def col(c, r0=3, r1=25): return [s(L.cell(r,c).value) for r in range(r0, r1+1) if s(L.cell(r,c).value)]
lists = {
  "rooms": rooms,
  "platforms": col(3),
  "priorities": col(6),
  "serviceTypes": col(8),
  "subcategories": col(9),
}
months = col(7)

C = wb["Cronograma 2027"]
caps = {}
for r in range(5, 18):
    caps[s(C.cell(r,1).value) or s(L.cell(r-2,7).value)] = num(C.cell(r,8).value) or 0
# A coluna A do Cronograma é fórmula (=Listas!G..): usa o valor em cache/lista
caps = {}
for i, r in enumerate(range(5, 18)):
    caps[months[i]] = num(C.cell(r,8).value) or 0

items = []
def room_area(room):
    for x in rooms:
        if x["name"] == room: return x["area"]
    return "Interna"

def area_of(ws, r, room):
    v = ws.cell(r,3).value
    if isinstance(v, str) and not v.startswith("="): return v
    return room_area(room)

ws = wb["Automação"]; wsv = wv["Automação"]
for r in range(5, 105):
    name = s(ws.cell(r,4).value)
    if not name: continue
    room = s(ws.cell(r,2).value)
    items.append(dict(cat="automacao", room=room, area=area_of(ws,r,room), name=name, platform=s(ws.cell(r,5).value),
        qty=num(val(ws,wsv,r,6)), unit=num(val(ws,wsv,r,7)), status=s(ws.cell(r,9).value) or "Falta Comprar",
        priority=s(ws.cell(r,10).value), month=s(ws.cell(r,11).value) or "A Definir", notes=s(ws.cell(r,12).value)))

ws = wb["Obras e Pinturas"]; wsv = wv["Obras e Pinturas"]
for r in range(5, 105):
    name = s(ws.cell(r,5).value)
    if not name: continue
    room = s(ws.cell(r,2).value)
    items.append(dict(cat="obras", room=room, area=area_of(ws,r,room), name=name, subtype=s(ws.cell(r,4).value),
        qty=num(val(ws,wsv,r,6)), unit=num(val(ws,wsv,r,7)), labor=num(val(ws,wsv,r,8)),
        status=s(ws.cell(r,10).value) or "Planejado", priority=s(ws.cell(r,11).value),
        month=s(ws.cell(r,12).value) or "A Definir", notes=s(ws.cell(r,13).value)))

ws = wb["Itens para a Casa"]; wsv = wv["Itens para a Casa"]
for r in range(5, 105):
    name = s(ws.cell(r,5).value)
    if not name: continue
    room = s(ws.cell(r,2).value)
    items.append(dict(cat="itens", room=room, area=area_of(ws,r,room), name=name, subtype=s(ws.cell(r,4).value),
        qty=num(val(ws,wsv,r,6)), unit=num(val(ws,wsv,r,7)), status=s(ws.cell(r,9).value) or "Falta Comprar",
        priority=s(ws.cell(r,10).value), month=s(ws.cell(r,11).value) or "A Definir", notes=s(ws.cell(r,12).value)))

out = {"version": 1, "lists": lists, "months": months, "caps": caps, "items": items}
with open("src/data/seed.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)

# Conferência com os totais calculados pela planilha
tot = lambda cat: sum(((i.get("qty") or 0)*(i.get("unit") or 0) + (i.get("labor") or 0)) if cat=="obras" else (i.get("qty") or 0)*(i.get("unit") or 0) for i in items if i["cat"]==cat)
print("itens:", {c: sum(1 for i in items if i['cat']==c) for c in ("automacao","obras","itens")})
print("totais:", {c: round(tot(c),2) for c in ("automacao","obras","itens")}, "geral", round(sum(tot(c) for c in ("automacao","obras","itens")),2))
print("planilha Dashboard F15 =", wv["Dashboard 2027"]["F15"].value)
