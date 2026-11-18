// Editar e apagar a partir de uma linha de lista (Início, Receitas, Despesas): as travas, a
// confirmação e o aviso de falha. Não há componente: as listas chamam estas duas funções com o
// tipo e o id, e a folha de edição abre-se pelo `uiStore` (a mesma chave que a web usa).
import { fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import type { Id } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { bloqueioDeAcao } from "@partilhado/utils/lancamentos/montarRegisto";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { apagarLancamento, MSG_SEM_SESSAO } from "./registarLancamento";

export type TipoLancamento = "despesa" | "receita";

const procurar = (tipo: TipoLancamento, id: Id) =>
  (tipo === "receita" ? useReceitasStore : useDespesasStore)
    .getState()
    .itens.find((i) => i.id === id);

/** Abre a folha em modo edição, ou diz porque não (pagamento de fatura). Um pagamento de parcela
 *  abre a folha «Cartão deste pagamento» (a `BarraAbas` escolhe-a pelo `origem`): valor, data e
 *  descrição ficam travados, como na web. */
export function editarLancamento(tipo: TipoLancamento, id: Id): void {
  const item = procurar(tipo, id);
  if (!item) return;
  const bloqueio = item.origem === "parc" ? null : bloqueioDeAcao(item, "editar");
  if (bloqueio) {
    mostrarToast(bloqueio);
    return;
  }
  useUiStore.getState().abrirRegistro(tipo, id);
}

/** Pede confirmação e apaga. Sem rede o pedido fica na caixa de saída e segue sozinho; o aviso
 *  chega pelo toast. */
export async function excluirLancamento(tipo: TipoLancamento, id: Id): Promise<void> {
  const item = procurar(tipo, id);
  if (!item) return;
  const bloqueio = bloqueioDeAcao(item, "apagar");
  if (bloqueio) {
    mostrarToast(bloqueio);
    return;
  }
  if (!(await confirmarAcao(fraseComDado("Apagar {}?", item.descricao)))) return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) {
    mostrarToast(MSG_SEM_SESSAO);
    return;
  }
  const r = await apagarLancamento(uid, tipo, id);
  if (r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}
