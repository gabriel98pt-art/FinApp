# movel: a FinApp nativa (React Native)

Escrito a partir do código das fases P0, P1 e P2 do [plano](planos/migracao-react-native.md). Se divergir do código, vale o código.

`movel/` é um projeto Expo próprio (SDK 58, New Architecture, `expo-router`, dev client, sem Expo Go), copiado e adaptado da TVDE Pro (`TVDE-Pro/movel/`). Convive com a app Capacitor: a Capacitor (`ios/`, `src/`) não foi tocada e fica congelada; a nativa lê e grava a mesma conta (`users/{uid}/fin_v5/...`).

## Comandos (em `movel/`)

- `npm ci` (instala e corre o `postinstall`, que copia o pdf.js para `assets/pdfjs/`). O ESLint vem da raiz: fazer `npm ci` na raiz primeiro.
- `npm run lint`, `npm run typecheck`, `npm test` (jest-expo + Testing Library), `npm run export` (prova que o Metro resolve `../src`).
- Prova da vitrine fora da produção: `APP_VARIANT=production npx expo export --platform ios --output-dir <pasta> --clear` e procurar um texto da vitrine («Campos e folhas») com `strings -a <pasta>/_expo/static/js/ios/*.hbc`: tem de dar 0 (na variante development dá 1).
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
- No jest, `moduleNameMapper` (`jest.config.js`) espelha o Metro: `./persistenciaAdiada` é o substituto em MMKV, e `firebase/*` resolve para o `node_modules` do `movel/` (senão os serviços de `../src` usariam o Firebase da raiz e um `jest.mock` daqui não os apanhava).
- `pdfjs-dist` e o `?url` do worker (só do Vite), importados por `extrairExtratoPdf.ts`, resolvem para vazio: na app nativa essa função nunca corre.
- Os testes da lógica de `src/` continuam no vitest da raiz; o vitest ignora `movel/**`, e o ESLint e o `tsc -b` da raiz também não veem `movel/`.

## Leitura de PDF (prova da P0)

- `pdf/useLeitorPdf.tsx` monta uma WebView escondida com `pdf/htmlLeitorPdf.ts`. O pdf.js (leitor e worker, `assets/pdfjs/*.pdfjs`, copiados de `node_modules` pelo `postinstall` e fora do git) vai dentro da página como texto e importa-se por URL de Blob; o worker corre na própria página (`globalThis.pdfjsWorker`), sem `new Worker`. A página devolve `ItemTexto[][]`, validado em `pdf/mensagemLeitor.ts` antes de entrar na lógica.
- O ecrã de prova lê `assets/prova/extrato-teste.pdf` (ActivoBank fictício, gerado por `scripts/gerar-pdf-teste.mjs`) e passa o resultado a `extrairActivoBank` de `src/utils/importacao/extrairExtratoPdf.ts`.
- A leitura da página repete o ciclo de `extrairExtratoPdf` (sem fontes, página limpa, documento destruído) em JavaScript puro. Na P6 passa a haver um só sítio, junto com a escolha do leitor por banco (hoje dentro de `extrairExtratoPdf`).
- Por provar na P6: PDFs reais de 13 páginas, memória do WebView e o plano B (PDFKit).

## Estrutura

- `app/`: rotas (`index`, `login`, `vitrine`). Nunca pôr `*.test.*` aqui (o `expo export` falha).
- `ecras/`: ecrãs definitivos (por agora só `EcraLogin`). `prova/`: ecrã de prova (dados reais da conta, estado da sincronização, hoje, mês atual, fatura de cada cartão de crédito, leitura de PDF), substituído pelo Início na P3.
- `sessao/`: ligação à conta (ver «Sessão e sincronização»).
- `pdf/`, `armazenamento/` (adaptador MMKV do Auth e fila adiada), `substitutos/`, `tipos/`, `tema.ts` (tokens de `tokens.css` e `motion.css`, claro e escuro, `useTema()`).
- Dependências todas com versão fixa; para atualizar, `npx expo install <pacote>` e voltar a fixar.

## Componentes base (P1, `componentes/`)

Cada um é o porte do equivalente de `src/components/` (mesmo nome e mesmas props em português), com o `.test.tsx` ao lado. Cores, letra (`letra`), cantos (`raio`), espaços (`espaco`), mola (`mola`) e alvo de 44 pt vêm de `tema.ts`. O desenho comum (vidro dos cartões, cor com opacidade, movimento reduzido) está em `componentes/base.ts`.

