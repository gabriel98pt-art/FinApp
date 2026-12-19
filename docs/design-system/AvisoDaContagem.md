# AvisoDaContagem

**Para que serve:** na primeira abertura depois de o cartão passar a contar quando a fatura é paga, avisa a pessoa uma única vez e pede a confirmação das faturas antigas sem pagamento registado.

**Props principais** (`movel/componentes/AvisoDaContagem.tsx`): `ativo` (desligado sem sessão e no modo de demonstração).

**Estados:** fechado quando não há nada a dizer; só o aviso, com «Entendi»; ou a lista das faturas antigas, cada uma com interruptor e data, com «Confirmar». Fechar sem confirmar deixa para a próxima abertura.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md)): textos curtos, alvos de 44px e claro e escuro. Usa o [PainelFlutuante](PainelFlutuante.md), a [LinhaInterruptor](LinhaInterruptor.md) e o [SeletorData](SeletorData.md).

**Exemplo** (`movel/app/(conta)/_layout.tsx`):

```tsx
<AvisoDaContagem ativo={livre && !demoLigado()} />
```
