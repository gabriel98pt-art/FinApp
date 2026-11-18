// As ações do TVDE que pedem confirmação antes de gravar: apagar uma semana e apagar uma despesa do
// TVDE (P8e), e registar a receita de uma semana nas finanças e desfazer esse lançamento (P8f). Não há componente: o ecrã chama estas funções DEPOIS de a folha (ou o menu) em
// que a pessoa estava acabar de sair (um alerta por cima de uma folha a sair falha no iOS). As
// recusas que se sabem de antemão (a semana já não existe, está registada nas finanças) dizem-se
// ANTES de perguntar, como na web. O aviso de sucesso sai de `gravarComLimite`; recusas e «já não
// existe» vão para o toast, nunca em silêncio. As frases são as da web.
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import type { Id } from "@partilhado/types";
import {
  receitaParaLancar,
  semanaPodeApagar,
} from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { eurTvde } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { rotuloDaSemana } from "@partilhado/utils/tvde-e-veiculo/tvde";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import type { ResultadoFatura } from "./registarFaturas";
import {
  apagarDespesaTvde,
  apagarSemana,
  desfazerReceitaSemana,
  lerAgora,
  lerComConfiguracao,
  MSG_DESPESA_TVDE_JA_NAO_EXISTE,
  MSG_LANCAMENTO_MUDOU,
  MSG_SEM_RESPOSTA_RECEITA,
  registarReceitaSemana,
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
  if (!(await confirmarAcao(adaptarAoIdioma(`Apagar a semana ${n}?`)))) return;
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
  if (!(await confirmarAcao(fraseComDado("Apagar {}?", despesa.descricao)))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarDespesaTvde(uid, id));
}

/** O que a pessoa ainda precisa de saber de um pedido de receita: o sucesso já foi avisado. */
function dizerReceita(r: ResultadoFatura) {
  if (r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "semResposta") mostrarToast(MSG_SEM_RESPOSTA_RECEITA);
}

/** Pergunta «Registar € X como receita nas finanças?» e regista (só com rede, escrita direta). As
 *  recusas que se sabem de antemão (já registada, sem conta, conta que já não existe, receita 0 ou
 *  negativa) dizem-se ANTES de perguntar; `registarReceitaSemana` volta a conferir a conta e o valor
 *  depois da pergunta (a pergunta e a rede demoram). O valor da pergunta vê-se também no modo
 *  discreto: foi a pessoa que pediu. Devolve o resultado, ou `null` se não chegou a pedir; com
 *  `semResposta` quem chama espera por `fim` antes de aceitar outro pedido. */
export async function lancarReceitaComPergunta(n: number): Promise<ResultadoFatura | null> {
  const agora = lerComConfiguracao();
  if ("erro" in agora) {
    mostrarToast(agora.erro);
    return null;
  }
  const r = receitaParaLancar(agora.dados, agora.cfgConta.contasCartoes, n);
  if (!r.ok) {
    mostrarToast(r.erro);
    return null;
  }
  const intervalo = rotuloDaSemana(agora.dados.cfg.inicioSemana1, n);
  const pergunta = `Registar ${eurTvde(r.valor)} como receita nas finanças?\n\nSemana ${n} (${intervalo}).`;
  if (!(await confirmarAcao(adaptarAoIdioma(pergunta), { verbo: "Registar", perigo: false })))
    return null;
  const uid = uidAtual();
  if (!uid) return null;
  const resultado = await registarReceitaSemana(uid, n, r.valor);
  dizerReceita(resultado);
  return resultado;
}

/** Desfaz o lançamento da semana `n` (a receita e a marca), sem pergunta, como a web. Só com rede. */
export async function desfazerLancamento(n: number): Promise<ResultadoFatura | null> {
  const agora = lerAgora();
  if ("erro" in agora) {
    mostrarToast(agora.erro);
    return null;
  }
  const marca = agora.dados.lancamentos[String(n)];
  if (!marca) {
    mostrarToast(MSG_LANCAMENTO_MUDOU);
    return null;
  }
  const uid = uidAtual();
  if (!uid) return null;
  const resultado = await desfazerReceitaSemana(uid, n, marca);
  dizerReceita(resultado);
  return resultado;
}
