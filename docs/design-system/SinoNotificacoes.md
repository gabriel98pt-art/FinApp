# SinoNotificacoes

**Para que serve:** o sino do cabeçalho em [PainelFlutuante](PainelFlutuante.md): reúne apenas o que pede ação real agora — agendamentos por confirmar («Para confirmar») e contas vencidas («Em atraso»: parcelas, fixas, faturas), mais agendamentos futuros no fim. Alertas de orçamento ficam de fora porque já vivem nos anéis do Início.

**Props principais** (`movel/componentes/SinoNotificacoes.tsx`): `irPara` (tocar num atraso leva ao ecrã do tipo, `POR_TIPO`) e `rota` (o ecrã do cabeçalho: o toque num aviso de um agendado abre o painel só no sino da rota à vista, ver `agendadas/pedidoLembretes.ts`; com outra folha aberta só avisa). Exporta `detalheDaNotificacao`.

**Lançamentos agendados (F5):** cada item de «Para confirmar» fica em **1 linha limpa** — tocar na linha abre _Editar e confirmar_, e à direita ficam dois botões redondos pequenos: `✓` (Confirmar direto, com retorno tátil de sucesso) e `×` (Não aconteceu). «Agendadas» (futuras) fica no fim e abre o [MenuAcoesItem](MenuAcoesItem.md) com Editar e Apagar. O selo vermelho conta apenas «Em atraso» e «Para confirmar».

**Estados:** sem pendências ([EstadoVazio](EstadoVazio.md) Tudo em dia); com pendências (selo vermelho fixo que não cresce com a letra; painel grande acima de 4 itens). Navega só depois de o painel sair (`aoFicarFechada`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 8): o vermelho do selo é aviso (número de alertas), permitido; o número dentro do selo não cresce com a letra.

**Exemplo** (`movel/componentes/CabecalhoApp.tsx`):

```tsx
<SinoNotificacoes irPara={irPara} rota={rota} />
```
