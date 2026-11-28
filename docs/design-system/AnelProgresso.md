# AnelProgresso

**Para que serve:** o círculo pequeno (40) com «pagas/total» de uma parcela. Terracota enquanto há meses em aberto, verde quando está liquidada.

**Props principais** (`movel/componentes/AnelProgresso.tsx`): `pagas`, `total`, `quitada`. A fração vem de `fracaoDoAnel` (sem total, anel vazio).

**Estados:** em curso (terracota); liquidada (verde). O anel cresce ao entrar e desliza quando muda (`useCrescer`, de [BarraCresce](BarraCresce.md)); com movimento reduzido fica logo no valor final. Decorativo para o leitor de ecrã: a linha à volta diz tudo no nome acessível. O número não cresce com a letra do sistema (o anel tem tamanho fixo).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 8): cores do tema; o estado não depende só da cor, porque o número está dentro.

**Exemplo** (`movel/ecras/SecaoParcelas.tsx`):

```tsx
<AnelProgresso pagas={linha.pagas} total={linha.total} quitada={linha.quitada} />
```
