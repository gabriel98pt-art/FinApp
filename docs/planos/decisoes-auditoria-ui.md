# Decisões da auditoria de UI e movimento (nativa)

Decididas pelo Gabriel a 16/11/2026, depois de testar no iPhone. A auditoria completa está no artefacto «Auditoria UI FinApp». Tudo isto é só na nativa (`movel/`).

## Decidido

| Código | Decisão                                                                                                                                  |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| M1     | O «+» central fica como está: dois toques chegam, o menu mostra as 3 opções.                                                             |
| N1     | Sim. Caixa de saída passa a ecrã empurrado (desliza da direita, volta com o gesto da borda). Importar já é folha e fica.                 |
| N3     | Sim, dependência nova para menus nativos (a aprovar o nome exato antes de instalar).                                                     |
| N4     | Sim, nome por baixo de cada ícone da barra, como na TVDE Pro.                                                                            |
| V4     | Sim em princípio: lista mais acima. Ver «Quadro de resumo» abaixo.                                                                       |
| V5     | Sim, fundo em mesh para o vidro ter o que mostrar.                                                                                       |
| V11    | Sim, letra maior (17, 15, 13). Desfaz-se se não gostar.                                                                                  |
| M2     | Autorizado: peça comum de toque nos sítios tocáveis (botões e ícones encolhem, linhas ganham fundo suave, com passagem de 100 a 150 ms). |

## Pedidos novos (16/11)

1. **Folha de registo:** espaços grandes e vazios entre os campos e, ao subir o teclado, os campos mexem-se. Corrigir primeiro: é o que mais se usa.
2. **Títulos das páginas:** tirar (o nome da página vai para a barra de abas).
3. **Barra de abas:** manter sem efeito vidro total por causa do botão central, mas com nome por baixo de cada ícone. A aba «Mais» (3 pontos) passa a mostrar o ícone e o nome da página escondida que estiver aberta (ex.: abre Cartões, a aba mostra Cartões) e não os 3 pontos.
4. **Quadro de resumo** (Despesas, Receitas, Veículo): encolher.

## Para pensar: o que podia ser plano pago

A app foi pensada toda como gratuita. Como vai para a loja, convém decidir cedo o que fica de fora do plano grátis, porque tirar funções depois irrita quem já as usava. Sugestão a discutir, sem decisão:

- **Grátis:** registar, ver o mês, saldo, cartões e faturas, parcelas, backup, uma conta.
- **Pago:** comparação com meses anteriores e tendências, copiloto com IA (tem custo real por pedido), análise detalhada, exportação, relatórios, vários perfis ou contas, widget.
- Os números extra do quadro de resumo (comparações e projeções) são candidatos naturais ao pago, e o quadro grátis fica só com o número grande.

Isto exige decisão de negócio (preço, loja, compras na app) e não se faz antes de a conta paga da Apple estar aprovada. Fica aqui anotado para decidir depois.
