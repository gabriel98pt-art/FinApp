// Registar uma despesa ou receita simples na nativa (P4a): valida e monta (`montarRegisto`, a lógica
// pura, igual à da web), cria o id no telemóvel e grava por `criarDespesa`/`criarReceita`, que
// seguem pela caixa de saída. A folha `RegistoRapido` só recolhe o formulário e chama isto.
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import { gravarComLimite } from "@partilhado/services/gravarComLimite";
import { criarDespesa, criarReceita } from "@partilhado/services/lancamentosService";
import { localAtual } from "@partilhado/services/localAtual";
import { mensagemDeErroDados, recusaDefinitiva } from "@partilhado/utils/dados/erroDados";
import { montarRegisto, type EntradaRegisto } from "@partilhado/utils/lancamentos/montarRegisto";

export const MSG_ERRO_GRAVAR = "Não foi possível guardar. Tente de novo.";

export type ResultadoRegisto =
  /** Pedido ao servidor; `avisar` já recebeu «Despesa registada» ou «Guardado no telemóvel...». */
  | { estado: "pedido" }
  /** Faltou ou está errado algum campo: nada se gravou. */
  | { estado: "invalido"; erro: string }
  /** O servidor recusou dentro do limite: nada ficou na caixa de saída, pode-se corrigir e repetir. */
  | { estado: "recusado"; erro: string }
  /** Falha passageira: o pacote ficou na caixa de saída e segue sozinho. Repetir criaria outro
   *  registo com outro id, por isso quem chama não oferece repetir. */
  | { estado: "guardado" };

/** Um erro de gravação dentro do limite de espera (ver `gravarComLimite`) não lança: vem como
 *  `recusado` (com a mensagem para mostrar) ou `guardado`. */
export async function registarLancamento(
  uid: string,
  entrada: EntradaRegisto,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoRegisto> {
  const r = montarRegisto(entrada);
  if (!r.ok) return { estado: "invalido", erro: r.erro };
  try {
    if (r.tipo === "receita") {
      await gravarComLimite(uid, criarReceita(uid, r.dados), "Receita registada", avisar);
    } else {
      await gravarComLimite(uid, criarDespesa(uid, r.dados), "Despesa registada", avisar);
    }
    return { estado: "pedido" };
  } catch (e) {
    void registrarErro(uid, {
      mensagem: e instanceof Error ? e.message : String(e),
      pilha: e instanceof Error ? e.stack : undefined,
      url: localAtual(),
      timestamp: Date.now(),
    });
    if (recusaDefinitiva(e, auth.currentUser?.uid === uid)) {
      return { estado: "recusado", erro: mensagemDeErroDados(e, MSG_ERRO_GRAVAR) };
    }
    return { estado: "guardado" };
  }
}
