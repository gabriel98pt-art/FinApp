// Apagar a conta na nativa (P9i). IRREVERSÍVEL: sai tudo de `users/{uid}` e o login. Quem apaga
// os dados e o login é o `apagarConta` partilhado com a web (`authService`), SEM mudanças além da
// ordem: reautenticar, descartar a caixa de saída, `remove`, `deleteUser` (ver o porquê lá).
//
// O que esta camada decide:
//  - NÃO pede `exigirRede`: com registos por enviar (ou uma fila presa) o apagar ficava bloqueado
//    para sempre. A rede já é exigida pela reautenticação. Em troca, a pergunta diz quantos
//    registos por enviar se perdem;
//  - o limite de 15 s usa `esperarAte`, e NÃO `esperarResposta`: este regista toda a falha em
//    `erros_app` e dá um aviso de sucesso. Aqui nada vai para `erros_app` (a conta está a ser
//    apagada e uma senha errada é erro de quem escreve) e não há aviso de sucesso (no fim, o
//    Firebase termina a sessão, o `useSessaoConta` vê «deslogado» e corre `esquecerConta`, que
//    limpa os espelhos, o rascunho e o MMKV da conta: não se limpa nada à mão);
//  - a senha nunca entra num toast, num log nem em `erros_app`: só a frase que
//    `mensagemDeErroSenhaAtual` devolve, que não a inclui;
//  - uma só trava, que só sai quando o pedido acabar, também depois de um «sem resposta»;
//  - quem entrou pela Apple ou pelo Google (sem senha) confirma por eles (`apagarContaNativaSocial`)
//    e o serviço segue por `apagarContaAutenticada`. Aqui só o código de uma falha da Apple ou do
//    Google vai para `erros_app` (ver `conta/entrarSocial.ts`); antes do `remove`, que o apaga.
import { adaptarAoIdioma } from "../idioma/idioma";
import {
  apagarConta,
  apagarContaAutenticada,
  mensagemDeErroSenhaAtual,
} from "@partilhado/services/authService";
import { auth } from "@partilhado/services/firebase";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { esperarAte } from "@partilhado/utils/dados/esperarAte";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { limiteDaResposta } from "./registarFaturas";
import {
  falhou,
  foiCancelada,
  reautenticarComApple,
  reautenticarComGoogle,
  revogarAcessoApple,
  type Fornecedor,
} from "../conta/entrarSocial";

export const MSG_SENHA_VAZIA = "Escreva a sua senha.";
export const MSG_APAGAR_EM_CURSO = "Já está a apagar a conta. Aguarde.";
export const MSG_SEM_RESPOSTA_APAGAR =
  "Sem resposta do servidor. A conta pode ser apagada quando a ligação voltar. Abra de novo e repita para concluir.";

/** A pergunta do alerta. `registos` = por enviar + recusados (a quarentena também se apaga): diz
 *  que se perdem (como `perguntaDeSair`). */
export function perguntaDeApagarConta(registos: number): string {
  const base =
    "Apagar a conta?\nIsto apaga para sempre todos os seus dados: lançamentos, contas e cartões, pagamentos de fatura, parcelas, metas, fundos, veículo e configurações. Não há como desfazer.";
  if (registos === 0) return base;
  const frase =
    registos === 1
      ? "1 registo por enviar ou recusado"
      : `${registos} registos por enviar ou recusados`;
  return `${base}\nHá ${frase} neste telemóvel, que também se perdem.`;
}

/** `feito`: a conta foi apagada (a sessão termina sozinha). `recusado`: falhou a tempo e a frase já
 *  foi dita. `semResposta`: o servidor não respondeu em 15 s. `nada`: nada foi pedido (senha vazia,
 *  alerta cancelado ou outro pedido em curso). */
export type ResultadoApagarConta = "feito" | "recusado" | "semResposta" | "nada";

let emCurso = false;

/** Apaga a conta (a pergunta, a senha e o limite de espera). Nunca lança. */
export async function apagarContaNativa(
  senha: string,
  registos: number,
): Promise<ResultadoApagarConta> {
  if (senha === "") {
    mostrarToast(MSG_SENHA_VAZIA);
    return "nada";
  }
  return apagarDepoisDaPergunta(registos, async () => () => apagarConta(senha));
}

/** Apaga a conta de quem não tem senha (entrou pela Apple ou pelo Google): a mesma pergunta, depois
 *  a confirmação pelo fornecedor e só então o limite de espera (a folha da Apple ou do Google espera
 *  pela pessoa, não pelo servidor). Cancelar a confirmação dá `nada`. Nunca lança. */
export async function apagarContaNativaSocial(
  fornecedor: Fornecedor,
  registos: number,
): Promise<ResultadoApagarConta> {
  return apagarDepoisDaPergunta(registos, async () => {
    const user = auth.currentUser;
    if (!user) throw new Error("Sessão expirada. Entre de novo para continuar.");
    let codigoApple: string | null = null;
    try {
      if (fornecedor === "apple") codigoApple = await reautenticarComApple(user);
      else await reautenticarComGoogle(user);
    } catch (e) {
      if (foiCancelada(e)) return null;
      throw new Error(falhou(e, fornecedor).erro, { cause: e });
    }
    return async () => {
      if (codigoApple) await revogarAcessoApple(user.uid, codigoApple);
      await apagarContaAutenticada(user);
    };
  });
}

/** A trava, a pergunta e o limite de 15 s, comuns aos dois caminhos. `confirmar` corre depois da
 *  pergunta e devolve o pedido a cronometrar (ou null: a pessoa cancelou, nada pedido). */
async function apagarDepoisDaPergunta(
  registos: number,
  confirmar: () => Promise<(() => Promise<void>) | null>,
): Promise<ResultadoApagarConta> {
  if (emCurso) {
    mostrarToast(MSG_APAGAR_EM_CURSO);
    return "nada";
  }
  emCurso = true;
  const soltar = () => {
    emCurso = false;
  };
  try {
    if (
      !(await confirmarAcao(adaptarAoIdioma(perguntaDeApagarConta(registos)), {
        verbo: "Apagar conta",
        perigo: true,
      }))
    ) {
      soltar();
      return "nada";
    }
    let pedir: (() => Promise<void>) | null;
    try {
      pedir = await confirmar();
    } catch (e) {
      soltar();
      mostrarToast(mensagemDeErroSenhaAtual(e));
      return "recusado";
    }
    if (!pedir) {
      soltar();
      return "nada";
    }
    const pedido = pedir();
    try {
      if ((await esperarAte(pedido, limiteDaResposta.ms)) === "pendente") {
        // O servidor pode responder tarde: se falhar, diz-se (nunca se regista); a trava só sai então.
        pedido.then(soltar, (e: unknown) => {
          soltar();
          mostrarToast(mensagemDeErroSenhaAtual(e));
        });
        mostrarToast(MSG_SEM_RESPOSTA_APAGAR);
        return "semResposta";
      }
    } catch (e) {
      soltar();
      mostrarToast(mensagemDeErroSenhaAtual(e));
      return "recusado";
    }
    soltar();
    return "feito";
  } catch (e) {
    // O alerta não devia lançar; se lançar, a trava não pode ficar presa.
    soltar();
    mostrarToast(mensagemDeErroSenhaAtual(e));
    return "recusado";
  }
}
