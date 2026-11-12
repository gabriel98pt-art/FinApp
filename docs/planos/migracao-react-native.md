# Plano: FinApp nativa em React Native (Expo), com SwiftUI onde fizer sentido

Estado: proposta do advisor (11/11/2026), à espera do OK do Gabriel para arrancar a P0. Decisão já tomada pelo Gabriel: interface nativa em React Native (Expo) e SwiftUI para widgets, App Intents e extensões. O Android vem depois.
Legenda: [V] verificado no código; [G] conhecimento geral, por confirmar.

## Pontos que mudam o desenho em relação à TVDE Pro

1. **PDF:** a leitura dos extratos depende do `pdfjs-dist` e do seu worker (`src/utils/importacao/extrairExtratoPdf.ts:56`), que não correm em React Native. Os leitores de cada banco já são lógica pura e reaproveitam-se tal como estão (`:132`, `:279`, `:389`, `:510`).
2. **Registo sem rede:** a FinApp não tem a caixa de saída durável que a TVDE Pro tem (`outbox`). Um registo feito sem rede perde-se se a app fechar. Ver pergunta 1.
3. **Inteligência artificial:** o copiloto chama um endereço relativo (`/api/copiloto-ia`, em `src/services/copilotoIA.ts:75`). Na app nativa tem de passar a endereço completo.
4. **Datas:** não há nenhum `Intl` em `src/` e `hojeIso` usa a data local (`calculos.ts:122`). O risco de datas erradas é menor do que foi na TVDE Pro.

## 1. Estratégia

- **Pasta `movel/` ao lado de `src/`**, projeto Expo próprio (com prebuild e dev client, sem Expo Go), copiado do modelo da TVDE Pro (`TVDE-Pro/movel/`). O Metro observa `../src`, o alias `@partilhado/*` aponta para `../src/*` e as versões nativas de ficheiros web ficam em `movel/substitutos/`, para o Vite e o `tsc -b` da raiz não as verem [V: `TVDE-Pro/movel/metro.config.js`, `tsconfig.json`].
- **A app Capacitor fica congelada:** recebe só correções e mudanças de fórmulas ou de dados (que vivem em `src/` e chegam às duas apps). Funcionalidades novas só na nativa. A troca só acontece com paridade, verificada na lista da fase P15.
- **Mesma conta e mesmos dados:** `users/{uid}/fin_v5/...` e `database.rules.json` sem alterações. Nada se migra. Enquanto as duas apps coexistirem, a nativa nunca grava um formato que a Capacitor não saiba ler [V: `docs/migracoes.md:39`]. Campos novos só opcionais, normalizados na leitura e gravados na primeira escrita real.
- **O que se partilha** [V, sem contar ficheiros de teste]: `utils/` (45 ficheiros, 9701 linhas), `types/` (11), `constants/` (8), `services/` (16, 2790 linhas) e as stores zustand (19, 735 linhas). Trocam por substitutos:
  - `services/firebase.ts`, que usa as persistências do browser (`:7-9`);
  - `stores/persistenciaAdiada.ts`, que usa `localStorage` e os eventos `visibilitychange` e `pagehide` (`:57-60`), e passa a MMKV com gravação quando a app vai para segundo plano (`AppState`);
  - `utils/dados/imagem.ts:71` (canvas), que passa a `expo-image-manipulator`;
  - a leitura de PDF em `extrairExtratoPdf.ts:56`. Os leitores por banco, que trabalham sobre `ItemTexto[][]`, ficam iguais.
