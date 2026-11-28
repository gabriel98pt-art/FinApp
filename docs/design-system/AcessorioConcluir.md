# AcessorioConcluir

**Para que serve:** a barra com «Concluir» por cima do teclado numérico do iPhone, que não tem tecla para fechar. Só iOS: no Android não desenha nada, porque o teclado já traz essa tecla.

**Props principais** (`movel/componentes/AcessorioConcluir.tsx`): não é um componente com props, é o hook `useAcessorioConcluir()`. Devolve `propsCampo` (espalhar no campo) e `acessorio` (desenhar ao lado do campo). Um só por componente serve vários campos.

**Estados:** no iOS, visível enquanto o teclado do campo ligado está aberto; no Android, nada.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 4 e 7; `DESIGN.md`, regra 9): o «Concluir» é um `Botao` fantasma com nome acessível completo; o código só de iOS fica isolado neste ficheiro.

**Exemplo** (`movel/ecras/FolhaEditarParcela.tsx`):

```tsx
const { propsCampo, acessorio } = useAcessorioConcluir();
```
