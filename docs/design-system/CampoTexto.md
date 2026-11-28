# CampoTexto

**Para que serve:** campo de texto das folhas, com o rótulo por cima (o desenho dos campos do Registo rápido). Para dinheiro usa-se o `CampoMoeda`.

**Props principais** (`movel/componentes/CampoTexto.tsx`):

- `rotulo` (obrigatório): texto por cima e nome para o leitor de ecrã.
- `rotuloOculto`: não escreve o rótulo mas mantém-no para o leitor de ecrã; o campo ocupa a largura que sobra.
- Do `TextInput`: `value`, `onChangeText`, `editable`, `maxLength`, `keyboardType`, `placeholder`, `autoComplete`, `textContentType`, `secureTextEntry`, `autoCapitalize`, `onEndEditing`, `accessibilityLabel`.

**Estados:** vazio (com `placeholder` em texto suave); a escrever; só leitura (`editable={false}`). Com teclado numérico aparece a barra Concluir por cima do teclado (`movel/componentes/AcessorioConcluir.tsx`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2, 5 e 7): altura mínima de 44; cores, letra e cantos do tema (`movel/tema.ts`); rótulo e `placeholder` passam pelo idioma; sem botão preso ao teclado além do Concluir nativo.

**Exemplo** (`movel/ecras/definicoes/FolhaCategorias.tsx`):

```tsx
<CampoTexto
  rotulo={`Registar em ${titulo}`}
  rotuloOculto
  placeholder={fontes ? "Nova fonte…" : "Nova categoria…"}
  value={texto}
  onChangeText={setTexto}
  editable={!registando}
/>
```