- `Botao`: 5 estilos e 3 tamanhos; o pequeno desenha 34 e mantém o alvo de 44 com `hitSlop`. Só um primário por ecrã é convenção, não é imposto.
- `BottomSheet`: folha nativa `formSheet` do react-native-screens (via `ScreenStack` e `ScreenStackItem`); não se usou o `@gorhom/bottom-sheet` porque a folha nativa chegou (arrastar, véu, teclado e movimento reduzido são do sistema). Regras aprendidas no simulador: o primeiro ecrã de uma pilha nunca é folha, por isso há um ecrã vazio à frente; fechar é tirar o ecrã da pilha (`activityState` não pode baixar); `onFinishTransitioning` diz quando a saída acabou (`aoFicarFechada`); `tamanho="conteudo"` ajusta a altura e NÃO tem ScrollView (o iOS desloca o conteúdo), `"grande"` tem altura fixa de 94% e rola. Uma folha dentro de outra empilha-se sozinha.
- `ConfirmarAcao.ts`: `confirmarAcao(mensagem, { verbo, perigo })` com a assinatura do `confirmarStore` da web, mas sobre o alerta nativo (não há componente para montar). Ações de menus que abrem alertas esperam por `aoFicarFechada`.
- `Toast`: monta-se uma vez na raiz (`app/_layout.tsx`), lê o `toastStore`, aparece no topo. Fica por baixo de uma folha aberta (a folha é uma camada nativa à parte).
- `CampoMoeda` e `CampoValorDestaque`: a regra é `valorAposEntrada` (`entradaCampo.ts`, função pura testada): compara o texto novo com o mostrado, aplica `aplicarTecla` ou `parseMoney` e devolve cêntimos inteiros.
- `ListaLancamentos`: sem paginador; «Ver mais» mostra mais 15. `KpiCard`: modo discreto mostra `••••` (a web desfoca).
- `iconesCategoria.ts`: os ids da web com os ícones do `lucide-react-native`; um teste confere que a lista é igual à de `src/constants/aparenciaCategoria.ts`.
- Vitrine: `dev/vitrine/` e a rota `app/vitrine.tsx`; abre-se pelo botão «Abrir vitrine» do ecrã de prova. Só existe na variante `development`: com `APP_VARIANT=production` o `metro.config.js` bloqueia a rota e a pasta, por isso nem entram no bundle (testado em `metro.config.test.ts` e provado com o `expo export`: 3827 módulos contra 3857, sem nenhum texto da vitrine). A guarda `Constants...variante` na rota fica como segunda linha de defesa.
- `FaixaSync`: o aviso de sincronização (ver abaixo). `Seletor` com `invalido` não muda o desenho (a web só põe `aria-invalid`, sem estilo; vermelho é só para apagar): a informação vai para o leitor de ecrã como dica.
- Testes: `jest.reanimated-mock.js` substitui o Reanimated 4 (conta molas e pulsos) e `jest.setup.js` substitui as folhas nativas. Dependências novas (versões fixas, as da TVDE Pro): `react-native-reanimated`, `react-native-worklets`, `react-native-svg`, `lucide-react-native`.
- No simulador: `pod install` precisa de `LANG=en_US.UTF-8`. O Simulator.app não corre nesta máquina, por isso não há toques; valida-se com um roteiro temporário que abre e fecha folhas por temporizador e capturas com `simctl io booted screenshot`. O aviso «Abrir com FinApp Dev?» de `simctl openurl` não se consegue aceitar sem toques.

## Sessão e sincronização (P2, `sessao/`)

- Login: `ecras/EcraLogin.tsx` (e-mail e senha, recuperar senha, `mensagemDeErroAuth` da web). Não há registo de contas na nativa. A sessão do Firebase Auth persiste no MMKV `finapp-auth`; o `authStore` partilhado decide a rota (`app/index.tsx` redireciona para `/login`).
- `sessao/useSessaoConta.ts` (montado em `app/_layout.tsx`, no lugar do `useSyncConta` da web): sem sessão chama `esquecerConta()`; com sessão chama `prepararConta(uid)`, `iniciarSyncConta(uid)` (os 10 `observarX` partilhados, sem alterações) e `observarLigacao`. `useContaPronta()` (usado em `app/index.tsx`) só deixa mostrar a conta depois de `prepararConta`.
- Espelhos: as 10 stores `finapp-*` continuam a ser as de `src/stores` (`criarStoreEspelho`), persistidas pelo substituto `persistenciaAdiada.native` (MMKV `finapp-stores`; a fila adiada escreve ao ir para `inactive` ou `background` pelo `AppState`). Abrir sem rede mostra o último acesso porque as stores hidratam do MMKV e `carregado` é persistido.
- Troca de conta: `contaAtiva.ts` guarda no MMKV a marca `finapp-conta-uid`. `prepararConta(uid)` apaga os espelhos se a marca for outra (ou não existir); `esquecerConta()` apaga espelhos e marca ao ficar sem sessão e esvazia (`clearAll`) os dois armazéns MMKV, repondo só o tema e a vista de Cartões. Nota verificada no simulador: o `clearAll` deixa o ficheiro com tamanho lógico zero mas não apaga os bytes antigos (ficam na pasta privada da app até serem reescritos); apagar de vez pediria `deleteMMKV` e recriar o armazém. `espelhos.ts` repõe as 10 stores, o rascunho da importação e as chaves MMKV (usando o `removeItem` do substituto, que limpa também a fila). Ficam o tema e a vista de Cartões (são do aparelho). Testado em `sessao/trocaDeConta.test.tsx`.
- Estado para a interface: `syncEstado.ts` (`useEstadoSync`: `a-carregar`, `ok`, `offline`, `erro`) e `ligacao.ts` (`.info/connected`, só leitura; só diz «sem ligação» passados 2,5 s). `componentes/FaixaSync.tsx` mostra o aviso amarelo. «Tentar novamente» reinicia as subscrições guardando e repondo o estado dos espelhos (a limpeza do `syncService` esvaziaria o ecrã e, sem rede, não voltava a encher).
- Histórico (desfazer e refazer): o `historicoStore` partilhado, ligado por `iniciarSyncConta`; sem UI até P4 (`sessao/historico.test.ts` com o banco simulado).
- Nesta fase a nativa não grava nada na conta (o ecrã de prova só lê). Fica por fazer, para a P2b e seguintes: a caixa de saída durável, e capturar erros soltos em `erros_app` (`useCapturarErros` da web grava na conta; ainda não há equivalente).

## Por fazer

`utils/dados/imagem.ts` (canvas), `confirmarStore` e outros ficheiros que ainda não foram usados pela nativa não foram verificados no Hermes. Os testes jest correm em Node (V8) e não provam o Hermes; só o ecrã no aparelho prova.
