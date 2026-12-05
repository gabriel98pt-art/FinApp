# BottomSheet

**Para que serve:** folha que sobe de baixo, sobre a folha nativa do iOS (`formSheet`). O arrasto, a mola, o véu, o pegador, o teclado e o movimento reduzido são do sistema; o componente não tem gestos nem animações próprios.

**Props principais** (`movel/componentes/BottomSheet.tsx`):

- `aberta`, `aoFechar`, `titulo` (obrigatórias); `tituloFixo` quando o título é texto fixo da app (passa pelo idioma).
- `tamanho`: `conteudo` (por omissão, altura do conteúdo, sem rolagem) ou `grande` (quase o ecrã todo, com rolagem).
- `temAlteracoes`: barra o arrasto para fechar e pergunta se quer descartar.
- `aoVoltar` e `rotuloVoltar`: seta de voltar no lugar de fechar.
- `aoFicarFechada`: corre quando a folha saiu de vez (para abrir um alerta depois dela).

**Cabeçalho:** `espaco.secao` por cima, título centrado em `letra.destaque` com `peso.forte` numa faixa de `alvo` (a seta de voltar fica à mesma altura), `espaco.bloco` por baixo e uma linha de 1 (`tema.separador`) de borda a borda; o conteúdo começa `espaco.bloco` abaixo dela. O título nunca muda de maiúsculas (leva nomes escritos pela pessoa).

**Apagar no fim da folha:** o botão `perigo` pequeno fica centrado (`style={{ alignSelf: "center", marginTop: espaco.bloco }}`).

**Estados:** fechada; a abrir; aberta; com alterações (fecho barrado); a sair (dá-se por fechada ao fim de `TEMPO_MAXIMO_DA_SAIDA_MS` se o sistema não avisar). Se `aberta` volta a ser verdadeira enquanto a saída ainda corre, a folha espera pelo fim da saída e entra com chave nova (pôr o mesmo ecrã de volta fazia o iOS recusar e a folha deixava de abrir até reiniciar a app); `aoFicarFechada` corre nesse fim de saída como sempre.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 6 e 10): um só `primario` dentro da folha; o botão Guardar no fim é `Botao` `grande`; claro e escuro; zona frágil de gestos (ver `CLAUDE.md`).

**Exemplo** (`movel/ecras/FolhaCopiloto.tsx`):

```tsx
<BottomSheet tituloFixo aberta={aberta} aoFechar={aoFechar} titulo="Copiloto" tamanho="grande">
  {conteudo}
</BottomSheet>
```