- **O que desaparece:** `pwaStore`, `usePwaUpdate`, `useRecarregarChunkFalho` e `useIgnorarArquivoSolto`.
- **O que se reescreve:** `hooks/` (21 ficheiros), `components/` (54), `layout/` (10), `pages/` (40, 11 790 linhas) e 9923 linhas de CSS.
- **Firebase:** fica o SDK web (`firebase` ^12), como a TVDE Pro decidiu. `firebase.native.ts` usa `initializeAuth` com `getReactNativePersistence` sobre MMKV [G]. `syncService`, `iniciarSyncConta` e os 10 `observarX` reaproveitam-se [V: `docs/arquitetura.md`]. Login só por e-mail e senha, como hoje. `@react-native-firebase` fica para reavaliar antes da loja (App Check, Crashlytics).
- **Armazenamento local:** `react-native-mmkv` para os espelhos `finapp-*` e para a sessão.
- **Navegação:** `expo-router` com barra de abas própria, igual à do telemóvel de hoje: Início, Receitas, botão +, Despesas e Mais. O Mais abre Cartões, Planeamento, Análise, Veículo, TVDE e Definições [V: `docs/telas-e-rotas.md`, «Abas»]. Os redirecionamentos (`/parcelas`, `/importar`, `/metas`...) passam a links internos da app. O `?registro=` passa a `finapp://registo/<tipo>`; o Atalho do Toque Traseiro tem de ser refeito.
- **Gráficos:** SVG desenhado à mão com `react-native-svg`. A lógica de `utils/analise/graficos.ts` reaproveita-se.
- **Folhas e gestos:** primeiro a folha nativa do react-native-screens (`formSheet`); `@gorhom/bottom-sheet` só se não chegar. Reanimated e gesture-handler substituem `useDragToClose` e `usePullToRefresh` (este passa a `RefreshControl`).
- **Tema e design:** os tokens de `src/styles/tokens.css` e `motion.css` passam a `movel/tema.ts`, com claro e escuro, `useTema()` e `useReducedMotion()`. O «vidro» faz-se com `expo-blur`; no Android o desfoque é mais fraco [G]. Regras de `DESIGN.md` mantidas: `Botao` com 5 estilos e 3 tamanhos, um só botão primário por ecrã, alvos de 44 pt, escala de letra `--fs-*`.
- **Testes:** a lógica continua no vitest da raiz (1469 dos 1965 testes estão em utils, services, stores e constants [V]). Os ecrãs nativos testam-se com jest, `jest-expo` e Testing Library. Os testes web só se apagam no corte, com autorização do Gabriel.

## 2. Fases

Esforço: P pequeno, M médio, G grande. Cada fase passa pelo revisor, pelas 4 verificações da raiz e pelas de `movel/`, e termina instalada no iPhone.

- **P0 Fundação (M).** Projeto Expo, Metro e substitutos copiados da TVDE Pro, `tema.ts`, CI de `movel/` (lint, typecheck, jest). Incluir uma prova cedo da leitura de PDF (maior risco).
  - Feito quando: a app abre no iPhone com login real e mostra `hojeIso()`, `mesAtual()` e o total da fatura de um cartão iguais aos da web na mesma conta; há uma só cópia do React; o CI da raiz continua verde.
  - Depende de: nada. Bloqueia tudo.
- **P1 Componentes base (G).** Botao, Pagina, BottomSheet, Toast, ConfirmarAcao, CampoMoeda, CampoValorDestaque, SeletorData, SeletorMes, Seletor, SeletorCategoria, CategoriaBolha, KpiCard, ListaLancamentos, ItemComMenu, MenuAcoesItem, EstadoVazio, Esqueleto e Avatar. Os que já existem na TVDE Pro copiam-se e adaptam-se (não se partilham entre os dois projetos).
  - Feito quando: vitrine em dev, testes, claro e escuro, movimento reduzido e 44 pt.
  - Depende de: P0.
- **P2 Login, sessão e sincronização (M).** Login, recuperar senha, `iniciarSyncConta`, espelhos MMKV, `historicoStore` (desfazer e refazer).
  - Feito quando: reabrir sem rede mostra os dados; sair e entrar noutra conta não deixa nada da anterior.
  - Depende de: P1.
- **P2b Caixa de saída durável (M). FEITA (11/11/2026), ver `docs/movel.md`.** Reaproveitar `outbox.ts`, `gravarComLimite.ts` e `plataformaOutbox.ts` da TVDE Pro, com MMKV e AppState. Os serviços de registo enviam um pacote por um único ponto de entrada. Fora da fila: `contribuirFundo`, lista da configuração, restaurar cópias, mudar nomes (pedem rede, com aviso). Desfazer/refazer e importação passam pela mesma fila.
  - Feito quando: um registo feito sem rede e com a app fechada aparece na conta ao voltar a rede, sem duplicar; recusa definitiva vai para quarentena; testes da fila passam.
  - Depende de: P2. Bloqueia P4 e P12.
