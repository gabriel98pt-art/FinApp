# Seletor

**Para que serve:** o seletor da app, no lugar de um menu do sistema: um gatilho com o valor atual e a lista completa numa folha, cada opção uma linha de 44. Serve para qualquer lista de textos (cartões, categorias, moedas, ações de importação).

**Props principais** (`movel/componentes/Seletor.tsx`): `rotulo` (título da folha e nome acessível), `rotuloVisivel` (rótulo curto na variante `linha`), `valor`, `opcoes`, `aoMudar`, `rotuloOpcao` (texto mostrado diferente do guardado), `rotuloVazio` (opção que limpa a escolha), `semEscolha` (texto do gatilho sem escolha, sem opção de limpar), `renderIcone`, `aviso` (lista vazia), `desativado`, `variante` (`campo` com rótulo em cima, `inline` compacto ou `linha` horizontal sem caixa dupla), `invalido`.

**Estados:** sem escolha; com escolha (a ativa marcada na folha); desativado (meia opacidade); inválido (sem desenho próprio, chega ao leitor de ecrã como dica); folha grande acima de 8 opções (`OPCOES_PARA_FOLHA_GRANDE`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): inválido não pinta de vermelho (vermelho só para apagar); o inline desenha 36 e mantém 44 de alvo. Com o círculo da categoria, ver [SeletorCategoria](SeletorCategoria.md).

**Exemplo** (`movel/ecras/FolhasDeFatura.tsx`):

```tsx
<Seletor
  rotulo="Sai de"
  valor={de}
  opcoes={dados.contasDebito}
  rotuloOpcao={nomeDe}
  aoMudar={setDe}
  desativado={ocupado}
/>
```
