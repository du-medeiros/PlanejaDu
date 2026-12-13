# PlanejaDu

App Android **offline-first** para planejar a casa — a planilha `planejamento_casa_2027_v2.xlsx` virou um aplicativo completo, com backup automático no Google Drive.

Feito por **[MedeirosDev](https://www.medeiros.dev.br)**.

- Itens de **Automação**, **Obras e Pinturas** e **Itens para a Casa**, com os mesmos cálculos da planilha (total = qtd × valor; obras = material × qtd + mão de obra).
- **Painel** com KPIs (total, realizado, pendente), barras de progresso, gráficos por frente, área interna/externa, cômodo, plataforma e mês.
- **Valor pago vs. previsto**: ao comprar, registre quanto saiu de fato e a data. O painel passa a mostrar o gasto real e quanto você economizou (ou estourou) em relação ao plano.
- **Parcelamento com ou sem juros**: `10×` distribui o valor pelos meses seguintes; informando o **valor da parcela**, o app calcula o total financiado e mostra os juros embutidos. O cronograma passa a mostrar o que realmente sai da conta por mês, inclusive virando o ano.
- **Qualquer ano**: o ano do planejamento é configurável (Ajustes ou as setas do cronograma). Meses, filtros, cronograma e planilha exportada acompanham.
- **Cronograma** com teto mensal editável, alerta de estouro e uma linha para o que cai fora do ano em foco. Tocar num mês abre os **lançamentos daquele mês** (compras e parcelas, com “parcela 3/6”), e um ano novo pode herdar os tetos do ano anterior num toque.
- **Modo compras**: checklist por cômodo, com botão para **mandar a lista pronta no WhatsApp**. Ao marcar um item, o app pergunta em um toque se saiu **pelo preço previsto ou por outro**, com data e parcelas.
- **Sugestão do mês**: dentro de um mês com teto sobrando, o app lista itens sem mês que caberiam ali e move com um toque.
- Filtros (cômodo, status, prioridade, plataforma, mês), busca global, link da loja e **anexos por item**: várias fotos e orçamentos em PDF (até 10 MB cada), que entram no backup.
- **Evolução do gasto**: o app guarda um retrato por mês e desenha a curva de realizado × falta ao longo do tempo.
- **Lembrete mensal** (opcional, Android): no dia 1º avisa quanto está previsto no mês e se passou do teto.
- Listas dinâmicas (cômodos, plataformas, categorias), tema claro/escuro, tudo em pt-BR e `R$`.
- Dados iniciais = a planilha original (30 itens, R$ 14.232,69), com "Restaurar dados iniciais" e "Zerar o app".

## Stack

| Camada | Tecnologia |
| --- | --- |
| UI | React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts |
| Dados locais | IndexedDB via Dexie (funciona 100% offline) |
| Android | Capacitor 8 (WebView nativo, SystemBars, Splash Screen) |
| Excel | ExcelJS (importar/exportar `.xlsx` com fórmulas) |
| Extras | Notificações locais (lembrete mensal), anexos em IndexedDB |
| Backup | Google Drive REST (`drive.appdata`, pasta privada do app) + login por Credential Manager |
| CI | GitHub Actions (JDK 21, Node 22) |

## Versão de demonstração

Cada build gera também o **PlanejaDu Demo**, com dados fictícios de uma casa de exemplo — serve para mostrar o app sem expor os seus dados.

- APK: `PlanejaDu-Demo.apk`, na mesma Release. Ele instala **lado a lado** com o app real (pacote `br.dev.medeiros.planejadu.demo`, nome "PlanejaDu Demo") e aparece com um aviso de demonstração no painel.
- Site: o mesmo build vai para o **GitHub Pages** a cada push na `main` → `https://du-medeiros.github.io/PlanejaDu/`.
  Para ligar, uma vez: *Settings → Pages → Build and deployment → Source: **GitHub Actions***. Enquanto estiver desligado, o job `pages` falha sozinho sem derrubar o build do APK.

## Baixar o APK

1. Abra **Actions → Build Android APK** neste repositório e escolha a execução mais recente (ou clique em **Run workflow**).
2. Em **Artifacts**, baixe `PlanejaDu-apk` (um `.zip` com o `.apk`).
3. Alternativa direta: a página **Releases** tem sempre o `PlanejaDu.apk` do último build da `main` (tag `latest`).
4. No celular, permita "instalar apps desconhecidos" para o navegador/gerenciador de arquivos e abra o `.apk`.

O build roda a cada push na `main` e também manualmente (`workflow_dispatch`). Antes de compilar ele executa lint, testes e o build web.

## Importar e exportar (Ajustes → Excel, backup e exportação)

- **Importar do Excel**: escolha um `.xlsx` no formato da planilha. O app mostra uma **pré-visualização** (novos, atualizados, iguais, removidos) e você escolhe:
  - **Mesclar** — soma o que é novo e atualiza o que mudou, sem apagar nada;
  - **Substituir** — o app fica igual ao arquivo (o que não está nele é removido).
  Toda importação em lote pode ser desfeita em **Ajustes → Dados → Desfazer**. O ano é detectado pelo arquivo (abas `Cronograma <ano>` / meses dos itens).
- **Exportar para Excel**: gera um `.xlsx` com as mesmas abas, fórmulas e totais, reimportável. Quatro colunas a mais que a planilha original — **Valor Pago (R$)**, **Data da Compra**, **Parcelas** e **Valor da Parcela (R$)** — guardam o que é só do app; planilhas sem essas colunas continuam sendo importadas normalmente.
  Na planilha, o cronograma mantém a lógica original (valor previsto lançado no mês da compra); a distribuição das parcelas é a visão do app.
- **Backup completo (.json)**: itens, fotos, listas, tetos mensais e configurações. Restaura tudo pelo mesmo botão de importar.
- **Exportar CSV**: separador `;`, decimal com vírgula e BOM, abre direto no Excel em português.

## Backup automático no Google Drive (configuração única)

O app guarda o backup na **pasta privada do app** no seu Drive (`drive.appdata`): só ele enxerga esses arquivos. Mantém `planejadu-latest.json` e um snapshot por dia (os 7 mais recentes). O backup roda sozinho pouco depois de cada alteração, ao voltar a ter internet e ao sair do app.

Como o Google exige um projeto próprio, faça uma vez:

1. No [Google Cloud Console](https://console.cloud.google.com/) crie um projeto e ative a **Google Drive API**.
2. Em **Tela de consentimento OAuth**, adicione o escopo `.../auth/drive.appdata` e inclua seu e-mail em **Usuários de teste**.
3. Em **Credenciais → ID do cliente OAuth** crie dois clientes:
   - **Aplicativo da Web** → copie o *Client ID*;
   - **Android** → pacote `br.dev.medeiros.planejadu` e o **SHA-1 da chave de assinatura** (veja abaixo).
4. No app, vá em **Ajustes → Backup automático no Google Drive**, cole o *Client ID* da Web e toque em **Conectar**.
   Para já vir preenchido no APK, crie a variável de repositório `GOOGLE_WEB_CLIENT_ID` em *Settings → Secrets and variables → Actions → Variables*.

Enquanto o app OAuth estiver em **modo de teste**, o Google costuma expirar o consentimento em poucos dias — se o login do Drive cair toda semana, publique a tela de consentimento.

### Assinatura do APK (SHA-1 estável)

O login só funciona se o SHA-1 cadastrado no cliente Android for o da chave que assinou o APK. Por isso o repositório inclui um keystore **de sideload** (`android/app/keystore/planejadu-sideload.jks`), que mantém o mesmo SHA-1 em todo build:

```
SHA-1: 73:34:44:52:E2:97:AA:B4:4B:A1:A7:81:F3:09:AC:91:F1:BB:BC:12
```

Essa chave está num repositório público: serve para instalar o app por fora da Play Store, não para publicá-lo. Se preferir uma chave privada, gere a sua e cadastre os *secrets* `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD` — o workflow passa a usá-la (e o SHA-1 a cadastrar muda). O log de cada build imprime o SHA-1 real do APK. Trocar de chave exige desinstalar a versão anterior.

## Desenvolvimento

```bash
npm install
npm run dev          # servidor local (web)
npm run lint && npm test && npm run build
npm run seed         # regenera src/data/seed.json a partir de tests/fixture-planejamento_casa_2027_v2.xlsx
npm run assets       # regenera logo, ícones adaptativos e splash (precisa de android/ criado)
npm run cap:sync     # build web + copia para o projeto Android
```

Compilar o APK localmente exige Android SDK + JDK 21: `npm run cap:sync && cd android && ./gradlew assembleRelease`.

## Estrutura

```
src/lib/        regras de cálculo (previsto × pago, parcelas), banco (Dexie), importação/exportação, Drive, backup automático
src/pages/      Painel, Itens, Compras, Cronograma, Ajustes
src/components/ UI, editor de item, prévia de importação, logo
src/data/       seed gerado da planilha original
tools/          build_seed.py (planilha → seed) e generate-assets.mjs (logo/ícones/splash)
android/        projeto nativo Capacitor (MainActivity, assinatura, ícones, splash)
.github/        workflow android-build.yml
```

## Limitações conhecidas

- O backup no Drive precisa da configuração única acima e de um aparelho com Google Play Services.
- Fotos ficam no aparelho e entram no backup `.json`/Drive; fotos muito grandes são redimensionadas ao anexar.
- Parcelas são distribuídas em meses cheios a partir do mês previsto; não há data de vencimento nem cálculo de taxa — os juros entram pelo valor da parcela que você informar.
- O gráfico de evolução começa do zero: o primeiro ponto é o mês em que você instalou o app.
- O APK de demonstração não faz backup no Drive (o pacote `.demo` não está cadastrado no Google Cloud).

---

Feito por **[MedeirosDev](https://www.medeiros.dev.br)** — www.medeiros.dev.br