- **P3 Estrutura e ecrãs de leitura (G). FEITA (11/11/2026), ver `docs/movel.md`.** Abas, Mais, cabeçalho com seletor de mês, Início, Receitas, Despesas, Calendário e o sino de notificações.
  - Feito quando: na mesma conta, lado a lado com a web, uma lista de 20 números confere.
  - OBRIGATÓRIO (revisão da P2b): mostrar FORA do modo de desenvolvimento quantos registos faltam enviar e o que está em quarentena (`contarPendentes`, `lerQuarentena`), com «Tentar de novo» e «Descartar». Hoje a quarentena só aparece em `movel/prova/CaixaDeSaida.tsx`, e só em desenvolvimento. Ajustar a mensagem `MSG_RECUSADO` (`src/utils/dados/erroDados.ts`) para apontar para esse ecrã. Antes de «Sair» da conta, avisar se há pacotes por enviar.
  - Depende de: P2.
- **P4 Registo e edição (G, zona frágil: é a primeira fase que GRAVA).** RegistroRapido com a folha de parcelamento, editar, apagar, desfazer, o link interno de registo e o Atalho. Dividida pelo advisor (11/11/2026) em sete sub-fases, sempre em sequência e cada uma revista antes da seguinte, só na conta de teste:
  - **P4a** criar despesa e receita simples (`montarRegisto`, menu do «+», folha `RegistoRapido`, prova de paridade com a web). **FEITA (11/11/2026), ver `docs/movel.md`.**
  - **P4b** editar e apagar. **FEITA (11/11/2026), ver `docs/movel.md`.** **P4c** desfazer e refazer. **LÓGICA FEITA (11/11/2026), ver `docs/movel.md`; os botões NÃO estão montados: a web retirou-os (commit 08c5edd) e montá-los na folha «Mais» espera pelo Gabriel.** **P4d** reembolso e trocar o lado receita/despesa. **FEITA (11/11/2026), ver `docs/movel.md`.** **P4e** compra parcelada (folha do parcelamento). **FEITA (11/11/2026), ver `docs/movel.md`.** **P4f** veículo (abastecimento e despesa). **FEITA (11/11/2026), ver `docs/movel.md`.** **P4g** link interno `finapp://registo/<tipo>` e Atalho (o do Toque Traseiro atual abre a web e não se muda; a nativa terá o seu link). **FEITA (11/11/2026), ver `docs/movel.md`; arranque a frio e segundo plano com o `openurl` real por provar no iPhone.**
  - Decisões do advisor: o `renomear.ts` (cascatas) NÃO é usado pelo registo, por isso sai da P4: passa para a P9 (categorias e fontes) e para a P8 (locais). O orçamento por categoria não entra na P4. A web NÃO passa a usar a lógica nova (seria refatorar; fica em `PENDENCIAS.md`).
  - Feito quando: o que se cria ou edita na nativa aparece na web em segundos; cada sub-fase tem a sua prova de paridade com a web e a prova no simulador.
  - Depende de: P3.
