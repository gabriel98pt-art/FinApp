# PainelEditarReceita

**Para que serve:** cartão flutuante único para editar ou apagar uma receita (a partir do Início, Receitas ou Cartões › Transações), sem abrir menu intermédio nem a folha grande do registo rápido. Fonte/Categoria, Conta/Cartão e Calendário trocam como passos internos dentro do mesmo cartão ([PainelFlutuante](PainelFlutuante.md)).

**Props principais** (`movel/componentes/PainelEditarReceita.tsx`): `aberta`, `receitaId`, `aoFechar`. Grava por `atualizarLancamento`, muda de lado por `trocarLadoLancamento` («Virar despesa») e apaga por `apagarLancamento` depois de `confirmarAcao`.

**Estados:** passo principal (valor, descrição, data, fonte e conta, pílula discreta «Virar despesa», botão pequeno só com ícone da lixeira e «Guardar alterações»); passos internos com seta de voltar; a gravar; erro de validação ou recusa; guardado sem rede (aviso pelo [Toast](Toast.md) e fecha). Fechar com alterações por gravar pergunta antes de descartar.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): um só botão primário; vermelho reservado ao botão pequeno de apagar (alvo de 44 pt por `hitSlop`) e mensagens de erro. Aberto pela [BarraAbas](BarraAbas.md).

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<PainelEditarReceita
  aberta={editaReceita}
  receitaId={editandoId}
  aoFechar={() => useUiStore.getState().fecharRegistro()}
/>
```
