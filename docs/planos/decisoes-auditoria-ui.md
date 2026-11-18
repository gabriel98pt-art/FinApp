# Decisões da auditoria de UI e movimento (nativa)

Decididas pelo Gabriel a 16/11/2026, depois de testar no iPhone. A auditoria completa está no artefacto «Auditoria UI FinApp». Tudo isto é só na nativa (`movel/`).

**Foco atual:** só UI e UX. A parte burocrática (política de privacidade, dados, loja, plano pago) fica de fora por agora.

## Decidido

| Código | Decisão                                                                                                     |
| ------ | ----------------------------------------------------------------------------------------------------------- |
| M1     | O «+» central fica como está: dois toques chegam, o menu mostra as 3 opções.                                |
| M2     | Autorizado e feito: peça comum de toque (`Toque`).                                                          |
| M4     | Mais tarde: animar a entrada e a saída de linhas exige animar o conjunto todo.                              |
| N1     | Sim, feito. Caixa de saída é ecrã empurrado. Importar já é folha e fica.                                    |
| N2     | Essencial: botão «Concluir» nativo no teclado numérico, na peça comum do campo. O teclado não abre sozinho. |
| N3     | Sim, mas só depois de ele ver tudo no iPhone. Instala uma dependência nova: o nome pede a aprovação dele.   |
| N4     | Sim, feito. Nome por baixo de cada ícone da barra, como na TVDE Pro.                                        |
| N6     | NÃO. Sem botão Registar preso ao fundo: um botão agarrado ao teclado tapa informação enquanto se digita.    |
| V4     | Sim, feito. Lista mais acima, quadro de resumo com «Ver detalhe».                                           |
| V5     | Sim, feito. Fundo em mesh.                                                                                  |
| V6     | Sim: o degradê dos cartões de destaque segue a cor de destaque escolhida.                                   |
| V10    | Sim: o ícone das linhas leva a cor da categoria.                                                            |
| V11    | Sim, feito. Letra maior: corpo 14, título 17, rótulo 13. Desfaz-se com `git revert a0e1427`.                |
| Data   | Em caixa (cantos pequenos), como os outros campos da folha de registo, e não em cápsula. Pode mudar depois. |

## Pedidos novos (16/11)

1. **Folha de registo:** dois blocos, Categoria e Cartão lado a lado, Reembolso e Parcelar em pílulas, seta sutil que volta ao menu. Feito.
2. **Títulos das páginas:** tirados. O nome vive na barra de abas. Feito.
3. **Barra de abas:** nomes por baixo dos ícones, aba «Mais» a mostrar a página aberta. Feito.
4. **Quadro de resumo:** encolhido. Feito.

## Para depois: o que podia ser plano pago

Não é um plano agora. Vai-se afinando conforme se mexe na app. O Gabriel gostou da ideia, mas fica para depois, e não faz parte do foco atual.

A app foi pensada toda como gratuita. Como vai para a loja, convém decidir cedo o que fica de fora do plano grátis, porque tirar funções depois irrita quem já as usava. Sugestão a discutir, sem decisão:

- **Grátis:** registar, ver o mês, saldo, cartões e faturas, parcelas, backup, uma conta.
- **Pago:** comparação com meses anteriores e tendências, copiloto com IA (tem custo real por pedido), análise detalhada, exportação, relatórios, vários perfis ou contas, widget.
- Os números extra do quadro de resumo (comparações e projeções) são candidatos naturais ao pago, e o quadro grátis fica só com o número grande.

Isto exige decisão de negócio (preço, loja, compras na app) e não se faz antes de a conta paga da Apple estar aprovada.