- **P5 Cartões, faturas e parcelas (G, zona frágil).** `Cartoes.tsx` (1061 linhas), `Parcelas.tsx` (730), `Transacoes.tsx` (515), `FolhaValoresParcela`, pagar fatura total e parcial. Dividida pelo advisor (11/11/2026) em cinco sub-fases, sempre em sequência e cada uma revista antes da seguinte, só na conta de teste. Os fundos passam para a P7 (estão no Planeamento).
  - **P5a** Cartões SÓ LEITURA: por mês, cada cartão de crédito com total, pago, falta, estado da fatura, fecho e vencimento; cada conta de débito com o saldo de hoje. **FEITA (11/11/2026), ver `docs/movel.md`.**
  - **P5b** extrato Transações e Parcelas, só leitura. **FEITA (11/11/2026), ver `docs/movel.md`.**
  - **P5c** escrita das parcelas, incluindo `FolhaValoresParcela` (e levantar a trava de editar parcelas da P4b; apagar o pagamento de uma parcela continua a fazer-se pela parcela, como na web). **FEITA (11/11/2026), ver `docs/movel.md`.**
  - **P5d** faturas: pagar (total e parcial), remover pagamento, reabrir, valor manual e ajustar saldo. **Pagar fica SÓ com rede para sempre**: `cfg/faturasPagas/{cartão}/{mês}` não pode mudar de formato enquanto a app Capacitor ler `Array.isArray(entrada.pagamentos)`, e a lista grava-se inteira (ver `exigirRede` em `docs/movel.md`). **FEITA (11/11/2026), ver `docs/movel.md`.**
  - **P5e** transferências entre contas, mover uma carga para despesas e os botões «Abrir em...» do extrato. **FEITA (11/11/2026), ver `docs/movel.md`.**
  - Feito quando: em 3 meses e em cada cartão, o total e o vencimento são iguais aos da web; pagar a fatura vai num só `update`.
  - Depende de: P4.
- **P6 Importação (G, zona frágil).** Escolher ficheiro (CSV, TXT, PDF) com `expo-document-picker`. O PDF lê-se numa WebView escondida com o mesmo `pdfjs-dist`, que devolve `ItemTexto[][]`. A revisão, os duplicados e a confirmação ficam iguais.
  - Tratar também: (1) importação parcial: com a caixa de saída, uma linha recusada pelo servidor deixa a importação parcial e só se vê na quarentena; (2) defeito antigo: dois pagamentos da mesma fatura no mesmo extrato (o segundo apaga o primeiro da lista, ver `PENDENCIAS.md` e `src/services/importacaoPagamentosDuplos.test.ts`).
  - Dividida pelo advisor em sub-fases: **P6a** escolher ou colar CSV e TXT, analisar e ver as linhas, SÓ LEITURA. **FEITA (11/11/2026), ver `docs/movel.md`.** **P6b** ler PDF (WebView com o pdf.js). **FEITA (12/11/2026), ver `docs/movel.md`; falta o PDF real de 13 páginas no iPhone, com o Gabriel.** **P6c** editar linhas, tratar duplicatas e confirmar a importação (a gravar). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P6d** pagamentos de fatura na importação, o estado do envio e desfazer a importação. **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.**
  - Feito quando: os mesmos extratos (ActivoBank conta e cartão, Wise, Revolut, CSV) dão as mesmas linhas que na web; um PDF de 13 páginas abre no iPhone sem a app fechar.
  - Depende de: P5.
- **P7 Planeamento e Análise com Copiloto (G).** Planejamento, metas, orçamento, os gráficos da Análise em SVG, o Copiloto local e o Copiloto com IA (endereço completo da Vercel; a função não verifica a origem do pedido [V: `api/copiloto-ia.ts`]).
  - **P7a** Análise SÓ LEITURA: anel da taxa, receitas vs despesas, o mês vs a média, gasto por semana, categorias e maiores gastos, em SVG com o `react-native-svg` (sem biblioteca de gráficos). **FEITA (12/11/2026), ver `docs/movel.md`.**
  - **P7b** Planeamento: abas Orçamento e Metas SÓ LEITURA (os 4 KPIs de cada uma, tetos por categoria, meta, fundos e o resumo de 12 meses). **FEITA (12/11/2026), ver `docs/movel.md`.**
  - **P7c** Orçamento: definir, editar e apagar tetos por categoria e o total mensal, a GRAVAR (zona frágil: `cfg`). **FEITA (12/11/2026), ver `docs/movel.md`.**
  - **P7d** Fundos: registar, apagar e contribuir, a GRAVAR (zona frágil: dinheiro; contribuir soma no servidor, só com rede, fora da caixa). **FEITA (12/11/2026), ver `docs/movel.md`.**
  - **P7e** Copiloto LOCAL numa folha aberta do Início, sem rede e sem IA, com a ação «Separar X para {fundo}». **FEITA (12/11/2026), ver `docs/movel.md`.** Falta a IA (**P7f**, à espera do Gabriel).
  - Feito quando: os indicadores conferem com a web; a IA responde no iPhone; sem rede aparece uma mensagem clara.
  - Depende de: P3.
