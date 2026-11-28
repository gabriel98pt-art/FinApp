# SeletorCor

**Para que serve:** a grelha de cores numa folha (6 colunas) e o botão Cor automática, que devolve `null`. Quem chama fecha a folha e grava.

**Props principais** (`movel/componentes/SeletorCor.tsx`): `aberta`, `aoFechar`, `titulo`, `valor`, `aoEscolher`, `coresEmUso` (marca com um ponto as cores de outras categorias, sem impedir), `corDeFundo` (só nas cores da app: desliga as que dão menos de 4,5:1 contra algum desses fundos), `cores`.

**Estados:** ativa (marca com a cor de contraste e um anel); em uso noutra categoria (ponto e aviso no nome acessível); sem contraste (desligada e lida como contraste insuficiente). O nome acessível de cada cor é o nome em português, nunca o código.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5, 6 e 8): cada célula tem mais de 44; contraste do texto de pelo menos 4,5:1.

**Exemplo** (`movel/ecras/definicoes/FolhaVeiculo.tsx`):

```tsx
<SeletorCor
  aberta={corAberta}
  aoFechar={() => setCorAberta(false)}
  titulo="Cor do Veículo"
  valor={corDaCategoriaVisual(cfg, "Veículo")}
  coresEmUso={cfg.categoriasDespesa.map((c) => corDaCategoriaVisual(cfg, c))}
  aoEscolher={aoEscolherCor}
/>
```
