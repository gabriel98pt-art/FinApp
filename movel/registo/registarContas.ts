// Gravar na nativa as contas e os cartões (P9f): criar, registar um método na mesma instituição,
// renomear, apagar e os dias de fecho e de vencimento da fatura. Usa os serviços da web SEM os
// mudar (`adicionarCartao`, `adicionarMetodo`, `renomearCartao`, `removerCartao`,
// `definirDiaFechamentoFatura`, `definirDiaVencimentoFatura`), que gravam pela caixa de saída.
//
// Porque as SEIS ações pedem rede PRIMEIRO (`semRede`, a do Veículo: a frase passa tal e qual e não
// vai para `erros_app`): numa conta ainda por migrar (`instituicoesGravadas` falso) qualquer destas
// escritas, os dias da fatura também, grava a árvore `instituicoes` INTEIRA feita a partir da `cfg`
// lida nesse instante (a «migração preguiçosa»), e `contasCartoes` é sempre a lista inteira. Um
// pacote destes que ficasse na fila e saísse horas depois pisava um cartão criado entretanto noutro
// aparelho. A `cfg` só se lê DEPOIS da rede (`cfgAgora`): a do ecrã podia ser anterior à espera. Por
// carregar ou com erro, `MSG_SEM_SINCRONIZAR`: gravar a lista de omissão apagava as contas.
// Um pedido de contas de cada vez (duas listas escritas a partir da mesma lista velha perdiam uma).
//
// Diferença para a web, de propósito (a web não muda): os dias da fatura só valem de 1 a 31 (vazio
// apaga); fora disso a nativa recusa («Escolha um dia de 1 a 31.») e a web apaga o dia em silêncio.
import {
  adicionarCartao,
  adicionarMetodo,
  definirDiaFechamentoFatura,
  definirDiaVencimentoFatura,
  removerCartao,
  renomearCartao,
} from "@partilhado/services/cfgService";
import type { ConfigConta, TipoCartao } from "@partilhado/types";
import {
  localizarMetodo,
  nomeAtualDoMetodo,
} from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { montarDiaFatura } from "@partilhado/utils/dados/montarDefinicoes";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { validarNomeNovo } from "@partilhado/utils/dados/renomear";
import { cfgAgora, type Avisar } from "./registarDefinicoes";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { gravar, type ResultadoRegisto } from "./registarLancamento";
import { semRede } from "./registarVeiculo";

export const MSG_PEDIDO_DE_CONTAS_EM_CURSO = "Há um pedido de contas em curso. Aguarde.";
export const MSG_CONTA_JA_NAO_EXISTE = "Essa conta ou cartão já não existe.";
export const MSG_SO_CREDITO_TEM_DIAS = "Só o cartão de crédito tem dias de fatura.";
export const MSG_ERRO_REGISTAR_CONTA = "Não foi possível registar.";
export const MSG_ERRO_RENOMEAR_CONTA = "Não foi possível renomear.";
export const MSG_ERRO_APAGAR_CONTA = "Não foi possível apagar.";
export const MSG_ERRO_GUARDAR_DIA = "Não foi possível guardar.";

export type CampoDiaFatura = "fechamento" | "vencimento";

const invalido = (erro: string): ResultadoRegisto => ({ estado: "invalido", erro });

/** Um pedido de contas de cada vez: rede primeiro, e só DEPOIS se lê a conta (`corpo` recebe-a). */
let emCurso = false;
async function umDeCadaVez(
  uid: string,
  corpo: (cfg: ConfigConta) => Promise<ResultadoRegisto>,
): Promise<ResultadoRegisto> {
  if (emCurso) return invalido(MSG_PEDIDO_DE_CONTAS_EM_CURSO);
  emCurso = true;
  try {
    const recusa = await semRede(uid);
    if (recusa) return recusa;
    const cfg = cfgAgora();
    if (cfg === null) return invalido(MSG_SEM_SINCRONIZAR);
    return await corpo(cfg);
  } finally {
    emCurso = false;
  }
}

/** O aviso concorda com o género: o cartão é registado, a conta é registada. */
const avisoRegistado = (tipo: TipoCartao) =>
  tipo === "credit" ? "Cartão de crédito registado" : "Conta de débito registada";

/** Regista uma conta ou um cartão novo (uma instituição com um método). Recusa o nome vazio, o
 *  repetido e `. # $ [ ] /`, antes de gravar. */
export function criarConta(
  uid: string,
  nome: string,
  tipo: TipoCartao,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const limpo = nome.trim();
  if (!limpo) return Promise.resolve(invalido("Escreva um nome primeiro."));
  return umDeCadaVez(uid, (cfg) => {
    try {
      validarNomeNovo(
        cfg.instituicoes.map((i) => i.nome),
        "",
        limpo,
      );
    } catch (e) {
      return Promise.resolve(invalido(mensagemDeErroDados(e, "Nome inválido.")));
    }
    return gravar(
      uid,
      () => adicionarCartao(uid, cfg, limpo, tipo),
      avisoRegistado(tipo),
      avisar,
      MSG_ERRO_REGISTAR_CONTA,
    );
  });
}