- **P8 TVDE e Veículo (G).** `Veiculo.tsx` (1312 linhas) e `Tvde.tsx` (771), partidos em ecrãs e folhas. **P8a** Veículo SÓ LEITURA (quadros, 5 abas, Mês e Semana, fixas com selo, locais, aba pedida pelo extrato). **FEITA (12/11/2026), ver `docs/movel.md`.** **P8b** TVDE SÓ LEITURA (destaque, 4 quadros, abas Semanas, Meses, Períodos e Extras). **FEITA (12/11/2026), ver `docs/movel.md`.** **P8c** Veículo a GRAVAR (o «+» das abas Abastecimentos, Despesas e Km; editar e apagar abastecimentos, despesas e km; marcar e desmarcar a fixa como paga). **FEITA (12/11/2026), ver `docs/movel.md`.** **P8d** fixas (criar, editar, encerrar) e locais de abastecimento (criar, renomear, apagar) a GRAVAR. **FEITA (12/11/2026), ver `docs/movel.md`.** **P8e** TVDE a GRAVAR (semanas: registar, editar, apagar; Seg. Social por mês; despesas do TVDE; conta destino e fonte), sem lançar nada nas finanças. **FEITA (12/11/2026), ver `docs/movel.md`.** **P8f** registar e desfazer a receita da semana nas finanças, só com rede e por escrita direta. **FEITA (12/11/2026), ver `docs/movel.md`.** Falta o «mover para despesas» na lista do Veículo (pergunta 30).
  - Feito quando: os números conferem com a web; as abas só aparecem com `showVeiculo` e `showTvde` ligados.
  - Depende de: P4.
- **P9 Definições e conta (M).** As 14 folhas de `pages/definicoes/` e `pages/conta/`: backup (`expo-file-system`, `expo-sharing`), foto, senha, cores, modo discreto, apagar conta. Inclui a exportação da quarentena da caixa de saída e das cópias brutas (`lerCopiasBrutas`), antes da P14 (TestFlight). Dividida em sub-fases: **P9a** definições gerais (Módulo TVDE, Modo discreto, Veículo com tipo, Tema, Moeda da conta, Início da semana). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9b** personalização (cor e ícone do Veículo, cor do botão flutuante, número em destaque, notificações do sino; sem push). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9c** cores do aplicativo (o tema lê `cfg.coresApp`; folha «Editar cores»). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9d** exportar a Caixa de saída (quarentena e cópias brutas, texto pelo `Share`, sem uid nem e-mail). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9e** categorias de despesa e fontes de receita (criar, renomear em cascata, apagar, ícone e cor). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9g** Minha conta: nome, foto e senha. **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9f** contas e cartões (criar, registar método, renomear, apagar e os dias da fatura; zona frágil). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9h** backup (exportar e partilhar o ficheiro, restaurar com validação, cópia de segurança e duas confirmações, e repor os dados de antes; zona frágil; `expo-sharing` instalado). **FEITA (12/11/2026), ver `docs/movel.md`; falta o iPhone e os toques.** **P9i** apagar a conta (a última da P9; ordem reautenticar, caixa, dados, login; zona muito frágil). **FEITA (12/11/2026), ver `docs/movel.md`; provada só por testes com o Firebase simulado, o caminho real fica com o Gabriel.** **A P9 está COMPLETA.**
  - Feito quando: um backup da nativa restaura na web e vice-versa (a nativa e a web usam o MESMO `exportarBackup`/`importarBackup` de `src/services/backupService.ts`, por isso a paridade é por construção; a prova cruzada real fica na lista do Gabriel); apagar conta provado por testes simulados (o caminho real, com uma conta descartável, fica com o Gabriel, ver `PENDENCIAS.md`).
  - Depende de: P3.
