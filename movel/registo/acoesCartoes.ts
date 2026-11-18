// As duas ações de Cartões que pedem confirmação antes de gravar (P5e): apagar uma transferência e
// mover um carregamento para as despesas. Não há componente: o ecrã chama estas funções DEPOIS de a
// folha em que a pessoa estava acabar de sair (um alerta por cima de uma folha a sair falha no iOS).
// O aviso de sucesso sai de `gravarComLimite`; recusas e «já não existe» vão para o toast, nunca em
// silêncio.
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { moverCargaParaDespesas } from "./moverCarga";
import { MSG_SEM_SESSAO, type ResultadoRegisto } from "./registarLancamento";
import { apagarTransferencia } from "./registarTransferencias";

/** Diz à pessoa o que o resultado pede que ela saiba; o sucesso já foi avisado. */
function dizer(r: ResultadoRegisto) {
  if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}

/** Pergunta «Apagar esta transferência?» e apaga. */
export async function excluirTransferencia(id: Id): Promise<void> {
  if (!(await confirmarAcao(adaptarAoIdioma("Apagar esta transferência?")))) return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
  dizer(await apagarTransferencia(uid, id));
}

/** Pergunta «Mover {título} para despesas comuns?» (o verbo é «Mover», sem vermelho) e move. */
export async function moverCargaComPergunta(
  titulo: string,
  cargaId: Id,
  categoria: string,
): Promise<void> {
  if (
    !(await confirmarAcao(fraseComDado("Mover {} para despesas comuns?", titulo), {
      verbo: "Mover",
      perigo: false,
    }))
  )
    return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
  dizer(await moverCargaParaDespesas(uid, cargaId, categoria));
}