/** Junta um método (crédito ou débito) a uma instituição que já existe; o nome é o da instituição. */
export function registarMetodo(
  uid: string,
  instituicaoId: string,
  tipo: TipoCartao,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return umDeCadaVez(uid, (cfg) => {
    if (!cfg.instituicoes.some((i) => i.id === instituicaoId)) {
      return Promise.resolve(invalido(MSG_CONTA_JA_NAO_EXISTE));
    }
    return gravar(
      uid,
      () => adicionarMetodo(uid, cfg, instituicaoId, tipo),
      avisoRegistado(tipo),
      avisar,
      MSG_ERRO_REGISTAR_CONTA,
    );
  });
}

/** Renomeia a instituição do método `id` (os lançamentos guardam o id, por isso não há cascata).
 *  Numa instituição com dois métodos muda o nome dos dois. O nome novo compara-se com o das OUTRAS
 *  instituições, como o serviço da web. */
export function renomearConta(
  uid: string,
  id: string,
  para: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return umDeCadaVez(uid, (cfg) => {
    const achado = localizarMetodo(cfg, id);
    if (!achado) return Promise.resolve(invalido(MSG_CONTA_JA_NAO_EXISTE));
    let nome: string;
    try {
      nome = validarNomeNovo(
        cfg.instituicoes.filter((i) => i.id !== achado.instituicao.id).map((i) => i.nome),
        achado.instituicao.nome,
        para,
      );
    } catch (e) {
      return Promise.resolve(invalido(mensagemDeErroDados(e, "Nome inválido.")));
    }
    return gravar(
      uid,
      () => renomearCartao(uid, cfg, id, nome),
      `Agora chama-se ${nome}`,
      avisar,
      MSG_ERRO_RENOMEAR_CONTA,
    );
  });
}

/** Apaga a conta ou o cartão `id` (não a conta da pessoa: essa é a P9i). Sai só esse método; a
 *  instituição sai se ficar sem métodos. Apaga também os pagamentos de fatura, o saldo inicial, a
 *  fatura manual e os dias dele. Os lançamentos ficam como estão. A pergunta é de quem chama. */
export function apagarContaOuCartao(
  uid: string,
  id: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return umDeCadaVez(uid, (cfg) => {
    if (!localizarMetodo(cfg, id)) return Promise.resolve(invalido(MSG_CONTA_JA_NAO_EXISTE));
    return gravar(
      uid,
      () => removerCartao(uid, cfg, id),
      `${nomeAtualDoMetodo(cfg, id)} apagado`,
      avisar,
      MSG_ERRO_APAGAR_CONTA,
    );
  });
}

/** Um cartão de crédito que já tem este dia (`null`: sem dia). */
function jaTemODia(cfg: ConfigConta, id: string, campo: CampoDiaFatura, dia: number | null) {
  const metodo = localizarMetodo(cfg, id)?.metodo;
  if (metodo?.tipo !== "credito") return false;
  const guardado =
    (campo === "fechamento" ? metodo.diaFechamentoFatura : metodo.diaVencimentoFatura) ?? null;
  return guardado === dia;
}

/** O dia de fecho ou de vencimento da fatura de um cartão de crédito. `texto` vazio apaga o dia;
 *  1 a 31 grava; o resto recusa-se. Igual ao guardado não grava nada. */
export function definirDia(
  uid: string,
  id: string,
  campo: CampoDiaFatura,
  texto: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const dia = montarDiaFatura(texto);
  if (!dia.ok) return Promise.resolve(invalido(dia.erro));
  // Igual ao que a conta já tem (também «05» com 5 guardado): nada a gravar, por isso nem rede nem
  // trava. Lê-se a conta local; sem ela segue o caminho normal, que a lê depois da rede.
  const local = cfgAgora();
  if (local && jaTemODia(local, id, campo, dia.valor)) return Promise.resolve({ estado: "pedido" });
  return umDeCadaVez(uid, (cfg) => {
    const achado = localizarMetodo(cfg, id);
    if (!achado) return Promise.resolve(invalido(MSG_CONTA_JA_NAO_EXISTE));
    if (achado.metodo.tipo !== "credito") return Promise.resolve(invalido(MSG_SO_CREDITO_TEM_DIAS));
    if (jaTemODia(cfg, id, campo, dia.valor))
      return Promise.resolve<ResultadoRegisto>({ estado: "pedido" });
    const escrever =
      campo === "fechamento" ? definirDiaFechamentoFatura : definirDiaVencimentoFatura;
    return gravar(
      uid,
      () => escrever(uid, cfg, id, dia.valor),
      campo === "fechamento" ? "Dia de fechamento guardado" : "Dia de vencimento guardado",
      avisar,
      MSG_ERRO_GUARDAR_DIA,
    );
  });
}
