// A ação do Copiloto «Separar X para {fundo}» (P7e): o passo mais urgente do plano pode trazer uma
// contribuição para um fundo (`AcaoPlano`). Nunca corre só por a pessoa ter perguntado: confirma
// primeiro, com a folha do Copiloto ainda aberta («Separar X para Y?», sem vermelho: é dinheiro que
// se guarda, não se apaga nada). Grava pelo `contribuirParaFundo` da P7d, que soma no servidor, só
// com rede, um pedido de cada vez para todos os fundos (ver `registo/registarFundos.ts`).
//
// O aviso de sucesso («X separado(s) para {fundo}») sai por `aoConcluir`, também quando o servidor
// só responde depois do limite de 15 s. No modo discreto não diz o valor (como a contribuição da P7d).
// Quem chama mostra os erros dentro da folha: o toast fica por baixo de uma folha aberta.
import { fraseComDado } from "../idioma/idioma";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { AcaoPlano } from "@partilhado/utils/analise/copilotoPlano";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { contribuirParaFundo, MSG_ERRO_CONTRIBUIR, MSG_SEM_RESPOSTA_FUNDO } from "./registarFundos";
import { MSG_SEM_SESSAO } from "./registarLancamento";

export type ResultadoSeparar =
  | { estado: "cancelado" }
  | { estado: "feito" }
  | { estado: "semResposta"; erro: string }
  | { estado: "recusado"; erro: string };

export async function separarParaFundo(
  acao: AcaoPlano,
  aoConcluir: (aviso: string) => void,
): Promise<ResultadoSeparar> {
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) return { estado: "recusado", erro: MSG_SEM_SESSAO };
  const { currency, modoDiscreto } = useCfgStore.getState().cfg;
  const valor = formatMoney(acao.valor, currency);
  if (
    !(await confirmarAcao(fraseComDado("Separar {} para {}?", valor, acao.nomeFundo), {
      verbo: "Separar",
    }))
  ) {
    return { estado: "cancelado" };
  }
  const aviso = modoDiscreto
    ? `Separado para ${acao.nomeFundo}`
    : `${valor} separado(s) para ${acao.nomeFundo}`;
  const r = await contribuirParaFundo(uid, acao.fundoId, acao.valor, () => {
    mostrarToast(aviso);
    aoConcluir(aviso);
  });
  if (r.estado === "feito") return { estado: "feito" };
  if (r.estado === "semResposta") return { estado: "semResposta", erro: MSG_SEM_RESPOSTA_FUNDO };
  // «guardado» é das gravações pela caixa; contribuir é direto e nunca o devolve.
  return { estado: "recusado", erro: r.estado === "recusado" ? r.erro : MSG_ERRO_CONTRIBUIR };
}
