// A única ação dos Fundos que pede confirmação antes de gravar (P7d): apagar. Não há componente: o
// ecrã chama esta função sem nenhuma folha aberta (um alerta por cima de uma folha falha no iOS).
// A web também pergunta («Apagar o fundo {nome}?»). O aviso de sucesso sai de `gravarComLimite`;
// recusas e «já não existe» vão para o toast, nunca em silêncio.
import { fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { apagarFundoNativo } from "./registarFundos";
import { MSG_SEM_SESSAO } from "./registarLancamento";

/** Pergunta «Apagar o fundo {nome}?» (o único vermelho) e apaga. */
export async function excluirFundo(id: Id, nome: string): Promise<void> {
  if (!(await confirmarAcao(fraseComDado("Apagar o fundo {}?", nome)))) return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
  const r = await apagarFundoNativo(uid, id);
  if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}