- **P10 Gestos e movimento (M).** Arrastar para fechar, puxar para atualizar, vibração (haptics), transições. **CÓDIGO FEITO (12/11/2026); FEITA depois do iPhone.** Decidido pelo advisor (pergunta 60): sem puxar para atualizar, sem deslizar nas linhas, vibração em poucos sítios (`expo-haptics`), abas sem animação; as folhas já fecham pelo arrasto da folha nativa. Ver `docs/movel.md`.
  - Feito quando: fluido no iPhone e correto com movimento reduzido.
  - Depende de: P5 a P9.
- **P11 Widgets em SwiftUI (M).** Resumo do mês e o que está por pagar (`utils/dados/notificacoes.ts`), com App Group e `@bacons/apple-targets`. A app grava o resumo no App Group através de um módulo Expo próprio (reaproveitar o da TVDE Pro, se já existir).
  - **P11a** o resumo do widget em TypeScript puro (`src/utils/dados/resumoWidget.ts`, sem números no modo discreto). **LÓGICA FEITA (12/11/2026), ver `docs/movel.md`; falta a P11b (SwiftUI, App Group, módulo), que pede o simulador e a conta paga para o aparelho.**
  - Feito quando: o widget mostra o mesmo que o Início e atualiza depois de um registo.
  - Depende de: P2 (e de P3 para comparar).
- **P12 App Intent «Registar pagamento» do Apple Pay (G, zona frágil).** Isolado em iOS.
  - O que é: uma ação do Atalhos com valor, comerciante, cartão e data, para a automação «Transação» da Wallet (iOS 17 ou mais recente [G]).
  - Sem rede e sem abrir a app: a intenção grava numa fila guardada no App Group. Ao abrir, a app esvazia a fila, converte o valor com o mesmo leitor de dinheiro da app e grava cada despesa num só `update`, no cartão e na fatura certos.
  - Sugestão de categoria: a app calcula em TypeScript uma tabela comerciante→categoria (a partir do histórico e de `classificarLancamento`, `importacao.ts:439`) e publica-a no App Group. O Swift só a consulta: nenhuma regra fica duplicada em Swift.
  - Anti-duplicados em 3 camadas: (1) a fila ignora a mesma chave (cartão, valor, comerciante normalizado, minuto); (2) ao gravar, `verificarDuplicata` (`importacao.ts:593`) compara com as despesas existentes; (3) quando o extrato do banco for importado mais tarde, a linha já registada pelo Apple Pay é marcada como duplicada.
  - Pagamentos que não se entendam ficam numa lista «A rever».
  - **P12a** a lógica em TypeScript puro (`src/utils/importacao/pagamentoAtalho.ts`: ler o valor, chave de duplicado, esvaziar a fila). **LÓGICA FEITA (12/11/2026), ver `docs/movel.md`; falta a P12b (intenção em Swift, fila no App Group, lista «A rever» no ecrã), que depende da P11b e da conta paga para o aparelho.**
  - Feito quando: um pagamento real cria uma despesa com a categoria certa, sem duplicar mesmo que a automação corra duas vezes; os testes da conversão e da chave de duplicado passam.
  - Depende de: P5, P6 e P11.
