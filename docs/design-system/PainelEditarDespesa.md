# PainelEditarDespesa

**Para que serve:** cartão flutuante único para editar ou apagar uma despesa corrente (a partir do Início, Despesas ou Cartões › Transações), sem abrir menu intermédio nem a folha grande do registo rápido. Categoria/Fonte, Cartão/Conta, Calendário e Despesa de origem trocam como passos internos dentro do mesmo cartão ([PainelFlutuante](PainelFlutuante.md)).

**Props principais** (`movel/componentes/PainelEditarDespesa.tsx`): `aberta`, `despesaId`, `aoFechar`. Grava por `atualizarLancamento`, muda de lado por `trocarLadoLancamento` («Virar receita») e apaga por `apagarLancamento` depois de `confirmarAcao`.

**Estados:** passo principal (valor, descrição, data, categoria e cartão, pílulas discretas «Reembolso» e «Virar receita», botão pequeno só com ícone da lixeira e «Guardar alterações»); passos internos com seta de voltar; a gravar; erro de validação ou recusa; guardado sem rede (aviso pelo [Toast](Toast.md) e fecha). Fechar com alterações por gravar pergunta antes de descartar.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): um só botão primário; vermelho reservado ao botão pequeno de apagar (alvo de 44 pt por `hitSlop`) e mensagens de erro. Aberto pela [BarraAbas](BarraAbas.md).

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<PainelEditarDespesa
  aberta={edicaoAberta && editaDespesaCorrente}
  despesaId={editandoId}
  aoFechar={() => useUiStore.getState().fecharRegistro()}
/>
```
