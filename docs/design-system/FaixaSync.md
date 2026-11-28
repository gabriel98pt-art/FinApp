# FaixaSync

**Para que serve:** os avisos globais, sempre acima do conteúdo, numa moldura amarela que não bloqueia nada: erro de sincronização (com Tentar novamente), sem ligação (os dados são os do último acesso) e a caixa de saída (registos por enviar e recusados, com Ver).

**Props principais** (`movel/componentes/FaixaSync.tsx`): `style`. O resto vem do estado da sincronização e de `useCaixaDeSaida`.

**Estados:** nada a dizer (não desenha); erro; sem ligação; por enviar; recusados. Vibra com aviso só quando um registo é recusado agora, não ao abrir a app.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa, Regras 3 e 4): amarelo, nunca vermelho; os botões são `Botao` neutro pequeno. Montada pelo [TopoApp](TopoApp.md).

**Exemplo** (`movel/componentes/TopoApp.tsx`):

```tsx
<FaixaSync style={{ marginHorizontal: espaco.margem, marginBottom: espaco.medio }} />
```