- **P13 Polimento (M).** VoiceOver, letra grande, ecrãs pequenos, listas longas, os 14 itens de `DESIGN.md`. Depende de P10. **P13a (acessibilidade e ecrãs pequenos) CÓDIGO FEITA (12/11/2026):** nomes de cores e ícones em português, círculos com letra que não crescem, teste estático dos toques, letra máxima e iPhone SE nas 5 vistas (ver `docs/movel.md`). **P13b CÓDIGO FEITA (12/11/2026):** letra no máximo nos ecrãs restantes (listas, secções, Orçamento, Metas, Análise, Calendário, extrato), legenda da Caixa de saída só com cópias, teste estático de cores e letra, nomes acessíveis dos campos e do interruptor (ver `docs/movel.md`). O defeito do modo discreto ao vivo não se reproduziu. Por fazer: a prova no iPhone (folhas, abas sem captura, VoiceOver, listas longas) e os 14 itens de `DESIGN.md` que sobrarem.
- **P14 TestFlight (P).** Compila e arquiva **localmente com `xcodebuild`** (decidido em 12/11/2026: sem conta Expo nem EAS; EAS só se o arquivo local falhar), com uma variante `.dev`, que convive com a Capacitor no mesmo iPhone. Versão `0.1.0` passa a `1.0.0` com compilação 1; TestFlight interno antes do externo. **Preparação FEITA (12/11/2026, sem conta paga):** manifesto de privacidade e declaração de criptografia em `app.config.ts` com teste, teste sem `console.log`, auditoria de dependências (só relatório), notas de segurança e rascunhos da loja em `docs/loja/` (ver `docs/movel.md`, «Segurança antes dos testers»). Falta: conferir o Info.plist e o manifesto no arquivo, a conta paga validada e as perguntas 64 a 72. Depende de P9 (pode começar mais cedo para uso interno).
- **P15 App Store (M).** Mesmo bundle id `com.gabriel98pt.finapp`, versão nova por cima da Capacitor. Paridade confirmada pela lista de `docs/lancamento-app-store.md`. Cada utilizador volta a entrar uma vez [G]. Depende de P13 e P14.

## 3. Paralelo e sequência

- Têm de ser em sequência: P0, P1, P2, P3; P4 antes de P5; P5 antes de P6; P12 depois de P5, P6 e P11; e, no fim, P13, P14 e P15.
- Podem correr em paralelo depois de P3 (cada `finapp-dev` na sua cópia de trabalho, git worktree): P7, P9 e P11. Depois de P4: P5 (e depois P6) e P8.
- Um componente base novo só se cria depois de combinado (dono: P1), para não haver dois iguais.

## 4. Riscos, zonas frágeis e o que fica de fora

- **Faturas e parcelas:** a lógica é partilhada, por isso o risco está na ligação aos ecrãs. Mitigação: conferir lado a lado na conta de teste, sem alterar `fatura.ts` nem `faturaService`.
- **Importação:** o PDF dentro da WebView pode gastar muita memória. Mitigação: manter as regras de poupança de memória de `extrairExtratoPdf.ts:606-650` e testar com os extratos de exemplo. Plano B: ler o PDF com o PDFKit da Apple (só iOS), devolvendo o mesmo `ItemTexto[][]`.
- **Dados:** registos sem rede perdem-se se a app fechar (falta a caixa de saída, ver pergunta 1); o Apple Pay pode duplicar despesas (3 camadas acima); as duas apps gravam na mesma conta durante meses (nada de formatos novos obrigatórios, `docs/migracoes.md`).
- **Gestos e folhas:** são 9 abas, com folhas empilhadas e menus de toque longo. Folha nativa primeiro, testada no iPhone em cada fase.
- **SwiftUI:** `@bacons/apple-targets` é da comunidade e experimental [G]; produção e `.dev` precisam de App Groups diferentes; a automação da Wallet não pode ser instalada pela app, o utilizador cria-a uma vez [G].
- **Fica de fora no início:** Android; iPad e Sidebar (ecrã largo); as transições `AbaTransicao` e `PaginaTransicao` (passam a transições nativas simples); os hooks de teclado físico (`useAbasTeclado`, `useRadiogroupTeclado`); atualizações sem passar pela loja (`expo-updates`); `dev-preview`; e o fim da PWA (pergunta 3).

## 5. Dependências novas (para aprovação; versões por `npx expo install`)

