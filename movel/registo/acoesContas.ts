// As ações de contas e cartões que o ecrã chama (P9f): registar o nome escrito, apagar com pergunta
// e guardar um dia da fatura. A pergunta de apagar vem DEPOIS de o menu da linha sair (um alerta
// por cima de uma folha a sair falha no iOS; o `MenuAcoesItem` espera por `aoFicarFechada`).
// Recusas e «já não existe» vão para o toast (`dizer`), nunca em silêncio.
import { fraseComDado } from "../idioma/idioma";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { TipoCartao } from "@partilhado/types";
import {
  localizarMetodo,
  nomeAtualDoMetodo,
} from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import { cfgAgora } from "./registarDefinicoes";
import {
  apagarContaOuCartao,
  criarConta,
  definirDia,
  MSG_CONTA_JA_NAO_EXISTE,
  type CampoDiaFatura,
} from "./registarContas";

/** Registar o nome escrito. Devolve `true` se o pedido seguiu (o campo pode esvaziar-se); numa
 *  recusa o toast diz porquê e o texto fica para a pessoa corrigir. */
export async function registarContaComAviso(nome: string, tipo: TipoCartao): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  const r = await criarConta(uid, nome, tipo);
  dizer(r);
  return r.estado === "pedido" || r.estado === "guardado";
}

/** A pergunta de apagar. Diz o que também se apaga (a web ainda não diz: pergunta 56). */
export const perguntaDeApagarConta = (nome: string) =>
  fraseComDado(
    "Apagar {}?\nOs lançamentos que já a usam não mudam. Os pagamentos de fatura, o saldo inicial e a fatura manual desta conta são apagados.",
    nome,
  );

/** Pergunta e apaga. Confere ANTES de perguntar: não se pergunta «Apagar X?» para depois recusar.
 *  (Sem a conta carregada pergunta-se, e o pedido diz o que falta.) */
export async function excluirContaOuCartao(id: string): Promise<void> {
  const cfg = cfgAgora();
  if (cfg && !localizarMetodo(cfg, id)) {
    mostrarToast(MSG_CONTA_JA_NAO_EXISTE);
    return;
  }
  const nome = cfg ? nomeAtualDoMetodo(cfg, id) : id;
  if (!(await confirmarAcao(perguntaDeApagarConta(nome)))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarContaOuCartao(uid, id));
}

/** Guarda o dia escrito ao sair do campo. Devolve `true` se o pedido seguiu; senão o campo volta ao
 *  valor da conta. */
export async function guardarDiaComAviso(
  id: string,
  campo: CampoDiaFatura,
  texto: string,
): Promise<boolean> {
  const uid = uidAtual();
  if (!uid) return false;
  const r = await definirDia(uid, id, campo, texto);
  dizer(r);
  return r.estado === "pedido" || r.estado === "guardado";
}
