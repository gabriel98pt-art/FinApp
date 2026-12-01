# LinhaDefinicao

**Para que serve:** a linha das listas de Definições. Ou leva a outro sítio (`aoTocar`, com o valor atual à direita e a seta), ou só apresenta um controlo à direita (`controlo`, por exemplo um [Seletor](Seletor.md) inline).

**Props principais** (`movel/componentes/LinhaDefinicao.tsx`): `titulo`, `valor`, `descricao` (segunda linha), `Icone`, `aoTocar`, `controlo`, `desativado`, `tom` (`"perigo"`: título em vermelho, só para a linha que apaga, por exemplo «Apagar conta»).

**Estados:** tocável (fundo suave ao premir; nome acessível título e valor); só apresentação; desativado (à vista, a meia opacidade, sem tocar); letra muito grande (o valor passa para baixo do título).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 7): altura mínima `altura.linhaLista` de `movel/tema.ts`; cresce com a letra. Para ligar e desligar, ver [LinhaInterruptor](LinhaInterruptor.md).

**Exemplo** (`movel/ecras/EcraDefinicoes.tsx`):

```tsx
<LinhaDefinicao
  titulo="Veículo"
  valor={rotuloTipoVeiculo(cfg.tipoVeiculo)}
  aoTocar={() => setVeiculoAberto(true)}
/>
```
