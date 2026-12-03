# RegistoRapido

**Para que serve:** a folha do registo: despesa ou receita (com valor, descrição, data, categoria ou fonte e conta), e também reembolso, compra parcelada e, com o módulo Veículo ligado, abastecimento e despesa do veículo. Serve para criar e para editar. É o maior componente da app; o comentário no topo do ficheiro descreve cada modo.

**Props principais** (`movel/componentes/RegistoRapido.tsx`): `aberta`, `tipo` (`TipoFolha`: `despesa`, `receita`, `carga`, `despesaVeiculo`), `editandoId` (edição: os campos arrancam com o que está guardado), `preenchimento` (valor e descrição sugeridos pelo link do registo), `agendada` (um agendado vindo do sino: `modo` `editar` ou `confirmar`, ver `movel/agendadas/pedidoAgendada.ts`), `aoFechar`, `aoVoltar` (seta de volta ao menu do «+»), `aoFicarFechada`.

**Agendar (F5):** com a data depois de hoje, num registo novo simples, aparece o interruptor «Agendar e lembrar no dia» por baixo da data (desligado por omissão); ligado, o primário passa a «Agendar». Aberta com `agendada`, a folha diz «Editar agendado» (Guardar alterações) ou «Confirmar lançamento» (Confirmar), sem reembolso nem parcelas.

**Estados:** criar; editar (botão Guardar alterações); reembolso e parcelar (pílulas, a que não se pode usar fica esbatida); a gravar; erro (a folha fica aberta com os dados e diz porquê); sem rede (passados 2 s o registo fica guardado no telemóvel e a folha mostra isso, com Concluir). O formulário recomeça cada vez que a folha abre. Vibra com sucesso ao guardar.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa, Regras 3, 4 e 7): um só primário, com o verbo Registar; erros por `mensagemDeErroDados` (`src/utils/dados/erroDados.ts`). Zona frágil (parcelas). Aberto pela [BarraAbas](BarraAbas.md) depois do [MenuRegisto](MenuRegisto.md).

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<RegistoRapido
  aberta={registoAberto}
  tipo={tipoRegisto}
  editandoId={null}
  aoVoltar={voltarAoMenu}
  aoFechar={() => setRegistoAberto(false)}
/>
```