- **Base:** `expo`, `expo-dev-client`, `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `expo-linking`, `expo-constants`, `expo-status-bar`, `expo-system-ui`.
- **Interface:** `react-native-reanimated` com `react-native-worklets`, `react-native-gesture-handler`, `react-native-keyboard-controller`, `react-native-svg`, `lucide-react-native`, `expo-blur`, `expo-haptics` (instalado na P10, 58.0.8, sem plugin nem permissões).
- **Dados:** `react-native-mmkv` com `react-native-nitro-modules`; o `firebase` e o `zustand` já existem.
- **Ficheiros:** `expo-document-picker`, `expo-file-system`, `expo-sharing` (instalado na P9h, 58.0.23, sem plugin), `expo-image-picker`, `expo-image-manipulator`, `react-native-webview` (leitura de PDF).
- **SwiftUI:** `@bacons/apple-targets`; o módulo do App Group é código próprio.
- **Testes:** `jest`, `jest-expo`, `@testing-library/react-native`.
- **Só se forem precisas:** `@gorhom/bottom-sheet`, `@react-native-community/netinfo`, `@react-native-firebase/*`, `expo-updates`.

## 6. Perguntas abertas e decisões

1. Caixa de saída durável (igual à da TVDE Pro): **APROVADO pelo Gabriel (11/11/2026), entra como fase P2b.** Parecer do advisor (11/11/2026): sim, como fase própria (P2b) logo a seguir à P2 e antes dos ecrãs de registo e da P12. O SDK web do Firebase só guarda gravações pendentes em memória [G], e a FinApp não tem fila nem limite de espera [V]. Esforço M: reaproveitar `outbox.ts`, `gravarComLimite.ts` e `plataformaOutbox.ts` da TVDE Pro e adaptar uns 8 serviços. Ficam fora da fila, a pedir rede: `contribuirFundo`, a lista da configuração (ou aceitar «ganha a última gravação»), restaurar cópias e mudar nomes. Desfazer/refazer e importação têm de passar pela mesma fila (não verificado).
2. **DECIDIDO (11/11/2026): não há campo `origem: "applepay"`.** O Apple Pay é só um atalho para trazer o gasto depressa, sem refazer o registo todo; a despesa é igual a qualquer outra e é o Gabriel que escolhe a categoria. Em consequência, a sugestão automática de categoria da P12 é opcional, e a lista «A rever» só serve para pagamentos que a app não consiga ler. Os 3 níveis anti-duplicados mantêm-se.
3. **DECIDIDO (11/11/2026): a versão web (PWA na Vercel) fica de reserva** enquanto o Gabriel quiser usá-la, pelo menos até a app nativa estar instalada de forma estável no iPhone. A função da IA continua na Vercel em qualquer caso.
4. **CONFIRMADO no repositório (11/11/2026): a FinApp não está publicada.** É instalada no iPhone por Xcode/`devicectl` com conta Apple gratuita (a app expira ao fim de 7 dias, `docs/ios-e-deploy.md`); não há arquivos de build nem TestFlight, e a etapa de TestFlight de `plano-app-apple.md` não arrancou (precisa da conta Apple Developer paga, decisão 1 desse plano). A P15 é, portanto, a primeira publicação. Atualização (11/11/2026): o Gabriel já pagou a conta Apple Developer e espera que a Apple a valide. Nota: a P14 (TestFlight) e o uso estável no iPhone sem expirar dependem de a conta paga existir.

## Pode esperar (registado na revisão da P2b)

- Edição enviada só pelos campos alterados: hoje um pacote de edição reescreve o registo inteiro, e uma edição antiga reenviada depois de o registo ter sido apagado noutro aparelho RESSUSCITA o registo. Mudar para campos alterados reduz o risco, mas muda o formato dos pacotes.
- Cópia de segurança do conteúdo bruto antes de limpar um MMKV estragado: feita para a caixa (`lerCopiasBrutas`); falta um ecrã para as recuperar e rever.
- ~~Ecrã com a quarentena e as cópias brutas para exportar~~: feito na P9d (exportar como texto; ver as cópias no ecrã continua por fazer).

## 7. Modelo de negócio (a definir)

O Gabriel quer levar a app a ser vendável. Falta separar o que fica na parte paga e o que fica grátis. Anotado em `PENDENCIAS.md`. O registo rápido pelo Apple Pay é candidato a funcionalidade paga, mas não está decidido.

## Não verificado

- Se a TVDE Pro já tem o módulo do App Group.
- As capacidades exatas da automação da Wallet e do `@bacons/apple-targets` (marcadas [G]).
- Se `stores/storeEspelho.ts` usa o `localStorage` diretamente.
