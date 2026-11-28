# SeletorOrdem

**Para que serve:** a ordenação das listas de lançamentos: um botão redondo que abre uma folha com as quatro ordens, a atual marcada. Não fica guardada: sair do ecrã volta a Mais recentes.

**Props principais** (`movel/componentes/SeletorOrdem.tsx`): `valor`, `aoMudar`.

**Estados:** folha fechada; aberta (opções como botões de opção, a ativa com visto e cor de destaque).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 4 e 5): o botão é `Botao` neutro pequeno só com ícone, com o nome acessível completo; linhas de 44. Para listas com mais critérios, ver [SeletorOrdemFolha](SeletorOrdemFolha.md).

**Exemplo** (`movel/ecras/EcraReceitas.tsx`):

```tsx
<SeletorOrdem valor={ordem} aoMudar={setOrdem} />
```
