# Kit de publicação — LinkedIn

Dois textos prontos para copiar. **Opção A** acompanha a imagem única
(`linkedin-cover.png`); **Opção B** acompanha o carrossel (`slide-1.png` … `slide-5.png`).

Antes de publicar: troque `github.com/du-medeiros/PlanejaDu` se o link mudar e confira se o
APK mais recente está na aba Releases.

---

## Opção A — Storytelling + técnico (imagem única)

> Publicar com: `linkedin-cover.png` (1200×627)

```
Minha planilha de reforma tinha 30 itens, 6 abas e um dashboard bonito.
E era inútil exatamente onde eu precisava dela: no corredor da loja, com o celular na mão.

Resolvi transformar a planilha em um app Android. Nasceu o PlanejaDu.

A regra número um foi não perder nada: o app lê o .xlsx original, mantém as mesmas abas,
fórmulas e totais, e exporta de volta no mesmo formato. A planilha continua existindo —
só deixou de ser o único lugar onde os dados moram.

O que mudou no uso do dia a dia:

→ Offline-first. Os dados ficam no aparelho (IndexedDB), sem servidor e sem login para abrir o app.
→ Marcar "comprado" virou uma pergunta de um toque: saiu pelo previsto ou por outro valor?
   A partir daí o painel mostra economia ou estouro em relação ao plano.
→ Parcelamento que faz sentido para o bolso brasileiro: 10x não é um gasto em março,
   são dez lançamentos de março a dezembro — inclusive virando o ano.
→ Cronograma com teto mensal, alerta de estouro e a lista de tudo que cai em cada mês.
→ Backup automático na pasta privada do Google Drive, mais exportação .json e .csv.

Decisões técnicas: React 19 + TypeScript + Vite + Tailwind v4 no front, Capacitor 8 empacotando
o APK, Dexie sobre IndexedDB para o offline, ExcelJS para a ida e volta com o Excel, e o
GitHub Actions compilando, assinando e publicando o APK a cada push na main.

O código está aberto, com um APK de demonstração (dados fictícios) para quem quiser olhar sem
instalar nada: github.com/du-medeiros/PlanejaDu

Se você também tem uma planilha que já passou do ponto, esse caminho vale a pena.

#Android #React #TypeScript #Capacitor #BuildInPublic #SmartHome #OpenSource
```

---

## Opção B — Legenda curta (carrossel de 5 slides)

> Publicar com: `slide-1.png` … `slide-5.png` (1080×1350, nessa ordem)

```
Transformei a planilha de reforma e automação da minha casa em um app Android offline-first.

Arrasta para o lado 👉

1. De onde veio a ideia
2. Por que a planilha não resolvia no celular
3. O que o app faz (cronograma com teto mensal, parcelas, gráficos)
4. Como os dados continuam seus (.xlsx, .json, Google Drive)
5. A stack e o build automático do APK no GitHub Actions

Código aberto + APK de demonstração: github.com/du-medeiros/PlanejaDu

Qual recurso você colocaria no próximo release? Comenta aí 👇

#Android #React #Capacitor #BuildInPublic #SmartHome #OpenSource #DevBR
```

---

## Dicas rápidas de publicação

- As duas primeiras linhas são o que aparece antes do "ver mais": não gaste elas com contexto.
- O LinkedIn reduz o alcance de posts com link externo no corpo. Alternativa: deixar o link do GitHub
  no primeiro comentário e trocar o endereço no texto por "link nos comentários".
- Carrossel: suba os 5 PNGs em ordem como documento (PDF) ou use o editor de carrossel do LinkedIn.
- Melhor horário para público dev no Brasil: terça a quinta, entre 8h e 10h ou por volta das 19h.
