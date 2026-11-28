# SinoNotificacoes

**Para que serve:** o sino do cabeçalho: o que está vencido e por pagar agora (parcelas, fixas, faturas) e as categorias que estouraram o orçamento. É o retrato do momento, sem marcar como lido e sem nada gravado: paga-se e sai daqui.

**Props principais** (`movel/componentes/SinoNotificacoes.tsx`): `irPara` (tocar num lembrete leva ao ecrã do tipo, `POR_TIPO`). Exporta `detalheDaNotificacao`.

**Estados:** sem pendências (folha com [EstadoVazio](EstadoVazio.md) Tudo em dia); com pendências (selo vermelho com o número; folha grande acima de 5). Navega só depois de a folha sair (o iOS falha a meio da saída). O nome acessível diz quantas há.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 8): o vermelho do selo é aviso (número de alertas), permitido; o número dentro do selo não cresce com a letra.

**Exemplo** (`movel/componentes/CabecalhoApp.tsx`):

```tsx
<SinoNotificacoes irPara={irPara} />
```
