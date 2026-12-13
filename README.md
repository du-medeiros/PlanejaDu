<div align="center">

<img src="docs/images/banner-github.png" alt="PlanejaDu — sua planilha de reforma virou um app Android" width="100%">

### Planejar a casa deixou de ser rolar planilha no celular.

**PlanejaDu** é um app Android **offline-first** para automação residencial, obras, pinturas e compras da casa —
com cronograma mensal, teto de gastos, importação da planilha de Excel e backup automático no Google Drive.

[![Build Android APK](https://github.com/du-medeiros/PlanejaDu/actions/workflows/android-build.yml/badge.svg)](https://github.com/du-medeiros/PlanejaDu/actions/workflows/android-build.yml)
[![APK](https://img.shields.io/github/v/release/du-medeiros/PlanejaDu?label=baixar%20APK&color=0D6E6E&logo=android&logoColor=white)](https://github.com/du-medeiros/PlanejaDu/releases/latest)
[![React](https://img.shields.io/badge/React%2019-TypeScript-1B2A4A?logo=react&logoColor=61DAFB)](https://react.dev)
[![Capacitor](https://img.shields.io/badge/Capacitor%208-Android-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com)
[![Offline-first](https://img.shields.io/badge/Offline--first-IndexedDB-0D6E6E)](#arquitetura)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-2FB5AC)](LICENSE)

[**Baixar o APK**](https://github.com/du-medeiros/PlanejaDu/releases/latest) ·
[**Testar a demo online**](https://du-medeiros.github.io/PlanejaDu/) ·
[**Ver o build**](https://github.com/du-medeiros/PlanejaDu/actions)

</div>

---

## Por que o PlanejaDu existe?

Começou como uma planilha: uma aba de automação, uma de obras e pinturas, uma de móveis e eletrodomésticos,
um dashboard somando tudo e um cronograma com teto de gastos por mês. Funcionava — no computador.

O problema aparecia na loja. Abrir o `.xlsx` no celular, achar a linha certa, mudar o status sem quebrar
uma fórmula, lembrar quanto tinha sobrado do mês. A planilha era boa demais para ficar inacessível
justamente na hora de decidir a compra.

O PlanejaDu é essa planilha virada do avesso: **os mesmos números e a mesma lógica de cálculo**,
só que no bolso, funcionando sem internet, com um toque para marcar o que foi comprado e por quanto.
E a planilha continua existindo — o app importa e exporta `.xlsx` sem perder aba, fórmula ou total.

> As telas e os dados abaixo são da **versão de demonstração** (`src/data/demo.json`), uma casa fictícia.

## Galeria

<table>
  <tr>
    <td align="center" width="33%"><b>Painel</b><br><sub>KPIs, alertas e gráficos</sub><br><br><img src="docs/images/screen-dashboard.png" width="230"></td>
    <td align="center" width="33%"><b>Itens</b><br><sub>Filtros, prioridade e status</sub><br><br><img src="docs/images/screen-itens.png" width="230"></td>
    <td align="center" width="33%"><b>Compras</b><br><sub>Checklist por cômodo</sub><br><br><img src="docs/images/screen-compras.png" width="230"></td>
  </tr>
  <tr>
    <td align="center"><b>Cronograma</b><br><sub>Mês a mês com teto de gastos</sub><br><br><img src="docs/images/screen-cronograma.png" width="230"></td>
    <td align="center"><b>Modo escuro</b><br><sub>O mesmo painel à noite</sub><br><br><img src="docs/images/screen-dashboard-dark.png" width="230"></td>
    <td align="center" valign="middle">
      <b>Claro vs. escuro</b><br><br>
      <sub>Tema do sistema, claro ou escuro —<br>escolhido em Ajustes e aplicado<br>em todas as telas e gráficos.</sub>
    </td>
  </tr>
</table>

## Principais recursos

- **Três frentes em um lugar** — Automação & Smart Home, Obras e Pinturas, Itens para a Casa, cada uma com seus campos (plataforma, tipo de serviço, material + mão de obra).
- **Painel** com orçamento do ano, realizado × falta, progresso, alertas de estouro e gráficos por frente, área interna/externa, cômodo e plataforma.
- **Cronograma mensal com teto de gastos**: cada mês mostra o previsto, quanto sobra do teto e todos os lançamentos — inclusive parcelas vindas de meses anteriores.
- **Valor pago × previsto**: ao marcar como comprado, o app pergunta em um toque se saiu pelo valor previsto ou por outro, e passa a mostrar quanto você economizou (ou estourou).
- **Parcelamento com ou sem juros**: `10×` distribui o valor pelos meses seguintes; informando o valor da parcela, o app calcula o total financiado e os juros embutidos.
- **Qualquer ano**: o ano do planejamento é configurável e os meses, filtros e exportações acompanham.
- **Checklist de compras** por cômodo, com botão para mandar a lista pronta no WhatsApp.
- **Excel de ida e volta**: importa `.xlsx` com pré-visualização (mesclar ou substituir) e exporta mantendo abas, fórmulas e totais da planilha original.
- **Backup**: `.json` completo (itens, anexos, listas, tetos), `.csv` para Excel e envio automático para a pasta privada do **Google Drive**.
- **Anexos por item**: várias fotos e orçamentos em PDF, direto no item.
- **Evolução do gasto**: um retrato por mês desenhando a curva de realizado × falta.
- **Lembrete mensal** opcional: no dia 1º, o app avisa o que está previsto e se passou do teto.
- **100% offline, 100% pt-BR**, modo claro e escuro, valores em `R$`.

## Baixar o APK

| | |
|---|---|
| **Release (recomendado)** | [Releases → `PlanejaDu.apk`](https://github.com/du-medeiros/PlanejaDu/releases/latest) — sempre o build mais recente da `main`. |
| **Demonstração** | `PlanejaDu-Demo.apk`, na mesma Release: dados fictícios, instala lado a lado com o app real. |
| **Direto do CI** | [Actions → Build Android APK](https://github.com/du-medeiros/PlanejaDu/actions/workflows/android-build.yml) → artifact `PlanejaDu-apk`. |
| **Sem instalar nada** | [du-medeiros.github.io/PlanejaDu](https://du-medeiros.github.io/PlanejaDu/) — a versão demo roda no navegador. |

No celular, permita "instalar apps desconhecidos" para o navegador ou gerenciador de arquivos e abra o `.apk`.

## Arquitetura

| Camada | Tecnologia |
| --- | --- |
| UI | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Recharts |
| Dados | IndexedDB via Dexie — tudo local, sem servidor |
| Android | Capacitor 8 (WebView nativo, SplashScreen, SystemBars, notificações locais) |
| Excel | ExcelJS (importação e exportação `.xlsx` com fórmulas) |
| Backup | Google Drive REST (`drive.appdata`) + login por Credential Manager |
| CI/CD | GitHub Actions: lint, testes, build web, APK assinado e publicado na Release |

```
src/lib/        cálculo (previsto × pago, parcelas), banco (Dexie), importação/exportação, Drive, notificações
src/pages/      Painel, Itens, Compras, Cronograma, Ajustes
src/components/ UI, editor de item, confirmação de compra, prévia de importação, logo
src/data/       seed da planilha real e dados de demonstração
tools/          build_seed.py (planilha → seed) e generate-assets.mjs (logo, ícones, splash)
android/        projeto nativo Capacitor (assinatura, ícones, splash)
docs/           imagens do README e kit do LinkedIn
```

## Rodando localmente

```bash
npm install
npm run dev               # app no navegador
npm test                  # testes (importação, cálculo, parcelas, Excel ida e volta)
npm run lint
npm run build             # build de produção
VITE_DEMO=1 npm run dev   # com os dados de demonstração

# Android (precisa de JDK 21 + Android SDK)
npm run cap:sync && cd android && ./gradlew assembleRelease
```

<details>
<summary><b>Importar e exportar (como funciona)</b></summary>

- **Importar do Excel**: escolha um `.xlsx` no formato da planilha. O app mostra uma pré-visualização
  (novos, atualizados, iguais, removidos) e você decide entre **Mesclar** (soma o que é novo, não apaga nada)
  e **Substituir** (o app fica igual ao arquivo). Dá para desfazer em *Ajustes → Dados*.
- **Exportar para Excel**: gera um `.xlsx` com as mesmas abas, fórmulas e totais, reimportável.
  Quatro colunas a mais que a planilha original — *Valor Pago*, *Data da Compra*, *Parcelas* e *Valor da Parcela* —
  guardam o que é só do app; planilhas sem essas colunas continuam sendo importadas normalmente.
- **Backup `.json`**: itens, anexos, listas, tetos e configurações, restaurável pelo mesmo botão de importar.
- **CSV**: separador `;`, decimal com vírgula e BOM — abre direto no Excel em português.

</details>

<details>
<summary><b>Backup no Google Drive (configuração única)</b></summary>

O app guarda o backup na pasta privada do app no seu Drive (`drive.appdata`): só ele enxerga esses arquivos.
Mantém `planejadu-latest.json` e um snapshot por dia (os 7 mais recentes).

1. No [Google Cloud Console](https://console.cloud.google.com/) crie um projeto e ative a **Google Drive API**.
2. Em **Tela de consentimento OAuth**, adicione o escopo `.../auth/drive.appdata` e seu e-mail em *Usuários de teste*.
3. Em **Credenciais → ID do cliente OAuth**, crie dois clientes: **Aplicativo da Web** (copie o *Client ID*) e
   **Android** (pacote `br.dev.medeiros.planejadu` + SHA-1 da chave de assinatura).
4. No app, em *Ajustes → Backup automático no Google Drive*, cole o *Client ID* e toque em **Conectar**.
   Para já vir preenchido no APK, crie a variável de repositório `GOOGLE_WEB_CLIENT_ID` em
   *Settings → Secrets and variables → Actions*.

Enquanto o app OAuth estiver em modo de teste, o Google expira o consentimento em poucos dias.

</details>

<details>
<summary><b>Assinatura do APK</b></summary>

O login do Drive só funciona se o SHA-1 cadastrado no Google for o da chave que assinou o APK. Por isso o
repositório inclui um keystore **de sideload** (`android/app/keystore/planejadu-sideload.jks`), que mantém
o mesmo SHA-1 em todo build:

```
SHA-1: 73:34:44:52:E2:97:AA:B4:4B:A1:A7:81:F3:09:AC:91:F1:BB:BC:12
```

A chave está num repositório público: serve para instalar por fora da Play Store, não para publicar o app.
Para usar uma chave privada, cadastre os secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD` — o workflow passa a usá-la.

</details>

<details>
<summary><b>Limitações conhecidas</b></summary>

- O backup no Drive precisa da configuração acima e de um aparelho com Google Play Services.
- Parcelas são distribuídas em meses cheios a partir do mês previsto; não há data de vencimento nem cálculo
  de taxa — os juros entram pelo valor da parcela informado.
- O gráfico de evolução começa do zero: o primeiro ponto é o mês em que o app foi instalado.
- O APK de demonstração não faz backup no Drive (o pacote `.demo` não está cadastrado no Google Cloud).

</details>

---

<div align="center">

**PlanejaDu** — feito por **[MedeirosDev](https://www.medeiros.dev.br)**

[www.medeiros.dev.br](https://www.medeiros.dev.br) · [GitHub](https://github.com/du-medeiros) · [LinkedIn](https://www.linkedin.com/in/eduardodmedeiros/)

<sub>Licenciado sob MIT · os dados das telas são fictícios</sub>

</div>
