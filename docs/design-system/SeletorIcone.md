# SeletorIcone

**Para que serve:** a grelha de ícones de categoria numa folha grande, que rola, e o botão Sem ícone, que devolve `null`. Quem chama fecha a folha e grava.

**Props principais** (`movel/componentes/SeletorIcone.tsx`): `aberta`, `aoFechar`, `titulo`, `valor` (id do ícone, ou vazio), `aoEscolher`.

**Estados:** ativo (contorno terracota e fundo mais forte, dito ao leitor de ecrã); os outros. O nome acessível de cada ícone é o nome em português, não o id.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 4, 5 e 8): Sem ícone é `Botao` fantasma pequeno; cada célula tem pelo menos 44.

**Exemplo** (`movel/ecras/definicoes/FolhaCategorias.tsx`):

```tsx
<SeletorIcone
  aberta={iconeDe.aberto}
  aoFechar={iconeDe.fechar}
  titulo={`Ícone de ${iconeDe.nome}`}
  valor={cfg.categoriaIcone?.[iconeDe.nome] ?? ""}
  aoEscolher={aoEscolherIcone}
/>
```
