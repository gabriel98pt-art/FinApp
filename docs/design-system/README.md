# Design system da app nativa, por componente

Uma página curta por componente de `movel/componentes/`: para que serve, props, estados, regras e um exemplo. As regras gerais (tokens, botões, 44px, claro e escuro, movimento, textos) estão em [estilos-e-design-system.md](../estilos-e-design-system.md) e no `DESIGN.md`; aqui só se remete para elas, sem as repetir.

| Página                           | Componente                                 |
| -------------------------------- | ------------------------------------------ |
| [Botao.md](Botao.md)             | O único botão (5 estilos, 3 tamanhos)      |
| [CampoTexto.md](CampoTexto.md)   | Campo de texto com rótulo, para as folhas  |
| [BottomSheet.md](BottomSheet.md) | Folha inferior sobre a folha nativa do iOS |
| [Toast.md](Toast.md)             | Aviso curto que desce do topo              |

Os outros componentes ainda não têm página. O teste `movel/designSystemDocs.test.ts` falha se um componente novo aparecer sem página e sem estar na lista de exceções, se uma página citar um caminho que não existe, ou se um componente da lista de exceções já tiver página (a lista só encolhe: ao escrever uma página, tira-se o nome da lista).
