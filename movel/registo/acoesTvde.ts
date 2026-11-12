// As ações do TVDE que pedem confirmação antes de gravar (P8e): apagar uma semana e apagar uma
// despesa do TVDE. Não há componente: o ecrã chama estas funções DEPOIS de a folha (ou o menu) em
// que a pessoa estava acabar de sair (um alerta por cima de uma folha a sair falha no iOS). As
// recusas que se sabem de antemão (a semana já não existe, está registada nas finanças) dizem-se
// ANTES de perguntar, como na web. O aviso de sucesso sai de `gravarComLimite`; recusas e «já não
// existe» vão para o toast, nunca em silêncio. As frases são as da web.
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import type { Id } from "@partilhado/types";
import { semanaPodeApagar } from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import {
  apagarDespesaTvde,
  apagarSemana,
  lerAgora,
  MSG_DESPESA_TVDE_JA_NAO_EXISTE,
} from "./registarTvde";

/** Pergunta «Apagar a semana {n}?» e apaga. Uma semana já registada nas finanças não se pergunta
 *  sequer: diz-se que primeiro se desfaz o lançamento. */
export async function excluirSemana(n: number): Promise<void> {
  // Com o TVDE por carregar ou com erro não se sabe se a semana existe nem se está lançada.
  const agora = lerAgora();
  const recusa = "erro" in agora ? agora.erro : semanaPodeApagar(agora.dados, n);
  if (recusa) {
    mostrarToast(recusa);
    return;
  }
  if (!(await confirmarAcao(`Apagar a semana ${n}?`))) return;
  const uid = uidAtual();
  // `apagarSemana` volta a conferir a conta: a pergunta demora, e a semana pode ter mudado.
  if (uid) dizer(await apagarSemana(uid, n));
}

/** Pergunta «Apagar {descrição}?» e apaga a despesa do TVDE. */
export async function excluirDespesaTvde(id: Id): Promise<void> {
  const despesa = useTvdeStore.getState().dados.despesas.find((d) => d.id === id);
  if (!despesa) {
    mostrarToast(MSG_DESPESA_TVDE_JA_NAO_EXISTE);
    return;
  }
  if (!(await confirmarAcao(`Apagar ${despesa.descricao}?`))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarDespesaTvde(uid, id));
}
