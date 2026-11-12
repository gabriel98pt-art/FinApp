import type { ResultadoRegisto } from "../../registo/registarLancamento";
import { dizer, uidAtual } from "../../registo/acoesVeiculo";
import { usePedidoUnico } from "../tvde/usePedidoUnico";

/** Uma alteração de Definições de cada vez POR CONTROLO: um segundo toque antes de o primeiro
 *  acabar não pede outra vez (`emCurso` desliga o controlo). Sem sessão diz-o; recusas e «guardado
 *  no telemóvel» vão para o toast (o sucesso já foi avisado por `gravarComLimite`). Cada controlo
 *  chama este hook uma vez. */
export function useAlteracao() {
  const { emCurso, correr } = usePedidoUnico();

  async function alterar(pedido: (uid: string) => Promise<ResultadoRegisto>) {
    const uid = uidAtual();
    if (!uid) return;
    const resultado = await correr(() => pedido(uid));
    if (resultado) dizer(resultado);
  }

  return { emCurso, alterar };
}
