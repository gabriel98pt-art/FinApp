# SinoNotificacoes

**Para que serve:** o sino do cabeçalho: o que está vencido e por pagar agora (parcelas, fixas, faturas) e as categorias que estouraram o orçamento. É o retrato do momento, sem marcar como lido e sem nada gravado: paga-se e sai daqui.

**Props principais** (`movel/componentes/SinoNotificacoes.tsx`): `irPara` (tocar num lembrete leva ao ecrã do tipo, `POR_TIPO`) e `rota` (o ecrã do cabeçalho: o toque num aviso de um agendado abre a folha só no sino da rota à vista, ver `agendadas/pedidoLembretes.ts`; com outra folha aberta só avisa). Exporta `detalheDaNotificacao`.

**Lançamentos agendados (F5):** a folha também mostra «Para confirmar» (os agendados de hoje e atrasados, por cima dos lembretes) com os botões Confirmar (primário só no primeiro; nos seguintes secundário), Editar e confirmar e Não aconteceu, e «Agendadas» (as futuras, no fim; tocar abre o [MenuAcoesItem](MenuAcoesItem.md) com Editar e Apagar). O selo conta os lembretes e os «Para confirmar». As ações vêm de `movel/registo/acoesAgendadas.ts`.

**Estados:** sem pendências (folha com [EstadoVazio](EstadoVazio.md) Tudo em dia); com pendências (selo vermelho com o número; folha grande acima de 5). Navega só depois de a folha sair (o iOS falha a meio da saída). O nome acessível diz quantas há.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 8): o vermelho do selo é aviso (número de alertas), permitido; o número dentro do selo não cresce com a letra.

**Exemplo** (`movel/componentes/CabecalhoApp.tsx`):

```tsx
<SinoNotificacoes irPara={irPara} rota={rota} />
```
