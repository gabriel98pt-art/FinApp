# CartaoDoPagamento

**Para que serve:** a folha Cartão deste pagamento. Num lançamento que paga um mês de uma parcela só se muda o cartão de onde saiu o dinheiro; valor, data e descrição ficam travados, porque têm de bater com o cronograma da parcela.

**Props principais** (`movel/componentes/CartaoDoPagamento.tsx`): `aberta`, `despesaId`, `aoFechar`. Grava por `mudarCartaoDoPagamento`, que mantém o resto do registo.

**Estados:** a escolher; a gravar (seletor desativado, botão a carregar); erro (frase na folha, que fica aberta); guardado no telemóvel sem rede (aviso e fecha). Se o lançamento desapareceu entretanto, diz-se e não se cria outro. Fechar com o cartão mexido pergunta antes de descartar ([BottomSheet](BottomSheet.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3 e 7): um só primário; erros de gravação pelo [Toast](Toast.md) ou na folha. Aberta pela [BarraAbas](BarraAbas.md).

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<CartaoDoPagamento
  aberta={edicaoAberta && editaPagamentoDeParcela}
  despesaId={editandoId}
  aoFechar={() => useUiStore.getState().fecharRegistro()}
/>
```
