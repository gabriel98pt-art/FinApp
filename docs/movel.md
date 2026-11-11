# movel: a FinApp nativa (React Native)

Escrito a partir do código da fase P0 do [plano](planos/migracao-react-native.md). Se divergir do código, vale o código.

`movel/` é um projeto Expo próprio (SDK 58, New Architecture, `expo-router`, dev client, sem Expo Go), copiado e adaptado da TVDE Pro (`TVDE-Pro/movel/`). Convive com a app Capacitor: a Capacitor (`ios/`, `src/`) não foi tocada e fica congelada; a nativa lê e grava a mesma conta (`users/{uid}/fin_v5/...`).

## Comandos (em `movel/`)

- `npm ci` (instala e corre o `postinstall`, que copia o pdf.js para `assets/pdfjs/`). O ESLint vem da raiz: fazer `npm ci` na raiz primeiro.
- `npm run lint`, `npm run typecheck`, `npm test` (jest-expo + Testing Library), `npm run export` (prova que o Metro resolve `../src`).
- Aparelho: `APPLE_TEAM_ID=<equipa> npx expo prebuild --platform ios`, depois `xcodebuild -workspace ios/FinAppDev.xcworkspace -scheme FinAppDev -configuration Release -destination id=<UDID> -derivedDataPath ios/build/dd -allowProvisioningUpdates build` e `xcrun devicectl device install app --device <UDID> ios/build/dd/Build/Products/Release-iphoneos/FinAppDev.app`. Para o simulador, `-destination 'generic/platform=iOS Simulator'` e `xcrun simctl install`. `npx expo run:ios` falha a criar perfis na primeira vez com um bundle id novo.
- `ios/` e `android/` são gerados (prebuild) e não vão para o git. Mudar `app.config.ts` pede `npx expo start --clear`.

- Conta gratuita da Apple: no máximo 3 apps instaladas por iPhone (erro «maximum number of installed apps using a free developer profile»). Com a TVDE Pro, a TVDE Pro Dev e a FinApp já instaladas, a FinApp Dev não entra até se apagar uma ou até a conta paga estar ativa. O simulador não tem este limite. Em Release, o JS vai dentro da app (não precisa do Metro).

## Variantes (`APP_VARIANT`)

- `development` (omissão): «FinApp Dev», `com.gabriel98pt.finapp.dev`, esquema `finapp-dev`, ícone com faixa âmbar (`assets/icon-dev.png`, gerado por `node scripts/gerar-icone-dev.mjs`). Convive no iPhone com a Capacitor (`com.gabriel98pt.finapp`).
- `production`: «FinApp», `com.gabriel98pt.finapp`, esquema `finapp`. Só para a troca final (P15).
- A equipa de assinatura vem de `APPLE_TEAM_ID` e nunca entra no repositório.

## Como se partilha `src/`

- `@partilhado/x` aponta para `../src/x` (Metro em `metro.config.js`, `tsconfig.json` e `jest.config.js`). Só código puro: `utils/`, `types/`, `constants/`, `services/` e `stores/` sem APIs do browser. Nunca componentes, hooks de DOM nem CSS.
- O Metro observa `../src`, bloqueia o `node_modules` da raiz (senão há dois Reacts e dois zustand) e troca ficheiros web pelos de `movel/substitutos/` (mesmo caminho em `src/`):
  - `services/firebase.ts` por `firebase.native.ts`: SDK web com `getReactNativePersistence` sobre MMKV. A config pública está em `src/services/firebaseConfig.ts`, partilhada pelos dois.
  - `stores/persistenciaAdiada.ts` por `persistenciaAdiada.native.ts`: MMKV; a fila escreve ao ir para segundo plano (`AppState`).
- MMKV em dois armazéns: `finapp-auth` (sessão do Firebase) e `finapp-stores` (espelhos).
- `pdfjs-dist` e o `?url` do worker (só do Vite), importados por `extrairExtratoPdf.ts`, resolvem para vazio: na app nativa essa função nunca corre.
- Os testes da lógica de `src/` continuam no vitest da raiz; o vitest ignora `movel/**`, e o ESLint e o `tsc -b` da raiz também não veem `movel/`.

## Leitura de PDF (prova da P0)

- `pdf/useLeitorPdf.tsx` monta uma WebView escondida com `pdf/htmlLeitorPdf.ts`. O pdf.js (leitor e worker, `assets/pdfjs/*.pdfjs`, copiados de `node_modules` pelo `postinstall` e fora do git) vai dentro da página como texto e importa-se por URL de Blob; o worker corre na própria página (`globalThis.pdfjsWorker`), sem `new Worker`. A página devolve `ItemTexto[][]`, validado em `pdf/mensagemLeitor.ts` antes de entrar na lógica.
- O ecrã de prova lê `assets/prova/extrato-teste.pdf` (ActivoBank fictício, gerado por `scripts/gerar-pdf-teste.mjs`) e passa o resultado a `extrairActivoBank` de `src/utils/importacao/extrairExtratoPdf.ts`.
- A leitura da página repete o ciclo de `extrairExtratoPdf` (sem fontes, página limpa, documento destruído) em JavaScript puro. Na P6 passa a haver um só sítio, junto com a escolha do leitor por banco (hoje dentro de `extrairExtratoPdf`).
- Por provar na P6: PDFs reais de 13 páginas, memória do WebView e o plano B (PDFKit).

## Estrutura

- `app/`: rotas (`index`, `login`). Nunca pôr `*.test.*` aqui (o `expo export` falha).
- `prova/`: login e ecrã de prova (hoje, mês atual, fatura de cada cartão de crédito, leitura de PDF). Substituídos pelas fases P1 a P3.
- `pdf/`, `armazenamento/` (adaptador MMKV do Auth e fila adiada), `substitutos/`, `tipos/`, `tema.ts` (tokens de `tokens.css` e `motion.css`, claro e escuro, `useTema()`).
- Dependências todas com versão fixa; para atualizar, `npx expo install <pacote>` e voltar a fixar.

## Por fazer

`utils/dados/imagem.ts` (canvas), `confirmarStore` e outros ficheiros que ainda não foram usados pela nativa não foram verificados no Hermes. Os testes jest correm em Node (V8) e não provam o Hermes; só o ecrã no aparelho prova.
