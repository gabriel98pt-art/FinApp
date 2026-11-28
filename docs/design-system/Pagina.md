# Pagina

**Para que serve:** o esqueleto de todo o ecrã: título, um controlo da página por baixo (o seletor de período) e o conteúdo, numa coluna que rola, com margem lateral de 16 e 24 entre secções. O conteúdo começa por baixo do [TopoApp](TopoApp.md) e avisa-o quando já rolou.

**Props principais** (`movel/componentes/Pagina.tsx`): `titulo`, `tituloVisivel` (escondido por omissão, mas lido pelo leitor de ecrã), `acao`, `children`, `style` (o recuo do fim, acima da barra de abas, entra por `paddingBottom`), `testID`.

**Estados:** título visível ou só para o leitor de ecrã; em foco (só a página em foco escreve no topo se está rolada).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 9 e 10): título grande de 34; cada secção é um quadro de vidro. O recuo vem de `useRecuoSobBarra` ([BarraAbas](BarraAbas.md)).

**Exemplo** (`movel/ecras/EcraInicio.tsx`):

```tsx
<Pagina titulo="Início" tituloVisivel={false} style={{ paddingBottom: recuo }}>
  {conteudo}
</Pagina>
```
