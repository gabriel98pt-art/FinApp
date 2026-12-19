# Histórico — FinApp

Este arquivo não faz parte do app. É o diário de tudo que foi mudado no
FinApp desde o primeiro dia — o que foi implementado, o que funcionou de
primeira e o que precisou ser corrigido depois. Entrada mais recente no
topo, uma data por vez, linguagem simples (sem termos técnicos de código).

Período coberto: desde 23/07/2026 até hoje (a entrada mais recente está no topo).

---

## 19/12/2026 (Parcela no cartão sem débito direto entra na fatura)

- Uma parcela no cartão de crédito vai sempre na fatura do seu mês, com ou sem «débito direto». Ex.: 200 € de compras mais a parcela de 100 € da TV são uma única fatura de 300 €.
- Marcar a parcela como paga no próprio cartão não a conta outra vez. Se o lançamento tiver caído noutra fatura já paga, fica como estava.
- Parcela paga por outra conta continua fora da fatura.

Correção pedida pela revisão: marcar a parcela à mão depois do fecho e pagar a fatura a seguir cobrava a parcela duas vezes. Só pagamentos registados antes da mudança (regra antiga) deixam o lançamento onde estava; conta o momento do registo, não a data escrita no pagamento, e as confirmações e débitos automáticos não entram nessa exceção.

## 19/12/2026 (Versão 1.2.0: o cartão conta quando a fatura é paga)

- App: no Extrato, o pagamento de uma fatura aparecia duas vezes na lista; agora é uma linha só.
- App: com o teclado aberto, o cartão de «Pagar fatura» deixou de passar por baixo do relógio; encolhe e rola.
- App: o botão «Restaurar dados de antes da contagem nova», em Definições > Backup, deixou de cortar o texto.
- A pergunta de «Não foi debitado» passou a ser «o débito não saiu da conta?», que serve para fatura, conta fixa e parcela.
- Extrato: uma parcela ou conta fixa sem dia próprio já não aparece «Em atraso desde 01». No cartão de crédito vence no dia do cartão; sem cartão, só atrasa depois do fim do mês.
- App: a fatura de novembro dos cartões que vencem depois de fechar diz agora «compras de outubro e novembro», como na web.
- **Pago e A pagar:** «Pago» é o dinheiro que saiu da conta no mês, pela data do pagamento. O que se compra no cartão fica «A pagar» no mês em que a fatura vence, até ser paga. Os limites usam o total previsto (pago + a pagar).
- **Fatura:** pagamento parcial reparte-se pelas categorias; juros ficam em «Juros e encargos»; o que falta pode passar para outro mês; há débito automático opcional por cartão, com «Não foi debitado».
- **Na primeira abertura:** guarda-se uma cópia dos dados tal como estavam e pede-se confirmação das faturas antigas sem pagamento registado. A cópia pode ser reposta em Definições > Backup, uma única vez, para não apagar o que se registou depois. Conta que nunca usou o cartão não vê o aviso.
- **Cartões que vencem depois de fechar:** as compras de 3/10 a 2/11 (no exemplo de fecho a 2) estavam sem fatura; agora entram na de novembro.
- **Substitui a regra anterior**, em que a compra no cartão contava na data da compra.

---

## 18/12/2026 (Leque rápido do `+` com rótulos curtos e recolhimento ágil)

- **Leque em arco sincronizado (`BarraAbas` e `MenuEmLeque`):** os 3 cartões agora nascem e recolhem do botão central com animação curta (`MOLA_LEQUE`), escala inicial `0.35`, fundo escurecido em `200 ms`, botão `+ ↔ ×` rodando na mesma mola e rótulos diretos **Despesa**, **Receita** e **Veículo**.

---

## 18/12/2026 (Campo «Origem» ao registar ou editar transações)

- **Nomenclatura mais clara no registo (`RegistoRapido`, `PainelEditarDespesa`, `PainelEditarReceita`, `FolhaDespesaVeiculo`, `FolhaAbastecimento`):** trocado o rótulo de «Cartão» para «Origem» ao escolher a conta ou cartão onde o lançamento entrou ou saiu.

---

## 18/12/2026 (Âncora óptica de ícones em botões e remoção de telas legadas)

- **Ícone ancorado na curva (`Botao`):** adicionada a prop `icone` com deslocamento negativo derivado da altura (`deslocamentoIcone` de `proporcaoOptica`) e aplicada nos botões `Importar` (Extrato e Carteira) e `Abrir Atalhos` (Apple Wallet).
- **Limpeza de código sem uso (`Definições`):** removidos os arquivos obsoletos `FolhaCorBotao.tsx` e `FolhaKpiDestaque.tsx`.

---

## 18/12/2026 (Proporção óptica, raios reais e concentricidade nos controles)

- **Regra matemática de proporção (`proporcaoOptica`):** criado o módulo puro com cálculos derivados da altura real (`altura / 2` para pills, compensação linear da área cortada pela curva nas pontas e `raioConcentrico` para elementos internos), com cobertura de testes unitários.
- **Barra, pílulas, botões e leque sem raios mágicos:** substituído `99` por raios derivados da altura e concêntricos em `BarraAbas` (`29,5 pt` na barra e `22 pt` na pílula ativa), `Segmentado` (`20 pt` na fila, `15 pt` nas abas e compensação óptica nas pílulas soltas), `Botao` (`altura / 2` e respiro lateral proporcional à altura) e `MenuEmLeque` (`26 pt` na cápsula envolvendo a bolha de `44 pt`).

---

## 18/12/2026 (Limpeza das Definições, giro lapidado e leque do «+» padronizado)

- **Definições simplificadas e herói fixo (`EcraDefinicoes` e `QuadroResumo`):** removidas das Definições as opções legadas _Cor do botão flutuante_ e _Número em destaque_ — cada página passa a mostrar sempre o seu número principal padrão na frente, sem configurador escondido.
- **Giro dos cards principais lapidado (`QuadroQueGira` e Planear):** adicionado feedback tátil leve ao virar, micro-escala de profundidade no meio do giro, troca limpa de opacidade aos 90° e ícone discreto de rotação (`Repeat2`) no canto superior direito; estendido também para **Orçamento** e **Metas** em Planear.
- **Cores e ícones do `+` padronizados pelo tema (`BarraAbas`, `MenuRegisto` e `MenuEmLeque`):** as ações do leque abandonaram as cores avulsas e agora seguem os tokens do tema ativo (`vermelho` para Despesa, `verde` para Receita e `destaque` para Veículo), com novos ícones geométricos equilibrados (`ArrowUpRight`, `ArrowDownLeft` e `Car`).

---

## 18/12/2026 (Parcelas: `Meses` recolhível, retorno por `←` e ícones com equilíbrio óptico)

- **`Meses` recolhido por padrão (`SecaoParcelas`):** a secção `Meses` dentro do cartão flutuante de detalhe da parcela agora inicia recolhida, mostrando a contagem total de prestações ao lado da seta animada, e expande ao tocar para revelar ou ocultar a lista de meses.
- **Navegação `←` vs `×` nos painéis filhos de Parcelas (`PainelFlutuante`):** ao abrir `Pagar mês`, `Dividir no cartão`, `Editar parcela` ou `Valores por mês` a partir do detalhe de uma parcela, tocar na seta `←` regressa ao detalhe da parcela, enquanto `×` ou tocar fora fecha tudo direto para a `Carteira` (`FolhaValoresParcela` também migrado para `PainelFlutuante`).
- **Polimento óptico de ícones (`CelulaDetalhe` e `AcoesDaParcela`):** cada célula da grade do detalhe passou a usar encaixe óptico quadrado uniforme de `32×32`, com `CategoriaBolha` na célula `Categoria` e fundos semânticos nas demais linhas; os botões circulares de ação rápida em `AcoesDaParcela` passaram para o tamanho `grande` (`20 pt`) centrado nos círculos de `44×44`.

---

## 18/12/2026 (Cartão flutuante em Parcelas, leque do «+» em vidro e títulos proporcionais)

- **Detalhe de Parcelas em Cartão Flutuante (`PainelFlutuante`):** ao tocar numa parcela em `Carteira`, abre agora um cartão flutuante centralizado no lugar de ecrã inteiro, com faixa superior de ações rápidas circulares (`AcoesDaParcela`), grade de 2 colunas com ícones (`Por mês`, `Falta pagar`, `Parcelas pagas`, `Próximo mês em aberto`, `Cartão`, `Categoria`, `Débito direto`) e lista limpa de `Meses`.
- **Botões do `+` no estilo da app (`MenuEmLeque`):** substituídas as bolhas grandes saturadas por cartões de vidro compactos com bolha tintada de 44 pt (`coresDoIconeDaCategoria`) e rótulo integrado em arco suave acima da barra.
- **Títulos de painéis e folhas proporcionais:** reduzido o tamanho padrão dos cabeçalhos de `PainelFlutuante`, `EcraSobreposto`, `BottomSheet`, `FolhaCopiloto`, `EcraCadastro` e `FolhaConfirmacaoImportacao` de `20/700` para `17/600` (`letra.cabecalho` e `peso.medio`).

---

## 18/12/2026 (Refatoração dos 12 temas: barra, pílulas e botões com identidade cromática)

- **Fim do preto/branco genérico nos temas cromáticos (`movel/tema.ts`):** `abaAtiva`, `sobreAbaAtiva`, `botao` e `sobreBotao` agora usam a identidade cromática de cada tema (tom profundo com texto branco nos claros; acento luminoso com tinta escura nos escuros), reservando o estilo monocromático exclusivamente aos 2 temas neutros (`Papel e tinta` e `Grafite`).
- **Terracota claro/escuro e personalização da conta (`temaComCores`):** Terracota claro e escuro abandonam o botão e pílula em preto/branco puros, passando a responder também quando a pessoa escolhe uma cor em Definições › Cores do aplicativo (sempre preservando contraste WCAG AA).
- **Miniatura fiel em `FolhaTema`:** adicionada a pré-visualização da barra inferior com a pílula ativa (`t.abaAtiva`) e botão central (`t.destaque`) em cada miniatura de tema.

---

## 18/12/2026 (Coesão de motion em pílulas, subpáginas, números vivos e gráficos)

- **Números vivos unificados (`useValorVivo`):** extraído o hook reutilizável `useValorVivo` (interpolação suave em ~400 ms com suporte a valores inteiros e percentuais sem `,00`, respeitando modo discreto e «Reduzir movimento») e aplicado de forma coesa em `QuadroResumo`, `KpiCard`, `ResultadoDoMes`, `CartaoDestaque`, `AnelTaxa`, `DonutCategorias` e `EcraAnalise`.
- **Pílulas e troca direcional de abas (`Segmentado` e `TrocaAba`):** a pílula ativa do `Segmentado` agora anima também largura e altura com `mola.padrao`, e o novo componente `TrocaAba` dá transição direcional (mola horizontal + fade) em todas as seções com pílulas (`Extrato`, `Planear`, `Veículo` e `Análise`).
- **Transição coesa entre páginas e subpáginas (`Pagina`):** ao regressar ou alternar entre páginas e subpáginas em foco, o conteúdo entra com micro-transição suave de opacidade e elevação, alinhada à mola padrão.
- **Gráficos animados em toda a app:** adicionado desenho progressivo da esquerda para a direita em `GraficoLinhas` (`ClipPath` animado ao abrir e trocar período), entrada em cascata nas barras de `MiniBarras` e nas categorias do Início (`BarraCresce` com `indice`), e mola padrão na troca entre cartões em `CartaoDestaque`.

---

## 18/12/2026 (Ajustes pós-Fase 2: cards uniformes no Extrato, lupa compacta, Carteira sem duplicação e Carregamento)

- **Extrato com cards do mesmo tamanho e legendas distintas:** `Receitas` recebeu subtítulo com a contagem de receitas do mês (`"X receita(s) no mês"`) e `Fixas` passou a ter KPI próprio (`Fixas do mês`, com contagem `"X de Y pagas"`), mantendo todos os 4 cards do topo alinhados.
- **Movimentos do Veículo no Extrato e rótulo «Carregamento»:** carregamentos e despesas do veículo passaram a aparecer em `Extrato → Tudo` e `Despesas` (com navegação ao tocar), e veículos elétricos agora usam o rótulo `"Carregamento"` / `"Carregamentos"` na pílula de registo rápido, no Extrato e na aba de Veículo.
- **Lupa compacta no cabeçalho de Movimentos:** substituída a barra de pesquisa em linha inteira por um botão compacto de lupa ao lado de `Movimentos`, que abre e foca o campo de busca sob demanda.
- **Carteira sem lista duplicada de Transações:** removida a sub-aba redundante `Transações` de `Carteira`, mantendo `Parcelas` logo abaixo de `Cartões e contas`.

---

## 18/12/2026 (Fase 2 — Control Fin 2.0: barra fixa, Extrato unificado e tipografia Plus Jakarta Sans)

- Adotada a nova família tipográfica editorial **Plus Jakarta Sans** em toda a app (pesos regular, médio, semi-negrito, negrito e extra-negrito carregados na raiz), eliminando o aspeto genérico de sistema e ajustando o espaçamento dos cabeçalhos para evitar qualquer corte em títulos.
- Substituída a antiga barra com o menu mutante «Mais» por uma barra fixa de 5 posições previsíveis: **Início**, **Extrato**, **+**, **Carteira** e **Planear**.
- Unificadas as despesas correntes, receitas e fixas no novo ecrã **Extrato** (`Tudo | Despesas | Receitas | Fixas`), com pesquisa em tempo real, atalho direto para **Importar** e abertura direta dos painéis de edição ao tocar em qualquer movimento.
- Adicionados atalhos limpos para **Veículo** (no Início e nas Definições quando o módulo está ativo) e para **Análise financeira** (dentro de **Planear**), mantendo a navegação de regresso e o destaque da aba mãe na barra inferior.

## 18/12/2026 (Fase 1 — Control Fin 2.0: Sino limpo em cartão flutuante)

- Convertido o painel do Sino (`SinoNotificacoes`) de ecrã cheio para cartão flutuante (`PainelFlutuante`), alinhado com o padrão de toda a app.
- Removidos os avisos de orçamento do Sino (já visíveis nos anéis do Início), deixando apenas o que exige decisão ou pagamento: **Para confirmar**, **Em atraso** e **Agendadas**.
- Enxugados os itens de **Para confirmar** para 1 linha limpa com toque no item para editar antes de confirmar e dois botões redondos compactos à direita (`✓` para confirmar com retorno tátil e `×` para descartar).

## 18/12/2026 (Polimento visual dos painéis de Cartões: menos ruído e repetição)

- Eliminada a repetição do mês atual (antes aparecia 4 vezes no detalhe do cartão), simplificando os rótulos de `Despesas`, `Receitas` e `Próxima fatura`.
- Removida a caixa duplicada de degradê de dentro do painel de detalhes e os blocos redundantes de `Total / Pago / Restante` quando nada ainda foi pago (`pago === 0`), tanto nos detalhes quanto em **Pagar fatura**.
- Reduzida a quantidade de cores concorrentes: mantido apenas um acento principal (`Pagar` / `Registar pagamento`), verde exclusivo para o estado ou valor pago, selo `A pagar` neutro e ação de apagar discreta em texto no rodapé.

## 18/12/2026 (Cartões: detalhe e «Pagar fatura» em cartão flutuante e voltar direto)

- Convertido o detalhe de conta/cartão e os seus passos (**Pagar fatura**, **Ajustar valor** e **Ajustar saldo**) de página inteira para cartão flutuante (`PainelFlutuante`), mantendo o padrão dos demais cartões de edição da app.
- Corrigido o retorno ao tocar em **Pagar fatura** direto no cartão em destaque: agora fecha e volta direto para a aba **Cartões** (sem botão de voltar para os detalhes que não tinham sido abertos); quando aberto por **Ver detalhes › Pagar**, mantém a seta de voltar à conta.
- Redesenhado o cartão **Pagar fatura** (`FolhasDeFatura`) com faixa de resumo em 3 colunas (`Total`, `Pago`, `Restante`), hierarquia tipográfica mais limpa e linha agrupada horizontal para escolher a conta de origem (`Sai de`).

## 18/12/2026 (Lote 9: Cartões em foco, troca direcional e saldo vs. faturas)

- Adicionado o cartão grande em destaque no topo da aba **Cartões** para o cartão ou conta selecionado, mantendo o visual consistente da marca, o número principal vivo, fecho, vencimento, contagem de parcelas ativas e os botões diretos **Pagar fatura** e **Ver detalhes ›**.
- Adicionada a barra horizontal de seleção entre cartões de crédito e contas de débito com deslizamento direcional suave ao alternar e retorno tátil leve (`vibrarSelecao`), respeitando a opção _Reduzir movimento_.
- Incluída a faixa compacta **Saldo disponível** vs. **Faturas a pagar** logo abaixo do cartão em destaque (quando existem contas de débito e cartões de crédito), separando dinheiro disponível de faturas em aberto acima da lista compacta de contas e cartões.

## 17/12/2026 (Remoção do cartão «Por confirmar» do Início)

- Removido o cartão «Por confirmar» da tela inicial para evitar duplicação com o sino de notificações e deixar o Início mais limpo desde o primeiro olhar, mantendo os agendamentos de exemplo disponíveis para o sino.

## 17/12/2026 (Refino tipográfico e hierarquia visual em toda a app)

- Ajustada a escala tipográfica central (`letra`) para reduzir o peso visual das listas e aumentar o contraste entre níveis: títulos de secção de `19` para `17`, linhas/valores/botões de `17` para `15` e rótulos/metadados de `13` para `12`, mantendo o texto principal dos ecrãs limpo e arejado.
- Refinada a hierarquia ótica dos cartões principais (`QuadroResumo` e cabeçalhos das secções do Início): número-herói mais firme (negrito na parte inteira), rótulos superiores mais contidos e discretos e resumos/links secundários em tamanho menor para destacar o que realmente importa na leitura rápida.

## 17/12/2026 (Lote 8: cartão de ações pendentes «Por confirmar» no Início)

- Criado o cartão acionável «Por confirmar» logo abaixo do resumo no Início, reunindo os agendamentos de hoje e os atrasados à espera de confirmação (sem precisar abrir o sino).
- Cada item traz ícone de estado (vermelho quando atrasado), categoria e prazo, valor respeitando o modo discreto e botões diretos «Confirmar» (com retorno tátil de sucesso, estado visual «Confirmado» e saída/colapso animado da linha) e «Não aconteceu», além de toque na linha para editar antes de confirmar.
- Adicionados dois agendamentos de exemplo no modo de demonstração para permitir validar o cartão diretamente nos modos claro e escuro.

## 17/12/2026 (Lote 7: anéis de orçamento no Início, gráfico interativo e donut na Análise)

- No Início › Categorias, as categorias com limite configurado ganharam anéis individuais em faixa horizontal acima das barras, mostrando a percentagem real (mesmo quando passa de 100%) e quanto falta ou quanto passou do limite; categorias sem limite não recebem anel.
- Na Análise, o gráfico de receitas e despesas passou a responder ao toque e ao arrasto do dedo com linha-guia vertical, retorno tátil leve ao trocar de mês e exibição do mês e dos valores no cabeçalho sem alterar a altura do cartão (respeitando também o modo discreto).
- A Análise ganhou o cartão «Distribuição por categoria» com gráfico em donut e a lista completa abaixo (valor e número de lançamentos por categoria), permitindo tocar numa linha para destacar a fatia e ver os seus valores no centro do anel.

## 17/12/2026 (Ponto 1 em toda a app: abertura direta no cartão e botão pequeno de lixeira)

- Criado o cartão flutuante único de edição de receitas (`PainelEditarReceita`), espelhando o de despesas correntes: tocar numa receita no Início, em Receitas ou em Cartões › Transações agora abre direto o cartão de edição (sem menu intermédio «Editar / Apagar»), com passos internos para fonte/conta/data, pílula discreta «Virar despesa» e botão pequeno só com o ícone da lixeira.
- Em Despesas › Fixas, tocar numa despesa fixa abre diretamente o cartão flutuante de edição com a pílula «Marcar como paga» / «Desmarcar paga» e a lixeira pequena lado a lado, sem passar antes pelo menu da linha.
- Em Cartões › Transferências e em todas as listas editáveis do Veículo (abastecimentos, despesas, fixas e quilometragem), tocar na linha abre direto o respetivo cartão flutuante de edição, e os botões largos de apagar dentro dos cartões passaram a botão pequeno redondo só com o ícone da lixeira e confirmação antes de apagar.

## 17/12/2026 (Passos internos e linhas horizontais em todos os cartões de edição da app)

- Qualquer seletor (categoria, conta/cartão, data, mês, cor ou ícone) aberto dentro de um cartão flutuante desliza agora automaticamente como passo lateral dentro do próprio cartão, com seta de voltar no topo, eliminando a abertura de um cartão flutuante por cima de outro em toda a app (Despesas Fixas, Transferências, Parcelas, Veículo, Planeamento e Importação).
- Os formulários de edição e criação fora dos 3 itens do botão «+» (Despesas Fixas, Parcelas e Veículo: fixas, despesas e abastecimentos) foram convertidos de ecrã cheio para cartão flutuante centrado, alinhados com Transferências e Despesas Correntes.
- Os seletores dentro dos cartões de edição (Despesas Fixas, Transferências, Parcelas e Veículo) passaram a linhas horizontais agrupadas, com rótulo curto à esquerda e o valor inteiro à direita sem texto cortado, e com campos curtos («Descrição» + «Vencimento» e «Nº parcelas» + «Dia do vencimento») lado a lado para o cartão inteiro caber no ecrã sem cortar botões.

## 17/12/2026 (Despesas correntes: cartão flutuante único de edição direto ao toque)

- Tocar numa despesa corrente (no Início, em Despesas ou em Cartões › Transações) agora abre diretamente um único cartão flutuante de edição, sem passar por menu intermédio e sem subir a folha grande de registo.
- Dentro desse mesmo cartão flutuante editam-se valor, descrição, data, categoria e cartão; tocar na categoria, no cartão ou para escolher outra data desliza o passo para dentro do próprio cartão (com seta de voltar), evitando abrir cartão por cima de cartão.
- O cartão traz duas pílulas discretas para os casos de lançamento trocado («Reembolso» e «Virar receita») e um botão pequeno só com o ícone da lixeira afastado do botão principal, que pede sempre confirmação antes de apagar. As receitas mantêm por agora o fluxo anterior para migrarem a seguir depois da validação deste formato.

## 17/12/2026 (Edição de despesas correntes destravada e categorização automática do Apple Wallet)

- Corrigido o defeito em que tocar em «Editar» numa despesa corrente ou receita fechava o menu flutuante mas não abria a folha de edição (enquanto o «Cartão deste pagamento» das parcelas abria): os painéis flutuantes nos ecrãs normais deixaram de usar janela modal nativa do iOS, eliminando o bloqueio da folha de edição e deixando os avisos sempre visíveis por cima.
- Compras vindas do atalho do Apple Wallet passaram a ser classificadas automaticamente pelo histórico da conta (aprendendo a categoria escolhida antes para cada comerciante) e pelas regras de estabelecimentos conhecidos, caindo em «Outros» apenas quando o local é novo.
- Quando entra uma compra nova do Apple Wallet sem categoria reconhecida, abre um painel rápido «Categorizar compra» com o comerciante, o valor e a grelha de categorias em 2 colunas para classificar num só toque (ou fechar e deixar em «Outros»); quando a categoria já foi reconhecida sozinha, aparece um aviso curto confirmando onde entrou.
- Adicionada a ação rápida «Categoria» direto no menu ao tocar numa despesa corrente (em Início, Despesas e Cartões › Transações), permitindo trocar a categoria num toque sem abrir o formulário completo.

## 17/12/2026 (Lote 6: ritmo do mês no Início, números vivos e troca direcional de mês)

- Cartão «Resultado do mês» no Início agora mostra o ritmo do mês com o dia atual marcado na barra (por exemplo «No ritmo do mês · dia 17 de 31» e «52% gasto»), além de avisar quando os gastos passam do ritmo esperado ou ultrapassam as receitas.
- Números grandes dos cartões principais passaram a contar suavemente até o novo valor (400 ms) sempre que o valor muda (troca de mês, novo lançamento), respeitando a preferência «Reduzir movimento» do sistema com uma transição discreta.
- Ao mudar de mês no seletor do topo, o nome do mês e o conteúdo da página deslizam na direção do mês escolhido (avançando ou voltando), em vez de apenas piscar no lugar.

## 17/12/2026 (Apple Wallet: ação nativa no Atalhos e ecrã de configuração + Por rever)

- Adicionada a ação nativa «Registar pagamento» (Swift AppIntent, só iOS) da Control Fin no app Atalhos do iPhone: quando a automação «Transação» do Apple Wallet dispara ao aproximar o iPhone ou Apple Watch, a ação grava silenciosamente o pagamento (valor, comerciante, cartão e hora local) na pasta da fila sem abrir a app.
- Novo ecrã «Apple Wallet» em Definições › Registo (só iOS), com guia passo a passo de configuração, a lista exata dos cartões/contas cadastrados na conta, botão para abrir o Atalhos e a secção «Por rever» para registar manualmente (pré-preenchido) ou descartar compras que cheguem incompletas.

## 17/12/2026 (Lote 5: fim das folhas no resto da app; folha só nos 3 itens do «+»)

- Todas as folhas restantes fora do registo principal foram substituídas:
  - Painel flutuante centrado (escurecimento instantâneo, fecha ao tocar fora): menu de ações dos lançamentos, seletores de cor e ícone, renomear, cartão do pagamento, conta (nome, e-mail, senha, apagar conta), Planeamento (metas, contribuir, teto, limite total, eventos e detalhe do calendário), transferência, pagar/dividir parcela, quilometragem e Importação (editar linha, revisão e duplicatas).
  - Ecrã cheio sobreposto (entra pela direita com seta de voltar): todas as subtelas de Definições (tema, cores, botão, destaque, categorias, contas e cartões, veículo, notificações, backup), Copiloto, Sino de notificações, «Onde foi o dinheiro», detalhes e edição de parcelas/transações/fixas e formulários completos do Veículo.
- A folha nativa do iOS ficou reservada exclusivamente aos 3 itens principais de registo do botão «+» (Nova despesa, Nova receita e Veículo).
- Removido o desfoque lento do fundo no leque e nos painéis flutuantes (trocado por escurecimento liso instantâneo), e Categorias em grelha de 2 colunas.

## 17/12/2026 (Seletores flutuantes sem folha, Importação em ecrã cheio e Parcelas em modo foco)

- Os seletores de categoria, conta/cartão, data, mês e ordenação deixaram de abrir folha por cima de folha: agora abrem num cartão flutuante centrado sobre um fundo desfocado, com mola suave, e recolhem a qualquer toque fora (funciona também por cima das folhas de registo).
- Os ecrãs de editar linha, duplicatas e confirmação da Importação passaram a abrir em ecrã cheio sobreposto (sem folha nativa).
- Em Cartões › Parcelas, o botão «Ver mais» saiu (as parcelas mostram-se direto ao rolar) e as liquidadas ficam numa linha discreta no fundo do cartão; ao tocar, o bloco de cima recolhe e as liquidadas entram pelo lado.
- Os passos internos no detalhe de conta/cartão (Pagar, Ajustar valor, Ajustar saldo) ganharam transição lateral animada, e o botão «Ajustar saldo» passou a largura total.
- A conta de demonstração foi alargada para 6 meses completos de receitas, despesas, fixas, transferências, veículo, 4 contas/cartões e 19 parcelas (17 ativas e 2 liquidadas).

## 17/12/2026 (Cartões: detalhe de conta sem folha, Liquidadas em seletor)

- Ao tocar numa conta ou num cartão em Cartões, o detalhe abre agora num ecrã cheio por cima de tudo (também da barra de baixo), com seta de voltar, em vez de uma folha que sobe de baixo. Em cima há um cartão grande cor de terracota com o nome do tipo e o valor em destaque (a fatura do mês num cartão de crédito, o saldo numa conta); por baixo vêm as outras linhas e as ações, que entram uma a seguir à outra.
- Pagar, Ajustar valor e Ajustar saldo continuam a ser passos no mesmo ecrã. Reabrir e Apagar perguntam por cima, sem fechar o ecrã antes. Se a conta for apagada, o ecrã fecha sozinho.
- Em Parcelas, as liquidadas deixaram de ter botão e folha: há um seletor Ativas | Liquidadas no topo da lista. Tocar numa liquidada abre o detalhe logo.
- Os Serviços de prestações (Klarna e semelhantes) saíram do fim de Parcelas e estão em Definições, na secção Registo, a seguir a Contas e cartões, num ecrã cheio como o das contas.
- Nada mudou nas contas de faturas, pagamentos e parcelas. Visto no simulador (claro e escuro, com poucos e muitos dados); ainda não instalado no iPhone.

## 17/12/2026 (Apple Pay: a app lê as compras que o Atalhos deixar)

- A app nativa passa a ler os pagamentos do Apple Pay que o Atalhos deixar numa pasta própria e grava-os como despesas, sem duplicar se forem lidos duas vezes.
- O que não se percebe (sem comerciante, valor a zero, cartão desconhecido) fica numa lista «a rever» guardada no telemóvel; o ecrã dessa lista vem depois.
- Na importação do extrato, uma compra do Apple Pay passa a ser reconhecida como repetida quando o valor e o dia batem com a linha do banco.
- Ainda falta a ação do iPhone que escreve na pasta: por agora nada chega sozinho.

## 17/12/2026 (Cartões que giram e calendário alinhado)

- Os cartões de receitas, despesas e veículo giram ao toque: o cartão inteiro vira e mostra os números de detalhe no verso (o botão «Detalhe» e a descida saíram). Quem usa movimento reduzido vê um desvanecimento em vez do giro.
- O cartão passou a ter a altura do que mostra, sem espaço em branco; o verso é uma só coluna, uma linha por número, sem palavras partidas.
- O calendário do Planear alinhou com os outros cartões (mesmas margens) e o botão de adicionar evento desceu para baixo do resumo, como botão «Registar evento» de largura total.

## 17/12/2026 (O leque com botões redondos e fundo desfocado; o Mais é sempre Mais)

- No «+», cada ação (Nova despesa, Nova receita, Veículo) passou a ser uma bolha redonda grande, com a cor da categoria, o ícone branco e uma sombra suave dessa cor. O nome fica numa cápsula de vidro por baixo, que se lê em qualquer tema. Acabaram os cartões brancos retangulares.
- Onde o ícone branco não se lia bem (as três cores das categorias eram claras demais), só o fundo da bolha ficou um pouco mais escuro; a cor continua a ser a da categoria.
- No «Mais», cada página é uma cápsula de vidro com o nome à esquerda e a bolha do ícone à direita, junto ao botão. A página aberta fica na cor de destaque, com um visto.
- O fundo atrás do leque passou a ficar desfocado (com «Reduzir transparência» ligado fica só escurecido, sem desfoque). O movimento, a mola e a rotação do «+» ficaram iguais.
- O «Mais» na barra é sempre «Mais», com o mesmo ícone, mesmo com uma página aberta. Continua aceso quando essa página é uma das do leque, e é o leque que mostra qual está aberta (a Importação conta como Cartões).
- Só mudou o desenho: nada de dados foi tocado. Ainda por ver no iPhone: o aspeto do desfoque e das bolhas, e se os nomes cabem em ecrãs estreitos com letra grande.

## 17/12/2026 (O «+» e o «Mais» da barra abrem os botões em leque, sem folha)

- Na app nativa, o botão «+» e o botão «Mais» da barra de baixo deixaram de abrir uma folha. Agora os botões aparecem a abrir em leque por cima do ecrã: em arco no «+» (Nova despesa, Nova receita e, com o Veículo ligado, Veículo) e em coluna no «Mais» (Cartões, Planear, Análise e Veículo).
- O «+» roda e passa a «×» enquanto o leque está aberto. Os botões entram um a um, com uma mola suave, e recolhem pela ordem inversa. Com «Reduzir movimento» ligado, só aparecem e desaparecem depressa.
- Um toque em qualquer sítio fora dos botões fecha o leque (para o leitor de ecrã há um botão «Fechar menu»).
- No «+», escolher um tipo abre logo a folha de registo, sem esperar. A seta de voltar da folha continua: fecha a folha e o leque volta a aparecer. No «Mais», escolher uma página muda para ela na hora.
- O nome e o ícone do «Mais» continuam a mostrar a página aberta (essa decisão fica à espera do Gabriel). O antigo menu do «+» em folha ficou sem uso, mas não foi apagado.
- Só mudou o desenho e o movimento: nada de dados foi tocado. Ainda por ver no iPhone: a posição exata dos botões em relação à barra e a sensação do movimento.

## 16/12/2026 (Importação reconhece despesas fixas, parcelas e pagamentos de fatura)

- Ao importar um extrato, a app passa a sugerir quando uma saída parece ser uma despesa fixa por pagar (mesmo valor e perto do dia de vencimento), uma parcela sem cartão (pelo valor desse mês) ou o pagamento de uma fatura.
- É só sugestão. Numa fixa, a pessoa escolhe «Pagar a fixa» na linha; só então o mês fica pago, em vez de aparecer uma despesa a mais. No pagamento de fatura, o cartão e o mês vêm preenchidos quando dá para ter a certeza, e podem ser mudados.
- Pagamento total: o valor é igual ao que falta pagar de uma fatura. Pagamento parcial: o valor é menor; o cartão só aparece se houver um único cartão com fatura em aberto, e a fatura fica em aberto.
- Se duas fixas ou duas faturas servirem, a app não sugere nenhuma.
- Os pagamentos de fatura feitos em Cartões já avisavam de duplicado; ficou um teste a provar isso.

## 16/12/2026 (Extrato PDF do ActivoBank: causa encontrada)

- O extrato combinado do ActivoBank não dava nenhuma linha porque, nele, as duas datas de cada movimento (lançamento e valor) vêm juntas num só pedaço de texto, e a leitura só aceitava a data sozinha. Agora aceita as duas formas. Com o ficheiro real passam a ser reconhecidas as 38 linhas de movimento. Teste novo com dados inventados.

## 16/12/2026 (Extrato PDF do ActivoBank: diagnóstico)

- O extrato do ActivoBank em PDF não importava e não deixava rasto, porque a app só avisava no ecrã. Agora, quando um PDF é lido mas não dá nenhuma linha, a app regista só o número de páginas e de itens de texto (nunca o conteúdo) para se perceber se o PDF veio vazio ou o formato não foi reconhecido. A correção definitiva segue-se a essa leitura.

## 11/12/2026 (Partilhar um extrato: leitura mais robusta e diagnóstico)

- Se a leitura do ficheiro partilhado falhar pela via normal, a app tenta uma segunda via independente e só avisa se as duas falharem.
- Quando falha, fica registado na conta em que passo falhou, o tamanho do ficheiro e a razão do sistema já limpa de nomes e caminhos. Assim vê-se a causa sem expor o ficheiro.
- Só mexe na app nativa (`movel/`). Nada foi testado no iPhone ainda.

## 09/12/2026 (Partilhar um extrato do Revolut na app nativa)

- O ficheiro que o Revolut partilha, mesmo sem extensão ou com um nome estranho, passa a ser reconhecido pelo conteúdo: texto vira CSV (ou OFX, se for o caso), PDF continua PDF. Uma folha de cálculo (.xlsx) diz «Este ficheiro é uma folha de cálculo. Exporte o extrato em CSV ou PDF.» e um ficheiro binário continua recusado.
- A cópia que o iOS entrega ao partilhar a partir de outra app (na pasta temporária da própria app) passa a ser aceite, além da pasta Inbox dos Documentos. Qualquer caminho fora da app continua recusado.
- Um ficheiro recusado já não passa em silêncio: aparece o aviso «Não foi possível abrir este ficheiro.».
- Quando a leitura falha, fica registado na conta a etapa, o tipo do erro e a pasta de onde veio o ficheiro (nunca o nome nem o caminho). Isto ajuda a ver a causa se voltar a acontecer.
- Só mexe na app nativa (`movel/`). Nada foi testado no iPhone ainda.

## 09/12/2026 (preparação da versão 1.1.0 para a Apple)

- A versão da app passa a 1.1.0, compilação 6: a 1.0.0 já está lançada na loja e a Apple não aceita compilações novas para uma versão lançada.
- A app deixa de pedir à Apple o direito de receber notificações da internet (push). Só usa avisos locais, e o Expo juntava esse direito sozinho, o que podia estragar a assinatura. Provado com uma geração nova do projeto: o direito já não aparece. O script de envio à loja pára se ele voltar a aparecer.
- A compilação 6 foi enviada à Apple e a versão 1.1 ficou submetida à revisão a 09/12/2026, com Novidades em pt-PT e pt-BR e a nota do revisor atualizada (avisos locais, agendar). O lançamento continua manual: só sai da loja com o OK do Gabriel.
- As regras do banco (agendados e limites de tamanho) já estão publicadas e iguais às do projeto, vistas hoje no Firebase.
- O teste nativo que ficou vermelho no GitHub a 03/12 não se repete numa cópia limpa da mesma versão, nem com o relógio na hora em que falhou: 238 ficheiros e 4001 testes passam. O registo do GitHub não é legível desta máquina, por isso a causa fica por saber.

## 05/12/2026 (o teclado deixa de esconder os campos das folhas, na app nativa)

- Nas janelas altas que sobem de baixo (registar, editar um abastecimento, pagar uma fatura e as outras do mesmo tamanho), o campo onde se escreve passa a ficar à vista por cima do teclado, e dá para rolar até ao botão do fim sem o fechar. O título não sai do sítio.
- Visto no simulador no registo de despesa (também com Parcelar aberto), na Carga Elétrica, a editar um abastecimento e a pagar uma fatura. As outras janelas usam a mesma peça, mas não foram vistas uma a uma. Falta confirmar no iPhone.

---

## 05/12/2026 (recarga paga com cashback, a zero, na app nativa)

- Uma recarga a 0,00 (paga com cashback, ou num carregador grátis) já não pede cartão: escreve-se 0, os kWh e o local, e grava. Se escolher um cartão, ele fica guardado. Com valor acima de zero o cartão continua obrigatório.
- A carga nova ganhou o campo «Descrição (opcional)», a seguir aos kWh ou litros. Não há campo próprio de cashback: escreve-se ali.
- Uma recarga grátis já não estraga o palpite dos kWh: a app usa o preço da última recarga paga naquele local.
- O Registar que parecia não fazer nada: a frase do erro nasce no fim da folha e podia ficar tapada pelo teclado ou fora da vista. Agora, quando o registo é recusado, o teclado fecha e a folha vai até à frase (vale para todos os registos desta folha). Visto no simulador; falta confirmar no iPhone.
- Sem tocar no valor, o campo mostra 0,00 mas está vazio: é preciso tocar em 0. Isso não mudou, só que agora a frase vê-se.

---

## 05/12/2026 (folhas, fatura e pesquisa na app nativa)

- As folhas (as janelas que sobem de baixo) têm o título maior, com mais folga por cima e uma linha fina a separá-lo do conteúdo.
- Na folha de um cartão, o quadro da fatura ficou arrumado em quatro partes separadas por fios: as compras do ciclo, os valores (um valor a zero fica cinzento), os pagamentos e os botões, agora lado a lado e do mesmo tamanho. «Valor manual» passa a começar com maiúscula.
- O botão Apagar no fim das folhas fica ao centro.
- As abas (Transações e Parcelas, Correntes e Fixas e iguais) ganharam um pouco de folga à volta.
- A pesquisa das Transações foi refeita como os outros campos (a lupa fica por cima do campo) e o texto de exemplo passa a seguir o idioma. O texto abaixo da lupa que se via no iPhone não apareceu no simulador, nem antes da mudança: falta confirmar no iPhone.

---

## 05/12/2026 (tocar no aviso de um agendado abre os Lembretes)

- Tocar na notificação das 9h abria a app e não mostrava nada: era preciso tocar no sino. Agora abre logo os Lembretes, com a app fechada, em segundo plano ou aberta.
- Abre no ecrã onde estava, sem mudar de sítio. Se houver outra janela aberta, não a fecha (para não perder o que estava a escrever): só avisa «Já há uma folha aberta.».
- Tocar noutros avisos não faz nada de novo, e sair da conta esquece o toque.
- Falta confirmar no iPhone com um aviso verdadeiro; precisa de compilação nova (ou atualização por OTA na Dev).

---

## 03/12/2026 (lote F6: extratos do Brasil)

- A importação passa a ler ficheiros OFX (e QFX), o formato que muitos bancos brasileiros dão. Escolhe-se o ficheiro como um CSV e a lista de revisão, com os duplicados assinalados, é a de sempre. Entradas e saídas, datas e acentos (incluindo os ficheiros em Windows-1252, onde «ção» aparecia estragado) ficam certos. Um ficheiro vazio ou que não é um extrato dá um aviso em português.
- Os CSV do Nubank (cartão e conta) são reconhecidos: no cartão o valor positivo é compra, por isso passa a saída; na conta já era assim. Também se lê a coluna «Histórico». Os CSV que já funcionavam não mudam.
- Tudo foi feito e testado com extratos inventados. A prova real é com um extrato verdadeiro de um banco brasileiro, que ainda falta. No iPhone falta confirmar que o seletor de ficheiros mostra os `.ofx`. Um pagamento de fatura do Nubank cartão aparece como entrada e corrige-se na revisão.

---

## 03/12/2026 (lote F5: agendar um lançamento)

- Ao registar uma despesa ou receita com a data depois de hoje, aparece o interruptor «Agendar e lembrar no dia». Vem desligado: sem lhe tocar, o registo é igual ao de sempre. Ligado, o botão passa a «Agendar», o lançamento fica guardado à parte e a mensagem diz «Agendado para DD/MM». Não aparece ao editar, no veículo, nas compras parceladas nem nos reembolsos.
- Os agendados vivem no sino, sem ecrã novo. Os de hoje e os atrasados ficam em «Para confirmar», por cima dos lembretes, e contam no número vermelho do sino. Cada um tem «Confirmar» (grava tal como está, com a data agendada), «Editar e confirmar» (abre o formulário preenchido) e «Não aconteceu» (descarta, avisa «Descartado»). As futuras ficam em «Agendadas», no fim; tocar numa abre «Editar» ou «Apagar» (com pergunta).
- Confirmar cria o lançamento e apaga o agendado numa só gravação, também sem rede. Se o cartão ou a conta do agendado já não existir, abre «Editar e confirmar» a dizer porquê.
- Às 9h do dia, o iPhone mostra um aviso («Confirmar lançamento»). A licença para avisar pede-se uma só vez, depois do primeiro «Agendar» gravado, nunca ao abrir a app. Se for recusada, tudo funciona só com o sino, e Definições › Notificações ganha «Avisos no iPhone desligados» com o botão «Abrir Ajustes». Os avisos são só do telemóvel (sem servidor): a app agenda os 60 mais próximos.
- Para a web nada muda: os agendados não entram nos totais dela nem os vê.
- Riscos aceites: «Desfazer» depois de confirmar tira o lançamento mas não devolve o agendado; só entra em vigor com a regra nova do banco publicada (sem ela as gravações de agendados são recusadas) e com uma compilação nova da app (traz o módulo de notificações). Restaurar um backup antigo repõe os agendados que ele tinha.
- Em cada sino com vários «Para confirmar», só o primeiro «Confirmar» é o botão forte (a regra do botão primário único).

---

## 03/12/2026 (lote F4: contas separadas dos cartões)

- Onde a app dizia «Débito» para uma conta, passa a dizer «Conta»: nas escolhas ao adicionar, nas linhas das Definições, no detalhe de Cartões e nos avisos. Os dados continuam como estavam. Um nome que a pessoa escolheu (como «Nu Débito CPF») não muda.
- As contas e os cartões de crédito aparecem em dois grupos, «Contas» e «Cartões de crédito», nas Definições e no ecrã Cartões. Um grupo sem nada não aparece.
- No ecrã Cartões, a folha de cada conta ou cartão ganhou «Apagar cartão» ou «Apagar conta», com a mesma pergunta e os mesmos avisos das Definições.
- Na Transferência, De e Para só oferecem contas. Uma transferência antiga que já tinha um cartão continua a mostrá-lo ao editar.
- Gastos no cartão de débito: não foi preciso código novo. Uma conta é o próprio débito, e um gasto nela já desce o saldo dessa conta (provado nos testes dos saldos).

## 03/12/2026 (lote F3: folha de contas arrumada e tipo ao lado do nome)

- Em Definições, Contas e cartões, o formulário para adicionar ganhou o título «Adicionar» e fica separado da lista de contas. As escolhas Crédito e Débito ficaram maiores, com mais espaço entre elas, e o botão Registar passou a tamanho normal. O mesmo vale para as escolhas ao registar um método numa conta que já existe.
- Nas listas de contas (Registo Rápido, Transferência, Pagar mês, Editar parcela, ações em massa, filtro de Transações e despesa fixa) o nome passa a mostrar o tipo: «Nubank · crédito» ou «Nubank · conta». Só muda o texto; os dados ficam como estavam.
- Auditoria dos botões feita e escrita no plano do feedback do amigo: não havia nenhum botão claramente errado, ficaram duas perguntas para o Gabriel (o vermelho em «Descartar» e em «Restaurar backup»).

---

## 03/12/2026 (fatura dos cartões que vencem depois de fechar)

- Num cartão que vence depois de fechar no mesmo mês (por exemplo, fecha dia 2 e vence dia 9), a fatura passa a mostrar as compras certas a partir de dezembro de 2026: a de dezembro mostra as compras de 3/11 a 2/12 (o que o banco cobra a 9/12). Até agora a app mostrava um mês atrasado (as de 3/10 a 2/11). Vale na app nativa e na web, porque a conta é a mesma.
- Os cartões que vencem antes de fechar, ou sem dia de fecho, ficam como estavam.
- Nada se grava nem se muda nas faturas até novembro de 2026: as já pagas ficam como estão, com os mesmos valores. A mudança é só no cálculo, a partir de dezembro (corte fixo no código).
- Risco: nesses cartões, uma compra feita de 3/10 a 2/11 de 2026 (o ciclo de novembro) já não aparece em fatura nenhuma. Se houver um cartão assim com compras nesse período, confere se a fatura de novembro, já paga, as incluiu.
- As parcelas em débito automático desse ciclo continuam contadas como pagas e não contam duas vezes.
- Ao pagar, reabrir ou apagar um pagamento, e na importação de extratos, a fatura passa a usar o mesmo ciclo.

---

## 03/12/2026 (folhas da app nativa deixam de descer e subir)

- Ao tocar numa ação de um menu em folha, a folha já não fecha para abrir outra a seguir (via-se tudo descer e subir). Em Contas e cartões, «Renomear» e «Registar método» aparecem dentro da mesma folha do menu, com uma seta para voltar ao menu. Em Cartões, «Pagar», «Ajustar valor» e «Ajustar saldo» aparecem dentro da folha da conta, com a seta «Voltar à conta». Ao gravar, a folha fecha de uma vez. «Apagar» e «Reabrir» continuam como estavam (o alerta do sistema abre depois de a folha sair).
- Corrigido um bloqueio provável: se uma folha era aberta de novo enquanto ainda saía, o iOS recusava e a folha deixava de abrir até reiniciar a app (era o caso de «Cartões e contas»). Agora a folha espera o fim da saída e só então entra.
- A folha não encolhe depois de crescer, para não saltar entre o menu e o formulário. Falta ver no iPhone se a altura se ajusta bem a cada passo.
- A app web não mudou.

---

## 03/12/2026 (Minha conta na app nativa: «Sair» e «Apagar conta» mais discretos)

- No fim do ecrã «Minha conta», «Sair» passou a um botão pequeno em forma de pílula, de cor cheia e ao centro, e «Apagar conta» a uma frase discreta: «Para apagar os seus dados para sempre, apague a conta.», com «apague a conta» sublinhado. Deixaram de ser duas linhas largas, e o vermelho saiu do ecrã (fica só na folha de apagar).
- Tudo funciona como antes: «Sair» pergunta primeiro, e a frase abre a mesma folha de apagar a conta. A zona de toque da frase tem pelo menos 44 pontos.

---

## 02/12/2026 (arranque animado na app nativa)

- Ao abrir a app de novo, o anel de três cores do ícone dá uma volta e, dentro dele, o papel começa em branco e as três linhas escrevem-se sozinhas, uma a uma. Depois desvanece para a app.
- Fica no mínimo um segundo e meio e no máximo pouco mais de quatro segundos, mesmo que a conta demore ou não haja rede. Enquanto se vê, não deixa tocar no que está por baixo; ao desvanecer, deixa.
- Com «Reduzir movimento» ligado no iPhone, nada gira: as linhas aparecem juntas e a animação é mais curta.
- Voltar à app que estava em segundo plano, ou sair da conta e entrar noutra, não repete a animação.
- Falta ver no iPhone (compilar e instalar por cabo, por causa da imagem nova do arranque): se a passagem da imagem parada para a animação não tem salto, se o giro é fluido e como fica a saída nos temas claros.
- A app web não mudou.

---

## 02/12/2026 (ecrã de arranque da app nativa com uma só cor)

- O ecrã que aparece enquanto a app abre passou a ter a mesma cor escura e a mesma imagem (o anel do ícone com o papel em branco) quando o telemóvel está em claro e em escuro. Antes, em claro, aparecia um fundo claro que depois saltava.
- Só se vê depois de compilar a app de novo e instalar por cabo. A app web não mudou.

---

## 02/12/2026 (a app nativa já não tem a vista por semana)

- Em Despesas e em Receitas já não há o botão Mês e Semana nem as setas das semanas: a lista e o quadro de cima mostram sempre o mês.
- No Veículo, nos Abastecimentos, também saiu o Mês e Semana: a lista é a do mês.
- Na Análise saiu o cartão «Gasto por semana».
- Nas Definições saiu a linha «Início da semana». O dia em que a semana começa continua guardado na conta, sem mudar nada, e o calendário do Planeamento e o seletor de datas continuam a usá-lo.
- A app web não mudou.

---

## 02/12/2026 (mudar e-mail e texto da página de suporte)

- Em Minha conta, quem entrou com e-mail e senha pode tocar na linha E-mail para o mudar. A folha pede o e-mail novo e a senha atual e envia uma ligação para o endereço novo. O e-mail só muda quando a pessoa abre essa ligação; depois tem de entrar de novo com o e-mail novo. Quem entrou só pela Apple ou pelo Google continua a ver o e-mail sem poder tocar.
- Se o e-mail estiver mal escrito, for igual ao atual, já tiver conta, ou a senha estiver errada, a folha avisa e fica aberta, sem enviar nada.
- Falta rever os modelos de e-mail na consola do Firebase antes de isto ir para as pessoas.
- A página de suporte (`suporte.html`) ficou com o texto atualizado: onde se apaga a conta (agora em Minha conta, e quem entrou pela Apple ou pelo Google confirma com a Apple ou o Google), uma resposta sobre entrar com a Apple ou o Google e outra sobre mudar o e-mail ou a senha. Só sai para o ar com o próximo envio para a Vercel.

---

## 02/12/2026 (12 temas, cada um claro ou escuro)

- A app nativa passa a ter 12 temas: 6 claros (Anel claro, Terracota, Céu, Papel e tinta, Menta, Lavanda) e 6 escuros (Anel laranja, Terracota escura, Noite azul, Grafite, Petróleo, Ameixa). Cada tema é claro ou escuro por natureza, como na Meu TVDE: já não depende do modo do telemóvel, e o teclado, os alertas e a barra de estado acompanham o tema.
- Quem já tinha um tema escolhido fica com o que via: um tema em modo claro passa ao seu par claro (por exemplo, Noite azul claro passa a Céu), e em modo escuro mantém-se (Terracota escuro passa a Terracota escura). Nada se perde. Quem nunca tinha escolhido um tema e usava o modo claro fica no Anel claro, em vez de passar ao escuro.
- Em Definições, a linha «Claro ou escuro» saiu: o modo é do tema. A linha Tema mostra o nome e o modo («Anel laranja · Escuro»).
- A folha de temas ficou em duas secções, «Claros» e «Escuros», com três miniaturas por linha (duas com letra grande). A folha rola sempre, para nunca cortar os Escuros num iPhone pequeno. Cada miniatura mostra o aspeto do próprio tema; o escolhido leva um aro e um visto.
- Quatro verdes e um vermelho ficaram um pouco mais escuros do que o desenhado (Céu, Papel e tinta, Menta e Lavanda; vermelho da Lavanda) para a leitura passar nos testes de contraste.
- Com o fundo mais escuro do Terracota claro, o painel das cores do aplicativo oferece 6 cores em vez de 7. O fundo novo do Terracota claro ainda tem de ser confirmado pelo Gabriel (voltar atrás pede repor também as manchas, as superfícies e dois acentos).
- Ficou para os lotes seguintes: o ecrã de arranque (T4) e a confirmação do fundo do Terracota claro (T2b).

---

## 02/12/2026 (Copiloto: segunda volta à folha)

- O campo de pergunta ficou maior e confortável: cresce até 4 linhas, a tecla Enter envia, e depois de enviar o campo esvazia-se e o teclado fecha. A seta de enviar fica dentro do campo, em baixo à direita.
- Sem conversa, a folha dá as boas-vindas («O que quer saber?») e mostra as 5 perguntas sugeridas numa lista simples. Com conversa, as sugestões passam a pílulas por baixo do campo.
- Cada pergunta aparece num balão à direita e a resposta num cartão por baixo, com letra maior e negrito, que se pode copiar e partilhar. Uma conversa nova (botão «Nova conversa» no fim) apaga tudo.
- Se uma resposta falhar, aparece «Tentar outra vez» e a pergunta é repetida sem ficar guardada em lado nenhum.
- O aviso de dados por sincronizar passou para baixo do campo e diz que os números podem estar incompletos.
- Testes atualizados e novos: boas-vindas, ordem das sugestões, campo de várias linhas, tentar outra vez, nova conversa e o contraste do texto no balão.

---

## 01/12/2026 (Folha para escolher o tema)

- Em Definições, a linha Tema mostra agora o nome do tema atual e abre uma folha com os 6 temas, um por linha.
- Cada linha tem uma miniatura da app nesse tema (fundo, um cartão, um botão na cor do tema e um número verde), no modo que está em uso, claro ou escuro. Toca-se no tema e ele aplica-se logo; a folha fica aberta, por isso vê-se a app por trás a mudar. O tema escolhido tem um visto.
- O telemóvel dá uma pequena vibração ao mudar de tema. O tema continua guardado só no aparelho, e as Cores do aplicativo continuam só no Terracota.
- Testes novos: a folha mostra os 6 temas, o atual leva o visto, tocar muda o tema e deixa a folha aberta.

---

## 01/12/2026 (Temas: Papel e tinta neutro, e dois temas novos, Petróleo e Ameixa)

- O Papel e tinta ficou neutro a sério: no claro um marfim-cinza, no escuro um carvão, sem tom de cor. É liso, sem manchas no fundo, com contornos finos e cartões sem sombra. A cor fica só nos números e gráficos.
- Dois temas novos, cada um em claro e escuro: Ameixa (violeta calmo, lavanda de dia e ameixa funda à noite) e Petróleo (azul-esverdeado, calmo). Já se escolhem em Definições, na linha Tema, como os outros.
- Na Ameixa, a cor das despesas fixas no calendário passa a azul, para não se confundir com o violeta do tema.
- Cada tema tem agora as suas próprias cores de base, sem partilhar nada com os outros (só o Anel laranja usa a base do ícone). Os testes garantem que os 6 temas, claro e escuro, passam todos os pares de legibilidade. O mais apertado no Papel e tinta é o roxo sobre o cartão no escuro (4,66 para um mínimo de 4,5); o botão de apagar do claro ficou mais escuro para folgar.
- Revisão no mesmo dia: os temas ainda se pareciam demais (os fundos andavam a menos de 2 pontos de distância). Subiu-se a cor do fundo e dos cartões do Noite azul, do Petróleo e da Ameixa, e o Papel e tinta ficou um cinzento mais marcado (claro mais escuro, escuro mais claro). Agora os fundos de dois temas quaisquer distam pelo menos 6 no claro e 5 no escuro, e um teste novo falha se algum se aproximar de outro. Só o par Anel laranja e Terracota fica mais perto (2 no claro), porque os fundos deles não se mexem.
- A folha de escolha do tema, com pré-visualização, vem no próximo lote.

---

## 01/12/2026 (Temas: Noite azul e Anel laranja mais diferentes)

- O Gabriel notou que os temas novos quase não mudavam. O Noite azul passa a ter fundo e manchas azuis a sério: no claro um azul de céu de manhã, no escuro um azul-marinho profundo, com cartões e botão no azul. Deixou de partilhar as cores de base com os outros temas.
- No Anel laranja, as manchas de cor do fundo (laranja, azul e verde muito leves) quase não se viam no claro. Ficaram mais fortes, e também no escuro. O fundo e os cartões não mudaram.
- Testes novos garantem que os fundos de temas diferentes nunca são iguais, que há sempre uma mancha visível, que o cartão se separa do fundo, e que verde, vermelho e o acento ficam bem afastados em cor. Todos os pares de legibilidade continuam a passar nos 4 temas, claro e escuro. Papel e tinta, Petróleo e Ameixa vêm nos próximos lotes.

---

## 01/12/2026 (Janela do Copiloto redesenhada na app nova)

- A janela do Copiloto estava solta e desalinhada. Agora o campo da pergunta fica no topo, a toda a largura, com o botão de enviar (seta para cima) dentro dele, à direita. Por baixo, uma nota curta: «As contas são feitas aqui, no telemóvel.».
- Sem conversa, aparecem as 5 sugestões, em linhas bem espaçadas, num cartão com o título «Sugestões».
- Com conversa, a pergunta mais recente fica logo por baixo da nota: a pergunta em letra um pouco mais forte e a resposta num cartão. O botão «Separar» ficou mais visível. As sugestões descem para o fim, com o título «Outras perguntas».
- As contas e as respostas não mudaram, e nada sai do telemóvel. Espaçamentos e cores seguem o resto da app.

---

## 01/12/2026 (Ecrã «Minha conta» na app nova)

- A conta passou a ter o seu próprio ecrã, que se abre ao tocar no cartão da conta no topo das Definições. Já não é uma folha.
- Em cima, a foto grande: tocar nela ou em «Adicionar foto» / «Alterar foto». Sem foto abre logo a galeria; com foto aparece «Escolher outra foto» e «Apagar foto».
- Por baixo, um cartão com o nome, o e-mail, o método de entrada («E-mail e senha», «Apple» ou «Google») e a senha. O e-mail só se lê (mudá-lo vem num passo seguinte). Quem entrou pela Apple ou pelo Google não tem a senha e vê uma nota a dizer onde se gere o e-mail.
- O nome e a senha abrem folhas com um só botão grande no fim. Na folha da senha há ainda «Esqueci-me da senha», que envia ao seu e-mail uma ligação para escolher uma nova.
- «Sair» tem o seu cartão e «Apagar conta», a vermelho, fica sozinha no fim. O «Apagar a conta» saiu da secção Sobre das Definições. Sair e apagar funcionam como antes.
- Nada de dados mudou: só a arrumação. Ainda por fazer: mudar o e-mail, tirar o início da semana e o resto do plano.

## 01/12/2026 (Definições arrumadas na app nova)

- Primeiro passo da remodelação das Definições da app nova. As linhas ficaram em blocos com mais espaço entre eles, e o cartão da conta no topo reage ao toque como um botão.
- A moeda da conta passou para o topo de Geral, junto do idioma, do modo discreto e das notificações. O idioma saiu de Aparência.
- O Veículo é agora um interruptor nas Definições, com uma nota por baixo. A linha «Opções do veículo» só aparece com ele ligado.
- A folha das opções do veículo ficou mais simples: três linhas para escolher a motorização (toca e fica guardado) e, por baixo, a cor do Veículo e o ícone das despesas. A altura da folha já não muda.
- Em Aparência, a linha «Aparência» passou a chamar-se «Claro ou escuro». O bloco de desenvolvimento (só na versão de teste) passou a duas linhas normais.
- Nada de dados mudou: só a arrumação e o desenho. Ainda por fazer: o ecrã «Minha conta», mudar o e-mail, tirar o início da semana e o resto do plano.

## 01/12/2026 (Cadastro do perfil)

- Na app nova, a primeira entrada mostra um cadastro curto em 4 passos: a moeda, as categorias de despesa, as contas e o cartão de crédito, e as fontes de receita. Aparece uma só vez.
- A conta nova vem sem nada escolhido: é a pessoa que escolhe as categorias e as fontes. O TVDE já não aparece nas sugestões.
- Quem já tinha conta também vê o cadastro uma vez, mas só pode acrescentar: o que já existe aparece marcado e não se apaga nada. Pode saltar quase todos os passos. A linha de apoio de cada passo explica o que já está na conta e o que é sugestão.
- Nada fica guardado a meio: só ao tocar em Concluir, e só com rede. A web não mudou.

## 01/12/2026 (Entrar com a Apple e o Google)

- Na app nova, o ecrã de entrada mudou: mostra o ícone da app e o nome Control Fin, e três formas de entrar: Continuar com a Apple (só no iPhone), Continuar com o Google e Continuar com e-mail. O e-mail abre no mesmo ecrã os campos de sempre, com Esqueci a senha, Criar conta e Voltar.
- O botão do e-mail ficou mais discreto, e o ecrã inicial tem também Não tem conta? Crie uma, que abre logo o criar conta.
- Quem entra pela primeira vez pela Apple ou pelo Google ganha uma conta nova, tal como ao criar conta com e-mail.
- Quem entrou pela Apple ou pelo Google, e por isso não tem senha, já pode apagar a conta: confirma com a Apple ou com o Google em vez de escrever a senha.
- Ao sair da conta, a app também se esquece da conta Google, para na próxima vez se poder escolher outra.
- Nota: quem tinha conta com senha num Gmail que nunca confirmou e entra pelo Google passa a entrar pelo Google. A conta e os dados ficam os mesmos.
- A Apple e o Google ficaram ligados no Firebase, e a app do iPhone ficou registada lá (uma para a Control Fin e outra para a Dev). Falta só o Gabriel criar na Apple a chave que deixa cortar o acesso da Apple quando alguém apaga a conta. A web não mudou.

## 01/12/2026 (Dividir uma prestação no cartão)

- Na app nova há agora 4 temas à escolha, em Definições › Tema: Anel laranja (as cores do ícone, e o tema de quem instala a app), Terracota (o de antes), Noite azul e Papel e tinta. A antiga linha Tema (Sistema, Escuro, Claro) passou a chamar-se Aparência. A escolha fica guardada no telemóvel. Desenhados pelo agente Fable e decididos com o advisor; o botão laranja tem um contorno fino (ideia do Gabriel) e um teste confere que tudo se lê bem nos 4 temas, em claro e em escuro.
- O ecrã de arranque passou às cores do ícone.
- A Apple aprovou a versão 1.0 e ela foi lançada na App Store, só para iPhone (Mac e Vision Pro desligados). Antes, o advisor, o agente Fable e o council recomendaram o mesmo: desligar o Mac agora e, para ganhar dinheiro, uma assinatura dentro da app que vale em todos os aparelhos.
- Na app nova (iPhone): ao pagar uma prestação, pode escolher-se com que cartão ou conta, só para aquele mês.
- Na app nova: uma prestação paga com o cartão de crédito pode ser dividida em várias vezes (por exemplo, a Impress de setembro em 3 × 61,72 € no AB Gold). A folha mostra o total e os juros. A prestação original fica paga e sai dos gastos; contam só as prestações novas, para o mesmo dinheiro não contar duas vezes. A fatura do cartão já estava certa e não muda.
- Dá para desfazer a divisão enquanto nenhuma das prestações novas estiver paga. Apagar avisa o que acontece às contas.
- As contas de gastos, orçamento, gráficos, análise, metas e widget passam a saltar o mês dividido. Os ecrãs da web não mudaram (a web está parada).
- Desenho do advisor e do agente Fable, juntos pelo advisor. Revisto pelo finapp-revisor em 3 rondas; os problemas encontrados ao desfazer e ao apagar foram corrigidos.
- Na app nova, ao registar uma compra a prestações, saiu a caixa «Dia do vencimento (opcional)»: o dia do vencimento passa a ser o dia da data do primeiro pagamento (por exemplo, 26/11 vence a dia 26). Em débito direto no cartão continua a valer o dia da fatura.
- Plano em `docs/planos/dividir-prestacao-no-cartao.md`. A Impress de setembro e o monitor de novembro já foram ligados ao formato novo, com o OK do Gabriel.

## 30/11/2026 (Versão 1.0 enviada para revisão da Apple)

- Push com as 175 mudanças guardadas no Mac. As verificações do GitHub passaram e a política de privacidade e a página de suporte ficaram no ar com o nome Control Fin.
- A versão 1.0 (compilação 5) foi enviada para a revisão da Apple com a chave da conta de programador. A Apple recusou à primeira porque a ficha em português de Portugal não tinha o link da política de privacidade; ficou com o mesmo link da ficha brasileira e o envio passou.
- O lançamento ficou manual: depois de aprovada, a app só sai da loja com o OK do Gabriel.
- Preparadas as regras novas do banco de dados (B1): limites de tamanho para os textos e recusa de caminhos inventados. Ainda não estão em uso: sobem depois da aprovação da Apple e antes de lançar.

## 30/11/2026 (Compilação 5 na Apple e capturas novas na ficha)

- A compilação 5 (Control Fin) foi enviada à Apple com uma chave da conta de programador, sem precisar de entrar no Xcode. A Apple aceitou-a num minuto e ela passou a ser a compilação da versão 1.0, no lugar da 4.
- As capturas da ficha da loja foram trocadas pelas 12 novas: 6 do Brasil e 6 de Portugal, com Cartão principal. As antigas continuam guardadas no computador.
- Nada foi enviado à revisão. Ainda falta o OK do Gabriel para pôr a política nova no ar e para Adicionar para revisão.

## 30/11/2026 (Política de privacidade e suporte com o nome Control Fin)

- Política de privacidade e página de suporte novas, com o nome Control Fin: dizem para que servem os dados, por quanto tempo ficam, quem é o responsável, que a Google os guarda por conta da app, e já não falam do TVDE. Prontas no projeto; só ficam no ar quando o Gabriel autorizar o envio para o GitHub.

## 30/11/2026 (A versão da loja deixa de se atualizar pela internet)

- A versão da App Store já não recebe atualizações pela internet (as que entravam sozinhas ao abrir a app). Assim não fala com os servidores da Expo, a empresa dessas atualizações: há menos uma linha nos dados de privacidade da loja e deixa de haver esse envio de dados para os Estados Unidos.
- Por isso, cada correção na versão da loja precisa de uma compilação nova, enviada à Apple.
- A versão de testes (Control Fin Dev) continua a atualizar-se pela internet como antes.
- O arranque e os dados não mudam: a app abre com o que traz dentro.

## 30/11/2026 (Nome novo na loja: Control Fin)

- Na App Store a app passa a chamar-se Control Fin: Gestão Financeira (o máximo são 30 letras), igual para o Brasil e para Portugal. O nome Control Fin foi escolhido pelo Gabriel.
- A descrição, o texto promocional e as palavras-chave foram atualizados com o nome novo. Já não prometem que só o utilizador lê os dados; dizem que os dados ficam protegidos na conta e não são vendidos nem partilhados.
- A nota para o revisor da Apple explica agora porque é preciso conta, que a app não liga a bancos nem mexe em dinheiro, e pede para testar o apagar da conta com uma conta nova.
- A conta de revisão passou a ter os mesmos dados das capturas, com o Veículo ligado e movimentos em dezembro.

## 30/11/2026 (Código da compilação 5: Control Fin)

- A app passa a chamar-se Control Fin no ecrã do iPhone (a versão de testes, Control Fin Dev). Por dentro tudo fica igual: a conta, os dados, os links e a forma de compilar.
- A app declara-se em português de Portugal e do Brasil, para a App Store deixar de a mostrar como Inglês. O pedido de acesso às fotos tem uma frase para cada um.
- Os textos que ainda diziam FinApp passaram a Control Fin: o título do ecrã de entrada, o nome do ficheiro de backup e o pedido das fotos. Duas frases das Definições passaram de «do app» a «da app».
- O Importar já não fala na Meu TVDE: diz «ficheiro de carregamentos». Importar funciona igual.
- Um link que não existe passa a abrir o Início, em vez de um ecrã de erro em inglês.
- Nos dados de demonstração, o Cartão Visa passou a Cartão principal (sem marcas nas capturas). Esses mesmos dados ficaram prontos num ficheiro para a conta de revisão da Apple, com dezembro preenchido e o Veículo ligado.
- Descoberto: o tema (claro, escuro ou o do sistema) não vem da conta, é de cada telemóvel e começa em escuro. Por isso os dados da conta de revisão não o mudam; fica por decidir se a app passa a começar no tema do sistema.
- O número da compilação passou a 5. Falta compilar e enviar.

## 30/11/2026 (Revisão completa antes de enviar à Apple)

- Antes de enviar a 1.0 à Apple, a app foi revista por inteiro: a ficha da loja contra as regras atuais da Apple, o código e a configuração da compilação 4, e o uso como o revisor faria (no simulador, com o telefone em inglês, e o arranque no iPad).
- O código não tem nada que bloqueie. Mas o envio ficou adiado por três razões:
  - já existe na loja do Brasil e de Portugal uma app chamada FinApp - Finanças Pessoais, de outro programador, desde 2021, e é preciso escolher outro nome;
  - na conta de revisão, dezembro aparece vazio, o Veículo não aparece e o tema está fixo em escuro;
  - a política de privacidade precisa de dizer para que servem os dados, por quanto tempo se guardam e quem é o responsável, e deixar de falar do TVDE.
- Vem aí a compilação 5, com o nome novo, a língua portuguesa declarada (para a loja não mostrar Inglês), sem a referência à Meu TVDE no Importar e com capturas novas.

## 30/11/2026 (Teste pelo TestFlight)

- O Gabriel instalou a compilação 4 pelo TestFlight no iPhone e testou: a conta e os dados ficaram, registar e apagar, modo avião e modo escuro, tudo bem.
- No App Store Connect, o lançamento passou a manual: depois de a Apple aprovar, a app só aparece na loja quando o Gabriel carregar em Lançar (antes disso ainda entram os limites no banco de dados).

## 29/11/2026 (Compilação 4 e TestFlight)

- Feita a compilação 4 (o aviso de apagar a conta já não fala no TVDE). Instalada no iPhone do Gabriel por Wi-Fi e enviada para o App Store Connect.
- Criado no TestFlight o grupo Equipa interna, com os dois e-mails do Gabriel convidados. As compilações novas entram nele sozinhas, para testar no iPhone antes de enviar à Apple.
- A compilação 4 ficou pronta no App Store Connect, entrou no grupo do TestFlight e passou a ser a da versão 1.0 (no lugar da 3). Falta o teste do Gabriel pelo TestFlight e o envio à Apple.

## 29/11/2026 (O + depois de entrar e o aviso de apagar a conta)

- O aviso de apagar a conta já não menciona o TVDE, que saiu da app. Os dados antigos do TVDE continuam a ser apagados com a conta; só mudou o texto.
- Investigado o primeiro toque no + que não abria nada logo depois de entrar. Não é defeito da FinApp: ao entrar, o iPhone mostra o seu próprio aviso Salvar Senha? (o do porta-chaves), e o primeiro toque fora dele só o fecha. Provado no simulador com toques a sério: com o aviso no ecrã, o primeiro toque no + falha e o segundo abre; fechando antes o aviso com Agora Não, o + abre ao primeiro toque. Não se mexeu no código; tirar o aviso significaria deixar de oferecer guardar a senha, o que fica por decidir.

## 29/11/2026 (Prova de apagar a conta)

- Testado apagar a conta a sério com uma conta descartável, depois de mais de 6 minutos de sessão: a conta e os dados desapareceram do Firebase e não voltaram ao reabrir a app.
- Encontrados dois problemas a corrigir antes de enviar à Apple: numa conta acabada de entrar, o primeiro toque no + não abre nada (só o segundo); e o aviso de apagar a conta ainda menciona o TVDE, que já não existe na app.

## 29/11/2026 (Compilação 3 e capturas da loja)

- Feita a compilação 3 da app de produção, com as novidades de hoje (Definições pelo avatar, importar carregamentos, abrir ficheiros na FinApp). Instalada no iPhone do Gabriel por Wi-Fi.
- Tiradas as capturas para a App Store com dados inventados: 6 em português do Brasil e 6 em português de Portugal (Início, Registo rápido, Análise, Cartões, Metas e Veículo). Ficam fora do git.
- A compilação 3 foi enviada para o App Store Connect. As 6 capturas do Brasil ficaram na ficha (no tamanho de iPhone que a Apple exige, 6,1 a 6,3 polegadas) e todas as 12 estão na Biblioteca de Ativos.
- A ficha da loja ganhou uma versão em português de Portugal, com texto e capturas próprias. Quem estiver em Portugal vê «telemóvel» e «registar»; no Brasil, «celular» e «registrar».

## 29/11/2026 (Ficha da App Store preenchida)

- No App Store Connect ficaram publicados os rótulos de privacidade: 7 tipos de dados, todos só para a app funcionar, ligados à conta e sem rastreio, com o endereço da política de privacidade.
- A versão 1.0 tem agora texto promocional, descrição, palavras-chave, endereço de suporte e a nota para o revisor da Apple, em português do Brasil.
- A nota para o revisor foi corrigida: as Definições e Apagar a conta abrem tocando na foto ou nas iniciais, em cima à esquerda (já não pelo menu Mais).
- Criada uma conta só para o revisor da Apple, com um Gmail próprio e uma cópia dos dados inventados da conta de demonstração. Se a senha se perder, o link de recuperação chega ao Gabriel.
- Preenchidos também o subtítulo, as categorias (Finanças e Produtividade), a idade (4+), o copyright, o preço grátis e os países: a app fica disponível em 7 países de língua portuguesa, sem Mac nem Vision Pro.

## 29/11/2026 (Chave do Firebase só para o login)

- A chave pública do Firebase deixou de servir para 25 serviços do Google e passou a servir só para os 2 do login. Assim, quem a copiar da app não a pode usar para outras coisas, como o serviço de IA do Firebase.
- Testado com uma conta descartável, criada e apagada no teste: criar conta, entrar, manter a sessão, esqueci a senha, trocar a senha, ver os dados e apagar a conta funcionam; um serviço retirado passou a ser recusado.
- O projeto está no plano grátis (Spark), por isso não há gastos para vigiar: se passar da quota, o serviço para em vez de cobrar.
- Ficou guardada uma cópia da conta do Gabriel fora da app, na pasta Documentos › FinApp cópias do Mac.

## 29/11/2026 (Regras para corrigir dados da conta real)

- Um carregamento verdadeiro de 8,45 € do Continente foi apagado por engano ao conferir as faturas. A segunda fatura do dia estava na mesma conversa do email e não foi lida. Já foi reposto.
- Ficaram escritas regras para corrigir dados da conta: ler todos os emails da conversa, procurar pelo valor, nunca dizer «não existe» só por não encontrar, corrigir em vez de apagar e mostrar contas conferidas. Estão em `docs/migracoes.md` e numa linha da regra 4 do `CLAUDE.md`.

## 29/11/2026 (App nativa: abrir ficheiros na FinApp)

- A FinApp passa a aparecer em Partilhar (e na app Ficheiros) para ficheiros JSON, CSV, texto e PDF. O ficheiro abre direto no Importar, já analisado, e nada se grava sem a confirmação de sempre.
- Se já houver uma importação a meio, a app pergunta antes de a substituir. Sem sessão, entra-se primeiro e o ficheiro abre depois (até 10 minutos). A cópia que o iPhone dá à app é apagada depois de lida.
- Precisa de uma build nova da app (não vai por atualização automática).

## 29/11/2026 (App nativa: textos da importação)

- Na confirmação da importação, com Guardar para rever os desmarcados aparecem como guardados para rever (já não como de fora), e no fim a frase ficou inteira: A lista limpa-se sozinha daqui a uns minutos, com o botão Limpar agora.

## 29/11/2026 (App nativa: importar carregamentos da Meu TVDE)

- No ecrã Importar, Escolher ficheiro aceita agora o ficheiro de carregamentos exportado pela Meu TVDE. Cada carregamento entra no Veículo com o local, os kWh, o custo e a nota.
- Importar o mesmo ficheiro outra vez não duplica nada: os que já entraram nem aparecem e a app diz quantos eram.
- Se o mesmo carregamento já tinha entrado pelo extrato do banco (por exemplo uma despesa Atlante), aparece como possível duplicado e pode substituí-lo.
- O número interno de cada carregamento da Meu TVDE nunca aparece no ecrã.
- O formato que a Meu TVDE tem de exportar está em docs/formato-carregamentos-meu-tvde.md.

## 29/11/2026 (App nativa: desmarcados da importação guardados para rever)

- Ao confirmar uma importação com linhas desmarcadas, a folha pergunta o que fazer com elas: Guardar para rever (vem escolhido) ou Não registar.
- As guardadas aparecem depois no ecrã Importar, num cartão Para rever depois, com Rever agora (volta a analisá-las contra o que já está registado) e Descartar (pergunta antes).
- Ficam só no telemóvel, não na conta: saem ao sair da conta e perdem-se se a app for apagada.

## 29/11/2026 (App nativa: carregamentos reconhecidos no extrato)

- Ao importar um extrato, os pagamentos a redes de carregamento (Atlante, Tesla, Galp Electric, EDP Charge, Prio Electric, Miio, Ionity, Mobi.E, Powerdot e outras) passam a entrar como carregamento do Veículo, com o nome da rede como local. Antes caíam em despesa normal.
- Galp, EDP ou Prio sozinhos continuam despesa normal: são combustível ou a luz de casa.
- Se já houver uma carga anterior nessa rede, os kWh vêm estimados pelo preço dela. Se não, a carga entra sem kWh e no Veículo aparece Falta kWh; tocar em Editar abre o campo vazio para completar.
- A lista de locais guardados não muda sozinha: o nome da rede só fica na carga.

## 29/11/2026 (App nativa: reembolso a partir das Receitas)

- Na folha Nova receita aparece agora a pílula Reembolso. Ligada, passa a Novo reembolso: pede a categoria da despesa e, se quiser, a despesa de origem (por exemplo o jantar que um amigo pagou de volta).
- Grava exatamente o mesmo reembolso que já se fazia pelas Despesas: abate na despesa e não conta como receita. Desligar volta a Nova receita.
- Na edição de uma receita a pílula não aparece. A importação de extratos continua a tratar dinheiro que entra só como receita.

## 29/11/2026 (App nativa: Definições pelo avatar)

- Tocar na foto (ou nas iniciais) no canto do cabeçalho passa a abrir as Definições, que deslizam da direita, como a Caixa de saída. Volta-se com Voltar ou com o gesto da borda, para a aba de onde se saiu.
- No topo das Definições há um cartão com a foto, o nome e o e-mail; tocar nele abre a Minha conta (foto, nome, trocar senha, Sair, apagar a conta). A linha Minha conta que estava em Geral saiu, porque o cartão faz o mesmo.
- O menu Mais deixa de ter Definições: fica com Cartões, Planear, Análise e Veículo. Por isso saiu também o nome curto Ajustes que a barra usava em português do Brasil (já não há Definições na barra) e o teste dele.
- Os avisos de uma importação ou de um registo recusado passam a dizer Veja Definições, Caixa de saída (antes diziam Mais, Definições). O do registo está na parte partilhada com a web, mudado com o OK do Gabriel; só a app nativa o mostra.

## 29/11/2026 (App nativa: ecrãs mais compactos)

- Menos espaço vazio em todas as abas: o primeiro conteúdo fica logo abaixo do cabeçalho e as secções ficam mais juntas; o título de cada secção fica mais perto do seu cartão.
- O número grande dos cartões de resumo ficou mais pequeno (do tamanho do título da Apple) e o cartão mais baixo. Saiu a frase Não é o saldo das contas do Início.
- Ver detalhe deixou de ocupar uma linha inteira: passa a um botão Detalhe ao lado do nome do cartão. O Veículo também esconde as linhas do resumo atrás dele.
- O aviso de categorias perto do limite saiu do topo do Início e passou para dentro do cartão Categorias. Num mês sem nada, o Início mostra só a mensagem de vazio, sem o cartão a zeros.
- Em Cartões, Importar passa para a linha de Cartões e contas, ao lado da seta de esconder (que fica só com o ícone).
- Lupa da pesquisa um pouco maior. Estado vazio, aviso de guardado sem rede, Análise e lista do sino mais compactos; os lembretes do sino ficam numa lista só.
- A pesquisa desalinhada da captura do iPhone não aparece no simulador com o código de hoje (nem com letra grande): parece ser uma versão antiga instalada no iPhone. Falta instalar a versão nova e voltar a olhar.

## 29/11/2026 (Parcelas: desfazer o pagar tudo)

- Na app nativa, o menu de uma parcela paga com Pagar tudo passa a ter Desfazer pagar tudo. Pede confirmação, diz o valor e os meses que voltam a ficar por pagar, apaga a despesa da liquidação e só desmarca esses meses (os pagos antes ficam pagos). A pergunta do Pagar tudo passa a dizer que se pode desfazer no menu da parcela.
- Só funciona para liquidações feitas a partir de agora: o Pagar tudo passa a guardar quais meses marcou (também na web, onde nada muda à vista). As liquidações antigas não guardaram isso e não mostram a opção.

## 29/11/2026 (Parcelas: pagar tudo a partir de uma conta de débito)

- Pagar tudo de uma parcela que está numa conta de débito passa a tirar o dinheiro dessa conta, e o saldo dela desce (antes o pagamento ficava sem conta e o saldo não mudava). Parcelas de cartão de crédito ficam como estavam. Feito na app nativa; a web continua igual (correção de dados autorizada pelo Gabriel).

## 29/11/2026 (FinApp nativa: correções do teste de toques 3)

- Registo rápido: escolher o cartão e tocar logo em Registar já não pergunta Descartar alterações? sem motivo. Se o iPhone chegar a fechar a folha com dados por gravar, ela volta a abrir com os dados, e o «+» continua a abrir Nova despesa e Nova receita sem reiniciar a app.
- Avisos com a concordância certa: Conta de débito registada; Contribuição de 25,00 € registada em Viagem (antes registado(s)).
- Tema escuro escolhido na app: os alertas de confirmação também ficam escuros (antes seguiam o tema do iPhone).
- Português do Brasil: na barra de baixo, Configurações aparece como Ajustes, para caber sem encolher.
- Renomear uma categoria ou fonte mantém a cor da bolha (antes mudava, por exemplo de amarelo para rosa).
- Apagar uma despesa fixa tira-a já deste mês (antes continuava em A pagar, no sino e na lista). Se nunca foi paga, apaga-se de vez; se já está paga este mês, conta até ao fim do mês; nos outros casos deixa de contar a partir deste mês. Os meses pagos ficam, e a pergunta diz qual dos casos é.
- Nova despesa fixa: o Início já vem preenchido com o mês de hoje (pode mudar-se ou deixar sem início).
- O teclado volta a abrir nos campos de números com a barra Concluir (Ajustar valor da fatura, Definir total do orçamento, Km do veículo e outros): uma peça invisível da barra ficava por cima do campo e apanhava o toque.
- Campos de escrever: o cursor, o texto e o texto de exemplo ficam ao centro da caixa (antes o cursor ficava em cima e o exemplo em baixo). Com letra muito grande a caixa cresce.
- O rótulo Conta/cartão da despesa fixa deixa de ter travessão.
- Apagar uma despesa fixa que começa neste mês ou depois e ainda não está paga apaga-a de vez (antes ficava com o fim antes do início, por exemplo num débito automático que começa agora).

---

## 29/11/2026 (FinApp nativa: correções do teste de toques)

- Modo demonstração: guardar numa folha mostra o aviso e a folha fecha (antes ficava a rodar sem fim). Renomear uma categoria ou um cartão, pagar uma fatura e contribuir para um fundo já não deixam os botões presos até reiniciar a app.
- Início: tocar numa linha de A pagar este mês abre o ecrã do item (fixa em Despesas › Fixas, parcela em Cartões › Parcelas, fatura em Cartões). O Ver todos abre o Calendário, como na web.
- Sino: uma despesa fixa abre Despesas já em Fixas, e uma parcela abre Cartões já em Parcelas.
- Metas: o título diz Meta de novembro 2026 (antes Meta De Novembro).
- Veículo: ao editar um abastecimento, Recarga da frota é um interruptor, igual ao registo novo.
- Copiloto: o subtítulo e as sugestões estão em português de Portugal, com as mesmas respostas de antes.
- Cor do botão flutuante: o texto diz que nas outras páginas o botão fica na cor de destaque (dizia azul).

---

## 29/11/2026 (FinApp nativa: Últimos movimentos do Início levam ao ecrã certo)

- No Início, tocar num movimento que é uma despesa fixa, uma parcela, uma transferência ou um registo do veículo abre o ecrã onde ele se gere, já na aba certa (Despesas › Fixas, Cartões › Parcelas ou Transações, Veículo). Antes não fazia nada. Igual à web.

---

## 29/11/2026 (FinApp nativa: registar e apagar eventos no Calendário)

- Em Planear, aba Calendário, o botão + regista um evento (quanto, opcional; descrição; data), como na web.
- Tocar num evento, na lista de um dia, abre as ações com Apagar (pergunta antes).
- Funciona sem rede: fica guardado no telemóvel e segue quando houver ligação.

---

## 29/11/2026 (FinApp nativa: editar uma despesa fixa já não apaga pagamentos)

- Ao editar ou encerrar uma despesa fixa, a app passa a gravar só o que mudou (por exemplo, só o valor), em vez da fixa inteira.
- Porquê: se a edição ficasse guardada no telemóvel sem rede e só seguisse mais tarde, podia apagar um mês marcado como pago noutro aparelho entretanto. Agora isso não acontece.

---

## 28/11/2026 (FinApp nativa: pagar, registar e editar as despesas fixas)

- Em Despesas, aba Fixas, tocar numa fixa abre agora as ações: Marcar como paga (ou Desmarcar paga) no mês que está à vista, e Apagar. Antes tocar não fazia nada.
- Faz o mesmo que a versão web: marcar cria o lançamento do pagamento com a data de hoje e marca o mês como pago, tudo de uma vez; desmarcar tira os dois. Apagar não apaga: encerra a fixa a partir deste mês, e os meses já pagos ficam.
- As fixas em débito direto continuam a pagar-se sozinhas, sem botão de marcar.
- Funciona sem rede: fica guardado no telemóvel e segue quando houver ligação.
- Também se pode registar uma despesa fixa nova (o botão + no topo da aba Fixas) e editar uma existente (Editar no menu), com os mesmos campos da web: quanto por mês, descrição, dia do vencimento, categoria, conta ou cartão, início, fim e débito direto.

---

## 28/11/2026 (FinApp nativa: correções do teste de toques)

- Definições: as linhas Minha conta e Apagar a conta voltam a abrir as folhas. Elas viviam dentro do avatar do topo, que não aparece nas Definições (lá o topo mostra Voltar); agora estão sempre montadas.
- Modo demonstração: gravar (nova despesa, teto do Planear, interruptores das Definições) já não fica a carregar sem fim. Fecha logo com o aviso Modo demonstração: nada foi gravado. Era também por isso que o Modo discreto ficava cinzento no demo; fora do demo nunca acontecia.
- Modo demonstração: o seletor de Tema fica desativado, porque no demo a app segue sempre o tema do aparelho (o leitor de ecrã explica porquê).

---

## 28/11/2026 (FinApp nativa: atualizações pela internet, sem passar pela loja)

- A app nativa passa a poder receber correções pela internet (o mesmo sistema da Meu TVDE): ao abrir, procura uma versão nova e usa-a na abertura seguinte, sem fazer esperar.
- Só servem para mudanças de ecrãs, textos e lógica; mudanças no ícone, permissões ou peças nativas continuam a pedir uma build nova.
- Novo comando para publicar, que mostra a impressão digital da build e pede confirmação antes de enviar.
- Regra: nada é publicado enquanto uma versão estiver em revisão na Apple. Ainda nada foi publicado; só chega a builds feitas a partir de agora.

---

## 28/11/2026 (textos sem travessão; exceção autorizada pelo Gabriel: só texto, na web congelada)

- Cinco avisos perderam o travessão, na app nativa e na web: valor inválido («Valor inválido. Use por exemplo 12,50»), número de parcelas («Escolha pelo menos 2 parcelas»), pagamento de fatura («Pagamento de fatura: gerencie…»), a falha da cópia de segurança antes de restaurar («… dados atuais. Nada foi alterado.») e o aviso de despesa fixa encerrada («Despesa fixa encerrada: …»).
- Nada mais mudou na web. Os testes passam a comparar as frases novas.

## 28/11/2026 (app nativa: retoques finais antes da 1.0)

- Na barra de baixo, o nome de cada aba ficou um pouco mais pequeno e afastado das pontas da pílula: «Definições» e «Despesas» já não encostam à curva.
- Na Análise, o gráfico de receitas e despesas tem o título numa linha e o período (últimos N meses, ou N meses com registos) numa segunda linha mais pequena, em vez de um título partido ao meio.
- No ecrã de arranque do tema claro aparece agora o ícone completo da app (com o quadrado escuro), porque a folha branca do logótipo quase desaparecia no fundo creme. No tema escuro fica como estava. Só se vê depois de refazer o projeto iOS.

---

## 28/11/2026 (app nativa: ecrã de arranque)

- Ao abrir a app nativa aparece o logótipo da FinApp (o anel de três cores com a folha, sem o quadrado escuro do ícone) sobre o fundo da app: creme no tema claro e castanho-escuro no escuro. Antes o iOS mostrava um ecrã vazio, porque faltava a imagem.
- Entrou o pacote oficial da Expo para o ecrã de arranque (autorizado). Só fica visível depois de refazer o projeto iOS.
- A versão web não muda.

---

## 28/11/2026 (app nativa: acabamentos do tema claro, Gate 2)

- No tema claro, a aba escolhida da barra de baixo e dos seletores (Correntes e Fixas, etc.) fica uma pílula escura com letra branca, como Mês e Semana; antes, branca sobre o vidro claro, quase não se via.
- Na Análise, quando a conta tem menos meses do que o período escolhido, o gráfico e a média dizem quantos meses têm registos (por exemplo, 5 meses com registos) em vez de últimos 5 meses com o seletor em 6.
- No modo de demonstração, as Definições mostram o tema Sistema, que é o que a app está a seguir.
- No Início, a barra de cada categoria fica sempre bem visível sobre a calha (cores claras como o lilás escurecem um pouco no tema claro).
- O nome de cada aba na barra de baixo tem mais folga dentro da pílula; Definições já não toca nas bordas.
- Na Análise, o seletor de período fica à mesma distância do topo que o primeiro bloco das outras abas.
- Nas pílulas dos filtros dos Cartões, o leitor de ecrã diz o nome da categoria ou da conta tal como foi escrito, também em português do Brasil.
- Ficou anotado nas pendências o interruptor desligado no tema claro, e no guia de design que o título grande saiu a 16/11.
- A versão web não muda.

---

## 28/11/2026 (app nativa: formulários e conta)

- Os campos de senha (entrar, criar conta, Trocar senha e Apagar a conta) têm um olho para mostrar ou esconder o que se escreveu.
- Cartões sem nenhuma conta tem o botão Adicionar conta, que abre Contas e cartões ali mesmo.
- Minha conta também abre das Definições (em Geral), e Apagar a conta aparece em Definições › Sobre.
- No Novo fundo, se falta o nome, o aviso aparece por baixo do campo, com a borda vermelha, e sai quando se escreve.
- No registo rápido o erro desaparece assim que se mexe num campo; ao editar, Guardar alterações só fica ativo quando algo mudou.
- O Guardar do nome em Minha conta mostra que está a gravar.
- O calendário só deixa escolher de 1 de janeiro de 2000 até hoje mais 5 anos; os dias fora disso ficam apagados.
- Na lista de transações dos Cartões, com o painel de filtros fechado, os filtros em uso aparecem como pílulas, cada uma com um X para o tirar.
- A versão web não muda.

---

## 28/11/2026 (app nativa: últimos acertos antes da versão 1.0)

- As barras das Categorias no Início e do Orçamento usam a cor de cada categoria; quando um teto estoura, a barra continua vermelha.
- Nas listas, só o dinheiro que entra leva + e verde; o que sai aparece sem sinal. Os totais que podem ficar negativos mantêm o sinal.
- Os subtítulos começam com maiúscula: A pagar este mês (Parcela 3/6, Vencimento do cartão), Quanto pretende gastar por mês e Inclui fixas, parcelas e veículo.
- Os traços soltos deram lugar a texto: Sem valor, Sem e-mail e 1 a 31 no dia de vencimento.
- O número do sino ficou maior e legível; o nome Definições já não toca nas bordas da pílula da barra; a barra de baixo ficou mais opaca.
- Cartões: o Importar começa à mesma distância do topo que as outras abas; o título da lista é sempre Transações, sem contagem; a pesquisa tem cantos redondos.
- Receitas: quando o nome repete a fonte (Salário, Salário) a segunda linha não o repete; o rodapé Total só aparece na vista Semana.
- As bolinhas de categoria usam letra da escala; as abas do Veículo enchem a fila e já não ficam coladas à borda.
- No modo de demonstração a app segue o tema do telemóvel (claro ou escuro) e as categorias têm ícone.
- A versão web não muda.

---

## 28/11/2026 (app nativa: toques e Análise mais calmos)

- Os botões passaram a encolher de leve ao toque, suavemente, como as outras peças tocáveis; com Reduzir movimento ficam só um pouco mais claros.
- O Perguntar ao Copiloto do Início tem um balão com ponto de interrogação em vez das estrelinhas.
- Análise: o gráfico chama-se Receitas e despesas · últimos N meses (com o número real de meses) e saíram as legendas soltas 6 meses e últimos 6; as barras das semanas entram uma a uma (sem animação com Reduzir movimento); os chips de subida e descida e as barrinhas das categorias ficaram em cinza calmo, a seta continua a dizer o sentido e o leitor de ecrã diz se é melhor ou pior.
- Abrir o menu de ações de uma linha dá uma vibração leve. As abas continuam sem vibrar.
- Com VoiceOver, o gesto de escape (dois dedos em Z) fecha as folhas; numa folha com seta volta um passo e, com alterações por gravar, pergunta antes.
- O aviso de abastecimento sem locais já não fala da versão web: diz Sem locais. Adicione um em Veículo.
- A versão web não muda; o teste de paridade traduz o novo título.

---

## 28/11/2026 (lapidação da app nativa: menos legendas, mais arrumada)

- Cartões com listas: a mesma folga dos lados em todos (16); os que têm título têm a mesma folga em cima e em baixo.
- Despesas fixas: os selos Pago e A pagar têm um ícone desenhado (visto e relógio) em vez de símbolos de texto; o título repetido Despesas fixas por baixo da aba saiu. Receitas passou a dizer Movimentos, como Despesas.
- Definições: nenhuma linha tem ícone; Personalização e Notificações deixaram de ser secções de uma linha só (o Número em destaque foi para Aparência, as Notificações para Geral).
- Registo de abastecimento: Recarga da frota é agora um interruptor em vez de Sim/Não. No registo parcelado as opções dizem Valor total e Valor da parcela, sem o rótulo por cima; o reembolso diz Despesa de origem (opcional) e deixou de mostrar a frase do cartão; sem locais aparece Sem locais. Adicione um em Veículo.
- Legendas mais curtas ou cortadas: Resultado do mês diz só Não é o saldo das contas; o menu do + mostra só os títulos (a explicação fica para o leitor de ecrã); Dia a dia e Total nas listas; Há fixas noutros meses; o extrato vazio sem legenda; a Análise vazia com frases curtas; o aviso de sincronização diz sempre Alguns dados não sincronizaram; as contas de débito sem Saldo de hoje.
- Planear: o total definido já não tem nota, nem o valor por dia; a % por baixo da barra só aparece com selo; nas Metas saiu a linha Saldo repetida e a % de cada fundo (fica a barra), Meta atingida sem ponto de exclamação; sem tetos diz Sem tetos. Toque em + para definir; a projeção diz X por mês até ao prazo.
- Textos só da nativa que vivem em src/ (Planear e Análise) mudaram; a versão web não muda, os testes de paridade traduzem.
- O cartão de data, categoria e cartão do registo (canto 22 com folga lateral 8) ficou como estava: o conteúdo não toca na curva.

---

## 28/11/2026 (medidas certinhas na app nativa)

- Letras: o mais grosso passou a ser o negrito normal; o extra-grosso fica só no número grande de quando se escreve um valor.
- Ícones: só 3 tamanhos (pequeno, médio, grande; o + da barra é maior) e todos com o mesmo traço, mais fino.
- Espaços: todos vêm da mesma régua. Os quadros de resumo, as margens e o fundo das folhas ficaram todos com a mesma folga; as linhas das listas têm todas a mesma altura; o quadrado dos ícones, o espaço entre ícone e texto e entre o título e a linha de baixo são iguais em toda a app; as barras de progresso têm duas grossuras (fina e normal); os títulos dos cartões das Metas ficaram do tamanho dos outros.
- As sombras cor de terracota (cartão de destaque e botão +) ficaram mais leves.
- No menu de ações de um item há um fio fino antes de Apagar. A pesquisa do extrato tem o x para limpar enquanto se escreve.
- Um teste automático passou a avisar se alguém escrever um espaço, um peso de letra ou um tamanho de ícone fora da régua.
- O DESIGN.md ganhou a leitura da app (calma e exata), os níveis de energia, ritmo e movimento, e o porquê dos ícones Lucide.

---

## 28/11/2026 (modo demo sem link)

- O modo demo da FinApp Dev passa a poder ligar-se ao abrir a app no simulador, sem o link e sem o aviso do iOS que pedia um toque. Também se pode escolher o ecrã que abre logo (Despesas, Cartões, Planear e os outros). Vale só para esse arranque e só na FinApp Dev; a FinApp normal ignora.

---

## 28/11/2026 (textos e contraste na app nativa)

- A nota pequena por baixo dos quadros de resumo deixou de ser meio transparente: lê-se melhor (contraste passou de 4,15 para 6,64).
- Onde aparecia só um traço como valor vazio, agora há palavras: Maior categoria e Maior fonte dizem Nenhuma; vs mês passado e Média dizem Sem dados; nas Metas, a Taxa de poupança sem receitas e os meses vazios do resumo dos últimos meses também dizem Sem dados; no Orçamento sem teto, Restam, % usado e Valor/dia dizem Sem teto.
- O título da meta passou a Meta de julho 2026 e o dos fundos a Fundos · € 400,00 / € 790,00 (sem travessão).
- Em Ajuda e suporte a linha diz só Resposta em 2 dias úteis; o e-mail continua na página de suporte.
- Os textos do Orçamento e das Metas são textos só da nativa que vivem em src/; a web congelada não muda.

---

## 28/11/2026 (modo demo para capturas na app nativa)

- A FinApp Dev ganhou um modo demo: com o link `finapp-dev://demo` abre sem login, com uma conta inventada (salário, supermercado, renda, ginásio, um cartão de crédito com fatura, uma compra a prestações paga por débito direto, orçamento, metas, eventos e carro com cargas). O link `finapp-dev://sair-demo` volta ao normal.
- Serve para tirar capturas de todos os ecrãs, em claro e em escuro, e para a revisão ver a app com dados. Cada ecrã abre-se por link, sem toques.
- Nada do demo vai para a conta real: o banco fica apontado para o próprio telemóvel, a sessão verdadeira fica guardada e não é tocada, e a caixa de saída fica desligada. Na app da loja (produção) o demo não existe. Comandos em `docs/movel.md`.

---

## 28/11/2026 (textos da app nativa)

- Os textos da app deixam de usar travessões: passam a ponto, dois pontos ou vírgula, e os títulos das folhas usam um ponto ao meio (por exemplo, Pagar fatura · Visa · julho).
- Avisos curtos de uma frase (como Nenhuma linha neste filtro) ficam sem ponto final.
- Os títulos das secções das Definições aparecem em letra normal, sem maiúsculas forçadas.
- O Início sem nada registado no mês mostra o mesmo quadro de vazio das outras páginas.
- Em Definições › Sobre, Ajuda e suporte mostra o e-mail de contacto e o prazo de resposta (2 dias úteis); a página de suporte diz o mesmo prazo e o que mandar no e-mail.
- O `DESIGN.md` ganhou a regra: sem travessões nos textos da interface.

---

## 28/11/2026 (design system: todas as páginas)

- Todos os componentes da app nativa têm agora a sua página curta em `docs/design-system/` (eram 4, passam a 50), e a lista dos que faltavam ficou vazia.
- A página do interruptor anota que a cor terracota de ligado tem pouco contraste com o fundo (cerca de 2,81 para 1); fica assim por decisão do Gabriel, e o estado também se vê pela posição.
- O `DESIGN.md` diz agora o nível de acessibilidade a cumprir: WCAG 2.2 AA mais as regras da Apple (HIG).

---

## 28/11/2026 (design system por páginas)

- Os componentes mais usados da app nativa (o botão, o campo de texto, a folha que sobe de baixo e o aviso do topo) têm agora uma página curta cada um em `docs/design-system/`: para que servem, como se usam e que regras seguem.
- Um teste novo avisa se aparecer um componente sem página, se uma página apontar para um ficheiro que já não existe, ou se um componente da lista dos que ainda faltam já tiver página. Essa lista só pode encolher.

---

## 28/11/2026 (verificações protegidas)

- Há agora uma receita fixa para verificar a FinApp antes de dar algo por feito (testes, regras de escrita, tipos, formatação e montagem, na web e na app nativa).
- Os ficheiros que definem essas verificações ficaram numa lista protegida. Um controlo novo no GitHub fica vermelho se um envio mexer nessa lista ou desligar testes (saltar, isolar, repetir ou pôr esperas). Só o Gabriel muda as verificações, à mão.

---

## 28/11/2026 (agentes: quadro do lançamento)

- Há um ajudante novo, o finapp-lancamento, que mantém em dia a lista do que falta para pôr a FinApp na loja (`docs/planos/lancamento-1.0-topicos.md`). Só mexe nessa lista e confirma cada coisa antes de a dar por feita; nunca mexe na app.

---

## 28/11/2026 (app nativa: textos da entrada e do apagar conta)

- Ao criar conta, o campo Senha já diz quantos caracteres precisa, no próprio campo.
- Depois de pedir o link para recuperar a senha, a frase explica o resto: abrir o link, escolher a nova senha e voltar para entrar.
- Quando a conta é apagada, aparece o aviso de que a conta e todos os dados foram apagados (antes a app só voltava ao ecrã de entrada).
- Os e-mails que o Firebase envia (como o de recuperar a senha) passam a vir em português, de Portugal ou do Brasil conforme o idioma escolhido na app.

---

## 28/11/2026 (loja: nota para a revisão da Apple)

- A nota para quem revê a app na Apple foi reescrita em inglês e posta em dia: já diz que se pode criar conta no ecrã de entrada, já não fala do TVDE, e dá os nomes exatos dos botões em português (com tradução) para criar conta, recuperar a senha, apagar a conta, a política de privacidade e o suporte.

## 28/11/2026 (app nativa: versão nas Definições)

- Definições › Sobre mostra agora, por baixo de Ajuda e suporte, a linha Versão com o número da app e da compilação (hoje 1.0.0 (2)). Só se lê, não se toca.

## 28/11/2026 (app nativa: hora legível no ecrã de entrada)

- No ecrã de entrada, com a app em escuro e o telemóvel em claro, a hora e a bateria no topo saíam escuras sobre o fundo escuro. A correção de 18/11 não chegava a esses ecrãs: quem decide a cor da barra é cada ecrã, e eles seguiam o tema do telemóvel. Agora todos os ecrãs seguem o tema da app.

## 28/11/2026 (app nativa: conta nova vazia)

- Conferido ecrã a ecrã como fica uma conta acabada de criar, sem contas nem cartões: nada rebenta e não aparecem números estranhos; cada lista vazia diz o que fazer.
- O Início sem registos passa a dizer também como começar: Toque em + para registar.
- Cartões sem contas diz agora Adicione a primeira em Definições › Contas e cartões (a seta igual à do resto da app).
- A versão web, congelada, não mudou.

## 28/11/2026 (app nativa: criar conta dentro da app)

- O ecrã de entrada da app nativa passa a ter Criar conta: e-mail, senha e confirmar a senha. A senha tem de ter pelo menos 8 caracteres e as duas têm de ser iguais; a app avisa antes de tentar.
- Por baixo do botão aparece a ligação para a Política de privacidade, que abre a página pública.
- Uma conta nova começa com o módulo Veículo desligado (pode ligar-se nas Definições). As contas que já existem não mudam. Se essa gravação falhar, a conta fica criada na mesma e a app avisa.
- O botão de voltar da recuperação da senha chama-se agora Já tenho conta.
- Definições › Sobre ganhou a linha Ajuda e suporte, que abre a página de suporte.
- A versão web, congelada, não mudou.

## 28/11/2026 (app nativa: o TVDE sai da app)

- A app nativa do iPhone deixa de ter o TVDE: sem a aba, sem o ecrã, sem o interruptor Módulo TVDE nas Definições e sem a palavra TVDE no menu do +. O TVDE fica na app própria (Meu TVDE).
- Os dados não foram tocados: as semanas, a Segurança Social e as despesas do TVDE, e as receitas que ele lançou, continuam na conta como estavam.
- Registos do TVDE que ainda estejam à espera na caixa de saída continuam a ser enviados e a aparecer lá.
- A versão web, congelada, não mudou.

## 20/11/2026 (app nativa: fatura paga passa para a próxima)

- Na lista de Cartões, quando a fatura do mês de hoje está paga por inteiro, a linha do cartão passa a mostrar a fatura do mês seguinte («Próxima fatura»), com o valor e o selo dela, em vez de ficar a zero.
- Só avança um mês e só no mês de hoje: nunca salta para daqui a dois meses, e meses passados continuam a mostrar a sua própria fatura.
- A folha do cartão não muda: continua a mostrar a fatura do mês escolhido.

## 18/11/2026 (app nativa: Português do Brasil, perguntas de confirmar sem tocar nos teus dados)

- Nas perguntas de confirmar (por exemplo «Apagar Guardar gasóleo?»), o que escreveste (nomes de categorias, descrições, fundos) já não é traduzido para Português do Brasil: só a parte fixa da frase se adapta. Em Português de Portugal nada muda.
- Mais um teste de parcelas em débito direto num mês passado.

## 18/11/2026 (app nativa: Português do Brasil, segunda fase)

- Com o idioma em Português (Brasil), todos os textos fixos da app passam para o Brasil: títulos, rótulos, avisos, estados vazios, mensagens de erro, nomes lidos pelo leitor de ecrã, folhas e a pergunta «Descartar alterações?». Exemplos: Registo rápido vira Registro rápido, Definições vira Configurações, Eliminar vira Excluir.
- O que a pessoa escreveu nunca muda: descrições, notas, categorias, contas, cartões, bancos e linhas importadas ficam exatamente como foram escritos, mesmo com palavras como «Registo civil» ou «Telemóvel».
- Mais palavras no adaptador (registe, guarde, aceda, utilize, sítio, quilómetros, câmara e outras). Novos testes percorrem os ecrãs principais em Português (Brasil) e falham se sobrar texto de Portugal, e provam que os dados da pessoa saem intactos. Em Português (Portugal) nada muda. Só se vê bem no iPhone, ecrã a ecrã.

## 18/11/2026 (app nativa: Português do Brasil, primeira fase)

- Em Definições há agora uma linha Idioma: Automático, Português (Portugal) ou Português (Brasil). A escolha fica só no telemóvel e muda a app na hora. No Automático só passa para o Brasil se o iPhone estiver em português do Brasil.
- Os textos continuam escritos em português de Portugal; uma camada troca as palavras e frases diferentes (registo para registro, Guardar para Salvar, ecrã para tela, «A carregar…» para «Carregando…»). Descrições, categorias e nomes de bancos nunca são trocados.
- Já adaptados: botões, campos, linhas das Definições, seletores, avisos e perguntas de confirmação. Os restantes textos ficam para a fase 2.

## 18/11/2026 (app nativa: barra de estado segue o tema da app)

- A hora e a bateria no topo ficavam pretas sobre fundo escuro quando o telemóvel estava em modo claro e a app em escuro (por exemplo no login). Agora a barra segue o tema da app, não o do telemóvel: tema escuro, letras claras; tema claro, letras escuras.

## 18/11/2026 (app nativa: volta o ícone antigo)

- A app nativa passa a usar o ícone antigo da FinApp (anel de três arcos laranja, azul e verde com uma folha ao centro, sobre fundo azul-escuro). A variante Dev tem o mesmo ícone com a faixa âmbar em baixo, agora um pouco mais baixa para não tapar o anel. A parte nativa foi regenerada; para ver o ícone novo no iPhone é preciso reinstalar a app.

## 18/11/2026 (app nativa: barra de abas com mais corpo)

- A barra de abas ficava «seca»: ganhou uma sombra mais firme em duas camadas, uma linha fina por fora e um brilho de vidro no topo; o «+» fica pousado, com sombra na cor de destaque escolhida, e a pílula da aba ativa tem um contorno fino. Fundo, margem e altura iguais. Só se vê bem no iPhone.

## 18/11/2026 (app nativa: a aba Planeamento passa a chamar-se Planear)

- O nome curto «Planear» substitui «Planeamento» na barra de abas, no menu Mais, no título do ecrã e no leitor de ecrã, e já cabe sem encolher. Só mudou o texto; as rotas e os dados são os mesmos.

## 18/11/2026 (app nativa: «Planeamento» cabe na barra de abas e letra secundária 14)

- O nome de cada aba passou a usar quase toda a largura da aba (a pílula da aba ativa ficou igual, só o fundo), para «Planeamento» deixar de ser cortado. Num iPhone de 393 pt o nome ainda encolhe um pouco (cerca de 9 pt); em ecrãs largos fica perto do tamanho normal.
- A letra secundária voltou a 14 (antes 15); texto principal 17 e notas 13 ficam como estavam. Decisão V11 atualizada.

## 18/11/2026 (app nativa: parcela em débito direto já cobrada aparece em Despesas)

- Uma compra parcelada no cartão com débito direto, cujo dia já chegou, passa a aparecer em Despesas (aba Correntes) como linha, com a data da cobrança, o nome com (1/3) e a indicação Débito direto.
- É só uma linha para ver: tocar não abre editar nem apagar, porque ainda não há despesa gravada. Nada se grava e o Total do mês não muda (já a contava).
- Quando o mês é pago à mão ou pela fatura, a despesa real já aparece e a linha de leitura desaparece, para não ficar repetida.

---

## 16/11/2026 (app nativa: a data do registo em caixa)

- Na folha de registo, Hoje, Ontem e Escolher data deixam de ser uma cápsula redonda e passam a uma caixa de cantos pequenos, igual à de Descrição, Categoria e Cartão. O bloco da Data com a Categoria e o Cartão fica com um só desenho.
- Os outros seletores (Mês e Semana, etc.) não mudam.

## 16/11/2026 (app nativa: ícones das linhas com a cor da categoria)

- Nas listas de movimentos (Início, Despesas, Receitas, Análise), o quadrado do ícone passa a ter um fundo suave com a cor da categoria e o ícone na cor da categoria. Sem categoria, fica o cinzento de antes.
- Para o ícone se ver bem, as cores muito claras (amarelo, cinzento claro) escurecem um pouco no tema claro; as outras ficam como estão.

## 16/11/2026 (app nativa: cartões de destaque na cor escolhida)

- Os cartões de destaque (Resultado do mês, Taxa de poupança, resumos) passam a nascer da cor de destaque que escolheu em Definições: a mesma cor, um pouco mais escura no fim. Sem escolha, ficam em terracota como antes.
- O texto branco por cima mantém sempre leitura boa (pelo menos 4,5 para 1): se a cor escolhida for muito clara (amarelo), o cartão sai mais escuro.
- Só na app nativa; a web não muda.

## 16/11/2026 (app nativa: botão Concluir no teclado numérico)

- No iPhone, sempre que abre o teclado de números (valor, litros, dias, parcelas) aparece por cima dele uma barra fina só com «Concluir», à direita. Tocar fecha o teclado. Fica na peça comum dos campos, por isso vale para todas as folhas.
- No Android não se desenha nada: o teclado numérico de lá já traz a tecla de concluir.
- Tocar no espaço vazio para fechar o teclado continua a funcionar.

## 16/11/2026 (app nativa: letra maior, à medida do iPhone)

- A letra da app nativa ficou maior: texto principal 17 (antes 15), secundário 15 (antes 14), notas 13 (antes 12), títulos de secção 19 (antes 17) e destaques 22 (antes 20). O texto pequeno da barra de abas e dos números dentro de selos e anéis ficou em 11, porque esses têm tamanho fixo. A letra grande do sistema continua a funcionar.
- O mês no cabeçalho encolhe um pouco em vez de ser cortado se não couber.
- Para desfazer: `git revert <hash deste commit>` (está no `git log`, mensagem «movel: letra maior»).

## 16/11/2026 (app nativa: a lista sobe em Despesas, Receitas e Cartões)

- Em Despesas e Receitas, Mês/Semana e o botão da ordem passam para a mesma linha do título da lista; as setas das semanas só aparecem por baixo quando se escolhe Semana. No quadro de resumo ficam à vista só o número grande e uma linha «Ver detalhe»: ao tocar aparecem as mesmas três linhas, com os mesmos valores (toque outra vez para esconder). Nada foi removido. A lista começa cerca de 160 pontos mais acima.
- Em Cartões, deixou de aparecer o título «Transações» por cima do aviso de que não há transações (a aba já o diz).
- Veículo, TVDE, Calendário e Planeamento ficam como estavam.

---

## 16/11/2026 (app nativa: fundo em mesh)

- O fundo das abas e da Caixa de saída deixa de ser uma cor lisa: leva as mesmas manchas quentes suaves da web (terracota e âmbar claro, castanho quente no escuro), paradas, só desenhadas uma vez. Os cartões e a barra de vidro passam a deixar ver essa cor. O texto continua com contraste acima de 4,5 em claro e escuro. Com «Reduzir transparência» o fundo fica liso. Os cartões continuam sem desfoque.

## 16/11/2026 (app nativa: o segmentado desliza)

- Em Correntes/Fixas, Orçamento/Metas/Calendário, 3/6/12 meses e afins, o fundo claro da opção escolhida passa a deslizar de uma opção para a outra, com o mesmo movimento da bolha da barra de abas, em vez de saltar. Com «Reduzir movimento» ligado salta como antes. As pílulas soltas (Mês e Semana) ficam como estavam.

## 16/11/2026 (app nativa: barras e anéis crescem ao entrar)

- As barras de orçamento, de metas, de «Onde foi o dinheiro» e do resultado do mês, e os anéis das parcelas e da taxa de poupança, passam a crescer de zero até ao valor em meio segundo, a desacelerar, como na versão web. Voltam a crescer só quando o valor muda. Com «Reduzir movimento» ligado aparecem já no valor final.

## 16/11/2026 (app nativa: resposta ao toque igual em toda a app)

- Todo o sítio tocável passa a reagir ao dedo, com uma passagem suave de 150 ms em vez de um salto. Antes, a barra de abas, o «+», as setas e os meses do seletor, as opções de Correntes/Fixas e afins, os números dos quadros e as linhas com menu não mostravam nada ao tocar.
- Só há duas respostas: botões, ícones e pílulas encolhem um pouco; linhas de lista ganham um fundo suave. Quem tem o movimento reduzido ligado vê só um escurecimento ligeiro, sem encolher.
- As três respostas antigas (encolher, ficar a 60 % e mudar de fundo) foram unificadas nestas duas. Nada mudou de tamanho nem de função.

## 16/11/2026 (app nativa: lote de acertos de interface e movimento)

- O mês no cabeçalho tem agora uma largura fixa: ao tocar nas setas, a pílula já não muda de tamanho nem foge do dedo.
- O vidro do cabeçalho passa a aparecer e a desaparecer com um desvanecer curto (150 ms), em vez de ligar de repente ao rolar.
- Ao abrir a app, em vez de uma rodinha num ecrã vazio vê-se o esqueleto do Início, e o conteúdo entra com um desvanecer.
- Em Despesas e Receitas, enquanto os dados não chegam, o quadro de resumo mostra formas cinzentas em vez de «€ 0,00» (que se lia como «não gastei nada»).
- O «nada aqui» de Transações e de Cartões passa a estar dentro do mesmo quadro de vidro que o das listas.
- No Planeamento, sem total definido, o quadro mostra só a frase e o botão «Definir total», sem «Restam», «% usado» e «Valor/dia» a traços.

## 16/11/2026 (app nativa: vidro do cabeçalho certo ao voltar da Caixa de saída)

- Ao voltar da Caixa de saída para as Definições, o cabeçalho ficava com vidro mesmo no topo da página. Causa: o estado «já rolou» era um só para todos os ecrãs e ninguém o repunha ao voltar.
- Agora cada página guarda a sua própria rolagem e, ao ganhar o foco, devolve ao cabeçalho o estado certo; fora de foco não escreve. Abrir a Caixa a partir de uma página rolada também já não deixa vidro no topo dela.
- Por ver no iPhone: o vidro ao ir e voltar da Caixa, com as Definições roladas e no topo.

## 16/11/2026 (app nativa: Caixa de saída passa a ecrã por cima das abas)

- A Caixa de saída deixou de ser uma aba escondida: abre por cima das abas, a deslizar da direita, e volta com o gesto da borda do ecrã ou com «Voltar». A barra de abas fica por baixo e não se vê enquanto está aberta.
- Aberta a frio por um link, o «Voltar» leva às Definições. Por dentro, as abas passaram para a pasta `app/(conta)/(abas)/` (o endereço não mudou).
- Por ver no iPhone: a animação, o gesto da borda e o vidro do cabeçalho ao rolar.

## 16/11/2026 (app nativa: barra de abas com mais folga junto ao +)

- A pílula da aba ativa ficou mais estreita, com folga clara até ao botão «+».
- A barra ficou cerca de 3 % mais estreita e cerca de 5 % mais alta (56 para 59).

## 16/11/2026 (app nativa: barra de abas com nomes e páginas sem título)

- Cada aba da barra mostra o nome por baixo do ícone, e a aba ativa é uma pílula que ocupa a largura da aba.
- A aba Mais mostra o ícone e o nome da página aberta que vem do menu (Cartões, Planeamento, Definições...); a Caixa de saída conta como Definições e Importar como Cartões. Tocar continua a abrir o menu. Se o módulo Veículo ou TVDE for desligado, volta a Mais.
- As páginas deixaram de ter o título grande por cima (a barra já diz onde se está; o leitor de ecrã continua a ouvi-lo). Ficam com título a Caixa de saída e o Importar extrato.
- O fundo da barra ficou quase sólido, para os nomes se lerem sempre.
- O seletor de mês do cabeçalho deixou de transbordar: a pílula tem 36 de altura e a zona de toque continua a chegar a 44.

---

## 16/11/2026 (app nativa: folha de registo em dois blocos e correção da seta)

- Erro corrigido: a seta de voltar ao menu já não aparece enquanto o registo grava nem no ecrã «Guardado no telemóvel» (antes perguntava «Descartar alterações?» sem haver nada a descartar). Para quem usa leitor de ecrã, a seta chama-se «Voltar ao menu».
- A folha ficou em dois blocos com mais espaço entre eles: em cima o valor e a descrição; em baixo, num cartão com linhas finas, a data e a categoria/cartão. Com letra muito grande do iPhone, Categoria e Cartão passam a ficar um por baixo do outro.
- «Reembolso» e «Parcelar» são agora duas pílulas sempre no mesmo sítio. A ativa fica realçada; a que não se pode usar naquele momento fica esbatida em vez de desaparecer. Saiu o X em terracota. Ao marcar reembolso, o cartão escolhido é limpo (como antes) e uma frase curta avisa: «Um reembolso não usa cartão.»
- As regras de quando se pode parcelar e o que se grava não mudaram.

---

## 16/11/2026 (app nativa: folha Nova despesa redesenhada e volta ao menu do «+»)

- Categoria e Cartão passaram a ficar lado a lado, cada um com metade da largura (nomes compridos ficam cortados com reticências). Sem cartões, a Categoria ocupa a linha toda.
- Saiu o botão Gasto/Reembolso. A despesa é sempre um gasto; quem quiser toca em «Marcar como reembolso», por baixo dos campos. O título muda para «Novo reembolso» e «Desfazer reembolso» volta atrás. Ao editar um reembolso, a folha já abre nesse modo.
- Saiu também o botão À vista/Parcelada. O padrão é à vista; «Parcelar» mostra os campos das parcelas e «Pagar à vista» volta atrás. As regras de quando se pode parcelar não mudaram.
- Quando a folha abre pelo menu do «+», aparece no cabeçalho uma seta discreta para voltar a esse menu. Se já houver algo escrito ou escolhido, pergunta «Descartar alterações?» antes. Na edição e no link do registo não há seta. Deslizar para baixo continua a fechar tudo.
- Receita e Veículo usam a mesma folha e mantêm o que tinham, com o Cartão ao lado da Fonte na receita.

---

## 16/11/2026 (app nativa: folha Nova despesa mais compacta)

- Os seletores (Categoria, Cartão e outros) esticavam e deixavam espaços vazios grandes entre os campos, que mudavam quando o teclado subia. Agora têm a altura do que mostram e o espaço entre campos é menor.
- Ficou por fazer o botão Concluir no teclado numérico (auditoria N2): mexe em 20 folhas.

## 12/11/2026 (app nativa: notas da revisão do polimento)

- Só testes e notas, nada muda no ecrã: o teste do design da app nativa passou a apanhar também uma cor escrita por nome (por exemplo «red») e um tamanho de letra com o valor na linha seguinte ou abreviado; ganharam teste a letra grande nos gráficos da Análise, na lista de lançamentos (título e total do dia), no Orçamento e nas Metas; as notas dizem agora que o defeito do modo discreto nas Fixas não se reproduziu e a pergunta 76 inclui o que ficou de fora.

## 12/11/2026 (app nativa: notas da revisão da loja)

- A declaração de privacidade da app nativa ficou mais completa: além dos seis tipos de dados, passa a declarar «outros dados de diagnóstico» (o registo de erros técnicos que fica na conta) e as razões pelas quais a app lê o espaço livre do disco e a data dos ficheiros que escolhe. Os testes passam a vigiar tudo isto. Só chega ao projeto do iPhone no próximo `prebuild`; nada foi publicado.
- A política de privacidade, a ficha da loja e a nota para a revisão dizem agora o que o registo de erros realmente guarda (mensagem, rasto técnico, ecrã e hora, ligado à conta) e deixaram de prometer que não leva nome nem e-mail, porque nada o garante.
- Textos da loja em português de Portugal: «Os seus dados, só seus», «compras a prestações», «pôr de lado» e «Só o próprio utilizador». Os limites (subtítulo 25 de 30, palavras-chave 92 de 100) continuam respeitados.
- A regra contra `console.log` no código da app passou a ser vigiada também pelo verificador de código (`npm run lint` da app nativa), que apanha as formas disfarçadas que o teste antigo deixava passar. O teste antigo ficou como segunda rede, já sem esses buracos.
- Nas notas para ti: a pergunta 68 (conta de demonstração) diz agora porque é necessária (uma app só com login pode ser recusada pela revisão), e a conferência da rede local no arquivo da P14 ficou com o comando exato.

---

## 12/11/2026 (app nativa: polimento com letra muito grande, 2.ª parte)

- Com a letra do iPhone no máximo, vários ecrãs ainda cortavam coisas: títulos como «Abastecimentos» partiam-se a meio, as despesas fixas do veículo ficavam sem espaço para o nome por causa do selo «Pago», as listas de receitas e despesas partiam a descrição letra a letra, o total do mês saía do cartão, o Orçamento tapava o gasto com a bolinha da categoria e a Análise cortava nomes e setas de variação. Agora, a partir de uma certa letra, o valor ou o selo passa para baixo do nome (como já acontecia nos Cartões e nas Definições) e os títulos têm um teto de crescimento. Com letra normal nada mudou. Visto no simulador do iPhone 17 e do iPhone SE; as folhas e algumas abas não se viram (só se alcançam com toques) e ficam para o iPhone.
- O «Tudo enviado» da Caixa de saída continua a aparecer quando só ficaram dados que não se conseguiram ler, mas agora diz que se podem exportar.
- O defeito antigo de ligar o modo discreto com as despesas fixas do veículo abertas não se conseguiu repetir (testado em letra normal, no máximo e no SE); ficou um teste a vigiar. Dois testes novos protegem a nativa: um recusa cores e tamanhos de letra fora do tema, outro exige nome acessível em todos os campos de texto e interruptores.
- Nada foi escrito na conta de teste, a web não mudou e não houve dependências novas. Perguntas novas para ti: 73 a 77.

---

## 12/11/2026 (app nativa: preparação da loja e passagem de segurança)

- Feito sem conta paga da Apple e sem publicar nada. A app nativa passa a declarar à Apple, na sua configuração, que só usa a criptografia normal do sistema e que dados guarda (e-mail, nome, identificador da conta, informação financeira, foto de perfil e o que o utilizador escreve), todos ligados à conta, só para a app funcionar e sem rastreio. Há um teste que falha se isto for tirado. A configuração só chega ao projeto do iPhone no próximo `prebuild`.
- Novo teste que falha se alguém deixar um `console.log` no código da app (os avisos e erros continuam permitidos).
- Auditoria das dependências, só relatório: os 4 avisos altos vêm de uma peça do Firebase (`grpc-js`) que a app não usa; os outros são ferramentas de teste e compilação. Nada foi atualizado.
- Conferido sem compilar: as permissões de rede local do modo de desenvolvimento não vão na versão de produção (uma fase da compilação tira-as; visto numa compilação Release já existente).
- Documentado o que fica guardado no telemóvel (não está cifrado para além da proteção do iOS) e duas notas sobre as regras da base de dados (só o dono lê e escreve; o contador diário da IA pode ser reposto pelo próprio dono).
- Rascunhos novos em `docs/loja/`: política de privacidade, ficha da loja, nota para a revisão e guião das capturas (nada publicado, sem endereços nem contactos reais). A lista da loja foi passada para a app nativa.
- Perguntas 64 a 72 acrescentadas à lista do Gabriel.

## 12/11/2026 (app nativa: duas notas da revisão da P12a)

- A limpeza do texto dos pagamentos do Apple Pay (acentos e caracteres invisíveis) deixou de usar uma forma que o telemóvel podia tratar de maneira diferente do que os testes provam. O resultado é o mesmo.
- Dois testes novos: cartão com o nome repetido vai para «A rever», e um pedido com nomes esquisitos (`__proto__`, barras, cardinais) grava o comerciante só como texto.

## 12/11/2026 (app nativa: três notas da revisão da P13a)

- A linha da lista de Cartões tinha o mesmo desenho escrito duas vezes (uma para letra normal e outra para letra muito grande). Ficou uma só, que muda de posição conforme a letra. O aspeto é o mesmo e há testes para os dois casos.
- O limite de crescimento da letra no título das páginas, no «Voltar» e no mês do cabeçalho ganhou testes: se alguém tirar o limite, os testes falham.
- Os botões «Hoje», «Ontem» e «Escolher data» ficam com a largura do próprio texto, em vez de uma proporção fixa. Medido no iPhone SE (simulador) com a letra normal e com duas letras maiores: nada se corta; com a letra de acessibilidade ficam em coluna, como antes.
- O simulador do iPhone 17 tinha um build de prova com uma ponte temporária (já sem efeito). Foi trocado por um build limpo e confirmado que o código e o build não têm nenhum resto dela. Nada foi instalado em iPhone real.

## 12/11/2026 (app nativa: fase P12a, a lógica do registo pelo Apple Pay)

- Preparada a parte de números do registo automático de um pagamento do Apple Pay: ler o valor («12,50 €», «€12.50», «1 234,56»), recusar zero, negativos, lixo e valores noutra moeda, e montar a despesa no cartão e na fatura certos. Ainda não há atalho nem Wallet: a intenção em Swift é a fase seguinte.
- Contra duplicados: a mesma compra repetida no mesmo minuto conta uma vez (mesmo que a automação corra duas vezes ou a app feche a meio), e um pagamento que parece repetido não se perde, fica numa lista «A rever». Quando o cartão não se conhece ou o pedido não se entende, também fica para rever.
- A despesa fica igual a qualquer outra, sem marca de Apple Pay; a categoria é a que o Gabriel escolher (por agora «Outros»).
- Nada foi instalado no iPhone (só código e testes).

## 12/11/2026 (app nativa: fase P11a, o resumo do widget)

- Preparada a conta que o widget do ecrã principal vai mostrar: o saldo, as receitas e as despesas do mês e as até 3 contas por pagar mais atrasadas. Usa as mesmas contas do Início e do sino, por isso nunca diz outra coisa. Ainda não há widget: isto é só a parte de números; o desenho (SwiftUI) é a fase seguinte.
- No Modo discreto o resumo não leva valor nenhum (nem dias de atraso), só os nomes das contas, porque o ecrã bloqueado mostra widgets.
- Nada foi instalado no iPhone (só código e testes).

## 12/11/2026 (app nativa: fase P13a, acessibilidade e ecrãs pequenos)

- Para quem usa o leitor de ecrã (VoiceOver), as cores e os ícones das grelhas passam a ter nome em português («terracota», «mealheiro») em vez do código da cor e do nome em inglês. A web fica igual por agora.
- Com a letra do iPhone no tamanho máximo, a app nativa já não parte as palavras a meio nem tapa botões: o mês do cabeçalho deixou de cobrir o perfil e o sino, os títulos das páginas («Despesas», «Definições») cabem, o nome e o valor dos cartões e das linhas das Definições ficam um por baixo do outro, as pílulas e a escolha de data do Registo rápido ficam em coluna com o texto inteiro, e o número «0,00» do Registo rápido já não se parte em linhas no iPhone SE. Os números dentro de círculos (anel das parcelas, taxa de poupança, selo do sino) já não crescem com a letra. No iPhone SE com letra normal, «Escolher data» cortava-se em «Escolher…»: o botão ganhou mais largura (ajuste feito depois da última captura; falta vê-lo no simulador).
- Um teste automático novo olha para todo o código dos ecrãs e falha se um toque ficar sem papel ou sem nome para o leitor de ecrã (encontrou uma linha da lista «Despesas por categoria» que parecia tocável e não era; passou a ser só leitura).
- Provado no simulador (iPhone 17 e iPhone SE). O que só se sente com o dedo e a voz fica na lista do iPhone.

---

## 12/11/2026 (app nativa: fase P10, gestos e movimento)

- A app nativa vibra de leve, em poucos momentos: ao mudar uma opção (abas de Despesas, Mês e Semana), ao mudar de mês e ao ligar ou desligar um interruptor; uma vibração de sucesso quando um registo é guardado; e uma de aviso quando o servidor recusa um registo. Não vibra ao navegar, a rolar, ao escrever nem nos botões. Não há interruptor na app: o iPhone já deixa desligar em «Sons e vibração».
- Trocar de aba deixou de ter o desvanecimento: é instantâneo, só o círculo da barra desliza.
- O pulso do esqueleto de carregamento passou a usar um tempo do tema em vez de um número solto. Nada mais mudou na aparência.
- Decidido (pergunta 60, reverte-se se não gostares): sem «puxar para atualizar» (os dados chegam sozinhos) e sem deslizar nas linhas (seria funcionalidade nova). As folhas já fechavam ao arrastar.
- Dependência nova: `expo-haptics` 58.0.8 (já estava na lista aprovada). A web não mudou.

---

## 12/11/2026 (app nativa: passo 0 da P10, apagar a conta fecha as gravações)

- Depois de confirmada a senha para apagar a conta, a app deixa de gravar qualquer registo novo naquela conta até a app reabrir (antes havia uma janela, até 15 segundos sem resposta do servidor, em que um registo novo podia recriar parte dos dados já apagados). Se apagar os dados falhar, a app volta a gravar; se só o login falhar, não, e repetir conclui.
- O alerta de apagar a conta conta agora também os registos recusados pelo servidor («Há 3 registos por enviar ou recusados neste telemóvel, que também se perdem»). Na web, o único efeito é este bloqueio, durante o apagar.

---

## 12/11/2026 (app nativa: fase P9i, Apagar a conta)

- Na «Minha conta» da app nativa há agora, no fim, o botão vermelho «Apagar a conta». Abre uma folha que explica que apaga a conta e todos os dados, sem volta, e manda exportar o backup antes se se quiser ficar com uma cópia; pede a senha (a senha é a confirmação) e um alerta a vermelho confirma. Se houver registos por enviar neste telemóvel, o alerta diz quantos e que também se perdem.
- O apagar tem uma ordem fixa: confirmar a senha, descartar o que estava por enviar, apagar os dados e, por fim, o login. Antes, o que estava por enviar só se descartava depois de apagar os dados, e nesse intervalo um reenvio podia recriar parte da conta. **Na web a ordem também mudou** (é o mesmo código), sem mais nada diferente.
- Se o servidor não responder em 15 segundos, a app diz-o e a pessoa repete mais tarde (é seguro). Se os dados forem apagados e o login não, a frase de sempre explica e repetir conclui. Nada disto é registado nos erros da conta, e a senha nunca aparece em avisos nem em registos.
- **Nenhuma conta foi apagada, criada ou tocada** para esta fase. A prova é só por testes com o login e a base de dados simulados (14 de ponta a ponta, 17 da lógica, 10 do ecrã), mais seis mutações que os fazem falhar. Apagar uma conta descartável a sério, para ver o login e os dados desaparecerem no servidor, fica contigo, quando quiseres.
- Para os testes, o jest da app nativa ganhou um pequeno plugin que troca `import()` por `require` (o Node não deixa correr o `import()` do código partilhado de apagar a conta dentro do jest). Nenhuma biblioteca nova.
- Com isto a fase P9 (Definições e conta) está completa.

---

## 12/11/2026 (correções da revisão da P9h)

- Depois de restaurar um backup ou repor os dados de antes, a importação de extrato recomeça: as linhas já analisadas (que tinham as duplicatas e as contas da conta anterior) saem, o texto colado fica e basta tocar em «Analisar» outra vez. Antes, confirmar esse rascunho podia importar lançamentos a dobrar ou com contas que já não existem.
- **Na web (a app congelada) corrigi o mesmo defeito, e um pior:** importar um extrato e restaurar um backup nos 2 minutos seguintes deixava o «Desfazer» da importação ativo, e desfazer gravava os dados de antes da importação da conta antiga por cima da conta restaurada. Agora, restaurar recomeça o «Desfazer» e limpa a revisão. Nenhuma funcionalidade mudou; é só uma linha de proteção dos dados, com teste.
- A pergunta de restaurar e a de repor, na nativa, avisam quando há registos recusados de antes na Caixa de saída («Há 3 registos recusados na Caixa de saída, de antes: descarte-os depois de restaurar»), porque «Tentar de novo» gravá-los-ia por cima da conta restaurada. Pergunta 59 para o Gabriel: bloquear esse botão.
- Mais um teste das Contas e cartões: depois de um dia recusado («40»), fechar a folha não volta a enviar o texto.

---

## 12/11/2026 (app nativa: fase P9h, Backup)

- Em Definições › Dados da app nativa há agora «Backup», antes da Caixa de saída. «Exportar dados» guarda todos os dados da conta num ficheiro e abre a folha de partilha do telemóvel (para Arquivos, e-mail, etc.); o ficheiro temporário apaga-se logo a seguir. «Escolher ficheiro» abre um backup, mostra um resumo (data, lançamentos, contas, categorias) e só depois deixa restaurar.
- Restaurar substitui a conta inteira, por isso tem várias defesas: o ficheiro é verificado por inteiro antes de qualquer pergunta; só funciona com rede e sem registos por enviar; guarda uma cópia de segurança dos dados atuais ANTES de substituir (se essa cópia falhar, nada muda); pede duas confirmações (o resumo e um alerta a vermelho). Depois de restaurar, o «Desfazer» recomeça do zero, para não desfazer metade da restauração. Ficheiros com mais de 20 MB são recusados sem os ler.
- Novo, só na nativa: «Repor os dados de antes» devolve a conta ao que havia antes da última restauração (a cópia de segurança é uma só). Pergunta 58 para o Gabriel: pôr o mesmo botão na web.
- Para a exportação ao servidor sem ligação, a app espera no máximo 15 segundos e diz «Sem resposta do servidor» (sem rede o pedido ficava à espera para sempre).
- A web só mudou numa coisa: o texto do resumo do backup passou para um sítio comum, igual. Uma biblioteca nova: `expo-sharing`, sem permissões novas.
- Provado em testes (45 só do backup, a restauração sem rede de ponta a ponta, sete mutações que os fazem falhar) e no simulador com a conta de teste: o ficheiro exportado igual aos dados do servidor, restaurar e repor uma categoria de teste, ficheiros de 21 MB e vazio recusados, sem rede nada muda, e a conta igual byte a byte no fim. Visto em escuro, claro e letra grande. Por provar com toques; não instalada no iPhone (conta gratuita, limite de 3 apps), instalada no simulador.

## 12/11/2026 (correções da revisão da P9f)

- Nas contas e cartões da app nativa: escrever «05» no dia da fatura quando o 5 já está guardado já não pede rede nem diz «sem rede» (é o mesmo dia). Quando se escreve um dia e o pedido ainda está a correr, o que se escreveu a seguir já não é apagado. Fechar a folha com o teclado aberto grava o dia escrito, em vez de o perder em silêncio.
- Na «Minha conta», só o botão que está a trabalhar mostra «A processar…»: ao apagar a foto, «Escolher foto» só fica desligado.
- Mais testes: os dois campos dos dias seguidos, as ações de contas sem sessão e com a conta por carregar, e reabrir «Registar método» recomeça em crédito.

## 12/11/2026 (app nativa: fase P9f, Contas e cartões)

- Em Definições › Registo da app nativa há agora «Contas e cartões», com o número de contas ativas. Abre uma lista onde se regista uma conta ou um cartão (crédito ou débito), se junta outro método à mesma instituição (o cartão de crédito ao lado da conta de débito do mesmo banco), se renomeia, se apaga e, nos cartões de crédito, se acertam os dias de fecho e de vencimento da fatura.
- Tudo isto só funciona com rede e uma ação de cada vez: nas contas ainda por migrar, qualquer uma destas ações grava a lista inteira, e um pedido guardado no telemóvel que saísse horas depois podia pisar um cartão criado entretanto noutro aparelho. Sem rede, a app diz-o e não grava nada.
- Apagar pergunta antes e agora diz o que a web ainda não diz: os pagamentos de fatura, o saldo inicial e a fatura manual dessa conta também são apagados (os lançamentos ficam). Os dias da fatura gravam quando se sai do campo e só valem de 1 a 31; fora disso a app avisa (a web apaga o dia sem dizer nada). A web não mudou; as duas diferenças ficaram nas perguntas 56 e 57.
- Corrigido à parte, na «Minha conta»: tocar em «Apagar foto» enquanto uma foto nova ainda estava a ser reduzida deixava a foto nova gravar a seguir e anular o apagar. Agora, enquanto uma das duas corre, a outra fica desligada.
- Provado em testes (12 pacotes escritos à mão e iguais aos que o código da web gera, em contas por migrar e já migradas; sem rede de ponta a ponta; quatro mutações que os fazem falhar) e no simulador com a conta de teste, passo a passo no servidor, com os 7 apagados no fim e a conta igual byte a byte. A conta de teste já estava migrada, por isso o caso «por migrar» só está provado nos testes. Visto em escuro, claro e letra grande. Por provar com toques; não instalada no iPhone (conta gratuita, limite de 3 apps), instalada no simulador.

## 12/11/2026 (app nativa: fase P9g, Minha conta: nome, foto e senha)

- Na app nativa, o botão do perfil abre agora uma «Minha conta» completa: escolher, trocar e apagar a foto, mudar o nome (opcional), ver o e-mail, trocar a senha e sair. A foto vem da galeria do telemóvel, é cortada em quadrado e reduzida para caber (o mesmo tamanho e as mesmas qualidades da web). A app só pede acesso às fotos, nunca à câmara nem ao microfone.
- Escolher uma foto precisa de rede (a foto é grande e não deve ficar à espera dias); mudar o nome e apagar a foto funcionam sem rede e seguem quando ela voltar. A troca de senha pede a senha atual, não passa pela fila nem fica registada em lado nenhum.
- Corrigido antes, à parte: com letra grande, as iniciais dentro dos círculos das categorias e do avatar já não crescem e cortam (o círculo é fixo).
- Duas bibliotecas novas (já aprovadas no plano): `expo-image-picker` e `expo-image-manipulator`. A web não mudou (só uma lista de qualidades passou a poder ser usada pela app nativa). «Outros» ficou decidido: fica como está.
- Provado em testes (nome, foto e senha, os casos sem rede e sete mutações que os fazem falhar) e no simulador com a conta de teste: o nome gravou limpo e cortado a 40, uma foto de 4000×3000 ficou com 40 371 caracteres, sem rede a foto recusou e a galeria nem abriu, a troca de senha para uma temporária e de volta à original correu bem. Visto em claro, escuro e letra grande. A conta de teste ficou igual byte a byte. Por provar com toques; não instalada no iPhone (conta gratuita, limite de 3 apps), instalada no simulador.

## 12/11/2026 (app nativa: fase P9e, categorias de despesa e fontes de receita)

- Em Definições › Registo da app nativa há agora «Categorias de despesa» e «Fontes de receita», cada uma com o número de itens ativos. Abrem uma lista onde se cria um item novo, se muda o ícone e a cor, se renomeia e se apaga, tudo pelo menu de cada linha.
- Renomear muda o nome em todo o lado de uma vez: na lista, no ícone, na cor, no orçamento e em todos os lançamentos que usam o nome (despesas, fixas, parcelas, despesas e fixas do veículo, receitas). Criar, apagar e renomear só funcionam com rede, porque a lista grava-se inteira e dois aparelhos sem rede podiam pisar-se. Sem rede a app diz-o e não grava nada.
- Diferenças para a web, de propósito: a nativa não deixa criar nomes com . # $ [ ] ou barra (estragavam o orçamento, o ícone e a cor) nem apagar o último item (a lista ficaria vazia e as padrão voltavam sozinhas). A web não mudou.
- As fontes de receita podem escolher o verde; as categorias de despesa continuam sem ele. É a única mudança em código partilhado com a web (um parâmetro novo, com a grelha por omissão igual à de antes, e testes novos).
- Provado em testes (a conta fictícia com todas as peças, o pacote de renomear escrito à mão e igual ao que o código da web gera, as recusas, o sem resposta, e três mutações que os fazem falhar) e no simulador com a conta de teste: criar, renomear (conferido no servidor, com o orçamento e os lançamentos), sem rede e apagar; a conta ficou igual byte a byte no fim. Visto em claro, escuro e letra grande. Por provar com toques; não instalada no iPhone (conta gratuita, limite de 3 apps).

## 12/11/2026 (correções da revisão da P9d)

- Ao exportar a Caixa de saída na app nativa, o e-mail da conta passa a ser tirado do texto mesmo que esteja escrito com maiúsculas e minúsculas diferentes das da sessão (antes, «ana@exemplo.pt» num registo de uma conta «Ana@Exemplo.pt» saía por inteiro). O identificador da conta continua a distinguir maiúsculas. Os dois também são tirados quando estão escritos com códigos de caracteres dentro de uma cópia de segurança.
- Ficaram anotados em PENDENCIAS.md os limites que não se corrigiram: o texto exportado não tem tamanho máximo (no Android um texto de cerca de 1 MB pode falhar), exportar pode criar uma cópia de segurança ao ler uma caixa ilegível, e o texto deixa passar palavras como «token» se estiverem no que a pessoa escreveu.

## 12/11/2026 (app nativa: fase P9d, exportar a caixa de saída)

- Na Caixa de saída da app nativa há agora um botão «Exportar» (aparece quando há registos recusados pelo servidor ou cópias de segurança de dados que a app não conseguiu ler). Pergunta primeiro («O texto inclui os valores e descrições destes registos. Partilhe só com quem vai ajudar a recuperá-los.») e depois abre a folha de partilha do telemóvel com um texto legível. Fechar a folha sem enviar não faz nada nem avisa; se falhar, aparece «Não foi possível exportar.».
- O texto não leva o identificador da conta nem o e-mail (se aparecerem dentro de um registo, saem como {uid} e {email}), nem a fila por enviar, as definições, os erros ou qualquer chave de acesso. Exportar não apaga nem muda nada, e funciona sem rede.
- Provado em testes (o texto escrito à mão letra a letra, com uma cópia ilegível e o identificador metido num registo; o botão some se não há nada; a pergunta, o cancelamento e o erro; e com a caixa verdadeira sobre um disco simulado, que só se lêem as duas partes permitidas), com mutações que falharam como devia, e no simulador com a conta de teste: a folha de partilha abriu com o texto certo, sem rede, e a conta ficou igual.

## 12/11/2026 (correções da revisão da P9c)

- Na web, as cores do aplicativo deixam de poder deixar o ecrã em branco: se a base de dados tiver um número, uma lista ou um objeto no lugar de uma cor, a app ignora esse valor e usa a cor de origem, e as outras cores continuam a aplicar-se. Antes, um valor assim fazia a app web cair e voltar a cair ao recarregar. Só foi corrigido este caso; o resto da web ficou igual.
- Um teste da app nativa não apanhava a recusa de um tema que não é escuro nem claro (a cor usada reprovava o contraste de qualquer maneira). Agora usa uma cor que passa, e ficou provado que o teste falha quando se tira a verificação.
- Nota nas pendências: o arredondamento do texto de destaque no claro só pode diferir em 1/255 num canal, se o WebKit arredondar de outra forma; por conferir no iPhone.

## 12/11/2026 (app nativa: fase P9c, cores do aplicativo)

- As Definições da app nativa ganharam «Cores do aplicativo» (em Aparência, antes da cor do botão flutuante). Abre a folha «Editar cores», igual à da web: uma amostra (pílula, valor positivo e negativo, alerta e roxo), a nota «Vale para o tema escuro/claro», e as cinco cores (Destaque, Positivo, Negativo, Alerta e Roxo) cada uma com «personalizada» quando há escolha. Cada tema (claro e escuro) tem as suas cores. As cores que ficam ilegíveis sobre o fundo (contraste baixo) aparecem apagadas e não se podem escolher; «Cor automática» volta à de origem.
- O app inteiro passa a usar essas cores logo que se escolhem (o «+» da barra, os links, os valores positivos e negativos, os avisos, os botões secundários), sem esperar pelo servidor. O botão principal, a aba ativa e o cartão grande do Início não mudam, como na web. O desfoque da barra continuava a comparar o tema por identidade e deixaria de acertar com cores personalizadas: agora pergunta só se é claro ou escuro.
- O que vem da conta nunca rebenta a app: se uma cor estiver estragada («#12», um número, uma palavra), a app mostra a de origem. A cor guardada é sempre uma das da grelha com contraste mínimo 4,5; quando é escolhida, grava-se só essa cor, de forma segura mesmo sem rede (chega uma só vez), com um ponto de desfazer como na web.
- Provado em testes (22 casos de escrita e 25 de leitura com conta inventada e valores escritos à mão, iguais na web, na lógica e na app, mais o que o ecrã desenha em cada componente e os casos sem rede), com seis mutações que falharam como devia, os valores do claro conferidos contra o Chrome, e no simulador com a conta de teste: o «+», o «Ver todos» e o avatar mudaram de cor, o claro ficou igual, a conta com valores estragados mostrou o padrão (também com letra grande) e, sem rede, o tema mudou logo e os dois valores chegaram uma só vez. A conta de teste ficou igual byte a byte. Descoberta (não corrigida, fica por decidir): a versão web rebenta se uma cor guardada for um número ou uma lista; a nativa não.

## 12/11/2026 (app nativa: fase P9b, personalização)

- As Definições da app nativa ganharam a «Cor do botão flutuante» (Aparência), o «Número em destaque» (Personalização) e as «Notificações», e a folha do Veículo ganhou a «Cor do Veículo» e o «Ícone das despesas». Tudo grava na conta, com os textos da web; o ícone só se vê nesta folha por agora; a web já o mostra. Com o módulo Veículo desligado, a cor e o ícone ficam à vista e apagados (a web esconde-os).
- A cor escolhe-se numa grelha de 27 cores (a mesma da web, sem verde) com «Cor automática»; a cor ativa leva uma marca, e as cores que outra categoria já usa levam um pontinho (mas escolhem-se na mesma). O ícone escolhe-se numa grelha de 69, com «Sem ícone». O número em destaque é uma escolha por página (Receitas, Despesas, Planeamento, Metas e Veículo), e as notificações são quatro interruptores (parcelas, fixas, faturas e orçamento) que só filtram o sino: não há avisos no ecrã bloqueado nem permissão nenhuma a pedir.
- Cada mudança grava só o que mudou (a cor, o ícone, a lista de notificações ou o mapa dos destaques), sempre a partir do que a conta tem naquele instante, nunca de uma cópia antiga do ecrã. Sem rede, dois toques seguidos acabam com os dois efeitos e chegam uma só vez quando a rede volta. Cor e ícone deixam ponto de desfazer, como na web; notificações e destaque não. Valores que os seletores nunca oferecem (uma cor fora da grelha, um ícone inventado, uma página que não existe) são recusados.
- Teste novo que garante que cada ecrã nativo usa os mesmos nomes de números que a lista de Definições (senão o destaque escolhido nunca apareceria). Também se corrigiu, da revisão da P9a, o teste que não apanhava um interruptor a ler o valor do ecrã (agora apanha), o valor das linhas de Definições que se cortava com letra grande (agora parte-se em duas linhas) e dois comentários.
- Provado em testes (37 casos com conta inventada e pacotes escritos à mão, iguais na lógica, na web e na app, mais os casos sem rede e três mutações que falharam como devia) e no simulador com a conta de teste, por uma ponte que chama as funções do ecrã: a cor do Veículo passou a roxo no menu Novo lançamento, o destaque das Despesas mudou no ecrã, desligar «Faturas» tirou a pendência do sino, e dois toques sem rede chegaram uma só vez cada ao reabrir. Vistas em claro, em escuro e com letra grande; dois defeitos vistos no simulador foram corrigidos (botão da paleta descentrado e grelha de ícones com 6 colunas). A conta de teste ficou igual ao início. Fica por decidir (pergunta 50) que desligar as quatro notificações não se guarda, na web e na app.

## 12/11/2026 (app nativa: fase P9a, definições gerais)

- As Definições da app nativa passaram a ter, sem nenhuma linha «Em breve», quatro grupos: Geral (Módulo TVDE, Modo discreto e Veículo, que abre uma folha com o Módulo Veículo e o tipo de veículo), Aparência (Tema: Sistema, Escuro ou Claro), Registo (Moeda da conta e Início da semana) e Dados (a Caixa de saída). Ligar ou desligar o TVDE e o Veículo faz as abas aparecerem e sumirem do «Mais». Cores, ícone do Veículo, categorias, contas, backup e conta ficam para as sub-fases seguintes.
- Cada mudança grava um só valor na conta (nunca a configuração inteira), com os mesmos avisos da web («Módulo TVDE ligado», «Moeda atualizada»...). Os interruptores ligam o contrário do que a conta tem naquele instante, não do que o ecrã mostrava. Valores fora da lista (uma moeda inventada, um dia 7) são recusados. Cada controlo faz um pedido de cada vez. O tema é só do telemóvel e não vai para a conta. Sem rede, cada mudança fica guardada e chega uma só vez quando a rede volta.
- Como na web, mudar uma definição não cria ponto de desfazer (o brief previa um; ficou igual à web e anotado em `PENDENCIAS.md`). Novos componentes: a linha de definição e o interruptor (o interruptor do próprio sistema, que serve iOS e Android, com alvo de 56). A folha do Veículo mostra o tipo desligado quando o módulo está desligado (a web esconde-o).
- Provado em testes (vinte e sete casos com conta inventada e pacotes e avisos escritos à mão, iguais na lógica, na web e na app, mais os casos sem rede e duas mutações que falharam como devia: gravar a configuração inteira e aceitar uma moeda inventada. A terceira, o interruptor que lê o valor do ecrã em vez da conta, passava sem ser vista; a revisão acrescentou o teste que a apanha) e no simulador com a conta de teste, por uma ponte que chama as funções do ecrã: módulos ligados e desligados (as abas somem e voltam), modo discreto, tema claro, escuro e sistema, moeda real e de volta a euro, início da semana domingo e segunda, tipo híbrido, valores inválidos recusados, e duas mudanças sem rede que chegaram uma só vez cada ao reabrir. Vistas em claro, em escuro e com letra grande, o que mostrou um defeito (a folha do Veículo cortava o tipo de veículo), já corrigido. A conta de teste ficou igual ao início. Os toques reais ficam por provar; a app ficou instalada no simulador, não no iPhone.
- Correções da P8f, da revisão: o bloqueio para montar o botão de Desfazer passa a ser o de um desfazer que toque nos lançamentos do TVDE (e não todas as receitas); uma linha repetida na folha da semana foi retirada; e anotou-se que o desfazer do lançamento também espera pela configuração.

## 12/11/2026 (app nativa: fase P8f, registar a receita da semana TVDE nas finanças)

- No menu de cada semana do TVDE passou a haver «Registar receita» (se a semana ainda não foi lançada) ou «Desfazer lançamento» (se já foi), entre Editar e Apagar, como na web. Registar pergunta «Registar € 191,20 como receita nas finanças?» com a semana e as datas; desfazer não pergunta. A receita e a marca de «lançada» gravam-se juntas, numa só escrita.
- Só se regista ou desfaz com rede. Sem rede a app diz-o e não grava nada: assim duas pessoas ou dois aparelhos nunca lançam a mesma semana duas vezes, nem um desfazer atrasado apaga um lançamento novo. Se o servidor demorar mais de 15 segundos, a app avisa e não deixa fazer outro pedido até haver resposta.
- Uma semana cuja receita arredonda a 0 ou menos não se regista («Esta semana não tem receita para registar.»). A web ainda a lança; fica para o Gabriel decidir se se alinha (pergunta 41).
- Editar uma semana já registada nas finanças não muda a receita registada, e a folha agora diz-o: «A receita já registada não muda: desfaça e registe de novo.».
- Na web quase nada mudou: o registo e o desfazer passaram a pedir a rede antes de gravar (na web não faz nada), e gravam do mesmo modo de sempre.
- Provado com conta inventada e valores escritos à mão, iguais na lógica, na web e na app (frações de cêntimo incluídas, e a receita 0, -0,5, -1,5 e -12,5), com os casos sem rede, e no simulador com a conta de teste (com rede e sem rede, em claro e em escuro). A conta de teste ficou igual ao início.

## 12/11/2026 (app nativa: correções da revisão da P8e)

- Apagar uma semana do TVDE com os dados ainda por carregar (ou com erro) deixou de dizer «Esta semana já não existe.»: diz que falta sincronizar, como o resto do ecrã.
- Na folha da semana, a nota «cargas do veículo por carregar» só aparece quando a recarga sugerida seria mesmo usada (semana nova ou sem recarga própria guardada); numa semana que já a tem guardada deixou de aparecer.
- Novo teste que prova que registar uma semana que já existe recusa e não grava nada (nenhum dos casos partilhados o cobria); confirmado tirando a guarda de propósito: falha na lógica, nos serviços e na app nativa.
- Anotado em `PENDENCIAS.md`: a app nativa recusa «7h30», «6%» e «7:30» onde a web lê 7 e 6; e o texto «Vitrine dos componentes» aparece uma vez no pacote de produção (é só um rótulo, já era assim).

## 12/11/2026 (app nativa: fase P8e, o TVDE passa a gravar)

- No TVDE da app nativa já se pode registar, editar e apagar semanas, registar a Segurança Social de cada mês, registar e apagar as despesas do TVDE e escolher a conta destino e a fonte da receita. Nas Semanas há um «+» (Registar semana) e cada linha abre Editar e Apagar; a folha tem os sete campos de euros, as horas, as viagens e a % frota, e mostra a recarga sugerida pelos abastecimentos da semana. Nos Extras há dois seletores (conta e fonte), a Segurança Social com o mês, o valor e «Guardar», e as despesas com valor, descrição, «Registar» e apagar em cada linha. Os textos e as perguntas são os da web («Apagar a semana 16?», «Semana 20 guardada»).
- Nada disto regista a receita nas finanças: isso fica para a fase seguinte (P8f). Apagar uma semana já registada nas finanças recusa, como na web.
- A app nativa é mais exigente que a web a ler os números, a favor da conta: a % frota vazia, acima de 100 ou com letras recusa-se (a web gravava 0 %, o que mudava o dinheiro em silêncio); horas e viagens com letras, negativas ou com texto enorme recusam-se (a web gravava 12 para «12abc» e 100 para «1e2»). Uma despesa do TVDE só com espaços na descrição também recusa.
- Tudo grava campo a campo e passa pela caixa de saída, por isso funciona sem rede: guarda-se no telemóvel e segue quando houver ligação, uma só vez. Cada gesto é um só ponto de desfazer.
- Provado com a mesma conta fictícia e os mesmos valores escritos à mão nos três sítios (a lógica, a web e a app nativa), incluindo as frações de cêntimo (5 % de 10,10 mostra € 9,60).

## 12/11/2026 (app nativa: correções da revisão da P8d)

- Apagar uma fixa do Veículo que já tinha terminado deixou de perguntar «Apagar X?» para depois recusar: a recusa vem primeiro e diz «Esta fixa já terminou antes de hoje.».
- Os testes do débito automático ficaram mais exigentes: provam que o selo «Pago» ou «A pagar» está na linha certa. Dois ficheiros de apoio das folhas (o campo de texto e o que partilham ao gravar) passaram da pasta do Veículo para a dos componentes comuns, porque a folha de renomear não devia depender de um ecrã.
- Anotado em `PENDENCIAS.md`, sem mexer: uma edição de fixa guardada sem rede e enviada depois de a fixa ser apagada noutro aparelho cria uma fixa incompleta.

## 12/11/2026 (app nativa: fase P8d, fixas e locais do Veículo)

- No Veículo da app nativa já se pode criar, editar e encerrar as despesas fixas, e registar, renomear e apagar os locais de abastecimento. Nas Fixas há um «+» e cada linha abre Editar e Apagar (apagar só encerra a fixa, o histórico de meses pagos fica); o selo Pago ou A pagar continua a ser um botão à parte. Nos Abastecimentos, cada local é uma pílula com um menu (Renomear, Apagar) e por baixo há o campo para registar um novo. Os textos e as perguntas são os da web («Apagar Lavagem?», «Apagar Hub Norte? Abastecimentos já registados não mudam.», «Agora chama-se Hub Sul»).
- Diferenças para a web, de propósito e a favor dos dados: editar e encerrar uma fixa grava só os campos que mudam (a web grava a fixa inteira, e um aparelho com dados antigos apagava a marca de «paga» posta noutro); o dia do vencimento só aceita algarismos; criar um local recusa os caracteres que o banco não aceita (a barra estragava o caminho); encerrar uma fixa que já tinha terminado recusa em vez de a voltar a estender até hoje; e criar, apagar e renomear locais só com rede, porque a lista grava-se inteira e uma lista guardada e enviada tarde apagaria um local criado noutro aparelho. Renomear um local muda também os abastecimentos dele, num só pedido, e só avança com o veículo carregado.
- Provado em testes: 33 casos com a conta inventada e os pacotes escritos à mão (criar e editar fixas, com nota antiga, dia, débito automático e meses pagos que nunca aparecem no pacote; encerrar; criar, apagar e renomear locais, com dois abastecimentos do local e um de outro que não se toca; recusas) dão o mesmo na web verdadeira (nas fixas editadas e encerradas compara-se a fixa que fica, porque a web reescreve-a inteira), na app e na lógica. Estragando de propósito (gravar a fixa inteira, esquecer os abastecimentos ao renomear, criar um local sem rede) os testes falham. Sem rede: cada fixa fica guardada como um só pedido e segue uma só vez; os locais recusam com «Sem ligação...» e nada fica na caixa; desfazer um renomear devolve o nome à lista e aos abastecimentos num só passo.
- Provado no simulador (conta de teste, conta reposta igual byte a byte no fim): os pedidos com rede e sem rede chegaram como esperado e o ecrã foi visto em claro, escuro e modo discreto. Corrigido no simulador: o botão «Renomear» não era o botão grande. Fica por provar com toques (sem Simulator.app). Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P8c, o Veículo passa a gravar)

- No Veículo da app nativa já se pode registar, editar e apagar. Nas abas Abastecimentos e Despesas o «+» abre o registo rápido (o mesmo do botão «+» da barra) e na aba Km abre uma folha própria. Tocar numa linha de abastecimento, despesa ou km abre Editar e Apagar, com as mesmas perguntas e avisos da web («Apagar este abastecimento?», «Abastecimento atualizado», «Pago em julho 2026»...).
- Nas Fixas, o selo Pago ou A pagar passou a ser um botão: marca a fixa como paga (cria a despesa do dia de hoje, mesmo num mês passado, que é o que mexe no dinheiro que saiu) e desmarca (apaga a marca e a despesa criada). Tudo vai num só pedido. Uma fixa em débito automático continua só a mostrar o estado. Só se deixa tocar com a lista do Veículo carregada e sem erro, e o botão fica desligado enquanto grava.
- Diferenças para a web, de propósito e a favor dos dados: editar a despesa criada por uma fixa paga mantém a ligação à fixa (na web ela perde-a, passa a contar duas vezes e desmarcar já não a apaga); os kWh, litros e km só aceitam números escritos normalmente («12abc» recusa-se, a web gravava 12); e um abastecimento elétrico edita-se sempre como elétrico, mesmo que o veículo tenha sido mudado para combustão. As frases dos vazios do Resumo e das Despesas voltam a ser as da web.
- Provado em testes: 55 casos com a conta inventada e os pacotes escritos à mão (editar nos dois modos de custo, elétrico, combustível e híbrido, frota, cartão, sessão e nota, despesas, km, apagar, marcar e desmarcar com 0, 1 e 2 despesas criadas e com uma de outro mês que não se toca) dão exatamente o mesmo na web verdadeira, na app e na lógica; sem rede, cada ação fica guardada como um só pedido, chega uma só vez e desfaz-se num só passo. Estragando de propósito (esquecer a ligação à fixa, marcar sem criar a despesa, desmarcar só a marca) os testes falham.
- Ainda não gravam (P8d): criar, editar e encerrar fixas e os locais de abastecimento. Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: correções da revisão da P8b)

- Os testes da app nativa corriam com a letra do sistema a 2 (o dobro), o que escondia o aspeto com a letra normal. Passam a correr com a letra normal e os testes da letra grande pedem-na de propósito; o quadro pequeno (KpiCard), a linha com menu e a linha das tabelas do TVDE têm teste nos dois modos.
- Os testes passam a correr sempre no fuso de Lisboa (com horário de verão), na web e na app nativa. O servidor de verificação usa UTC, onde a mudança de hora não existe, e deixaria passar o erro de contar mal a semana do TVDE perto da mudança de hora. Confirmado: estragando a conta de propósito, o teste falha mesmo a partir do servidor.
- Valores soltos no destaque e nos Extras do TVDE passaram a usar os tamanhos do tema. O valor de um quadro pequeno encolhe em vez de ficar cortado com letra enorme. Foi registado que o número grande de todos os ecrãs cresce no máximo 20% com a letra grande.
- Um teste da app nativa (pagar duas vezes seguidas) falhou uma vez por depender do relógio; passou a esperar pela resposta do servidor em vez de um prazo.

---

## 12/11/2026 (app nativa: fase P8b, TVDE só leitura)

- A aba TVDE da app nativa deixa de dizer «Em breve». Mostra o destaque da semana (a de hoje ou a mais recente registada, com horas, euros por hora, viagens e euros por viagem), os 4 quadros (lucro sem testes, média por semana, média por hora e líquido) e as abas Semanas, Meses, Períodos e Extras. Só lê: não há nenhum botão que grave (nem registar semana, nem editar, nem registar receita, nem os seletores e formulários dos Extras). Com o TVDE desligado nas definições o ecrã volta ao Início.
- As contas são as da web, sem mexer na fórmula da folha de cálculo: os valores têm frações de cêntimo, somam-se com as frações e só se arredondam ao mostrar (por isso dois lucros de € 9,61 somam € 19,23 e um lucro de menos 12,5 cêntimos aparece como «−€ 0,12»). O TVDE é sempre em euros, mesmo que a conta esteja noutra moeda.
- Diferenças para a web, de propósito: «Ver mais» em vez de páginas nas semanas; no modo discreto todos os euros viram bolinhas (a web mostra tudo); Meses e Períodos mostram o nome com os valores por baixo e o principal à direita, porque quatro colunas não cabem no telemóvel; a conta destino aparece como nome (ou «—»), e a web, quando a conta guardada foi apagada, mostra a primeira conta da lista por engano (anotado como defeito e pergunta 28).
- Provado em testes (24 casos com contas inventadas e valores escritos à mão, iguais na lógica, na web e na app, mais 4 do modo discreto só da app; incluem as frações de cêntimo, a semana de hoje em falta com semana no passado e no futuro, a semana de teste, o mês de pagamento, a segunda-feira 19/10 junto à mudança de hora e 32 semanas) e, ao mexer de propósito nas contas (gorjetas no lucro, arredondar antes de somar, contar a semana de teste, tirar o arredondamento dos dias), os testes falham. No simulador com registos de teste, os números do ecrã eram iguais aos do cálculo partilhado sobre a mesma conta, em claro, escuro, modo discreto e letra grande; no fim a conta de teste ficou igual à cópia.
- A letra muito grande (acessibilidade) mostrou defeitos em peças comuns: o rótulo de um quadro e o nome de uma semana partiam-se a meio da palavra, e o número grande do quadro só mostrava o fim. Agora, com letra muito grande, o valor passa para baixo do nome e o número grande cresce no máximo 20%.
- Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: correções da revisão da P8a)

- O teste do Veículo na app nativa passou a contar TODAS as linhas da lista (antes só contava as que esperava, e uma fixa a mais passava sem ninguém ver). Confirmado de propósito: tirando o filtro das fixas por mês, 4 testes falham.
- A fila de abas que desliza (Veículo) tinha o toque com 38 pontos em vez de 44, porque a lista cortava a folga de toque. Passou a ter a folga por dentro.
- Dois registos do Veículo no mesmo dia aparecem na app nativa pela ordem inversa da entrada, exatamente como a web (ficou escrito de forma explícita e há um teste que compara com a ordenação da web em 200 listas). A pergunta 25 ao Gabriel mantém-se: mudar isto nas duas apps.
- O extrato deixa de oferecer «Ver em Veículo» quando o Veículo está desligado nas definições (levava ao Início). Nos ecrãs só de leitura, o Resumo vazio deixou de dizer «Use as abas acima para registar…» e as Despesas vazias de dizer «registe com o botão acima».
- Arrumação: a linha com menu (`ItemComMenu`) ou é só de leitura, sem ações, ou tem Editar e Apagar obrigatórios; e dois textos soltos passaram a usar o tamanho de linha do tema.

---

## 12/11/2026 (app nativa: fase P8a, Veículo só leitura; correções da revisão da P7e)

- A aba Veículo da app nativa deixa de dizer «Em breve». Mostra, para o mês do cabeçalho, os 4 quadros (gasto do mês, abastecimentos, despesas e km), as 5 abas (Resumo, Abastecimentos, Despesas, Fixas e Km), Mês ou Semana nos abastecimentos, a nota do tipo de veículo, os locais de abastecimento e as fixas com o selo Pago ou A pagar. Só lê: não há botões que gravem (registar continua pelo «+» da barra). As frases dos ecrãs vazios são as da web.
- No extrato de Cartões, o detalhe de um abastecimento e de uma despesa do veículo ganhou «Ver em Veículo», que abre o ecrã já na aba certa. Com o Veículo desligado nas definições, o ecrã volta ao Início, como na web.
- No modo discreto os euros e os preços por kWh e por litro viram bolinhas (e o leitor de ecrã diz «valor oculto»); km, kWh, litros e datas ficam à vista. A fila das 5 abas passou a deslizar na horizontal, para «Abastecimentos» não ficar cortado.
- Provado em testes (20 casos com conta inventada e valores escritos à mão, iguais na lógica, na web e na app, incluindo fixas pagas à mão e em débito automático vencido e por vencer, junho passado e agosto futuro, a recarga da frota fora do total e a semana a começar ao domingo) e no simulador com registos de teste (mais de 20 números iguais aos das funções partilhadas; claro, escuro, modo discreto e letra grande; a conta de teste ficou igual à cópia, byte a byte). O Hermes escreve os km (`13 579,5`) como a web.
- Correções da revisão da P7e: dois casos novos que fixam a ordem das respostas do Copiloto (o saldo antes do plano, o fundo antes dos cenários, o plano antes dos cenários) e um nome de categoria com `&lt;` escrito à letra; a conversa do Copiloto passou a apagar-se mal a conta muda (antes, entrar na conta A, na B e outra vez na A podia trazer de volta a conversa de A); os números soltos da folha do Copiloto passaram para o tema; ficou anotada uma limitação pequena da troca da pergunta nos relatórios de erro.
- Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P7e, Copiloto local; correções da revisão da P7d)

- No fim do Início da app nativa há agora a linha «Perguntar ao Copiloto». Abre uma folha com o campo, as 5 sugestões de sempre («resumo do mês», «o que está pesando?», «estou dentro do orçamento?», «qual meu saldo?» e «o que eu devo fazer?») e a conversa, com a resposta mais recente em cima. As contas são as mesmas da web, feitas no telemóvel, sem rede e sem inteligência artificial (essa vem depois e espera pelo Gabriel). Uma pergunta que a app não sabe recebe a frase de sempre («Ainda não sei responder a isso...»).
- A conversa fica guardada só enquanto a app está aberta: sobrevive a fechar a folha, guarda no máximo 30 perguntas e desaparece ao sair da conta ou da app. Nunca vai para o disco, para os relatórios de erro nem para a rede. Se algo falhar a responder, a pessoa vê «Não foi possível responder agora.» e só o erro é registado, nunca a pergunta.
- Quando o plano sugere separar dinheiro para um fundo, a resposta traz o botão «Separar X para {fundo}». Pergunta antes («Separar X para Y?», sem vermelho) e grava como o «Contribuir» da fase anterior (só com rede, um pedido de cada vez). O aviso e os erros aparecem dentro da folha, porque os avisos de cima ficam por baixo de uma folha aberta. No modo discreto o aviso não diz o valor, mas as respostas mostram-se inteiras (foram pedidas).
- As respostas desenham o negrito sem HTML nenhum: um pequeno leitor só reconhece o destaque e trata tudo o resto como texto.
- Provado em testes (dezoito casos com conta inventada e respostas escritas à mão, iguais na lógica, na web e na app, incluindo uma categoria com o nome `<img onerror=x> & "` e um nome com «&»; e os testes de segurança: nada vai à rede, nada ao disco) e no simulador com a conta de teste, por uma ponte que chama as funções da folha: as 5 sugestões deram as mesmas respostas que o cálculo feito à parte sobre a mesma conta, e separar 380,00 deixou o fundo com 480,00 no servidor. Vista em claro, em escuro e com letra grande, o que mostrou dois defeitos (o botão esmagava o campo e as pílulas cortavam o texto), já corrigidos. A conta de teste ficou igual ao início. Os toques reais ficam por provar.
- Correções da revisão da P7d: o teste «a recusa não fica registada como erro da app» agora confirma mesmo que nada vai para os erros; e há um teste que corre a função da soma de um fundo duas vezes com a mesma entrada (como o Firebase faz num conflito) e confirma que dá o mesmo resultado.
- Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P7d, fundos: registar, contribuir e apagar; correções da P7c)

- Na aba Metas do Planeamento da app nativa, os fundos já gravam: o «+» ao lado do título «Fundos» regista um fundo (valor a juntar, nome e prazo opcional), cada fundo tem «Contribuir» e um botão de apagar que pergunta primeiro «Apagar o fundo …?». Os textos e a ordem dos campos são os da web. Não há editar o fundo, retirar dinheiro nem desfazer (a web também não tem).
- Registar e apagar funcionam sem rede, como o resto: ficam guardados no telemóvel e seguem sozinhos, uma só vez. Contribuir NÃO: soma ao valor que está no servidor e repetir uma soma guardada somaria duas vezes, por isso só se pode contribuir com rede (sem ligação a app diz «Sem ligação. Esta ação precisa de rede.»). Antes de somar, a app confirma que o fundo ainda existe. Se o servidor demorar mais de 15 segundos, a app diz para conferir o fundo antes de contribuir outra vez, e todos os botões «Contribuir» ficam desligados até chegar a resposta: um só pedido por toque.
- No modo discreto o aviso depois de contribuir não diz o valor. Uma diferença para a web: a nativa guarda o nome do fundo sem os espaços das pontas (a web guarda-o como foi escrito); ficou nas pendências como pergunta ao Gabriel, com outra sobre contribuir para um fundo apagado noutro aparelho (acontece também na web).
- Correções da P7c: o número de casos estava errado (são 24, com 14 operações e 10 recusas, mais 5 valores que o teclado não deixa escrever); o histórico dizia «provado no simulador» sem dizer que foi por uma ponte que chama as funções do ecrã (os toques reais ficam por provar); e a frase de recusa de um nome com . # $ [ ] ou barra passou a ser neutra («O nome tem . # $ [ ] ou barra; mude-o em Definições.») porque serve também para fontes de receita.
- Provado em testes (dezasseis casos com conta inventada e valores escritos à mão, iguais na lógica, na web e na app, incluindo duas contribuições seguidas que somam certo e o duplo toque que soma uma só vez; mais os casos sem rede) e no simulador com a conta de teste, por uma ponte que chama as funções do ecrã: criar dois fundos, contribuir três vezes (125,01 no servidor), recusas, sem rede (contribuir recusou, criar ficou guardado e chegou uma só vez ao reabrir), apagar. Vistos em claro, em escuro e no modo discreto. Os dados de teste foram apagados e a conta ficou igual ao início. Os toques reais ficam por provar.
- Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P7c, definir e apagar tetos e o total do Orçamento)

- No Planeamento da app nativa, a aba Orçamento já grava: o «+» ao lado de «Orçamento por categoria» define um teto novo, tocar numa linha edita ou apaga esse teto, e tocar no primeiro número («Total dos tetos») define ou apaga o total mensal. Os textos e a ordem dos campos são os da web; a folha de editar mostra a lista «Gastos que contam para este teto» e a do total mostra quanto já está repartido pelas categorias.
- Apagar um teto pergunta primeiro «Apagar o teto de …?» (a web apaga logo). Total vazio ou a zero apaga o total.
- Funciona sem rede: o pedido fica guardado no telemóvel, aparece o aviso «Guardado no telemóvel» passados 2 segundos e segue sozinho quando houver rede, uma só vez. Cada operação é um único passo que se pode desfazer. Dois toques seguidos gravam uma só vez. Se outro aparelho apagou o teto ou mudou o nome da categoria entretanto, a app avisa e não grava.
- Correção que vale também na web: o nome da categoria faz parte do caminho onde o teto fica guardado. Uma categoria criada com barra (por exemplo «Casa/Jardim») estragava, sem aviso, o teto de «Casa»; com ponto, # ou $ o Firebase recusava com uma mensagem sem sentido. Agora definir o teto, o ícone ou a cor de uma categoria assim é recusado de imediato com a frase «O nome tem . # $ [ ] ou barra; mude-o em Definições.». Recusar estes caracteres já ao criar a categoria fica à espera da decisão do Gabriel.
- Provado em testes (vinte e quatro casos, catorze operações e dez recusas, mais cinco valores que o teclado não deixa escrever, com conta inventada e valores escritos à mão, iguais na lógica, na web e na app, e os casos sem rede) e no simulador, por uma ponte que chama as funções do ecrã, com a conta de teste (os toques reais ficam por provar): definir, editar e apagar um teto, definir e apagar o total, o aviso de teto ou categoria que já não existe, uma operação sem rede (ficou guardada, a app foi fechada e reaberta, chegou uma só vez e uma segunda reabertura não enviou nada) e uma categoria com barra ou ponto (recusada, nada gravado). As folhas foram vistas em claro e em escuro. Os dados de teste foram apagados e a conta ficou igual ao início.
- Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P7b, Orçamento e Metas só leitura; correções da P7a)

- As abas Orçamento e Metas do Planeamento da app nativa deixaram de ser «Em breve» e o Planeamento passa a abrir no Orçamento, como a web. Só de leitura: não há botões para definir tetos, registar fundos ou contribuir (isso é a próxima fase).
- Orçamento: os quatro números do plano (total, o que resta, percentagem usada, valor por dia), o aviso quando os tetos passam do total e a lista por categoria com a barra (vermelha só se estourou) e o selo «Estourou» ou «Perto do limite».
- Metas: os quatro números da poupança, o cartão do mês com o selo (Atingido, Não atingido, Ainda não começou, Na meta, Fora da meta), os fundos com a barra, o que falta e quanto é preciso por mês, e o resumo dos últimos 12 meses em grelha. Se algum dado não sincronizou, aparece o aviso.
- No modo discreto todos os valores em euros aparecem como «••••» e o leitor de ecrã diz «valor oculto»; as percentagens, as barras e os selos continuam visíveis. A web desfoca menos coisas: a diferença ficou anotada nas pendências.
- As contas e os textos são os mesmos da web: as peças que a web fazia dentro da página passaram para um ficheiro partilhado com testes, sem mexer na web.
- Correções da P7a: a importação lê logo no início se o envio ainda está na fila (fecha uma corrida rara ao limpar a revisão sozinha); o gráfico de linhas da Análise ganhou folga para o ponto do último mês não ser cortado; e ficou escrito que as barras do gasto por semana ficam visíveis no modo discreto (a web desfoca-as).
- Provado em testes (dezassete casos com conta inventada e números escritos à mão, iguais na lógica, na web e na app) e no simulador com a conta de teste, em claro e em escuro e com o modo discreto: mais de 20 números do ecrã iguais aos do código partilhado. Os dados de teste foram apagados e a conta ficou igual ao início. Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: fase P7a, Análise só leitura)

- A aba Análise da app nativa deixou de ser «Em breve»: mostra, para o mês do cabeçalho, o anel da taxa de poupança, receitas contra despesas (gráfico de linhas, a partir de 2 meses), o mês contra a sua média, o gasto por semana, as categorias mês a mês e os maiores gastos, com a escolha de 3, 6 ou 12 meses. É só de leitura: nada grava.
- Os gráficos são desenhados à mão com o SVG que a app já tinha (sem biblioteca nova) e cada um diz o seu resumo ao leitor de ecrã, como na web. Se algum dado não sincronizou, aparece o aviso «Alguns dados não sincronizaram».
- No modo discreto os valores aparecem como «••••» e o leitor de ecrã diz «valor oculto» (a web desfoca). As percentagens e as formas dos gráficos continuam visíveis.
- As contas e os textos são os mesmos da web: as peças que a web fazia dentro da página passaram para um ficheiro partilhado com testes, sem mexer na web.
- Provado em testes (oito casos com conta inventada e números escritos à mão, iguais na lógica, na web e na app) e no simulador com a conta de teste, em claro e em escuro: mais de 10 números do ecrã iguais aos do código partilhado. Os dados de teste foram apagados e a conta ficou igual ao início. Não foi instalado no iPhone (limite de 3 apps da conta gratuita).

---

## 12/11/2026 (app nativa: correções da revisão da P6d)

- Uma importação guardada à espera de rede já não se limpa sozinha passados 2 minutos: antes, com a fila por enviar, a lista e a faixa podiam desaparecer enquanto o envio ainda não tinha chegado. Só limpa depois de chegar.
- A folha «Rever antes de importar» passa a rolar quando há mais de 2 pagamentos de fatura, para o botão «Importar» não sair do ecrã.
- Anotado nas pendências um passo de desfazer sobrante quando o servidor recusa uma importação com pagamentos (sem efeito visível hoje).

---

## 12/11/2026 (app nativa: fase P6d, pagamentos de fatura e desfazer a importação)

- Corrigido um defeito da fase anterior: uma importação que o servidor recusou aparecia como «N lançamentos importados». Agora a app distingue «recusada», «à espera de rede» e «chegou». Se for recusada, não fica como importada, não se limpa sozinha e o ecrã diz para ver Mais, Definições, Caixa de saída; se estiver à espera, diz «Guardado no telemóvel, segue quando houver rede.».
- Os pagamentos de fatura já se importam na app, mas só com rede e numa só escrita: ou entra tudo ou não entra nada. Sem rede a app recusa e não deixa nada a meio. Antes de gravar confere que as faturas são as que a folha «Rever antes de importar» mostrava, e essa folha agora diz, para cada pagamento, o cartão, o mês, o valor e o que fica por pagar.
- Dois pagamentos da mesma fatura no mesmo extrato ficam certos na app (a lista fica com os dois e a prestação do cartão conta uma vez). A web continua com o defeito antigo e fica anotado nas pendências, com a recomendação de o corrigir.
- Novo botão «Desfazer importação» na faixa de sucesso: desfaz um passo, só enquanto a faixa está à vista, e recusa se outro aparelho mexeu na conta entretanto. Com pagamentos de fatura diz onde desfazer (Cartões).
- Correções da revisão anterior: um só passo de desfazer por importação, avisos próprios na folha de duplicatas para despesas fixas, e mais provas (ordem dos números dos registos, nada indefinido no pacote, caminhos que se sobrepõem).
- Provado em testes (os 24 casos de faturas continuam iguais; seis casos novos de pagamentos escritos à mão, iguais na lógica, na web e na app; sem rede, recusas, contas A e B, desfazer) e no simulador com a conta de teste e extratos inventados: dois pagamentos chegaram num só evento, sem rede recusou, desfazer devolveu a conta, e uma recusa real do servidor não apareceu como importada. A conta de teste ficou igual ao início. Falta o iPhone e os toques.

---

## 12/11/2026 (app nativa: fase P6c, editar e confirmar a importação)

- Na app nativa, o ecrã Importar passa a gravar. Depois de ler o extrato, os quatro contadores filtram a lista; há «Aceitar auto-classificadas», «Marcar tudo p/ importar», «Marcar tudo p/ pular» e a «Conta de todas…»; as linhas vêm em três grupos (Atenção, Duplicatas, Prontos). Cada linha tem a sua caixa de marcar e, ao tocar no resto, abre «Editar linha» com todos os campos da web. Em baixo fica sempre «N marcados para importar · M de fora» e o botão «Importar N».
- As duplicatas têm a sua folha, «Isto já parece existir», onde se pode apagar o registo antigo (com confirmação dentro da própria folha); depois vem «Rever antes de importar» e, por fim, o botão que grava. Um registo ligado a uma parcela, fatura ou despesa fixa pede uma confirmação mais forte: apagá-lo pode deixar essa parcela ou despesa marcada como paga.
- A importação inteira vai num só pacote: ou chega tudo ou não chega nada, mesmo sem rede ou com a app a fechar a meio. Os números dos registos novos ficam guardados antes de gravar, por isso repetir «Importar» nunca duplica. Se o servidor recusar, o pacote fica na Caixa de saída e o ecrã diz onde.
- Os pagamentos de fatura ainda não se importam na app: se uma linha dessas estiver marcada, o botão fica travado com essa explicação. Também não há «Desfazer» ainda. Ficam para a próxima fase.
- Corrigido na app nativa um defeito antigo da web: uma despesa fixa apanhada em dois meses do mesmo extrato voltava a ficar paga num deles. A web continua como estava (anotado nas pendências).
- Provado em testes (a web, a lógica e a app dão o mesmo resultado em 14 casos escritos à mão, mais três só da app; e vários casos sem rede, com a app a fechar e com duas contas) e no simulador, com extratos inventados e a conta de teste: com rede chegou tudo de uma vez e sem rede chegou uma só vez depois de reabrir. A conta de teste ficou igual ao início. Falta o iPhone e os toques.

---

## 12/11/2026 (app nativa: fase P6b, ler extratos em PDF)

- Na app nativa, o ecrã Importar passa a ler PDF. «Escolher ficheiro» aceita CSV, TXT ou PDF; durante a leitura aparece «A ler o PDF…» com a página («página 3 de 13») e um botão «Cancelar», e depois as linhas aparecem na mesma lista só de leitura. Continua a não gravar nada: editar e confirmar são o passo seguinte (P6c).
- As mesmas linhas que na web: a escolha do banco (ActivoBank conta e cartão, Wise, Revolut ou texto livre) está agora numa só função, partilhada pela web e pela app. A web não mudou (os testes dela passam sem alterações).
- A app não fechou com um PDF pesado nos testes (simulador, no Mac; falta o iPhone): a leitura corre numa página escondida sem acesso à internet, só existe enquanto se lê, o PDF vai aos pedaços de 1 MB, e há limites (10 MB, 60 páginas, 150000 pedaços de texto e 90 segundos). Se o sistema matar a página, a app diz «Este PDF é pesado demais para o telemóvel.» e a leitura seguinte volta a funcionar. As frases de erro: «Não foi possível processar este PDF.», «O PDF tem páginas demais (máximo 60).», «O PDF demorou demais a ler. Tente de novo.» e «O leitor de PDF não arrancou. Feche e volte a abrir a app.». Nos registos de erro entra só o motivo, nunca o texto do PDF nem o nome do ficheiro. Revisão: o PDF só vai para a página se for base64 válido, a mensagem da página tem teto de 20 MB e só passam o texto e a posição de cada item, a política da página também fecha `base-uri` e `form-action`, e a conta verifica-se antes de abrir o seletor. Um teste novo com três páginas fixa a ordem das páginas.
- Provado com PDFs inventados (5 formatos, um documento sem movimentos e casos de limites) em testes, com o leitor verdadeiro no Node, e no simulador (versão Release, conta de teste): deram exatamente as linhas escritas à mão. Um PDF de 40 páginas com letra embutida em cada uma e outro perto dos 10 MB leram-se em cerca de 2 segundos, com um pico de 355 a 370 MB na página escondida (500 MB era o critério de paragem do pedido, não um limite do sistema), e a app não fechou. Falta provar com um extrato real de 13 páginas no iPhone (só com o Gabriel). Não ficou instalada no iPhone (conta gratuita com as 3 apps).
- Arrumação: as compilações do Xcode passam para `movel/build/` (fora do `ios/`, que o prebuild apaga e refaz) e ficam fora do git, do formatador e do verificador de código.

---

## 12/11/2026 (app nativa: correções da revisão da P6a)

- Um extrato com um bloco enorme de bytes estragados (milhares de uma vez) já não fecha a leitura: o texto é lido aos poucos em qualquer caso. Também ficou igual ao do sistema um ficheiro UTF-16 com um byte a mais no fim logo a seguir a uma letra «alta» solta (dava dois símbolos de substituição, agora um). A comparação com o decodificador do Node passou de 3000 para 20000 casos de UTF-8 e 20000 de UTF-16 (a frase «3000 casos» estava nas notas).
- Na importação da app nativa, o modo discreto passa a esconder os valores das linhas (e o leitor de ecrã diz «valor oculto»). A web não esconde nesta lista; é uma escolha pela privacidade no iPhone.
- Se algum dado da conta não carregou, o ecrã avisa «Alguns dados da conta não carregaram. As duplicatas podem estar incompletas.» e continua a analisar.
- Um caso novo de paridade (UTF-16 big endian com BOM). A BOM de UTF-8 não consegue mudar nenhum resultado (o leitor de CSV apara as linhas), por isso fica coberta só pelo teste da função.
- As alturas da caixa de colar e o peso de letra da linha passaram para o tema. Nas notas técnicas fica dito que o prebuild apaga `ios/`.

---

## 11/11/2026 (app nativa: fase P6a, importar extrato só para ler)

- Em Cartões da app nativa há agora o botão «Importar» por baixo do título. Abre o ecrã «Importar extrato», com «Escolher ficheiro» (CSV ou TXT do banco) e uma caixa «Colar extrato» com «Analisar». Depois de analisar vê-se «N linhas analisadas», quantas são para rever, duplicatas, novas e prontas, e a lista de cada linha com data, descrição, valor, a categoria sugerida e o estado (15 de cada vez, com «Ver mais»). «Limpar» pergunta antes de apagar o rascunho.
- É só para ler: nada se grava na conta. Editar linhas, tratar duplicatas e confirmar são o passo seguinte (P6c); o PDF é o P6b e por agora diz «A leitura de PDF chega numa próxima versão.».
- Limites: texto até 2 MB, PDF até 10 MB e até 2000 linhas por extrato. O tamanho vê-se antes de ler, a cópia do ficheiro apaga-se no fim e o conteúdo do extrato nunca é registado em lado nenhum. Com a conta ainda a carregar não analisa (senão as duplicatas passavam em claro).
- Os mesmos 16 extratos fictícios (ActivoBank, débito e crédito, tabulação, aspas, BOM, Latin-1, cabeçalho fora da linha 1, Revolut, Wise e outros) dão as mesmas linhas na web, na app nativa e nas funções; três linhas analisadas contra a conta de exemplo dão a mesma categoria, decisão e duplicata. A web não mudou.
- Provado no simulador (versão Release, conta de teste): leitura real do ficheiro, análise, Latin-1, PDF e ficheiro grande, em claro e em escuro; a prova apanhou um defeito (a verificação «o ficheiro existe» dava sempre falso) e ficou corrigido. Não ficou instalada no iPhone (conta gratuita com as 3 apps).

---

## 11/11/2026 (app nativa: pequenas correções da revisão da P5e)

- Um teste novo (apagar um pagamento antigo, sem a conta de origem, quando sobra outro igual na lista) falha na app nativa se alguém tirar a limpeza dos valores vazios que protege o pacote de pagamentos.
- Editar uma transferência antiga cuja descrição e nota juntas passam de 120 letras já não obriga a cortar texto à mão: se a pessoa não mexe na descrição, guarda-se como está; se mexe, o limite de 120 volta a valer. A web não mudou.
- Em `PENDENCIAS.md`: a folha de apagar fecha antes de perguntar (aceite), e a folha da carga abre grande mesmo antes de escolher a categoria (estética, para o polimento).

---

## 11/11/2026 (app nativa: fase P5e, transferências, mover carga e «Abrir em...»)

- Em Cartões da app nativa, no fim do ecrã, há agora a lista «Transferências entre contas» do mês, com o «+» para registar, e cada linha abre Editar e Apagar. A folha tem o valor, a data, De, Para e a descrição (no máximo 120 letras); apagar pede «Apagar esta transferência?». Uma transferência antiga com descrição e nota mostra as duas juntas e a nota deixa de existir ao guardar (a web faz o mesmo). Fechar com alterações pergunta «Descartar alterações?». Cada operação grava um valor só e pode ficar guardada no telemóvel sem rede. Diferença da web, de propósito: «Apagar transferência» dentro da folha fecha-a e só depois pergunta (um alerta por cima de uma folha aberta falha no iPhone).
- No detalhe de uma carga no extrato há «Não foi uma recarga — mover para despesas»: escolhe-se a categoria na mesma folha, o detalhe fecha-se, pergunta-se «Mover {nome} para despesas comuns?» e grava-se num só pacote (cria a despesa e apaga a carga juntas, com um só ponto de desfazer; a web faz dois passos). Com cartão de crédito a fatura fica igual. Uma recarga da frota movida passa a contar nas despesas e na fatura (é o que a web faz; o extrato nunca as mostra, por isso o ecrã nem oferece o caso).
- «Abrir em...» no detalhe do extrato: a transferência tem Editar e Apagar, a despesa fixa tem «Ver em Despesas» (abre a aba Fixas) e a parcela mantém «Ver em Parcelas». Carga e despesa do veículo ficam sem botão até haver o ecrã Veículo (anotado em `PENDENCIAS.md` para a P8).
- Os pacotes são os da web: 22 casos de transferências (criar, editar, apagar e recusas) e 5 de mover carga, escritos à mão, dão exatamente o mesmo na web, na app nativa e nos serviços, e o estado final bate com a conta à mão (saldos das contas e fatura do cartão). Sem rede, cada operação é um pacote só e chega uma só vez. Nenhuma diferença.
- Provado no simulador (versão Release, conta de teste): criar, editar e apagar transferências, mover uma carga num cartão de crédito com a fatura igual, desfazer, e sem rede com a app fechada e reaberta (chegou uma só vez); folhas vistas em claro e em escuro; a conta de teste ficou igual ao início, byte a byte. Não ficou instalada no iPhone (conta gratuita com as 3 apps).
- Correções da revisão da P5d: um teste fixa que a conta só se lê depois da rede; um erro no cálculo já não prende os botões; um teste prova que o pacote de pagamentos não leva chaves vazias; uma resposta do servidor depois dos 15 segundos mostra o resultado. Em `PENDENCIAS.md`: montar o botão Desfazer das faturas fica bloqueado até o desfazer conferir a lista como o pagar, e a defesa barata futura com uma transação no nó da fatura.

---

## 11/11/2026 (app nativa: fase P5d, escrever nas faturas)

- Na folha de cada cartão de crédito do ecrã Cartões da app nativa há agora os botões Pagar (primário, só quando falta pagar), Ajustar valor e Reabrir (só quando já há algo pago), e um botão de apagar em cada pagamento; na folha de uma conta de débito há Ajustar saldo. Pagar tem o valor (pode ser parcial), a data e de onde sai o dinheiro. Os números e os textos são os da web. As folhas abrem uma de cada vez (a da conta fecha primeiro) e, enquanto um pedido corre, os botões ficam desligados.
- Pagar, apagar um pagamento e reabrir só funcionam com rede e gravam tudo de uma vez, sem passar pela caixa de saída: a lista de pagamentos de uma fatura grava-se inteira e a app antiga lê-a de uma forma que não pode mudar, por isso um pedido guardado e enviado mais tarde podia apagar um pagamento feito noutro aparelho. Antes de gravar, a app lê a conta nesse instante e confere que a fatura é a que a pessoa estava a ver (mesmos pagamentos e mesmo valor); se mudou, recusa com «A fatura mudou entretanto. Veja os valores e tente de novo.». Sem rede diz «Sem ligação. Esta ação precisa de rede.» e não deixa nada pendente nem ponto de desfazer. Se o servidor demorar mais de 15 segundos diz «Sem resposta do servidor. Confira a fatura antes de pagar outra vez.» e mantém os botões desligados até haver resposta. O valor manual da fatura e o ajuste do saldo gravam um valor só e podem ficar guardados no telemóvel sem rede, como o resto.
- Três ajustes ao código partilhado, sem mudar nada na web: os serviços das faturas pedem a rede antes de guardar o ponto de desfazer; a lista de pagamentos já não leva uma chave vazia quando um pagamento antigo não tinha a origem (o Firebase recusava o pacote inteiro); e desfazer algo que mexa nos pagamentos de fatura passa a pedir rede e escrever direto. O aviso de editar ou apagar um pagamento de fatura numa lista diz «gerencie na folha do cartão, em Cartões.».
- Os pacotes são os da web: 24 casos escritos à mão (pagar o total com uma parcela em débito direto, parcial e segundo parcial, data passada, pagar a mais, formatos antigos de pagamentos, virada de ano, apagar um de vários pagamentos, apagar o último, apagar um parcial, reabrir, valor manual, saldo e recusas) dão exatamente o mesmo na web, na app nativa e nos serviços, e o estado final (o que falta pagar e as marcas das parcelas) bate com a conta à mão. Nenhuma diferença.
- Provado no simulador (versão Release, conta de teste): pagamento parcial e total, apagar o pagamento que quitou, reabrir, valor manual, saldo e a recusa sem rede, tudo confirmado na base de dados e nas faturas pelo código partilhado; a conta de teste ficou igual ao início, byte a byte. Corrigi o texto «automático» cortado no campo do valor manual. Em `PENDENCIAS.md` ficaram os riscos entre dois aparelhos e o texto do desfazer para quando o botão for montado.

---

## 11/11/2026 (app nativa: correções da revisão da fase P5c)

- Estornar um mês de uma parcela já não apaga o lançamento de um pagamento parcial de fatura (esse lançamento pertence ao pagamento da fatura e sai com ele). Antes, uma parcela em débito direto, com a fatura paga em parte e depois «Pagar tudo», oferecia o estorno do último mês e apagava um lançamento ligado à fatura.
- «Pagar tudo» confirma o valor com a parcela que o ecrã viu e grava com a parcela lida de novo: se outro aparelho mudou entretanto os meses ou o valor, recusa com «O valor mudou entretanto. Veja os valores e tente de novo.». A folha dos valores por mês e os serviços de prestações passaram a ler os lançamentos e a lista da conta no instante de gravar.
- Editar uma parcela com meses já pagos continua possível (a web também deixa), mas a app nativa passa a pedir confirmação quando o novo plano deixa meses pagos de fora ou muda o número deles, com o texto: «Há meses já pagos que ficam fora do novo plano. O lançamento desse mês deixa de aparecer no extrato e nos totais do mês. Quer continuar?». Fica em `PENDENCIAS.md` a recomendação de recusar nas duas apps.
- O aviso de apagar o lançamento de uma parcela diz agora «gerencie na aba Parcelas, em Cartões.» e o do pagamento de fatura «gerencie na folha do cartão, em Cartões.». `PENDENCIAS.md` ganhou dois riscos: a edição da parcela grava a parcela inteira (pode apagar a marca «fatura» posta noutro aparelho se for enviada tarde) e pagar um mês sem rede enquanto outro aparelho paga a fatura dá um lançamento a dobrar.

---

## 11/11/2026 (app nativa: fase P5c, escrever nas parcelas)

- Na aba Parcelas da app nativa, tocar numa parcela abre o detalhe e, nele, os botões: Pagar o mês, Pagar tudo, Ajustar valores por mês, Estornar o último mês pago, Editar e Apagar. Há também a lista dos serviços de prestações (Klarna e afins) para registar e apagar. Quando se edita o pagamento de uma parcela a partir de uma lista de despesas, abre «Cartão deste pagamento», só para mudar o cartão (como na web).
- Cada ação grava tudo num pacote só: pagar um mês cria o lançamento e marca o mês como pago juntos; pagar tudo cria um lançamento e marca os meses em aberto; apagar a parcela deixa os lançamentos dos meses pagos como despesas normais. Sem rede, o pedido fica guardado no telemóvel e chega uma só vez quando houver rede, mesmo depois de fechar a app. Pagar tudo, Estornar e Apagar pedem confirmação. Antes de gravar a app volta a ler a parcela: se outro aparelho já pagou o mês ou apagou a parcela, não paga outra vez nem recria.
- Os pacotes são os da web: 53 casos escritos à mão (pagar o 1.º mês, o último, na virada do ano, quitar, estornar, acertar valores, editar, mudar o cartão, apagar, 1 cêntimo, recusas) dão o mesmo na web, na app nativa e nos serviços, e as faturas dos meses seguintes batem com a conta à mão. Nenhuma diferença. A soma dos meses acertados que não bate com o total continua a ser só um aviso, como na web.
- Provado no simulador (versão Release, conta de teste): pagar, estornar, quitar, acertar um mês, mudar o cartão de uma parcela e apagar, tudo confirmado na base de dados; uma operação sem rede, com a app fechada e reaberta, chegou uma só vez; a conta de teste ficou igual ao início. A web não mudou. Também: pequenas correções da revisão da P5b (prova do reembolso no total do dia, medidas soltas e «1 transação» no singular na app nativa).
- Em `PENDENCIAS.md` ficaram as decisões que o Gabriel pode querer tomar (por exemplo, recusar mudar o nº de parcelas abaixo dos meses já pagos).

---

## 11/11/2026 (app nativa: fase P5b, Transações e Parcelas só para ler)

- No ecrã Cartões da app nativa, por baixo da lista de contas, há agora dois separadores: Transações e Parcelas. Transações mostra tudo o que mexeu em dinheiro no mês, do mais recente para o mais antigo, por dia (com o total do dia), com pesquisa e filtros por categoria, conta e período; mostra 15 de cada vez e «Ver mais». Parcelas mostra cada compra parcelada com o círculo de progresso, o valor por mês e o que falta pagar, mais as já liquidadas numa folha à parte; tocar numa parcela abre o detalhe (próximo mês em aberto, débito direto e o valor de cada mês).
- Só serve para ler. Nas receitas e despesas do extrato, tocar abre Editar e Apagar (os mesmos da fase 4b, com as mesmas travas: o pagamento de fatura continua a editar-se e apagar-se só em Cartões). Pagar, quitar, editar e apagar parcelas e mover uma carga para despesas ficam para a fase seguinte.
- Os números são os da web: uma conta fixa com 6 compras parceladas (em curso, liquidada, uma parcela só, débito direto, valor diferente em cada mês e uma que atravessa o ano) e 4 meses de extrato, com os valores escritos à mão, dão o mesmo na web, na app nativa e nas funções de cálculo. Nenhuma diferença. Diferença de propósito: o total de um dia na app nativa é o do dia inteiro; a web só soma as linhas da página.
- Provado no simulador (versão Release, conta de teste): criei 25 registos de teste, os números de setembro, outubro e novembro conferem com a web a ler os mesmos dados, em escuro e em claro, e apaguei tudo: a conta ficou igual ao início. A web não mudou.

---

## 11/11/2026 (app nativa: correções da revisão da P5a)

- A folha deixa de poder ficar «aberta para sempre» sem se ver: se o sistema não avisar que a saída acabou, passado um segundo e meio a app dá a folha por fechada, e o link do registo volta a abrir em vez de dizer «Já há uma folha aberta». Há testes para o aviso normal, o aviso perdido, o aviso repetido e reabrir a meio.
- O link do registo tem agora um teste por cada caractere invisível recusado (marca árabe, hífen suave, junção de grafemas, preenchimento hangul e os caracteres «tag»).
- No ecrã Cartões da app nativa, as medidas e o peso da letra que estavam soltos passaram para o tema. Um pagamento antigo sem data mostra só a conta (a web desenha uma barra solta). Novos testes: pagamento maior que o devido, fatura negativa, pagamento sem data e conta renomeada no campo «de».
- Os passos dos Atalhos foram partidos de verdade para uma ação cada (18 e 34 passos).

---

## 11/11/2026 (app nativa: fase P5a, Cartões só para ler)

- O ecrã Cartões da app nativa já não diz «Em breve»: mostra, por mês, cada cartão de crédito com o que falta pagar, o estado (pago ou a pagar), o dia em que fecha e o dia em que vence, e cada conta de débito com o saldo de hoje. Tocar numa conta abre os detalhes: a fatura do mês, a do mês seguinte (em formação), o total, o pago, o que falta e a lista de pagamentos.
- Só serve para ler: não tem Pagar, Ajustar, Reabrir nem Apagar pagamento. Isso vem na P5d.
- Os números são os mesmos da web, provados com uma conta fixa de 5 contas e 4 meses (com a virada de ano), escrita à mão, que corre na web, na app nativa e na função de contas. Nenhuma diferença.
- A web não mudou. A divisão da P5 ficou em cinco partes (P5a Cartões a ler, P5b Transações e Parcelas a ler, P5c escrita das parcelas, P5d faturas, P5e transferências); os fundos passam para a P7.

---

## 11/11/2026 (app nativa: correções da revisão da P4g)

- O link do registo não atravessa a troca de conta: se A sai, se abre um link no ecrã de login e entra B, a folha não abre na B. No arranque a frio, sem ninguém com sessão, o link continua a esperar pelo login.
- Com o link, a folha do registo já não abre se QUALQUER folha da app estiver aberta (perfil, sino, mês, menus das linhas e as outras), não só o «Mais», o menu do «+» e o registo. Um alerta de confirmação aberto continua sem cobertura (anotado em `docs/movel.md`).
- O passo a passo dos Atalhos foi partido para uma só instrução por passo (o do Toque Traseiro passou a 18 passos e o da automação «Transação» a 34; os passos que juntavam duas ações foram separados e as referências entre passos acertadas).
- A leitura do link recusa mais alguns caracteres invisíveis no texto e, com mais de 20 parâmetros, não lê nenhum campo.
- Em `PENDENCIAS.md` ficou anotado, para a P15, aceitar por link só uma lista de rotas.

## 11/11/2026 (app nativa: fase P4g, link para abrir o registo rápido)

- A app nativa abre o registo rápido por um link: `finapp://registo/despesa` (e `receita`, `carga`, `despesaVeiculo`). Na versão de desenvolvimento o início do link é `finapp-dev://`. É o gatilho para o Toque Traseiro e para a automação «Transação» do Apple Pay: o Atalho abre a FinApp e a folha aparece pronta. O Atalho atual do Gabriel, que abre a versão web, não foi mexido.
- O link pode trazer `valor` (por exemplo `12,50` ou `12.50`) e `descricao` (ou `comerciante`) e a folha abre já preenchida; a pessoa confirma e toca em «Registar». O link nunca grava nada sozinho, e não escolhe categoria nem cartão.
- Tudo o que vem num link é tratado como não confiável: valor só no formato limpo e entre 1 cêntimo e 1 000 000 €; texto de até 120 caracteres, sem caracteres invisíveis; campos repetidos ou inválidos ignoram-se um a um e a folha abre na mesma. Tipo desconhecido não faz nada. Os tipos do veículo só abrem com o módulo ligado, senão aparece um aviso curto.
- Sem sessão iniciada, a app leva ao login e, depois de entrar, abre o registo pedido (o pedido caduca em 5 minutos). Com uma folha já aberta, o link não abre outra: mostra «Já há uma folha aberta.».
- Em `docs/movel.md` ficou o passo a passo, uma instrução de cada vez, para criar o Atalho do Toque Traseiro e a automação «Transação». Não foi instalado nenhum Atalho.
- Provado no simulador (versão Release, conta de teste): despesa e receita, com valor e descrição, valor inválido ignorado, tipo desconhecido sem efeito, abastecimento só com valor, segundo link com a folha aberta, e a conta ficou sem nenhum registo novo. O simulador pede um toque para aceitar links vindos de fora, por isso o link foi entregue pela própria app ao sistema; arranque a frio e segundo plano com um link externo real ficam por ver no iPhone. Nada mudou na web nem na app Capacitor.

## 11/11/2026 (app nativa: pequenas correções depois da P4f)

- No abastecimento da app nativa, um texto de kWh ou litros colado com mais de 10 caracteres já não é cortado em silêncio: fica inteiro no campo e a folha diz «kWh inválido.» (ou «Litros inválido.»).
- Dentro do código, a escolha Sim ou Não da «Recarga da frota» e do débito direto passou a chamar-se `SIM_NAO` (antes `DEBITO`, nome enganador). Nada muda no ecrã.
- Em `PENDENCIAS.md` ficou anotado que a web continua com a sua cópia da lógica do veículo.

## 11/11/2026 (app nativa: fase P4f, abastecimento e despesa do veículo)

- Na app nativa, o «+» ganhou a linha «Veículo» (só aparece com o módulo Veículo ligado, como na web). A folha deixa escolher entre abastecimento (carga elétrica, a combustível ou, no híbrido, à escolha) e despesa do veículo. No abastecimento: local, custo total ou preço por kWh ou litro, recarga da frota, kWh ou litros (que se preenchem sozinhos a partir do último preço naquele local) e cartão. A despesa leva valor, descrição, data e cartão, e fica sempre na categoria «Veículo».
- Cada registo grava UM valor na área do veículo, sem criar nenhum lançamento financeiro ao lado (a web também não): as contas do mês e as faturas leem o veículo, por isso a carga paga no cartão entra na fatura e a recarga da frota não. As contas são as da web: preço por kWh é o custo a dividir pelos kWh, e no outro modo o custo é os kWh vezes o preço, sempre arredondado ao cêntimo. Carregador grátis (custo zero) é um abastecimento válido.
- Um pouco mais exigente que a web: kWh e litros só aceitam um número escrito normalmente («12abc» deixa de valer 12) e datas que não existem são recusadas.
- Limite: sem nenhum local guardado não dá para registar uma carga (os locais criam-se no ecrã Veículo, que na nativa vem mais tarde; a web é igual).
- Prova de paridade com a web: 27 casos (carga elétrica e a combustível, híbrido, arredondamentos, custo zero, palpite, despesa e recusas) dão o mesmo pacote nas duas, letra a letra. Testes de fatura, de sem rede com a app fechada e reaberta e do desfazer.
- Provado no simulador (versão Release, conta de teste): com rede, os registos chegaram certos e o desfazer e o refazer funcionaram; sem rede ficou guardado e chegou uma só vez ao reabrir. A conta de teste ficou igual ao início. Nada mudou na web nem na app Capacitor. No iPhone não ficou instalada: a conta gratuita da Apple já tem as 3 apps.
- Registada também a decisão de que as prestações da compra parcelada ficam na mesma folha na nativa (diferença intencional da web).

---

## 11/11/2026 (app nativa: fase P4e, compra parcelada)

- Na app nativa, a folha de registo da despesa nova ganhou «À vista ou Parcelada». Parcelada pede o valor total (ou o valor de cada parcela), o número de parcelas (3x, 6x, 9x, 12x ou outro de 2 a 36), o dia do vencimento, se é débito direto na fatura do cartão (já vem certo conforme o cartão) e o intermediador. Grava UMA compra parcelada, como a web. Reembolso não se parcela.
- As contas são as da web: a soma das prestações dá sempre o total ao cêntimo, o resto da divisão fica para as primeiras prestações (55,99 em 3x: 18,67, 18,66 e 18,66) e, quando se sabe o valor da parcela, o total é a parcela vezes o número delas.
- Diferença de desenho: a web abre uma segunda folha («Prestações»); na nativa os campos ficam na mesma folha, que rola, porque seriam três folhas nativas empilhadas.
- Prova de paridade com a web: 22 casos (2, 3, 10, 12 e 36 parcelas, resto de cêntimos, um cêntimo, virada de ano, fim de mês, cartão de crédito e de débito, sem cartões e recusas) dão o mesmo pacote nas duas, letra a letra. Testes de fatura nos 3 meses seguintes, de sem rede com a app fechada e reaberta, e do desfazer.
- Provado no simulador (versão Release, conta de teste): com rede, as faturas dos 3 meses (atravessando o ano) subiram o que a conta à mão manda; sem rede, ficou guardado e chegou uma só vez ao reabrir, sem duplicar. A conta de teste ficou igual ao início. Nada mudou na web nem na app Capacitor, mas `montarRegisto` passou a partilhar duas funções pequenas com a nova lógica.

---

## 11/11/2026 (app nativa: fase P4d, reembolso e trocar o lado)

- Na app nativa, a folha de registo ganhou «Gasto ou Reembolso»: um reembolso grava o valor em negativo, na mesma categoria, e pode apontar para a despesa de que veio (as dos 30 dias anteriores à data, com a categoria escolhida primeiro). Os reembolsos já se podem editar (a trava da P4b saiu) e apagar.
- Na edição, um seletor «Despesa ou Receita» troca o lado do lançamento (classificar mal é o engano mais comum). Ao contrário da web, que faz dois passos (cria o novo e depois apaga o antigo), a nativa faz tudo de uma vez: ou grava tudo ou nada, mesmo sem rede, e um só «desfazer» volta tudo. O lançamento leva a nota; se era uma despesa com reembolsos ligados, esses reembolsos ficam soltos em vez de apontarem para uma despesa que já não existe.
- A folha passou a ser grande (rola) porque já não cabe em altura de conteúdo.
- Pequena correção de texto: o aviso de fatura e parcela tem agora uma frase para editar («Isto edita-se em Cartões...») e outra para apagar («Isto apaga-se em Cartões...»). O texto desatualizado de `Importar.tsx` sobre o «Desfazer» no menu «Mais» ficou anotado em `PENDENCIAS.md`, sem mexer na web.
- A prova de paridade com a web ganhou casos de reembolso e de troca de lado; na troca, como a web grava em dois passos, compara-se o resultado final. Testes novos de trocar o lado sem rede, com a app fechada e reaberta.
- Provado no simulador (versão Release, conta de teste): reembolso ligado, edição, troca de lado de uma despesa com reembolso (num só pacote), desfazer e refazer; sem rede, a troca ficou guardada e chegou uma só vez. Folha vista em escuro e em claro. Conta de teste limpa no fim. Nada mudou na web nem na app Capacitor.

---

## 11/11/2026 (app nativa: fase P4c, desfazer e refazer)

- A app nativa já sabe desfazer e refazer passos (criar, editar, apagar), com a mesma memória de passos da web. Sem rede, o desfazer fica guardado no telemóvel e segue quando houver ligação, uma só vez. Dois toques seguidos andam só um passo; sem histórico fica desativado.
- Corrigido um pequeno defeito do código que a web e a nativa partilham: depois de refazer tudo até ao fim, o primeiro «desfazer» não fazia nada (voltava ao estado em que já estava). Agora volta ao passo anterior. Na web nada muda de visível.
- Os botões Desfazer e Refazer NÃO apareceram na nativa, de propósito: descobri que a web os retirou do menu «Mais» em 01/11/2026 por decisão do Gabriel. Deixei a lógica pronta e testada (montá-la são duas linhas); fica para ele decidir, em `PENDENCIAS.md`.
- Também nesta ronda (alinhado com a web): apagar ajustes de reconciliação e reembolsos passou a ser possível na nativa, e o aviso de fatura e parcela diz «Isto edita-se em Cartões. Por agora, use a versão web.», porque Cartões da nativa ainda não existe.
- Provado no simulador (versão Release, conta de teste): desfazer 3 passos e refazer 3 passos com rede, na ordem certa; sem rede, criar e desfazer ficaram guardados e, com a app fechada e reaberta, o servidor recebeu cada um uma só vez e o registo ficou ausente. Conta de teste limpa no fim. Nada mudou na app Capacitor.

---

## 11/11/2026 (app nativa: fase P4b, editar e apagar)

- Na app nativa, tocar numa despesa ou receita (em Receitas, Despesas e nos últimos movimentos do Início) abre um menu com Editar e Apagar. Editar abre a mesma folha do registo, já preenchida, com «Guardar alterações»; Apagar pergunta primeiro («Apagar Café?») e é o único sítio com vermelho.
- Editar grava o registo inteiro no mesmo sítio e mantém tudo o que a folha não mostra (nota, recorrência, ligação à despesa fixa, ajuste de reconciliação). Se o registo foi apagado entretanto noutro aparelho, a folha avisa em vez de o criar outra vez. Sem rede, editar e apagar ficam guardados no telemóvel e seguem quando houver ligação, uma só vez; apagar nunca volta a aparecer por causa de um reenvio.
- Travas, como na web: pagamentos de fatura e de parcela não se editam nem apagam aqui (o aviso manda para Cartões). Reembolsos ainda não se editam (chega com a P4d) e o aviso de fatura e parcela diz «Isto edita-se em Cartões. Por agora, use a versão web.» (estão em `PENDENCIAS.md`). Apagar ajustes de reconciliação e reembolsos pode-se, como na web.
- Prova de paridade com a web alargada: 16 casos de edição e 7 de apagar correm na web e na nativa e dão o mesmo pacote, letra a letra; mais testes de editar e apagar sem rede com a app fechada e reaberta.
- Provado no simulador (versão Release, conta de teste): criar, editar e apagar com rede; sem rede, 2 pedidos ficaram guardados, a app foi fechada e reaberta e o servidor recebeu cada um uma só vez. A conta de teste ficou como estava. Não houve toques (o Simulator não corre aqui). Nada mudou na web nem na app Capacitor. O iPhone do Gabriel estava indisponível, por isso a app não ficou instalada lá.

---

## 11/11/2026 (app nativa: correção da folha grande)

- Corrigido o defeito das folhas grandes da app nativa (a lista aparecia por cima do título e sem margens). A causa era o título e a lista estarem dentro de uma caixa com margens: o sistema só ajusta bem a lista quando ela e o título estão ligados diretamente à folha. Agora estão, e as margens passaram para dentro da lista. Visto no simulador, em escuro e em claro, com duas linhas e com 12 opções: título inteiro e margens certas. Há um teste novo que fixa a estrutura. O registo de despesas e receitas continua na folha de altura ao conteúdo, que chega.
- Pequenos acertos do revisor: o registo e o menu usam os espaçamentos do tema (criado o espaço entre o rótulo e o campo) e, se o toque em «Registar» chegar sem sessão, a app avisa «A sessão terminou. Entre de novo para registar.» em vez de ficar calada (sem conta não há onde registar o erro). Nada mudou na web nem na app Capacitor.

---

## 11/11/2026 (app nativa: fase P4a, criar despesa e receita)

- O botão + da app nativa já regista: abre um menu com «Nova despesa» e «Nova receita» e depois uma folha com valor, descrição, data, categoria (ou fonte) e cartão. É a primeira vez que a nativa grava na conta. O registo fica logo guardado no telemóvel e segue para o servidor; o identificador nasce no telemóvel, por isso nunca duplica.
- Erros: valor vazio ou zero, descrição vazia, data que não existe ou cartão por escolher não gravam nada e dizem porquê, com a folha aberta e os dados mantidos. Se o servidor recusar, também. Sem rede, passados 2 segundos a folha diz «Guardado no telemóvel. Será enviado quando houver rede.» e o registo segue quando houver ligação. Um toque a mais enquanto grava não cria outro registo.
- A lógica de registar (validar, «Outros» pelo nome, cartão vazio) ficou numa função própria com testes. A web não a usa (continua com a sua cópia; passar a usá-la só se o Gabriel pedir, está em `PENDENCIAS.md`). Uma prova de paridade com 16 casos corre na web e na nativa e confirma que o que se grava é igual, letra a letra.
- Provado no simulador (versão Release, conta de teste): com rede, a despesa e a receita chegaram à conta; sem rede ficaram guardadas (2 por enviar); com a app fechada e reaberta com rede seguiram e chegaram uma só vez cada. Os registos de teste foram apagados.
- Encontrado: a folha grande do `BottomSheet` desenha o conteúdo por cima do título no simulador. O registo usa a folha de altura ao conteúdo e o defeito ficou anotado em `docs/movel.md` para investigar. Plano: a P4 ficou dividida em P4a a P4g; as cascatas de `renomear.ts` passam para a P9 e a P8, o orçamento por categoria não entra na P4. Nada mudou na web nem na app Capacitor.

---

## 11/11/2026 (app nativa: acertos da revisão da P3)

- A barra de abas e o cabeçalho da app nativa passam a ter vidro fosco (desfoque), como na web no telemóvel; o cabeçalho flutua por cima do conteúdo e só ganha vidro quando se rola. Com «Reduzir transparência» ligado no iPhone, e no Android, ficam sólidos. Os cartões e as folhas continuam sólidos. Nova dependência aprovada no plano: `expo-blur`.
- Caixa de saída: se o telemóvel não conseguir guardar a alteração, «Descartar» e «Tentar de novo» avisam e o registo não se perde nem fica duas vezes (na fila e na quarentena). «Descartar» diz que o registo se perde.
- Regra do vermelho (para o Gabriel poder reverter): passou a estar escrita em `DESIGN.md` que, em ações, o vermelho é só para apagar, mas como aviso (valor negativo, categoria estourada, número de alertas) é permitido. É só documentar o que a web já faz; se quiser outra regra, diga.
- Em `PENDENCIAS.md`: alinhar «Planejamento» da web com «Planeamento» da nativa e pôr a web a usar as contas partilhadas só se o Gabriel pedir. No plano, a exportação da quarentena passou para a P9, antes do TestFlight.
- A sombra do cartão terracota, o tamanho do texto do valor e a cor do ícone da Análise passaram para o tema da nativa.

---

## 11/11/2026 (app nativa: fase P3, estrutura e ecrãs de leitura)

- A app nativa já tem a casca de verdade: cabeçalho com a foto de perfil, o seletor de mês e o sino dos lembretes; barra de abas flutuante (Início, Receitas, botão +, Despesas, Mais); e o «Mais» com Cartões, Planeamento, Análise, Veículo, TVDE e Definições (Veículo e TVDE só aparecem se estiverem ligados). O botão + abre por agora só um aviso de que o registo chega numa próxima fase: não grava nada.
- Já se podem ver, só para ler, o Início, as Receitas, as Despesas (correntes e fixas) e o Calendário (dentro do Planeamento). Os números vêm das mesmas contas da web. Para isso, as contas que a web fazia dentro das páginas passaram a funções próprias, com testes, sem mexer em nada na web. Cartões, Análise, Veículo, TVDE, Orçamento e Metas dizem «Em breve».
- A caixa de saída passa a ver-se fora do modo de desenvolvimento: uma faixa amarela diz quantos registos faltam enviar e quantos o servidor recusou, e em Definições, Caixa de saída, cada recusado tem «Tentar de novo» e «Descartar» (pede confirmação). A mensagem de recusa aponta para esse ecrã. Ao sair da conta a app avisa se há registos por enviar.
- Conferência com a web: um teste com uma conta de exemplo confirma ~30 números dos ecrãs (resultado do mês, receitas, despesas, a pagar, categorias, médias, variações, dias do calendário) contra as contas da web escritas à mão.
- Fica por decidir: a web escreve «Planejamento» e a nativa «Planeamento»; o olho do modo discreto do cabeçalho espera pela gravação (P9).

---

## 11/11/2026 (app nativa: fase P2b, caixa de saída durável)

- Na app nativa, cada registo que se grava (despesa, receita, parcela, veículo, TVDE, fundo, evento, configuração, desfazer e importação) fica primeiro guardado no telemóvel e só depois vai ao servidor. Se não houver rede, ou se a app fechar a meio, o registo espera guardado e segue sozinho quando houver ligação, uma só vez (o identificador nasce no telemóvel, por isso reenviar nunca duplica).
- Se o servidor recusar mesmo um registo, ele não se apaga: vai para uma «quarentena» no telemóvel. Se nem a quarentena couber (aparelho cheio), o registo fica na fila e a app avisa.
- Sem rede, a folha de registo já não fica presa em «a gravar»: passados 2 segundos fecha e diz «Guardado no telemóvel. Será enviado quando houver rede.»
- Cada conta tem a sua fila. Sair da conta não apaga os registos por enviar; só seguem quando se voltar a entrar nessa conta, e nunca vão para outra conta. Apagar a conta limpa-os.
- Ficam de fora da fila, e pedem rede com um aviso claro: contribuir para um fundo, mudar o nome de categorias, fontes e locais, restaurar cópias de segurança e pagar, remover ou reabrir faturas (reenviar mais tarde podia apagar um pagamento feito noutro aparelho). Importar um extrato com pagamentos de fatura também pede rede.
- O desfazer e o refazer passam pela mesma fila e enviam só o que mudou, para um desfazer guardado não apagar o que outro aparelho gravou entretanto.
- A app nativa passa a registar na conta os erros que ninguém tratou (como a web já fazia).
- Provado no simulador (versão Release, conta de teste): com o servidor inalcançável, uma despesa fica guardada e a folha liberta-se em 2 s; fechada e reaberta a app com rede, a despesa chega ao servidor uma só vez; um erro solto aparece nos erros da conta. A despesa e o erro de teste foram apagados.
- Web e app Capacitor: nada mudou (os 2014 testes antigos passam sem alterações; há testes novos que fixam a sequência da web). Encontrado um defeito antigo da importação (dois pagamentos da mesma fatura no mesmo extrato: o segundo apaga o primeiro da lista); ficou anotado em `PENDENCIAS.md` para a P6, não corrigido.

---

## 11/11/2026 (app nativa: fase P2, login, sessão e sincronização)

- O login da app nativa é agora o de verdade: e-mail e senha, «Esqueci a senha» (a resposta é sempre a mesma, exista a conta ou não), mensagens de erro em português, botão com indicador enquanto entra e tecla Enter a avançar. Contas novas continuam a criar-se na web. A sessão fica guardada no aparelho, por isso a app abre já dentro da conta.
- A app guarda uma cópia dos dados da conta no aparelho e mostra-a ao abrir, mesmo sem rede. Guarda-a também quando vai para segundo plano. Uma faixa amarela avisa quando não há ligação (os dados são os do último acesso) ou quando a sincronização falha, e nesse caso oferece «Tentar novamente» sem apagar o que está no ecrã.
- Sair e entrar noutra conta não deixa nada da anterior: as listas, a cópia no aparelho, o rascunho de importação, o histórico de desfazer e a sincronização são limpos. Se a sessão de uma conta acabar fora da app, a cópia também não passa para a conta seguinte (a app lembra a que conta pertence a cópia). Há testes automáticos para estes casos.
- O desfazer e refazer já funciona com os dados da nativa (testado com o banco simulado). Ainda não há botões para o usar: chegam com os ecrãs de registo.
- O ecrã de prova mostra agora dados reais da conta (cartões, receitas e despesas do mês, parcelas, fundos) e o estado da sincronização. É só de leitura: nada é gravado na conta a partir da nativa nesta fase.
- A vitrine dos componentes deixou de entrar na versão de produção da app (provado ao comparar as duas versões: a de produção tem menos 30 módulos e nenhum texto da vitrine).
- O seletor da nativa já não pinta de vermelho quando falta escolher, como a web: o vermelho fica só para apagar. Quem usa o leitor de ecrã continua a ouvir o aviso.
- Nada mudou na web nem na app Capacitor.

---

## 11/11/2026 (app nativa: fase P1, componentes base)

- A app nativa ganhou os 19 componentes base, copiados da TVDE Pro e adaptados à FinApp: botão (5 estilos, 3 tamanhos), página, folha, aviso, confirmação, campos de dinheiro, escolha de data, de mês e de categoria, seletor, indicador, lista de lançamentos, linha com menu, menu de ações, estado vazio, esqueleto de carregamento e avatar. Ficam em `movel/componentes/` e usam só as cores, tamanhos e cantos do tema, em claro e em escuro.
- As folhas são as folhas nativas do iOS (arrastar para fechar, véu e teclado vêm do sistema). Testado no simulador: abrem, empilham-se umas sobre as outras, fecham, e um alerta pedido ao fechar uma folha aparece bem.
- Dois defeitos apanhados no simulador e já corrigidos: uma linha do calendário partia-se em 6 dias em vez de 7, e uma folha com rolagem deslocava o conteúdo por cima do título (por isso a folha que ajusta a altura não rola; listas longas usam a folha grande).
- O dinheiro nos campos entra sempre em cêntimos inteiros, com a mesma regra da web (cada dígito entra pela direita).
- Há uma vitrine só na variante de desenvolvimento (botão «Abrir vitrine» no ecrã de prova) para ver todos os componentes, com troca de tema claro e escuro.
- Corrigido um comentário desatualizado em `movel/substitutos/persistenciaAdiada.native.ts`.
- Nada mudou na web nem na app Capacitor.

---

## 11/11/2026 (app nativa: fase P0, a fundação)

- Nasceu a pasta `movel/` com o projeto da FinApp nativa (React Native com Expo), copiado da TVDE Pro e adaptado. A app Capacitor de hoje não foi tocada e continua a funcionar igual.
- A versão de desenvolvimento chama-se «FinApp Dev» (`com.gabriel98pt.finapp.dev`) e convive no iPhone com a FinApp atual.
- A app nativa já faz login a sério com a conta e mostra o dia de hoje, o mês atual e o total da fatura de cada cartão de crédito, calculados pela mesma lógica da web (a pasta `src/utils` é partilhada).
- Prova da leitura de PDF: uma página escondida dentro da app lê um extrato de teste com o mesmo leitor de PDF da web e entrega as linhas ao leitor do ActivoBank que já existe.
- A configuração pública do Firebase passou para um ficheiro próprio (`src/services/firebaseConfig.ts`) para a web e a nativa usarem a mesma. A web fica igual.
- Verificações automáticas novas para `movel/` na integração contínua (lint, tipos, testes e exportação). Documentação nova em `docs/movel.md`.

---

## 11/11/2026 (plano da app nativa)

- Decidido pelo Gabriel: a FinApp vai ser reescrita como app nativa em React Native, com SwiftUI para widgets e para registar pagamentos do Apple Pay. Foi escrito o plano em `docs/planos/migracao-react-native.md` (16 fases, riscos e perguntas abertas). Nenhum código mudou; a app atual continua igual.
- Anotada em `PENDENCIAS.md` a ideia de ligar a TVDE Pro à FinApp (líquido da semana), para pensar mais tarde.

---

## 10/11/2026 (organização igual à TVDE Pro)

- A pasta de funções de cálculo (`src/utils/`) deixou de ser uma lista única de 90 ficheiros e passou a ter 10 pastas por assunto (dinheiro, cartões e parcelas, lançamentos, análise, importação e outras). Nada mudou no que a app faz; os 2014 testes continuam a passar.
- Os ficheiros de pré-visualização só para desenvolvimento foram para `src/dev/`.
- Novos agentes de trabalho (programador, revisor, conselheiro e explorador), copiados da TVDE Pro e adaptados, em `.claude/agents/`.
- Novos `DESIGN.md` (resumo do design) e `docs/lancamento-app-store.md` (lista do que falta antes de enviar às lojas). Mais regras no `CLAUDE.md`.

---

## 07/11/2026 (documentação organizada)

- **O projeto passa a ter um `CLAUDE.md` e uma pasta `docs/` organizada**, como a do TVDE Pro: o resumo para trabalhar, o índice, e um ficheiro por assunto (arquitetura, dados, telas, componentes, estilos, testes, iOS, glossário e outros). Nenhuma funcionalidade foi mexida; só documentação.
- **Arrumada a formatação de 4 ficheiros** (a barra de baixo das folhas, o balão de opções, o puxar para atualizar e um texto de design), para a verificação automática voltar a passar. A app faz exatamente o mesmo.
- **As 34 capturas de ecrã de teste deixaram de estar no repositório.** Continuam no teu disco, na mesma pasta; só deixam de ser guardadas no git.
- **Apagados 4 ícones antigos** (versões 2 e 3), que a app já não usava. O ícone atual (versão 4) fica igual.
- **Documentos antigos arrumados** (o relatório de auditoria, as equipas de auditoria e os registos de trabalho de fases passadas) na pasta `docs/arquivo/`. Nada foi apagado.
- **O arranque da pré-visualização (`launch.json`) passa a ficar guardado no projeto**, e o registo da extensão `grill-me` deixa de aparecer como ficheiro por guardar.
- **O `README.md` passa a apontar para a documentação dividida por assunto** (`docs/README.md` e `CLAUDE.md`), sem o número de abas errado nem os marcos já cumpridos. A linha do período do `HISTORICO.md` também foi atualizada.
- **Nota no documento de análise da barra de baixo e do topo**, a explicar que a curva de animação `--ease-spring` foi trocada por `--ease-mola`. Só texto.
- **Decidido manter 3 tamanhos de letra fora da escala** (13 nas pílulas e nos seletores de segmento, 17 nos títulos de secção) como exceções aceites, e isso ficou escrito na documentação. A app não muda.
- **Confirmado que o botão pequeno ter letra mais pequena é de propósito**, igual à TVDE Pro, e ficou escrito na documentação. A app não muda.
- **A regra «ecrã de telemóvel = até 767px» passou a estar escrita num só sítio** (antes estava repetida no registo rápido e na folha ancorada). Nada muda no que se vê.
- **Apagadas 4 funções que ninguém usava** (duas de apagar parcela e despesa fixa, uma de ler o dia de uma data e uma de listar o mês do veículo). A app faz o mesmo.
- **Explicado nos documentos o que querem dizer os comentários «seção X.Y»** do código: referem o spec original da reescrita, que está só no teu disco. Nada mudou no código.
- **Retiradas as 3 imagens de pré-visualização da instalação pelo browser** (mostravam o desenho antigo) e a lista que as referia no `manifest.json`. A app instalada e no iPhone não muda.
- **Confirmado que a cota diária do Copiloto conta o dia em UTC de propósito** (o servidor não sabe o fuso de cada pessoa), como o comentário do código já explica. Nada mudou.
- **Decidido deixar a regra de segurança do site em modo aviso por agora**, porque o foco é a app no iPhone. Nada mudou.
- **Escrito nos documentos por que razão os serviços falam com as stores** (guardar o estado antes de gravar, para o desfazer, e receber os dados do Firebase). Nada mudou no código.
- **Escrito o documento das migrações** (`docs/migracoes.md`): como a app trata dados antigos e as regras para mudar o formato dos dados sem perder nada, para o iPhone e para o Android. Só texto.
- **Medida uma vez a cobertura de testes de toda a app** (77,5% das linhas; os hooks são o ponto mais fraco, com 44%) e escrita em `docs/testes-e-ci.md`. A medição normal continua só na lógica, de propósito. Nada mudou na app.
- **Novos testes para três partes do iPhone**: a sincronização da conta, o arrastar da folha para fechar e o puxar para atualizar. São 29 testes novos (ao todo 2014), e a cobertura dos hooks subiu de 44% para 72%. A app não mudou.
- **Bibliotecas atualizadas para as versões seguras** (o Firebase passou de 12.16 para 12.19 e várias ferramentas de teste). Os avisos de segurança do npm baixaram de 32 para 22; ficam 4 de uma peça do Firebase que a app não usa. Testado com entrada na conta e sincronização.
- **Escrita a lista de tudo o que é específico do iPhone** em `docs/ios-e-deploy.md` (zoom, entalhe, teclado, gestos de dedo, login), para o Android entrar mais tarde sem refazer a app. Só texto.

---

## 02/11/2026 (app nativa no iPhone)

- **O FinApp passa a existir também como app nativa de iPhone**, feita da mesma
  forma que a do TVDE Pro (Capacitor). Por agora corre no simulador do Mac; para
  o iPhone físico falta pôr a conta Apple no Xcode.
- **O arranque ficou mais leve.** O login deixou de preparar o acesso por popup
  (Google e afins), que o FinApp não usa. Dentro da app nativa isso deixava o
  ecrã vazio; no site, a sessão aparece mais depressa.
- **Na app nativa a página já não amplia ao tocar num campo.** Antes, ao
  escrever, a página ficava maior que o ecrã, com barras de rolagem nos dois
  sentidos e o topo escondido debaixo da câmara depois de fechar o teclado.
- **Na app nativa não aparecem barras de rolagem**, nem na página nem nas
  listas e folhas. No site fica tudo como estava.

## 01/11/2026 (perfil e menos botões)

- **Botão de perfil no topo.** Um círculo à esquerda de «FinApp», em todos os
  tamanhos de ecrã, com a tua foto ou as iniciais do nome (sem nome, a 1.ª
  letra do e-mail). Ao tocar abre um menu pequeno com «Minha conta» e
  «Definições».
- **«Minha conta»** é uma folha nova: escolher, trocar ou remover a foto,
  nome (opcional), e-mail (só leitura), e ainda Trocar senha, Sair e Apagar
  conta — que saíram das Definições. A foto é reduzida no próprio aparelho
  (200×200, até 30 KB) e fica guardada na tua conta.
- **Definições saíram da barra lateral e do menu «Mais».** Passam a abrir só
  pelo perfil.
- **Desfazer e Refazer saíram da barra de baixo e da barra lateral.** Só o
  «Desfazer importação» continua a existir, na própria importação.
- Em telemóveis muito estreitos o «FinApp» do topo fica um pouco mais pequeno
  para não bater no mês.

## 31/10/2026 (tudo alinhado e botões iguais)

- **Mesmas colunas em todas as abas.** Em ecrã grande (a partir de 1024px) todas
  as páginas ficam em duas colunas: o resumo à esquerda e a lista à direita.
  Cartões já não corta nomes no iPad na vertical.
- **Listas sempre dentro de um quadro**, com o mesmo fundo e cantos dos outros
  cartões. O título, a ordem e o «+» ficam na mesma linha, dentro do quadro.
  Correntes/Fixas, Mês/Semana e as abas do Veículo e da TVDE passaram para o
  topo da coluna da lista. No telemóvel a ordem é a de sempre.
- **No Mac o conteúdo pára nos 1200px e fica ao centro**, para o nome não ficar
  longe do valor.
- **Botões iguais em toda a app.** O mesmo tipo de botão tem sempre o mesmo
  aspeto: o «+» de adicionar (escuro, quadrado), o círculo bege para filtrar,
  ordenar e ações, a pílula bege com texto (Esconder, Importar, Liquidadas,
  Contribuir, Adicionar…), o link «Ver todos», o botão principal das folhas e o
  de perigo. Está tudo definido num só sítio (o componente `Botao`), por isso
  mudar o aspeto de todos de uma vez é simples. É uma versão provisória.
- O «+» das Despesas e das Receitas fica sempre ao lado do título da lista,
  também no iPhone. Ordenar passou a ser só um ícone; a ordem atual vê-se ao
  abrir.
- Em «Últimos 12 meses» os valores já não se colam uns aos outros.

## 31/10/2026 (seletor de mês junto ao botão)

- No iPad e no Mac (a partir de 768px), escolher o mês abre uma caixinha colada
  ao nome do mês, em vez de uma folha no fundo do ecrã. Já não é preciso levar
  o rato do topo até ao fundo da janela. Fecha com Esc, com um clique fora ou
  ao escolher o mês. No iPhone continua a folha que sobe de baixo.
  A caixa fica centrada por baixo do nome do mês.

## 31/10/2026 (mesmas palavras em todo o app)

- Cartões, Despesas, Parcelas, Veículo e Importar passam a usar as mesmas
  palavras: «A pagar» (no lugar de «Pendente», «Em aberto» e «Por pagar»),
  «Pago» e «Liquidada» (no lugar de «Quitada»).
- Fatura do cartão: «Ciclo» passa a «Compras de <mês>», «A pagar» passa a
  «Total» e «Restante» passa a «Falta pagar».

## 30/10/2026 (revisão de textos e comportamento)

- Despesas: o rodapé da lista passa a «Soma das despesas do dia a dia», para
  não se confundir com o «Total do mês» (que inclui fixas, parcelas e
  veículo).
- Veículo: kWh e litros sempre com 2 casas decimais (na lista e no palpite a
  partir do custo); o estado vazio dos km diz «Anote os km de cada viagem ou
  semana.»; uma carga a combustível aparece como «Carga» no extrato.
- TVDE: «Faturamento» passa a «Faturação» e as gorjetas dizem «(não entram
  no lucro)», em vez de «(anotação)».
- TVDE: os cartões passam a «Lucro (sem testes)» e «Líquido» — o primeiro
  diz que não conta as semanas de teste, o segundo já é o lucro menos a
  Segurança Social.
- Planejamento → Orçamento: quando os tetos das categorias somam mais do que
  o total definido aparece por baixo dos números «Passou do total em € X».
  Sem conflito não aparece nada.
- Planejamento → Orçamento: o primeiro cartão passa de «Total» a «Total dos
  tetos», para não se confundir com o total do mês (a escolha guardada em
  Definições continua a funcionar).
- Cartões: um pagamento parcial de fatura já conta, na proporção, a parcela
  em débito automático no mês em que o dinheiro saiu (antes só aparecia
  quando a fatura era quitada). Ao quitar conta só o que falta; remover um
  pagamento remove o que ele contou.
- Veículo: a carga ganha o interruptor «Recarga da frota». Quando ligado, a
  recarga fica registada mas não entra no gasto, nas faturas, no saldo das
  contas, no extrato nem na sugestão de recarga própria do TVDE.
- Transações: o pagamento de uma fatura de cartão traz a etiqueta «Pagamento
  de fatura» na linha, em vez da categoria «Cartão de Crédito».
- Calendário: os dias dos meses vizinhos que aparecem na grelha (por exemplo
  1 de novembro a ver outubro) passam a mostrar os pontos e os vencimentos
  desse dia, como os totais já contavam.
- Calendário: o cartão «Vence em 7 dias» passa a «Vence até dd/mm» (a janela
  sempre começou hoje e acabava na data que já aparecia por baixo; agora a
  data está logo no título).
- Planejamento → Metas: num mês que ainda não começou o selo da meta diz
  «Ainda não começou» (antes dizia «Fora da meta», como se já tivesse
  falhado).
- Planejamento → Metas: a taxa de poupança mostra «—» quando o mês não tem
  receitas (antes mostrava 0%, que se lê como «não poupou»). Em défice
  continua 0%.

## 29/10/2026 (revisão técnica: pequenas correções)

- **"Últimos 12 meses" (Metas) e "Últimos 6 meses" (Início) passam a bater com
  o "Poupado (12m)".** A tabela mensal contava as parcelas e fixas pelo
  calendário e o cartão "Poupado (12m)" pelo dinheiro que realmente saiu — num
  exemplo, um mês com 2.000,00 de salário e uma parcela por pagar dava 1.900,00
  na tabela e 2.000,00 no cartão. Agora a tabela usa o mesmo cálculo do cartão
  e do quadro "Resultado do mês": só o que saiu do bolso conta, no mês em que
  saiu.
- **Análise: as semanas e os "maiores gastos" passam a somar o mesmo que o
  total do mês.** O total vinha do dinheiro que realmente saiu no mês (como no
  Início), mas as barras das semanas contavam as compras pelo calendário de
  parcelas e fixas — num exemplo o total dava 50 e as semanas somavam 250. Agora
  tudo usa o dinheiro que saiu: uma parcela paga pela fatura aparece no mês em
  que a fatura foi paga, e o pagamento da fatura em si nunca conta como gasto.
- **Veículo: kWh e litros com vírgula.** Na lista de abastecimentos uma carga de
  12,5 kWh aparecia como "12.5 kWh" (com ponto), ao contrário do formulário,
  que já usava vírgula. Agora aparece "12,5 kWh".
- **Despesas: sem "€ 0,00" no cabeçalho do dia.** Um dia em que todos os
  lançamentos são espelhos de fixas ou parcelas (que já contam no total do mês
  de outra forma) mostrava "€ 0,00" ao lado de linhas com valor. O total do
  dia só aparece agora quando há 2 ou mais lançamentos que entram na soma.

## 29/10/2026 (pesquisa e período nas Transações)

- **Pesquisar transações pela descrição.** Em Cartões há agora um campo de
  pesquisa por cima da lista de Transações: escreve-se parte do nome (sem
  importar maiúsculas nem acentos) e a lista mostra só o que bate, olhando
  também para a nota de cada movimento.
- **Filtro por período**, dentro do mês que está a ser visto: "De" e "Até"
  na janela de filtros, que já tinha categoria, receita/despesa e conta.
  Tudo se combina.
- **Limpar tudo:** aparece ao lado da contagem ("2 de 14 transações") assim
  que há pesquisa ou filtro, e repõe a lista inteira de uma vez.

## 29/10/2026 (Calendário dentro do Planejamento e acertos em Cartões)

- **O Calendário passou a ser uma aba do Planejamento**, ao lado de Orçamento
  e Metas. O menu fica com 9 entradas e o link antigo e o atalho do Início
  continuam a levar lá.
- **Definições:** a escolha do "número em destaque" deixou de oferecer
  Cartões, Transações e Parcelas, que já não têm esses números. Quem tinha uma
  escolha guardada para elas não perde nada: fica simplesmente sem efeito.
- **Cartões:** nos ecrãs grandes o botão Importar some (o quadro tracejado já
  faz esse papel); o título de Parcelas tem os botões na mesma linha e os
  totais por baixo; entre 768 e 1100px a coluna da esquerda é mais larga e o
  valor mensal de uma parcela nunca é cortado (encurta-se o nome do cartão).

## 29/10/2026 (Cartões ganha Transações, Parcelas e Importar)

- **Menos separadores.** Transações, Parcelas e Importar deixaram de ser
  páginas: vivem dentro de Cartões. O menu passa de 13 para 10 entradas. Os
  links e atalhos antigos continuam a funcionar e levam à secção certa.
- **Cartões e contas em linhas finas**, sempre no topo, com um botão
  Esconder/Mostrar que o app lembra. Crédito mostra a fatura e as datas de
  fecho e vencimento, quando existem; débito mostra o saldo de hoje.
- **No iPhone**, por baixo ficam as abas Transações e Parcelas. **No iPad e
  Mac** não há abas: à esquerda cartões, parcelas e um quadro de importar
  (arrasta-se o ficheiro), à direita as transações.
- **Parcelas** num formato novo: círculo 3/6, nome, "cartão · valor/mês" e à
  direita quanto falta pagar.
- **Importar** é um botão pequeno ao lado do título. Abre uma janela com a
  mesma revisão de sempre — nada entra sem confirmar.

## 29/10/2026 (valor com sinal de mais na importação)

- **Corrigido: linha do extrato descartada quando o valor vinha com "+".**
  `parseMoney` sabia tirar um "-" do início de um valor, mas não um "+" — e
  tanto o parser de texto livre (que lê extratos de PDF reconstruídos) como o
  de CSV já previam esse sinal no próprio padrão de busca do valor. Um
  extrato de banco digital que marca os créditos com "+" (ex. "+54,32") fazia
  `parseMoney` devolver `null` por causa do "+" sobrando, e a linha inteira
  era descartada em silêncio — a transação simplesmente não entrava no
  extrato importado. Agora um "+" no início é descartado, igual ao "-", sem
  mudar o sinal. Teste novo em `money.test.ts`.

## 28/10/2026 (campo de dinheiro com saldo negativo)

- **Corrigido: ajustar o saldo de uma conta no vermelho.** Quando o saldo
  calculado era negativo, o campo "Ajustar saldo" vinha preenchido com o valor
  negativo e partia: o sinal de menos nunca saía, ao apagar tudo ficava sempre
  um "−0,01" e ao escrever um 8 aparecia um valor sem sentido. Agora apagar
  leva mesmo ao campo vazio e, depois de vazio, escrever 8 dá 0,08. Escrever
  sobre um valor negativo continua negativo. Gravar um saldo certo (por
  exemplo 120,00 com o calculado em −50,00) já funcionava e ficou com teste.
  Não há tecla para escrever valores negativos — só deixou de partir.

## 28/10/2026 (grelha alinhada nos ecrãs largos)

- **Tudo alinhado.** Nos ecrãs grandes (a partir de 1024px) as páginas usam
  uma grelha de 12 colunas: cada cartão ocupa uma largura fixa (metade, dois
  terços e um terço, ou um terço cada), por isso as bordas da esquerda e da
  direita alinham de cima a baixo e os cartões da mesma fila têm a mesma
  altura. Entre 768 e 1023px são 2 colunas; no telemóvel nada mudou.
- **Início e Análise.** Na Início, o aviso de categorias passa para uma faixa
  por cima, o Resultado e o A pagar ficam lado a lado, os Últimos movimentos
  com as Categorias e o Copiloto numa faixa no fim. Na Análise, a taxa e a
  comparação com a média ficam à esquerda e o gráfico ocupa as duas alturas.
- **Páginas de lista** (Despesas, Receitas, Transações, Parcelas, Cartões,
  Veículo e TVDE): um painel à esquerda com o resumo e os controlos, que fica
  colado por baixo do cabeçalho enquanto a lista rola, e a lista à direita.
  Calendário, Planejamento e Importar usam a grelha de 12 (Importar na revisão:
  lista e editor em duas metades). Definições, que é um formulário, fica
  centrada com no máximo 720px.
- **Largura.** O conteúdo pára nos 1320px, encostado à barra lateral, e o
  cabeçalho acompanha. A barra lateral começa agora no topo do conteúdo, e o
  botão "+" é terracota e maior do que a aba selecionada.
- **Pequenos acertos.** Os sinais de menos passam a ser o "−" de verdade ("−8%",
  "−€ 731"), a taxa de poupança da Análise mostra valores negativos, e as
  Metas passam a contar a taxa pelo dinheiro que de facto entrou e saiu, como
  a Início.

---

## 27/10/2026 (página Análise)

- **Nova página Análise.** Fica no menu "Mais" do telemóvel e na barra lateral
  dos ecrãs grandes, a seguir ao Planejamento. Mostra, para o mês escolhido no
  cabeçalho e para os últimos 3, 6 ou 12 meses: a taxa de poupança (num anel,
  com a média do período), as receitas e as despesas mês a mês em duas linhas,
  o mês contra a sua média, o gasto de cada semana, as maiores categorias mês
  a mês e os três maiores gastos do mês.
- **Os números são os de sempre.** Receitas e despesas de cada mês são as do
  "Resultado do mês" da Início, a taxa de poupança é a do Planejamento e a
  média é a mesma das "Média (3 meses)": nada foi calculado de outra maneira.
- **Setas além da cor.** Os pequenos sinais de variação levam ▲ ou ▼ e, em
  vez de só vermelho ou verde, têm o texto "pior" ou "melhor" para quem usa
  leitor de ecrã. Gastar mais do que a média é pior; receber mais é melhor.
- **Com pouco histórico** a página mostra o que dá (a taxa, as semanas, as
  categorias) e esconde as comparações; sem nada, mostra um aviso.
- **Limpeza.** Saiu o ficheiro antigo que dava ao botão "+" a cor de cada
  página; o "+" é preto (creme no escuro) em todo o lado.

---

## 27/10/2026 (visual novo "vidro claro e terracota" na app toda)

- **Cores novas.** O fundo passou a creme quente com manchas suaves (e, no
  escuro, a um castanho-café), os cartões a vidro claro e o destaque do app
  inteiro a terracota. O laranja deixou de ser só do TVDE, que passou a usar o
  azul do app TVDE Pro. O verde continua só para receitas e valores
  positivos, agora num tom menta. Os textos foram medidos para ler bem
  (contraste de pelo menos 4,5:1) nos dois temas; alguns tons ficaram um passo
  mais escuros do que na prévia por causa disso.
- **Vidro.** Os cartões são brancos e translúcidos no telemóvel e só ganham
  o efeito fosco em ecrãs a partir de 768px (e há versão sólida para quem não
  suporta ou pede menos transparência).
- **Navegação nova.** No iPhone, a barra de baixo é uma pílula flutuante só
  com ícones, com a aba ativa num círculo branco e o "+" preto ao centro. No
  iPad e no computador, a barra lateral é uma pílula vertical de ícones, com o
  nome a aparecer ao passar o rato ou ao navegar pelo teclado. As abas e o
  "Mais" são os mesmos de antes.
- **Cabeçalho** no tom do próprio fundo, sem a faixa branca.
- **Início.** O "Resultado do mês" é agora o cartão de destaque em terracota
  com letras brancas; as outras secções são cartões de vidro. Nos ecrãs
  grandes fica em três colunas, com o "Perguntar ao Copiloto" por baixo do
  "A pagar".
- **Todas as outras telas** (Despesas, Receitas, Transações, Parcelas, Cartões,
  Calendário, Planejamento, Veículo, TVDE, Definições, Importar, Login, folhas
  e janelas de confirmação) passaram para o mesmo desenho: cartões de vidro,
  cantos mais redondos, botões principais pretos (cremes no escuro),
  abas em pílula, estados com um sinal além da cor (✓ Pago, ◷ Pendente) e
  barras de progresso em terracota.
- **Nada mudou no que a app faz nem nos textos.** Ficou de fora, de propósito:
  gráficos, página de análise, seletor Semana/Mês/Ano e "Exportar".

---

## 27/10/2026 (fase 2 do visual novo: números em linhas, Despesas, Receitas e Transações)

- **Os números pequenos do quadro viraram linhas.** Em vez de três colunas
  apertadas, cada número secundário ocupa uma linha: o nome à esquerda (com o
  detalhe pequeno por baixo) e o valor à direita, com um fio fino entre elas.
  O nome quebra em duas linhas se for comprido e já nada fica cortado, nem a
  320px ("Abastecimentos", "Líquido (− Seg. Social)"). O valor nunca quebra.
- **Textos mais curtos.** "vs mês passado" passou a dizer "vs setembro" (o mês
  por extenso) com "era € 260,99" por baixo; a escolha do número em destaque
  continua a funcionar como antes. A "Média (3 meses)" só leva texto quando há
  menos de 3 meses de dados ("só 2 meses de dados"). Em Receitas, "Maior
  fonte" mostra "Salário · 73%".
- **O total do dia só aparece com 2 ou mais movimentos.** Com um movimento só,
  o dia mostra só a data, porque o total repetia o valor da linha.
- **Despesas e Receitas sem cartões.** Cada parte da página é uma secção com
  título de 17px, 12px até à lista e 36px até à secção anterior. Despesas
  (Correntes) ganhou o título "Movimentos"; Receitas, "Lançamentos". O botão
  Adicionar de Receitas passou para a linha Mês/Semana. O aviso de lista vazia
  e o de falha de sincronização perderam a caixa, em todas as telas.
- **Ordenar ficou discreto.** Em vez da fileira de quatro botões com caixa, a
  ordem atual aparece à direita do título ("Mais recentes ⌄"). Tocar abre as
  quatro opções (a mesma folha da tela Parcelas). Escolher passa a custar dois
  toques em vez de um.
- **Transações em secção, por dia.** O extrato deixou de ser uma pilha de
  cartões: linhas finas com ícone neutro, agrupadas por dia ("Quinta, 16 jul"),
  e o total do dia é o líquido (o que entrou menos o que saiu), só com 2 ou
  mais movimentos. A data deixou de se repetir em cada linha. As saídas mostram
  "−" sem vermelho; as entradas, "+" em verde.
- Conferido no Chrome a 320px e 390px, nos temas escuro e claro. Não foi
  testado no Safari.

## 26/10/2026 (fase 1 do visual novo nas outras telas)

- **Os números de cada tela agora ficam num quadro só.** Em Receitas, Despesas,
  Planejamento, Cartões, Veículo, Parcelas, Transações, Calendário e TVDE, os
  quatro cartõezinhos de números viraram um único quadro, no estilo do
  "Resultado do mês" da Início: um número grande e os outros em colunas
  pequenas por baixo, separadas por fios finos. Acabou o corte para 2 números
  no telemóvel — aparecem todos. A cor do número (vermelho, verde, amarelo,
  laranja no TVDE) continua a dizer o que é, mas já não há fundo colorido.
- **Você escolhe qual número fica grande.** Em Definições, "KPIs no telemóvel"
  virou "Número em destaque": uma escolha por tela. Quem já tinha escolhido
  2 números mantém o primeiro deles em destaque; quem nunca escolheu fica com
  o primeiro da tela. A escolha antiga continua guardada, não foi apagada.
  Calendário e TVDE mostram sempre o primeiro em destaque. A Início saiu
  dessa lista, porque já não tem esses números.
- **Listas de despesas e receitas por dia.** Quando a lista está ordenada por
  data, os lançamentos aparecem agrupados por dia, com "Sexta, 24 out" à
  esquerda e o total do dia à direita (o total do dia não conta o pagamento de
  fatura nem o espelho de parcela, igual ao total de baixo). Ordenando por
  valor, a lista continua corrida, como antes. As linhas perderam o cartão:
  ícone de 32px, texto, valor à direita e um fio fino entre elas. Só o
  dinheiro que entra leva "+" e verde; despesa é o valor simples. As despesas
  fixas e as listas do Veículo ganharam o mesmo desenho de linha.
- **Títulos e controles.** O título de cada página ficou grande (28px) e os
  títulos de secção seguem o da Início. As abas (Correntes/Fixas,
  Orçamento/Metas, as do Veículo e do TVDE) viraram um controle segmentado
  com a aba ativa em branco; "Mês/Semana" virou duas pílulas. Nada mudou no
  comportamento deles.

## 26/10/2026

- **Início, segunda rodada de ajustes.** O botão de tema claro/escuro saiu do
  cabeçalho e no lugar dele entrou o olho de "ocultar valores" (o mesmo
  interruptor do Modo discreto em Definições; o tema continua em Definições →
  Aparência). Agora o Modo discreto também borra o resultado do mês, os totais,
  os valores de "A pagar" e dos últimos movimentos. Cada secção mostra no
  máximo 4 itens e tem "Ver todos" ao lado do título ("A pagar" leva ao
  Calendário). "Onde foi o dinheiro" passou a se chamar "Categorias". Os
  títulos ganharam mais respiro em relação às listas, e em "A pagar" o total
  foi para uma linha logo abaixo do título ("€ 307,33 em 2 pagamentos"),
  somando todos os pagamentos do mês, não só os 4 que aparecem.

- **Despesa fixa e parcela no cartão de crédito não são mais contadas duas
  vezes.** Uma despesa fixa paga com cartão de crédito já está dentro da
  fatura; antes ela aparecia também sozinha em "A pagar" e no Calendário,
  somando o mesmo dinheiro duas vezes. Agora só a fatura aparece (o mesmo vale
  para parcela em débito automático). Fixa ou parcela sem cartão, ou em cartão
  de débito, continua aparecendo normalmente.

- **Início novo: menos números soltos, mais o que importa.** A página inicial
  foi refeita. No topo fica um quadro grande com o **resultado do mês**
  (receitas menos despesas) e uma barra que mostra quanto do dinheiro entrou e
  quanto saiu; embaixo dele, os totais de receitas e despesas, que levam às
  telas delas. Se alguma categoria está perto do limite do orçamento, aparece
  só uma linha discreta em amarelo com os nomes. Depois vêm **"A pagar este
  mês"** (o que ainda falta pagar: fixas, parcelas e faturas), **"Onde foi o
  dinheiro"** (as 4 maiores categorias de gasto, no lugar da pizza, com "Ver
  todas" para a lista completa) e **"Últimos movimentos"** (os 4 mais
  recentes). O Copiloto virou um botão de uma linha que abre o Copiloto. Saíram
  da página os quatro cartões de números (incluindo "Poupança"), a pizza e o
  gráfico dos últimos 6 meses — os cálculos continuam iguais, só mudou o jeito
  de mostrar. Uma parcela no débito automático do cartão não aparece mais na
  lista "A pagar" junto com a fatura: o valor dela já está dentro da fatura, e
  antes seria contado duas vezes.

- **Cabeçalho mais fácil de tocar.** O seletor de mês virou uma pílula com
  contorno e as setas dentro, e os botões de tema e de lembretes ficaram
  redondos e um pouco maiores, com o ícone mais nítido. Como o cabeçalho é o
  mesmo em todas as telas, a mudança aparece em todas; nada foi acrescentado
  nele.

## 11/10/2026

- **Parcelas: agora dá para corrigir também o valor de um mês já pago.** Antes,
  em "Ajustar valores por mês", os meses já pagos ficavam travados. Agora
  todos os meses podem ser ajustados — e quando o mês já foi pago, a despesa
  correspondente em Despesas é corrigida junto, com o mesmo valor, para as
  duas nunca ficarem diferentes. O mesmo vale para "Usar valor automático".
  Nas compras em débito automático no cartão não existe essa despesa (o valor
  vem na fatura), então ali o ajuste só muda o cálculo da parcela — e a tela
  avisa isso por baixo do mês.

- **Parcelas: dá para ajustar o valor de cada mês antes de pagar.** A Klarna (e
  serviços parecidos) às vezes cobra parcelas diferentes umas das outras — uma
  compra de €160,75 em 3 vezes veio €53,33 + €53,71 + €53,71. O app dividia
  sempre o total em partes iguais, então a despesa criada ao pagar o mês saía
  com o valor errado. Agora, no menu de cada compra parcelada, há "Ajustar
  valores por mês": mostra todos os meses do plano, deixa mudar o valor dos
  que ainda não foram pagos e voltar ao valor automático quando quiser. Os
  meses já pagos aparecem só para consulta (mudar ali não corrigiria a
  despesa que já foi lançada). No fim, a folha compara a soma dos meses com o
  total da compra e avisa se não baterem — só um aviso, para pegar um número
  digitado errado, nunca impede de salvar.

## 06/10/2026

- **Importar: campo "Nota" removido da linha de revisão.** O app já não tem campo
  separado de nota nos lançamentos (a descrição é um campo só, desde 30/08 e 01/09),
  então este era um campo sobrando. Os campos de tipo, conta e categoria agora
  ficam alinhados pelo topo, sem o espaço vazio que a nota deixava no fim do editor.

- A revisão da tela Importar extrato foi reorganizada. Primeiro escolhe-se o
  extrato ("Carregar arquivo", ou "Colar texto", que só abre a caixa de texto
  quando é escolhido). Depois as linhas aparecem agrupadas pelo que precisam:
  "Atenção" (falta conta, falta kWh, sem categoria…) aberto, "Duplicatas" e
  "Prontos" fechados. No topo, "N revisar · N duplicatas · N novos · N
  prontos" mostra o resumo e também serve de filtro. Cada linha ficou
  compacta (nome, data, valor) com o que falta escrito por baixo, em
  vermelho quando impede de importar e em amarelo quando é só aviso. No
  computador, a lista fica à esquerda e a linha escolhida abre num painel à
  direita, a usar a largura toda; no telemóvel a linha abre por baixo dela,
  uma de cada vez. Os campos têm nome fixo ("Tipo", "Conta ou cartão",
  "Categoria"/"Fonte") e o erro aparece no próprio campo. Uma linha sem
  categoria mostra "Sem categoria" em vez de "Outros" (ao gravar continua a
  entrar como "Outros", como antes). Numa duplicata aberta vê-se o "Novo no
  extrato" ao lado do "Já registado". Em baixo, uma barra fixa diz quantos
  entram e quantos ficam de fora, com o botão "Importar N" — o número é
  exatamente o que vai ser gravado, e o botão trava (dizendo quantas linhas
  faltam completar) enquanto houver algo por preencher. Apagar um lançamento
  já registado deixou de ser uma caixinha marcada com um toque: agora é um
  botão à parte, "Excluir o existente…", que pede confirmação própria; e a
  confirmação final mostra separado o que fica de fora (não é importado) e o
  que vai ser excluído. Depois de importar, a faixa de sucesso tem um botão
  "Desfazer".
- Rodada de correções na tela de Importar extrato. No resumo antes de
  gravar, o botão "Importar agora" subia por cima da lista do resumo — agora
  fica no fim, onde deve. O aviso "importado" passou a dizer quantos
  lançamentos entraram de facto (antes contava também as linhas puladas). O
  selo de cada linha passou a ter a cor do que diz: verde para
  auto-classificada, neutro para nova, e tom de alerta para provável
  duplicata e revisão (antes uma duplicata podia aparecer verde). "Novo
  extrato" e "Resetar importação" limpam também a conta escolhida para
  todas. Um "Desfazer" feito noutra aba depois de importar volta a ser
  notado. Confirmar sem a sessão carregada mostra um aviso em vez de não
  fazer nada, e um ficheiro CSV que não se consegue ler mostra uma mensagem
  de erro. Na revisão de duplicatas, o valor do registo antigo aparece sem
  sinal, como no resto da tela.
- A tela de Importar extrato ganhou um visual mais limpo e mais fácil de ler:
  em cada linha o nome e o valor ficam maiores e a data, o selo e as escolhas
  (tipo, categoria, conta) ficam abaixo, em tamanho menor. Os filtros e os
  selos ganharam um pequeno ícone (✓ automática, ⚠ duplicata, ! revisão),
  para não depender só da cor. Enquanto um PDF está a ser lido, a caixa de
  entrada fica em espera, com um indicador a girar no botão. A revisão de
  duplicatas mostra agora o motivo da suspeita por cima dos dois lados.
- "Confirmar importação" passou a abrir primeiro um resumo — quantos
  lançamentos vão entrar, de que tipo, e quantas linhas ficam de fora — e só
  grava no botão "Importar agora". O aviso de "importado" deixou de parecer um
  toast: fica no lugar da lista, num cartão, até limpar sozinho.
- Para quem usa leitor de tela: a contagem de linhas marcadas é anunciada
  quando muda, cada caixa de marcar diz de que linha é, e os selos dizem a
  confiança por extenso. Botões pequenos com aspeto de link ganharam uma área
  de toque maior, sem mudar de tamanho no ecrã.

- Restaurar um backup apagava os dados atuais da conta sem guardar cópia
  nenhuma — se o arquivo escolhido fosse o errado, não havia volta. Agora,
  antes de substituir qualquer coisa, o app guarda automaticamente uma cópia
  de segurança dos dados atuais na própria conta; se essa cópia não puder ser
  guardada, a restauração é cancelada e nada é tocado. (O botão para usar essa
  cópia e desfazer a restauração ainda vai chegar numa próxima etapa.)
- A folha de Backup pedia "tem certeza?" antes mesmo de abrir o arquivo. Agora
  o arquivo é verificado logo que entra: se tiver algum problema, aparece o
  motivo exato (ex. versão desconhecida, uma parte dos dados no formato
  errado); se estiver tudo certo, aparece um resumo — data do backup, quantos
  lançamentos, contas e categorias — com os botões "Restaurar backup" e
  "Cancelar".
- Importar extrato deixava confirmar despesas e receitas sem nenhuma conta
  ou cartão marcado, em silêncio — só recarga do carro, transferência entre
  cartões e pagamento de fatura travavam a confirmação quando faltava algo.
  Dezenas de lançamentos entravam de uma vez sem cartão nenhum, sem aviso
  nenhum. Agora, havendo pelo menos uma conta cadastrada, falta a conta de
  uma despesa/receita também trava o botão "Confirmar importação" e mostra
  o aviso na própria linha — sem conta nenhuma cadastrada ainda, continua
  sem travar (não há o que escolher).
- No computador, o botão "Colar" de Importar extrato abria o aviso de
  permissão do navegador toda vez, mesmo quando colar com Ctrl+V direto na
  caixa já funcionava sem pedir nada — o botão só existe de verdade por causa
  do iPhone. Agora, em quem tem mouse/trackpad, ele vira um link discreto em
  vez de um botão do mesmo tamanho dos outros; no telemóvel continua igual,
  em destaque.
- Na folha de Backup (Definições → Dados), colar o arquivo de backup
  (⌘V/Ctrl+V) funcionava mas não tinha nenhuma pista visual — quem não sabia
  que existia, não descobria. Agora há uma área visível mostrando as 3 formas
  de entrar: arrastar o arquivo, colar, ou escolher pelo seletor. Arrastar é
  novo; colar e escolher já existiam.

## 03/10/2026

- A fatura de um cartão de crédito mostrava o dobro do valor certo sempre
  que havia uma despesa fixa (geral ou do veículo) ligada a esse cartão e
  marcada como paga à mão no mês da fatura — ex. uma assinatura de 15€
  aparecia como 30€ na tela Cartões, no vencimento do Calendário e no aviso
  do sino. O valor da fixa já contava uma vez por estar ligada ao cartão;
  marcar como "paga" criava um segundo registo (só para guardar a data real
  do pagamento) que a conta da fatura somava de novo, sem querer. Esse
  mesmo problema já tinha sido corrigido duas vezes esta semana, mas só na
  resposta do Copiloto — faltava corrigir na conta de verdade, a que a tela
  Cartões usa. Corrigido.

## 02/10/2026

- Não dava para colar o extrato no iPhone. Tocar na caixa de texto não
  oferecia "Colar": no telemóvel não existe ⌘V (que era o único jeito que a
  tela aceitava), e quando o que estava copiado era o PDF do extrato, o
  próprio iPhone nem mostra a opção de colar. A tela ganhou um botão
  "Colar" ao lado de "Carregar arquivo", que lê o que está copiado e põe na
  caixa — se não for texto, avisa para usar o botão de carregar o ficheiro.
- Pelo mesmo motivo, a explicação da tela deixou de falar em ⌘V (que só
  existe no computador) e passa a dizer qual botão serve para quê.
- Escolher o PDF ou o CSV pelo botão "Carregar arquivo" também podia
  aparecer a cinzento no iPhone, sem deixar escolher nada — o app dizia que
  tipos aceitava de uma forma que o iPhone não entende. Corrigido.

## 29/09/2026

- Pagar uma parcela com um cartão diferente do habitual, só naquele mês,
  agora dá para registar direto: em Despesas, tocar no lançamento da
  parcela já paga e escolher "Editar" abre uma caixa só com o campo
  Cartão (valor, data e descrição continuam travados, do jeito que já
  eram). Antes, tocar em "Editar" nesses lançamentos só mostrava um aviso
  mandando ir à tela Parcelas, sem opção nenhuma ali dentro.

## 05/09/2026

- Não dava para registar um abastecimento grátis (carregador público, no
  trabalho) — o app recusava qualquer recarga com custo € 0,00, tratando
  como se o valor estivesse em branco. Agora abastecimento aceita custo
  zero (criar e editar); despesas, receitas e parcelas continuam a exigir
  valor maior que zero, de propósito.

## 04/09/2026

- TVDE: o formulário de semana voltou a ter os sete campos do mesmo
  tamanho — o destaque que só o Faturamento tinha ganhado foi revertido.
- TVDE: o card da Segurança Social voltou ao layout de antes (mês, valor e
  "Salvar" lado a lado). "Despesas do TVDE" continua com o valor em
  destaque — os dois não precisam mais ficar parecidos entre si.

## 03/09/2026

- Remover uma conta/cartão em Definições deixava para trás o saldo inicial
  e as faturas manuais dela, escondidos — se alguém criasse outra conta com
  o mesmo nome no futuro, esses valores antigos podiam voltar a aparecer.
  Corrigido: remover uma conta agora limpa esses dois junto.
- Agora dá para colar (⌘V) um arquivo de backup copiado direto na tela de
  Definições → Dados → Backup, sem precisar abrir o seletor de arquivo — o
  mesmo que a tela de Importar extrato já permitia.
- Apagar uma despesa fixa (ex. uma assinatura) removia o registo inteiro,
  levando junto o histórico dos meses já pagos — cancelar hoje fazia
  desaparecer também o dinheiro que já tinha saído da conta em meses
  passados. Agora "Excluir" só encerra a fixa a partir de hoje: os meses já
  pagos continuam no histórico normalmente, só os meses futuros deixam de
  aparecer.
- Corrigido um bug sério: ajustar o saldo de uma conta e depois clicar em
  "Desfazer" (ou "Refazer") podia bagunçar a lista de contas/cartões —
  duas contas apareciam com o mesmo nome e saldo zerado, como se uma
  tivesse desaparecido. A causa: o "Desfazer" grava a lista de contas de
  volta num formato que a base de dados não entende direito, e ela troca os
  nomes das contas por números — duas contas com um cartão cada colidiam no
  mesmo número. Os lançamentos, saldos e parcelas nunca foram afetados, só a
  lista de nomes das contas. Corrigido na origem: "Desfazer"/"Refazer" agora
  gravam a lista de contas no formato certo, sem essa confusão.

## 02/09/2026

- Uma despesa fixa em débito automático (ex. um seguro que sai sozinho do
  cartão) nunca aparecia no total nem no gráfico de categorias do Início,
  mesmo já paga. A causa: ela nunca grava "paga" em lugar nenhum — o selo
  "Pago" dela é calculado pelo dia de vencimento, ninguém clica em nada.
  Corrigido: agora conta pelo mesmo dia de vencimento, com a mesma precisão
  de dia que o resto do app já usa pra débito automático.
- Na lista de Despesas Fixas, tocar numa despesa ia direto para a edição —
  era a única lista do app que fazia isso. Em Transações, Parcelas e Veículo,
  tocar abre um menu com "Editar" e "Excluir", e é o que Despesas Fixas passa
  a fazer também. O selo "Pago"/"Pendente" continua a alternar com um toque
  só, sem passar pelo menu.

## 01/09/2026

- O gráfico "Despesas por categoria" do Início passou a contar pela mesma
  regra que os KPIs "Despesas"/"Receitas" ao lado (fluxo de caixa, pela data
  real). Antes os dois números da mesma tela discordavam: o KPI já mostrava a
  parcela paga com atraso, o gráfico não — a categoria dela ficava vazia até o
  mês seguinte, como se o dinheiro tivesse ido para lugar nenhum.

- No Início, "Despesas" e "Receitas" passam a somar o que foi de fato pago no
  mês — pela data real de cada lançamento, não pelo mês a que a dívida se
  referia. Uma parcela ou despesa fixa paga com atraso, já no mês seguinte,
  agora entra no total do mês em que o dinheiro saiu — antes ficava presa ao
  mês antigo e o pagamento parecia "não contar em lugar nenhum". As outras
  telas (Despesas, Metas, Resumo Anual, Copiloto) continuam a contar pelo
  cronograma de sempre, de propósito — são números diferentes com propósitos
  diferentes.
- Marcar uma despesa fixa (geral ou do veículo) como paga passa a guardar a
  data real do pagamento, do mesmo jeito que uma parcela já fazia — antes só
  se sabia QUE mês foi pago, nunca QUANDO de verdade. Fixas marcadas pagas
  antes de hoje continuam a contar certinho, pelo mês de vencimento — nada no
  que já existe muda de lugar.

- Parcelas, Planejamento, Orçamento e TVDE passaram a ter a mesma cara das
  outras telas: em cada folha, o dinheiro deixou de ser uma caixa pequena
  igual às vizinhas e virou o número grande e centrado do topo. São seis
  formulários — a nova parcela ("Quanto no total?"), o fundo de poupança
  ("Quanto quer juntar?"), a contribuição para um fundo, o teto de uma
  categoria ("Quanto por mês?"), a semana do TVDE (o faturamento) e as duas
  entradas de valor da aba "Extras e definições" do TVDE.
- Na nova parcela, os campos "Nome" e "Descrição (opcional)" viraram um só,
  chamado "Descrição". Eram dois campos de texto seguidos a perguntar a mesma
  coisa. Uma parcela antiga que tenha as duas partes escritas abre com as duas
  juntas, separadas por "·", à vista e editáveis — nada se perde calado.
- No formulário da semana do TVDE só o faturamento subiu para o campo grande.
  Os outros seis (portagens, aluguel, recargas, extra, gorjetas) continuam em
  linhas compactas de propósito: são descontos sobre o faturamento, e seis
  campos gigantes seguidos davam um formulário sem centro nenhum.
- Os botões de criar do Veículo, Parcelas, Planejamento, Orçamento e TVDE
  ficaram só com o "+". São oito: os quatro do Veículo (abastecimento,
  despesa, despesa fixa e quilometragem), "Nova parcela", "Novo fundo",
  "Definir teto" e "Nova semana". O texto não se perdeu — passou para o nome
  que o leitor de ecrã anuncia, por isso quem não vê o ícone continua a ouvir
  "Adicionar abastecimento" e não "mais". Continuam todos exatamente onde
  estavam, dentro de cada tela; nada foi para o cabeçalho.
- O "Contribuir" de cada fundo ficou como estava, com texto: é ação de um
  fundo que já existe, não um "criar" da tela.
- Dois campos do TVDE que não tinham nome nenhum para leitor de ecrã (a
  descrição da despesa, que só tinha texto de exemplo, e o mês da Segurança
  Social) passaram a ter.
- A folha "Novo evento" do Calendário passou a ter a mesma cara das outras: o
  valor deixou de ser mais um campo igual aos outros e virou o número grande do
  topo ("Quanto? (opcional)"), como já acontece no botão "+" do rodapé, em
  Cartões, em Despesas e no Veículo. Continua opcional — um evento pode ser só
  um lembrete.
- Na mesma folha, os campos "Título" e "Nota" viraram um só, chamado
  "Descrição". Eram dois campos de texto seguidos a perguntar a mesma coisa, e
  ninguém sabia em qual escrever. Eventos antigos que tenham nota continuam a
  mostrá-la; só deixou de haver forma de escrever uma nova.
- Os botões de criar de Calendário, Cartões e Despesas ficaram só com o "+".
  São quatro: o evento do Calendário, a transferência de Cartões e os dois de
  Despesas (aba Correntes e aba Fixas). O texto que estava no botão não se
  perdeu — passou para o nome que o leitor de ecrã anuncia, por isso quem não
  vê o ícone continua a ouvir "Adicionar transferência" e não "mais".
  Continuam todos exatamente onde estavam, dentro de cada tela; nada foi para
  o cabeçalho.
- Nas despesas fixas, a marca "débito automático" deixou de ser escrita por
  extenso a roxo e a negrito no fim da linha. Virou um ↻ pequeno encostado ao
  "dia N", na cor apagada do resto da linha. Era o pedaço com mais destaque da
  linha sendo o menos importante dela, e em telemóvel era ele que partia a
  linha em duas. A explicação inteira continua lá para quem passa o rato por
  cima ou usa leitor de ecrã.
- Ontem a criação de uma conta ou cartão tinha mudado da tela de Cartões para
  Definições, e a gestão do que já existia (renomear, remover, dia da fatura)
  tinha ficado para trás. O Gabriel reconsiderou: hoje foi tudo junto. A linha
  em Definições passou a chamar-se "Contas e cartões", com a contagem ao lado,
  e é lá que se cria, se muda o nome, se apaga e se acertam os dois dias da
  fatura do cartão de crédito.
- Cada conta aparece numa linha só, com o tipo (crédito ou débito) ao lado do
  nome e três botões à direita: juntar um segundo cartão ao mesmo banco,
  renomear e remover. É o mesmo desenho da lista de categorias de despesa, que
  já vivia ali — quem já mexeu numa vai reconhecer a outra.
- Nos cartões de crédito, os campos "fecha dia" e "vence dia" ficam numa linha
  própria por baixo do nome. Antes estavam espremidos dentro da pílula, ao lado
  dos botões, e apertavam o nome da conta em telemóvel.
- A tela de Cartões perdeu a seção "Cartões e contas" do fundo por completo.
  Ficou só com o que se lê: os quatro valores do topo, os quadros de cada
  conta, as faturas (pagar, ajustar, reabrir) e as transferências entre contas.
  Nada disso mudou.
- O convite que aparecia quando não há conta nenhuma dizia "Adicione abaixo" —
  já não havia nada abaixo. Agora diz onde é: Definições → Contas e cartões.
- Nota de desenho, assumida de propósito: aqui as ações de cada item são botões
  visíveis, e não o menu "⋯" que Transações, Parcelas e Veículo usam. Foi
  escolha do Gabriel — vale mais estar igual ao resto de Definições do que
  igual ao resto do app.
- A tela de Receitas ganhou o mesmo sistema de organizar a lista que Despesas
  já tinha há algum tempo: os botões "Mais recentes / Mais antigas / Maior
  valor / Menor valor" logo acima dos lançamentos. Antes a lista vinha sempre
  da mais recente para a mais antiga, sem escolha nenhuma.
- Também ganhou o alternador "Mês / Semana". Com "Semana" escolhida, a lista
  passa a mostrar só as receitas dos sete dias escolhidos, e as setas ao lado
  andam de semana em semana. Abre sempre na semana de hoje, e trocar de mês
  no cabeçalho volta a posicioná-la sozinha.
- Nessa visão o primeiro cartão do topo acompanha: deixa de dizer "Total do
  mês" e passa a dizer "Total da semana", com as datas por baixo. Os outros
  três cartões continuam mensais de propósito — uma semana é pouca coisa para
  responder a "vs mês passado" ou "média de 3 meses".
- Por baixo, o par de botões "Mês / Semana" virou uma peça só, reaproveitável,
  em vez de mais uma cópia do mesmo desenho. Despesas e Veículo continuam com
  a versão antiga deles até serem passados para a nova numa mudança à parte.
- Nas listas de lançamentos (Despesas, Receitas, Parcelas), a linha de baixo
  de cada item passou a começar pela data: era "Alimentação · 05/08", agora é
  "05/08 · Alimentação". A razão é simples: numa lista já ordenada por data, é
  a data que se procura ao correr o olho pela coluna — e ela ficava no fim de
  um texto de comprimento variável, num sítio diferente em cada linha. À
  esquerda, todas as datas caem alinhadas.
- A mesma troca foi feita nas listas do Veículo (abastecimentos, registos de
  km e o resumo do mês), que tinham o mesmo formato com a data no fim.
- As telas de Transações e Calendário já mostravam a data primeiro — agora o
  app inteiro segue a mesma ordem.
- Transações passou a mostrar o extrato em páginas de 15, com as setas ‹ › no
  fim, iguais às de Despesas e Receitas. Era a lista maior do app a desenhar
  tudo de uma vez: junta seis tipos de movimento do mês (receitas, despesas,
  fixas, parcelas, transferências e o veículo), então num mês normal passava
  fácil das cem linhas para rolar.
- Mudar de mês ou de filtro volta à página 1 — sem isso, filtrar estando na
  página 5 deixava à vista um pedaço do meio de uma lista que nunca se viu
  começar.
- Os KPIs de cima e o "N transações" do cabeçalho continuam a contar o mês
  inteiro, não só a página aberta.
- A lista de semanas do TVDE também passou a ter páginas de 15. É a única
  lista do app que não está presa a um mês: guarda todas as semanas já
  registadas, uma por semana do ano — ao fim do primeiro ano são 52 cartões
  seguidos, com a semana passada (a que mais se abre) cada vez mais longe.
- As restantes listas foram auditadas uma a uma e ficaram sem paginação de
  propósito, porque estão presas a um mês ou a uma semana e não crescem: as
  transferências de Cartões, as duas do Calendário, as quatro do Veículo, as
  tabelas de Meses e Períodos do TVDE e as listas de configuração de
  Definições. A pré-visualização do Importar fica de fora por outro motivo: é
  uma tela de conferência, onde esconder linhas atrás de páginas é justamente
  como se importa sem ter visto tudo. O porquê de cada uma ficou escrito no
  PENDENCIAS.md.
- Corrigido no Copiloto: quando uma despesa fixa (ex. renda) vinha sendo
  descontada desde antes de qualquer outro lançamento na conta, os meses só
  dela ficavam de fora da soma que dá "quanto tenho disponível" — o Copiloto
  respondia com um saldo maior do que o real. Agora esses meses entram na
  conta também.

---

## 31/08/2026

- Criar uma conta ou cartão novo mudou-se da tela de Cartões para Definições
  ("Registo" → "Nova conta ou cartão"). Cartões continua com a lista do que
  já existe e a gestão de cada um — renomear, remover, dia da fatura — pelo
  menu "⋯" de cada pílula; só o formulário de criar é que mudou de casa.
- De brinde, o "+" de Cartões (que abre "Adicionar transferência") deixa de
  ter uma segunda pergunta em aberto: com "criar conta/cartão" fora da tela,
  sobra só esse fluxo mesmo — não precisava virar um menu com duas opções.
- A marca "FinApp" some do cabeçalho só no iPhone SE de 1ª geração (ecrãs de
  320 pontos ou menos) — era o único jeito de o mês por extenso caber ao lado
  dos ícones sem cortar. Em qualquer telemóvel mais novo continua igual.
- Ao corrigir isso apareceu um bug pior: esconder a marca fazia o mês pular
  pra outra coluna do cabeçalho e passar a competir por espaço com os ícones
  em vez de ter a faixa dele só pra si — o corte piorava em vez de sumir.
  Corrigido dando ao mês um lugar fixo no cabeçalho, que não dependa de mais
  nada estar visível ao lado.
- Uma tentativa de pôr um "+" por página no cabeçalho (substituindo os
  botões "Adicionar X" espalhados pelas telas) foi revertida no mesmo dia: o
  Gabriel não quer nada de novo no cabeçalho sem pedir primeiro, mesmo que
  pareça resolver um problema real de espaço. Os botões "Adicionar X"
  voltam a ficar onde estavam, dentro de cada tela.
- Os botões de "Desfazer" e "Refazer" saíram do cabeçalho. Eram as duas únicas
  coisas lá em cima que não abriam nada, e ocupavam espaço que no telemóvel
  faz falta.
- No telemóvel foram para o menu "Mais" (o botão de baixo à direita), numa
  secção própria chamada "Ações", separada das abas por um risco: as de cima
  levam a uma tela, estas fazem alguma coisa na hora — e o menu fecha-se logo
  a seguir, para se ver o resultado. Ficam apagadas quando não há nada para
  desfazer ou refazer, como ficavam no cabeçalho.
- No tablet e no computador, onde não existe menu "Mais", foram para o fim da
  barra lateral, também separadas das abas por um risco. Sem isto ficavam sem
  sítio nenhum nesses ecrãs.
- Com isso, o cabeçalho do telemóvel deixou de estar apertado: sobraram dois
  ícones (tema e lembretes) e cada um passou a ter finalmente os 44 pontos de
  toque em largura, o mínimo da Apple — antes tinham 31. O desenho do ícone
  não mudou de tamanho: quem cresceu foi a zona clicável à volta dele, e o
  espaço entre os dois aumentou para que uma zona não invada a outra.
- Medido ao vivo num telemóvel de 375 pontos: "FinApp" e "setembro 2026"
  cabem inteiros, com folga. Era o problema anotado nas pendências desde
  ontem, e resolveu-se tirando botões em vez de redesenhar os que ficaram.
- O aviso da tela Importar ("se foi engano, clica em Desfazer") passou a
  apontar para o menu "Mais" em vez de "no topo".
- Nas pílulas de gerir (locais de abastecimento no Veículo, contas e cartões
  em Cartões), os iconezinhos colados lá dentro deram lugar a um só botão
  "⋯" — o mesmo menu de ações que as listas do app já usavam. Antes eram dois
  ou três alvos de cerca de 26 pontos de largura, lado a lado, onde o dedo
  acertava no botão errado; agora é um alvo de 44 por 44 que abre as ações
  escritas por extenso.
- No Veículo o menu tem Renomear e Remover. Em Cartões tem Adicionar método,
  Renomear e Remover — este último ícone tinha o mesmo problema de tamanho,
  por isso foi junto.
- Os campos de escrever que vivem na pílula do cartão de crédito (dia de fecho
  e dia de vencimento da fatura) ficaram onde estavam: são campos, não ações.
  As perguntas de confirmação ao remover também continuam iguais.
- O cabeçalho do app deixa de ficar por baixo do relógio e da bateria do
  iPhone. O app já se abria em ecrã inteiro, entalhe incluído, mas só três
  ficheiros reservavam a faixa do sistema — e nenhum deles era o cabeçalho.
- A mesma folga chegou também à barra lateral (tablet e computador), à barra
  de baixo, ao conteúdo das páginas e à tela de entrada — nestas três últimas
  conta sobretudo com o telemóvel deitado, em que o entalhe passa a estar de
  um dos lados.
- O indicador de "puxar para recarregar" desce junto com o cabeçalho, senão
  aparecia por trás dele em vez de por baixo.
- O teclado do telemóvel deixa de tapar o botão "Salvar" do Registro Rápido.
  No iPhone o teclado não encolhe a página: desenhava-se por cima do fundo da
  folha, que é exatamente onde está o botão. Agora a folha sobe e encurta-se a
  altura do teclado, e o botão fica sempre logo acima dele. Vale para todas as
  folhas do app, não só o Registro Rápido.
- Ignora de propósito os encolhimentos pequenos: a barra de endereço do Safari
  também mexe na janela ao rolar, e sem esse cuidado a folha dava um salto a
  cada scroll.
- Botões e ícones pequenos ganharam área de toque de 44 pontos, o mínimo da
  Apple — sem ficarem maiores no ecrã. A zona clicável cresce por fora do
  desenho, e nunca para o lado do botão vizinho, para não haver troca de
  toques.
- Onde isso aconteceu: os ícones do cabeçalho, o paginador das listas, os
  botões de ordenar e de filtrar, as setas do calendário, a seta de voltar das
  folhas, os interruptores das Definições, a lista de categorias, o painel de
  cores, o menu de ações de cada lançamento e as abas do menu "Mais".
- As pílulas de gerir (locais do veículo, cartões, intermediadores de
  parcelamento) passaram a ter 44 pontos de altura: os "x" e lápis lá dentro
  eram alvos de 18 pontos e agora ocupam a pílula toda.
- Na tela de Importar, a caixinha que decide se cada linha do extrato entra —
  o controlo mais importante dessa tela — tinha 18 pontos de largura de
  toque; passou a 42. A caixa de "apagar" da revisão de duplicatas ganhou 44
  pontos de altura.
- Ficou anotado em pendências um caso que precisa de decisão: os cinco ícones
  do cabeçalho não cabem todos com 44 pontos de largura num telemóvel de 375
  pontos sem tirar espaço ao seletor de mês.
- O ícone do app passa a existir também em imagem, em três tamanhos (192, 512
  e 1024 pontos), gerados a partir do mesmo desenho de sempre. Antes só havia
  o desenho vetorial, que o Android e a loja da Apple não aceitam sozinho.
- O de 1024 é o exigido para enviar o app à App Store: sai quadrado, sem
  cantos arredondados e sem fundo transparente, como a Apple obriga.
- O ícone também passa a estar declarado como "recortável": quando o Android
  corta o ícone num círculo ao instalar, já não corta nada do desenho.
- Novo comando `npm run icones`: refaz todas essas imagens a partir do
  desenho. Trocar o ícone volta a ser trocar um ficheiro e correr um comando,
  em vez de exportar cinco imagens à mão.
- O app passa a ter fotografias de apresentação no manifesto — duas de
  telemóvel (Início e Despesas) e uma de computador. São elas que o Android e
  o Chrome mostram na janela de "instalar app", que antes aparecia vazia.
- Preparado o ecrã de arranque para tema claro e escuro: duas imagens novas
  em `public/splash/`, com o fundo de cada tema e a marca ao centro, prontas
  para quando o app for empacotado como app nativo.
- Corrigido: a lista de ficheiros que o app guarda para funcionar sem
  internet ainda apontava para a versão 2 do ícone, que já não existe desde a
  versão 3 — ou seja, o ícone não estava a ser guardado há duas versões.

---

## 30/08/2026

- Menu único de ações (editar/excluir) chega em todas as listas: Transações,
  TVDE, Cartões, Veículo, Parcelas, Despesas e Receitas — um só padrão de
  menu em vez de botões espalhados por tela.
- Os campos "Nome" e "Nota" viram um só campo, "Descrição", e o campo Valor
  ganha destaque maior no Registro Rápido.
- A barra de navegação do celular passa a ficar colada na base da tela, sem
  parecer um "dock" flutuante solto.
- A cor verde passa a valer pra qualquer fonte de receita, não só pra uma
  fonte fixa.
- O botão "+" agora abre um menu de escolha (Despesa/Receita/Veículo) antes
  de ir pro Registro Rápido.
- Carga elétrica do veículo passa a usar a cor certa e o ícone certo
  automaticamente, sem precisar escolher na tela.
- A grade de ícones de categoria ganha 27 opções novas.
- O seletor de data (Hoje/Ontem/Escolher data) fica com espaçamento parelho.
- O rótulo muda pra "Carga Elétrica" quando o veículo é 100% elétrico.
- Corrigido: uma cópia local dos dados (usada quando o app está offline)
  estava apagando informações por engano ao juntar com os dados do servidor.
- Corrigido: a resposta do Copiloto sobre orçamento não batia com o que a
  tela de Orçamento mostrava.
- O seletor de tipo (Despesa/Receita/Veículo) saiu de dentro do Registro
  Rápido — já não faz falta, porque o botão "+" já pergunta isso antes; no
  lugar entrou um botão de voltar pro menu.
- Descrição e o destaque do campo Valor, que já tinham chegado pra Despesa e
  Receita, chegaram também pro registro de Veículo (Carga Elétrica e
  Despesa).
- "Veículo" saiu da lista geral de categorias de despesa (só a cor dava pra
  editar ali, e já existia um controlo próprio dedicado a ele).
- Despesa do veículo (variável e fixa) deixou de ter categoria pra escolher:
  agora é só nome livre, e todo gasto do veículo — velho ou novo — usa um
  ícone e uma cor únicos, escolhidos uma vez em Definições › Veículo.
- O botão de voltar das folhas (bottom sheets) ficou maior e ganhou mais
  respiro até o título — antes ainda encostavam um no outro.
- No Registro Rápido, o campo Valor passa a vir antes da Descrição.
- O ícone de calendário ao lado de "Escolher data" ficou maior, mais fácil
  de ver.
- As linhas de opção do Veículo no Registro Rápido (Carga Elétrica/Despesa,
  Elétrico/Combustível, Custo total/€ por unidade) passam a ficar
  centralizadas, não mais coladas à esquerda.

## 29/08/2026

- Corrigido: uma parcela, cartão ou fundo guardado com o nome "Carro" era
  confundido com o veículo de verdade e caía numa resposta errada do
  Copiloto.

## 27/08/2026

- O Copiloto passa a controlar o limite diário de perguntas também no
  servidor, não só no aparelho — mais seguro contra alguém tentando burlar
  o limite.
- Corrigido: registrar carga ou despesa do veículo sem escolher a conta que
  pagou fazia esse valor sumir do extrato.

## 26/08/2026

- Corrigido de novo: a cor verde tinha voltado a aparecer fora da Receita
  (regra que é pra ser fixa e já tinha sido corrigida um dia antes).
- O seletor de cor de categoria agora avisa quando você escolhe uma cor
  repetida, e a paleta ficou maior e mais organizada.
- Corrigido: o seletor de cor não mostrava qual cor a categoria já tinha, e
  Veículo não entrava na lista de opções.
- Corrigido: ao juntar os dados salvos no aparelho com os do servidor, o
  app agora confere se cada campo é do tipo certo, não só se existe — evita
  dado corrompido.
- Corrigido: uma cópia antiga salva no aparelho podia travar o app inteiro
  ao abrir.
- A tela de erro (quando o app quebra) passa a dizer qual parte da tela deu
  problema, e a mostrar a mensagem real, não um texto genérico.
- Corrigido: uma instituição financeira salva sem métodos de pagamento
  derrubava o app inteiro.
- Chegou a possibilidade de ter um 2º método de pagamento numa instituição,
  e o app já sugere o débito certo ao pagar uma fatura.
- Corrigido: aspas dentro de um texto importado de um extrato (CSV) faziam
  a descrição se perder.

## 25/08/2026

Dia grande, focado em Veículo e em ajustes soltos por todo o app.

- O título de uma transferência antiga passa a seguir o nome novo da conta.
- Renomear uma conta muda o nome em todo o histórico na hora, numa operação
  só (mais rápido e mais seguro).
- As Definições passam a conhecer instituições e métodos de pagamento
  diretamente.
- O módulo Veículo pode ser desligado por quem não tem carro.
- A fileira de locais de abastecimento deixou de ser uma parede de opções.
- Corrigido: os rótulos do Registro Rápido mostravam "€" mesmo pra quem usa
  outra moeda.
- O campo "Sessão" saiu do formulário de abastecimento (não fazia sentido
  ali).
- A cor do Veículo passou a viver junto do resto das configurações do
  módulo.
- As categorias do veículo passam a usar o mesmo editor das categorias de
  despesa comuns.
- O tipo de veículo (combustão, elétrico, híbrido) foi movido pra
  Definições — não fica mais escondido no meio dos abastecimentos.
- Despesa do veículo ganhou um campo de Nome próprio, como qualquer outra
  despesa.
- Corrigido: o texto "débito automático" quebrava ao meio na lista de
  despesas fixas.
- Corrigido: os atalhos de parcelas e o seletor "Outro número" pareciam
  duas coisas diferentes fazendo a mesma função — unificado.
- Corrigido: a barrinha de arrastar das folhas (bottom sheets) sumia no
  computador.
- Corrigido: categoria sem ícone aparecia como uma bolinha colorida vazia,
  sem explicação.
- Corrigido: textos cortados com "..." não tinham como ver o resto.
- Corrigido: a aba "Km" do Veículo ficava escondida sem indicar que dava
  pra arrastar pra ver mais.
- Corrigido: o botão de Registro Rápido tapava o botão "Apagar conta" no
  computador.
- Corrigido: "Próximos 7 dias" do Calendário dizia "nada agendado" mesmo
  com 6 compromissos marcados.
- Corrigido: o Copiloto dizia "você gastou -X" quando um reembolso deixava
  a categoria negativa (errado).
- Chegou suporte a veículo a combustão e híbrido — antes só tinha elétrico.
- Corrigido: os números de Entradas/Saídas em Transações ignoravam
  reembolsos negativos.
- Corrigido (de novo): verde só pra categoria Receita — as duas paletas de
  cor do app foram unificadas pra isso parar de quebrar sozinho.
- Corrigido: os cantos do Registro Rápido não combinavam com o resto do
  app.
- Unificado: criar carga elétrica ou despesa do veículo virou o mesmo fluxo
  dentro do Registro Rápido.
- Ajuste interno: cálculos pesados passam a ser refeitos só quando
  necessário — o app fica mais rápido.
- Corrigido: uma importação confirmada sumia na hora, o que quebrava o
  "Desfazer" logo em seguida; e uma importação inteira (várias linhas)
  passa a contar como um único passo pro "Desfazer".
- Chegou reconhecimento de extratos consolidados do Revolut na importação.

## 24/08/2026

- Corrigido: renomear um cartão não movia o dia de vencimento e fechamento
  da fatura junto.

## 23/08/2026

- Ícone do app: 2 versões novas do desenho ("Fin" + "APP"), dentro da área
  segura pra não cortar ao instalar.
- Corrigido: o Copiloto só reconhecia "meta" no singular, não "metas" no
  plural.
- Corrigido: remover ou reabrir o pagamento de uma fatura não desfazia a
  quitação das parcelas ligadas a ela.
- Uniformizada a altura das linhas em Definições.
- "Cor do Veículo" mudou de lugar — foi pra seção Aparência.
- Ajuste na cor do Veículo no Registro Rápido e na tipografia de Definições.

## 22/08/2026

**Dia de auditoria geral do app** — performance, acessibilidade, arquitetura
do código, testes e segurança, tudo revisado de uma vez (35 mudanças):

- _Performance_: a tela parou de recalcular sozinha a cada movimento de
  rolagem/arrasto; gravar dados no aparelho parou de travar a tela; o app
  ficou 606 KB mais leve antes do login; Início e Resumo Anual pararam de
  recalcular tudo a cada atualização.
- _Acessibilidade_: teclado passa a navegar pela barra inferior, pelos
  menus e por 14 grupos de opções; erros de formulário passam a ser lidos
  certo por leitor de tela; ícones decorativos do cabeçalho deixam de
  atrapalhar leitores de tela; corrigidas as piores combinações de cor
  difíceis de ver por quem tem daltonismo.
- _Segurança_: corrigidas 6 falhas conhecidas em bibliotecas usadas pelo
  app; adicionada uma camada extra de proteção do navegador; o Copiloto
  passa a exigir login confirmado antes de gastar cota da IA.
- _Qualidade interna_: mais de 260 nomes de cor e tamanho de letra soltos
  pelo código foram trocados por um padrão único; reorganização de como as
  partes do app conversam entre si; um trecho repetido 5 vezes virou um só.
- _Testes_: corrigidos testes que na prática não testavam nada (afirmavam o
  oposto do esperado); passou a medir quanto do app está coberto por teste.
- _Visual_: cor do Veículo mais fácil de encontrar e com paleta maior
  (12 → 16 cores); separador fino entre fatias do gráfico de categorias, e
  ele cresce em telas largas; setas de mês do cabeçalho ficam mais fáceis
  de tocar sem crescer visualmente; personalização de cor passa a recusar
  opções com contraste ruim.
- _Documentação_: registrado o plano técnico de transformar o FinApp num
  app de verdade pra iOS/Android (hoje é PWA, roda no navegador) — retoma
  com mais calma a tentativa rápida de Capacitor de uma semana antes (ver
  15/08/2026 abaixo). **Ainda aguardando aprovação, nada executado.**

## 21/08/2026

- O Copiloto: quando sugere um passo com ação, esse passo virou um botão
  de verdade, clicável.
- Chegou o "toque duplo nas costas do celular" pra abrir o Registro Rápido
  direto.
- As notificações (sino) passam a respeitar de verdade a preferência de
  quem quer recebê-las — antes era só decorativo.
- O Tema ganhou a opção "Sistema" (segue o tema do celular), fechando o
  redesenho de Definições.
- Definições ganhou o índice final, organizado em seções.
- Categorias de despesa e Fontes de receita ganharam tela própria.
- Copiloto, Erros recentes, Backup e Trocar senha ganharam cada um sua
  própria tela dentro de Definições (antes ficavam amontoados).
- O Copiloto passa a responder sobre os cenários de poupança do mês.
- Módulo TVDE e Modo discreto viraram um interruptor de verdade, não só um
  texto clicável.
- Corrigido: o saldo de uma conta com débito automático dependia do mês
  que você estava olhando, e não do dia de hoje — podia mostrar errado.

## 20/08/2026

- Corrigido: o painel de cores fechava, mas a grade de cor continuava
  marcada como "aberta" por dentro.
- Corrigido: no Registro Rápido, o valor do intermediário de uma compra
  ficava gravado errado na compra seguinte.
- Corrigido: as folhas de "Novo evento" e "Novo fundo" reabriam com o que
  você tinha escrito e desistido antes.
- Corrigido: apertar Esc num diálogo de confirmação fechava a tela de trás,
  não o diálogo.
- Corrigido: um teste dizia o contrário do que a tela realmente fazia.
- O filtro de Transações ganhou duas listas lado a lado, cada uma rolando
  de forma independente.
- Corrigido: o teto de largura das listas em telas grandes tinha sumido
  sem querer num commit anterior — restaurado, e aplicado a Despesas,
  Receitas, Transações, Parcelas e Veículo.
- O botão virou um componente único reaproveitado, em vez de 19 versões
  copiadas à mão.
- O Copiloto passa a responder "o que eu devo fazer?" puxando o passo do
  plano.
- Corrigido: o arquivo de estilo da tela Metas tinha sido apagado sem
  querer no dia anterior e quebrado o app — restaurado.
- _Nota_: nesse dia o app foi mexido por mais de uma sessão do Claude ao
  mesmo tempo, o que gerou um commit de merge duplicado e dois commits
  idênticos — sem impacto real, só um detalhe de como foi feito.

## 19/08/2026

- Cartões trocou "Devido no mês" por "A pagar este mês" (mais claro).
- A aba do TVDE passa a mostrar tudo que guarda, não só metade.
- Parcelas ganhou o aviso "Pagar tudo — não dá pra desfazer" antes de
  confirmar.
- Tamanho de letra do app inteiro passou a vir de uma escala única, em vez
  de 32 valores soltos.
- Transações passa a mostrar o saldo do período no lugar de "quantas
  linhas existem"; Receitas troca "quantos lançamentos" pela maior fonte
  do mês; Calendário mostra quanto há pra pagar, não quantos eventos
  existem.
- Corrigido: o valor do card de KPI tinha ficado difícil de ler — voltou a
  ser o texto mais visível do card.
- O Copiloto e o card de Metas passam a falar do mês que está na tela, não
  do mês real de hoje.
- Corrigido: reembolso mostrava o sinal de "menos" duas vezes no extrato.
- Cartões passa a dizer de que fatura é cada valor, com o saldo em
  destaque.
- O KPI de Parcelas passa a dizer quanto do total já foi pago.
- Corrigido: a tela de Despesas tinha dois "Total" diferentes e confusos —
  agora cada um tem nome próprio.
- Corrigido: o saldo da conta só desconta uma despesa fixa em débito
  automático depois do dia de vencimento (ajustado depois de um primeiro
  acerto que descontava cedo demais).

## 18/08/2026

- Resumo Anual e o gráfico de categorias passam a contar só a despesa já
  realizada no mês — e o gráfico leva direto pro extrato filtrado ao tocar,
  e cresce em telas largas.
- No TVDE, passa a dar pra escolher a fonte da receita lançada; corrigido
  a data e a conta de destino, que vinham erradas.
- TVDE ficou mais simples: um botão só de semana, sem checkbox de teste
  sobrando.
- O Copiloto passa a entender o ano mesmo sem a palavra "ano" na pergunta,
  a contar fixas/parcelas/veículo no total por cartão, e o plano dele passa
  a olhar os 3 meses que uma janela de 30 dias pode tocar.
- Meta Mensal passa a respeitar o dia de vencimento de fixas/parcelas em
  débito automático.
- Corrigido: importar extrato do ActivoBank trocava crédito por débito.

## 17/08/2026

- O Copiloto passa a respeitar o ano perguntado em "melhor/pior mês", e a
  levar a sério "ano passado" junto de um mês.
- Corrigido: o extrato de Transações não contava fixas/parcelas não
  marcadas em meses já fechados.
- O resumo que o Copiloto usa pra responder já vem com as últimas compras
  e números prontos.

## 15/08/2026

- Chegou uma segunda camada do Copiloto usando IA de verdade (Gemini), pra
  responder o que a primeira camada (baseada em regras) não sabe. Também
  passa a comparar meses, variar o jeito de responder, e ganhou um "motor"
  pra planejar sobre os fundos guardados.
- Chegou a opção de apagar a própria conta direto pelo app, de trocar a
  senha sem passar pela recuperação por e-mail, e de recuperar senha
  automaticamente. Contas novas passam a exigir senha de 8+ caracteres.
- **Tentativa de virar app iOS de verdade via Capacitor — não deu certo, revertida 7 minutos depois.**
  A ideia era empacotar o FinApp num app nativo que carrega direto o site
  ao vivo (finapp-brown.vercel.app), então toda atualização do site já
  aparece no app sem precisar recompilar — instalável no iPhone via Xcode
  com Apple ID grátis. Foi revertida na mesma madrugada, rápido demais pra
  ter sido um problema técnico grave — leia como "tentativa apressada,
  desfeita antes de aprofundar", não como "Capacitor não funciona".
  **Retomado uma semana depois, com mais cuidado**: em 22/08 foi feita uma
  auditoria completa do código pensando nisso (stack, arquitetura, PWA,
  segurança, riscos pro Capacitor/iOS) e documentado um plano técnico em
  8 fases — mas **ainda não foi aprovado nem executado**. Ou seja: virar
  app iOS nativo continua uma decisão em aberto, não uma tentativa que
  falhou por motivo técnico.

## 14/08/2026

- Corrigido: a atualização automática do app recarregava a tela bem na
  hora em que você estava usando o Registro Rápido.
- Corrigido: a fatura no Calendário não caía no dia real de vencimento, e
  o Calendário marcava como "vencido" algo que já tinha sido pago.
- Corrigido: a ordem de Transações no mesmo dia agrupava por tipo sem
  necessidade.
- Crédito no cartão passa a abater direto na fatura.
- Novo ícone do app: uma rosca de categorias com um recibo, e um desenho
  próprio pro iPhone.

## 13/08/2026

- Planejamento ganhou o plano do mês inteiro.
- Orçamento e o gráfico de categorias pararam de contar dinheiro que ainda
  nem tinha saído da conta.
- Os KPIs de Despesas e Receitas trocaram por comparações mais úteis entre
  períodos.
- Corrigido: a folha (bottom sheet) roubava o foco da tela e ficava
  piscando.
- Chegou o rastreio de reembolso de uma despesa.

## 12/08/2026

**Grande leva de testes automáticos e acessibilidade** (28 mudanças), sem
alterar o que aparece no dia a dia:

- Testes cobrindo o leitor de PDF, o Copiloto, fundos, eventos, backup, e
  as 10 páginas que ainda faltavam — e um apagamento de conta que só
  aparecia sob teste foi corrigido.
- Navegação por teclado nas abas (setas, Home/End); teclado e contraste
  corrigidos nas folhas, seletores e selos de status.
- Filtros de Importar e as abas em geral ganharam o padrão de acessibilidade
  que faltava; dias do calendário passam a dizer o que têm marcado.
- Ícones decorativos saem do caminho de leitores de tela (cabeçalho, barra
  de progresso de parcela); selos das despesas fixas ganham nome próprio
  pra leitor de tela.
- A lista de lançamentos avisa quando está carregando ou trocando de
  página; Início avisa quando os dados não sincronizaram; corrigido:
  Transações dizia "nada movimentado" mesmo quando o problema era falha de
  internet.
- Quitadas (parcelas já pagas) saem da lista principal e ganham sua própria
  folha, com opção de esconder; selo Pago/Pendente passa a seguir o débito
  automático de verdade.
- Passou a medir quanto do app está coberto por teste; corrigido um erro
  que quebrava a publicação do app.

## 11/08/2026

- Corrigido: o dia de vencimento no Registro Rápido e a ordenação "Próximo
  vencimento" ignoravam o dia certo.
- Chegou filtro por categoria e por conta/cartão em Transações.
- Corrigido: "Maior categoria" ignorava "Aluguel" escrito com grafia
  diferente.
- O orçamento por categoria passa a se conectar com o resto do app de
  verdade.
- Corrigido: as opções de KPI no celular não batiam com os cards reais das
  telas — e ganharam opções novas.

## 10/08/2026

- O painel de erros só aparece quando existe erro de verdade, escondido
  atrás de um botão.
- Chegou opção de configurar o dia de início da semana em Definições.

## 09/08/2026

- Corrigido: o kWh não vinha automático no Registro Rápido; e a visão
  "Semana" não abria na semana certa.
- Categorias de despesa fixa e despesa comum, que eram duas listas,
  viraram uma só.

## 08/08/2026

- A paleta de cor de categoria foi reorganizada, com mais contraste entre
  as cores.
- Corrigido: marcar "conta de todas" apagava a origem que o app tinha
  aprendido sozinho numa transferência recebida.
- Transferência recorrente entre contas próprias passa a ser reconhecida
  sozinha pelo app.
- Corrigido: o app não recarregava sozinho quando ficava desatualizado
  depois de uma nova versão publicada.
- Corrigido: o 3º KPI de Parcelas devia mostrar "Restante" (a dívida
  toda), mas mostrava outra coisa.
- Chegou o dia de fechamento da fatura, configurável por cartão.
- Corrigido: transações em débito automático apareciam antes mesmo do dia
  de vencimento.

## 07/08/2026

- Corrigido: o total geral do Veículo, e depois também das Parcelas, não
  considerava direito uma despesa fixa em débito automático.
- Corrigido: quitar uma parcela em débito automático cobrava de novo o que
  o cartão já tinha pago.
- Cada parcela passa a mostrar quanto ainda falta pagar.
- Chegou um sino de lembretes com o que está vencido e por pagar.
- Chegou "arrastar pra fechar" em todas as folhas do app.
- Corrigido: a cor de uma categoria vinha de mais de um lugar no app —
  unificado numa fonte só.
- O kWh do carregamento elétrico passa a ser calculado a partir do custo e
  do preço do último carregamento naquele local.
- Com "Semana" escolhida, os KPIs acompanham a semana em vez do mês; o
  card da conta passa a mostrar também onde ela está guardada.
- Corrigido: a poupança acumulada não contava a despesa fixa que sai
  sozinha do cartão, e despesa fixa em débito automático não contava como
  paga sem marcar na mão.

## 06/08/2026

- Chegou opção de ajustar manualmente o saldo de uma conta de débito;
  corrigidos os KPIs de Parcelas, que passam a ser dois cards.
- Corrigido: o seletor de categoria mostrava duas opções chamadas
  "Outros".
- Chegou opção de mover uma recarga classificada errado pra despesas
  comuns direto pelas Transações.
- Corrigido: o pagamento de fatura importado gravava a data errada.
- Todos os campos de dinheiro do app passam a usar o mesmo componente,
  com máscara ao digitar.
- Chegou opção de trocar receita por despesa (ou o contrário) ao editar um
  lançamento; as notas de cada lançamento passam a aparecer nas listas.
- Na importação, dá pra editar o nome e escrever uma nota por linha, e
  escolher a data ao pagar uma fatura.
- Corrigido: o TVDE lançava o lucro da semana em vez da receita bruta.
- "Carregamento" virou "Carga Elétrica" no extrato (nome mais claro).
- Corrigido: uma parcela só devia entrar no extrato depois de paga, na
  data em que foi paga — antes entrava antes da hora.

## 05/08/2026

- Transferências saíram da aba Despesas e foram pra aba Cartões, onde
  fazem mais sentido.
- No computador, os seletores rápidos passam a abrir colados no botão, não
  no fundo da janela.
- Chegou o filtro "só quitadas" com ícone de olho, e opção de ordenar
  pelo valor da parcela.
- Chegou a opção de escolher a conta de todas as linhas de um extrato
  importado de uma vez.
- Chegou uma tela de "algo deu errado" no lugar de tela branca quando o
  app quebra — e os erros passam a ficar guardados na conta e visíveis em
  Definições.
- Corrigido: uma duplicata na importação não mostrava direito o registro
  que já existia; e sobrava lixo de um rascunho de backup antigo.
- Chegou mais uma leva de testes cobrindo os serviços que gravam despesa,
  veículo, parcelas e TVDE.

## 03/08/2026

- Chegou opção de escolher o intermediador do parcelamento (Klarna,
  Scalapay, etc), e o seletor de mês chegou também em Parcelas, TVDE e
  Metas.
- Corrigido: não dava pra ver qual opção estava ativa entre "sei o valor
  total" e "sei o valor da parcela".
- Parcela no cartão passa a vencer junto da fatura, e conta como paga no
  mês certo.
- O app passa a avisar quando a outra ponta de uma transferência já existe
  no app, e a marcar também a saída como transferência entre contas
  próprias.
- Chegou a opção de pagar a fatura do cartão direto pela importação, em
  vez de lançar como despesa comum; e a leitura da fatura de cartão do
  ActivoBank (antes confundida com extrato de conta).
- Chegou uma tela de revisão antes de gravar, quando uma linha parece já
  existir; e a classificação automática de gastos passa a aprender com o
  que você já categorizou antes.
- O kWh estimado passa a vir do histórico do posto de recarga, e não trava
  mais quando falta essa informação.
- Corrigido: despesa fixa já paga e transferência já registrada não
  entravam na busca por duplicata.
- Chegou botão flutuante laranja próprio na aba TVDE, e a opção de virar
  uma linha da importação pra receita ou despesa manualmente.
- Corrigido: um valor entrando numa regra de despesa passava despercebido.

## 02/08/2026

- Corrigido: escolher a fonte da receita não funcionava certo, e "veio de
  outra conta" não aceitava qualquer conta.
- Corrigido: soltar um arquivo fora da área certa derrubava o app inteiro.
- Chegou a opção de arrastar ou colar o arquivo do extrato, além de usar o
  botão; e de marcar uma linha do extrato como dinheiro vindo do cartão de
  crédito.
- Corrigido: ler um PDF grande derrubava a aba no iPhone por falta de
  memória.

## 01/08/2026

- Chegou a opção de classificar uma linha do extrato como recarga
  elétrica, e a leitura de extrato do Revolut em PDF.
- Corrigido: carga elétrica, despesa do veículo, parcela paga e fatura não
  entravam na busca por duplicata.
- Corrigido: importar PDF quebrava no Safari (e no iPhone inteiro). O app
  passa a dizer o que deu errado ao ler um PDF, e guarda um rastro do
  erro.

## 31/07/2026

- Chegou a barra de navegação encostada na base da tela.
- Corrigido: a barra de navegação tinha uma folga que ninguém tinha
  pedido, e "puxar pra atualizar" não procurava versão nova de verdade.

## 30/07/2026

- Corrigido: a barra de navegação ficava longe demais da borda no iPhone.
- Marcos 2, 3 e 4 do plano de reescrita foram marcados como concluídos.
- Corrigido: importar um backup com TVDE não ligava o módulo sozinho; um
  ajuste de reconciliação estava sendo contado como receita; importar
  extrato do ActivoBank perdia linhas por um erro de posição no PDF.
- Chegou leitura de extrato da Wise em PDF, e a opção de importar extrato
  bancário em PDF.
- Corrigido: categoria configurada e palavra-chave da importação batiam em
  pedaço de palavra, não só na palavra inteira.
- Despesa fixa ganhou a opção "débito automático" (só uma anotação, sem
  automatizar o pagamento em si).
- Corrigido: o selo Pago/Pendente só acendia ao passar o mouse.

## 29/07/2026

- Corrigido: o Registro Rápido virava um diálogo centralizado só no
  computador — agora funciona igual em todo lugar.
- Chegou um painel pra editar as cinco cores centrais do app, e TVDE
  ganhou identidade visual laranja própria.
- Os cards passam a mostrar a maior categoria/fonte de receita do mês.
- Corrigido: importar o backup antigo não trazia o dia de vencimento.
- Conteúdo fica mais largo em monitores grandes, com navegação lateral no
  lugar da barra de abas.
- Chegou "puxar do topo pra recarregar" a tela.

## 28/07/2026

Dia de polimento geral (21 mudanças):

- Corrigido: procurar versão nova só acontecia às vezes — agora acontece
  sempre que o app volta pra frente.
- Ajustes visuais: barra de navegação mais perto do fundo, ações do
  cabeçalho menores, mês centralizado de verdade.
- Resumo Anual do Início passa a acompanhar o mês escolhido; Início e
  Planejamento passam a navegar por mês, com opção de saltar direto pra um
  mês, e mostram de qual mês estão falando.
- Chegou animação ao trocar de aba e ao trocar de página, e o botão
  flutuante veste a cor da página em que está.
- O diálogo de confirmação do app substitui o alerta padrão do navegador.
- Corrigido: o quadro do cartão não contava carga e despesa do veículo, e
  o cabeçalho de Parcelas espremia o título.
- O parcelamento ganhou uma folha própria dentro do Registro Rápido, que
  também ganhou cartão obrigatório.
- Chegou a opção de esconder parcelas já quitadas, e de renomear cartão,
  categoria, fonte e local com o nome atualizando em cascata por todo o
  app.
- Carga e despesa do veículo passam a entrar na fatura do cartão.
- Um seletor próprio do app substitui todos os menus suspensos nativos do
  navegador.

## 27/07/2026

- Corrigido: os campos esticavam em altura dentro da folha (bottom sheet).
- Local de recarga elétrica passa a ser escolhido por chips, gerido na aba
  Veículo.
- Chegou o campo Nota no Registro Rápido, e o seletor de tipo com 3 opções
  (Despesa/Receita/Veículo).
- Ajustes visuais: cantos mais arredondados nos campos, folha com altura
  fixa, sombra própria pro botão flutuante e pro botão central.

## 26/07/2026

- Telas antigas e novas do app foram alinhadas ao mesmo padrão visual e de
  acessibilidade.
- Chegou aviso quando a sincronização com o servidor cai, em vez de ficar
  esperando pra sempre sem dizer nada.
- Parcelas ganhou botão redondo de ordenação, com "próximo vencimento" e
  "restante".
- Cartões passa a mostrar uma conta por linha, em qualquer largura de
  tela.
- Corrigido: KPIs, listas e o Copiloto não batiam entre si; as abas do
  Veículo e o detalhe do Calendário não respeitavam o mês exibido.
- Chegaram ícones minimalistas nas categorias, com contraste garantido.
- Corrigido: parcelas contavam errado quando o mês já estava fechado
  (deviam somar o valor cheio do plano).

## 25/07/2026

- Corrigido: totais de despesa e extrato contavam ajustes de reconciliação
  como se fossem gasto de verdade.
- Chegou a aba Transações (extrato geral do mês), a visão por semana,
  compromissos no Calendário, quadros por conta, ordenação nas listas, a
  aba Planejamento e o gráfico de categorias detalhado.
- O mês foi pro cabeçalho, os KPIs passam a ser escolhidos por página e
  ficam clicáveis; chegou o mês global, que afeta todas as telas de uma
  vez.
- Registro Rápido: cartão em botões, folha maior, despesa parcelada; e
  Veículo chegou nele também, com recarga elétrica automática.
- Parcelas e TVDE passam a usar a mesma caixa de edição — o botão
  "Estornar" (que confundia) saiu; Despesas e Veículo passam a usar uma
  caixa única de adicionar/editar.
- Corrigido: os KPIs no celular viraram paginação de verdade (2 por vez),
  em vez de um grid apertado de 2 colunas.
- Chegou a aba "Backup da app antigo" dentro de Importar, pra trazer os
  dados do app anterior (financas.html).
- Fundação do modelo de dados, aparência de categoria e seletor de data —
  base pra tudo isso.

## 24/07/2026

Dia grande de recursos novos (30 mudanças):

- Chegaram as telas de Despesas Fixas gerais e Transferências, que passam
  a entrar no total de despesa do mês; corrigido: a fatura de cartão
  ignorava as duas.
- Corrigido: o botão Desfazer só ficava disponível a partir da 2ª edição,
  devia ser já na 1ª.
- O app ganhou modo offline (funciona sem internet, guardando localmente),
  e Desfazer/Refazer no cabeçalho, cobrindo as principais ações, com
  "arrastar pra fechar" no Registro Rápido.
- Chegou a tela de Metas completa (meta mensal, fundos, resumo anual), a
  tela de Calendário com grade mensal e "próximos 7 dias", e a tela
  completa de Veículo (cargas, despesas, fixas, km) — que passa a entrar
  nos totais gerais do app.
- Corrigido: o tipo de dado do Veículo estava mapeado errado desde o
  início da reescrita.
- Definições ganhou moeda, categorias editáveis, modo discreto e backup.
- O Copiloto ganhou um card próprio no Início e o motor de respostas
  (baseado em regras, ainda sem IA), usando dados reais de veículo e
  calendário.
- Chegou a tela Importar completa: analisar, editar, filtrar e confirmar
  um extrato.
- TVDE ganhou botão pra criar/editar qualquer semana pelo número, opt-in
  por conta (quem não usa nem vê a aba), e a tela completa com semanas,
  resumo, Segurança Social e despesas.

## 23/07/2026

**Início do projeto** (26 mudanças) — o FinApp nasce como reescrita do app
antigo (financas.html):

- Esqueleto inicial: um PWA (app que roda no navegador mas se comporta
  como app instalado) com Firebase pra login e banco de dados.
- Projeto Firebase próprio criado e publicado (finapp1-20d00).
- Trocado o esqueleto inicial por uma base de verdade em Vite + React +
  TypeScript, com estrutura de pastas e cores/estilos claro e escuro
  definidos desde o início.
- O modelo de dados completo foi desenhado, e cálculos de dinheiro
  passaram a usar centavos inteiros (evita erro de arredondamento), com
  testes.
- Chegou o login de verdade com Firebase, e toda a casca visual: cabeçalho,
  abas, barra de navegação com efeito de "bolha", botão flutuante e as 11
  páginas do app — com o botão central de registro e destaque no estilo
  iOS na aba ativa.
- Chegaram as primeiras telas com dados reais (Início, Receitas,
  Despesas), o Registro Rápido funcional com aviso de confirmação, e
  ajustes finos de visual (sombra, curvas, vidro fosco nos menus, pulso no
  botão flutuante, animação nos KPIs).
