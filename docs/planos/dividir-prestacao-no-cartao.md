# Pagar uma prestação com outro cartão e dividi-la no cartão

Plano de 01/12/2026: um desenho do finapp-advisor e outro do agente Fable, feitos em separado e juntos pelo advisor. Ainda não está implementado.

## O problema

Com a SeQura ou a Klarna, cada prestação sai do cartão que o Gabriel escolher, e ele pode trocar o cartão de uma só prestação. Às vezes passa uma prestação no AB Gold e divide-a em várias, com juros, na app do ActivoBank. Hoje a app não deixa escolher o cartão ao pagar, nem dividir. A divisão regista-se à mão como uma compra nova, e os gastos do mês contam o mesmo dinheiro duas vezes: a prestação original e as fatias. A fatura do cartão está certa.

Casos reais: a Impress (prestação de setembro, 182,03 €, dividida em 3 × 61,72 €) e o monitor (prestação de novembro, 252,81 €, dividida em 6 × 43,41 €).

## Desenho

- **Dados:** dois campos opcionais na fatia (a parcela nova), `divisaoDeParcela: Id` e `divisaoDeMes: YearMonth`. A parcela original não muda: o mês dividido fica com `pagoPorMes[mes] = true` e o espelho sem `contaCartao`. Se a fatia for apagada, a original volta a contar sozinha. As regras do banco não mudam (`database.rules.json` valida por profundidade e tamanho).
- **Contagem nos gastos:** uma função pura nova, `chavesDivididas(parcelas)`, que valida o que vem do banco. Os sítios que somam parcelas saltam o par (original, mês dividido):
  - em `parcelas.ts`: `contribuicaoParcelasMes`, `totalParcelasNoMes`, `pagoNoMes` e `totalParcelasGeral`;
  - `orcamento.ts`, `despesaPorCategoria.ts`, `transacoes.ts` e `copiloto.ts`;
  - `resumoMensal.ts` (fluxo de caixa), por um parâmetro opcional.

  As fatias contam como qualquer parcela, nos meses delas, com juros.

- **Fatura:** `fatura.ts` não muda. As fatias entram como débito direto no cartão, e o espelho da original, sem cartão, fica de fora.
- **Pagar com outro cartão:** `pagarMesParcela` ganha o parâmetro opcional `contaCartao`. Sem ele, faz o mesmo de hoje.
- **Dividir:** a função pura `montarDivisao` (ficheiro novo `divisaoParcela.ts`) e o serviço `dividirMesNoCartao` gravam num só update a fatia (débito direto, total = valor de cada × vezes) e põem `contaCartao: null` no espelho. Para dividir um mês:
  - tem de estar pago com `true`, ter espelho sem `fatPagId` e ainda não estar dividido;
  - o cartão tem de ser de crédito, com pelo menos 2 fatias;
  - não se divide uma fatia.

  Na app, o caminho é «Pagar com AB Gold» e depois «Dividir».

- **Desfazer a divisão:** só enquanto nenhum mês da fatia estiver pago. Apaga a fatia e devolve o cartão ao espelho, num só update. O estorno de um mês dividido fica bloqueado (`mesEstornavel`).
- **Apagar:**
  - ao apagar a original (`excluirParcela`), o espelho do mês dividido não pode virar despesa solta;
  - ao apagar uma fatia com meses pagos, a confirmação avisa que a original volta a contar.
- **Ecrãs da nativa:**
  - `FolhaPagarMes.tsx` (com base em `CartaoDoPagamento.tsx`);
  - `FolhaDividirParcela.tsx`, com o resumo «3 × 61,72 € = 185,16 € · juros 3,13 €» e um aviso se a fatura daquele ciclo já tiver pagamentos;
  - os botões em `AcoesDaParcela.tsx`;
  - a marca «dividida» no quadro de cada mês.
- **Web:** `src/pages` não muda. A lógica partilhada só altera os números das parcelas com os campos novos, e a edição na web guarda-os.

## Migração dos 2 casos

Um só update, que só acrescenta os 2 campos às 2 fatias que já existem («impress parcela setembro» e «monitor parcela novembro»). Antes de gravar, mostra-se ao Gabriel o antes e o depois: os gastos de setembro descem 182,03 € e os de novembro 252,81 €. A fatura do AB Gold não muda.

## Testes

- `chavesDivididas` com dados inválidos.
- Cada sítio de contagem com o caso da Impress.
- `montarDivisao`, sem `undefined`.
- A fatura do AB Gold igual antes e depois.
- O estorno bloqueado.
- Casos `soNativa` em `src/testes/casosParcelasEscrita.ts`, sem tocar nos que já existem.

## Ordem de trabalho

1. Lógica pura, `resumoMensal` e testes.
2. Migração dos 2 casos.
3. Pagar com outro cartão.
4. Dividir e desfazer.
5. `excluirParcela` e avisos.
6. Documentação e HISTORICO.

## Fica de fora

- `contas.ts` e `copiloto.ts` contam um mês pago com outro cartão no cartão da compra. Já acontece hoje; fica para um lote seguinte.
- Dividir um mês por pagar ou uma fatia já dividida.

## Perguntas ao Gabriel

1. ~~Mexer em `src/utils` e `src/services`?~~ Decidido a 01/12/2026: o Gabriel quer a web parada e só aceita mexer se for necessário e o advisor concordar. O advisor disse que é **necessário**, mas só nas contas partilhadas: `chavesDivididas` mais um filtro de uma linha em 9 funções, e parâmetros opcionais em `resumoMensal`, `pagarMesParcela` e `excluirParcela`. Dividir e desfazer ficam em `movel/registo/`. Nada em `src/pages`, `src/layout` nem `ios/`. Os testes atuais passam sem lhes tocar, e um teste novo prova que, sem os campos novos, o resultado é igual ao de antes.
2. ~~Categoria das fatias?~~ Decidido a 01/12/2026: **a categoria da compra** («qualquer compra tem de ter categoria»). A fatia herda a categoria da parcela original. Na migração, as 2 fatias passam de «Parcelas» para Saúde (Impress) e Eletrônicos (monitor).
