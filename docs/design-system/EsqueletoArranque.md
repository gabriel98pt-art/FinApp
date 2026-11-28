# EsqueletoArranque

**Para que serve:** o que se vê enquanto a conta não está pronta: o esqueleto do Início (um cartão grande e três linhas) em vez de uma rodinha num ecrã vazio.

**Props principais** (`movel/componentes/EsqueletoArranque.tsx`): nenhuma.

**Estados:** os do [Esqueleto](Esqueleto.md), de que é feito. O leitor de ecrã ouve A carregar a app.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 6): fundo e espaços do tema.

**Exemplo** (`movel/app/(conta)/_layout.tsx`):

```tsx
if (!pronta) return <EsqueletoArranque />;
```
