// As ações do menu de uma despesa fixa em Despesas › Fixas: marcar ou desmarcar como paga (sem
// pergunta, como a web) e «Apagar» (pergunta e apaga ou encerra). O ecrã chama-as DEPOIS de o menu sair (um
// alerta por cima de uma folha a sair falha no iOS). Recusas e «já não existe» vão para o toast.
import { fraseComDado } from "../idioma/idioma";
import { useDespesasFixasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id, YearMonth } from "@partilhado/types";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import {
  alternarPagoDespesaFixaGeral,
  encerrarDespesaFixa,
  modoDeApagarFixa,
  PERGUNTA_APAGAR_FIXA,
} from "./registarDespesaFixa";
import { fixaJaTerminou, MSG_FIXA_ENCERRADA, MSG_FIXA_JA_NAO_EXISTE } from "./registarVeiculo";

/** Marca ou desmarca a fixa como paga em `mes`. */
export async function alternarPagoFixaComAviso(id: Id, mes: YearMonth): Promise<void> {
  const uid = uidAtual();
  if (uid) dizer(await alternarPagoDespesaFixaGeral(uid, id, mes));
}

/** Pergunta «Apagar {descrição}?», com o que vai acontecer, e apaga ou encerra a fixa. */
export async function excluirDespesaFixa(id: Id): Promise<void> {
  const fixa = useDespesasFixasStore.getState().itens.find((f) => f.id === id);
  if (!fixa) {
    mostrarToast(MSG_FIXA_JA_NAO_EXISTE);
    return;
  }
  // Verifica ANTES de perguntar: não se pergunta «Apagar X?» para depois recusar.
  if (fixaJaTerminou(fixa)) {
    mostrarToast(MSG_FIXA_ENCERRADA);
    return;
  }
  if (
    !(await confirmarAcao(
      fraseComDado(PERGUNTA_APAGAR_FIXA[modoDeApagarFixa(fixa)], fixa.descricao),
    ))
  )
    return;
  const uid = uidAtual();
  if (uid) dizer(await encerrarDespesaFixa(uid, id));
}
