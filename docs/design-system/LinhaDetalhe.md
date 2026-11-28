# LinhaDetalhe

**Para que serve:** uma linha rótulo e valor das folhas de detalhe: o rótulo suave à esquerda, o valor à direita, com um fio por cima (menos na primeira).

**Props principais** (`movel/componentes/LinhaDetalhe.tsx`): `rotulo`, `valor`, `primeira`, `cor` (só quando o valor tem de ter cor, como o verde de pago).

**Estados:** normal; letra muito grande (o valor passa para baixo do rótulo). Para o leitor de ecrã é uma só frase; um valor escondido pelo modo discreto é lido como valor oculto.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 5 e 11): alvo de 44; cor só por token do tema.

**Exemplo** (`movel/ecras/SecaoParcelas.tsx`):

```tsx
<LinhaDetalhe rotulo="Cartão" valor={aberta.nomeCartao ?? "Sem cartão"} primeira />
```
