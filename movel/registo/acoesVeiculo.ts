// As ações do Veículo que pedem confirmação antes de gravar (P8c): apagar um abastecimento, uma
// despesa do veículo ou um registo de km; desde a P8d também encerrar («apagar») uma despesa fixa e
// apagar um local de abastecimento. Não há componente: o ecrã chama estas funções DEPOIS de a
// folha (ou o menu) em que a pessoa estava acabar de sair (um alerta por cima de uma folha a sair
// falha no iOS). O aviso de sucesso sai de `gravarComLimite`; recusas e «já não existe» vão para o
// toast, nunca em silêncio. As frases são as da web.
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Id, YearMonth } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { MSG_SEM_SESSAO, type ResultadoRegisto } from "./registarLancamento";
import {
  alternarPagoFixa,
  apagarCarga,
  apagarDespesaVeiculo,
  apagarKm,
  apagarLocal,
  criarLocal,
  encerrarFixa,
  fixaJaTerminou,
  MSG_FIXA_ENCERRADA,
  MSG_FIXA_JA_NAO_EXISTE,
} from "./registarVeiculo";

/** Diz à pessoa o que o resultado pede que ela saiba; o sucesso já foi avisado. */
export function dizer(r: ResultadoRegisto) {
  if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}

export function uidAtual(): string | null {
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) mostrarToast(MSG_SEM_SESSAO);
  return uid ?? null;
}

/** Pergunta «Apagar este abastecimento?» e apaga. */
export async function excluirCarga(id: Id): Promise<void> {
  if (!(await confirmarAcao(adaptarAoIdioma("Apagar este abastecimento?")))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarCarga(uid, id));
}

/** A pergunta de apagar uma despesa do veículo. No espelho de uma fixa paga, acrescenta que a fixa
 *  continua marcada como paga (apagar o espelho não desmarca a fixa). */
export function perguntaDeApagarDespesa(id: Id): string {
  const despesa = useVeiculoStore.getState().dados.despesas.find((d) => d.id === id);
  const base = "Apagar esta despesa do veículo?";
  return despesa?.origem === "fixa" && despesa.fixaMes
    ? `${base} A fixa continua marcada como paga em ${rotuloMes(despesa.fixaMes)}.`
    : base;
}

/** Pergunta «Apagar esta despesa do veículo?» e apaga. */
export async function excluirDespesaVeiculo(id: Id): Promise<void> {
  if (!(await confirmarAcao(adaptarAoIdioma(perguntaDeApagarDespesa(id))))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarDespesaVeiculo(uid, id));
}

/** Pergunta «Apagar este registo de km?» e apaga. */
export async function excluirKm(id: Id): Promise<void> {
  if (!(await confirmarAcao(adaptarAoIdioma("Apagar este registo de km?")))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarKm(uid, id));
}

/** Marca ou desmarca a fixa como paga em `mes`. Não pergunta (a web também não). */
export async function alternarPagoComAviso(fixaId: Id, mes: YearMonth): Promise<void> {
  const uid = uidAtual();
  if (uid) dizer(await alternarPagoFixa(uid, fixaId, mes));
}

/** Pergunta «Apagar {descrição}?» e encerra a fixa (não a apaga: o histórico de meses pagos fica). */
export async function excluirFixa(id: Id): Promise<void> {
  const fixa = useVeiculoStore.getState().dados.despesasFixas.find((f) => f.id === id);
  if (!fixa) {
    mostrarToast(MSG_FIXA_JA_NAO_EXISTE);
    return;
  }
  // Verifica ANTES de perguntar: não se pergunta «Apagar X?» para depois recusar.
  if (fixaJaTerminou(fixa)) {
    mostrarToast(MSG_FIXA_ENCERRADA);
    return;
  }
  if (!(await confirmarAcao(fraseComDado("Apagar {}?", fixa.descricao)))) return;
  const uid = uidAtual();
  if (uid) dizer(await encerrarFixa(uid, id));
}

/** Regista o local escrito. Devolve `true` se o pedido seguiu (o campo pode esvaziar-se); numa
 *  recusa o toast diz porquê e o texto fica para a pessoa corrigir. */
export async function registarLocalComAviso(nome: string): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  const r = await criarLocal(uid, nome);
  dizer(r);
  return r.estado === "pedido" || r.estado === "guardado";
}

/** Pergunta «Apagar {local}? Abastecimentos já registados não mudam.» e apaga o local da lista. */
export async function excluirLocal(nome: string): Promise<void> {
  if (
    !(await confirmarAcao(fraseComDado("Apagar {}? Abastecimentos já registados não mudam.", nome)))
  )
    return;
  const uid = uidAtual();
  if (uid) dizer(await apagarLocal(uid, nome));
}
