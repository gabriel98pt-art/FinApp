// A única ação do Orçamento que pede confirmação antes de gravar (P7c): apagar um teto. Não há
// componente: o ecrã chama esta função DEPOIS de a folha do teto acabar de sair (um alerta por cima
// de uma folha a sair falha no iOS). A web apaga sem perguntar; aqui pergunta (decisão do advisor:
// um toque ao lado de «Guardar alterações» não pode apagar sozinho). O aviso de sucesso sai de
// `gravarComLimite`; recusas e «já não existe» vão para o toast, nunca em silêncio.
import { fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { MSG_SEM_SESSAO } from "./registarLancamento";
import { apagarTeto } from "./registarOrcamento";

/** Pergunta «Apagar o teto de {categoria}?» (o único vermelho) e apaga. */
export async function excluirTeto(categoria: string): Promise<void> {
  if (!(await confirmarAcao(fraseComDado("Apagar o teto de {}?", categoria)))) return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) return void mostrarToast(MSG_SEM_SESSAO);
  const r = await apagarTeto(uid, categoria);
  if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}
