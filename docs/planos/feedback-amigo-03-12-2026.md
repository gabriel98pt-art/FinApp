# Plano: feedback de um amigo sobre a Control Fin nativa (03/12/2026)

Desenhado com o `finapp-advisor`. Cada lote tem um commit; um só push no fim, com o aval do advisor.
O que tem hipótese por confirmar está marcado.

## Diagnóstico ponto a ponto

1. **Folhas que sobem e descem (urgente).** Causa de raiz, não um caso isolado: uma ação num menu fecha uma folha e só depois abre a seguinte. `movel/componentes/MenuAcoesItem.tsx:42-52` (a ação espera por `aoFicarFechada`) e o encadeamento `depoisDaConta` em `movel/ecras/EcraCartoes.tsx:598-603`. 21 ficheiros usam `aoFicarFechada`.
2. **Renomear cartão.** O mesmo caso: o menu de `movel/ecras/definicoes/FolhaContasCartoes.tsx:173-186` fecha e depois abre `FolhaRenomear` (:298-304).
3. **Folha de registar apertada.** Lê-se como a de Contas e cartões: as pílulas Crédito/Débito e o botão «Registar» pequeno ficam colados à última conta (`FolhaContasCartoes.tsx:270-297`, botão `tamanho="pequeno"`).
4. **«Cartões e contas» deixa de abrir.** Bug provável, por confirmar no simulador. Se a folha é reaberta durante a animação de saída, `movel/componentes/BottomSheet.tsx:76-77` volta a pôr no ecrã o mesmo `screenId` (:230-232); o iOS recusa, o pai fica com `aberta=true` sem folha à vista e o toque seguinte não muda nada. Fechar a app limpa tudo.
5. **Fatura (fecha dia 2, vence dia 9).** Bug confirmado. `src/utils/cartoes-e-parcelas/fatura.ts:35-37` põe sempre a fatura do mês M a cobrar o ciclo do mês anterior. Com `mesDoCiclo` (:49-54), uma compra a 3/12 cai no ciclo de janeiro e vai para a fatura de fevereiro; no banco vence a 9/01. Só falha quando o vencimento é depois do fecho no mesmo mês.
6. **Tipo ao lado do nome.** Existe só em `movel/ecras/FolhaFixaGeral.tsx:172-177`. Falta em `RegistoRapido.tsx:554`, `FolhaTransferencia.tsx:232,240`, `FolhaPagarMes.tsx:69`, `FolhaEditarParcela.tsx:295`, `AcoesEmMassa.tsx:47` e `SecaoTransacoes.tsx:431`.
7. **Apagar conta/cartão.** Já existe, escondido: Definições › Contas e cartões › menu › Apagar (`FolhaContasCartoes.tsx:179-184`). Falta na folha da conta no ecrã Cartões.
8. **Separar contas e cartões; transferências só entre contas; débito ligado à conta.** Funcionalidade nova, pequena. Na app «Débito» já é a própria conta (um gasto no débito já desce o saldo). A confusão vem do nome e da lista misturada.
9. **Cores dos botões.** Pedido vago. Os 5 estilos estão certos em `movel/componentes/Botao.tsx:69-74`; falta saber que botões confundiram.
10. **Agendar com notificação.** Funcionalidade nova. Hoje não há notificações do sistema (`FolhaNotificacoes.tsx:1-4`) e falta a dependência `expo-notifications`.
11. **Extratos brasileiros.** Funcionalidade nova. O CSV já procura colunas pelo cabeçalho (`src/utils/importacao/importacaoParser.ts:139`); OFX não é lido.

## Lotes

**F1. Folhas (urgente)**

- BottomSheet: se a folha é reaberta durante a saída, espera o fim da saída e só então aparece, com chave nova.
- MenuAcoesItem: cada ação pode ter um passo seguinte que aparece dentro da mesma folha, com seta de voltar; a altura ajusta-se sozinha.
- Passam a este modelo: Renomear e Registar método (FolhaContasCartoes) e os encadeamentos de `depoisDaConta` no EcraCartoes. O que abre um alerta do sistema (Apagar) fica como está. Basta separar o corpo da FolhaRenomear (e da FolhaRegistarMetodo) da folha em si.
- Risco: a altura que se ajusta pode não animar bem com o react-native-screens. Provar no simulador antes de mudar mais folhas.
- Testes: abrir, fechar e reabrir antes do fim da saída (não pode ficar preso); o passo aparece e a seta volta ao menu.

**F2. Fatura (zona frágil, lógica partilhada em `src/`)**

