# Botao

**Para que serve:** o único botão da app. Tudo o que é ação tocável com texto ou ícone passa por ele; o que não encaixa é controlo próprio (segmento, chip, selo).

**Props principais** (`movel/componentes/Botao.tsx`):

- `variante` (obrigatória): `primario`, `secundario`, `neutro`, `fantasma`, `perigo`.
- `tamanho`: `pequeno` (34 de altura, alvo de 44), `normal` (44, por omissão), `grande` (52, largura toda).
- `aoTocar`, `carregando`, `desativado`, `selecionado`, `style`, `testID`.
- `soIcone` com `accessibilityLabel` obrigatório (a frase inteira).

**Estados:** normal; premido (encolhe um pouco, sem encolher com movimento reduzido); desativado (meia opacidade); carregando (indicador no lugar do texto, mesma largura, marcado como ocupado); selecionado (dito ao leitor de ecrã).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secções O botão e Regras 3 a 5): um só `primario` por ecrã; `perigo` só para apagar; alvo de pelo menos 44; o texto diz o verbo da ação.

**Exemplo** (`movel/ecras/AcoesDaParcela.tsx`):

```tsx
<Botao variante="primario" style={largo} aoTocar={pedidos.aoPagarMes}>
  {`Pagar ${nomeDoMes(acoes.pagarMes)}`}
</Botao>
```