- `cicloDaFatura` passa a receber o fecho e o vencimento: com vencimento depois do fecho, a fatura do mês M cobra o ciclo M; nos outros casos, M-1 como hoje.
- Chamadores: `fatura.ts:206`, `pagamentosFatura.ts:80`, `src/services/faturaService.ts:76`, `movel/registo/divisaoParcela.ts:186`, `EcraCartoes.tsx:668`, `copilotoPlano.ts:154`.
- Testes: fecho 2/vence 9, fecho 25/vence 5, sem fecho, fecho igual ao vencimento, dia 31 em fevereiro.
- Risco: nos cartões assim, faturas e pagamentos já gravados mudam de mês. Antes de gravar, ver na conta do Gabriel se existe algum cartão com vencimento depois do fecho e dizer-lhe o que muda. Mexe em `src/`: precisa do OK do Gabriel (web congelada).

**F3. Arrumar a folha de contas e mostrar o tipo**

- O formulário Adicionar ganha título de secção e `espaco.secao` a separá-lo da lista; pílulas e «Registar» em tamanho normal (44px).
- A regra de FolhaFixaGeral passa a função única («Nome · crédito» / «Nome · conta») usada nos 7 seletores do ponto 6, com teste.
- Cores: rever onde cada estilo de botão é usado (um só primário por ecrã), com capturas. A paleta não muda.

**F4. Cartões e contas**

- Na interface «Débito» passa a «Conta». Os dados continuam `debit`, sem migração.
- As listas aparecem em dois grupos, Contas e Cartões de crédito: função pura com teste, usada nas Definições e em Cartões.
- «Apagar» entra também na folha da conta no ecrã Cartões, reutilizando `excluirContaOuCartao`.
- Na Transferência, a lista mostra só contas. Uma transferência antiga com cartão continua a mostrar o cartão que tem.
- Ligar gastos de débito à conta: sem código novo, o nome novo resolve. Só se repensa se o amigo continuar com conta e cartão de débito registados à parte.

**F5. Agendar**

- Caminho próprio `fin_v5/agendadas`, que a web ignora (os totais da web não mudam). Regra nova em `database.rules.json`, só para o dono.
- No dia, o sino mostra «Confirmar». Confirmar cria o lançamento normal e apaga o agendado num só `update`.
- Notificação local às 9h com `expo-notifications`. Sem repetição (para isso já existem as fixas).
- Testes: escolher os agendados do dia; confirmar faz tudo numa só gravação; nada fica `undefined`.

**F6. Extratos do Brasil (por último)**

- Leitor de OFX em `movel/importacao/`, a acabar na mesma confirmação de hoje.
- Nomes de coluna do Nubank (date/title/amount): mexe em `src/utils`, só com OK do Gabriel.
- Testes com ficheiros reais anonimizados.

## O que só o Gabriel decide ou faz

1. Mexer em `src/utils` para corrigir a fatura (F2) e acrescentar colunas de bancos brasileiros (F6). O advisor recomenda sim: é lógica partilhada e o erro está igual na web.
2. Transferência só entre contas tira a hipótese de criar transferências novas a partir de um cartão de crédito. O advisor recomenda sim.
3. Nova dependência `expo-notifications`: o iPhone passa a pedir licença para notificar. O advisor recomenda sim.
4. Pedir ao amigo: que botões o confundiram nas cores; 1 ou 2 extratos reais (OFX/CSV) de um banco brasileiro, sem dados pessoais; os passos exatos que travaram «Cartões e contas».

## Auditoria dos botões (F3, 03/12/2026)

Lida no código (`movel/`), sem capturas. Nenhum desvio claro contra o CLAUDE.md: nada foi mudado.

- Primário: um por ecrã ou folha. Onde há dois no mesmo ficheiro (Importar, Registo Rápido, Transferência, Fatura, Parcela) são estados que não aparecem juntos (escolher ficheiro e rever; formulário e «Concluir»).
- Secundário: ações de apoio (Contas e cartões em Cartões, Seleção em massa, Ordenar), nunca ao lado de outro primário que lhe tire destaque.
- Neutro: ações de lista e de folha (Registar conta, Exportar, Ver mais, Tentar de novo). Fantasma: Cancelar, Limpar, Ver todos.
- Vermelho em apagar de verdade: Apagar despesa, abastecimento, transferência, teto, parcela, fundo, pagamento, conta, «Apagar o existente».
- Vermelho que não diz «Apagar», para o Gabriel decidir: «Descartar» na Caixa de saída e em Importar (deita fora registos por enviar ou linhas), e «Restaurar backup» (substitui os dados atuais). São destrutivos, por isso o vermelho é defensável; a alternativa é neutro com confirmação.
- Pedir ao amigo que botão o confundiu: sem isso não há como saber se o problema é a cor ou o tamanho (o tamanho já foi tratado na folha de contas).

## Não verificado

O ponto 4 no simulador (é hipótese), se a altura ajustável das folhas anima bem, e se o Gabriel tem algum cartão com vencimento depois do fecho.
